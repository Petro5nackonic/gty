"use client";

type Props = {
  /** Bounding box width in px. Height auto-scales to maintain aspect. */
  size?: number;
  /** Optional className for positioning. */
  className?: string;
};

/**
 * Hollow front-view skull silhouette. Pure outline — no fill, no eyes/nose —
 * so the accuracy rings sit inside the cranium "frame" cleanly. The teeth
 * notches at the chin keep the shape reading as a skull rather than a blob.
 */
export function SkullMark({ size = 78, className }: Props) {
  const w = size;
  const h = Math.round(size * (88 / 78));
  const bone = "#c9bfa5";
  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 78 88"
      aria-hidden
      className={className}
    >
      {/* Cranium + cheeks + jaw silhouette, stroked only (hollow). */}
      <path
        d="M 39 3
           C 60 3, 72 18, 72 38
           C 72 50, 68 58, 62 62
           L 62 68
           C 62 73, 58 76, 53 76
           L 50 84
           L 28 84
           L 25 76
           C 20 76, 16 73, 16 68
           L 16 62
           C 10 58, 6 50, 6 38
           C 6 18, 18 3, 39 3 Z"
        fill="none"
        stroke={bone}
        strokeWidth={2.4}
        strokeLinejoin="round"
      />
      {/* Tooth notches along the lower jaw — small ticks that hint at the
          skull form without filling the silhouette. */}
      <line x1="32" y1="80" x2="32" y2="84" stroke={bone} strokeWidth={1.6} strokeLinecap="round" />
      <line x1="39" y1="80" x2="39" y2="84" stroke={bone} strokeWidth={1.6} strokeLinecap="round" />
      <line x1="46" y1="80" x2="46" y2="84" stroke={bone} strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}
