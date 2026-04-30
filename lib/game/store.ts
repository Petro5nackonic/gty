"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import type { GameSession, RoundAttempt, RoundSeed } from "./types";
import { scoreRound, type ScoreBreakdown } from "./scoring";
import { ROUNDS_PER_GAME, STORE_KEY } from "./constants";

const TOTAL_ROUNDS = ROUNDS_PER_GAME;

type GameStore = {
  session: GameSession | null;
  /** True when an audio source is preparing/loading the next round. */
  loading: boolean;
  error: string | null;
  /**
   * Per-song record of every year the user has guessed for that song, across
   * all sessions. Keyed by `RoundSeed.id` (which is unique per song+recording).
   * Drives the Guess-O-Meter histogram (until a real cross-user backend exists).
   */
  guessHistoryBySong: Record<string, number[]>;

  /** Begin a new session with the given seeds. */
  startSession: (rounds: RoundSeed[]) => void;
  /** Mark the audio of the current round as ready to play (starts speed clock). */
  markRoundStarted: () => void;
  /** Submit the current round's guess; returns the breakdown. */
  submitGuess: (guessYear: number, elapsedMs: number) => ScoreBreakdown;
  /**
   * Swap the current round in-place with a fresh seed. Used by the audio-
   * error recovery flow when a track fails to play despite passing the
   * server-side pre-flight (transient mirror outage, mislabeled file, …).
   * Resets the round-started clock so the speed bonus restarts from scratch.
   */
  replaceCurrentRound: (seed: RoundSeed) => void;
  /** Advance to the next round (or to "complete"). */
  advance: () => void;
  /** Wipe the persisted session. */
  reset: () => void;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;
};

function makeSession(rounds: RoundSeed[]): GameSession {
  return {
    id: crypto.randomUUID(),
    status: "playing",
    totalRounds: rounds.length || TOTAL_ROUNDS,
    roundIndex: 0,
    rounds,
    attempts: [],
    score: 0,
    roundStartedAt: null,
  };
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      session: null,
      loading: false,
      error: null,
      guessHistoryBySong: {},

      startSession: (rounds) => {
        set({ session: makeSession(rounds), error: null });
      },
      markRoundStarted: () => {
        const session = get().session;
        if (!session) return;
        set({
          session: { ...session, roundStartedAt: Date.now() },
        });
      },
      submitGuess: (guessYear, elapsedMs) => {
        const session = get().session;
        if (!session) {
          return { distance: 0, accuracyBonus: 0, speedBonus: 0, total: 0 };
        }
        const round = session.rounds[session.roundIndex];
        const breakdown = scoreRound({
          guessYear,
          correctYear: round.correctYear,
          elapsedMs,
        });
        const attempt: RoundAttempt = {
          seedId: round.id,
          guessYear,
          elapsedMs,
          accuracyBonus: breakdown.accuracyBonus,
          speedBonus: breakdown.speedBonus,
          total: breakdown.total,
        };
        const prevHistory = get().guessHistoryBySong;
        const songHistory = prevHistory[round.id] ?? [];
        set({
          session: {
            ...session,
            attempts: [...session.attempts, attempt],
            score: session.score + breakdown.total,
          },
          guessHistoryBySong: {
            ...prevHistory,
            [round.id]: [...songHistory, guessYear],
          },
        });
        return breakdown;
      },
      replaceCurrentRound: (seed) => {
        const session = get().session;
        if (!session) return;
        if (session.roundIndex >= session.rounds.length) return;
        const nextRounds = session.rounds.slice();
        nextRounds[session.roundIndex] = seed;
        set({
          session: {
            ...session,
            rounds: nextRounds,
            roundStartedAt: null,
          },
        });
      },
      advance: () => {
        const session = get().session;
        if (!session) return;
        const next = session.roundIndex + 1;
        const isComplete = next >= session.rounds.length;
        set({
          session: {
            ...session,
            roundIndex: next,
            status: isComplete ? "complete" : "playing",
            roundStartedAt: null,
          },
        });
      },
      reset: () => set({ session: null, error: null }),
      setLoading: (v) => set({ loading: v }),
      setError: (v) => set({ error: v }),
    }),
    {
      name: STORE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        session: state.session,
        guessHistoryBySong: state.guessHistoryBySong,
      }),
    },
  ),
);

export function getCurrentRound(s: GameSession | null): RoundSeed | null {
  if (!s) return null;
  if (s.roundIndex >= s.rounds.length) return null;
  return s.rounds[s.roundIndex] ?? null;
}

export function getLastAttempt(s: GameSession | null): RoundAttempt | null {
  if (!s || s.attempts.length === 0) return null;
  return s.attempts[s.attempts.length - 1] ?? null;
}

export { ROUNDS_PER_GAME } from "./constants";
