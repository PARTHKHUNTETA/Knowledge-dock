/**
 * Qdrant client for the knowledge store.
 */
import { QdrantClient } from "@qdrant/js-client-rest";
import { config } from "./config.js";

export const qdrant = new QdrantClient({
  url: config.qdrant.url,
  ...(config.qdrant.apiKey ? { apiKey: config.qdrant.apiKey } : {}),
});

/**
 * Create the collection if it doesn't already exist.
 * Vector size must match the embedding model's dimensions.
 */
export async function ensureCollection() {
  const name = config.qdrant.collection;
  const exists = await qdrant.collectionExists(name);

  if (!exists.exists) {
    try {
      await qdrant.createCollection(name, {
        vectors: {
          size: config.openai.embeddingDimensions,
          distance: "Cosine",
        },
      });
      console.log(`🗂️  Created Qdrant collection "${name}"`);
    } catch (err) {
      // Another concurrent worker may have created it first (409 Conflict).
      const stillMissing = !(await qdrant.collectionExists(name)).exists;
      if (stillMissing) throw err;
    }
  }

  for (const field_name of ["notebookId", "sourceId"]) {
    try {
      await qdrant.createPayloadIndex(name, { field_name, field_schema: "keyword" });
    } catch {
      // Index already exists (or a concurrent process just created it) — fine.
    }
  }

  return name;
}

/** Delete every chunk belonging to a single indexed source. */
export async function deleteBySourceId(sourceId) {
  const name = config.qdrant.collection;
  await qdrant.delete(name, {
    wait: true,
    filter: { must: [{ key: "sourceId", match: { value: sourceId } }] },
  });
}

/** Delete every chunk belonging to a notebook (used when deleting the notebook itself). */
export async function deleteByNotebookId(notebookId) {
  const name = config.qdrant.collection;
  await qdrant.delete(name, {
    wait: true,
    filter: { must: [{ key: "notebookId", match: { value: notebookId } }] },
  });
}