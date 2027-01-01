import type { LyricLine, LyricSyllable, ParsedLyrics } from './types.ts';

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));
}

/**
 * Parses TTML timestamps:
 * - "HH:MM:SS.mmm" / "MM:SS.mmm" / "SS.mmm"
 * - "12.5s" / "450ms" / "1.2m" / "1h"
 */
export function parseTtmlTime(raw: string): number {
  const value = raw.trim();
  if (!value) return 0;

  if (value.endsWith('ms')) {
    return Math.round(parseFloat(value.slice(0, -2)));
  }
  if (value.endsWith('s')) {
    return Math.round(parseFloat(value.slice(0, -1)) * 1000);
  }
  if (value.endsWith('m')) {
    return Math.round(parseFloat(value.slice(0, -1)) * 60_000);
  }
  if (value.endsWith('h')) {
    return Math.round(parseFloat(value.slice(0, -1)) * 3_600_000);
  }

  const parts = value.split(':').map((p) => parseFloat(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;

  if (parts.length === 3) {
    return Math.round((parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000);
  }
  if (parts.length === 2) {
    return Math.round((parts[0] * 60 + parts[1]) * 1000);
  }
  return Math.round(parts[0] * 1000);
}

function getAttr(attrs: string, name: string): string | undefined {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*"([^"]*)"`, 'i');
  const match = attrs.match(re);
  if (match) return decodeXmlEntities(match[1]);
  const singleRe = new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*'([^']*)'`, 'i');
  const singleMatch = attrs.match(singleRe);
  return singleMatch ? decodeXmlEntities(singleMatch[1]) : undefined;
}

/**
 * Pure TypeScript TTML parser supporting Apple Music–style word/syllable `<span>`
 * timing, `ttm:agent` duets, `ttm:role="x-bg"` accompaniment vocals,
 * `ttm:role="x-translation"` translations, and `ttm:role="x-roman"` phonetics.
 */
export function parseTtml(content: string): ParsedLyrics {
  const lines: LyricLine[] = [];
  const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  const spanRegex = /<span\b([^>]*)>([\s\S]*?)<\/span>/gi;

  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(content)) !== null) {
    const attrs = pMatch[1] ?? '';
    const inner = pMatch[2] ?? '';

    const beginAttr = getAttr(attrs, 'begin');
    const endAttr = getAttr(attrs, 'end');
    const durAttr = getAttr(attrs, 'dur');
    const agent = getAttr(attrs, 'ttm:agent') ?? getAttr(attrs, 'agent');
    const pRole = getAttr(attrs, 'ttm:role');

    const startMs = beginAttr ? parseTtmlTime(beginAttr) : 0;
    const endMs = endAttr
      ? parseTtmlTime(endAttr)
      : durAttr
        ? startMs + parseTtmlTime(durAttr)
        : startMs + 3000;

    const syllables: LyricSyllable[] = [];
    let translation: string | undefined;
    let phonetic: string | undefined;
    let background: string | undefined;

    spanRegex.lastIndex = 0;
    let sMatch: RegExpExecArray | null;
    while ((sMatch = spanRegex.exec(inner)) !== null) {
      const sAttrs = sMatch[1] ?? '';
      const role = getAttr(sAttrs, 'ttm:role');
      const sText = decodeXmlEntities((sMatch[2] ?? '').replace(/<[^>]+>/g, ''))
        .replace(/\s+/g, ' ')
        .trim();
      if (!sText) continue;

      if (role === 'x-translation') {
        translation = translation ? `${translation} ${sText}` : sText;
        continue;
      }
      if (role === 'x-roman' || role === 'x-transliteration') {
        phonetic = phonetic ? `${phonetic} ${sText}` : sText;
        continue;
      }
      if (role === 'x-bg') {
        background = background ? `${background} ${sText}` : sText;
        continue;
      }

      const sBegin = getAttr(sAttrs, 'begin');
      const sEnd = getAttr(sAttrs, 'end');
      const sylStart = sBegin ? parseTtmlTime(sBegin) : startMs;
      const sylEnd = sEnd ? parseTtmlTime(sEnd) : endMs;
      syllables.push({
        text: sText,
        startMs: sylStart,
        endMs: Math.max(sylStart, sylEnd),
      });
    }

    // Strip metadata/background spans when computing primary line text.
    const primaryInner = inner
      .replace(/<span\b[^>]*ttm:role\s*=\s*["'](?:x-translation|x-roman|x-transliteration|x-bg)["'][^>]*>[\s\S]*?<\/span>/gi, ' ')
      .replace(/<[^>]+>/g, ' ');
    const plainText = decodeXmlEntities(primaryInner).replace(/\s+/g, ' ').trim();

    if (!plainText && syllables.length === 0) continue;

    const text = plainText || syllables.map((s) => s.text).join(' ').replace(/\s+/g, ' ').trim();

    lines.push({
      startMs,
      endMs: Math.max(startMs, endMs),
      text,
      agent,
      translation,
      phonetic,
      background,
      isBackground: pRole === 'x-bg',
      syllables: syllables.length > 0 ? syllables : undefined,
    });
  }

  lines.sort((a, b) => a.startMs - b.startMs);

  return {
    format: 'ttml',
    offsetMs: 0,
    lines,
  };
}
