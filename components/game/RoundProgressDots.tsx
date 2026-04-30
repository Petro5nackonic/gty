"use client";

import { AccuracyRings } from "./AccuracyRings";

type Props = {
  /**
   * Per-round absolute year-distances. Length === totalRounds.
   * `null` means that round hasn't been played yet.
   */
  distances: Array<number | null>;
  /** Index of the round currently being played / shown (0-based). */
  currentIndex: number;
  /** Pixel size for each ring. */
  size?: number;
  className?: string;
};

/**
 * Row of small concentric-ring indicators showing per-round accuracy.
 * Mirrors the Figma "Round X of N" header sub-row.
 */
export function RoundProgressDots({
  distances,
  currentIndex,
  size = 24,
  className,
}: Props) {
  /* `gap-[16px]` in Figma (Frame 529-9327) between each 24px indicator. */
  return (
    <div className={`flex items-center gap-4 ${className ?? ""}`}>
      {distances.map((d, i) => (
        <AccuracyRings
          key={i}
          distance={d}
          size={size}
          active={i === currentIndex && d == null}
        />
      ))}
    </div>
  );
}
