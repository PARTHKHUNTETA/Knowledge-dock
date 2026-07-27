import { config } from "./config.js";
import { qdrant } from "./qdrant.js";
import { openai, embedTexts } from "./openai.js";
import { youtubeWatchUrl } from "./extractors/youtube.js";

/**
 * Map a Qdrant hit payload into the API source shape, including timed
 * YouTube metadata when present.
 */
function mapHitToSource(hit) {
  const payload = hit.payload ?? {};
  const videoId = payload.videoId ?? null;
  const startSec =
    typeof payload.startSec === "number" ? payload.startSec : null;
  const endSec = typeof payload.endSec === "number" ? payload.endSec : null;
  const watchUrl =
    payload.watchUrl ??
    (videoId != null && startSec != null
      ? youtubeWatchUrl(videoId, startSec)
      : payload.url ?? null);

  return {
    text: payload.text ?? "",
    source: payload.source ?? null,
    chunkIndex: payload.chunkIndex ?? null,
    score: hit.score,
    sourceType: payload.sourceType ?? null,
    url: payload.url ?? null,
    watchUrl,
    startSec,
    endSec,
    videoId,
    pageNumber: typeof payload.pageNumber === "number" ? payload.pageNumber : null,
    fileUrl: payload.file ? `/files/${payload.file}` : null,
    pageImageUrl:
      payload.file && typeof payload.pageNumber === "number"
        ? `/pdf-pages/${payload.file}/${payload.pageNumber}`
        : null,
  };
}

// Scripts we can tell apart by codepoint range. Script is a proxy for language,
// not the same thing — Devanagari covers Hindi, Marathi and Nepali alike — which
// is exactly why the prompts below are handed a real corpus excerpt to imitate
// rather than a language name we guessed here.
const SCRIPTS = [
  ["latin", /[A-Za-z]/g],
  ["devanagari", /[ऀ-ॿ]/g],
  ["arabic", /[؀-ۿ]/g],
  ["cyrillic", /[Ѐ-ӿ]/g],
  ["han", /[一-鿿]/g],
  ["kana", /[぀-ヿ]/g],
  ["hangul", /[가-힯]/g],
  ["hebrew", /[֐-׿]/g],
  ["thai", /[฀-๿]/g],
  ["bengali", /[ঀ-৿]/g],
  ["tamil", /[஀-௿]/g],
  ["greek", /[Ͱ-Ͽ]/g],
];

/** Count characters per script, ignoring digits/punctuation/whitespace. */
function scriptCounts(text) {
  const counts = {};
  for (const [name, re] of SCRIPTS) {
    const n = (text.match(re) ?? []).length;
    if (n) counts[name] = n;
  }
  return counts;
}

/** The script contributing the most characters to a string, or null. */
function dominantScript(text) {
  const counts = scriptCounts(text);
  let best = null;
  for (const [name, n] of Object.entries(counts)) {
    if (!best || n > best[1]) best = [name, n];
  }
  return best?.[0] ?? null;
}

// Sampling the collection on every query would add a Qdrant round trip to each
// request to answer a question that changes only when documents are indexed.
// Keyed by notebookId since each notebook's corpus can be written in different
// languages.
const corpusCache = new Map();
const CORPUS_TTL_MS = 5 * 60 * 1000;

/**
 * Figure out which scripts the indexed corpus is actually written in, and grab
 * one representative excerpt per script.
 *
 * This exists because the query-expansion prompts are English-driven while the
 * corpus may not be: an English HyDE passage embeds nowhere near a Hindi
 * transcript, so every variant lands in the wrong region of vector space and
 * cosine similarity collapses to noise. Knowing the corpus scripts lets us also
 * search in them.
 *
 * Scrolls a bounded sample rather than the whole collection — we only need to
 * know which languages are present in meaningful volume, not to count them
 * exactly. Failures degrade to [] so retrieval keeps working monolingually.
 *
 * @param {string} notebookId
 * @returns {Promise<Array<{ script: string, share: number, excerpt: string }>>}
 */
