import OpenAI from "openai";
import { config } from "./config.js";

// Shared OpenAI client used for both embeddings and chat completions.
export const openai = new OpenAI({ apiKey: config.openai.apiKey });

/** Create an embedding vector for a single piece of text. */
export async function embedText(text) {
  const res = await openai.embeddings.create({
    model: config.openai.embeddingModel,
    input: text,
  });
  return res.data[0].embedding;
}

/**
 * Create embeddings for many texts (batched to stay within limits).
 *
 * `onProgress(embedded, total)` fires after each batch. Embedding is the long
 * pole when indexing a large source, so this is what makes a real progress bar
 * possible rather than a single jump at the end.
 *
 * @param {string[]} texts
 * @param {{ batchSize?: number, onProgress?: (embedded: number, total: number) => void }} [options]
 */
export async function embedTexts(texts, { batchSize = 100, onProgress } = {}) {
  const vectors = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const res = await openai.embeddings.create({
      model: config.openai.embeddingModel,
      input: batch,
    });
    // Sort by the API's index field rather than trusting array order,
    // so vectors[i] always corresponds to texts[i].
    const ordered = [...res.data].sort((a, b) => a.index - b.index);
    for (const item of ordered) vectors.push(item.embedding);
    onProgress?.(vectors.length, texts.length);
  }
  return vectors;
}