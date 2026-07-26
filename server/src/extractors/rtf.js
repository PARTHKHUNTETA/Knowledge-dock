import fs from "node:fs/promises";

/** Best-effort plain-text extraction from RTF (strips control words/groups). */
export async function extractRtf(filePath) {
  const raw = await fs.readFile(filePath, "latin1");
  return raw
    .replace(/\{\\\*[^{}]*\}/g, "")
    .replace(/\\par[d]?\b/g, "\n")
    .replace(/\\tab\b/g, "\t")
    .replace(/\\'[0-9a-fA-F]{2}/g, "")
    .replace(/\\[a-zA-Z]+-?\d*[ ]?/g, "")
    .replace(/[{}]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
