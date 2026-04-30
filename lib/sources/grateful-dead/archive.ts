/**
 * Internet Archive helpers for the Grateful Dead etree collection.
 *
 * All calls are intended to be made *server-side* (Next.js route handlers).
 * Results are cached in-memory with a generous TTL because the underlying
 * data changes only when curators add new shows.
 */

import { GRATEFUL_DEAD } from "./config";

const SEARCH_URL = "https://archive.org/advancedsearch.php";
const METADATA_URL = "https://archive.org/metadata";
const DOWNLOAD_URL = "https://archive.org/download";

const SEARCH_CACHE_TTL_MS = 1000 * 60 * 60 * 12;
const METADATA_CACHE_TTL_MS = 1000 * 60 * 60 * 6;

export type GdShowDoc = {
  identifier: string;
  title: string;
  date: string;
  year: number;
  venue?: string;
  coverage?: string;
  avgRating?: number;
  downloads?: number;
  source?: GdSourceHint;
};

export type GdSourceHint = "SBD" | "AUD" | "MATRIX" | "FM" | "UNKNOWN";

export type GdAudioFile = {
  name: string;
  title: string;
  track?: string;
  lengthSeconds: number;
  format: string;
  url: string;
};

export type GdItemMeta = {
  identifier: string;
  title: string;
  date: string;
  venue?: string;
  coverage?: string;
  audio: GdAudioFile[];
};

let searchCache: { expiresAt: number; docs: GdShowDoc[] } | null = null;
const metadataCache = new Map<string, { expiresAt: number; meta: GdItemMeta }>();

