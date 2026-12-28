export type AudioQualityBadge = 'Dolby Atmos' | 'Hi-Res Lossless' | 'Lossless' | 'AAC' | 'Standard';

export interface AudioFormatInfo {
  extension: string;
  label: string;
  badge: AudioQualityBadge;
  isLossless: boolean;
  isSpatial: boolean;
}

const LOSSLESS_EXTS = new Set(['flac', 'alac', 'wav', 'aiff', 'aif', 'ape', 'wv']);
const SPATIAL_EXTS = new Set(['ec3', 'eac3', 'ac4']);

export const SUPPORTED_AUDIO_EXTENSIONS = [
  'mp3',
  'flac',
  'wav',
  'm4a',
  'aac',
  'ogg',
  'opus',
  'alac',
  'aiff',
  'aif',
  'ec3',
  'eac3',
  'webm',
] as const;

export function isSupportedAudioFile(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return (SUPPORTED_AUDIO_EXTENSIONS as readonly string[]).includes(ext);
}

export function classifyAudioFormat(
  filename: string,
  sampleRateHz?: number,
  bitDepth?: number,
): AudioFormatInfo {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  const lower = filename.toLowerCase();

  const looksAtmos =
    SPATIAL_EXTS.has(ext) ||
    lower.includes('atmos') ||
    lower.includes('eac3') ||
    lower.includes('joc');

  if (looksAtmos) {
    return {
      extension: ext,
      label: ext.toUpperCase() || 'ATMOS',
      badge: 'Dolby Atmos',
      isLossless: false,
      isSpatial: true,
    };
  }

  if (LOSSLESS_EXTS.has(ext)) {
    const hiRes = (sampleRateHz ?? 0) > 48_000 || (bitDepth ?? 0) >= 24;
    return {
      extension: ext,
      label: ext.toUpperCase(),
      badge: hiRes ? 'Hi-Res Lossless' : 'Lossless',
      isLossless: true,
      isSpatial: false,
    };
  }

  if (ext === 'm4a' || ext === 'aac') {
    return {
      extension: ext,
      label: ext.toUpperCase(),
      badge: 'AAC',
      isLossless: false,
      isSpatial: false,
    };
  }

  return {
    extension: ext,
    label: ext.toUpperCase() || 'AUDIO',
    badge: 'Standard',
    isLossless: false,
    isSpatial: false,
  };
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