async function corpusLanguages(notebookId) {
  const cached = corpusCache.get(notebookId);
  if (cached && Date.now() - cached.at < CORPUS_TTL_MS) {
    return cached.value;
  }

  try {
    const { points } = await qdrant.scroll(config.qdrant.collection, {
      filter: { must: [{ key: "notebookId", match: { value: notebookId } }] },
      limit: 512,
      with_payload: ["text"],
      with_vector: false,
    });

    const totals = {};
    const excerpts = {};
    for (const p of points ?? []) {
      const text = p.payload?.text ?? "";
      for (const [name, n] of Object.entries(scriptCounts(text))) {
        totals[name] = (totals[name] ?? 0) + n;
      }
      // Keep the first chunk each script dominates as that script's exemplar.
      const dom = dominantScript(text);
      if (dom && !excerpts[dom]) excerpts[dom] = text.slice(0, 320);
    }

    const grand = Object.values(totals).reduce((a, b) => a + b, 0);
    const value = grand
      ? Object.entries(totals)
          .map(([script, n]) => ({
            script,
            share: n / grand,
            excerpt: excerpts[script] ?? "",
          }))
          // Ignore trace amounts — stray Latin tokens appear in almost any
          // corpus (URLs, product names) and aren't worth a search variant.
          .filter((s) => s.share >= 0.05 && s.excerpt)
          .sort((a, b) => b.share - a.share)
      : [];

    corpusCache.set(notebookId, { at: Date.now(), value });
    return value;
  } catch (err) {
    console.error("   → corpus language sampling failed, staying monolingual:", err.message);
    return [];
  }
}

/**
 * The corpus scripts worth searching in *addition* to the query's own script.
 * The query's script is excluded because the untranslated variants already
 * cover it. Capped so a many-language corpus can't fan out unboundedly.
 */
async function foreignLanguageTargets(query, notebookId) {
  const queryScript = dominantScript(query);
  const langs = await corpusLanguages(notebookId);
  return langs.filter((l) => l.script !== queryScript).slice(0, 2);
}

/**
 * Step-back, rewrite, and sub-query decomposition in a single structured-output
 * call instead of three separate completions — same three retrieval variants,
 * 1 model round trip instead of 3. Falls back to the original query alone
 * (no step-back/sub-queries) if the call fails, so a single flaky completion
 * degrades retrieval rather than failing it outright.
 *
 * When `targets` is non-empty the same call also returns the rewritten query and
 * a couple of sub-queries written in each target corpus language, so the corpus
 * gets searched in the language it was actually written in. Folded into this
 * call rather than a separate one — it's the same reasoning, and a second round
 * trip would cost more than the extra output tokens.
 *
 * @param {string} query
 * @param {Array<{ script: string, excerpt: string }>} [targets]
 * @returns {Promise<{ stepBack: string, rewritten: string, subQueries: string[], translations: Array<{ script: string, rewritten: string, subQueries: string[] }> }>}
 */
