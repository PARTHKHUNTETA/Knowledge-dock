import fs from "node:fs/promises";
import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import { uploadDir } from "./middleware/upload.js";

const cacheDir = path.join(uploadDir, ".page-cache");
await fs.mkdir(cacheDir, { recursive: true });

// pdfjs-dist has no DOM/OffscreenCanvas in Node, so it needs an explicit
// canvas factory. Must stay on the @napi-rs/canvas version pdfjs-dist itself
// bundles as an optional dependency (currently 0.1.x) — its Path2D/clip
// implementation isn't compatible across major versions of that package.
class NapiCanvasFactory {
  create(width, height) {
    const canvas = createCanvas(width, height);
    return { canvas, context: canvas.getContext("2d") };
  }
  reset(canvasAndContext, width, height) {
    canvasAndContext.canvas.width = width;
    canvasAndContext.canvas.height = height;
  }
  destroy(canvasAndContext) {
    canvasAndContext.canvas.width = 0;
    canvasAndContext.canvas.height = 0;
    canvasAndContext.canvas = null;
    canvasAndContext.context = null;
  }
}

function cachePath(filename, pageNumber) {
  return path.join(cacheDir, `${filename}-p${pageNumber}.png`);
}

/**
 * Render a single PDF page to a PNG buffer, isolated from the rest of the
 * document (unlike embedding the whole file in a viewer scrolled to a page).
 * Renders are cached to disk since a citation may be reopened repeatedly and
 * re-parsing+re-rendering the whole PDF each time is wasted work.
 */
export async function renderPdfPage(filename, pageNumber) {
  const cached = cachePath(filename, pageNumber);
  try {
    return await fs.readFile(cached);
  } catch {
    // not cached yet — fall through and render it
  }

  const filePath = path.join(uploadDir, filename);
  const data = new Uint8Array(await fs.readFile(filePath));

  const doc = await pdfjsLib.getDocument({
    data,
    CanvasFactory: NapiCanvasFactory,
    useSystemFonts: true,
  }).promise;

  try {
    const page = await doc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 1.5 });
    const factory = new NapiCanvasFactory();
    const { canvas, context } = factory.create(viewport.width, viewport.height);

    await page.render({ canvasContext: context, viewport, canvasFactory: factory }).promise;

    const png = await canvas.encode("png");
    await fs.writeFile(cached, png);
    return png;
  } finally {
    await doc.destroy();
  }
}
