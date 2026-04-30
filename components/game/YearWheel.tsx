"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

type Props = {
  min: number;
  max: number;
  value: number;
  onChange: (year: number) => void;
};

const ITEM_WIDTH = 85;
/** Pointer drag past this many pixels counts as a drag (suppresses click). */
const DRAG_THRESHOLD_PX = 6;

/**
 * A horizontal year picker that snaps to center.
 *
 * - Touch: native scroll + scroll-snap (proximity, so flicks travel multiple years).
 * - Mouse wheel: vertical wheel maps to horizontal scroll.
 * - Mouse drag: pointer-capture pan; click-to-jump is suppressed if dragged.
 * - Click on a year: smoothly scrolls that year into center.
 */
export function YearWheel({ min, max, value, onChange }: Props) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = min; y <= max; y++) arr.push(y);
    return arr;
  }, [min, max]);

  const [activeYear, setActiveYear] = useState(value);

  /** Compute the centered year from current scrollLeft. */
  const computeCenterYear = useCallback(() => {
    const el = railRef.current;
    if (!el) return value;
    const center = el.scrollLeft + el.clientWidth / 2;
    const padding = el.clientWidth / 2 - ITEM_WIDTH / 2;
    const idx = Math.round((center - padding - ITEM_WIDTH / 2) / ITEM_WIDTH);
    const clamped = Math.max(0, Math.min(years.length - 1, idx));
    return years[clamped];
  }, [value, years]);

  /** Programmatically scroll a target year into center. */
  const scrollToYear = useCallback(
    (year: number, smooth = true) => {
      const el = railRef.current;
      if (!el) return;
      const idx = Math.max(0, Math.min(years.length - 1, year - min));
      const left = idx * ITEM_WIDTH;
      el.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
    },
    [min, years],
  );

  // Initialize scroll position once mounted (no animation).
  useLayoutEffect(() => {
    scrollToYear(value, false);
    setActiveYear(value);
  }, [scrollToYear, value]);

  // Sync external value changes.
  useEffect(() => {
    if (value !== activeYear) {
      scrollToYear(value, true);
      setActiveYear(value);
    }
  }, [value, activeYear, scrollToYear]);

  // Track scroll: update activeYear as the user pans.
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    let raf: number | null = null;
    const onScroll = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = computeCenterYear();
        setActiveYear((prev) => {
          if (y !== prev) {
            onChangeRef.current(y);
            return y;
          }
          return prev;
        });
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [computeCenterYear]);

  // Translate vertical wheel to horizontal scroll for desktop users.
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const dy = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(dy) < 1) return;
      e.preventDefault();
      el.scrollLeft += dy;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  /**
   * Pointer drag (mouse). Tracks distance so we can:
   *  - cancel a `click` on a year span when the user dragged;
   *  - snap to the nearest year when the drag releases.
   * Touch is left to native scroll-snap momentum.
   */
  const draggedRef = useRef(false);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    let isDown = false;
    let startX = 0;
    let startScroll = 0;
    let pointerId = -1;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      isDown = true;
      draggedRef.current = false;
      pointerId = e.pointerId;
      startX = e.clientX;
      startScroll = el.scrollLeft;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore — some browsers refuse capture on non-positioned elements.
      }
      el.style.cursor = "grabbing";
    };
    const onMove = (e: PointerEvent) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > DRAG_THRESHOLD_PX) draggedRef.current = true;
      el.scrollLeft = startScroll - dx;
    };
    const onUp = () => {
      if (!isDown) return;
      isDown = false;
      try {
        el.releasePointerCapture(pointerId);
      } catch {
        // ignore
      }
      el.style.cursor = "";
      const y = computeCenterYear();
      scrollToYear(y, true);
      // Reset the dragged flag on the next animation frame so the
      // click handler (which fires AFTER pointerup) sees its value.
      const wasDragged = draggedRef.current;
      requestAnimationFrame(() => {
        draggedRef.current = wasDragged;
        // and clear it on the frame after that
        requestAnimationFrame(() => (draggedRef.current = false));
      });
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
    };
  }, [computeCenterYear, scrollToYear]);

  const onYearClick = useCallback(
    (y: number) => {
      if (draggedRef.current) return;
      scrollToYear(y, true);
    },
    [scrollToYear],
  );

  return (
    <div className="relative">
      {/* Center indicator — width matches the item width so the green box
          surrounds the active year exactly. */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[var(--gty-green)]"
        style={{
          width: ITEM_WIDTH,
          height: 48,
          boxShadow: "0 0 0 4px rgba(61, 208, 140, 0.08)",
        }}
      />

      <div
        ref={railRef}
        className="year-wheel-rail no-scrollbar relative flex h-14 w-full cursor-grab items-center overflow-x-scroll"
      >
        {/* Edge spacers ensure first & last items can sit at center. */}
        <div className="shrink-0" style={{ width: "calc(50% - 42.5px)" }} />
        {years.map((y) => {
          const isActive = y === activeYear;
          return (
            <div
              key={y}
              role="button"
              tabIndex={0}
              onClick={() => onYearClick(y)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onYearClick(y);
                }
              }}
              className="flex shrink-0 select-none items-center justify-center text-2xl tabular-nums transition-colors"
              style={{
                width: ITEM_WIDTH,
                color: isActive ? "var(--gty-green)" : "var(--gty-text-muted)",
                opacity: isActive ? 1 : 0.6,
                fontWeight: isActive ? 700 : 500,
              }}
            >
              {y}
            </div>
          );
        })}
        <div className="shrink-0" style={{ width: "calc(50% - 42.5px)" }} />
      </div>
    </div>
  );
}
