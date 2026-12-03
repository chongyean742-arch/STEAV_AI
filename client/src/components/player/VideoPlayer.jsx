import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RotateCcw,
  RotateCw,
  SkipForward,
  Gauge,
  Lock,
  LogIn,
} from 'lucide-react';
import { formatDuration } from '../../utils/format';

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export function VideoPlayer({
  src,
  poster,
  title,
  initialTime = 0,
  previewLimitSeconds = null,
  nextEpisode,
  onNextEpisode,
  onRequireLogin,
  onRequireRegister,
  onFirstPlay,
  onProgressUpdate,
}) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const progressBarRef = useRef(null);
  const hideTimerRef = useRef(null);
  const hasPlayedRef = useRef(false);
  const initialSeekDoneRef = useRef(false);
  const lastSavedSecRef = useRef(-1);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isBuffering, setIsBuffering] = useState(false);
  const [ended, setEnded] = useState(false);
  const [previewLocked, setPreviewLocked] = useState(false);
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPercent, setHoverPercent] = useState(0);

  useEffect(() => {
    hasPlayedRef.current = false;
    initialSeekDoneRef.current = false;
    lastSavedSecRef.current = -1;
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setBuffered(0);
    setEnded(false);
    setPreviewLocked(false);
    setControlsVisible(true);
  }, [src, previewLimitSeconds]);

  const scheduleHideControls = useCallback(() => {
    clearTimeout(hideTimerRef.current);
    setControlsVisible(true);
    if (playing) {
      hideTimerRef.current = setTimeout(() => {
        setControlsVisible(false);
        setShowSpeedMenu(false);
      }, 2600);
    }
  }, [playing]);

  useEffect(() => {
    if (!playing) {
      clearTimeout(hideTimerRef.current);
      setControlsVisible(true);
    } else {
      scheduleHideControls();
    }
    return () => clearTimeout(hideTimerRef.current);
  }, [playing, scheduleHideControls]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const lockPreviewAtLimit = useCallback(
    (video) => {
      if (!video || !previewLimitSeconds) return;
      video.pause();
      if (video.currentTime > previewLimitSeconds) {
        video.currentTime = previewLimitSeconds;
      }
      setCurrentTime(previewLimitSeconds);
      setPlaying(false);
      setPreviewLocked(true);
    },
    [previewLimitSeconds]
  );

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (previewLocked) return;
    if (previewLimitSeconds && video.currentTime >= previewLimitSeconds) {
      lockPreviewAtLimit(video);
      return;
    }
    if (video.paused || video.ended) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  }, [previewLocked, previewLimitSeconds, lockPreviewAtLimit]);

  const skipSeconds = useCallback(
    (delta) => {
      const video = videoRef.current;
      if (!video || previewLocked) return;
      const rawNext = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta));
      if (previewLimitSeconds && rawNext >= previewLimitSeconds) {
        video.currentTime = previewLimitSeconds;
        lockPreviewAtLimit(video);
        return;
      }
      video.currentTime = rawNext;
      setCurrentTime(rawNext);
      scheduleHideControls();
    },
    [previewLocked, previewLimitSeconds, lockPreviewAtLimit, scheduleHideControls]
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
  }, [muted]);

  const handleVolumeChange = (e) => {
    const val = Number(e.target.value);
    const video = videoRef.current;
    if (video) {
      video.volume = val;
      video.muted = val === 0;
    }
    setVolume(val);
    setMuted(val === 0);
  };

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      if (videoRef.current?.webkitEnterFullscreen) {
        videoRef.current.webkitEnterFullscreen();
      }
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        skipSeconds(10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        skipSeconds(-10);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, skipSeconds, toggleMute, toggleFullscreen]);

  const emitProgress = useCallback(
    (force = false, completedFlag = false) => {
      const video = videoRef.current;
      if (!video) return;
      const cur = Math.floor(video.currentTime || 0);
      const dur = Math.floor(video.duration || 0);
      if (!dur) return;
      if (force || Math.abs(cur - lastSavedSecRef.current) >= 4) {
        lastSavedSecRef.current = cur;
        onProgressUpdate?.(cur, dur, completedFlag);
      }
    },
    [onProgressUpdate]
  );

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    const vidDur = video.duration || 0;
    setDuration(vidDur);
    video.volume = volume;
    video.playbackRate = playbackRate;

    if (!initialSeekDoneRef.current && initialTime > 1 && initialTime < vidDur - 2) {
      if (previewLimitSeconds && initialTime >= previewLimitSeconds) {
        video.currentTime = previewLimitSeconds;
        setCurrentTime(previewLimitSeconds);
        setPreviewLocked(true);
      } else {
        video.currentTime = initialTime;
        setCurrentTime(initialTime);
      }
    }
    initialSeekDoneRef.current = true;
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    if (previewLimitSeconds && video.currentTime >= previewLimitSeconds) {
      lockPreviewAtLimit(video);
      emitProgress(true, false);
      return;
    }
    setCurrentTime(video.currentTime || 0);
    if (video.buffered?.length > 0) {
      setBuffered(video.buffered.end(video.buffered.length - 1));
    }
    emitProgress(false, false);
  };

  const handleSeeking = () => {
    const video = videoRef.current;
    if (!video || !previewLimitSeconds) return;
    if (video.currentTime >= previewLimitSeconds) {
      lockPreviewAtLimit(video);
    }
  };

  const handlePlay = () => {
    const video = videoRef.current;
    if (previewLimitSeconds && video && video.currentTime >= previewLimitSeconds) {
      lockPreviewAtLimit(video);
      return;
    }
    setPlaying(true);
    setEnded(false);
    setPreviewLocked(false);
    if (!hasPlayedRef.current) {
      hasPlayedRef.current = true;
      onFirstPlay?.();
    }
  };

  const handlePause = () => {
    setPlaying(false);
    emitProgress(true, false);
  };

  const handleEnded = () => {
    setPlaying(false);
    setEnded(true);
    emitProgress(true, true);
  };

  const handleSeekClick = (e) => {
    const bar = progressBarRef.current;
    const video = videoRef.current;
    if (!bar || !video || !duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const target = ratio * duration;
    if (previewLimitSeconds && target >= previewLimitSeconds) {
      video.currentTime = previewLimitSeconds;
      lockPreviewAtLimit(video);
      emitProgress(true, false);
      return;
    }
    setPreviewLocked(false);
    video.currentTime = target;
    setCurrentTime(target);
    emitProgress(true, false);
  };

  const handleReplayPreview = () => {
    const video = videoRef.current;
    if (!video) return;
    setPreviewLocked(false);
    video.currentTime = 0;
    setCurrentTime(0);
    video.play().catch(() => {});
  };

  const handleSeekHover = (e) => {
    const bar = progressBarRef.current;
    if (!bar || !duration) return;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverPercent(ratio * 100);
    setHoverTime(ratio * duration);
  };

  const changeSpeed = (speed) => {
    setPlaybackRate(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
    setShowSpeedMenu(false);
  };

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPercent = duration > 0 ? Math.min(100, (buffered / duration) * 100) : 0;
  const previewCapPercent =
    previewLimitSeconds && duration > previewLimitSeconds
      ? Math.min(100, (previewLimitSeconds / duration) * 100)
      : null;

  return (
    <div
      ref={containerRef}
      onMouseMove={scheduleHideControls}
      onTouchStart={scheduleHideControls}
      className="group relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-xl select-none"
    >
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        preload="metadata"
        playsInline
        onClick={togglePlay}
        onLoadedMetadata={handleLoadedMetadata}
        onTimeUpdate={handleTimeUpdate}
        onSeeking={handleSeeking}
        onPlay={handlePlay}
        onPause={handlePause}
        onEnded={handleEnded}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        className="h-full w-full cursor-pointer object-contain bg-black"
      />

      {/* Buffering Spinner */}
      {isBuffering && !previewLocked && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
          <div className="h-12 w-12 animate-spin rounded-full border-3 border-blue-400/30 border-t-blue-500" />
        </div>
      )}

      {/* Guest Preview Lock Overlay */}
      {previewLocked && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <Lock className="h-6 w-6" />
            </div>
            <span className="inline-block rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-600">
              {formatDuration(previewLimitSeconds)} Free Preview Ended
            </span>
            <h3 className="mt-2 font-display text-lg font-bold text-slate-900 sm:text-xl">
              Sign in to watch the full video
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
              Guests can watch up to {previewLimitSeconds} seconds free. Sign in or create a free account to watch the full video.
            </p>
            <p className="mt-1 text-xs font-medium text-blue-600">
              សូមចូលគណនី (Login) ដើម្បីទស្សនាវីដេអូពេញលេញ។
            </p>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={onRequireLogin}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-700 transition"
              >
                <LogIn className="h-4 w-4" />
                Sign In
              </button>
              <button
                type="button"
                onClick={onRequireRegister}
                className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Create Account
              </button>
            </div>

            <button
              type="button"
              onClick={handleReplayPreview}
              className="mt-3 text-xs font-medium text-slate-500 underline hover:text-blue-600"
            >
              Replay first {previewLimitSeconds} seconds
            </button>
          </div>
        </div>
      )}

      {/* Center Play Overlay when Paused / Ended */}
      {!playing && !isBuffering && !previewLocked && (
        <div
          onClick={togglePlay}
          className="absolute inset-0 flex cursor-pointer items-center justify-center bg-slate-950/35 transition"
        >
          {ended && nextEpisode ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 px-6 py-5 text-center backdrop-blur-xl shadow-2xl"
            >
              <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">
                Up Next
              </span>
              <p className="text-base font-semibold text-slate-900">
                Episode {nextEpisode.episode_number}: {nextEpisode.title}
              </p>
              <div className="mt-1 flex items-center gap-3">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200 transition"
                >
                  Replay
                </button>
                <button
                  type="button"
                  onClick={onNextEpisode}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 transition"
                >
                  <SkipForward className="h-4 w-4" />
                  Play Next Episode
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              aria-label="Play video"
              className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-white/40 bg-blue-600 text-white shadow-2xl shadow-blue-600/40 transition hover:scale-105 hover:bg-blue-500 sm:h-20 sm:w-20"
            >
              <Play className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8" />
            </button>
          )}
        </div>
      )}

      {/* Top Gradient Title Bar */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-gradient-to-b from-black/80 via-black/35 to-transparent px-4 pb-8 pt-3 transition-opacity duration-300 ${
          controlsVisible && !previewLocked ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p className="truncate text-sm font-medium text-white">{title}</p>
        {previewLimitSeconds && (
          <span className="shrink-0 rounded-full border border-blue-400/40 bg-blue-600/85 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
            Preview · {formatDuration(previewLimitSeconds)} max
          </span>
        )}
      </div>

      {/* Bottom Controls Bar */}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pb-3 pt-10 transition-opacity duration-300 sm:px-5 sm:pb-4 ${
          controlsVisible && !previewLocked ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {/* Scrubbable Progress Bar */}
        <div
          ref={progressBarRef}
          onClick={handleSeekClick}
          onMouseMove={handleSeekHover}
          onMouseLeave={() => setHoverTime(null)}
          className="group/bar relative mb-3 flex h-4 cursor-pointer items-center"
        >
          {hoverTime !== null && (
            <div
              className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-900 shadow"
              style={{ left: `${hoverPercent}%` }}
            >
              {formatDuration(hoverTime)}
            </div>
          )}
          <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/25 transition-all group-hover/bar:h-2">
            <div
              className="absolute inset-y-0 left-0 bg-white/40"
              style={{ width: `${bufferedPercent}%` }}
            />
            {previewCapPercent !== null && (
              <div
                className="absolute inset-y-0 right-0 bg-slate-950/60"
                style={{ left: `${previewCapPercent}%` }}
                title={`Sign in required past ${formatDuration(previewLimitSeconds)}`}
              />
            )}
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-blue-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {previewCapPercent !== null && (
            <div
              className="pointer-events-none absolute h-3 w-0.5 -translate-x-1/2 bg-amber-400"
              style={{ left: `${previewCapPercent}%` }}
            />
          )}
          <div
            className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-white shadow opacity-0 transition group-hover/bar:opacity-100"
            style={{ left: `${progressPercent}%` }}
          />
        </div>

        {/* Control Buttons Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={togglePlay}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-white hover:bg-white/15 transition"
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 fill-current" />}
            </button>

            <button
              type="button"
              onClick={() => skipSeconds(-10)}
              className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-white/15 hover:text-white transition sm:flex"
              title="Rewind 10s"
              aria-label="Rewind 10 seconds"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => skipSeconds(10)}
              className="hidden h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-white/15 hover:text-white transition sm:flex"
              title="Forward 10s"
              aria-label="Forward 10 seconds"
            >
              <RotateCw className="h-4 w-4" />
            </button>

            {/* Volume */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-white/15 hover:text-white transition"
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={muted ? 0 : volume}
                onChange={handleVolumeChange}
                aria-label="Volume"
                className="hidden h-1 w-16 cursor-pointer accent-blue-500 sm:block"
              />
            </div>

            <span className="ml-1 text-xs font-medium tabular-nums text-slate-200">
              {formatDuration(currentTime)} <span className="text-slate-400">/</span>{' '}
              {formatDuration(duration)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {nextEpisode && (
              <button
                type="button"
                onClick={onNextEpisode}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 transition"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Next Ep</span>
              </button>
            )}

            {/* Playback Speed */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowSpeedMenu((s) => !s)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/15 transition"
                aria-label="Playback speed"
              >
                <Gauge className="h-3.5 w-3.5 text-blue-400" />
                <span>{playbackRate}x</span>
              </button>
              {showSpeedMenu && (
                <div className="absolute bottom-10 right-0 w-24 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                  {SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => changeSpeed(sp)}
                      className={`block w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium transition ${
                        sp === playbackRate
                          ? 'bg-blue-600 text-white font-bold'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-white/15 hover:text-white transition"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? (
                <Minimize className="h-4 w-4" />
              ) : (
                <Maximize className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
