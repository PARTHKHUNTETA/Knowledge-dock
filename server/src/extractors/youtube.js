import { fetchTranscript } from "youtube-transcript";

/**
 * Extract a YouTube video id from common URL shapes.
 * @param {string} url
 * @returns {string | null}
 */
export function extractYoutubeVideoId(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      return parsed.pathname.split("/").filter(Boolean)[0] || null;
    }

    if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
      if (parsed.searchParams.get("v")) return parsed.searchParams.get("v");
      const parts = parsed.pathname.split("/").filter(Boolean);
      if (parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") {
        return parts[1] || null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Build a YouTube watch URL that jumps to a timestamp.
 * @param {string} videoId
 * @param {number} startSec
 */
export function youtubeWatchUrl(videoId, startSec = 0) {
  const t = Math.max(0, Math.floor(startSec));
  return `https://www.youtube.com/watch?v=${videoId}&t=${t}s`;
}

/**
 * Fetch the title of a YouTube video.
 * @param {string} url
 * @returns {Promise<string | null>}
 */
async function fetchYoutubeTitle(url) {
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
  const res = await fetch(endpoint);
  if (!res.ok) return null;
  const data = await res.json();
  return typeof data.title === "string" ? data.title.trim() : null;
}

/**
 * Fetch timed transcript cues for a YouTube URL.
 * @param {string} url
 * @returns {Promise<{ videoId: string, title: string, url: string, cues: Array<{ text: string, startSec: number, endSec: number }> }>}
 */
export async function fetchYoutubeTranscript(url) {
  const name = (await fetchYoutubeTitle(url)) || "YouTube";
  const videoId = extractYoutubeVideoId(url);
  const title = `${name} (${videoId})`;
  if (!videoId) {
    throw new Error("Invalid YouTube URL — could not find a video id");
  }

  const segments = await fetchTranscript(videoId);
  if (!Array.isArray(segments) || segments.length === 0) {
    throw new Error("No transcript available for this YouTube video");
  }

  // youtube-transcript may return offsets/durations in ms (srv3) or seconds
  // (classic). Prefer ms when values look too large for seconds.
  const looksLikeMs = segments.some(
    (s) => Number(s.duration) > 100 || Number(s.offset) > 10_000
  );
  const unit = looksLikeMs ? 1000 : 1;

  const cues = segments
    .map((seg) => {
      const startSec = Number(seg.offset) / unit;
      const durationSec = Number(seg.duration) / unit;
      return {
        text: String(seg.text || "")
          .replace(/\s+/g, " ")
          .trim(),
        startSec,
        endSec: startSec + durationSec,
      };
    })
    .filter((c) => c.text);


  if (cues.length === 0) {
    throw new Error("Transcript was empty after parsing");
  }

  return {
    videoId,
    title,
    url: youtubeWatchUrl(videoId, 0),
    cues,
  };
}