export async function queryRewriting(query, targets = []) {
  try {
    const completion = await openai.chat.completions.create({
      model: config.openai.chatModel,
      temperature: 0.2,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "query_rewriting",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              stepBack: {
                type: "string",
                description:
                  "ONE broader, more general question about the underlying concept or principle behind the original query — not a paraphrase of it. " +
                  'Example: original "Why did my sourdough starter stop rising after I refrigerated it?" -> step-back "What conditions affect yeast fermentation activity?"',
              },
              rewritten: {
                type: "string",
                description:
                  "The original query fixed for spelling/grammar, explicit and self-contained, and phrased with the concrete keywords a relevant document would likely use. Preserve the original intent.",
              },
              subQueries: {
                type: "array",
                description:
                  "Exactly 3 focused sub-questions that each cover a genuinely different angle, synonym set, or facet of the original query — not near-duplicates of each other or of the rewritten query.",
                items: { type: "string" },
              },
              translations: {
                type: "array",
                description: targets.length
                  ? "One entry per target language listed in the user message. Echo back its `script` id verbatim."
                  : "No target languages were requested — return an empty array.",
                items: {
                  type: "object",
                  additionalProperties: false,
                  properties: {
                    script: {
                      type: "string",
                      description: "The script id from the requested target, copied exactly.",
                    },
                    rewritten: {
                      type: "string",
                      description:
                        "The rewritten query expressed naturally in that target language — a fluent question a native speaker would ask. " +
                        "Write it almost entirely in that language's own script, including technical vocabulary: transliterate terms " +
                        "the way the sample text does rather than leaving them in English. Leave a term in Latin script only if the " +
                        "sample text itself writes that exact term in Latin.",
                    },
                    subQueries: {
                      type: "array",
                      description:
                        "Exactly 2 focused sub-questions in that same target language, covering different facets.",
                      items: { type: "string" },
                    },
                  },
                  required: ["script", "rewritten", "subQueries"],
                },
              },
            },
            required: ["stepBack", "rewritten", "subQueries", "translations"],
          },
        },
      },
      messages: [
        {
          role: "system",
          content:
            "You expand a user's question for a retrieval system (vector search over a document store) in three ways at once, " +
            "each aimed at surfacing chunks the bare original query would miss:\n" +
            "1. Step-back prompting: one broader question about the general concept behind the query — a true abstraction, not a reworded copy.\n" +
            "2. Query rewriting: fix typos/grammar, make it explicit and self-contained, keep it keyword-rich for retrieval.\n" +
            "3. Sub-query decomposition: exactly 3 sub-questions that each explore a distinct angle — different synonyms, sub-topics, or facets — with minimal overlap between them.\n" +
            (targets.length
              ? "4. Translation: the documents being searched are partly written in other languages. For each target language given, " +
                "write the rewritten query and 2 sub-questions in THAT language, matching the vocabulary and register of its sample text.\n"
              : "") +
            "Respond ONLY with the structured JSON.",
        },
        { role: "user", content: buildRewriteUserMessage(query, targets) },
      ],
    });

    const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    const result = {
      stepBack: parsed.stepBack ?? "",
      rewritten: parsed.rewritten || query,
      subQueries: Array.isArray(parsed.subQueries)
        ? parsed.subQueries.slice(0, 3)
        : [],
      translations: Array.isArray(parsed.translations) ? parsed.translations : [],
    };

    console.log("   → queryRewriting:", result);
    return result;
  } catch (err) {
    console.error(
      "   → queryRewriting failed, falling back to original query:",
      err.message
    );
    return { stepBack: "", rewritten: query, subQueries: [], translations: [] };
  }
}

/**
 * Attach the corpus-language samples to the user turn. Real excerpts are used
 * instead of language names so the model matches the corpus's actual language
 * and register — script detection can say "Devanagari" but not whether that is
 * Hindi, Marathi or Nepali, and a transcript's spoken vocabulary differs from
 * formal prose in the same language.
 */
function buildRewriteUserMessage(query, targets) {
  if (!targets.length) return query;

  const samples = targets
    .map(
      (t) =>
        `- script id: ${t.script}\n  sample text from the documents:\n  """${t.excerpt}"""`
    )
    .join("\n");

  return `Question: ${query}\n\nTarget languages to also produce variants in:\n${samples}`;
}

/**
 * HyDE (Hypothetical Document Embeddings): ask the model to write a short,
 * plausible passage that answers the query as if it were an excerpt from a
 * relevant document. Embedding this hypothetical answer often lands closer to
 * the real documents in vector space than embedding the bare question — but
 * only if the passage is concrete and specific; a vague/hedging passage
 * embeds too generically to land near the real chunks. Falls back to an
 * empty string (excluded downstream) if the call fails, matching
 * queryRewriting's degrade-gracefully behavior.
 *
 * Cross-lingual note: HyDE gains the most from writing in the corpus language.
 * A variant query is a handful of tokens, but a HyDE passage is several
 * sentences — so an English passage searched against a Hindi transcript is the
 * single largest source of embedding mismatch. One passage is generated per
 * target language, in the same call, so the corpus is probed in its own
 * language and in the query's.
 *
 * @param {string} query
 * @param {Array<{ script: string, excerpt: string }>} [targets]
 * @returns {Promise<Array<{ label: string, text: string }>>}
 */
