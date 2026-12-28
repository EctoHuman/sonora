import type { LyricLine, LyricSyllable, ParsedLyrics } from './types.ts';

function toMs(min: string, sec: string, frac?: string): number {
  const m = Number(min);
  const s = Number(sec);
  let ms = 0;
  if (frac) {
    if (frac.length === 1) ms = Number(frac) * 100;
    else if (frac.length === 2) ms = Number(frac) * 10;
    else ms = Number(frac.slice(0, 3));
  }
  return m * 60_000 + s * 1000 + ms;
}

const LINE_TIME_RE = /\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]/g;
const WORD_TIME_RE = /<(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?>([^<]*)/g;
const META_RE = /^\[(ti|ar|al|offset):([^\]]*)\]$/i;

/**
 * Parses both standard line-synced LRC and Enhanced LRC (ELRC) containing
 * `<mm:ss.xx>` word/syllable timestamps. Supports multi-timestamp chorus lines
 * and `[offset:+/-ms]` adjustments.
 */
export function parseLrc(content: string): ParsedLyrics {
  const rawLines = content.split(/\r?\n/);
  const lines: LyricLine[] = [];
  let offsetMs = 0;
  let title: string | undefined;
  let artist: string | undefined;
  let album: string | undefined;
  let hasWordTags = false;

  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const meta = trimmed.match(META_RE);
    if (meta) {
      const key = meta[1].toLowerCase();
      const val = meta[2].trim();
      if (key === 'offset') {
        const parsed = Number.parseInt(val, 10);
        if (!Number.isNaN(parsed)) offsetMs = parsed;
      } else if (key === 'ti') {
        title = val;
      } else if (key === 'ar') {
        artist = val;
      } else if (key === 'al') {
        album = val;
      }
      continue;
    }

    LINE_TIME_RE.lastIndex = 0;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    let lastEnd = 0;
    while ((match = LINE_TIME_RE.exec(trimmed)) !== null) {
      timestamps.push(toMs(match[1], match[2], match[3]));
      lastEnd = match.index + match[0].length;
    }
    if (timestamps.length === 0) continue;

    const body = trimmed.slice(lastEnd).trim();
    WORD_TIME_RE.lastIndex = 0;
    const wordMatches: { startMs: number; text: string }[] = [];
    let wMatch: RegExpExecArray | null;
    while ((wMatch = WORD_TIME_RE.exec(body)) !== null) {
      const wordText = wMatch[4];
      if (!wordText) continue;
      wordMatches.push({
        startMs: toMs(wMatch[1], wMatch[2], wMatch[3]),
        text: wordText,
      });
    }

    if (wordMatches.length > 0) {
      hasWordTags = true;
    }

    const cleanText =
      wordMatches.length > 0
        ? wordMatches.map((w) => w.text).join('').replace(/\s+/g, ' ').trim()
        : body;

    if (!cleanText) continue;

    for (const ts of timestamps) {
      const shiftedStart = Math.max(0, ts + offsetMs);
      let syllables: LyricSyllable[] | undefined;

      if (wordMatches.length > 0) {
        const baseOffset = ts - wordMatches[0].startMs;
        syllables = wordMatches.map((w, idx) => {
          const sStart = Math.max(0, w.startMs + (idx === 0 ? 0 : 0) + offsetMs + (baseOffset > 5000 ? baseOffset : 0));
          const nextStart =
            idx + 1 < wordMatches.length
              ? Math.max(sStart + 50, wordMatches[idx + 1].startMs + offsetMs + (baseOffset > 5000 ? baseOffset : 0))
              : sStart + 500;
          return {
            text: w.text,
            startMs: sStart,
            endMs: nextStart,
          };
        });
      }

      lines.push({
        startMs: shiftedStart,
        endMs: shiftedStart + 4000,
        text: cleanText,
        syllables,
      });
    }
  }

  lines.sort((a, b) => a.startMs - b.startMs);

  // Fill line end times cleanly from the next line's start time.
  for (let i = 0; i < lines.length; i++) {
    const next = lines[i + 1];
    if (next && next.startMs > lines[i].startMs) {
      lines[i].endMs = next.startMs;
    }
    const lastSyl = lines[i].syllables?.[lines[i].syllables!.length - 1];
    if (lastSyl && lastSyl.endMs < lines[i].endMs) {
      lastSyl.endMs = Math.min(lines[i].endMs, lastSyl.startMs + 2500);
    }
  }

  return {
    format: hasWordTags ? 'elrc' : 'lrc',
    offsetMs,
    title,
    artist,
    album,
    lines,
  };
}
