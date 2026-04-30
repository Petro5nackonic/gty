"use client";

import { AccuracyRings } from "./AccuracyRings";
import { SkullMark } from "./SkullMark";

type Props = {
  yourYear: number;
  correctYear: number;
  /** 0..4 — how many ring layers are currently filled. Drives the suspense. */
  ringLevel: number;
  /** When true, the left "Your Guess" number is fully visible. */
  showGuess: boolean;
  /** When true, the right "Correct Year" number is fully visible. */
  showCorrect: boolean;
};

/**
 * Animated comparison card used during the round-reveal flow:
 *
 *   YOUR GUESS    [BIG ACCURACY RINGS]    CORRECT YEAR
 *      1977                                  1977
 *
 * Initially the ring is empty and the year numbers sit faded; ring layers
 * fill outward-in as the parent advances `ringLevel`, and each year number
 * fades in independently via `showGuess` / `showCorrect`.
 */
export function RoundRevealCard({
  yourYear,
  correctYear,
  ringLevel,
  showGuess,
  showCorrect,
}: Props) {
  const distance = Math.abs(yourYear - correctYear);
  const isExact = distance === 0;
  return (
    <div className="rounded-2xl border border-[var(--gty-border)] bg-[var(--gty-card)] p-5">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--gty-text-muted)]">
            Your Guess
          </div>
          <div
            className="mt-3 text-3xl font-bold tabular-nums text-[var(--gty-text)] transition-opacity duration-300"
            style={{ opacity: showGuess ? 1 : 0 }}
          >
            {yourYear}
          </div>
        </div>
        {/*
          Rings match the skull path's width (66px, x=6→x=72 in the viewBox)
          so the outermost disk traces the cranium's outer cheek-line. The
          vertical offset (-1px) keeps the ring center aligned with the
          cranium ball center (~y=32 of the 78×88 viewBox).
          DOM order: skull paints FIRST, rings paint ON TOP. The skull's top
          arc and lower jaw extend outside the rings' bounding circle so
          they remain visible above/below the ring stack — and rendering
          rings last guarantees they can't be occluded by any subtle SVG
          layering quirks.
        */}
        <div className="relative h-[88px] w-[78px]">
          <SkullMark size={78} className="absolute inset-x-0 top-0" />
          <div className="absolute left-1/2 top-[-1px] -translate-x-1/2">
            <AccuracyRings distance={distance} size={66} revealLevel={ringLevel} />
          </div>
        </div>
        <div className="text-center">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--gty-text-muted)]">
            Correct Year
          </div>
          <div
            className="mt-3 text-3xl font-bold tabular-nums transition-opacity duration-300"
            style={{
              opacity: showCorrect ? 1 : 0,
              color: isExact && showCorrect ? "var(--gty-green)" : "var(--gty-text)",
            }}
          >
            {correctYear}
          </div>
        </div>
      </div>
    </div>
  );
}
