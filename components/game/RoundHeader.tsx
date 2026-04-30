"use client";

import Link from "next/link";

import { IconButton } from "@/components/ui/IconButton";
import { RoundProgressDots } from "./RoundProgressDots";

type Props = {
  score: number;
  roundIndex: number;
  totalRounds: number;
  /** Per-round distances (null for unplayed). Length === totalRounds. */
  distances: Array<number | null>;
  backHref?: string;
};

export function RoundHeader({
  score,
  roundIndex,
  totalRounds,
  distances,
  backHref = "/",
}: Props) {
  const isFinal = roundIndex + 1 === totalRounds;
  /* Copy matches Figma "Final Round!" on last round indicator row. */
  const label = isFinal ? "Final Round!" : `Round ${roundIndex + 1} of ${totalRounds}`;
  return (
    <header className="relative z-20 flex items-start justify-between gap-3 px-4 pt-12 pb-4">
      <Link href={backHref} aria-label="Back" className="contents">
        <IconButton ariaLabel="Back">
          <svg width="10" height="16" viewBox="0 0 10 16" fill="none" aria-hidden="true">
            <path
              d="M8.5 1L1.5 8L8.5 15"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </IconButton>
      </Link>

      {/*
        Center stack aligned with Figma Frame 529-9327:
        https://www.figma.com/design/E9L2T0ahipplPkd4Mo2NDm/GTY-app?node-id=529-9327
        — 14px semibold caption at ~60% white, 8px gap, row of five 24px dots
        with 16px gap, then optional score caption.
      */}
      <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
        <span className="shrink-0 whitespace-nowrap text-[14px] font-semibold leading-normal text-[var(--gty-header-round)]">
          {label}
        </span>
        <RoundProgressDots distances={distances} currentIndex={roundIndex} />
        <span className="shrink-0 text-[13px] font-semibold uppercase leading-normal tracking-[0.06em] text-[var(--gty-header-score)]">
          Score: {score}
        </span>
      </div>

      {/* Spacer to keep the center column centered now that the right
          icon-button slot is removed. Same width as the back button. */}
      <div aria-hidden className="h-10 w-10 shrink-0" />
    </header>
  );
}
