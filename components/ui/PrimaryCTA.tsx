"use client";

import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost";
};

export function PrimaryCTA({
  variant = "primary",
  className = "",
  children,
  ...rest
}: Props) {
  const base =
    "inline-flex h-14 w-full items-center justify-center rounded-2xl text-lg font-semibold transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40";
  const variants = {
    primary:
      "bg-[var(--gty-green)] text-[#06231A] hover:bg-[var(--gty-green-dim)] shadow-[0_8px_24px_-12px_rgba(61,208,140,0.7)]",
    ghost:
      "border border-[var(--gty-border)] bg-transparent text-[var(--gty-text)] hover:bg-[var(--gty-card)]",
  } as const;
  return (
    <button {...rest} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </button>
  );
}
