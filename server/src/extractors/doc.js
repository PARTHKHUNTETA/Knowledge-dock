import WordExtractor from "word-extractor";

/** Extract raw text from a legacy .doc file. */
export async function extractDoc(filePath) {
  const extractor = new WordExtractor();
  const doc = await extractor.extract(filePath);
  return doc.getBody();
}
