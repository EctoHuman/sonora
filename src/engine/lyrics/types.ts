export type LyricFormat = 'ttml' | 'elrc' | 'lys' | 'lrc' | 'sylt' | 'vtt' | 'srt' | 'plain';

export type LyricSource = 'embedded' | 'sidecar' | 'demo';

export interface LyricSyllable {
  text: string;
  startMs: number;
  endMs: number;
  phonetic?: string;
}

export interface LyricLine {
  startMs: number;
  endMs: number;
  text: string;
  agent?: string;
  translation?: string;
  phonetic?: string;
  background?: string;
  isBackground?: boolean;
  syllables?: LyricSyllable[];
}

export interface ParsedLyrics {
  format: LyricFormat;
  offsetMs: number;
  title?: string;
  artist?: string;
  album?: string;
  source?: LyricSource;
  sourceTag?: string;
  lines: LyricLine[];
}

export interface ActiveLyricState {
  lineIndex: number;
  syllableIndex: number;
  lineProgress: number;
  syllableProgress: number;
}
