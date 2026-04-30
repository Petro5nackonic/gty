"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

type Props = {
  src: string;
  offsetSeconds: number;
  clipSeconds: number;
  /** Auto-start playback once audio is ready (after user gesture chain). */
  autoPlay?: boolean;
  /** Called every animation frame with the current elapsed time in ms (0..clipMs). */
  onTick?: (elapsedMs: number) => void;
  /** Fired exactly once when the clip finishes (or is stopped at the end). */
  onEnded?: (elapsedMs: number) => void;
  /**
   * Fired when the underlying audio element reports a hard playback error
   * (decode failure, 4xx/5xx, network error, etc). The parent typically
   * uses this to swap the failing round for a replacement and skip the
   * built-in "Retry" UI.
   */
  onError?: (message: string) => void;
  /**
   * Optional content rendered above the scrubber, locked to the same x as the
   * scrubber dot. Used for the speed-bonus floater so it never drifts away
   * from the playhead (sharing one elapsedMs source eliminates render-timing
   * skew between the bar and the floater).
   */
  renderScrubberOverlay?: (elapsedMs: number, clipMs: number) => ReactNode;
  /**
   * When true, suppress the internal "Audio format not supported / Retry"
   * UI. Used while the parent is fetching a replacement round so the user
   * sees a graceful loading state instead of an error flash.
   */
  suppressErrorUI?: boolean;
};

