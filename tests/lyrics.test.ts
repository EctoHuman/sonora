import { describe, expect, it } from 'vitest';
import {
  getActiveLyricState,
  parseLrc,
  parseLyrics,
  parseSubtitle,
  parseTtml,
  pickBestLyricFile,
} from '../src/engine/lyrics/index.ts';

describe('TTML parser', () => {
  it('parses word-level syllables and duet agents', () => {
    const ttml = `
      <tt xmlns="http://www.w3.org/ns/ttml" xmlns:ttm="http://www.w3.org/ns/ttml#metadata">
        <body><div>
          <p begin="00:01.000" end="00:04.000" ttm:agent="v1">
            <span begin="00:01.000" end="00:02.000">Hello</span>
            <span begin="00:02.000" end="00:04.000">world</span>
          </p>
          <p begin="5s" end="8s" ttm:agent="v2">
            <span begin="5s" end="6.5s">Echo</span>
            <span begin="6.5s" end="8s">back</span>
          </p>
        </div></body>
      </tt>
    `;

    const parsed = parseTtml(ttml);
    expect(parsed.format).toBe('ttml');
    expect(parsed.lines).toHaveLength(2);
    expect(parsed.lines[0].agent).toBe('v1');
    expect(parsed.lines[0].syllables).toHaveLength(2);
    expect(parsed.lines[0].syllables?.[1].startMs).toBe(2000);
    expect(parsed.lines[1].startMs).toBe(5000);
    expect(parsed.lines[1].agent).toBe('v2');
  });
});

describe('LRC & Enhanced LRC parser', () => {
  it('parses metadata, offset, and multi-timestamp chorus lines', () => {
    const lrc = `
      [ti:Test Track]
      [ar:Jonn]
      [offset:500]
      [00:01.00]First line
      [00:05.00][00:15.00]Chorus line
    `;

    const parsed = parseLrc(lrc);
    expect(parsed.format).toBe('lrc');
    expect(parsed.title).toBe('Test Track');
    expect(parsed.artist).toBe('Jonn');
    expect(parsed.offsetMs).toBe(500);
    expect(parsed.lines).toHaveLength(3);
    expect(parsed.lines[0].startMs).toBe(1500);
    expect(parsed.lines[2].startMs).toBe(15500);
  });

  it('detects and parses enhanced LRC word tags', () => {
    const elrc = `[00:02.00]<00:02.00>Night <00:02.60>turns <00:03.20>blue`;
    const parsed = parseLrc(elrc);
    expect(parsed.format).toBe('elrc');
    expect(parsed.lines[0].syllables).toHaveLength(3);
    expect(parsed.lines[0].syllables?.[1].text.trim()).toBe('turns');
  });
});

describe('SRT & VTT subtitle parser', () => {
  it('parses SRT cues', () => {
    const srt = `1\n00:00:01,500 --> 00:00:04,000\nFirst cue\n\n2\n00:00:05,000 --> 00:00:08,250\nSecond cue`;
    const parsed = parseSubtitle(srt);
    expect(parsed.format).toBe('srt');
    expect(parsed.lines).toHaveLength(2);
    expect(parsed.lines[0].startMs).toBe(1500);
    expect(parsed.lines[1].endMs).toBe(8250);
  });

  it('parses WebVTT cues', () => {
    const vtt = `WEBVTT\n\n00:00.500 --> 00:03.000\nHello VTT`;
    const parsed = parseLyrics(vtt, 'track.vtt');
    expect(parsed.format).toBe('vtt');
    expect(parsed.lines[0].text).toBe('Hello VTT');
  });
});

describe('Lyric priority and active lookup', () => {
  it('prefers TTML over ELRC, LRC, VTT, SRT, and plain text', () => {
    const files = ['song.txt', 'song.srt', 'song.lrc', 'song.ttml', 'song.vtt'];
    expect(pickBestLyricFile(files)).toBe('song.ttml');
    expect(pickBestLyricFile(['song.srt', 'song.lrc'])).toBe('song.lrc');
  });

  it('tracks active line and syllable accurately', () => {
    const parsed = parseLyrics(`[00:01.00]<00:01.00>One <00:02.00>Two\n[00:05.00]Three`);
    const before = getActiveLyricState(parsed, 500);
    expect(before.lineIndex).toBe(-1);

    const mid = getActiveLyricState(parsed, 2200);
    expect(mid.lineIndex).toBe(0);
    expect(mid.syllableIndex).toBe(1);

    const next = getActiveLyricState(parsed, 5100);
    expect(next.lineIndex).toBe(1);
  });
});
