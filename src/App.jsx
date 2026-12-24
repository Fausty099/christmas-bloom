import { useMemo, useRef, useState } from 'react';
import AsciiTreeCanvas from './components/AsciiTreeCanvas';
import { NOEL_LYRICS } from './data/lyrics';

const BUILD_DURATION_SEC = 8.5;

export default function App() {
  const [hasAudio, setHasAudio] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [trackName, setTrackName] = useState('Insert Christmas Song');
  const [trackArtist, setTrackArtist] = useState('Tap cover or device icon to load audio');
  const [audioSrc, setAudioSrc] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [restartSignal, setRestartSignal] = useState(0);

  const audioRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const heroRef = useRef(null);
  const fileInputRef = useRef(null);
  const progressBarRef = useRef(null);
  const objectUrlRef = useRef(null);
  const prevTimeRef = useRef(0);
  const onsetTimeRef = useRef(null);
  const vocalEnergyRef = useRef(0);

  const buildProgress = hasAudio
    ? Math.min(1, currentTime / BUILD_DURATION_SEC)
    : 0;
  const fireworksActive = hasAudio && buildProgress >= 0.99;

  // Pace lyrics proportionally across the inserted audio's actual duration
  const lyricState = useMemo(() => {
    if (!hasAudio || duration <= 0) return null;

    const startOffset = onsetTimeRef.current ?? 0.25;
    const effectiveDur = Math.max(4, duration - startOffset - 0.8);
    const ratio = Math.min(1, Math.max(0, (currentTime - startOffset) / effectiveDur));

    let idx = 0;
    for (let i = NOEL_LYRICS.length - 1; i >= 0; i--) {
      if (ratio >= NOEL_LYRICS[i].at) {
        idx = i;
        break;
      }
    }

    const current = NOEL_LYRICS[idx];
    const next = NOEL_LYRICS[idx + 1] || null;
    const endRatio = next ? next.at : 1.0;
    const span = Math.max(0.02, endRatio - current.at);
    const rawLineProgress = Math.min(1, Math.max(0, (ratio - current.at) / span));
    const pacedProgress = Math.min(
      1,
      rawLineProgress * (0.9 + vocalEnergyRef.current * 0.25)
    );

    return { idx, current, next, progress: pacedProgress };
  }, [hasAudio, currentTime, duration]);

  const initAudioContext = () => {
    if (!audioCtxRef.current && audioRef.current) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;

      const source = ctx.createMediaElementSource(audioRef.current);
      source.connect(analyser);
      analyser.connect(ctx.destination);

      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
    }
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume();
    }
  };

  const resetCycle = () => {
    onsetTimeRef.current = null;
    prevTimeRef.current = 0;
    setRestartSignal((s) => s + 1);
  };

  const togglePlay = async () => {
    if (!hasAudio || !audioSrc) {
      fileInputRef.current?.click();
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;
    initAudioContext();

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        fileInputRef.current?.click();
      }
    }
  };

  const handleRestartSong = async () => {
    if (!hasAudio || !audioRef.current) {
      fileInputRef.current?.click();
      return;
    }
    initAudioContext();
    audioRef.current.currentTime = 0;
    setCurrentTime(0);
    resetCycle();
    try {
      await audioRef.current.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setAudioSrc(url);
    setHasAudio(true);
    setTrackName(file.name.replace(/\.[^/.]+$/, ''));
    setTrackArtist('Localhost · Christmas Edition');
    setCurrentTime(0);
    resetCycle();

    initAudioContext();
    setTimeout(async () => {
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }, 60);
  };

  const handleTimeUpdate = (e) => {
    const newTime = e.currentTarget.currentTime;
    if (
      onsetTimeRef.current === null &&
      vocalEnergyRef.current > 0.04 &&
      newTime > 0.05
    ) {
      onsetTimeRef.current = newTime;
    }
    if (prevTimeRef.current > 2.5 && newTime < 1.0) {
      resetCycle();
    }
    prevTimeRef.current = newTime;
    setCurrentTime(newTime);
  };

  const handleSpotifySeek = (e) => {
    if (!hasAudio || !progressBarRef.current || !audioRef.current || !duration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const newTime = ratio * duration;
    if (newTime < 1.0) {
      resetCycle();
    }
    audioRef.current.currentTime = newTime;
    prevTimeRef.current = newTime;
    setCurrentTime(newTime);
  };

  const words = lyricState ? lyricState.current.text.split(' ') : [];
  const litWords =
    lyricState && isPlaying
      ? Math.max(1, Math.ceil(lyricState.progress * words.length))
      : words.length;

  const titleOpacity = hasAudio
    ? Math.min(1, Math.max(0, (buildProgress - 0.12) / 0.85))
    : 0;
  const titleOffsetPx = Math.round((1 - buildProgress) * 36);
  const progressPercent =
    hasAudio && duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="stage-shell">
      <AsciiTreeCanvas
        audioCtxRef={audioCtxRef}
        analyserRef={analyserRef}
        isPlaying={isPlaying}
        hasAudio={hasAudio}
        buildProgress={buildProgress}
        fireworksActive={fireworksActive}
        restartSignal={restartSignal}
        vocalEnergyRef={vocalEnergyRef}
        heroRef={heroRef}
      />

      {/* Top Headline */}
      <header className="top-title-zone">
        <div
          className="merry-motion-wrap"
          style={{
            opacity: titleOpacity,
            transform: `translateY(${titleOffsetPx}px)`,
          }}
        >
          <span className="merry-eyebrow">★ CELEBRATE THE SEASON ★</span>
          <h1 ref={heroRef} className="merry-headline">
            MERRY CHRISTMAS
          </h1>
        </div>
      </header>

      {/* Bottom Zone: Audio-Paced Lyrics + Spotify Now Playing Bar */}
      <div className="bottom-zone">
        {hasAudio && lyricState && (
          <div key={lyricState.idx} className="lyrics-stage">
            <p className="lyrics-main">
              {words.map((word, idx) => (
                <span
                  key={idx}
                  className={idx < litWords ? 'lyric-word lit' : 'lyric-word'}
                >
                  {word}{' '}
                </span>
              ))}
            </p>
            {lyricState.next && (
              <p className="lyrics-upcoming">{lyricState.next.text}</p>
            )}
          </div>
        )}

        <footer className="spotify-bar" aria-label="Now Playing">
          <div className="spotify-bar-content">
            <div
              className="spotify-track-info"
              onClick={() => fileInputRef.current?.click()}
              title="Click to insert a song"
            >
              <div className="spotify-cover" aria-hidden="true">
                <span className="cover-star">★</span>
                <span className="cover-tree">▲</span>
              </div>

              <div className="spotify-meta">
                <div className="spotify-title">{trackName}</div>
                <div className="spotify-subtitle">{trackArtist}</div>
              </div>
            </div>

            <div className="spotify-controls">
              {hasAudio && (
                <button
                  type="button"
                  className="spotify-icon-btn"
                  onClick={handleRestartSong}
                  title="Restart Song & Animation"
                  aria-label="Restart Song & Animation"
                >
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                </button>
              )}

              <button
                type="button"
                className="spotify-icon-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Insert Song from Device"
                aria-label="Insert Song from Device"
              >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4" width="12" height="11" rx="2" />
                  <path d="M7 19h4" strokeLinecap="round" />
                  <rect x="13" y="10" width="8" height="11" rx="1.5" fill="#281e1c" />
                  <circle cx="17" cy="17" r="1.5" />
                </svg>
              </button>

              <button
                type="button"
                className={`spotify-icon-btn ${isSaved ? 'is-saved' : ''}`}
                onClick={() => setIsSaved((s) => !s)}
                title={isSaved ? 'Saved to Liked Songs' : 'Save to Liked Songs'}
                aria-label="Save to Liked Songs"
              >
                {isSaved ? (
                  <svg viewBox="0 0 24 24" width="21" height="21" fill="#1ed760">
                    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.7 7.7-5.6 5.6a1 1 0 0 1-1.4 0l-2.4-2.4a1 1 0 1 1 1.4-1.4l1.7 1.7 4.9-4.9a1 1 0 1 1 1.4 1.4z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 8v8M8 12h8" strokeLinecap="round" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                className="spotify-play-btn"
                onClick={togglePlay}
                title={isPlaying ? 'Pause' : 'Play'}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                    <path d="M7 5.2v13.6c0 .8.9 1.3 1.6.8l10.4-6.8c.6-.4.6-1.3 0-1.7L8.6 4.4C7.9 3.9 7 4.4 7 5.2z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div
            ref={progressBarRef}
            className="spotify-progress-track"
            onClick={handleSpotifySeek}
            title="Click to seek"
          >
            <div
              className="spotify-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={handleFileUpload}
          />

          <audio
            ref={audioRef}
            src={audioSrc || undefined}
            loop
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onEnded={() => setIsPlaying(false)}
          />
        </footer>
      </div>
    </div>
  );
}