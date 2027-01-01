import { describe, expect, it } from 'vitest';
import type { IAudioMetadata } from 'music-metadata';
import {
  extractEmbeddedMetadataFromBuffer,
  extractLyricsFromMetadata,
} from '../src/engine/lyrics/embeddedLyrics.ts';
import {
  getActiveLyricState,
  parseLrc,
  parseLyrics,
  parseLys,
  parseTtml,
  pickHigherFidelityLyrics,
} from '../src/engine/lyrics/index.ts';

function encodeSynchsafe(n: number): number[] {
  return [(n >> 21) & 0x7f, (n >> 14) & 0x7f, (n >> 7) & 0x7f, n & 0x7f];
}

function encodeUint32BE(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function makeId3v23Frame(id: string, body: Uint8Array): Uint8Array {
  const idBytes = Array.from(id).map((c) => c.charCodeAt(0));
  const header = new Uint8Array([...idBytes, ...encodeUint32BE(body.length), 0, 0]);
  const out = new Uint8Array(header.length + body.length);
  out.set(header, 0);
  out.set(body, header.length);
  return out;
}

function makeUsltFrame(text: string): Uint8Array {
  const enc = new TextEncoder();
  const payload = enc.encode(text);
  // Encoding 0x03 (UTF-8) + language "eng" + empty descriptor 0x00 + text
  const body = new Uint8Array(1 + 3 + 1 + payload.length);
  body[0] = 0x03;
  body[1] = 'e'.charCodeAt(0);
  body[2] = 'n'.charCodeAt(0);
  body[3] = 'g'.charCodeAt(0);
  body[4] = 0x00;
  body.set(payload, 5);
  return makeId3v23Frame('USLT', body);
}

function makeId3v24WithFrames(frames: Uint8Array[]): Uint8Array {
  const totalFrameSize = frames.reduce((sum, f) => sum + f.length, 0);
  const id3Header = new Uint8Array([
    0x49, 0x44, 0x33, // "ID3"
    0x04, 0x00,       // v2.4.0
    0x00,             // flags
    ...encodeSynchsafe(totalFrameSize),
  ]);
  const out = new Uint8Array(id3Header.length + totalFrameSize + 16);
  out.set(id3Header, 0);
  let offset = id3Header.length;
  for (const frame of frames) {
    // ID3v2.4 uses synchsafe frame sizes
    frame.set(encodeSynchsafe(frame.length - 10), 4);
    out.set(frame, offset);
    offset += frame.length;
  }
  return out;
}

function makeTextFrame(id: string, text: string): Uint8Array {
  const enc = new TextEncoder();
  const payload = enc.encode(text);
  const body = new Uint8Array(1 + payload.length);
  body[0] = 0x03;
  body.set(payload, 1);
  return makeId3v23Frame(id, body);
}

describe('Embedded lyrics extraction (binary ID3v2.4)', () => {
  it('reads embedded TTML lyrics from an MP3 USLT frame', async () => {
    const ttml = `<tt><body><div><p begin="00:01.000" end="00:04.000"><span begin="00:01.000" end="00:02.500">Echo</span> <span begin="00:02.500" end="00:04.000">inside</span></p></div></body></tt>`;
    const mp3Bytes = makeId3v24WithFrames([
      makeTextFrame('TIT2', 'Embedded Track'),
      makeTextFrame('TPE1', 'Sonora Artist'),
      makeUsltFrame(ttml),
    ]);

    const result = await extractEmbeddedMetadataFromBuffer(mp3Bytes, 'audio/mpeg');
    expect(result.title).toBe('Embedded Track');
    expect(result.artist).toBe('Sonora Artist');
    expect(result.lyrics?.format).toBe('ttml');
    expect(result.lyrics?.source).toBe('embedded');
    expect(result.lyrics?.lines[0].syllables).toHaveLength(2);
  });

  it('reads embedded LRC lyrics from an MP3 USLT frame', async () => {
    const lrc = `[00:02.00]First embedded line\n[00:06.00]Second embedded line`;
    const mp3Bytes = makeId3v24WithFrames([makeUsltFrame(lrc)]);

    const result = await extractEmbeddedMetadataFromBuffer(mp3Bytes, 'audio/mpeg');
    expect(result.lyrics?.format).toBe('lrc');
    expect(result.lyrics?.source).toBe('embedded');
    expect(result.lyrics?.lines).toHaveLength(2);
    expect(result.lyrics?.lines[0].text).toBe('First embedded line');
  });
});

describe('Embedded lyrics extraction (SYLT, Vorbis, MP4 ©lyr)', () => {
  it('prefers embedded TTML in Vorbis/FLAC tags over plain common.lyrics', () => {
    const fakeMeta = {
      format: { tagTypes: ['vorbis'] },
      common: {
        lyrics: [
          {
            contentType: 1,
            timeStampFormat: 2,
            text: 'Plain fallback lyric',
            syncText: [],
          },
        ],
      },
      native: {
        vorbis: [
          {
            id: 'TTML',
            value: `<tt><body><div><p begin="0s" end="3s"><span begin="0s" end="1.5s">Hi</span> <span begin="1.5s" end="3s">FLAC</span></p></div></body></tt>`,
          },
        ],
      },
    } as unknown as IAudioMetadata;

    const extracted = extractLyricsFromMetadata(fakeMeta);
    expect(extracted?.format).toBe('ttml');
    expect(extracted?.source).toBe('embedded');
    expect(extracted?.sourceTag).toBe('vorbis:TTML');
  });

  it('extracts binary SYLT synchronized lyrics', () => {
    const fakeMeta = {
      format: { tagTypes: ['ID3v2.4'] },
      common: {
        lyrics: [
          {
            contentType: 1,
            timeStampFormat: 2,
            syncText: [
              { text: 'Line A', timestamp: 1200 },
              { text: 'Line B', timestamp: 4800 },
            ],
          },
        ],
      },
      native: {},
    } as unknown as IAudioMetadata;

    const extracted = extractLyricsFromMetadata(fakeMeta);
    expect(extracted?.format).toBe('sylt');
    expect(extracted?.source).toBe('embedded');
    expect(extracted?.lines[0].startMs).toBe(1200);
    expect(extracted?.lines[0].endMs).toBe(4800);
  });

  it('extracts enhanced LRC embedded inside MP4 ©lyr atom', () => {
    const fakeMeta = {
      format: { tagTypes: ['iTunes'] },
      common: {},
      native: {
        iTunes: [
          {
            id: '©lyr',
            value: `[00:01.00]<00:01.00>Glass <00:01.80>waves`,
          },
        ],
      },
    } as unknown as IAudioMetadata;

    const extracted = extractLyricsFromMetadata(fakeMeta);
    expect(extracted?.format).toBe('elrc');
    expect(extracted?.sourceTag).toBe('iTunes:©lyr');
    expect(extracted?.lines[0].syllables).toHaveLength(2);
  });
});

describe('6xingyv-inspired advanced lyrics features', () => {
  it('merges dual-language LRC lines sharing the same timestamp', () => {
    const lrc = `[00:10.00]I lean in and you move away\n[00:10.00]Translation line`;
    const parsed = parseLrc(lrc);
    expect(parsed.lines).toHaveLength(1);
    expect(parsed.lines[0].text).toBe('I lean in and you move away');
    expect(parsed.lines[0].translation).toBe('Translation line');
  });

  it('parses Lyricify Syllable (.lys) format', () => {
    const lys = `[1]Hel(1000,300)lo (1300,200)world(1500,500)`;
    const parsed = parseLyrics(lys, 'song.lys');
    expect(parsed.format).toBe('lys');
    expect(parsed.lines[0].syllables).toHaveLength(3);
    expect(parseLys(lys).lines[0].startMs).toBe(1000);
  });

  it('parses TTML background vocals, phonetics, and translations', () => {
    const ttml = `<tt><body><div><p begin="00:01.000" end="00:04.000"><span begin="00:01.000" end="00:03.000">Main</span><span ttm:role="x-bg">(oh yeah)</span><span ttm:role="x-roman">mein</span><span ttm:role="x-translation">Principal</span></p></div></body></tt>`;
    const parsed = parseTtml(ttml);
    expect(parsed.lines[0].background).toBe('(oh yeah)');
    expect(parsed.lines[0].phonetic).toBe('mein');
    expect(parsed.lines[0].translation).toBe('Principal');
  });

  it('picks higher fidelity between embedded and sidecar lyrics', () => {
    const embeddedPlain = { ...parseLyrics('Hello world'), source: 'embedded' as const };
    const sidecarTtml = {
      ...parseTtml(`<tt><body><div><p begin="0s" end="2s">Hello world</p></div></body></tt>`),
      source: 'sidecar' as const,
    };
    const embeddedTtml = { ...sidecarTtml, source: 'embedded' as const };
    const sidecarLrc = { ...parseLrc(`[00:00.00]Hello world`), source: 'sidecar' as const };

    expect(pickHigherFidelityLyrics(embeddedPlain, sidecarTtml)?.source).toBe('sidecar');
    expect(pickHigherFidelityLyrics(embeddedTtml, sidecarLrc)?.source).toBe('embedded');
  });

  it('computes smooth syllable wipe progress [0..1]', () => {
    const parsed = parseLrc(`[00:01.00]<00:01.00>One <00:02.00>Two`);
    const mid = getActiveLyricState(parsed, 1500);
    expect(mid.syllableIndex).toBe(0);
    expect(mid.syllableProgress).toBeCloseTo(0.5, 1);
  });
});
