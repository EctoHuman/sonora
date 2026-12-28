import { describe, expect, it } from 'vitest';
import { discoverAlbumArtwork } from '../src/engine/artwork/discoverArtwork.ts';
import { classifyAudioFormat, formatDuration, isSupportedAudioFile } from '../src/engine/audio/formatInfo.ts';

describe('discoverAlbumArtwork', () => {
  it('prefers same-folder video motion art over animated images and static posters', () => {
    const files = ['01 - Intro.flac', 'cover.jpg', 'cover.gif', 'cover.mp4'];
    const result = discoverAlbumArtwork(files);
    expect(result.motionKind).toBe('video');
    expect(result.motionPath).toBe('cover.mp4');
    expect(result.posterPath).toBe('cover.jpg');
  });

  it('matches album-named video files', () => {
    const files = ['01 - Track.mp3', 'Midnight Echoes.webm', 'folder.png'];
    const result = discoverAlbumArtwork(files, 'Midnight Echoes');
    expect(result.motionKind).toBe('video');
    expect(result.motionPath).toBe('Midnight Echoes.webm');
    expect(result.posterPath).toBe('folder.png');
  });

  it('falls back to animated gif/webp when no video is present', () => {
    const files = ['track.flac', 'cover.gif', 'folder.jpg'];
    const result = discoverAlbumArtwork(files);
    expect(result.motionKind).toBe('animated-image');
    expect(result.motionPath).toBe('cover.gif');
    expect(result.posterPath).toBe('folder.jpg');
  });

  it('returns static poster when no motion artwork exists', () => {
    const files = ['track.flac', 'folder.png'];
    const result = discoverAlbumArtwork(files);
    expect(result.motionPath).toBeUndefined();
    expect(result.posterPath).toBe('folder.png');
  });
});

describe('classifyAudioFormat', () => {
  it('classifies lossless, hi-res lossless, and Dolby Atmos tracks', () => {
    expect(classifyAudioFormat('song.flac').badge).toBe('Lossless');
    expect(classifyAudioFormat('song.flac', 96000, 24).badge).toBe('Hi-Res Lossless');
    expect(classifyAudioFormat('song.atmos.m4a').badge).toBe('Dolby Atmos');
    expect(classifyAudioFormat('song.ec3').isSpatial).toBe(true);
    expect(classifyAudioFormat('song.m4a').badge).toBe('AAC');
    expect(classifyAudioFormat('song.mp3').badge).toBe('Standard');
  });

  it('recognizes supported audio extensions', () => {
    expect(isSupportedAudioFile('track.flac')).toBe(true);
    expect(isSupportedAudioFile('track.opus')).toBe(true);
    expect(isSupportedAudioFile('cover.mp4')).toBe(false);
    expect(formatDuration(185)).toBe('3:05');
  });
});
