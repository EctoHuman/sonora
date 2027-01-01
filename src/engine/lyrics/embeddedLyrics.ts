import { parseBlob, parseBuffer, selectCover, type IAudioMetadata, type ILyricsTag, type ITag } from 'music-metadata';
import { parseLyrics, pickHigherFidelityLyrics } from './index.ts';
import type { LyricLine, ParsedLyrics } from './types.ts';

export interface EmbeddedCoverArt {
  data: Uint8Array;
  mimeType: string;
}

export interface EmbeddedTrackMetadata {
  title?: string;
  artist?: string;
  album?: string;
  durationSec?: number;
  sampleRateHz?: number;
  bitDepth?: number;
  codec?: string;
  lyrics: ParsedLyrics | null;
  cover?: EmbeddedCoverArt;
}

const LYRIC_TAG_IDS = new Set([
  'USLT',
  'SYLT',
  'ULT',
  'SLT',
  '©LYR',
  'LYR',
  'LYRICS',
  'LYRIC',
  'SYNCEDLYRICS',
  'SYNCED_LYRICS',
  'UNSYNCEDLYRICS',
  'UNSYNCED_LYRICS',
  'TTML',
  'LYRICS_TTML',
  'ITUNESLYRICS',
  'TXXX:LYRICS',
  'TXXX:LYRIC',
  'TXXX:TTML',
  'TXXX:SYNCEDLYRICS',
  'TXXX:SYNCED_LYRICS',
  'TXXX:UNSYNCEDLYRICS',
  'TXXX:UNSYNCED_LYRICS',
  'TXXX:ITUNESLYRICS',
  'TXXX:SYLT',
  'TXXX:USLT',
  'TXXX:LYS',
  '----:COM.APPLE.ITUNES:LYRICS',
  '----:COM.APPLE.ITUNES:TTML',
  '----:COM.APPLE.ITUNES:SYNCEDLYRICS',
  '----:COM.APPLE.ITUNES:UNSYNCEDLYRICS',
  '----:COM.APPLE.ITUNES:ITUNESLYRICS',
  'WM/LYRICS',
  'WM/LYRICS_SYNCHRONISED',
]);

function isLyricTagId(id: string): boolean {
  const upper = id.toUpperCase();
  if (LYRIC_TAG_IDS.has(upper)) return true;
  if (upper.includes('LYRIC') || upper.endsWith(':TTML') || upper.endsWith(':LYS')) return true;
  return false;
}

function buildFromSyncText(tag: ILyricsTag, sourceTag: string): ParsedLyrics | null {
  if (!tag.syncText || tag.syncText.length === 0) return null;

  const timed = tag.syncText
    .map((entry) => ({
      text: entry.text.replace(/\r?\n/g, ' ').trim(),
      timestamp: entry.timestamp,
    }))
    .filter((entry) => entry.text.length > 0 && typeof entry.timestamp === 'number');

  if (timed.length === 0) return null;

  timed.sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
  const lines: LyricLine[] = timed.map((entry, idx) => {
    const startMs = Math.max(0, Math.round(entry.timestamp ?? 0));
    const nextStart = timed[idx + 1]?.timestamp;
    const endMs =
      typeof nextStart === 'number' && nextStart > startMs
        ? Math.round(nextStart)
        : startMs + 4000;
    return {
      startMs,
      endMs,
      text: entry.text,
    };
  });

  return {
    format: 'sylt',
    offsetMs: 0,
    source: 'embedded',
    sourceTag,
    lines,
  };
}

function extractCandidatesFromNativeTag(tag: ITag, containerLabel: string): ParsedLyrics[] {
  const results: ParsedLyrics[] = [];
  if (!isLyricTagId(tag.id)) return results;

  const label = `${containerLabel}:${tag.id}`;
  const value = tag.value as unknown;

  if (typeof value === 'string' && value.trim()) {
    const parsed = parseLyrics(value);
    if (parsed.lines.length > 0) {
      results.push({ ...parsed, source: 'embedded', sourceTag: label });
    }
    return results;
  }

  if (value && typeof value === 'object') {
    const obj = value as { text?: unknown; syncText?: unknown };
    if (typeof obj.text === 'string' && obj.text.trim()) {
      const parsed = parseLyrics(obj.text);
      if (parsed.lines.length > 0) {
        results.push({ ...parsed, source: 'embedded', sourceTag: label });
      }
    }
    if (Array.isArray(obj.syncText) && obj.syncText.length > 0) {
      const sylt = buildFromSyncText(obj as ILyricsTag, label);
      if (sylt) results.push(sylt);
    }
  }

  return results;
}