/** Coerce numeric-ish strings safely. */
function toNum(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function parseLengthToSeconds(raw: unknown): number {
  if (raw == null) return 0;
  const s = String(raw).trim();
  if (!s) return 0;
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const parts = s.split(":").map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export function sourceHint(identifier: string, title?: string): GdSourceHint {
  const hay = `${identifier} ${title || ""}`.toLowerCase();
  if (/\bmatrix\b/.test(hay)) return "MATRIX";
  if (/\bsbd\b|soundboard|board/.test(hay)) return "SBD";
  if (/\baud\b|audience/.test(hay)) return "AUD";
  if (/\bfm\b|broadcast/.test(hay)) return "FM";
  return "UNKNOWN";
}

function preferredFormatRank(format: string): number {
  const f = format.toLowerCase();
  if (f.includes("vbr mp3")) return 1;
  if (f === "mp3" || f.includes("mp3")) return 2;
  if (f.includes("ogg vorbis") || f === "ogg") return 3;
  return 99;
}

function isPlayableFormat(format: string): boolean {
  const f = (format || "").toLowerCase();
  return f.includes("mp3") || f.includes("ogg vorbis") || f === "ogg";
}

/**
 * Search the GratefulDead collection for show docs.
 * Returns a flat list of items (multiple sources per date are expected).
 */
export async function searchGdShows(opts: {
  rows?: number;
  forceRefresh?: boolean;
} = {}): Promise<GdShowDoc[]> {
  const { rows = 2000, forceRefresh = false } = opts;

  if (!forceRefresh && searchCache && searchCache.expiresAt > Date.now()) {
    return searchCache.docs;
  }

  const q = `collection:${GRATEFUL_DEAD.iaCollection} AND mediatype:${GRATEFUL_DEAD.iaMediatype}`;
  const fields = [
    "identifier",
    "title",
    "date",
    "venue",
    "coverage",
    "avg_rating",
    "downloads",
  ];
  const params = new URLSearchParams();
  params.set("q", q);
  for (const f of fields) params.append("fl[]", f);
  params.append("sort[]", "downloads desc");
  params.set("rows", String(rows));
  params.set("page", "1");
  params.set("output", "json");

  const res = await fetch(`${SEARCH_URL}?${params.toString()}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 * 60 * 12 },
  });
  if (!res.ok) {
    throw new Error(`IA search failed: ${res.status}`);
  }
  const json = (await res.json()) as {
    response?: { docs?: Array<Record<string, unknown>> };
  };
  const raw = json?.response?.docs ?? [];

  const docs: GdShowDoc[] = [];
  for (const d of raw) {
    const identifier = String(d.identifier || "").trim();
    if (!identifier) continue;
    const dateRaw = String(d.date || "").trim();
    const yearMatch = dateRaw.match(/^(\d{4})/);
    if (!yearMatch) continue;
    const year = Number(yearMatch[1]);
    if (year < GRATEFUL_DEAD.yearRange.min || year > GRATEFUL_DEAD.yearRange.max) continue;

    docs.push({
      identifier,
      title: String(d.title || identifier),
      date: dateRaw.slice(0, 10),
      year,
      venue: String(d.venue || "") || undefined,
      coverage: String(d.coverage || "") || undefined,
      avgRating: toNum(d.avg_rating),
      downloads: toNum(d.downloads),
      source: sourceHint(identifier, String(d.title || "")),
    });
  }

  searchCache = { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, docs };
  return docs;
}

/**
 * Fetch full metadata + audio file list for a single archive item.
 */
export async function fetchGdItem(identifier: string): Promise<GdItemMeta> {
  const id = String(identifier || "").trim();
  if (!id) throw new Error("Missing identifier");
  const cached = metadataCache.get(id);
  if (cached && cached.expiresAt > Date.now()) return cached.meta;

  const res = await fetch(`${METADATA_URL}/${encodeURIComponent(id)}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 * 60 * 6 },
  });
  if (!res.ok) {
    throw new Error(`IA metadata failed for ${id}: ${res.status}`);
  }
  const json = (await res.json()) as {
    metadata?: Record<string, unknown>;
    files?: Array<Record<string, unknown>>;
  };

  const md = json?.metadata ?? {};
  const filesRaw = Array.isArray(json?.files) ? json.files! : [];

  const audio: GdAudioFile[] = [];
  for (const f of filesRaw) {
    const name = String(f.name || "").trim();
    const format = String(f.format || "").trim();
    if (!name || !isPlayableFormat(format)) continue;
    const lengthSeconds = parseLengthToSeconds(f.length);
    const title = String(f.title || name).trim();
    const track = String(f.track || "").trim() || undefined;
    audio.push({
      name,
      title,
      track,
      lengthSeconds,
      format,
      // Use encodeURIComponent on the file name so special chars (`?`, `#`,
      // `+`) in track names don't break the URL. The `id` was already encoded.
      url: `${DOWNLOAD_URL}/${encodeURIComponent(id)}/${encodeURIComponent(name)}`,
    });
  }

  audio.sort((a, b) => {
    const r = preferredFormatRank(a.format) - preferredFormatRank(b.format);
    if (r !== 0) return r;
    const ta = Number((a.track || "0").match(/^\d+/)?.[0] || 0);
    const tb = Number((b.track || "0").match(/^\d+/)?.[0] || 0);
    return ta - tb;
  });

  const meta: GdItemMeta = {
    identifier: id,
    title: String(md.title || id),
    date: String(md.date || "").slice(0, 10),
    venue: String(md.venue || "") || undefined,
    coverage: String(md.coverage || "") || undefined,
    audio,
  };
  metadataCache.set(id, { expiresAt: Date.now() + METADATA_CACHE_TTL_MS, meta });
  return meta;
}

/**
 * Excluded titles: spoken-word/interview tracks that would not make for a
 * good "guess the year" snippet (the song-title would give it away or there's
 * just no song to listen to).
 */
const EXCLUDED_TITLE_RE = /\binterview\b|\bspoken\b|\btalk\b|\btalking\b|\btuning\b|\bbanter\b/i;

function isExcludedTrack(file: GdAudioFile): boolean {
  return EXCLUDED_TITLE_RE.test(file.title) || EXCLUDED_TITLE_RE.test(file.name);
}

/**
 * Pick one audio file from a show that's long enough for a snippet,
 * preferring the best mp3 variant available. Skips spoken-word/interview tracks.
 */
export function pickPlayableTrack(
  meta: GdItemMeta,
  rng: () => number = Math.random,
  minSeconds = GRATEFUL_DEAD.minTrackSeconds,
): GdAudioFile | null {
  const eligible = meta.audio.filter(
    (f) => f.lengthSeconds >= minSeconds && !isExcludedTrack(f),
  );
  if (eligible.length === 0) return null;
  const bestRank = Math.min(...eligible.map((f) => preferredFormatRank(f.format)));
  const inBest = eligible.filter((f) => preferredFormatRank(f.format) === bestRank);
  return inBest[Math.floor(rng() * inBest.length)] ?? null;
}

