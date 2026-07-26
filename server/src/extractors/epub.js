import AdmZip from "adm-zip";
import { stripHtml, readZipEntryText, extractAttr } from "./common.js";

/** Extract chapter text from an .epub, in spine order. */
export function extractEpub(filePath) {
  const zip = new AdmZip(filePath);

  const container = readZipEntryText(zip, "META-INF/container.xml");
  const opfPath = container.match(/full-path="([^"]+)"/)?.[1];
  if (!opfPath) return "";

  const opfDir = opfPath.includes("/")
    ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1)
    : "";
  const opf = readZipEntryText(zip, opfPath);

  const manifest = new Map();
  for (const itemTag of opf.match(/<item\b[^>]*>/g) || []) {
    const id = extractAttr(itemTag, "id");
    const href = extractAttr(itemTag, "href");
    if (id && href) manifest.set(id, href);
  }

  const spineIds = [...opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/g)].map(
    (m) => m[1]
  );

  const chapters = spineIds
    .map((id) => manifest.get(id))
    .filter(Boolean)
    .map((href) => stripHtml(readZipEntryText(zip, opfDir + href)))
    .filter(Boolean);

  return chapters.join("\n\n");
}
