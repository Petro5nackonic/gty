"use client";

import { useState } from "react";

type Props = {
  songTitle: string;
  showDate: string;
  venue?: string;
  /**
   * Stable identifier for the show/song (the round seed id) so favorite state
   * can be keyed off it once persistence is wired up. Optional today; the
   * card still functions as a visual affordance without it.
   */
  favoriteId?: string;
  /**
   * Initial favorited state. Defaults to false. In the future this should be
   * sourced from a favorites store (Zustand slice + localStorage, eventually
   * synced to Vercel KV) so users can return to a growing playlist.
   */
  initialFavorited?: boolean;
};

/**
 * Card that surfaces show context (song title, date, venue) on the result
 * screen.
 *
 * The leading green circle doubles as a "save to favorites" button. Tapping
 * it currently toggles a local-only visual state so the affordance is
 * obvious; persistence is intentionally deferred — see TODO below.
 */
export function ShowContextCard({
  songTitle,
  showDate,
  venue,
  favoriteId,
  initialFavorited = false,
}: Props) {
  // TODO(favorites): replace this local state with a `useFavoritesStore`
  // selector keyed on `favoriteId`. The store should:
  //   1. Track favorited round-seed ids in a Set/Record persisted to
  //      localStorage (mirroring the existing Zustand pattern in lib/game/store.ts).
  //   2. Expose `isFavorited(id)` and `toggleFavorite(seed)` actions.
  //   3. Eventually sync to Vercel KV in Phase 2 so favorites follow the
  //      user across devices.
  // The future "Favorites" screen will hydrate from the same store and play
  // back full tracks (not snippets) of saved shows.
  const [favorited, setFavorited] = useState(initialFavorited);

  const handleToggle = () => {
    setFavorited((v) => !v);
    // Intentionally a no-op beyond local state today — see TODO above.
    if (process.env.NODE_ENV !== "production") {
      console.info("[favorites] toggle", { favoriteId, songTitle, favorited: !favorited });
    }
  };

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-[var(--gty-border)] bg-[var(--gty-card)] p-4">
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={favorited}
        aria-label={favorited ? "Remove from favorites" : "Save to favorites"}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95"
        style={{
          backgroundColor: favorited ? "var(--gty-green)" : "var(--gty-green-soft)",
        }}
      >
        <svg width="22" height="20" viewBox="0 0 22 20" aria-hidden="true">
          <path
            d="M11 18.5L9.5 17.2C4.2 12.6 1 9.7 1 6.2 1 3.4 3.2 1.2 6 1.2c1.6 0 3.2.8 4 2 .8-1.2 2.4-2 4-2 2.8 0 5 2.2 5 5 0 3.5-3.2 6.4-8.5 11l-1.5 1.3z"
            fill={favorited ? "#0e0f12" : "none"}
            stroke={favorited ? "#0e0f12" : "var(--gty-green)"}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-[var(--gty-text)]">{songTitle}</div>
        <div className="mt-0.5 truncate text-xs text-[var(--gty-text-muted)]">
          {showDate}
          {venue ? <> &middot; {venue}</> : null}
        </div>
      </div>
    </div>
  );
}
