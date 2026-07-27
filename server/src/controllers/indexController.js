import crypto from "node:crypto";
import { enqueueIndexingJob, indexingQueue as indexingJob } from "../queue.js";
import * as store from "../store.js";
import {
  extractYoutubePlaylistId,
  fetchPlaylistVideos,
  isYoutubePlaylistUrl,
  youtubeWatchUrl,
} from "../extractors/youtube.js";

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function requireNotebook(req, res) {
  const notebook = await store.getNotebook(req.params.notebookId);
  if (!notebook) {
    res.status(404).json({ error: "Notebook not found" });
    return null;
  }
  return notebook;
}

// --- POST /notebooks/:notebookId/sources : upload a file and enqueue an indexing job ---
export async function createIndexJob(req, res) {
  const file = req.file;
  if (!file) {
    return res.status(400).json({ error: "file is required" });
  }
  const notebookId = req.params.notebookId;
  if (!(await requireNotebook(req, res))) return;

  try {
    const sourceId = crypto.randomUUID();
    await store.createSource({
      id: sourceId,
      notebookId,
      title: file.originalname,
      sourceType: "file",
      originalFilename: file.originalname,
      mimeType: file.mimetype,
    });

    const job = await enqueueIndexingJob({
      sourceType: "file",
      filePath: file.path,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      notebookId,
      sourceId,
    });

    await store.updateSource(sourceId, { jobId: job.id });

    return res.status(202).json({
      message: "File successfully uploaded and accepted for indexing",
      jobId: job.id,
      sourceId,
      file: {
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      },
    });
  } catch (error) {
    console.error("Failed to queue file for indexing:", error);
    return res.status(500).json({ error: "Failed to queue file for indexing" });
  }
}

// --- GET /index/:jobId : poll for the status/result of an indexing job ---
export async function getIndexJob(req, res) {
  try {
    const job = await indexingJob.getJob(req.params.jobId);
    if (!job) {
      return res.status(404).json({ error: "Job not found" });
    }

    const state = await job.getState();

    if (state === "completed") {
      return res.json({
        jobId: job.id,
        status: state,
        progress: job.progress,
        result: job.returnvalue,
      });
    }
    if (state === "failed") {
      return res.json({
        jobId: job.id,
        status: state,
        progress: job.progress,
        error: job.failedReason,
      });
    }

    return res.json({
      jobId: job.id,
      status: state,
      progress: job.progress,
    });
  } catch (err) {
    console.error("Failed to fetch indexing job:", err);
    return res.status(500).json({ error: "Failed to fetch job" });
  }
}

async function enqueueYoutubeVideoSource({ notebookId, title, url }) {
  const sourceId = crypto.randomUUID();
  await store.createSource({
    id: sourceId,
    notebookId,
    title,
    sourceType: "youtube",
    url,
  });

  const job = await enqueueIndexingJob({
    sourceType: "youtube",
    url,
    notebookId,
    sourceId,
  });

  await store.updateSource(sourceId, { jobId: job.id });

  return {
    sourceId,
    jobId: job.id,
    title,
    url,
    poll: `/index/${job.id}`,
  };
}

// --- POST /notebooks/:notebookId/sources/youtube : enqueue video or playlist ---
export async function createIndexJobFromYoutube(req, res) {
  const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (!url || !isValidHttpUrl(url)) {
    return res.status(400).json({ error: "A valid YouTube url is required" });
  }
  const notebookId = req.params.notebookId;
  if (!(await requireNotebook(req, res))) return;

  try {
    if (isYoutubePlaylistUrl(url)) {
      const playlistId = extractYoutubePlaylistId(url);
      const playlist = await fetchPlaylistVideos(playlistId);
      const sources = [];

      for (const video of playlist.videos) {
        sources.push(
          await enqueueYoutubeVideoSource({
            notebookId,
            title: video.title,
            url: video.url || youtubeWatchUrl(video.videoId, 0),
          })
        );
      }

      return res.status(202).json({
        message: `Playlist "${playlist.title}" accepted — ${sources.length} video(s) queued`,
        playlistId: playlist.playlistId,
        playlistTitle: playlist.title,
        sources,
      });
    }

    const source = await enqueueYoutubeVideoSource({
      notebookId,
      title: url,
      url,
    });

    return res.status(202).json({
      message: "YouTube URL accepted for indexing",
      jobId: source.jobId,
      sourceId: source.sourceId,
      poll: source.poll,
    });
  } catch (error) {
    console.error("Failed to queue YouTube URL for indexing:", error);
    const message = error?.message || "Failed to queue YouTube URL for indexing";
    const status = /YOUTUBE_API_KEY|Playlist URLs require/i.test(message)
      ? 400
      : 500;
    return res.status(status).json({ error: message });
  }
}

// --- POST /notebooks/:notebookId/sources/web : enqueue a web page URL for scrape indexing ---
export async function createIndexJobFromWeb(req, res) {
  const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (!url || !isValidHttpUrl(url)) {
    return res.status(400).json({ error: "A valid web url is required" });
  }
  const notebookId = req.params.notebookId;
  if (!(await requireNotebook(req, res))) return;

  try {
    const sourceId = crypto.randomUUID();
    await store.createSource({
      id: sourceId,
      notebookId,
      title: url,
      sourceType: "web",
      url,
    });

    const job = await enqueueIndexingJob({
      sourceType: "web",
      url,
      notebookId,
      sourceId,
    });

    await store.updateSource(sourceId, { jobId: job.id });

    return res.status(202).json({
      message: "Web URL accepted for indexing",
      jobId: job.id,
      sourceId,
      poll: `/index/${job.id}`,
    });
  } catch (error) {
    console.error("Failed to queue web URL for indexing:", error);
    return res.status(500).json({ error: "Failed to queue web URL for indexing" });
  }
}

// --- POST /notebooks/:notebookId/sources/transcript : enqueue a transcript file for indexing ---
export async function createIndexJobFromTranscript(req, res) {
  const file = req.file;
  if (!file) {
    return res.status(400).json({ error: "file is required" });
  }

  const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (rawUrl && !isValidHttpUrl(rawUrl)) {
    return res.status(400).json({ error: "url must be a valid http(s) URL when provided" });
  }
  const url = rawUrl || undefined;
  const notebookId = req.params.notebookId;
  if (!(await requireNotebook(req, res))) return;

  try {
    const sourceId = crypto.randomUUID();
    await store.createSource({
      id: sourceId,
      notebookId,
      title: file.originalname,
      sourceType: "transcript",
      originalFilename: file.originalname,
      mimeType: file.mimetype,
      ...(url ? { url } : {}),
    });

    const job = await enqueueIndexingJob({
      sourceType: "transcript",
      filePath: file.path,
      originalName: file.originalname,
      mimeType: file.mimetype,
      ...(url ? { url } : {}),
      notebookId,
      sourceId,
    });

    await store.updateSource(sourceId, { jobId: job.id });

    return res.status(202).json({
      message: "Transcript file accepted for indexing",
      jobId: job.id,
      sourceId,
      poll: `/index/${job.id}`,
      file: {
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      },
      ...(url ? { url } : {}),
    });
  } catch (error) {
    console.error("Failed to queue transcript for indexing:", error);
    return res.status(500).json({ error: "Failed to queue transcript for indexing" });
  }
}
