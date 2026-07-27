import fs from "node:fs/promises";
// Import the lib entry directly to avoid pdf-parse's debug-mode file read on import.
import pdfParse from "pdf-parse/lib/pdf-parse.js";

/** Read a PDF from disk and return its raw text. */
export async function extractPdf(filePath) {
  const buffer = await fs.readFile(filePath);
  const data = await pdfParse(buffer);
  return data.text;
}

/**
 * Read a PDF and return its text broken out per page, instead of pdf-parse's
 * default of flattening every page into one string. pdf-parse already walks
 * pages one at a time internally (see its `pagerender` option) — it just
 * throws the boundaries away by the time it returns `data.text`. Hooking
 * `pagerender` ourselves lets us keep them, which is what makes a citation
 * able to point at a specific page instead of an arbitrary character offset.
 *
 * @returns {Promise<{ pages: string[] }>} pages[i] is the text of page i+1.
 */
export async function extractPdfPages(filePath) {
  const buffer = await fs.readFile(filePath);
  const pages = [];

  await pdfParse(buffer, {
    pagerender: (pageData) =>
      pageData.getTextContent({ normalizeWhitespace: false, disableCombineTextItems: false }).then((textContent) => {
        let lastY;
        let text = "";
        for (const item of textContent.items) {
          text += lastY === item.transform[5] || !lastY ? item.str : `\n${item.str}`;
          lastY = item.transform[5];
        }
        pages.push(text);
        return text;
      }),
  });

  return { pages };
}
