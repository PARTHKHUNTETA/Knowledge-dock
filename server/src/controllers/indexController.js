import { enqueueIndexingJob, indexingQueue as indexingJob } from "../queue.js";

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

// --- POST /index : upload a file and enqueue a indexing job ---
export async function createIndexJob(req, res) {
  const file = req.file;
  if (!file) {
    return res.status(400).json({ error: "file is required" });
  }
  try {
    const job = await enqueueIndexingJob({
      sourceType: "file",
      filePath: file.path,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
    });

    return res.status(202).json({
      message: "File successfully uploaded and accepted for indexing",
      jobId: job.id,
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

// --- GET /index/:jobId : poll for the status/result of a indexing job ---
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

// --- POST /index/youtube : enqueue a YouTube URL for transcript indexing ---
export async function createIndexJobFromYoutube(req, res) {
  const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (!url || !isValidHttpUrl(url)) {
    return res.status(400).json({ error: "A valid YouTube url is required" });
  }

  try {
    const job = await enqueueIndexingJob({
      sourceType: "youtube",
      url,
    });

    return res.status(202).json({
      message: "YouTube URL accepted for indexing",
      jobId: job.id,
      poll: `/index/${job.id}`,
    });
  } catch (error) {
    console.error("Failed to queue YouTube URL for indexing:", error);
    return res.status(500).json({ error: "Failed to queue YouTube URL for indexing" });
  }
}

// --- POST /index/web : enqueue a web page URL for scrape indexing ---
export async function createIndexJobFromWeb(req, res) {
  const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
  if (!url || !isValidHttpUrl(url)) {
    return res.status(400).json({ error: "A valid web url is required" });
  }

  try {
    const job = await enqueueIndexingJob({
      sourceType: "web",
      url,
    });

    return res.status(202).json({
      message: "Web URL accepted for indexing",
      jobId: job.id,
      poll: `/index/${job.id}`,
    });
  } catch (error) {
    console.error("Failed to queue web URL for indexing:", error);
    return res.status(500).json({ error: "Failed to queue web URL for indexing" });
  }
}

// --- POST /index/transcript : enqueue a transcript file for indexing ---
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

  try {
    const job = await enqueueIndexingJob({
      sourceType: "transcript",
      filePath: file.path,
      originalName: file.originalname,
      mimeType: file.mimetype,
      ...(url ? { url } : {}),
    });

    return res.status(202).json({
      message: "Transcript file accepted for indexing",
      jobId: job.id,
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