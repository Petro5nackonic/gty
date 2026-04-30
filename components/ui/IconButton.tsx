"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  ariaLabel: string;
};

export function IconButton({ children, ariaLabel, className = "", ...rest }: Props) {
  return (
    <button
      {...rest}
      aria-label={ariaLabel}
      className={`flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--gty-card)] text-[var(--gty-text)] transition hover:bg-[var(--gty-card-soft)] ${className}`}
    >
      {children}
    </button>
  );
}
