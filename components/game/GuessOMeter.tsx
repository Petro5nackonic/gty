"use client";

type Props = {
  min: number;
  max: number;
  yourYear: number;
  /**
   * Histogram counts per year (length === max - min + 1). Currently sourced
   * from this player's own historical guesses; once a real cross-user
   * backend exists this becomes the aggregated tally for the whole player base.
   */
  counts: number[];
};

export function GuessOMeter({ min, max, yourYear, counts }: Props) {
  const data =
    counts.length === max - min + 1 ? counts : new Array(max - min + 1).fill(0);
  const peak = Math.max(1, ...data);
  const yourIdx = Math.max(0, Math.min(data.length - 1, yourYear - min));
  const totalGuesses = data.reduce((a, b) => a + b, 0);

  return (
    <div className="rounded-2xl border border-[var(--gty-border)] bg-[var(--gty-card)] p-5">
      <div className="text-center">
        <h4 className="text-sm font-semibold uppercase tracking-widest text-[var(--gty-text-muted)]">
          Guess-O-Meter
        </h4>
        <p className="mt-1 text-xs text-[var(--gty-text-muted)]">
          {totalGuesses === 0
            ? "First time guessing this song \u2014 no history yet."
            : `Your ${totalGuesses} guess${totalGuesses === 1 ? "" : "es"} on this song`}
        </p>
      </div>

      <div className="mt-5 flex h-20 items-end gap-[2px] px-2">
        {data.map((v, i) => {
          const isYou = i === yourIdx;
          const heightPct = peak > 0 ? (v / peak) * 100 : 0;
          return (
            <div
              key={i}
              className="flex-1 rounded-sm"
              style={{
                height: `${heightPct}%`,
                minHeight: isYou ? 4 : v > 0 ? 2 : 1,
                backgroundColor: isYou ? "var(--gty-green)" : "rgba(255,255,255,0.18)",
                boxShadow: isYou ? "0 0 0 2px rgba(61, 208, 140, 0.18)" : "none",
                opacity: v === 0 && !isYou ? 0.35 : 1,
              }}
            />
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-[var(--gty-text-muted)]">
        <span>&rsquo;{String(min).slice(2)}</span>
        <span style={{ color: "var(--gty-green)" }}>you</span>
        <span>&rsquo;{String(max).slice(2)}</span>
      </div>
    </div>
  );
}
