"use client";

/**
 * Simple, brand-agnostic mark used in the header.
 *
 * The Figma prototype uses Grateful Dead protected imagery (Steal Your Face).
 * To stay clean, we render an abstract "lightning sigil" in green that visually
 * echoes the prototype but is original. Easy to swap later by replacing this
 * component with a wordmark or licensed asset.
 */
export function BrandMark({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 56 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Guess The Year"
    >
      <circle cx="28" cy="28" r="26" stroke="var(--gty-green)" strokeWidth="2" opacity="0.6" />
      <circle cx="28" cy="28" r="20" fill="var(--gty-card)" stroke="var(--gty-border)" />
      <path
        d="M30 12L18 30h8l-2 14 12-18h-8l2-14z"
        fill="var(--gty-green)"
      />
    </svg>
  );
}
