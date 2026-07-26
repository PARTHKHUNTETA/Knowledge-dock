import fs from "node:fs/promises";

/** Read a plain-text file as UTF-8. */
export async function extractPlainText(filePath) {
  return fs.readFile(filePath, "utf-8");
}
