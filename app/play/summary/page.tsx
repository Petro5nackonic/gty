"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";

import { useGameStore } from "@/lib/game/store";

import { AccuracyRings } from "@/components/game/AccuracyRings";
import { BrandMark } from "@/components/ui/BrandMark";
import { PrimaryCTA } from "@/components/ui/PrimaryCTA";

function rankLabel(score: number, max: number): { headline: string; sub: string } {
  const pct = max > 0 ? score / max : 0;
  if (pct >= 0.85) return { headline: "Deadhead supreme.", sub: "You know your shows cold." };
  if (pct >= 0.65) return { headline: "Solid set.", sub: "A few off-years, but the ear is real." };
  if (pct >= 0.4) return { headline: "Coming along.", sub: "Stick around for the second set." };
  return { headline: "Just warming up.", sub: "Listen a few more times \u2014 you'll catch the era." };
}

export default function SummaryPage() {
  const router = useRouter();
  const session = useGameStore((s) => s.session);
  const reset = useGameStore((s) => s.reset);

  useEffect(() => {
    if (!session) router.replace("/");
  }, [router, session]);

  const meta = useMemo(() => {
    if (!session) return null;
    // Per-round max = 150 accuracy + 150 speed (only if exact). Use 300 as the
    // theoretical ceiling. Most players land 100-200 total, that's expected.
    const max = session.attempts.length * 300;
    return {
      max,
      ...rankLabel(session.score, max),
    };
  }, [session]);

  if (!session || !meta) return null;

  const onPlayAgain = () => {
    reset();
    router.push("/");
  };

  return (
    <main className="flex min-h-[100dvh] flex-col px-6 pt-14 pb-10">
      <div className="flex justify-center">
        <BrandMark size={64} />
      </div>

      <h1 className="mt-8 text-center text-3xl font-semibold tracking-tight">
        {meta.headline}
      </h1>
      <p className="mt-2 text-center text-sm text-[var(--gty-text-muted)]">{meta.sub}</p>

      <section className="mt-8 rounded-3xl border border-[var(--gty-border)] bg-[var(--gty-card)] p-6">
        <div className="text-center">
          <div className="text-xs font-medium uppercase tracking-wider text-[var(--gty-text-muted)]">
            Final Score
          </div>
          <div
            className="mt-1 text-6xl font-semibold tabular-nums"
            style={{ color: "var(--gty-green)" }}
          >
            {session.score}
          </div>
          <div className="mt-1 text-xs text-[var(--gty-text-muted)]">
            of a possible {meta.max}
          </div>
        </div>

        <ul className="mt-6 divide-y divide-[var(--gty-border-soft)]">
          {session.attempts.map((a, i) => {
            const seed = session.rounds[i];
            const distance = seed ? Math.abs(a.guessYear - seed.correctYear) : 0;
            return (
              <li key={a.seedId} className="flex items-center gap-3 py-3">
                <AccuracyRings distance={distance} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-[var(--gty-text)]">
                    {seed?.songTitle ?? "Unknown"}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--gty-text-muted)]">
                    Round {i + 1} &middot; guessed {a.guessYear} &middot; correct{" "}
                    {seed?.correctYear ?? "?"} ({distance === 0 ? "exact" : `off by ${distance}`})
                  </div>
                </div>
                <div
                  className="text-base font-semibold tabular-nums"
                  style={{ color: "var(--gty-green)" }}
                >
                  +{a.total}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-6">
        <PrimaryCTA onClick={onPlayAgain}>Play Again</PrimaryCTA>
      </div>
    </main>
  );
}
