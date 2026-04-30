"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { GRATEFUL_DEAD } from "@/lib/sources/grateful-dead/config";
import {
  getLastAttempt,
  ROUNDS_PER_GAME,
  useGameStore,
} from "@/lib/game/store";
import { ringsForDistance, verdictForDistance } from "@/lib/game/scoring";

import { ringRevealDurationMs } from "@/components/game/AccuracyRings";
import { GuessOMeter } from "@/components/game/GuessOMeter";
import { RoundHeader } from "@/components/game/RoundHeader";
import { RoundRevealCard } from "@/components/game/RoundRevealCard";
import { ScoringSummary } from "@/components/game/ScoringSummary";
import { ShowContextCard } from "@/components/game/ShowContextCard";
import { PrimaryCTA } from "@/components/ui/PrimaryCTA";

const SUSPENSE_LINES = ["Let\u2019s See...", "Are You Sure?...", "Drumroll..."] as const;
const SUSPENSE_CYCLE_MS = 700;

export default function ResultPage() {
  const router = useRouter();
  const session = useGameStore((s) => s.session);
  const advance = useGameStore((s) => s.advance);

  const attempt = useMemo(() => getLastAttempt(session), [session]);
  const round = useMemo(() => {
    if (!session || !attempt) return null;
    return session.rounds.find((r) => r.id === attempt.seedId) ?? null;
  }, [attempt, session]);

  /** Animation state. */
  const [cardIn, setCardIn] = useState(false);
  const [showGuess, setShowGuess] = useState(false);
  const [ringLevel, setRingLevel] = useState(0);
  const [showVerdict, setShowVerdict] = useState(false);
  const [showShowCard, setShowShowCard] = useState(false);
  const [showScoring, setShowScoring] = useState(false);
  const [showMeter, setShowMeter] = useState(false);
  const [showCTA, setShowCTA] = useState(false);
  const [suspenseIdx, setSuspenseIdx] = useState(0);

  // Bounce out if state is stale.
  useEffect(() => {
    if (!session || !attempt || !round) {
      router.replace("/");
    }
  }, [attempt, round, router, session]);

  /**
   * Drive the entire reveal timeline whenever a new attempt arrives.
   *
   * The ring-fill stagger is now implemented in AccuracyRings via per-ring
   * CSS transition-delay (see `ringRevealDurationMs`). That means we only
   * need to flip `ringLevel` to its FINAL value once — no chain of
   * setTimeouts that might race the React render cycle and leave the rings
   * stuck at 0 (which used to happen when the verdict timer fired but the
   * earlier ring-level setters didn't, due to mid-flight re-renders).
   */
  useEffect(() => {
    if (!attempt || !round) return;
    const distance = Math.abs(attempt.guessYear - round.correctYear);
    // Single source of truth for how many ring layers should fill — keeps
    // the reveal animation, the header progress dots, and the small ring on
    // the summary screen all in lockstep.
    const fillSteps = ringsForDistance(distance);
    const fillDurationTotal = ringRevealDurationMs(fillSteps);

    setCardIn(false);
    setShowGuess(false);
    setRingLevel(0);
    setShowVerdict(false);
    setShowShowCard(false);
    setShowScoring(false);
    setShowMeter(false);
    setShowCTA(false);
    setSuspenseIdx(0);

    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setCardIn(true), 250));
    timers.push(setTimeout(() => setShowGuess(true), 850));

    const fillStart = 1100;

    // Cycle the suspense text during the fill phase (and a beat after).
    timers.push(
      setTimeout(() => setSuspenseIdx(1), fillStart + SUSPENSE_CYCLE_MS),
      setTimeout(() => setSuspenseIdx(2), fillStart + SUSPENSE_CYCLE_MS * 2),
    );

    // Single state flip — AccuracyRings handles the visual stagger itself.
    if (fillSteps > 0) {
      timers.push(setTimeout(() => setRingLevel(fillSteps), fillStart));
    }

    // Hold the verdict until the rings have finished their fade-in stagger.
    const verdictAt = fillStart + Math.max(500, fillDurationTotal) + 250;
    timers.push(setTimeout(() => setShowVerdict(true), verdictAt));
    timers.push(setTimeout(() => setShowShowCard(true), verdictAt + 350));
    timers.push(setTimeout(() => setShowScoring(true), verdictAt + 700));
    timers.push(setTimeout(() => setShowMeter(true), verdictAt + 1050));
    timers.push(setTimeout(() => setShowCTA(true), verdictAt + 1350));

    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, [attempt, round]);

  /**
   * Per-year tally of guesses on THIS song only (across all the user's
   * sessions). Computed BEFORE the early-return guard below so the hook
   * order stays stable across renders (Rules of Hooks).
   */
  const histogramCounts = useMemo(() => {
    const min = GRATEFUL_DEAD.yearRange.min;
    const max = GRATEFUL_DEAD.yearRange.max;
    const counts = new Array<number>(max - min + 1).fill(0);
    if (!round) return counts;
    const history = useGameStore.getState().guessHistoryBySong[round.id] ?? [];
    for (const y of history) {
      const idx = y - min;
      if (idx >= 0 && idx < counts.length) counts[idx] += 1;
    }
    return counts;
  }, [round]);

  if (!session || !attempt || !round) return null;

  const distance = Math.abs(attempt.guessYear - round.correctYear);
  const verdict = verdictForDistance(distance);
  const isExact = distance === 0;
  const isFinal = session.roundIndex + 1 === session.totalRounds;
  const runningTotal = session.score;
  const roundLabel = `Round ${session.roundIndex + 1}`;

  /**
   * The current round only "lights up" in the header dots once we've revealed
   * the verdict — until then, that dot stays unfilled like the future rounds.
   */
  const distances: Array<number | null> = session.rounds.map((r, i) => {
    if (i === session.roundIndex) return showVerdict ? distance : null;
    const a = session.attempts.find((x) => x.seedId === r.id);
    return a ? Math.abs(a.guessYear - r.correctYear) : null;
  });

  const onContinue = () => {
    advance();
    if (isFinal) {
      router.push("/play/summary");
    } else {
      router.push("/play");
    }
  };

  return (
    <main className="relative flex min-h-[100dvh] flex-col">
      <RoundHeader
        score={showVerdict ? session.score : session.score - attempt.total}
        roundIndex={session.roundIndex}
        totalRounds={ROUNDS_PER_GAME}
        distances={distances}
      />

      {/*
        Bottom padding reserves space for the fixed-bottom CTA so the last
        scrolling element (the Guess-O-Meter) never tucks under it: 56px
        button + 40px viewport gap + ~24px breathing room.
      */}
      <section className="flex flex-1 flex-col gap-5 px-6 pb-[120px]">
        <div className="mt-8 flex h-[36px] items-center justify-center">
          {!showVerdict ? (
            <h1
              key={`susp-${suspenseIdx}`}
              className="gty-fade-up text-center text-3xl font-bold text-[var(--gty-text)]"
            >
              {SUSPENSE_LINES[suspenseIdx]}
            </h1>
          ) : (
            <h1
              key="verdict"
              className="gty-pop text-center text-3xl font-bold"
              style={{ color: isExact ? "var(--gty-green)" : "var(--gty-text)" }}
            >
              {verdict.label}
            </h1>
          )}
        </div>

        <div
          className="transition-all duration-500"
          style={{
            opacity: cardIn ? 1 : 0,
            transform: cardIn ? "translateY(0)" : "translateY(28px)",
          }}
        >
          <RoundRevealCard
            yourYear={attempt.guessYear}
            correctYear={round.correctYear}
            ringLevel={ringLevel}
            showGuess={showGuess}
            showCorrect={showVerdict}
          />
        </div>

        {showShowCard && (
          <div className="gty-slide-up">
            <ShowContextCard
              favoriteId={round.id}
              songTitle={round.songTitle}
              showDate={round.showDate}
              venue={round.venue}
            />
          </div>
        )}

        {showScoring && (
          <div className="gty-slide-up">
            <ScoringSummary
              accuracyBonus={attempt.accuracyBonus}
              speedBonus={attempt.speedBonus}
              roundLabel={roundLabel}
              roundTotal={attempt.total}
              runningTotal={runningTotal}
            />
          </div>
        )}

        {showMeter && (
          <div className="gty-slide-up">
            <GuessOMeter
              min={GRATEFUL_DEAD.yearRange.min}
              max={GRATEFUL_DEAD.yearRange.max}
              yourYear={attempt.guessYear}
              counts={histogramCounts}
            />
          </div>
        )}

      </section>

      {/*
        Fixed-to-viewport CTA: stays anchored 40px above the bottom edge (plus
        the iOS safe-area inset) so the user can always see + reach it while
        the cards above scroll. Centered with the same max-w-[420px] shell as
        the rest of the app.
      */}
      {showCTA && (
        <div
          className="gty-slide-up pointer-events-none fixed inset-x-0 bottom-0 z-30"
          style={{ paddingBottom: "calc(40px + env(safe-area-inset-bottom, 0px))" }}
        >
          <div className="pointer-events-auto mx-auto w-full max-w-[420px] px-6">
            <PrimaryCTA onClick={onContinue}>
              {isFinal ? "See Final Score" : `Start Round ${session.roundIndex + 2}`}
            </PrimaryCTA>
          </div>
        </div>
      )}
    </main>
  );
}
