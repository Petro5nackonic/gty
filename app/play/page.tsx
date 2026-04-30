"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { GRATEFUL_DEAD } from "@/lib/sources/grateful-dead/config";
import { getCurrentRound, useGameStore } from "@/lib/game/store";
import type { RoundSeed } from "@/lib/game/types";

import { AudioVisualizer } from "@/components/game/AudioVisualizer";
import { RoundHeader } from "@/components/game/RoundHeader";
import { SnippetPlayer } from "@/components/game/SnippetPlayer";
import { SpeedBonusFloater } from "@/components/game/SpeedBonusFloater";
import { YearWheel } from "@/components/game/YearWheel";
import { PrimaryCTA } from "@/components/ui/PrimaryCTA";

const YEAR_MIN = GRATEFUL_DEAD.yearRange.min;
const YEAR_MAX = GRATEFUL_DEAD.yearRange.max;
const CLIP_MS = GRATEFUL_DEAD.clipSeconds * 1000;

/** Max number of transparent track-swaps allowed per round before we surface
 *  a hard error to the user. Prevents an infinite swap loop if every track
 *  the source returns happens to be unplayable in the user's browser. */
const MAX_SWAPS_PER_ROUND = 3;

export default function PlayPage() {
  const router = useRouter();
  const session = useGameStore((s) => s.session);
  const submitGuess = useGameStore((s) => s.submitGuess);
  const markRoundStarted = useGameStore((s) => s.markRoundStarted);
  const replaceCurrentRound = useGameStore((s) => s.replaceCurrentRound);

  const round = useMemo(() => getCurrentRound(session), [session]);
  const [guess, setGuess] = useState(() => Math.round((YEAR_MIN + YEAR_MAX) / 2));
  const [elapsedMs, setElapsedMs] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [swapFailed, setSwapFailed] = useState(false);
  const lastElapsedRef = useRef(0);
  /**
   * Once the clip has played through once, the speed bonus is "spent" — it
   * stays at 0 (and the floater stays at the right edge of the scrubber)
   * regardless of any subsequent Replays.
   */
  const bonusFrozenRef = useRef(false);
  /** How many times we've swapped this round's track due to playback failure. */
  const swapCountRef = useRef(0);

  // Bounce to start if there's no active session.
  useEffect(() => {
    if (!session) {
      router.replace("/");
      return;
    }
    if (session.status === "complete") {
      router.replace("/play/summary");
    }
  }, [router, session]);

  // Reset wheel + clock per round. Also clear any in-flight swap state, since
  // a fresh round arriving (via advance OR via a recovery swap) means the
  // SnippetPlayer is about to remount with a new src.
  useEffect(() => {
    if (!round) return;
    setGuess(Math.round((YEAR_MIN + YEAR_MAX) / 2));
    setElapsedMs(0);
    lastElapsedRef.current = 0;
    bonusFrozenRef.current = false;
    setSwapping(false);
    markRoundStarted();
  }, [round, markRoundStarted]);

  // Reset the swap-retry counter when the actual round INDEX changes (i.e. a
  // new round is being played, not just a within-round track swap).
  useEffect(() => {
    swapCountRef.current = 0;
    setSwapFailed(false);
  }, [session?.roundIndex]);

  /**
   * Audio-error recovery: when the SnippetPlayer reports a playback failure,
   * fetch a fresh round seed from the server (excluding any seeds the user
   * already has in this session) and swap it into the current slot. The
   * SnippetPlayer remounts with the new src and silently restarts. After
   * MAX_SWAPS_PER_ROUND attempts we give up and surface a hard error so the
   * user can retry manually.
   *
   * Declared with all other hooks *before* any early return — Rules of Hooks.
   */
  const onAudioError = useCallback(async () => {
    if (!session) return;
    if (swapping) return;
    if (swapCountRef.current >= MAX_SWAPS_PER_ROUND) {
      setSwapFailed(true);
      return;
    }
    swapCountRef.current += 1;
    setSwapping(true);
    try {
      const exclude = session.rounds.map((r) => r.id).join(",");
      const res = await fetch(`/api/game/round?exclude=${encodeURIComponent(exclude)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { round?: RoundSeed };
      if (!data.round) throw new Error("Empty replacement round");
      replaceCurrentRound(data.round);
      // The round-change effect above will flip `swapping` back to false.
    } catch (err) {
      console.warn("[PlayPage] track swap failed", err);
      setSwapping(false);
      setSwapFailed(true);
    }
  }, [replaceCurrentRound, session, swapping]);

  const retryFromSwapFailure = useCallback(() => {
    swapCountRef.current = 0;
    setSwapFailed(false);
    void onAudioError();
  }, [onAudioError]);

  if (!session || !round) return null;

  const onTick = (ms: number) => {
    if (bonusFrozenRef.current) return;
    lastElapsedRef.current = ms;
    // Update on every tick so the floater stays locked to the scrubber dot
    // (any throttle here introduces visible drift between them mid-play).
    setElapsedMs(ms);
  };

  const onSubmit = () => {
    if (submitting) return;
    setSubmitting(true);
    const finalElapsed = Math.max(elapsedMs, lastElapsedRef.current);
    submitGuess(guess, Math.min(CLIP_MS, finalElapsed));
    router.push("/play/result");
  };

  const isFinal = session.roundIndex + 1 === session.totalRounds;

  // Visualizer "dances" only while the clip is actually playing.
  const visualizerActive = elapsedMs > 0 && elapsedMs < CLIP_MS;

  /** Distances for played rounds; null for current and future rounds. */
  const distances: Array<number | null> = session.rounds.map((r) => {
    const a = session.attempts.find((x) => x.seedId === r.id);
    return a ? Math.abs(a.guessYear - r.correctYear) : null;
  });

  return (
    <main className="relative flex min-h-[100dvh] flex-col">
      {/* Visual backdrop — covers the full main area so the gradient fades
          out organically rather than ending at a visible horizontal seam. */}
      <div className="gty-visuals pointer-events-none absolute inset-0 z-0" />

      {/* Trippy EQ visualizer — sits above the radial backdrop but below all
          interactive content. Bars dance while a clip is playing and ease
          back to a low baseline when paused or finished. */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <AudioVisualizer active={visualizerActive} />
      </div>

      <RoundHeader
        score={session.score}
        roundIndex={session.roundIndex}
        totalRounds={session.totalRounds}
        distances={distances}
      />

      <section className="relative z-10 flex flex-1 flex-col px-6 pb-8">
        {/* Song title sits centered inside the open EQ-visualizer region so
            it floats over the trippy bars rather than hugging the scrubber. */}
        <div className="flex flex-1 items-center justify-center">
          <h2 className="text-center text-3xl font-semibold leading-tight">
            {round.songTitle}
          </h2>
        </div>

        <div className="mt-6 w-full">
          <SnippetPlayer
            src={round.audioUrl}
            offsetSeconds={round.offsetSeconds}
            clipSeconds={round.clipSeconds}
            onTick={onTick}
            onEnded={(ms) => {
              lastElapsedRef.current = ms;
              setElapsedMs(ms);
              bonusFrozenRef.current = true;
            }}
            onError={() => void onAudioError()}
            renderScrubberOverlay={(ms, clip) => (
              <SpeedBonusFloater elapsedMs={ms} clipMs={clip} />
            )}
            autoPlay
            // Hide the player's built-in "Retry" UI while we're auto-swapping
            // OR holding a hard-fail state — we own the messaging here.
            suppressErrorUI={swapping || swapFailed}
          />
          {swapping && (
            <div className="mt-3 px-6 text-center text-xs text-[var(--gty-text-muted)]">
              Loading another track&hellip;
            </div>
          )}
          {swapFailed && !swapping && (
            <div className="mt-3 px-6 text-center text-xs text-[#E07474]">
              Couldn&rsquo;t find a playable track.{" "}
              <button
                type="button"
                onClick={retryFromSwapFailure}
                className="underline"
              >
                Try again
              </button>
            </div>
          )}
        </div>

        <h3 className="mt-10 text-center text-base font-semibold text-[var(--gty-text)]">
          Guess The Year!
        </h3>

        <div className="mt-4">
          <YearWheel min={YEAR_MIN} max={YEAR_MAX} value={guess} onChange={setGuess} />
        </div>

        <div className="mt-6">
          <PrimaryCTA onClick={onSubmit} disabled={submitting}>
            {isFinal ? "Submit Final Guess" : "Submit"}
          </PrimaryCTA>
        </div>
      </section>
    </main>
  );
}
