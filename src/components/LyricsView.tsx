import { useEffect, useRef } from 'react';
import { getActiveLyricState, type ParsedLyrics } from '../engine/lyrics/index.ts';

interface LyricsViewProps {
  lyrics: ParsedLyrics | null;
  currentTimeMs: number;
  onSeek: (timeMs: number) => void;
}

export function LyricsView({ lyrics, currentTimeMs, onSeek }: LyricsViewProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const { lineIndex, syllableIndex } = getActiveLyricState(lyrics, currentTimeMs);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [lineIndex]);

  if (!lyrics || lyrics.lines.length === 0) {
    return (
      <div className="lyrics-empty">
        <p>No synced lyrics found for this track.</p>
        <span>Place a matching <code>.ttml</code>, <code>.lrc</code>, <code>.vtt</code>, or <code>.srt</code> file in the album folder.</span>
      </div>
    );
  }

  return (
    <div className="lyrics-panel">
      <div className="lyrics-header">
        <span className="lyrics-format-pill">{lyrics.format.toUpperCase()}</span>
        <span className="lyrics-hint">
          {lyrics.format === 'ttml' || lyrics.format === 'elrc'
            ? 'Word-by-word sync · Click any line to jump'
            : 'Line sync · Click any line to jump'}
        </span>
      </div>

      <div className="lyrics-scroll">
        {lyrics.lines.map((line, idx) => {
          const isActive = idx === lineIndex;
          const isPast = idx < lineIndex;
          const isSecondaryAgent = Boolean(line.agent && line.agent !== 'v1');

          return (
            <button
              key={`${line.startMs}-${idx}`}
              ref={isActive ? activeRef : null}
              type="button"
              onClick={() => onSeek(line.startMs)}
              className={[
                'lyric-line',
                isActive ? 'is-active' : '',
                isPast ? 'is-past' : '',
                isSecondaryAgent ? 'is-duet' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {line.syllables && line.syllables.length > 0 ? (
                <span className="lyric-syllables">
                  {line.syllables.map((syl, sIdx) => {
                    const isWordActive = isActive && sIdx <= syllableIndex;
                    const isWordCurrent = isActive && sIdx === syllableIndex;
                    return (
                      <span
                        key={`${syl.startMs}-${sIdx}`}
                        className={[
                          'syllable',
                          isWordActive ? 'is-lit' : '',
                          isWordCurrent ? 'is-current' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {syl.text}{' '}
                      </span>
                    );
                  })}
                </span>
              ) : (
                <span>{line.text}</span>
              )}
              {line.translation && <span className="lyric-translation">{line.translation}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
