import { useEffect, useRef, type CSSProperties } from 'react';
import { getActiveLyricState, type ParsedLyrics } from '../engine/lyrics/index.ts';

interface LyricsViewProps {
  lyrics: ParsedLyrics | null;
  currentTimeMs: number;
  onSeek: (timeMs: number) => void;
}

export function LyricsView({ lyrics, currentTimeMs, onSeek }: LyricsViewProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);
  const { lineIndex, syllableIndex, syllableProgress } = getActiveLyricState(lyrics, currentTimeMs);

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
        <span>
          Embed <code>TTML</code>, <code>LRC</code>, or <code>SYLT</code> lyrics in the audio file — or place a sidecar{' '}
          <code>.ttml</code>, <code>.lrc</code>, <code>.lys</code>, <code>.vtt</code>, or <code>.srt</code> file in the folder.
        </span>
      </div>
    );
  }

  const isKaraoke = lyrics.format === 'ttml' || lyrics.format === 'elrc' || lyrics.format === 'lys';
  const sourceLabel = lyrics.source === 'embedded' ? 'EMBEDDED' : lyrics.source === 'sidecar' ? 'SIDECAR' : 'DEMO';

  return (
    <div className="lyrics-panel">
      <div className="lyrics-header">
        <span className="lyrics-format-pill">{lyrics.format.toUpperCase()}</span>
        <span className={`lyrics-source-pill ${lyrics.source === 'embedded' ? 'is-embedded' : ''}`} title={lyrics.sourceTag}>
          {sourceLabel}
        </span>
        <span className="lyrics-hint">
          {isKaraoke
            ? 'Syllable wipe sync · Click any line to jump'
            : lyrics.format === 'plain'
              ? 'Unsynced lyrics'
              : 'Line sync · Click any line to jump'}
        </span>
      </div>

      <div className="lyrics-scroll">
        {lyrics.lines.map((line, idx) => {
          const isActive = idx === lineIndex;
          const isPast = idx < lineIndex;
          const distance = lineIndex >= 0 ? Math.abs(idx - lineIndex) : Math.min(idx, 4);
          const blurPx = isActive ? 0 : Math.min(2.4, Math.max(0, (distance - 1) * 0.65));
          const isSecondaryAgent = Boolean(line.agent && line.agent !== 'v1');

          const lineStyle = {
            '--line-blur': `${blurPx.toFixed(2)}px`,
          } as CSSProperties;

          return (
            <button
              key={`${line.startMs}-${idx}`}
              ref={isActive ? activeRef : null}
              type="button"
              style={lineStyle}
              onClick={() => onSeek(line.startMs)}
              className={[
                'lyric-line',
                isActive ? 'is-active' : '',
                isPast ? 'is-past' : '',
                isSecondaryAgent ? 'is-duet' : '',
                line.isBackground ? 'is-bg-line' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {line.syllables && line.syllables.length > 0 ? (
                <span className="lyric-syllables">
                  {line.syllables.map((syl, sIdx) => {
                    const isLit = isActive && sIdx < syllableIndex;
                    const isCurrent = isActive && sIdx === syllableIndex;
                    const wipePct = isCurrent ? Math.round(syllableProgress * 100) : isLit ? 100 : 0;
                    const sylStyle = { '--wipe': `${wipePct}%` } as CSSProperties;

                    return (
                      <span
                        key={`${syl.startMs}-${sIdx}`}
                        style={sylStyle}
                        className={[
                          'syllable',
                          isLit ? 'is-lit' : '',
                          isCurrent ? 'is-current' : '',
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
              {line.background && <span className="lyric-bg-vocal">{line.background}</span>}
              {line.phonetic && <span className="lyric-phonetic">{line.phonetic}</span>}
              {line.translation && <span className="lyric-translation">{line.translation}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
