import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";
import { qdrant, ensureCollection } from "./qdrant.js";
import { embedTexts } from "./openai.js";
import { extractText } from "./extractors/index.js";
import { extractPdfPages } from "./extractors/pdf.js";
import { scrapeWebPage } from "./extractors/web.js";
import {
  extractYoutubeVideoId,
  fetchYoutubeTranscript,
  youtubeWatchUrl,
} from "./extractors/youtube.js";
import { parseTranscript } from "./extractors/srt.js";

/**
 * Checkpoints (0-100) reported to the BullMQ job so GET /index/:jobId can
 * return a real percentage. Embedding dominates wall clock on large sources,
 * so it owns the widest band (CHUNKED -> EMBED_END) and reports per batch;
 * the earlier stages are single jumps because they aren't divisible.
 */
const PROGRESS = {
  START: 5,
  EXTRACTED: 25,
  CHUNKED: 30,
  EMBED_END: 90,
  DONE: 100,
};

/**
 * Wrap a caller's progress callback so reporting is always safe: optional,
 * clamped to 0-100, and never able to throw into the indexing pipeline.
 */
function reporter(onProgress) {
  if (typeof onProgress !== "function") return () => {};
  return (pct) => {
    try {
      onProgress(Math.max(0, Math.min(100, Math.round(pct))));
    } catch {
      // Progress is best-effort telemetry — never fail indexing over it.
    }
  };
}

/**
 * Split text into overlapping chunks (~chunkSize chars, chunkOverlap overlap),
 * breaking on whitespace boundaries where possible.
 */
export function chunkText(
  text,
  chunkSize = config.chunking.chunkSize,
  overlap = config.chunking.chunkOverlap
) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];

  const chunks = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(start + chunkSize, clean.length);

    // Try to end on a space so we don't cut words in half.
    if (end < clean.length) {
      const lastSpace = clean.lastIndexOf(" ", end);
      if (lastSpace > start) end = lastSpace;
    }

    const chunk = clean.slice(start, end).trim();
    if (chunk) chunks.push(chunk);

    if (end >= clean.length) break;
    start = end - overlap; // step forward with overlap
    if (start < 0) start = 0;
  }

  return chunks;
}

/**
 * Group timed transcript cues into text chunks near chunkSize, keeping the
 * start time of the first cue in each group.
 *
 * Chunks overlap by ~overlap characters, mirroring chunkText: the trailing cues
 * of each flushed chunk are carried into the next one, so a sentence or concept
 * that straddles a boundary still survives intact in at least one chunk instead
 * of being split across two that each match the query weakly.
 *
 * The carry-over moves whole cues rather than slicing text, so every chunk's
 * startSec/endSec stay aligned to real cue boundaries and the watchUrl deep
 * links still land on the start of a spoken phrase.
 *
 * @param {Array<{ text: string, startSec: number, endSec: number }>} cues
 * @param {number} chunkSize
 * @param {number} overlap
 */
export function chunkTimedCues(
  cues,
  chunkSize = config.chunking.chunkSize,
  overlap = config.chunking.chunkOverlap
) {
  const chunks = [];
  // Keep the overlap under half the chunk so each chunk advances meaningfully;
  // an overlap approaching chunkSize would re-emit almost the same text again.
  const maxOverlap = Math.max(0, Math.min(overlap, Math.floor(chunkSize / 2)));

  // Holds cue objects rather than plain strings so timestamps survive the carry.
  let buffer = [];
  let bufferLen = 0;

  const flush = () => {
    if (!buffer.length) return;
    chunks.push({
      text: buffer.map((c) => c.text).join(" ").trim(),
      startSec: buffer[0].startSec,
      endSec: buffer[buffer.length - 1].endSec,
    });

    // Walk back from the end taking cues that fit the overlap budget. Index 0 is
    // never carried, so every chunk drops at least one cue and the scan is
    // guaranteed to move forward no matter how the sizes line up.
    const carry = [];
    let carryLen = 0;
    for (let i = buffer.length - 1; i >= 1; i--) {
      const nextLen = carryLen + (carryLen ? 1 : 0) + buffer[i].text.length;
      if (nextLen > maxOverlap) break;
      carry.unshift(buffer[i]);
      carryLen = nextLen;
    }

    buffer = carry;
    bufferLen = carryLen;
  };

  for (const cue of cues) {
    if (!cue.text) continue;
    // Flush before appending when this cue would push us past chunkSize; the
    // carried-over tail then becomes the head of the next chunk.
    if (buffer.length && bufferLen + 1 + cue.text.length > chunkSize) flush();

    bufferLen = bufferLen ? bufferLen + 1 + cue.text.length : cue.text.length;
    buffer.push(cue);
  }

  flush();
  return chunks;
}

