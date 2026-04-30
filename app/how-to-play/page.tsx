"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/ui/BrandMark";
import { IconButton } from "@/components/ui/IconButton";
import { PrimaryCTA } from "@/components/ui/PrimaryCTA";
import { useStartGame } from "@/lib/game/useStartGame";
import { useGameStore } from "@/lib/game/store";

const HIDE_KEY = "gty:hideOnboarding:v1";

export default function HowToPlay() {
  const startGame = useStartGame();
  const loading = useGameStore((s) => s.loading);
  const error = useGameStore((s) => s.error);
  const [hideNext, setHideNext] = useState(false);

  useEffect(() => {
    try {
      setHideNext(localStorage.getItem(HIDE_KEY) === "1");
    } catch {
      // ignore
    }
  }, []);

  const onStart = async () => {
    try {
      if (hideNext) localStorage.setItem(HIDE_KEY, "1");
      else localStorage.removeItem(HIDE_KEY);
    } catch {
      // ignore
    }
    await startGame();
  };

  return (
    <main className="flex min-h-[100dvh] flex-col px-6 pt-12 pb-10">
      <div className="mb-2">
        <Link href="/" aria-label="Back" className="contents">
          <IconButton ariaLabel="Back">
            <svg width="10" height="16" viewBox="0 0 10 16" fill="none" aria-hidden="true">
              <path d="M8.5 1L1.5 8L8.5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </IconButton>
        </Link>
      </div>

      <div className="mt-6 flex justify-center">
        <BrandMark size={64} />
      </div>

      <h1 className="mt-6 text-center text-[40px] leading-tight font-bold tracking-tight">
        Guess The Year
      </h1>
      <p className="mt-2 text-center text-base text-[var(--gty-text-muted)]">
        How many years can you get right?
      </p>

      <section className="mt-8 rounded-3xl border border-[var(--gty-border)] bg-[var(--gty-card)] p-6">
        <h2 className="text-center text-2xl font-semibold">How To Play</h2>
        <ol className="mt-6 space-y-5">
          <Step n={1} title="Listen">
            Listen to five snippets of live Grateful Dead recordings.
          </Step>
          <Step n={2} title="Guess">
            Guess the year you believe each recording is from.
          </Step>
          <Step n={3} title="Score">
            Guess accuracy and speed impact your score each round.
          </Step>
        </ol>
      </section>

      <div className="mt-8 flex flex-col gap-4">
        <PrimaryCTA onClick={onStart} disabled={loading}>
          {loading ? "Loading\u2026" : "Start Game"}
        </PrimaryCTA>
        {error && <p className="text-center text-sm text-[#E07474]">{error}</p>}
        <label className="flex items-center justify-center gap-2 text-sm text-[var(--gty-text-muted)]">
          <input
            type="checkbox"
            checked={hideNext}
            onChange={(e) => setHideNext(e.currentTarget.checked)}
            className="h-4 w-4 rounded border-[var(--gty-border)] bg-transparent accent-[var(--gty-green)]"
          />
          Don&rsquo;t show instructions again
        </label>
      </div>
    </main>
  );
}

function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-4">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
        style={{
          backgroundColor: "var(--gty-card-soft)",
          border: "1px solid var(--gty-border)",
          color: "var(--gty-text)",
        }}
      >
        {n}
      </span>
      <div>
        <div className="text-base font-semibold">{title}</div>
        <p className="mt-1 text-sm leading-snug text-[var(--gty-text-muted)]">{children}</p>
      </div>
    </li>
  );
}
