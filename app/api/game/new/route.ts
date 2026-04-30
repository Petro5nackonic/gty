import { NextResponse } from "next/server";

import { pickGdRounds } from "@/lib/sources/grateful-dead/source";
import { ROUNDS_PER_GAME } from "@/lib/game/constants";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET() {
  try {
    const rounds = await pickGdRounds(ROUNDS_PER_GAME);
    if (rounds.length === 0) {
      console.error("[/api/game/new] No rounds picked");
      return NextResponse.json(
        { error: "No rounds available right now." },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { rounds },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (err) {
    console.error("[/api/game/new] error:", err);
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
