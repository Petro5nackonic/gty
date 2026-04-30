"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";

import type { RoundSeed } from "./types";
import { useGameStore } from "./store";

/**
 * Shared hook for the "begin a fresh 5-round session" flow.
 *
 * Used by both the home page and the onboarding page so they always create a
 * session before navigating to `/play` (otherwise `/play` will bounce the user
 * back to home for lack of active state).
 */
export function useStartGame() {
  const router = useRouter();
  const startSession = useGameStore((s) => s.startSession);
  const setLoading = useGameStore((s) => s.setLoading);
  const setError = useGameStore((s) => s.setError);

  return useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/game/new", { cache: "no-store" });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error || `HTTP ${res.status}`);
      }
      const data = (await res.json()) as { rounds: RoundSeed[] };
      if (!data.rounds || data.rounds.length === 0) {
        throw new Error("No rounds returned.");
      }
      startSession(data.rounds);
      router.push("/play");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start game");
    } finally {
      setLoading(false);
    }
  }, [router, setError, setLoading, startSession]);
}
