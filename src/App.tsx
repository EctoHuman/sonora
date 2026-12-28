import { useEffect, useMemo, useRef, useState, type InputHTMLAttributes } from 'react';
import {
  Disc3,
  FolderOpen,
  Library,
  ListMusic,
  Pause,
  Play,
  Quote,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatDuration } from './engine/audio/formatInfo.ts';
import { DEMO_TRACKS, type SonoraTrack } from './engine/demoLibrary.ts';
import { importLocalFiles } from './engine/folderImport.ts';
import { LyricsView } from './components/LyricsView.tsx';
import { MotionArtwork } from './components/MotionArtwork.tsx';

type ActiveView = 'now-playing' | 'library' | 'lyrics';

export function App() {
  const [tracks, setTracks] = useState<SonoraTrack[]>(DEMO_TRACKS);
  const [activeId, setActiveId] = useState<string>(DEMO_TRACKS[0].id);
  const [view, setView] = useState<ActiveView>('now-playing');
  const [search, setSearch] = useState('');
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(DEMO_TRACKS[0].durationSec);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(
    () => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const [importNote, setImportNote] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeIndex = Math.max(
    0,
    tracks.findIndex((t) => t.id === activeId),
  );
  const activeTrack = tracks[activeIndex] ?? tracks[0];

  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q),
    );
  }, [tracks, search]);

  // Keep audio element synced for local files.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!activeTrack) return;

    if (activeTrack.audioUrl && audio) {
      if (audio.src !== activeTrack.audioUrl) {
        audio.src = activeTrack.audioUrl;
        audio.load();
      }
      if (isPlaying) {
        audio.play().catch(() => {
          setIsPlaying(false);
        });
      } else {
        audio.pause();
      }
    } else if (audio) {
      audio.pause();
    }
  }, [activeTrack, isPlaying]);

  // Smooth clock for built-in showcase tracks (when no real audio URL exists).
  useEffect(() => {
    if (!activeTrack?.isDemo || !isPlaying) return;
    setDurationSec(activeTrack.durationSec);

    const interval = window.setInterval(() => {
      setCurrentTimeSec((prev) => {
        if (prev + 0.1 >= activeTrack.durationSec) return 0;
        return prev + 0.1;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [activeTrack, isPlaying]);

  function selectTrack(track: SonoraTrack): void {
    setActiveId(track.id);
    setCurrentTimeSec(0);
    setDurationSec(track.durationSec || 0);
    setIsPlaying(true);
  }

  function stepTrack(delta: number): void {
    if (tracks.length === 0) return;
    const nextIdx = (activeIndex + delta + tracks.length) % tracks.length;
    selectTrack(tracks[nextIdx]);
  }

  function seekTo(sec: number): void {
    const clamped = Math.max(0, Math.min(durationSec || 0, sec));
    setCurrentTimeSec(clamped);
    if (audioRef.current && activeTrack?.audioUrl) {
      audioRef.current.currentTime = clamped;
    }
  }

  async function handleImport(files: FileList | null): Promise<void> {
    if (!files || files.length === 0) return;
    const imported = await importLocalFiles(files);
    if (imported.length === 0) {
      setImportNote('No supported audio files found in selection.');
      return;
    }
    const motionCount = imported.filter((t) => Boolean(t.motionArtUrl)).length;
    const lyricCount = imported.filter((t) => Boolean(t.lyrics)).length;
    setTracks((prev) => [...imported, ...prev]);
    selectTrack(imported[0]);
    setImportNote(
      `Imported ${imported.length} track${imported.length === 1 ? '' : 's'} · ${motionCount} with motion art · ${lyricCount} with lyrics.`,
    );
  }

  const [c1, c2, c3] = activeTrack.palette;

  return (
    <div className="sonora-shell">
      <div
        className={`backdrop-mesh ${isPlaying && motionEnabled ? 'is-animating' : ''}`}
        style={{
          background: `radial-gradient(circle at 18% 20%, ${c1}55 0%, transparent 52%), radial-gradient(circle at 82% 28%, ${c2}44 0%, transparent 54%), radial-gradient(circle at 50% 88%, ${c3}44 0%, transparent 58%), #08090d`,
        }}
      />

      <audio
        ref={audioRef}
        onTimeUpdate={(ev) => setCurrentTimeSec(ev.currentTarget.currentTime)}
        onLoadedMetadata={(ev) => setDurationSec(ev.currentTarget.duration || 0)}
        onEnded={() => stepTrack(1)}
      />

      <input
        ref={folderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '' } as InputHTMLAttributes<HTMLInputElement>)}
        hidden
        onChange={(ev) => {
          void handleImport(ev.target.files);
          ev.target.value = '';
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.flac,.alac,.m4a,.mp3,.wav,.ogg,.opus,.aiff,.ec3,.eac3,.ttml,.xml,.lrc,.elrc,.srt,.vtt,.mp4,.webm,.mov,.gif,.webp,.jpg,.png"
        hidden
        onChange={(ev) => {
          void handleImport(ev.target.files);
          ev.target.value = '';
        }}
      />

      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">
            <Disc3 size={18} />
          </span>
          <div>
            <h1>Sonora</h1>
            <span>Offline Studio</span>
          </div>
        </div>

        <label className="search-box">
          <Search size={14} />
          <input
            value={search}
            onChange={(ev) => setSearch(ev.target.value)}
            placeholder="Search library"
          />
        </label>

        <nav className="nav-list">
          <button
            type="button"
            className={`nav-item ${view === 'now-playing' ? 'is-active' : ''}`}
            onClick={() => setView('now-playing')}
          >
            <Disc3 size={16} />
            Now Playing
          </button>
          <button
            type="button"
            className={`nav-item ${view === 'lyrics' ? 'is-active' : ''}`}
            onClick={() => setView('lyrics')}
          >
            <Quote size={16} />
            Synced Lyrics
          </button>
          <button
            type="button"
            className={`nav-item ${view === 'library' ? 'is-active' : ''}`}
            onClick={() => setView('library')}
          >
            <Library size={16} />
            Library ({tracks.length})
          </button>
        </nav>

        <div className="sidebar-actions">
          <button
            type="button"
            className="action-btn primary"
            onClick={() => folderInputRef.current?.click()}
          >
            <FolderOpen size={15} />
            Open Album Folder
          </button>
          <button
            type="button"
            className="action-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <ListMusic size={15} />
            Add Audio / Lyrics
          </button>
          <button
            type="button"
            className={`action-btn ${motionEnabled ? 'is-on' : ''}`}
            onClick={() => setMotionEnabled((v) => !v)}
          >
            <Sparkles size={15} />
            Motion Art: {motionEnabled ? 'On' : 'Static'}
          </button>
        </div>

        {importNote && <p className="import-note">{importNote}</p>}
      </aside>

      <main className="stage">
        {view === 'now-playing' && (
          <section className="now-playing-grid">
            <div className="art-column">
              <MotionArtwork
                motionUrl={activeTrack.motionArtUrl}
                motionKind={activeTrack.motionArtKind}
                posterUrl={activeTrack.posterUrl}
                palette={activeTrack.palette}
                isPlaying={isPlaying}
                motionEnabled={motionEnabled}
                alt={`${activeTrack.album} cover`}
                className="hero-artwork"
              />
              <div className="track-meta">
                <h2>{activeTrack.title}</h2>
                <p>
                  {activeTrack.artist} — {activeTrack.album}
                </p>
                <div className="badge-row">
                  <span className={`quality-badge ${activeTrack.format.isSpatial ? 'spatial' : activeTrack.format.isLossless ? 'lossless' : ''}`}>
                    {activeTrack.format.badge}
                  </span>
                  <span className="format-chip">{activeTrack.format.label}</span>
                  {activeTrack.motionArtUrl && (
                    <span className="format-chip motion">Motion Cover</span>
                  )}
                  {activeTrack.lyrics && (
                    <span className="format-chip">{activeTrack.lyrics.format.toUpperCase()}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="lyrics-column">
              <LyricsView
                lyrics={activeTrack.lyrics}
                currentTimeMs={currentTimeSec * 1000}
                onSeek={(ms) => seekTo(ms / 1000)}
              />
            </div>
          </section>
        )}

        {view === 'lyrics' && (
          <section className="full-lyrics-view">
            <LyricsView
              lyrics={activeTrack.lyrics}
              currentTimeMs={currentTimeSec * 1000}
              onSeek={(ms) => seekTo(ms / 1000)}
            />
          </section>
        )}

        {view === 'library' && (
          <section className="library-view">
            <div className="library-head">
              <h2>Local Library</h2>
              <span>Drop an album folder containing tracks, cover.mp4, and .ttml / .lrc lyrics</span>
            </div>

            <div className="track-table">
              {filteredTracks.map((track, idx) => {
                const isCurrent = track.id === activeTrack.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    className={`track-row ${isCurrent ? 'is-current' : ''}`}
                    onClick={() => selectTrack(track)}
                  >
                    <span className="row-index">{isCurrent && isPlaying ? '▶' : idx + 1}</span>
                    <div className="row-art">
                      <MotionArtwork
                        motionUrl={track.motionArtUrl}
                        motionKind={track.motionArtKind}
                        posterUrl={track.posterUrl}
                        palette={track.palette}
                        isPlaying={isCurrent && isPlaying}
                        motionEnabled={motionEnabled}
                        alt={track.album}
                        className="thumb-artwork"
                      />
                    </div>
                    <div className="row-text">
                      <strong>{track.title}</strong>
                      <span>
                        {track.artist} · {track.album}
                      </span>
                    </div>
                    <span className="row-badge">{track.format.badge}</span>
                    <span className="row-lyric">{track.lyrics ? track.lyrics.format.toUpperCase() : '—'}</span>
                    <span className="row-dur">{track.durationSec ? formatDuration(track.durationSec) : 'Local'}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <footer className="player-bar">
        <div className="mini-info">
          <MotionArtwork
            motionUrl={activeTrack.motionArtUrl}
            motionKind={activeTrack.motionArtKind}
            posterUrl={activeTrack.posterUrl}
            palette={activeTrack.palette}
            isPlaying={isPlaying}
            motionEnabled={motionEnabled}
            alt={activeTrack.album}
            className="mini-artwork"
          />
          <div className="mini-text">
            <strong>{activeTrack.title}</strong>
            <span>{activeTrack.artist}</span>
          </div>
        </div>

        <div className="transport">
          <div className="transport-btns">
            <button type="button" aria-label="Previous track" onClick={() => stepTrack(-1)}>
              <SkipBack size={18} />
            </button>
            <button
              type="button"
              className="play-btn"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button type="button" aria-label="Next track" onClick={() => stepTrack(1)}>
              <SkipForward size={18} />
            </button>
          </div>
          <div className="scrubber">
            <span>{formatDuration(currentTimeSec)}</span>
            <input
              type="range"
              min={0}
              max={durationSec || 1}
              step={0.1}
              value={Math.min(currentTimeSec, durationSec || 1)}
              onChange={(ev) => seekTo(Number(ev.target.value))}
            />
            <span>{formatDuration(durationSec)}</span>
          </div>
        </div>

        <div className="volume-box">
          <button type="button" aria-label="Toggle mute" onClick={() => setMuted((m) => !m)}>
            {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(ev) => {
              setMuted(false);
              setVolume(Number(ev.target.value));
            }}
          />
        </div>
      </footer>
    </div>
  );
}
