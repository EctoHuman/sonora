import { parseLyrics, type ParsedLyrics } from './lyrics/index.ts';
import type { AudioFormatInfo } from './audio/formatInfo.ts';

export interface SonoraTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  audioUrl?: string;
  isDemo?: boolean;
  palette: readonly [string, string, string];
  format: AudioFormatInfo;
  motionArtUrl?: string;
  motionArtKind?: 'video' | 'animated-image';
  posterUrl?: string;
  lyrics: ParsedLyrics | null;
}

const DEMO_TTML = `<?xml version="1.0" encoding="UTF-8"?>
<tt xmlns="http://www.w3.org/ns/ttml" xmlns:ttm="http://www.w3.org/ns/ttml#metadata">
  <body>
    <div>
      <p begin="00:00.500" end="00:05.200" ttm:agent="v1">
        <span begin="00:00.500" end="00:01.400">Midnight</span>
        <span begin="00:01.400" end="00:02.300">glass</span>
        <span begin="00:02.300" end="00:03.600">reflects</span>
        <span begin="00:03.600" end="00:05.200">the glow</span>
      </p>
      <p begin="00:05.400" end="00:10.400" ttm:agent="v1">
        <span begin="00:05.400" end="00:06.600">Static</span>
        <span begin="00:06.600" end="00:07.800">fades</span>
        <span begin="00:07.800" end="00:09.000">to velvet</span>
        <span begin="00:09.000" end="00:10.400">slow</span>
      </p>
      <p begin="00:10.600" end="00:15.800" ttm:agent="v2">
        <span begin="00:10.600" end="00:12.000">Every</span>
        <span begin="00:12.000" end="00:13.200">signal</span>
        <span begin="00:13.200" end="00:14.500">turns</span>
        <span begin="00:14.500" end="00:15.800">to gold</span>
      </p>
      <p begin="00:16.000" end="00:21.500" ttm:agent="v1">
        <span begin="00:16.000" end="00:17.200">Offline</span>
        <span begin="00:17.200" end="00:18.600">sound</span>
        <span begin="00:18.600" end="00:19.900">inside</span>
        <span begin="00:19.900" end="00:21.500">your hands</span>
      </p>
      <p begin="00:21.700" end="00:27.000" ttm:agent="v2">
        <span begin="00:21.700" end="00:23.000">Spin</span>
        <span begin="00:23.000" end="00:24.300">the cover</span>
        <span begin="00:24.300" end="00:25.600">feel</span>
        <span begin="00:25.600" end="00:27.000">the room</span>
      </p>
    </div>
  </body>
</tt>`;

const DEMO_LRC = `[ti:Neon Orbit]
[ar:Sonora Demo]
[al:Glass Horizons]
[00:00.80]Hold the frequency alive
[00:04.50]Watching album light arrive
[00:09.00]Lossless echoes fill the space
[00:13.80]Quiet bass in slow embrace
[00:18.40]Drop your folder, hear it play`;

export const DEMO_TRACKS: SonoraTrack[] = [
  {
    id: 'demo-1',
    title: 'Midnight Glass',
    artist: 'Sonora Showcase',
    album: 'Velvet Frequencies',
    durationSec: 28,
    isDemo: true,
    palette: ['#7c3aed', '#0ea5e9', '#ec4899'],
    format: {
      extension: 'flac',
      label: 'FLAC',
      badge: 'Hi-Res Lossless',
      isLossless: true,
      isSpatial: false,
    },
    lyrics: { ...parseLyrics(DEMO_TTML, 'midnight-glass.ttml'), source: 'demo', sourceTag: 'TTML Demo' },
  },
  {
    id: 'demo-2',
    title: 'Neon Orbit',
    artist: 'Sonora Showcase',
    album: 'Glass Horizons',
    durationSec: 24,
    isDemo: true,
    palette: ['#f97316', '#e11d48', '#4f46e5'],
    format: {
      extension: 'm4a',
      label: 'M4A',
      badge: 'Dolby Atmos',
      isLossless: false,
      isSpatial: true,
    },
    lyrics: { ...parseLyrics(DEMO_LRC, 'neon-orbit.lrc'), source: 'demo', sourceTag: 'LRC Demo' },
  },
];
