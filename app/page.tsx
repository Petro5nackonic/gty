"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/ui/BrandMark";
import { PrimaryCTA } from "@/components/ui/PrimaryCTA";
import { useGameStore } from "@/lib/game/store";
import { useStartGame } from "@/lib/game/useStartGame";

const HIDE_KEY = "gty:hideOnboarding:v1";

export default function Home() {
  const router = useRouter();
  const reset = useGameStore((s) => s.reset);
  const session = useGameStore((s) => s.session);
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const startGame = useStartGame();

  const [hideOnboarding, setHideOnboarding] = useState(false);
  useEffect(() => {
    try {
      setHideOnboarding(localStorage.getItem(HIDE_KEY) === "1");
    } catch {
      // ignore
    }
  }, []);

  const inProgress =
    session && session.status === "playing" && session.rounds.length > 0;

  const onPlay = () => {
    if (!hideOnboarding) {
      router.push("/how-to-play");
      return;
    }
    void startGame();
  };

  const continueGame = () => {
    router.push("/play");
  };

  const abandonAndStart = () => {
    reset();
    void startGame();
  };

  return (
    <main className="flex min-h-[100dvh] flex-col px-6 pt-14 pb-10">
      <div className="flex justify-center">
        <BrandMark size={64} />
      </div>
      <h1 className="mt-4 text-center text-[40px] leading-tight font-bold tracking-tight">
        Guess The Year
      </h1>
      <p className="mt-2 text-center text-base text-[var(--gty-text-muted)]">
        Five live cuts. Five chances to nail the year.
      </p>

      <section className="mt-10 rounded-3xl border border-[var(--gty-border)] bg-[var(--gty-card)] p-6">
        <h2 className="text-lg font-semibold">Play</h2>
        <p className="mt-1 text-sm text-[var(--gty-text-muted)]">
          A fresh batch of five live Grateful Dead recordings, drawn from the
          Internet Archive&rsquo;s etree collection.
        </p>

        <div className="mt-5">
          {inProgress ? (
            <div className="flex flex-col gap-3">
              <PrimaryCTA onClick={continueGame}>
                Continue Round {Math.min(session.roundIndex + 1, session.totalRounds)} of {session.totalRounds}
              </PrimaryCTA>
              <PrimaryCTA variant="ghost" onClick={abandonAndStart} disabled={loading}>
                {loading ? "Loading\u2026" : "Start a new game instead"}
              </PrimaryCTA>
            </div>
          ) : (
            <PrimaryCTA onClick={onPlay} disabled={loading}>
              {loading ? "Loading\u2026" : "Play"}
            </PrimaryCTA>
          )}
          {error && (
            <p className="mt-3 text-center text-sm text-[#E07474]">{error}</p>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-[var(--gty-border)] bg-[var(--gty-card)] p-6">
        <h2 className="text-lg font-semibold">How it works</h2>
        <ul className="mt-3 list-decimal space-y-1 pl-5 text-sm text-[var(--gty-text-muted)]">
          <li>Listen to a 10-second snippet of a live recording.</li>
          <li>Spin the wheel to your year guess (1965 &ndash; 1995).</li>
          <li>Score points for accuracy and speed. Five rounds.</li>
        </ul>
        <div className="mt-4">
          <Link
            href="/how-to-play"
            className="text-sm font-medium underline decoration-[var(--gty-border)] underline-offset-4 hover:decoration-[var(--gty-green)]"
            style={{ color: "var(--gty-green)" }}
          >
            Read the rules &rarr;
          </Link>
        </div>
      </section>

      <p className="mt-auto pt-10 text-center text-xs text-[var(--gty-text-faint)]">
        Live recordings via archive.org &middot; not affiliated with the Grateful Dead.
      </p>
    </main>
  );
}
