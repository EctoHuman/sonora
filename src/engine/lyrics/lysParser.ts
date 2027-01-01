import type { LyricLine, LyricSyllable, ParsedLyrics } from './types.ts';

const LYS_LINE_RE = /^\[(\d+)\](.+)$/;
const LYS_WORD_RE = /([^(]+)\((\d+),(\d+)\)/g;

/**
 * Parses Lyricify Syllable (`.lys`) format:
 * `[property]word(startMs,durationMs)word2(startMs,durationMs)`
 */
export function parseLys(content: string): ParsedLyrics {
  const lines: LyricLine[] = [];

  for (const raw of content.split(/\r?\n/)) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    const lineMatch = trimmed.match(LYS_LINE_RE);
    if (!lineMatch) continue;

    const prop = Number.parseInt(lineMatch[1], 10);
    const body = lineMatch[2];
    const isBackground = prop === 6 || prop === 7 || prop === 8;
    const agent = prop === 4 || prop === 5 || prop === 7 ? 'v2' : 'v1';

    const syllables: LyricSyllable[] = [];
    LYS_WORD_RE.lastIndex = 0;
    let wMatch: RegExpExecArray | null;
    while ((wMatch = LYS_WORD_RE.exec(body)) !== null) {
      const text = wMatch[1];
      const startMs = Number.parseInt(wMatch[2], 10);
      const durMs = Number.parseInt(wMatch[3], 10);
      if (!text.trim() || Number.isNaN(startMs)) continue;
      syllables.push({
        text,
        startMs,
        endMs: startMs + Math.max(0, Number.isNaN(durMs) ? 300 : durMs),
      });
    }

    if (syllables.length === 0) continue;

    const startMs = syllables[0].startMs;
    const endMs = Math.max(startMs, syllables[syllables.length - 1].endMs);
    const text = syllables.map((s) => s.text).join('').replace(/\s+/g, ' ').trim();

    lines.push({
      startMs,
      endMs,
      text,
      agent,
      isBackground: isBackground || undefined,
      syllables,
    });
  }

  lines.sort((a, b) => a.startMs - b.startMs);

  return {
    format: 'lys',
    offsetMs: 0,
    lines,
  };
}
