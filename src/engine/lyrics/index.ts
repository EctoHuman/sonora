import { parseLrc } from './lrcParser.ts';
import { parseLys } from './lysParser.ts';
import { parseSubtitle } from './subtitleParser.ts';
import { parseTtml } from './ttmlParser.ts';
import type { ActiveLyricState, LyricFormat, ParsedLyrics } from './types.ts';

export type { ActiveLyricState, LyricFormat, LyricLine, LyricSource, LyricSyllable, ParsedLyrics } from './types.ts';
export { parseLrc, parseLys, parseSubtitle, parseTtml };

export const LYRIC_PRIORITY: Record<LyricFormat, number> = {
  ttml: 1,
  elrc: 2,
  lys: 2,
  lrc: 3,
  sylt: 4,
  vtt: 5,
  srt: 6,
  plain: 7,
};

export function parsePlainLyrics(content: string): ParsedLyrics {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text, index) => ({
      startMs: index * 4000,
      endMs: (index + 1) * 4000,
      text,
    }));

  return {
    format: 'plain',
    offsetMs: 0,
    lines,
  };
}

/** Auto-detects format by extension or content signature and normalizes to ParsedLyrics. */
export function parseLyrics(content: string, filename?: string): ParsedLyrics {
  const ext = filename?.split('.').pop()?.toLowerCase();
  if (ext === 'ttml' || ext === 'xml' || /<tt[\s>]/i.test(content)) {
    return parseTtml(content);
  }
  if (ext === 'lys' || /^\[\d+\][^\r\n]+\(\d+,\d+\)/m.test(content)) {
    return parseLys(content);
  }
  if (ext === 'vtt' || /^\s*WEBVTT\b/i.test(content)) {
    return parseSubtitle(content);
  }
  if (ext === 'srt' || /^\s*\d+\s*\r?\n\d{2}:\d{2}:\d{2},\d{3}\s*-->/m.test(content)) {
    return parseSubtitle(content);
  }
  if (ext === 'lrc' || ext === 'elrc' || /\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/.test(content)) {
    return parseLrc(content);
  }
  return parsePlainLyrics(content);
}

/** Chooses the highest-fidelity lyric file from a list of sidecar filenames in the album folder. */
export function pickBestLyricFile(files: readonly string[]): string | undefined {
  const supported = files.filter((f) => /\.(ttml|xml|elrc|lys|lrc|vtt|srt|txt)$/i.test(f));
  if (supported.length === 0) return undefined;

  const rank = (name: string): number => {
    const ext = name.split('.').pop()?.toLowerCase() ?? 'plain';
    if (ext === 'xml') return LYRIC_PRIORITY.ttml;
    if (ext === 'txt') return LYRIC_PRIORITY.plain;
    return LYRIC_PRIORITY[ext as LyricFormat] ?? 99;
  };

  return [...supported].sort((a, b) => rank(a) - rank(b))[0];
}

/** Picks the higher-fidelity lyric object between two parsed candidates (e.g. embedded vs sidecar). */
export function pickHigherFidelityLyrics(
  a: ParsedLyrics | null | undefined,
  b: ParsedLyrics | null | undefined,
): ParsedLyrics | null {
  if (!a || a.lines.length === 0) return b && b.lines.length > 0 ? b : null;
  if (!b || b.lines.length === 0) return a;

  const rankA = LYRIC_PRIORITY[a.format] ?? 99;
  const rankB = LYRIC_PRIORITY[b.format] ?? 99;
  if (rankA !== rankB) {
    return rankA < rankB ? a : b;
  }
  // Tie-break: prefer richer line count (or embedded if identical).
  return b.lines.length > a.lines.length ? b : a;
}

/**
 * Finds the active line, syllable, line progress [0..1], and syllable wipe progress [0..1]
 * for the given playback position.
 */
export function getActiveLyricState(lyrics: ParsedLyrics | null, timeMs: number): ActiveLyricState {
  if (!lyrics || lyrics.lines.length === 0) {
    return { lineIndex: -1, syllableIndex: -1, lineProgress: 0, syllableProgress: 0 };
  }

  let lo = 0;
  let hi = lyrics.lines.length - 1;
  let found = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lyrics.lines[mid].startMs <= timeMs) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (found === -1) {
    return { lineIndex: -1, syllableIndex: -1, lineProgress: 0, syllableProgress: 0 };
  }

  const line = lyrics.lines[found];
  const duration = Math.max(1, line.endMs - line.startMs);
  const lineProgress = Math.max(0, Math.min(1, (timeMs - line.startMs) / duration));

  let syllableIndex = -1;
  let syllableProgress = 0;
  if (line.syllables && line.syllables.length > 0) {
    for (let i = 0; i < line.syllables.length; i++) {
      if (timeMs >= line.syllables[i].startMs) {
        syllableIndex = i;
      } else {
        break;
      }
    }
    if (syllableIndex >= 0) {
      const syl = line.syllables[syllableIndex];
      const sylDur = Math.max(1, syl.endMs - syl.startMs);
      syllableProgress = Math.max(0, Math.min(1, (timeMs - syl.startMs) / sylDur));
    }
  }

  return { lineIndex: found, syllableIndex, lineProgress, syllableProgress };
}
