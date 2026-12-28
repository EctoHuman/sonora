import { discoverAlbumArtwork } from './artwork/discoverArtwork.ts';
import { classifyAudioFormat, isSupportedAudioFile } from './audio/formatInfo.ts';
import { parseLyrics, pickBestLyricFile } from './lyrics/index.ts';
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
 * and highest-priority sidecar lyrics (`.ttml` -> `.elrc` -> `.lrc` -> `.vtt` -> `.srt`).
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
    const albumName = folder.split(/[/\\]/).pop() || 'Local Album';
    const palette = PALETTES[folderIndex % PALETTES.length];
    folderIndex++;

    const artwork = discoverAlbumArtwork(names, albumName);
    const findFile = (name?: string) => (name ? folderFiles.find((f) => f.name === name) : undefined);

    const motionFile = findFile(artwork.motionPath);
    const posterFile = findFile(artwork.posterPath);
    const motionArtUrl = motionFile ? URL.createObjectURL(motionFile) : undefined;
    const posterUrl = posterFile ? URL.createObjectURL(posterFile) : undefined;

    const audioFiles = folderFiles
      .filter((f) => isSupportedAudioFile(f.name))
      .sort((a, b) => a.name.localeCompare(b.name));

    const lyricFiles = folderFiles.filter((f) => /\.(ttml|xml|elrc|lrc|vtt|srt|txt)$/i.test(f.name));

    for (const audio of audioFiles) {
      const base = stripExt(audio.name).toLowerCase();
      const matchingLyrics = lyricFiles.filter((lf) => stripExt(lf.name).toLowerCase() === base);
      const chosenLyricName =
        pickBestLyricFile(matchingLyrics.map((lf) => lf.name)) ??
        (audioFiles.length === 1 ? pickBestLyricFile(lyricFiles.map((lf) => lf.name)) : undefined);
      const chosenLyricFile = findFile(chosenLyricName);
      const lyrics = chosenLyricFile
        ? parseLyrics(await chosenLyricFile.text(), chosenLyricFile.name)
        : null;

      tracks.push({
        id: `local-${Date.now()}-${tracks.length}`,
        title: cleanTrackTitle(audio.name),
        artist: 'Local Library',
        album: albumName,
        durationSec: 0,
        audioUrl: URL.createObjectURL(audio),
        palette,
        format: classifyAudioFormat(audio.name),
        motionArtUrl,
        motionArtKind: artwork.motionKind,
        posterUrl,
        lyrics,
      });
    }
  }

  return tracks;
}
