/**
 * Pure scoring functions for a Guess-The-Year round.
 *
 * Buckets (per spec):
 *   - Exact:        +150 accuracy
 *   - Off by 1:     +100 accuracy
 *   - Off by 2:     +50  accuracy
 *   - Off by 3:     +25  accuracy
 *   - 4 years+:     +0   accuracy
 *
 * The "Quick Guess" bonus (max +150, decays linearly across the 10 s clip) is
 * ONLY awarded when the guess is exact. A wrong guess never earns speed points.
 */

export const DEFAULT_CLIP_MS = 20_000;
export const MAX_SPEED_BONUS = 150;

/** Accuracy points for a given absolute year distance. */
export function accuracyBonusForDistance(distance: number): number {
  const d = Math.abs(distance);
  if (d === 0) return 150;
  if (d === 1) return 100;
  if (d === 2) return 50;
  if (d === 3) return 25;
  return 0;
}

/**
 * Number of concentric ring layers (0..4, outer → inner) that should appear
 * filled for a given guess distance. Single source of truth for both the
 * round-result reveal animation and the round-progress dots in the header.
 *
 *   d = 0   → 4 layers (all filled, exact)
 *   d = 1   → 3 layers
 *   d = 2   → 2 layers
 *   d = 3   → 1 layer
 *   d = 4   → 1 layer (still shows the outermost ring as a "got close" hint)
 *   d ≥ 5   → 0 layers
 *
 * `null` (round not yet played) collapses to 0.
 */
export function ringsForDistance(distance: number | null | undefined): number {
  if (distance == null) return 0;
  const d = Math.abs(distance);
  if (d === 0) return 4;
  if (d === 1) return 3;
  if (d === 2) return 2;
  if (d <= 4) return 1;
  return 0;
}

/**
 * Hypothetical speed bonus for a given elapsed time, ignoring whether the
 * guess is correct. The in-game floater uses this to show what the user would
 * earn IF they nail the year. The actual awarded bonus is gated by the
 * `distance === 0` check in `scoreRound`.
 */
export function speedBonusForElapsed(elapsedMs: number, clipMs = DEFAULT_CLIP_MS): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return MAX_SPEED_BONUS;
  if (elapsedMs >= clipMs) return 0;
  const elapsed01 = elapsedMs / clipMs;
  return Math.round((1 - elapsed01) * MAX_SPEED_BONUS);
}

export type ScoreInput = {
  guessYear: number;
  correctYear: number;
  elapsedMs: number;
  clipMs?: number;
};

export type ScoreBreakdown = {
  distance: number;
  accuracyBonus: number;
  speedBonus: number;
  total: number;
};

export function scoreRound({
  guessYear,
  correctYear,
  elapsedMs,
  clipMs = DEFAULT_CLIP_MS,
}: ScoreInput): ScoreBreakdown {
  const distance = Math.abs(guessYear - correctYear);
  const accuracyBonus = accuracyBonusForDistance(distance);
  const speedBonus = distance === 0 ? speedBonusForElapsed(elapsedMs, clipMs) : 0;
  return {
    distance,
    accuracyBonus,
    speedBonus,
    total: accuracyBonus + speedBonus,
  };
}

/** Verdict copy for the round-result screen, keyed off year-distance. */
export type Verdict = {
  label: string;
  tone: "exact" | "near" | "close" | "miss";
};

export function verdictForDistance(distance: number): Verdict {
  const d = Math.abs(distance);
  if (d === 0) return { label: "Nailed it!", tone: "exact" };
  if (d === 1) return { label: "Off by one!", tone: "near" };
  if (d === 2) return { label: "Off by two!", tone: "near" };
  if (d === 3) return { label: "Off by three!", tone: "close" };
  return { label: "Way off", tone: "miss" };
}
