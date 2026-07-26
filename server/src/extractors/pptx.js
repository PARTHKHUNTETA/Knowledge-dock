import AdmZip from "adm-zip";

/** Extract the text runs from every slide of a .pptx deck. */
export function extractPptx(filePath) {
  const zip = new AdmZip(filePath);
  const slideEntries = zip
    .getEntries()
    .filter((e) => /^ppt\/slides\/slide\d+\.xml$/.test(e.entryName))
    .sort((a, b) => {
      const na = Number(a.entryName.match(/slide(\d+)\.xml/)[1]);
      const nb = Number(b.entryName.match(/slide(\d+)\.xml/)[1]);
      return na - nb;
    });

  const slides = slideEntries.map((entry) => {
    const xml = entry.getData().toString("utf-8");
    const texts = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);
    return texts.join(" ");
  });
  return slides.join("\n\n");
}