export async function hydeDocuments(query, targets = []) {
  const guidance =
    "You write hypothetical source-document passages for HyDE retrieval. Given a question, write 3-5 sentences " +
    "that read like a genuine excerpt directly answering it — using the specific terminology, concrete details, " +
    "and phrasing a real source on this topic would use. State plausible specifics confidently, even if you " +
    "aren't certain they're correct: a specific-but-imperfect passage embeds much closer to the real answer " +
    "than a vague, hedging, or generic one. Do not mention uncertainty, disclaimers, or that this is " +
    "hypothetical.";

  try {
    // No corpus languages to target: keep the original single-passage path.
    if (!targets.length) {
      const completion = await openai.chat.completions.create({
        model: config.openai.chatModel,
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content: `${guidance} No preamble — output only the passage itself, tightly focused on the question.`,
          },
          { role: "user", content: query },
        ],
      });
      const text = completion.choices[0]?.message?.content?.trim() ?? "";
      return text ? [{ label: "hyde", text }] : [];
    }

    const completion = await openai.chat.completions.create({
      model: config.openai.chatModel,
      temperature: 0.3,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "hyde_passages",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              passages: {
                type: "array",
                description:
                  "One passage for the question's own language (script id \"query\"), plus one for each target language listed.",
                items: {
                  type: "object",
                  additionalProperties: false,
                  properties: {
                    script: {
                      type: "string",
                      description:
                        'The script id copied from the request, or "query" for the passage in the question\'s own language.',
                    },
                    passage: {
                      type: "string",
                      description:
                        "The 3-5 sentence hypothetical excerpt, written natively in that language, imitating the sample text's " +
                        "vocabulary and register. Write it almost entirely in that language's own script — transliterate technical " +
                        "terms as the sample text does instead of leaving them in English. A passage padded with English terms " +
                        "embeds near English documents and defeats the purpose.",
                    },
                  },
                  required: ["script", "passage"],
                },
              },
            },
            required: ["passages"],
          },
        },
      },
      messages: [
        {
          role: "system",
          content:
            `${guidance} The documents being searched are partly written in other languages, so write one passage in the ` +
            "question's own language and one in each target language given. Respond ONLY with the structured JSON.",
        },
        { role: "user", content: buildRewriteUserMessage(query, targets) },
      ],
    });

    const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    return (Array.isArray(parsed.passages) ? parsed.passages : [])
      .filter((p) => typeof p?.passage === "string" && p.passage.trim())
      .map((p) => ({
        label: p.script && p.script !== "query" ? `hyde:${p.script}` : "hyde",
        text: p.passage.trim(),
      }));
  } catch (err) {
    console.error("   → hydeDocuments failed, skipping HyDE variants:", err.message);
    return [];
  }
}

/**
 * Search Qdrant for the chunks most similar to a single embedding vector.
 * `score_threshold` excludes anything below minScore instead of letting kNN
 * return "nearest, however irrelevant" matches just to fill `limit` — this
 * matters most for the HyDE/step-back variants, which drift semantically by
 * design and would otherwise inject weak matches into the RRF pool.
 * The threshold is only applied when config.retrieval.minScore is set, so it
 * stays a no-op if the config field is absent.
 */
async function searchByVector(vector, notebookId) {
  const { minScore } = config.retrieval;
  return qdrant.search(config.qdrant.collection, {
    vector,
    filter: { must: [{ key: "notebookId", match: { value: notebookId } }] },
    limit: config.retrieval.topK,
    with_payload: true,
    ...(typeof minScore === "number" ? { score_threshold: minScore } : {}),
  });
}

/**
 * Reciprocal Rank Fusion: combine several ranked result lists into one.
 * A chunk's fused score is the sum over each list it appears in of
 * 1 / (k + rank), where rank is its 1-based position in that list.
 * Chunks that rank highly across multiple queries bubble to the top.
 *
 * Keeps only the original hit plus the fusion bookkeeping; per-payload fields
 * (text/source/chunkIndex) are re-derived downstream from hit.payload via
 * mapHitToSource, so we don't duplicate them here. `source` is lifted out
 * because selectDiverseTopK needs it for the per-source cap.
 *
 * @param {Array<{ label: string, hits: any[] }>} rankedLists
 * @param {number} k
 */
function reciprocalRankFusion(rankedLists, k = config.retrieval.rrfK) {
  const fused = new Map();

  for (const { label, hits } of rankedLists) {
    hits.forEach((h, index) => {
      const rank = index + 1; // 1-based
      const contribution = 1 / (k + rank);
      const existing = fused.get(h.id);

      if (existing) {
        existing.rrfScore += contribution;
        existing.bestScore = Math.max(existing.bestScore, h.score);
        existing.matchedBy.push(label);
      } else {
        fused.set(h.id, {
          id: h.id,
          // Keep the original hit so timed YouTube/transcript metadata survives fusion.
          hit: h,
          source: h.payload?.source ?? null, // needed by selectDiverseTopK's per-source cap
          bestScore: h.score, // best raw vector similarity, for reference
          rrfScore: contribution,
          matchedBy: [label],
        });
      }
    });
  }

  return [...fused.values()].sort((a, b) => b.rrfScore - a.rrfScore);
}

