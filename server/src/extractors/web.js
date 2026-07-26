import * as cheerio from "cheerio";

/**
 * Fetch a web page and extract a readable title + body text.
 * @param {string} url
 * @returns {Promise<{ title: string, text: string, url: string }>}
 */
export async function scrapeWebPage(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "KnowledgeDockBot/1.0 (+local-dev)",
      Accept: "text/html,application/xhtml+xml",
    },
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch page (${response.status})`);
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  $("script, style, noscript, nav, footer, header, iframe, svg").remove();

  const title =
    $('meta[property="og:title"]').attr("content")?.trim() ||
    $("title").first().text().trim() ||
    url;

  const articleText = $("article").text().trim();
  const mainText = $("main").text().trim();
  const bodyText = $("body").text().trim();
  const text = (articleText || mainText || bodyText)
    .replace(/\s+/g, " ")
    .trim();

  if (!text) {
    throw new Error("No extractable text found on page");
  }

  return { title, text, url };
}
