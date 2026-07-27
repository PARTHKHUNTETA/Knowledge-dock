import path from "node:path";
import { uploadDir } from "../middleware/upload.js";
import { renderPdfPage } from "../pdfPageRenderer.js";

// --- GET /pdf-pages/:filename/:pageNumber : a single rendered PDF page as a PNG ---
export async function getPdfPage(req, res) {
  const filename = path.basename(req.params.filename);
  if (path.join(uploadDir, filename) !== path.join(uploadDir, req.params.filename)) {
    return res.status(400).json({ error: "Invalid filename" });
  }
  if (path.extname(filename).toLowerCase() !== ".pdf") {
    return res.status(400).json({ error: "Not a PDF" });
  }

  const pageNumber = Number(req.params.pageNumber);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return res.status(400).json({ error: "pageNumber must be a positive integer" });
  }

  try {
    const png = await renderPdfPage(filename, pageNumber);
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.send(png);
  } catch (err) {
    console.error("Failed to render PDF page:", err);
    return res.status(500).json({ error: "Failed to render page" });
  }
}
