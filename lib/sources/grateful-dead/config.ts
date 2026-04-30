/**
 * Grateful Dead source configuration.
 *
 * Touring/recording window for the band on archive.org's "GratefulDead"
 * etree collection: 1965 (early Warlocks/GD shows) through 1995 (Jerry's
 * passing). The official archive cutoff used here intentionally tracks
 * what's available as live recordings.
 */

export const GRATEFUL_DEAD = {
  id: "grateful-dead",
  name: "Grateful Dead Live",
  yearRange: { min: 1965, max: 1995 },

  /** Internet Archive collection id. */
  iaCollection: "GratefulDead",
  /** Mediatype filter for live show items. */
  iaMediatype: "etree",

  /** Min track duration we'll consider for picking a snippet (seconds). */
  minTrackSeconds: 90,
  /** Padding from track start/end to avoid silence/banter. */
  trackStartPadSeconds: 30,
  trackEndPadSeconds: 30,
  /** Snippet length in seconds. */
  clipSeconds: 20,
} as const;

export type GdConfig = typeof GRATEFUL_DEAD;
