import { useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface MotionArtworkProps {
  motionUrl?: string;
  motionKind?: 'video' | 'animated-image';
  posterUrl?: string;
  palette: readonly [string, string, string];
  isPlaying: boolean;
  motionEnabled: boolean;
  alt: string;
  className?: string;
}

export function MotionArtwork({
  motionUrl,
  motionKind,
  posterUrl,
  palette,
  isPlaying,
  motionEnabled,
  alt,
  className = '',
}: MotionArtworkProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);

  useEffect(() => {
    setVideoReady(false);
  }, [motionUrl]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (isPlaying && motionEnabled) {
      el.play().catch(() => {
        // Autoplay may pause silently if browser restricts it.
      });
    } else {
      el.pause();
    }
  }, [isPlaying, motionEnabled, motionUrl]);

  const showVideo = Boolean(motionUrl && motionKind === 'video' && motionEnabled);
  const showAnimatedImg = Boolean(motionUrl && motionKind === 'animated-image' && motionEnabled);

  return (
    <div
      className={`artwork-frame ${className}`}
      style={{
        background: `radial-gradient(circle at 22% 20%, ${palette[0]} 0%, transparent 62%), radial-gradient(circle at 80% 75%, ${palette[1]} 0%, transparent 60%), linear-gradient(135deg, ${palette[2]}aa, #0b0d14)`,
      }}
    >
      {posterUrl && (
        <img
          src={posterUrl}
          alt={alt}
          className="artwork-media artwork-poster"
        />
      )}

      {!posterUrl && !showVideo && !showAnimatedImg && (
        <div className={`artwork-ambient ${isPlaying && motionEnabled ? 'is-animating' : ''}`}>
          <span className="orb orb-a" style={{ background: palette[0] }} />
          <span className="orb orb-b" style={{ background: palette[1] }} />
          <span className="orb orb-c" style={{ background: palette[2] }} />
          <Disc3 className="artwork-glyph" size={44} strokeWidth={1.3} />
        </div>
      )}

      {showAnimatedImg && (
        <img
          src={motionUrl}
          alt={`${alt} motion artwork`}
          className="artwork-media artwork-motion is-visible"
        />
      )}

      {showVideo && (
        <video
          ref={videoRef}
          src={motionUrl}
          poster={posterUrl}
          muted
          loop
          playsInline
          autoPlay={isPlaying}
          onCanPlay={() => setVideoReady(true)}
          className={`artwork-media artwork-motion ${videoReady ? 'is-visible' : ''}`}
        />
      )}
    </div>
  );
}
