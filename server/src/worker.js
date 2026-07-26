import { Worker } from "bullmq";
import { connection } from "./queue.js";
import { INDEXING_QUEUE, QUERY_QUEUE } from "./config.js";
import {
  indexDocument,
  indexWebUrl,
  indexYoutubeUrl,
  indexTranscript,
} from "./indexer.js";
import { answerQuery } from "./retriever.js";

// Worker that consumes indexing jobs enqueued by the /index routes and runs
// file / web / youtube pipelines into Qdrant.
const indexingWorker = new Worker(
  INDEXING_QUEUE,
  async (job) => {
    const { sourceType, filePath, originalName, mimeType, url } = job.data;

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
        onProgress,
      });
      console.log(`   → ${result.chunks} chunk(s) indexed`);
      return result;
    }

    if (sourceType === "youtube" && url) {
      console.log(`📥 Indexing YouTube job ${job.id}: ${url}`);
      const result = await indexYoutubeUrl(url, { onProgress });
      console.log(`   → ${result.chunks} chunk(s) indexed`);
      return result;
    }

    if (sourceType === "web" && url) {
      console.log(`📥 Indexing web job ${job.id}: ${url}`);
      const result = await indexWebUrl(url, { onProgress });
      console.log(`   → ${result.chunks} chunk(s) indexed`);
      return result;
    }
    if (sourceType === "transcript" && filePath) {
      console.log(`📥 Indexing transcript job ${job.id}: ${originalName}`);
      const result = await indexTranscript({
        filePath,
        originalName,
        url,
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

// Worker that consumes query jobs enqueued by the /query route and runs the
// RAG pipeline: embed query -> search Qdrant -> generate an answer.
const queryWorker = new Worker(
  QUERY_QUEUE,
  async (job) => {
    console.log(`🔎 Query job ${job.id}: ${JSON.stringify(job.data.query)}`);
    const result = await answerQuery(job.data.query);

    console.log(result);
    console.log(`   → answered using ${result.sources.length} chunk(s)`);
    return result;
  },
  { connection, concurrency: 4 }
);

for (const [name, worker] of [
  ["indexing", indexingWorker],
  ["query", queryWorker],
]) {
  worker.on("completed", (job) =>
    console.log(`✅ [${name}] job ${job.id} completed`)
  );
  worker.on("failed", (job, err) =>
    console.error(`❌ [${name}] job ${job?.id} failed:`, err.message)
  );
}

console.log(
  `👷 Workers started (indexing + query). pid=${process.pid}. Waiting for jobs...`
);
