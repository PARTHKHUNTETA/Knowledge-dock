import mammoth from "mammoth";

/** Extract raw text from a .docx file. */
export async function extractDocx(filePath) {
  const { value } = await mammoth.extractRawText({ path: filePath });
  return value;
}
