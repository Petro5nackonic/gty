"use client";

type Props = {
  accuracyBonus: number;
  speedBonus: number;
  roundLabel: string;
  roundTotal: number;
  runningTotal: number;
};

export function ScoringSummary({
  accuracyBonus,
  speedBonus,
  roundLabel,
  roundTotal,
  runningTotal,
}: Props) {
  return (
    <div className="rounded-2xl border border-[var(--gty-border)] bg-[var(--gty-card)] p-5">
      <h3 className="text-center text-base font-semibold text-[var(--gty-text)]">
        Scoring Summary
      </h3>

      <div className="mt-4 space-y-2 text-sm">
        <Row label="Accuracy Bonus" value={`+${accuracyBonus}`} muted />
        <Row label="Quick Guess Bonus" value={`+${speedBonus}`} muted />
      </div>
      <div className="mt-3 border-t border-[var(--gty-border-soft)]" />
      <div className="mt-3 flex items-center justify-between text-base">
        <span className="font-medium text-[var(--gty-text)]">{roundLabel}</span>
        <span
          className="font-semibold tabular-nums"
          style={{ color: "var(--gty-green)" }}
        >
          {roundTotal}
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between text-lg">
        <span className="font-semibold text-[var(--gty-text)]">Total Score</span>
        <span className="font-semibold tabular-nums text-[var(--gty-text)]">{runningTotal}</span>
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={muted ? "text-[var(--gty-text-muted)]" : "text-[var(--gty-text)]"}>
        {label}
      </span>
      <span
        className="tabular-nums"
        style={{ color: muted ? "var(--gty-green)" : "var(--gty-text)" }}
      >
        {value}
      </span>
    </div>
  );
}