/**
 * Take the top `finalK` fused chunks, capping how many may share the same
 * `source` so one dominant document/video can't crowd out other relevant
 * sources. Backfills from the remaining highest-scored chunks (ignoring the
 * cap) if too few distinct sources exist to fill finalK, so results never
 * shrink just because the collection has few sources.
 *
 * @param {Array<{ id: string, source: string|null }>} fused - already sorted by rrfScore desc
 * @param {number} finalK
 * @param {number} maxPerSource
 */
function selectDiverseTopK(fused, finalK, maxPerSource) {
  const selected = [];
  const perSourceCount = new Map();

  for (const item of fused) {
    if (selected.length >= finalK) break;
    const count = perSourceCount.get(item.source) ?? 0;
    if (count >= maxPerSource) continue;
    selected.push(item);
    perSourceCount.set(item.source, count + 1);
  }

  if (selected.length < finalK) {
    const selectedIds = new Set(selected.map((s) => s.id));
    for (const item of fused) {
      if (selected.length >= finalK) break;
      if (selectedIds.has(item.id)) continue;
      selected.push(item);
    }
  }

  return selected;
}

/**
 * Multi-query retrieval: expand the query into variants (typo-fixed, step-back,
 * a HyDE hypothetical document, and 3 sub-queries), search the vector store with
 * every variant, fuse the ranked result lists with Reciprocal Rank Fusion, and
 * keep the top `finalK`. Per-variant search failures degrade to an empty result
 * list rather than failing the whole retrieval, matching the fallback behavior
 * of queryRewriting/hydeDocuments.
 *
 * @param {string} query
 * @param {string} notebookId
 * @returns {Promise<{ queries: object, chunks: Array<{id, hit, source, bestScore, rrfScore, matchedBy: string[]}> }>}
 */
export async function retrieveChunks(query, notebookId) {
  // 1. Work out which languages the corpus is written in, then generate the
  //    rewritten variants and HyDE passages in parallel. The language lookup is
  //    cached and has to resolve first, since both prompts are steered by it.
  const targets = await foreignLanguageTargets(query, notebookId);
  if (targets.length) {
    console.log(
      "   → corpus languages to also search in:",
      targets.map((t) => `${t.script} (${(t.share * 100).toFixed(0)}%)`).join(", ")
    );
  }

  const [{ stepBack, rewritten, subQueries, translations }, hydes] =
    await Promise.all([
      queryRewriting(query, targets),
      hydeDocuments(query, targets),
    ]);

  // Variants translated into each corpus language. These are what let an
  // English question reach Devanagari chunks: searching the corpus in its own
  // language puts the query vector in the same region as the documents, instead
  // of relying on the embedding model's weaker cross-lingual alignment.
  const translated = translations.flatMap((t) => [
    { label: `rewritten:${t.script}`, text: t.rewritten },
    ...(Array.isArray(t.subQueries) ? t.subQueries : [])
      .slice(0, 2)
      .map((q, i) => ({ label: `subQuery${i + 1}:${t.script}`, text: q })),
  ]);

  // All variants we search with (labelled so we can see what matched what).
  const labelled = [
    { label: "rewritten", text: rewritten },
    { label: "stepBack", text: stepBack },
    ...hydes,
    ...subQueries.map((q, i) => ({ label: `subQuery${i + 1}`, text: q })),
    ...translated,
  ].filter((q) => typeof q.text === "string" && q.text.trim().length > 0);

  // 2. Embed all variants in one batched call, then search in parallel.
  //    A failed search for one variant degrades to [] rather than rejecting
  //    the whole Promise.all and taking the request down.
  const vectors = await embedTexts(labelled.map((q) => q.text));
  const resultsPerQuery = await Promise.all(
    vectors.map((v) =>
      searchByVector(v, notebookId).catch((err) => {
        console.error("   → vector search failed for a variant, skipping it:", err.message);
        return [];
      })
    )
  );

  // 3. Fuse the ranked lists with RRF, then keep the top `finalK` chunks,
  //    capped per source so one dominant document/video can't crowd out others.
  const rankedLists = labelled.map((q, i) => ({
    label: q.label,
    hits: resultsPerQuery[i],
  }));
  const fused = reciprocalRankFusion(rankedLists);
  const chunks = selectDiverseTopK(
    fused,
    config.retrieval.finalK,
    config.retrieval.maxPerSource
  );

  return {
    queries: {
      original: query,
      rewritten,
      stepBack,
      subQueries,
      // Kept for API compatibility: previously a single HyDE string, now the
      // query-language passage, with any corpus-language ones alongside it.
      hyde: hydes.find((h) => h.label === "hyde")?.text ?? "",
      hydes,
      translations,
    },
    chunks,
  };
}

