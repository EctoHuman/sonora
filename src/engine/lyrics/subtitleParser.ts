import type { LyricLine, ParsedLyrics } from './types.ts';

function parseCueTimestamp(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  const parts = normalized.split(':');
  if (parts.length === 3) {
    return Math.round((Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2])) * 1000);
  }
  if (parts.length === 2) {
    return Math.round((Number(parts[0]) * 60 + Number(parts[1])) * 1000);
  }
  return Math.round(Number(normalized) * 1000);
}

const CUE_RE = /^(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})/;

/**
 * Parses both SRT and WebVTT subtitle files into the unified lyric structure.
 */
export function parseSubtitle(content: string): ParsedLyrics {
  const isVtt = /^\s*WEBVTT\b/i.test(content);
  const blocks = content.replace(/\r?\n/g, '\n').split(/\n{2,}/);
  const lines: LyricLine[] = [];

  for (const block of blocks) {
    const rawLines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length === 0) continue;
    if (rawLines[0].startsWith('WEBVTT') || rawLines[0].startsWith('NOTE')) continue;

    const timingIndex = rawLines.findIndex((l) => CUE_RE.test(l));
    if (timingIndex === -1) continue;

    const timingMatch = rawLines[timingIndex].match(CUE_RE);
    if (!timingMatch) continue;

    const startMs = parseCueTimestamp(timingMatch[1]);
    const endMs = Math.max(startMs, parseCueTimestamp(timingMatch[2]));
    const text = rawLines
      .slice(timingIndex + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!text) continue;
    lines.push({ startMs, endMs, text });
  }

  lines.sort((a, b) => a.startMs - b.startMs);

  return {
    format: isVtt ? 'vtt' : 'srt',
    offsetMs: 0,
    lines,
  };
}
