import { Worker } from "bullmq";
import { connection } from "./queue.js";
import { INDEXING_QUEUE } from "./config.js";
import { migrate } from "./db.js";
import {
  indexDocument,
  indexWebUrl,
  indexYoutubeUrl,
  indexTranscript,
} from "./indexer.js";
import * as store from "./store.js";

await migrate();

// Worker that consumes indexing jobs enqueued by the /notebooks/:notebookId/sources*
// routes and runs file / web / youtube pipelines into Qdrant.
const indexingWorker = new Worker(
  INDEXING_QUEUE,
  async (job) => {
    const { sourceType, filePath, originalName, mimeType, url, notebookId, sourceId } =
      job.data;

    // Surfaced to the client by GET /index/:jobId as `progress`. Fire-and-forget
    // with the rejection swallowed: a Redis hiccup while reporting a percentage
    // must not fail an otherwise healthy indexing job.
    const onProgress = (pct) => {
      job.updateProgress(pct).catch(() => {});
    };

    if (sourceType === "file" && filePath) {
      console.log(`📥 Indexing file job ${job.id}: ${originalName}`);
      const result = await indexDocument({
        filePath,
        originalName,
        mimeType,
        notebookId,
        sourceId,
        onProgress,
      });
      console.log(`   → ${result.chunks} chunk(s) indexed`);
      return result;
    }

    if (sourceType === "youtube" && url) {
      console.log(`📥 Indexing YouTube job ${job.id}: ${url}`);
      const result = await indexYoutubeUrl(url, { notebookId, sourceId, onProgress });
      console.log(`   → ${result.chunks} chunk(s) indexed`);
      return result;
    }

    if (sourceType === "web" && url) {
      console.log(`📥 Indexing web job ${job.id}: ${url}`);
      const result = await indexWebUrl(url, { notebookId, sourceId, onProgress });
      console.log(`   → ${result.chunks} chunk(s) indexed`);
      return result;
    }
    if (sourceType === "transcript" && filePath) {
      console.log(`📥 Indexing transcript job ${job.id}: ${originalName}`);
      const result = await indexTranscript({
        filePath,
        originalName,
        url,
        notebookId,
        sourceId,
        onProgress,
      });
      console.log(`   → ${result.chunks} chunk(s) indexed`);
      return result;
    }

    throw new Error(
      "Indexing job missing a valid source (filePath or sourceType+url)"
    );
  },
  { connection, concurrency: 2 }
);

// Queries are answered synchronously in the API process and streamed over
// SSE (see controllers/queryController.js) — no query worker needed here.

indexingWorker.on("completed", (job) => {
  console.log(`✅ [indexing] job ${job.id} completed`);
  const { sourceId } = job.data;
  if (sourceId) {
    const title = job.returnvalue?.source;
    const chunks = job.returnvalue?.chunks;
    store
      .updateSource(sourceId, {
        status: "indexed",
        ...(title ? { title } : {}),
        ...(typeof chunks === "number" ? { chunkCount: chunks } : {}),
      })
      .catch(() => {});
  }
});
indexingWorker.on("failed", (job, err) => {
  console.error(`❌ [indexing] job ${job?.id} failed:`, err.message);
  const sourceId = job?.data?.sourceId;
  if (sourceId) {
    store.updateSource(sourceId, { status: "failed", error: err.message }).catch(() => {});
  }
});

console.log(
  `👷 Indexing worker started. pid=${process.pid}. Waiting for jobs...`
);
