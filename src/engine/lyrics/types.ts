export type LyricFormat = 'ttml' | 'elrc' | 'lrc' | 'srt' | 'vtt' | 'plain';

export interface LyricSyllable {
  text: string;
  startMs: number;
  endMs: number;
}

export interface LyricLine {
  startMs: number;
  endMs: number;
  text: string;
  agent?: string;
  translation?: string;
  syllables?: LyricSyllable[];
}

export interface ParsedLyrics {
  format: LyricFormat;
  offsetMs: number;
  title?: string;
  artist?: string;
  album?: string;
  lines: LyricLine[];
}

export interface ActiveLyricState {
  lineIndex: number;
  syllableIndex: number;
  lineProgress: number;
}
