/**
 * Pure, band-agnostic types for the Guess-The-Year game engine.
 *
 * These types intentionally have no dependency on Grateful Dead or any other
 * specific source. A `Source` adapter is responsible for picking shows/tracks
 * and producing `RoundSeed`s; the engine only cares about the shape.
 */

export type RoundSeed = {
  /** Unique id for this round seed (stable per round; useful as React key). */
  id: string;
  /** Display title of the song/track. */
  songTitle: string;
  /** Optional one-line lyric or descriptor shown beneath the title. */
  lyricSnippet?: string;
  /** Audio URL streamable by the browser (mp3/m4a/ogg). */
  audioUrl: string;
  /** Where to seek to in seconds before starting playback. */
  offsetSeconds: number;
  /** Length of the snippet in seconds (typically 10). */
  clipSeconds: number;
  /** The correct year (e.g. 1977). */
  correctYear: number;
  /** Human-readable date of the show (e.g. "Oct. 17, 1977"). */
  showDate: string;
  /** Venue name (e.g. "Olympic Center"). */
  venue: string;
  /** Optional artwork URL for the round screen. */
  artworkUrl?: string;
};

export type RoundAttempt = {
  seedId: string;
  guessYear: number;
  /** Milliseconds of audio elapsed before the user submitted. */
  elapsedMs: number;
  /** Computed at submission time. */
  accuracyBonus: number;
  speedBonus: number;
  total: number;
};

export type GameStatus = "idle" | "playing" | "complete";

export type GameSession = {
  id: string;
  status: GameStatus;
  totalRounds: number;
  /** Index of the *current* round (0-based). Equals totalRounds when complete. */
  roundIndex: number;
  rounds: RoundSeed[];
  attempts: RoundAttempt[];
  /** Sum of all attempt totals. */
  score: number;
  /** When the current round's audio first became playable. */
  roundStartedAt: number | null;
};

/**
 * Adapter contract for any band/library. The game engine calls these to get
 * a fresh batch of rounds. Implementations live under `lib/sources/<artist>`.
 */
export type Source = {
  /** Internal id for the source (e.g. "grateful-dead"). */
  id: string;
  /** Display name (e.g. "Grateful Dead Live"). */
  name: string;
  /** Inclusive year range to play within. */
  yearRange: { min: number; max: number };
  /** Pick `count` rounds for a fresh game session. */
  pickRounds: (count: number) => Promise<RoundSeed[]>;
};