/** Format an ISO date (YYYY-MM-DD) as "Mon. D, YYYY" for the result UI. */
export function formatShowDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-").map((p) => Number(p));
  const months = [
    "Jan.",
    "Feb.",
    "Mar.",
    "Apr.",
    "May",
    "June",
    "July",
    "Aug.",
    "Sept.",
    "Oct.",
    "Nov.",
    "Dec.",
  ];
  return `${months[m - 1]} ${d}, ${y}`;
}

export function shortenVenue(venue?: string, coverage?: string): string {
  const v = (venue || "").trim();
  const c = (coverage || "").trim();
  if (v) return v;
  return c || "";
}

/**
 * In-memory cache of audio-URL playability results. archive.org files don't
 * appear or disappear quickly, but mirrors *can* go down transiently — so
 * the TTL is short enough to recover from those without re-checking on every
 * request.
 */
const URL_PLAYABILITY_TTL_MS = 1000 * 60 * 30; // 30 min
const urlPlayabilityCache = new Map<string, { expiresAt: number; ok: boolean }>();

/**
 * Inspect the first few bytes of a fetched audio response to confirm it's
 * actually a decodable container. archive.org sometimes returns 200 with
 * an `audio/mpeg` content-type for files that are mislabeled, truncated, or
 * served from a mirror that's emitting an HTML error body — all of which
 * blow up as MEDIA_ERR_SRC_NOT_SUPPORTED in the browser.
 *
 * Recognised:
 *   - MP3:  ID3v2 tag ("ID3") OR an MPEG audio frame sync (0xFF 0xEx/Fx).
 *   - OGG:  "OggS" capture pattern.
 *   - FLAC: "fLaC" magic (we don't serve flac today, but harmless to allow).
 */
function looksLikeAudioBytes(buf: Uint8Array): boolean {
  if (buf.length < 4) return false;
  const b0 = buf[0];
  const b1 = buf[1];
  const b2 = buf[2];
  const b3 = buf[3];
  // ID3v2: "ID3"
  if (b0 === 0x49 && b1 === 0x44 && b2 === 0x33) return true;
  // MPEG audio frame sync: 11 bits of 1s — 0xFF then 0xEx, 0xFx.
  if (b0 === 0xff && (b1 & 0xe0) === 0xe0) return true;
  // OGG container: "OggS"
  if (b0 === 0x4f && b1 === 0x67 && b2 === 0x67 && b3 === 0x53) return true;
  // FLAC: "fLaC"
  if (b0 === 0x66 && b1 === 0x4c && b2 === 0x61 && b3 === 0x43) return true;
  return false;
}

/**
 * Pre-flight an audio URL to confirm the browser will actually be able to
 * stream it. Uses a small ranged GET so the mirror redirect is followed and
 * we read enough bytes to validate the container's magic header — not just
 * the response headers (which can lie).
 *
 * Returns false on any non-2xx, network error, timeout, non-audio
 * Content-Type, OR a body whose magic bytes don't match a known audio
 * container. This is exactly the set of conditions that produce a
 * MEDIA_ERR_SRC_NOT_SUPPORTED in the SnippetPlayer.
 */
export async function verifyAudioUrl(url: string, timeoutMs = 5000): Promise<boolean> {
  const cached = urlPlayabilityCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.ok;

  let ok = false;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(url, {
      method: "GET",
      // Pull 4 KB — enough to land past any ID3v2 tag (typically <1 KB) and
      // hit a real audio frame sync, while keeping the pre-flight cheap.
      headers: { Range: "bytes=0-4095" },
      redirect: "follow",
      signal: ctrl.signal,
    });
    clearTimeout(t);

    if (res.ok || res.status === 206) {
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      const ctLooksRight =
        ct.startsWith("audio/") || ct.includes("octet-stream") || ct === "";
      if (ctLooksRight) {
        try {
          const ab = await res.arrayBuffer();
          ok = looksLikeAudioBytes(new Uint8Array(ab));
        } catch {
          ok = false;
        }
      }
    } else {
      // Drain so the connection can be reused.
      try {
        await res.body?.cancel();
      } catch {
        // ignore
      }
    }
  } catch {
    ok = false;
  }
  urlPlayabilityCache.set(url, { expiresAt: Date.now() + URL_PLAYABILITY_TTL_MS, ok });
  return ok;
}
