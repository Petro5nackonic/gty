/**
 * Grateful Dead `Source` adapter — fulfills the band-agnostic engine contract.
 *
 * Server-side only. The browser hits a route handler that calls `pickRounds`.
 */

import type { RoundSeed, Source } from "@/lib/game/types";
import { pickSnippet } from "@/lib/game/snippet";
import { GRATEFUL_DEAD } from "./config";
import {
  fetchGdItem,
  formatShowDate,
  pickPlayableTrack,
  searchGdShows,
  shortenVenue,
  verifyAudioUrl,
  type GdShowDoc,
} from "./archive";

function pickWithoutReplacement<T>(items: T[], n: number, rng = Math.random): T[] {
  const pool = items.slice();
  const picked: T[] = [];
  while (picked.length < n && pool.length > 0) {
    const i = Math.floor(rng() * pool.length);
    picked.push(pool[i]);
    pool.splice(i, 1);
  }
  return picked;
}

/**
 * The same date may have multiple sources on archive.org. Pick the best one
 * per date so we don't accidentally serve five "rounds" all from the same show.
 */
function dedupeByDateBestRated(docs: GdShowDoc[]): GdShowDoc[] {
  const byDate = new Map<string, GdShowDoc>();
  for (const d of docs) {
    const cur = byDate.get(d.date);
    if (!cur) {
      byDate.set(d.date, d);
      continue;
    }
    const dRank = (d.source === "SBD" ? 0 : d.source === "MATRIX" ? 1 : 2) +
      (d.avgRating ? -d.avgRating : 0);
    const cRank = (cur.source === "SBD" ? 0 : cur.source === "MATRIX" ? 1 : 2) +
      (cur.avgRating ? -cur.avgRating : 0);
    if (dRank < cRank) byDate.set(d.date, d);
  }
  return Array.from(byDate.values());
}

async function tryBuildSeed(doc: GdShowDoc): Promise<RoundSeed | null> {
  try {
    const item = await fetchGdItem(doc.identifier);
    const track = pickPlayableTrack(item);
    if (!track) return null;
    const window = pickSnippet({
      trackDurationSeconds: track.lengthSeconds,
      clipSeconds: GRATEFUL_DEAD.clipSeconds,
      startPaddingSeconds: GRATEFUL_DEAD.trackStartPadSeconds,
      endPaddingSeconds: GRATEFUL_DEAD.trackEndPadSeconds,
    });
    if (!window) return null;
    // Pre-flight the audio URL so dead/redirected/non-audio responses never
    // reach the client. This is the gate that prevents the SnippetPlayer
    // from ever showing "Audio format not supported / blocked".
    const playable = await verifyAudioUrl(track.url);
    if (!playable) return null;
    return {
      id: `${doc.identifier}__${track.name}`,
      songTitle: track.title || track.name,
      audioUrl: track.url,
      offsetSeconds: window.offsetSeconds,
      clipSeconds: window.clipSeconds,
      correctYear: doc.year,
      showDate: formatShowDate(doc.date),
      venue: shortenVenue(item.venue || doc.venue, item.coverage || doc.coverage),
    };
  } catch {
    return null;
  }
}

/**
 * Pick a single fresh round seed, excluding any seed/show ids the caller
 * already has in flight. Used by the client-side audio-error recovery flow
 * to swap in a working track when a previous URL turns out to be bad
 * despite passing pre-flight (e.g. mirror went down between the check and
 * the play attempt).
 *
 * `excludeSeedIds` are full RoundSeed ids (`<showId>__<trackName>`); we
 * also infer the show ids and skip those entirely so the replacement can't
 * land on the same show as a round the user already has.
 */
export async function pickGdReplacementRound(
  excludeSeedIds: string[] = [],
): Promise<RoundSeed | null> {
  const all = await searchGdShows({ rows: 2000 });
  const deduped = dedupeByDateBestRated(all);
  if (deduped.length === 0) return null;

  const excludedSeeds = new Set(excludeSeedIds);
  const excludedShows = new Set(
    excludeSeedIds.map((id) => id.split("__")[0]).filter(Boolean),
  );

  const pool = deduped.filter((d) => !excludedShows.has(d.identifier));
  if (pool.length === 0) return null;

  // Try a small batch in parallel and take the first successful build.
  const batch = pickWithoutReplacement(pool, Math.min(8, pool.length));
  const results = await Promise.all(batch.map(tryBuildSeed));
  for (const r of results) {
    if (r && !excludedSeeds.has(r.id)) return r;
  }

  // One more attempt with a fresh batch if the first all failed.
  const remaining = pool.filter((d) => !batch.includes(d));
  if (remaining.length === 0) return null;
  const second = pickWithoutReplacement(remaining, Math.min(8, remaining.length));
  const more = await Promise.all(second.map(tryBuildSeed));
  for (const r of more) {
    if (r && !excludedSeeds.has(r.id)) return r;
  }
  return null;
}

export async function pickGdRounds(count: number): Promise<RoundSeed[]> {
  const all = await searchGdShows({ rows: 2000 });
  const deduped = dedupeByDateBestRated(all);
  if (deduped.length === 0) return [];

  const seeds: RoundSeed[] = [];
  const tried = new Set<string>();

  // Fetch metadata for batches in parallel until we have enough valid seeds.
  // With URL pre-flight added the rejection rate is higher (~30-40%), so we
  // overscan more aggressively and allow more retry rounds.
  const BATCH_OVERSCAN = 2.5;
  let safety = 0;

  while (seeds.length < count && safety < 6) {
    safety++;
    const remaining = count - seeds.length;
    const targetBatch = Math.max(remaining, Math.ceil(remaining * BATCH_OVERSCAN));
    const candidates = deduped.filter((d) => !tried.has(d.identifier));
    if (candidates.length === 0) break;

    const batch = pickWithoutReplacement(candidates, Math.min(targetBatch, candidates.length));
    for (const c of batch) tried.add(c.identifier);

    const built = await Promise.all(batch.map(tryBuildSeed));
    for (const s of built) {
      if (s && seeds.length < count) seeds.push(s);
    }
  }

  return seeds;
}

export const gratefulDeadSource: Source = {
  id: GRATEFUL_DEAD.id,
  name: GRATEFUL_DEAD.name,
  yearRange: GRATEFUL_DEAD.yearRange,
  pickRounds: pickGdRounds,
};
