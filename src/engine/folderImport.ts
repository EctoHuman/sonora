import { discoverAlbumArtwork } from './artwork/discoverArtwork.ts';
import { classifyAudioFormat, isSupportedAudioFile } from './audio/formatInfo.ts';
import { extractEmbeddedMetadataFromBlob } from './lyrics/embeddedLyrics.ts';
import { parseLyrics, pickBestLyricFile, pickHigherFidelityLyrics } from './lyrics/index.ts';
import type { SonoraTrack } from './demoLibrary.ts';

const PALETTES: readonly (readonly [string, string, string])[] = [
  ['#fa2d48', '#7c3aed', '#0ea5e9'],
  ['#f97316', '#e11d48', '#4f46e5'],
  ['#10b981', '#0ea5e9', '#6366f1'],
  ['#ec4899', '#8b5cf6', '#f59e0b'],
  ['#38bdf8', '#2563eb', '#9333ea'],
];

function stripExt(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? name : name.slice(0, dot);
}

function getFolder(file: File): string {
  const rel = file.webkitRelativePath || file.name;
  const parts = rel.split(/[/\\]/);
  return parts.length > 1 ? parts.slice(0, -1).join('/') : 'Imported';
}

function cleanTrackTitle(filename: string): string {
  return stripExt(filename)
    .replace(/^\d{1,3}\s*[-._)]\s*/, '')
    .replace(/[_]+/g, ' ')
    .trim();
}

/**
 * Groups dropped/selected files by album folder, discovers same-folder moving
 * video album art (`cover.mp4`, `.webm`, `.gif`, etc.), static poster covers,
 * extracts embedded tags/covers/lyrics directly from each audio file (ID3v2
 * USLT/SYLT/TXXX, FLAC/OGG Vorbis, MP4 ©lyr/freeform, APEv2), and picks the
 * highest-fidelity lyrics between embedded and sidecar files.
 */
export async function importLocalFiles(fileList: FileList | File[]): Promise<SonoraTrack[]> {
  const files = Array.from(fileList);
  const byFolder = new Map<string, File[]>();

  for (const file of files) {
    const folder = getFolder(file);
    const list = byFolder.get(folder) ?? [];
    list.push(file);
    byFolder.set(folder, list);
  }

  const tracks: SonoraTrack[] = [];
  let folderIndex = 0;

  for (const [folder, folderFiles] of byFolder.entries()) {
    const names = folderFiles.map((f) => f.name);
    const folderAlbumName = folder.split(/[/\\]/).pop() || 'Local Album';
    const palette = PALETTES[folderIndex % PALETTES.length];
    folderIndex++;

    const artwork = discoverAlbumArtwork(names, folderAlbumName);
    const findFile = (name?: string) => (name ? folderFiles.find((f) => f.name === name) : undefined);

    const motionFile = findFile(artwork.motionPath);
    const posterFile = findFile(artwork.posterPath);
    const motionArtUrl = motionFile ? URL.createObjectURL(motionFile) : undefined;
    const folderPosterUrl = posterFile ? URL.createObjectURL(posterFile) : undefined;

    const audioFiles = folderFiles
      .filter((f) => isSupportedAudioFile(f.name))
      .sort((a, b) => a.name.localeCompare(b.name));

    const lyricFiles = folderFiles.filter((f) => /\.(ttml|xml|elrc|lys|lrc|vtt|srt|txt)$/i.test(f.name));

    for (const audio of audioFiles) {
      const embedded = await extractEmbeddedMetadataFromBlob(audio);

      const base = stripExt(audio.name).toLowerCase();
      const matchingLyrics = lyricFiles.filter((lf) => stripExt(lf.name).toLowerCase() === base);
      const chosenLyricName =
        pickBestLyricFile(matchingLyrics.map((lf) => lf.name)) ??
        (audioFiles.length === 1 ? pickBestLyricFile(lyricFiles.map((lf) => lf.name)) : undefined);
      const chosenLyricFile = findFile(chosenLyricName);
      const sidecarLyrics = chosenLyricFile
        ? {
            ...parseLyrics(await chosenLyricFile.text(), chosenLyricFile.name),
            source: 'sidecar' as const,
            sourceTag: chosenLyricFile.name,
          }
        : null;

      // Pick whichever lyric source has higher sync fidelity (e.g. TTML > ELRC/LYS > LRC/SYLT > VTT > SRT > plain).
      const lyrics = pickHigherFidelityLyrics(embedded.lyrics, sidecarLyrics);

      const embeddedCoverUrl =
        !folderPosterUrl && embedded.cover
          ? URL.createObjectURL(new Blob([new Uint8Array(embedded.cover.data)], { type: embedded.cover.mimeType }))
          : undefined;

      tracks.push({
        id: `local-${Date.now()}-${tracks.length}`,
        title: embedded.title || cleanTrackTitle(audio.name),
        artist: embedded.artist || 'Local Library',
        album: embedded.album || folderAlbumName,
        durationSec: embedded.durationSec || 0,
        audioUrl: URL.createObjectURL(audio),
        palette,
        format: classifyAudioFormat(audio.name, embedded.sampleRateHz, embedded.bitDepth),
        motionArtUrl,
        motionArtKind: artwork.motionKind,
        posterUrl: folderPosterUrl ?? embeddedCoverUrl,
        lyrics,
      });
    }
  }

  return tracks;
}
