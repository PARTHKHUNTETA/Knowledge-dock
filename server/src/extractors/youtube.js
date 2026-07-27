import { fetchTranscript } from "youtube-transcript";
import { config } from "../config.js";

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
 * Extract a playlist id (`list=`) from a YouTube URL.
 * @param {string} url
 * @returns {string | null}
 */
export function extractYoutubePlaylistId(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (
      host !== "youtube.com" &&
      host !== "m.youtube.com" &&
      host !== "music.youtube.com" &&
      host !== "youtu.be"
    ) {
      return null;
    }
    const list = parsed.searchParams.get("list");
    return list && list.trim() ? list.trim() : null;
  } catch {
    return null;
  }
}

/**
 * True when the URL should expand into every video in a playlist.
 * Any YouTube URL with a real `list=` id is treated as a playlist — including
 * the common share form `watch?v=…&list=…`. Mix / radio autoplay lists
 * (RD…, UL…, LL…) are rejected.
 * @param {string} url
 */
export function isYoutubePlaylistUrl(url) {
  const listId = extractYoutubePlaylistId(url);
  if (!listId) return false;
  // YouTube Mix / radio / Liked Videos autoplay ids — not real playlists.
  if (/^(RD|UL|LL)/i.test(listId)) return false;
  return true;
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
 * Resolve a playlist into ordered video entries via the YouTube Data API.
 * @param {string} playlistId
 * @returns {Promise<{ playlistId: string, title: string, videos: Array<{ videoId: string, title: string, url: string }> }>}
 */
export async function fetchPlaylistVideos(playlistId) {
  const apiKey = config.youtube.apiKey;
  if (!apiKey) {
    throw new Error(
      "Playlist URLs require YOUTUBE_API_KEY (YouTube Data API v3). Single video URLs work without it."
    );
  }

  const maxVideos = Math.max(1, config.youtube.maxPlaylistVideos);
  const metaUrl = new URL("https://www.googleapis.com/youtube/v3/playlists");
  metaUrl.searchParams.set("part", "snippet");
  metaUrl.searchParams.set("id", playlistId);
  metaUrl.searchParams.set("key", apiKey);

  const metaRes = await fetch(metaUrl);
  const metaBody = await metaRes.json().catch(() => ({}));
  if (!metaRes.ok) {
    const reason = metaBody?.error?.message || `HTTP ${metaRes.status}`;
    throw new Error(`Failed to load playlist: ${reason}`);
  }

  const playlistTitle =
    metaBody?.items?.[0]?.snippet?.title?.trim() || `Playlist ${playlistId}`;

  /** @type {Array<{ videoId: string, title: string, url: string }>} */
  const videos = [];
  let pageToken = "";

  while (videos.length < maxVideos) {
    const pageUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
    pageUrl.searchParams.set("part", "snippet,contentDetails");
    pageUrl.searchParams.set("playlistId", playlistId);
    pageUrl.searchParams.set(
      "maxResults",
      String(Math.min(50, maxVideos - videos.length))
    );
    pageUrl.searchParams.set("key", apiKey);
    if (pageToken) pageUrl.searchParams.set("pageToken", pageToken);

    const pageRes = await fetch(pageUrl);
    const pageBody = await pageRes.json().catch(() => ({}));
    if (!pageRes.ok) {
      const reason = pageBody?.error?.message || `HTTP ${pageRes.status}`;
      throw new Error(`Failed to list playlist videos: ${reason}`);
    }

    for (const item of pageBody.items || []) {
      const videoId =
        item?.contentDetails?.videoId || item?.snippet?.resourceId?.videoId;
      if (!videoId || typeof videoId !== "string") continue;
      const rawTitle = item?.snippet?.title;
      if (rawTitle === "Private video" || rawTitle === "Deleted video") continue;
      const title =
        typeof rawTitle === "string" && rawTitle.trim()
          ? rawTitle.trim()
          : videoId;
      videos.push({
        videoId,
        title,
        url: youtubeWatchUrl(videoId, 0),
      });
      if (videos.length >= maxVideos) break;
    }

    pageToken = pageBody.nextPageToken || "";
    if (!pageToken) break;
  }

  if (videos.length === 0) {
    throw new Error("Playlist has no public videos to index");
  }

  return { playlistId, title: playlistTitle, videos };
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
