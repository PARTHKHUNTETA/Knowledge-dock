import "dotenv/config";

/**
 * BullMQ/ioredis connection options. Railway Redis provides REDIS_URL
 * (redis:// or rediss://); local docker-compose uses REDIS_HOST/PORT.
 *
 * connectTimeout + limited retries avoid hanging HTTP requests forever when
 * Redis is unreachable (common misconfig on Railway: defaulting to 127.0.0.1).
 */
function redisConnectionFromEnv() {
  const base = {
    maxRetriesPerRequest: null, // required by BullMQ
    connectTimeout: 10_000,
    enableOfflineQueue: false,
    retryStrategy(times) {
      if (times > 3) return null; // stop reconnecting; surface the error
      return Math.min(times * 200, 1000);
    },
  };

  const url = process.env.REDIS_URL;
  if (url) {
    const parsed = new URL(url);
    return {
      ...base,
      host: parsed.hostname,
      port: Number(parsed.port) || 6379,
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      tls: parsed.protocol === "rediss:" ? {} : undefined,
    };
  }

  return {
    ...base,
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT) || 6379,
  };
}

export const config = {
  port: Number(process.env.PORT) || 8000,
  // Local Docker default matches server/docker-compose.yml `postgres` service.
  // Railway: set DATABASE_URL to the Postgres plugin connection string.
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://knowledgedock:knowledgedock@127.0.0.1:5432/knowledgedock",
  defaultUserEmail:
    process.env.DEFAULT_USER_EMAIL || "local@knowledgedock.local",
  defaultUserName: process.env.DEFAULT_USER_NAME || "Local User",
  redis: redisConnectionFromEnv(),
  qdrant: {
    url: process.env.QDRANT_URL || "http://127.0.0.1:6333",
    apiKey: process.env.QDRANT_API_KEY || undefined,
    collection: process.env.QDRANT_COLLECTION || "documents",
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    // text-embedding-3-small -> 1536 dims, text-embedding-3-large -> 3072 dims
    embeddingModel: process.env.EMBEDDING_MODEL || "text-embedding-3-small",
    embeddingDimensions: Number(process.env.EMBEDDING_DIMENSIONS) || 1536,
    chatModel: process.env.CHAT_MODEL || "gpt-4o",
  },
  youtube: {
    // Required to expand playlist URLs into per-video indexing jobs.
    apiKey: process.env.YOUTUBE_API_KEY || undefined,
    // Hard cap so a huge playlist cannot flood the queue / OpenAI budget.
    maxPlaylistVideos: Number(process.env.YOUTUBE_MAX_PLAYLIST_VIDEOS) || 50,
  },
  chunking: {
    chunkSize: Number(process.env.CHUNK_SIZE) || 800,
    chunkOverlap: Number(process.env.CHUNK_OVERLAP) || 200,
    // Chunks shorter than this (stray page numbers, running titles/headers,
    // near-empty PDF pages) carry no retrievable signal and get dropped
    // before embedding rather than indexed as noise.
    minChunkChars: Number(process.env.MIN_CHUNK_CHARS) || 40,
  },
  retrieval: {
    topK: Number(process.env.RETRIEVAL_TOP_K) || 10, // per-query candidates from Qdrant
    // Reciprocal Rank Fusion constant. The literature default (60) was tuned for
    // much deeper candidate lists; with a shallow topK it over-dampens rank
    // differences so fusion degrades into "how many variants matched" rather
    // than "how highly ranked." Smaller k keeps rank position meaningful here.
    rrfK: Number(process.env.RRF_K) || 15,
    finalK: Number(process.env.RETRIEVAL_FINAL_K) || 15, // docs kept after fusion
    // Cap on how many of the final chunks may come from the same source
    // document, so one dominant source can't crowd out other relevant ones.
    maxPerSource: Number(process.env.RETRIEVAL_MAX_PER_SOURCE) || 4,
    // Minimum cosine similarity a chunk must clear to be returned by Qdrant at
    // all. Vector search always returns its "nearest" K neighbors regardless
    // of how dissimilar they actually are, so this trims the genuinely
    // degenerate tail (near-zero matches). Kept deliberately low: measured
    // against this collection, a truly unrelated chunk can still score
    // 0.17-0.22 — squarely inside the 0.13-0.24 range of real matches for the
    // same query — so cosine similarity alone can't reliably separate
    // "irrelevant" from "relevant" here. That's a job for the LLM's own
    // semantic judgment (see generateAnswerStream's citation filtering),
    // not a similarity cutoff; a real fix at this layer would need a
    // cross-encoder/reranker over (query, chunk) pairs, not a bigger number.
    minScore: Number(process.env.RETRIEVAL_MIN_SCORE) || 0.3,
  },
};

// Name of the BullMQ indexing queue. Queries stream synchronously over SSE
// (see controllers/queryController.js) and don't go through a queue.
export const INDEXING_QUEUE = "file-indexing";