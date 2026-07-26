/** Strip tags/entities from HTML-ish content and collapse whitespace. */
export function stripHtml(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** Read a zip entry as UTF-8 text, or "" if missing. */
export function readZipEntryText(zip, entryPath) {
  const entry = zip.getEntry(entryPath);
  return entry ? entry.getData().toString("utf-8") : "";
}

/** Pull a double-quoted attribute value from an XML/HTML tag string. */
export function extractAttr(tag, attr) {
  const m = tag.match(new RegExp(`${attr}="([^"]*)"`));
  return m ? m[1] : null;
}