/**
 * RAG query pipeline: multi-query retrieve (rewrite + HyDE + RRF), then stream
 * the chat model's answer token-by-token as it generates, using only that
 * retrieved context.
 *
 * `onSources` fires once, right after retrieval settles and before any tokens
 * are generated — the client gets citation metadata up front so inline [n]
 * markers are resolvable the moment they stream in. `onToken` fires per
 * text delta. `signal` aborts the underlying OpenAI stream if the caller
 * (an HTTP response) goes away mid-generation.
 *
 * @param {string} query
 * @param {string} notebookId
 * @param {{ onSources?: (sources: object[]) => void, onToken?: (text: string) => void, signal?: AbortSignal }} [handlers]
 */
export async function streamAnswerQuery(query, notebookId, { onSources, onToken, signal } = {}) {
  // 1. Multi-query retrieval: rewrite / step-back / HyDE / sub-queries + RRF.
  const { queries, chunks } = await retrieveChunks(query, notebookId);

  const sources = chunks.map((chunk, i) => {
    // mapHitToSource sets `score` from the raw vector similarity (hit.score);
    // we keep that meaning and expose the fusion score separately as rrfScore.
    const source = mapHitToSource(chunk.hit);
    return {
      ...source,
      // The number the model cites this chunk by, and the client's key for
      // resolving an inline [n] marker back to this source. Stable and 1-based:
      // it must survive the client re-sorting sources for display, so it can't
      // be re-derived from array position downstream.
      citation: i + 1,
      matchedBy: chunk.matchedBy,
      bestScore: chunk.bestScore,
      rrfScore: chunk.rrfScore,
    };
  });

  if (sources[0]) {
    console.log(
      `   → top source meta: type=${sources[0].sourceType} start=${sources[0].startSec} watchUrl=${sources[0].watchUrl} matchedBy=${sources[0].matchedBy?.join(",")}`
    );
  }

  onSources?.(sources);

  if (sources.length === 0) {
    const answer = "I couldn't find anything relevant in the indexed documents.";
    onToken?.(answer);
    return { query, answer, sources: [], queries };
  }

  // 2. Build context and stream a grounded answer.
  const context = sources
    .map((s) => `[${s.citation}] (source: ${s.source})\n${s.text}`)
    .join("\n\n");

  try {
    return await generateAnswerStream(query, context, sources, queries, { onToken, signal });
  } catch (err) {
    if (err.name === "APIUserAbortError" || signal?.aborted) throw err;
    console.error(
      "   → streamed answer generation failed, falling back to raw excerpts:",
      err.message
    );
    const fallback =
      "I couldn't generate a summary due to an error, but here are the most relevant excerpts I found:\n\n" +
      sources
        .slice(0, 3)
        .map((s) => `• (${s.source}) ${s.text.slice(0, 300)}`)
        .join("\n\n");
    onToken?.(fallback);
    return { query, answer: fallback, sources, queries };
  }
}

// Conservative vs GPT-4o's ~128k token context (roughly 4 chars/token) —
// leaves headroom for the prompt and response. Most single sources (even a
// 100+ page book) fit well under this; only truncated as a last resort.
const SUMMARY_CHAR_BUDGET = 100_000;

/** Every chunk belonging to one source, in original document order. */
async function fetchSourceChunks(notebookId, sourceId) {
  const points = [];
  let offset;
  do {
    const res = await qdrant.scroll(config.qdrant.collection, {
      filter: {
        must: [
          { key: "notebookId", match: { value: notebookId } },
          { key: "sourceId", match: { value: sourceId } },
        ],
      },
      limit: 256,
      offset,
      with_payload: ["text", "chunkIndex", "source"],
      with_vector: false,
    });
    points.push(...res.points);
    offset = res.next_page_offset ?? undefined;
  } while (offset != null);

  points.sort((a, b) => (a.payload?.chunkIndex ?? 0) - (b.payload?.chunkIndex ?? 0));
  return points;
}

