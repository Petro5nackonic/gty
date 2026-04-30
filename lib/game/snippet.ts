/**
 * Snippet picker — given a track of known duration, choose a defensible
 * fixed-length window that's unlikely to land in stage banter, applause, or
 * silence. The default clip length matches the game-wide default but can be
 * overridden per call.
 */

export type SnippetWindow = {
  offsetSeconds: number;
  clipSeconds: number;
};

export type PickSnippetOptions = {
  trackDurationSeconds: number;
  clipSeconds?: number;
  /** Minimum offset from track start (skips intros/banter). */
  startPaddingSeconds?: number;
  /** Minimum offset from track end (skips outros/applause). */
  endPaddingSeconds?: number;
  /** Optional rng for deterministic seeding (e.g. daily challenges). */
  rng?: () => number;
};

export function pickSnippet(opts: PickSnippetOptions): SnippetWindow | null {
  const {
    trackDurationSeconds,
    clipSeconds = 20,
    startPaddingSeconds = 30,
    endPaddingSeconds = 30,
    rng = Math.random,
  } = opts;

  if (!Number.isFinite(trackDurationSeconds) || trackDurationSeconds <= 0) return null;
  if (trackDurationSeconds < startPaddingSeconds + clipSeconds + endPaddingSeconds) {
    if (trackDurationSeconds < clipSeconds + 4) return null;
    const fallback = Math.max(0, (trackDurationSeconds - clipSeconds) / 2);
    return { offsetSeconds: fallback, clipSeconds };
  }

  const earliest = startPaddingSeconds;
  const latest = trackDurationSeconds - endPaddingSeconds - clipSeconds;
  const offset = earliest + rng() * Math.max(1, latest - earliest);
  return { offsetSeconds: offset, clipSeconds };
}

/** Cheap, seedable PRNG (mulberry32). Useful for daily challenges. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic seed from a yyyy-mm-dd string for daily challenges. */
export function dailySeed(yyyyMmDd: string): number {
  let hash = 2166136261;
  for (let i = 0; i < yyyyMmDd.length; i++) {
    hash ^= yyyyMmDd.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