/**
 * Extracts embedded lyrics from parsed `music-metadata` metadata across:
 * - MP3 / WAV / AIFF (`ID3v2` `USLT`, `SYLT`, `TXXX:LYRICS/TTML/SYNCEDLYRICS`)
 * - FLAC / OGG / Opus (`VORBIS` `LYRICS`, `SYNCEDLYRICS`, `UNSYNCEDLYRICS`, `TTML`)
 * - M4A / MP4 / ALAC (`iTunes` `©lyr`, freeform `----:com.apple.iTunes:*`)
 * - APE / WavPack (`APEv2` `Lyrics`, etc.)
 * Automatically parses embedded TTML, ELRC, LYS, LRC, VTT, SRT, SYLT, or plain lyrics
 * and returns the highest-fidelity match.
 */
export function extractLyricsFromMetadata(metadata: IAudioMetadata): ParsedLyrics | null {
  let best: ParsedLyrics | null = null;

  // 1. Structured common.lyrics (ID3v2 SYLT/USLT, MP4 ©lyr, Vorbis LYRICS, etc.)
  if (metadata.common.lyrics) {
    for (const entry of metadata.common.lyrics) {
      if (entry.text && entry.text.trim()) {
        const parsed = parseLyrics(entry.text);
        if (parsed.lines.length > 0) {
          best = pickHigherFidelityLyrics(best, {
            ...parsed,
            source: 'embedded',
            sourceTag: entry.descriptor ? `EMBEDDED:${entry.descriptor}` : 'EMBEDDED',
          });
        }
      }
      if (entry.syncText && entry.syncText.length > 0) {
        const sylt = buildFromSyncText(entry, 'SYLT');
        if (sylt) {
          best = pickHigherFidelityLyrics(best, sylt);
        }
      }
    }
  }

  // 2. Raw native tags (catches custom TXXX:TTML, Vorbis TTML, freeform MP4 atoms, etc.)
  for (const [containerLabel, tags] of Object.entries(metadata.native)) {
    for (const tag of tags) {
      const candidates = extractCandidatesFromNativeTag(tag, containerLabel);
      for (const candidate of candidates) {
        best = pickHigherFidelityLyrics(best, candidate);
      }
    }
  }

  return best;
}

function normalizeMetadata(metadata: IAudioMetadata): EmbeddedTrackMetadata {
  const picture = selectCover(metadata.common.picture);
  return {
    title: metadata.common.title,
    artist: metadata.common.artist ?? metadata.common.albumArtist,
    album: metadata.common.album,
    durationSec: metadata.format.duration,
    sampleRateHz: metadata.format.sampleRate,
    bitDepth: metadata.format.bitsPerSample,
    codec: metadata.format.codec,
    lyrics: extractLyricsFromMetadata(metadata),
    cover: picture
      ? {
          data: picture.data,
          mimeType: picture.format,
        }
      : undefined,
  };
}

/** Browser / Tauri frontend helper: reads embedded lyrics & metadata directly from a File/Blob. */
export async function extractEmbeddedMetadataFromBlob(file: Blob): Promise<EmbeddedTrackMetadata> {
  try {
    const metadata = await parseBlob(file, { duration: true, skipCovers: false });
    return normalizeMetadata(metadata);
  } catch {
    return { lyrics: null };
  }
}

/** Node / Vitest / CLI helper: reads embedded lyrics & metadata directly from raw audio bytes. */
export async function extractEmbeddedMetadataFromBuffer(
  bytes: Uint8Array,
  mimeType: string,
): Promise<EmbeddedTrackMetadata> {
  const metadata = await parseBuffer(bytes, { mimeType }, { duration: true, skipCovers: false });
  return normalizeMetadata(metadata);
}
