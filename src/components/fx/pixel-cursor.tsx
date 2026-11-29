"use client";

import { useEffect, useRef } from "react";
import { usePrefs } from "@/components/fx/prefs";

export interface Burst {
  id: number;
  x: number;
  y: number;
  effect: string;
  palette: string[];
}

/**
 * A pixel spark that trails the pointer, plus a burst on click. One canvas,
 * hand-drawn dots — cheaper than spinning up a pixelfx instance per move.
 */
export function PixelCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { cursor } = usePrefs();

  useEffect(() => {
    if (!cursor) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();

    type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; hue: number };
    const sparks: Spark[] = [];
    let pointer = { x: -100, y: -100 };
    let last = { x: -100, y: -100 };
    let raf = 0;
    let running = false;

    const spawn = (x: number, y: number, count: number, power: number) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (0.4 + Math.random() * 1.4) * power;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 0.4,
          life: 0,
          max: 0.4 + Math.random() * 0.7,
          size: 1 + Math.floor(Math.random() * 2),
          hue: 78 + Math.random() * 20,
        });
      }
    };

    const onMove = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
      const dx = pointer.x - last.x;
      const dy = pointer.y - last.y;
      const speed = Math.min(6, Math.hypot(dx, dy));
      if (speed > 1.2) spawn(pointer.x, pointer.y, Math.min(4, Math.round(speed / 2)), 0.5);
      last = pointer;
      if (!running) {
        running = true;
        raf = requestAnimationFrame(tick);
      }
    };

    const onDown = (e: PointerEvent) => {
      spawn(e.clientX, e.clientY, 22, 2.2);
      if (!running) {
        running = true;
        raf = requestAnimationFrame(tick);
      }
    };

    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.scale(dpr, dpr);

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.max) {
          sparks.splice(i, 1);
          continue;
        }
        s.vy += 34 * dt;
        s.vx *= 0.985;
        s.vy *= 0.985;
        s.x += s.vx;
        s.y += s.vy;
        const k = 1 - s.life / s.max;
        ctx.globalAlpha = k * 0.9;
        ctx.fillStyle = `hsl(${s.hue} 92% ${58 + k * 26}%)`;
        ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
      }

      ctx.restore();

      if (sparks.length > 0) raf = requestAnimationFrame(tick);
      else running = false;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("resize", resize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", resize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [cursor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[90] hidden lg:block"
      style={{ mixBlendMode: "plus-lighter" }}
    />
  );
}