/**
 * Chunk a PDF's per-page text into ~chunkSize chunks tagged with the page
 * they came from. Each page is chunked independently (via chunkText), so a
 * chunk never spans two pages — a citation can always point at exactly one
 * page. The tradeoff is that overlap doesn't carry across a page boundary
 * the way it does within chunkText's single-string case; a sentence split
 * across two pages will not be fully reunited in either chunk.
 *
 * @param {string[]} pages - pages[i] is the text of page i+1
 * @returns {Array<{ text: string, pageNumber: number }>}
 */
export function chunkPdfPages(
  pages,
  chunkSize = config.chunking.chunkSize,
  overlap = config.chunking.chunkOverlap
) {
  const chunks = [];
  pages.forEach((pageText, i) => {
    for (const text of chunkText(pageText, chunkSize, overlap)) {
      chunks.push({ text, pageNumber: i + 1 });
    }
  });
  return chunks;
}

async function upsertTextChunks({
  chunks,
  source,
  sourceType,
  notebookId,
  sourceId,
  url = null,
  videoId = null,
  timed = false,
  paged = false,
  file = null,
  onProgress,
}) {
  const report = reporter(onProgress);
  const collection = await ensureCollection();

  const isObjectChunks = timed || paged;

  // Drop near-empty fragments (stray page numbers, running titles/headers,
  // blank PDF pages) before they ever reach embedding — they carry no
  // retrievable signal and only dilute retrieval for every real chunk in
  // the collection.
  const usableChunks = chunks.filter((chunk) => {
    const text = isObjectChunks ? chunk.text : chunk;
    return (text ?? "").trim().length >= config.chunking.minChunkChars;
  });

  if (usableChunks.length === 0) {
    report(PROGRESS.DONE);
    return { chunks: 0, message: "No extractable text found", collection };
  }

  const texts = isObjectChunks ? usableChunks.map((c) => c.text) : usableChunks;
  const embedSpan = PROGRESS.EMBED_END - PROGRESS.CHUNKED;
  const vectors = await embedTexts(texts, {
    onProgress: (embedded, total) =>
      report(PROGRESS.CHUNKED + (total ? embedded / total : 1) * embedSpan),
  });

  const points = usableChunks.map((chunk, i) => {
    const text = isObjectChunks ? chunk.text : chunk;
    const payload = {
      text,
      source,
      sourceType,
      chunkIndex: i,
      notebookId,
      sourceId,
    };

    if (url) payload.url = url;
    if (videoId) payload.videoId = videoId;
    if (file) payload.file = file;

    if (timed) {
      payload.startSec = chunk.startSec;
      payload.endSec = chunk.endSec;
      payload.watchUrl = videoId
        ? youtubeWatchUrl(videoId, chunk.startSec)
        : url;
    }

    if (paged) {
      payload.pageNumber = chunk.pageNumber;
    }

    return {
      id: crypto.randomUUID(),
      vector: vectors[i],
      payload,
    };
  });

  await qdrant.upsert(collection, { wait: true, points });
  report(PROGRESS.DONE);

  return { chunks: usableChunks.length, collection, source, sourceType, url };
}