function formatMs(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

/**
 * Translate a HTMLMediaElement.error code into a human-readable string.
 * https://developer.mozilla.org/en-US/docs/Web/API/MediaError/code
 */
function describeMediaError(a: HTMLAudioElement | null): string {
  const err = a?.error;
  if (!err) return "Couldn't load audio.";
  switch (err.code) {
    case 1:
      return "Audio load aborted.";
    case 2:
      return "Network error while loading audio.";
    case 3:
      return "Audio decode error.";
    case 4:
      return "Audio format not supported (or blocked by browser).";
    default:
      return err.message || "Couldn't load audio.";
  }
}

export function SnippetPlayer({
  src,
  offsetSeconds,
  clipSeconds,
  autoPlay = true,
  onTick,
  onEnded,
  onError,
  renderScrubberOverlay,
  suppressErrorUI = false,
}: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const endedRef = useRef(false);
  /** True once we've successfully kicked off playback (or attempted it) for this src. */
  const initStartedRef = useRef(false);
  const onTickRef = useRef(onTick);
  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onTickRef.current = onTick;
    onEndedRef.current = onEnded;
    onErrorRef.current = onError;
  });

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [needsGesture, setNeedsGesture] = useState(false);

  const clipMs = clipSeconds * 1000;

  /** Indirect RAF target — avoids self-referencing `tick` inside `useCallback`. */
  const tickRef = useRef<(() => void) | null>(null);

  const stop = useCallback((completed: boolean) => {
    const a = audioRef.current;
    if (a && !a.paused) a.pause();
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setPlaying(false);
    if (completed && !endedRef.current) {
      endedRef.current = true;
      onEndedRef.current?.(clipMs);
    }
  }, [clipMs]);

  const tick = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    const elapsed = Math.max(0, (a.currentTime - offsetSeconds) * 1000);
    if (elapsed >= clipMs) {
      setElapsedMs(clipMs);
      onTickRef.current?.(clipMs);
      stop(true);
      return;
    }
    setElapsedMs(elapsed);
    onTickRef.current?.(elapsed);
    rafRef.current = requestAnimationFrame(() => tickRef.current?.());
  }, [clipMs, offsetSeconds, stop]);

  useEffect(() => {
    tickRef.current = tick;
  });

  const start = useCallback(async () => {
    const a = audioRef.current;
    if (!a) return;
    endedRef.current = false;
    setError(null);
    setNeedsGesture(false);
    try {
      if (Math.abs(a.currentTime - offsetSeconds) > 0.25) {
        a.currentTime = offsetSeconds;
      }
      await a.play();
      setPlaying(true);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => tickRef.current?.());
    } catch (e) {
      const name = e instanceof Error ? e.name : "";
      const msg = e instanceof Error ? e.message : "Audio failed to start";
      // Chrome / Safari throw NotAllowedError when autoplay is rejected.
      if (name === "NotAllowedError") {
        setNeedsGesture(true);
      } else {
        console.warn("[SnippetPlayer] play() rejected", { name, msg, src });
        setError(msg);
      }
    }
  }, [offsetSeconds, src]);

  // Reset all per-track state when src changes.
  useEffect(() => {
    setReady(false);
    setPlaying(false);
    setElapsedMs(0);
    setError(null);
    setNeedsGesture(false);
    endedRef.current = false;
    initStartedRef.current = false;
  }, [src]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  /**
   * Initial-load handler. Both `loadedmetadata` and `canplay` invoke this,
   * but we only do the seek + autoplay once per src. Otherwise re-buffer
   * events would reset the playhead mid-clip.
   */
  const handleReady = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    if (initStartedRef.current) return;
    initStartedRef.current = true;
    try {
      a.currentTime = offsetSeconds;
    } catch {
      // some browsers throw if seeking before fully loaded; harmless.
    }
    setReady(true);
    if (autoPlay) {
      void start();
    }
  }, [autoPlay, offsetSeconds, start]);

  const handleAudioError = useCallback(() => {
    const a = audioRef.current;
    const msg = describeMediaError(a);
    console.warn("[SnippetPlayer] audio error", {
      code: a?.error?.code,
      message: a?.error?.message,
      src,
    });
    setError(msg);
    onErrorRef.current?.(msg);
  }, [src]);

  const progress01 = Math.min(1, elapsedMs / clipMs);

  const showTapToPlay = needsGesture || (!autoPlay && ready && !playing && elapsedMs === 0);

  return (
    <div className="relative w-full select-none">
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onLoadedMetadata={handleReady}
        onCanPlay={handleReady}
        onError={handleAudioError}
      />

      <div className="px-6">
        <div
          className="relative h-1 w-full rounded-full"
          style={{ backgroundColor: "var(--gty-track)" }}
        >
          {/*
            Width is driven by elapsedMs which updates on every animation
            frame — *no* CSS transition here. A `transition-[width]` would
            cause the green fill to lag behind the dot and the speed-bonus
            floater (which jump to their new x instantly), making it look
            like the floater isn't aligning with the end of the bar.
          */}
          <div
            className="absolute left-0 top-0 h-1 rounded-full"
            style={{
              width: `${progress01 * 100}%`,
              backgroundColor: "var(--gty-track-played)",
            }}
          />
          <div
            className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2"
            style={{
              left: `calc(${progress01 * 100}% - 6px)`,
              borderColor: "var(--gty-track-played)",
              backgroundColor: "var(--gty-bg)",
            }}
          />
          {/* Scrubber overlay (e.g. the speed-bonus floater) — pinned to the
              same percentage position as the dot, driven by the SAME state,
              so they're always in sync. */}
          {renderScrubberOverlay && (
            <div
              className="pointer-events-none absolute -top-7"
              style={{
                left: `${progress01 * 100}%`,
                transform: "translateX(-50%)",
              }}
            >
              {renderScrubberOverlay(elapsedMs, clipMs)}
            </div>
          )}
        </div>
        <div className="mt-2 flex justify-between text-xs text-[var(--gty-text-muted)] tabular-nums">
          <span>{formatMs(elapsedMs)}</span>
          <span>{formatMs(clipMs)}</span>
        </div>
      </div>

      {error && !suppressErrorUI && (
        <div className="mt-3 px-6 text-center text-xs text-[#E07474]">
          {error}{" "}
          <button
            type="button"
            onClick={() => {
              setError(null);
              initStartedRef.current = false;
              const a = audioRef.current;
              if (a) {
                try {
                  a.load();
                } catch {
                  // ignore
                }
              }
            }}
            className="ml-1 underline"
          >
            Retry
          </button>
        </div>
      )}

      {showTapToPlay && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={() => void start()}
            className="rounded-full border border-[var(--gty-green)] bg-[var(--gty-green-soft)] px-5 py-2 text-sm font-semibold text-[var(--gty-green)]"
          >
            Tap to play
          </button>
        </div>
      )}

    </div>
  );
}
