"use client";

import { useEffect, useRef } from "react";

const GLYPHS = ".:-=+*#%@";

export function AsciiCreature() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let raf = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * ratio));
      canvas.height = Math.max(1, Math.floor(rect.height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      context.clearRect(0, 0, width, height);
      const t = reduce ? 0.8 : frame * 0.03;
      const cx = width * (0.78 + Math.sin(t * 0.35) * 0.04);
      const cy = height * (0.28 + Math.cos(t * 0.28) * 0.03);
      const flap = 0.42 + Math.abs(Math.sin(t * 2.4)) * 0.7;
      context.font = "11px ui-monospace, SFMono-Regular, Menlo, monospace";
      context.textAlign = "center";
      context.fillStyle = "rgba(0, 0, 0, 0.28)";

      for (let y = -46; y <= 46; y += 8) {
        for (let x = -70; x <= 70; x += 7) {
          const lx = x / flap;
          const upper = (lx * lx) / 1800 + ((y + 10) * (y + 10)) / 700;
          const lower = (lx * lx) / 1200 + ((y - 16) * (y - 16)) / 420;
          const body = (x * x) / 40 + (y * y) / 900;
          const wing = upper < 1 || lower < 1;
          if (!wing && body > 1) continue;
          const edge = wing ? Math.min(upper, lower) : body;
          const glyph = GLYPHS[Math.min(GLYPHS.length - 1, Math.floor((1 - edge) * GLYPHS.length))];
          context.globalAlpha = wing ? 0.22 + (1 - edge) * 0.35 : 0.45;
          context.fillText(glyph, cx + x, cy + y);
        }
      }
      context.globalAlpha = 1;
      frame += 1;
      if (!reduce) raf = window.requestAnimationFrame(draw);
    };

    resize();
    draw();
    window.addEventListener("resize", resize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="ascii-creature" aria-hidden="true" />;
}
