import { NextResponse } from "next/server";

import { pickGdReplacementRound } from "@/lib/sources/grateful-dead/source";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

/**
 * Fetch ONE fresh round seed, excluding the ids supplied by the client.
 * Used by the play page to transparently recover when an audio URL fails
 * to play in the browser despite passing pre-flight on the server.
 *
 * Query params:
 *   - `exclude` (optional, comma-separated): RoundSeed ids the client
 *     already has in this session. Their underlying show ids are also
 *     excluded so the replacement won't land on the same show.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const exclude = (searchParams.get("exclude") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    const round = await pickGdReplacementRound(exclude);
    if (!round) {
      console.warn("[/api/game/round] no replacement available", {
        excludeCount: exclude.length,
      });
      return NextResponse.json(
        { error: "No replacement track available right now." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { round },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[/api/game/round] error:", err);
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