/**
 * Full indexing pipeline for a single uploaded document:
 * extract text (format-specific) -> chunk -> embed -> upsert into Qdrant.
 */
export async function indexDocument({
  filePath,
  originalName,
  mimeType,
  notebookId,
  sourceId,
  onProgress,
}) {
  const report = reporter(onProgress);
  report(PROGRESS.START);

  // PDFs get page-aware chunking so a citation can point at (and a viewer can
  // open) the exact page it came from; every other format falls back to the
  // flat single-blob path since none of the other extractors preserve pages.
  if (mimeType === "application/pdf") {
    const { pages } = await extractPdfPages(filePath);
    report(PROGRESS.EXTRACTED);

    const chunks = chunkPdfPages(pages);
    report(PROGRESS.CHUNKED);

    if (chunks.length === 0) {
      report(PROGRESS.DONE);
      return { chunks: 0, message: "No extractable text found in document" };
    }

    return upsertTextChunks({
      chunks,
      source: originalName,
      sourceType: "file",
      notebookId,
      sourceId,
      paged: true,
      file: path.basename(filePath),
      onProgress,
    });
  }

  const text = await extractText(filePath, mimeType);
  report(PROGRESS.EXTRACTED);

  const chunks = chunkText(text);
  report(PROGRESS.CHUNKED);

  if (chunks.length === 0) {
    report(PROGRESS.DONE);
    return { chunks: 0, message: "No extractable text found in document" };
  }

  return upsertTextChunks({
    chunks,
    source: originalName,
    sourceType: "file",
    notebookId,
    sourceId,
    onProgress,
  });
}

/**
 * Index plain text from a scraped web page.
 */
export async function indexWebUrl(url, { notebookId, sourceId, onProgress } = {}) {
  const report = reporter(onProgress);
  report(PROGRESS.START);

  const { title, text } = await scrapeWebPage(url);
  report(PROGRESS.EXTRACTED);

  const chunks = chunkText(text);
  report(PROGRESS.CHUNKED);

  return upsertTextChunks({
    chunks,
    source: title,
    sourceType: "web",
    notebookId,
    sourceId,
    url,
    onProgress,
  });
}

/**
 * Index a YouTube video via its timed transcript.
 */
export async function indexYoutubeUrl(url, { notebookId, sourceId, onProgress } = {}) {
  const report = reporter(onProgress);
  report(PROGRESS.START);

  const { videoId, title, url: watchUrl, cues } = await fetchYoutubeTranscript(url);
  report(PROGRESS.EXTRACTED);

  const chunks = chunkTimedCues(cues);
  report(PROGRESS.CHUNKED);

  return upsertTextChunks({
    chunks,
    source: title,
    sourceType: "youtube",
    notebookId,
    sourceId,
    url: watchUrl,
    videoId,
    timed: true,
    onProgress,
  });
}

/**
 * Index an uploaded SRT/VTT transcript. Optional video url enables watch links;
 * YouTube urls also get timestamped watchUrl via videoId.
 */
export async function indexTranscript({
  filePath,
  originalName,
  url = null,
  notebookId,
  sourceId,
  onProgress,
}) {
  const report = reporter(onProgress);
  report(PROGRESS.START);

  const raw = await fs.readFile(filePath, "utf8");
  const parsed = parseTranscript(raw);
  report(PROGRESS.EXTRACTED);

  if (!parsed.length) {
    report(PROGRESS.DONE);
    return { chunks: 0, message: "No cues found in transcript" };
  }

  const cues = parsed.map((c) => ({
    text: c.text,
    startSec: c.startMs / 1000,
    endSec: c.endMs / 1000,
  }));
  const chunks = chunkTimedCues(cues);
  report(PROGRESS.CHUNKED);

  const videoId = url ? extractYoutubeVideoId(url) : null;

  return upsertTextChunks({
    chunks,
    source: originalName,
    sourceType: "transcript",
    notebookId,
    sourceId,
    url,
    videoId,
    timed: true,
    onProgress,
  });
}