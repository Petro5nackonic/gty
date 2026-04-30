"use client";

import { useEffect, useRef } from "react";

type Props = {
  /**
   * When true the bars dance at full energy. When false they settle smoothly
   * to a quiet baseline (used when the clip is paused / hasn't started / has
   * ended).
   */
  active: boolean;
  className?: string;
  /** Total bars across the canvas. */
  bars?: number;
};

// Brand palette at 30% opacity, matching the page accent radials.
const COLOR_GREEN = "rgba(61, 208, 140, 0.30)";
const COLOR_RED = "rgba(255, 90, 90, 0.30)";
const COLOR_BLUE = "rgba(80, 60, 200, 0.32)";

/**
 * Trippy simulated spectrum-analyzer that pulses across the screen background.
 *
 * Bars are mirrored top-and-bottom from a center axis (oscilloscope feel) and
 * driven by a sum of out-of-phase sine waves so the motion is organic but
 * deterministic. Each bar carries a vertical green→red→blue gradient that
 * fades to transparent at top and bottom edges, keeping the whole thing soft
 * enough to sit behind UI elements without competing for attention.
 *
 * Energy is interpolated smoothly toward the `active` target so when audio
 * starts/ends the visualization eases in/out instead of cutting.
 */
export function AudioVisualizer({ active, className, bars = 56 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const energyRef = useRef(0);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const c2d = canvas.getContext("2d");
    if (!c2d) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const startT = performance.now();

    const tick = () => {
      const tSec = (performance.now() - startT) / 1000;
      const target = activeRef.current ? 1 : 0.06;
      // Smooth energy: lerp toward target each frame.
      energyRef.current += (target - energyRef.current) * 0.045;
      const energy = energyRef.current;

      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      c2d.clearRect(0, 0, w, h);

      const barWidth = w / bars;
      const centerY = h / 2;
      const maxBarHeight = h * 0.85; // total top-to-bottom span

      for (let i = 0; i < bars; i++) {
        const phase = i * 0.42;
        // Bell-shaped weight emphasizes middle bars (visual focus).
        const distFromCenter = Math.abs(i - (bars - 1) / 2) / ((bars - 1) / 2);
        const bell = Math.pow(Math.cos((distFromCenter * Math.PI) / 2), 1.4);

        // Multi-frequency wave for organic-looking motion.
        const wave =
          Math.sin(tSec * 1.7 + phase) * 0.32 +
          Math.sin(tSec * 2.85 + phase * 1.4 + 0.7) * 0.22 +
          Math.sin(tSec * 0.55 + phase * 0.7) * 0.18 +
          Math.sin(tSec * 5.1 + phase * 2.05 + 1.3) * 0.10;

        const norm = (wave * 0.5 + 0.5) * bell; // 0..1, weighted
        const amp = norm * energy + 0.04; // baseline so bars don't disappear
        const halfHeight = (amp * maxBarHeight) / 2;

        const x = i * barWidth + 0.5;
        const yTop = centerY - halfHeight;
        const yBot = centerY + halfHeight;

        // Vertical gradient through the brand colors.
        const grad = c2d.createLinearGradient(0, yTop, 0, yBot);
        grad.addColorStop(0, "rgba(61, 208, 140, 0)");
        grad.addColorStop(0.18, COLOR_GREEN);
        grad.addColorStop(0.5, COLOR_RED);
        grad.addColorStop(0.82, COLOR_BLUE);
        grad.addColorStop(1, "rgba(80, 60, 200, 0)");

        c2d.fillStyle = grad;
        // Round-cap-ish: simple rect with a 1px gap between bars.
        c2d.fillRect(x, yTop, barWidth - 1.5, halfHeight * 2);
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, [bars]);

  return (
    <canvas
      ref={canvasRef}
      className={className ?? "h-full w-full"}
      aria-hidden
    />
  );
}
