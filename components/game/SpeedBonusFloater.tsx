"use client";

import { speedBonusForElapsed } from "@/lib/game/scoring";

type Props = {
  elapsedMs: number;
  clipMs: number;
};

/**
 * Bare "+X" label that decays as the snippet plays. Positioning is the
 * responsibility of the parent — this component is rendered inside the
 * SnippetPlayer's scrubber overlay slot so it shares the exact same
 * percentage-position node as the playhead dot.
 */
export function SpeedBonusFloater({ elapsedMs, clipMs }: Props) {
  const bonus = speedBonusForElapsed(elapsedMs, clipMs);
  return (
    <span
      className="text-base font-semibold tabular-nums"
      style={{
        color: "var(--gty-green)",
        opacity: bonus > 0 ? 1 : 0.3,
      }}
    >
      +{bonus}
    </span>
  );
}
