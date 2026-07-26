import { extractPdf } from "./pdf.js";
import { extractDocx } from "./docx.js";
import { extractDoc } from "./doc.js";
import { extractXlsx } from "./xlsx.js";
import { extractPptx } from "./pptx.js";
import { extractEpub } from "./epub.js";
import { extractRtf } from "./rtf.js";
import { extractPlainText } from "./plainText.js";

/**
 * Dispatch to the right text extractor for a mime type. Throws for types
 * with no reliable pure-JS extractor (legacy .xls and .ppt are not supported).
 */
export function extractText(filePath, mimeType) {
  switch (mimeType) {
    case "application/pdf":
      return extractPdf(filePath);
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return extractDocx(filePath);
    case "application/msword":
      return extractDoc(filePath);
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return extractXlsx(filePath);
    case "application/vnd.ms-excel":
      throw new Error(
        "Legacy .xls files aren't supported — please save as .xlsx and re-upload."
      );
    case "application/vnd.openxmlformats-officedocument.presentationml.presentation":
      return extractPptx(filePath);
    case "application/vnd.ms-powerpoint":
      throw new Error(
        "Legacy .ppt files aren't supported — please save as .pptx and re-upload."
      );
    case "application/rtf":
      return extractRtf(filePath);
    case "application/epub+zip":
      return extractEpub(filePath);
    case "text/plain":
    case "text/markdown":
    case "text/x-markdown":
    case "text/csv":
    case "application/json":
      return extractPlainText(filePath);
    default:
      throw new Error(`Unsupported file type: ${mimeType}`);
  }
}