/**
 * Summarize one entire source, rather than answering a question about it.
 * Deliberately skips the whole retrieveChunks/RRF pipeline — "summarize this"
 * has no meaningful semantic-search match, so instead of a top-K retrieval
 * this pulls every chunk of the source, in order, and hands the model the
 * whole thing. No inline citations are produced (the whole source was the
 * input, so per-passage attribution isn't meaningful the way it is for a
 * targeted question). Streams the summary token-by-token like streamAnswerQuery.
 *
 * @param {string} notebookId
 * @param {string} sourceId
 * @param {{ onToken?: (text: string) => void, signal?: AbortSignal }} [handlers]
 */
export async function streamSummarizeSource(notebookId, sourceId, { onToken, signal } = {}) {
  const points = await fetchSourceChunks(notebookId, sourceId);

  if (points.length === 0) {
    const answer = "This source hasn't finished indexing yet, or has no extractable text.";
    onToken?.(answer);
    return { answer, sources: [], queries: {} };
  }

  const sourceTitle = points[0].payload?.source ?? "this source";
  let combined = points.map((p) => p.payload?.text ?? "").join("\n\n");
  let truncated = false;
  if (combined.length > SUMMARY_CHAR_BUDGET) {
    combined = combined.slice(0, SUMMARY_CHAR_BUDGET);
    truncated = true;
  }

  const stream = await openai.chat.completions.create(
    {
      model: config.openai.chatModel,
      temperature: 0.2,
      stream: true,
      messages: [
        {
          role: "system",
          content: [
            "You summarize a single source document clearly and thoroughly.",
            "Cover the main topics, structure, and key points. Use headings or bullet points where helpful.",
            "Base the summary strictly on the provided text — do not add outside knowledge.",
          ].join("\n"),
        },
        {
          role: "user",
          content:
            `Source: ${sourceTitle}\n\n"""\n${combined}\n"""` +
            (truncated
              ? "\n\n(Note: this source was too long to include in full; the summary covers only the beginning of the document.)"
              : ""),
        },
      ],
    },
    { signal }
  );

  let answer = "";
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) {
      answer += delta;
      onToken?.(delta);
    }
  }

  return { answer: answer.trim(), sources: [], queries: {} };
}

/**
 * Stream the final grounded answer token-by-token via the OpenAI chat
 * completions streaming API, forwarding each text delta to `onToken` as it
 * arrives. `signal` lets the caller cancel the underlying request (e.g. the
 * client disconnected) without waiting for it to finish.
 */
async function generateAnswerStream(query, context, sources, queries, { onToken, signal } = {}) {
  const stream = await openai.chat.completions.create(
    {
      model: config.openai.chatModel,
      temperature: 0.2,
      stream: true,
      messages: [
        {
          role: "system",
          content: [
            "You are a question-answering assistant. Answer the user's question using ONLY the information in the provided context.",
            "Rules:",
            "- Base every claim strictly on the context. Do not use outside knowledge or make assumptions.",
            '- If the context does not contain the answer, reply exactly: "I don\'t know based on the provided context."',
            "- If the context is partially relevant, answer what you can and state what is missing.",
            '- Be concise and factual. Do not add preamble like "Based on the context...".',
            "- Quote or reference specific details from the context when relevant.",
            "",
            "Citations:",
            "- Each context passage is labelled with a number, e.g. [3]. Cite the passage a statement came from by putting that marker at the end of the sentence or list item it supports.",
            "- Use the exact bracket form [3]. For several passages, write them adjacently: [1][4]. Never write ranges like [1-3] or lists like [1, 4].",
            "- Only cite numbers that appear in the context, and only for passages you actually used. Never invent a number.",
            "- Cite the specific passages that support a claim rather than appending every number to every sentence.",
          ].join("\n"),
        },
        {
          role: "user",
          content: `Context:\n"""\n${context}\n"""\n\nQuestion: ${query}`,
        },
      ],
    },
    { signal }
  );

  let answer = "";
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) {
      answer += delta;
      onToken?.(delta);
    }
  }

  return { query, answer: answer.trim(), sources, queries };
}