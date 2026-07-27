import { Queue } from "bullmq";
import { config, INDEXING_QUEUE } from "./config.js";

// BullMQ needs `maxRetriesPerRequest: null` on the connection it uses.
// Built in config from REDIS_URL or REDIS_HOST/PORT.
export const connection = config.redis;

// Queries run synchronously in the request/response cycle and stream their
// answer back over SSE (see controllers/queryController.js) rather than going
// through a queue — only indexing is slow/long-running enough to need one.
export const indexingQueue = new Queue(INDEXING_QUEUE, { connection });

/**
 * Enqueue a job telling the worker to index a file or URL source.
 * @param {{ sourceType: 'file'|'youtube'|'web'|'transcript', filePath?: string, originalName?: string, mimeType?: string, size?: number, url?: string, notebookId: string, sourceId: string }} payload
 */
export async function enqueueIndexingJob(payload) {
  return indexingQueue.add("index-source", payload, {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 500,
  });
}