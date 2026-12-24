"use client";

import { useEffect, useRef, useState } from "react";
import { Mark } from "./Mark";

const GLYPHS = ".:-=+*#%@";

export function BootSplash() {
  const [done, setDone] = useState(false);
  const [hidden, setHidden] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    let raf = 0;
    const started = performance.now();

    const draw = (now: number) => {
      if (!canvas || !context || reduce) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * ratio);
      canvas.height = Math.floor(window.innerHeight * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const t = Math.min(1, (now - started) / 700);
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      context.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
      context.fillStyle = "#5361d8";
      context.textAlign = "center";
      const cols = Math.ceil(window.innerWidth / 16);
      const rows = Math.ceil(window.innerHeight / 18);
      for (let y = 0; y < rows; y += 1) {
          context.fillStyle = `hsl(${182 + y / rows * 134} 86% 55%)`;
        for (let x = 0; x < cols; x += 1) {
          const gate = (x / cols + (1 - y / rows)) / 2;
          if (gate > t) continue;
          context.globalAlpha = 0.18 + t * 0.35;
          context.fillText(GLYPHS[(x + y) % GLYPHS.length], x * 16 + 8, y * 18 + 12);
        }
      }
      context.globalAlpha = 1;
      if (t < 1) raf = requestAnimationFrame(draw);
    };

    if (!reduce) raf = requestAnimationFrame(draw);
    const t = window.setTimeout(() => setDone(true), reduce ? 200 : 760);
    const hide = window.setTimeout(() => setHidden(true), reduce ? 240 : 1040);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.clearTimeout(hide);
    };
  }, []);

  if (hidden) return null;

  return (
    <div className="boot-splash" data-done={done ? "true" : undefined} aria-hidden="true">
      <canvas ref={canvasRef} className="boot-ascii" />
      <Mark className="boot-splash-mark" />
    </div>
  );
}
