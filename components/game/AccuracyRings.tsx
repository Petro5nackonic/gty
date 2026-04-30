"use client";

import { ringsForDistance } from "@/lib/game/scoring";

/**
 * Concentric accuracy indicator for a single round.
 *
 * Rendering matches the GTY prototype (e.g. Figma "Three Years Off"):
 * green accuracy is expressed as **stroked rings** — hollow annuli —
 * stacked from outer toward inner. A single illuminated band reads as “one
 * ring” with a transparent center over the skull / background; it is **not**
 * a solid filled circle (filled disks wrongly read as a black/colored blob).
 *
 * Fill rules (`ringsForDistance` in lib/game/scoring.ts):
 *   d=0 → 4 layers (exact)
 *   d=1 → 3 layers
 *   d=2 → 2 layers
 *   d=3 → 1 layer
 *   d=4 → 1 layer
 *   d≥5 → 0 layers
 *
 * Special states:
 *   - `active && distance == null` → white outline + small white center dot.
 *   - `!active && distance == null` → dim outline only.
 *   - `distance != null` but `naturalLayers === 0` → faint “ghost” dot (played,
 *     earned no rings — e.g. 5+ years off); keeps header progress slots visible.
 */

type Props = {
  /** Absolute year distance, or `null` if the round hasn't been played yet. */
  distance: number | null;
  /** Diameter in px. Defaults to a small 24 (header dot). */
  size?: number;
  /** When true, treat as the in-progress round (white outline + dot). */
  active?: boolean;
  /**
   * Override the number of layers to fill (0..4). When provided, render this
   * many illuminated rings regardless of `distance` (result-page reveal).
   */
  revealLevel?: number;
};

/** Outer (i=0, darkest) → inner (i=3, lightest). */
const RING_COLORS = [
  "var(--gty-ring-1)",
  "var(--gty-ring-2)",
  "var(--gty-ring-3)",
  "var(--gty-ring-4)",
];

/**
 * Centerline radii (fraction of half-size), outer → inner. Spaced so thick
 * strokes don’t completely merge at default stroke width.
 */
const RING_R_FRAC = [0.875, 0.65, 0.425, 0.215];

/**
 * Per-ring fade-in stagger (ms). Outer ring first, then inward.
 * See `ringRevealDurationMs` for total duration.
 */
const RING_REVEAL_STAGGER_MS = 350;
const RING_REVEAL_DURATION_MS = 280;

const DIM_STROKE = "rgba(255,255,255,0.18)";
const ACTIVE_STROKE = "rgba(255,255,255,0.95)";

function ringStrokeWidth(half: number): number {
  return Math.max(1.35, Math.min(half * 0.11, half * 0.24));
}

export function AccuracyRings({
  distance,
  size = 24,
  active = false,
  revealLevel,
}: Props) {
  const naturalLayers = ringsForDistance(distance);
  const filledLayers =
    revealLevel == null ? naturalLayers : Math.max(0, Math.min(4, revealLevel));

  const isActiveUnplayed = active && distance == null;
  const isFutureUnplayed = !active && distance == null;
  /** Completed round whose guess earned zero illuminated rings (see spec). */
  const playedMiss = distance !== null && naturalLayers === 0;

  const half = size / 2;
  const outlineStroke = Math.max(1.5, size / 14);
  const bandStroke = ringStrokeWidth(half);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden
      className="block overflow-visible"
    >
      {/* Outline placeholder for "no result yet" states. */}
      {(isActiveUnplayed || isFutureUnplayed) && (
        <circle
          cx={half}
          cy={half}
          r={half - outlineStroke / 2 - 0.5}
          fill="none"
          stroke={isActiveUnplayed ? ACTIVE_STROKE : DIM_STROKE}
          strokeWidth={outlineStroke}
        />
      )}

      {isActiveUnplayed && (
        <circle
          cx={half}
          cy={half}
          r={Math.max(1.5, size / 9)}
          fill={ACTIVE_STROKE}
        />
      )}

      {/* Way-off rounds: faint fill so each past round still occupies a slot. */}
      {playedMiss && (
        <circle
          cx={half}
          cy={half}
          r={half - outlineStroke / 2 - 0.5}
          fill="var(--gty-round-miss-fill)"
          stroke="var(--gty-round-miss-stroke)"
          strokeWidth={Math.max(1, outlineStroke * 0.45)}
        />
      )}

      {!isActiveUnplayed &&
        !isFutureUnplayed &&
        !playedMiss &&
        RING_COLORS.map((color, i) => {
          const r = half * RING_R_FRAC[i];
          const lit = filledLayers >= i + 1;
          const delay = lit ? `${i * RING_REVEAL_STAGGER_MS}ms` : "0ms";
          return (
            <circle
              key={i}
              cx={half}
              cy={half}
              r={r}
              fill="none"
              stroke={color}
              strokeWidth={bandStroke}
              strokeLinejoin="round"
              style={{
                opacity: lit ? 1 : 0,
                transition: `opacity ${RING_REVEAL_DURATION_MS}ms ease-out ${delay}`,
              }}
            />
          );
        })}
    </svg>
  );
}

/** Total fade-in duration for `n` annuli layers (after parent sets final revealLevel). */
export function ringRevealDurationMs(layers: number): number {
  if (layers <= 0) return 0;
  return (layers - 1) * RING_REVEAL_STAGGER_MS + RING_REVEAL_DURATION_MS;
}
