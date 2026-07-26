/**
 * Parse SRT or WebVTT subtitle text into cue objects.
 * @param {string} raw
 * @returns {{ index: number, startMs: number, endMs: number, text: string }[]}
 */
export function parseTranscript(raw) {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  const withoutHeader = normalized.replace(/^WEBVTT[^\n]*\n+/i, '');

  const blocks = withoutHeader.split(/\n\n+/).filter(Boolean);
  const cues = [];

  for (const block of blocks) {
    const lines = block.split('\n').filter((line) => line.trim() !== '');
    if (!lines.length) continue;

    let timeLineIdx = 0;
    if (lines[0].includes('-->')) {
      timeLineIdx = 0;
    } else if (lines.length > 1 && lines[1].includes('-->')) {
      timeLineIdx = 1;
    } else {
      continue;
    }

    const timeMatch = lines[timeLineIdx].match(
      /(\d{1,2}:)?(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{1,2}:)?(\d{2}):(\d{2})[,.](\d{3})/,
    );
    if (!timeMatch) continue;

    const startMs = toMs(timeMatch[1], timeMatch[2], timeMatch[3], timeMatch[4]);
    const endMs = toMs(timeMatch[5], timeMatch[6], timeMatch[7], timeMatch[8]);
    const text = lines
      .slice(timeLineIdx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!text) continue;

    cues.push({
      index: cues.length + 1,
      startMs,
      endMs,
      text,
    });
  }

  return cues;
}

function toMs(hoursPart, m, s, ms) {
  const h = hoursPart ? Number(hoursPart.replace(':', '')) : 0;
  return h * 3600000 + Number(m) * 60000 + Number(s) * 1000 + Number(ms);
}
