"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const GLYPHS = ".:-=+*#%@";

export function AsciiTransition() {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const busy = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * ratio);
      canvas.height = Math.floor(window.innerHeight * ratio);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const play = (href: string) => {
      if (busy.current) return;
      busy.current = true;
      resize();
      canvas.dataset.active = "true";
      const started = performance.now();
      const duration = 520;
      let pushed = false;

      const frame = (now: number) => {
        const t = Math.min(1, (now - started) / duration);
        const width = window.innerWidth;
        const height = window.innerHeight;
        context.clearRect(0, 0, width, height);
        const cols = Math.ceil(width / 14);
        const rows = Math.ceil(height / 16);
        const sweep = t < 0.5 ? t * 2 : (1 - t) * 2;
        context.font = "12px ui-monospace, SFMono-Regular, Menlo, monospace";
        context.textAlign = "center";
        context.fillStyle = "#5361d8";
        for (let y = 0; y < rows; y += 1) {
          context.fillStyle = `hsl(${182 + y / rows * 134} 86% 55%)`;
          for (let x = 0; x < cols; x += 1) {
            const wave = (x / cols + y / rows) / 2;
            if (wave > sweep + 0.08) continue;
            const alpha = Math.max(0, 1 - Math.abs(wave - sweep) * 3) * (0.35 + sweep * 0.65);
            context.globalAlpha = alpha;
            context.fillText(GLYPHS[(x * 3 + y * 5) % GLYPHS.length], x * 14 + 7, y * 16 + 10);
          }
        }
        context.globalAlpha = 1;
        if (!pushed && t >= 0.42) {
          pushed = true;
          router.push(href);
        }
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          canvas.dataset.active = "false";
          busy.current = false;
        }
      };
      requestAnimationFrame(frame);
    };

    const onClick = (event: MouseEvent) => {
      if (reduce || event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest("a");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      play(`${url.pathname}${url.search}${url.hash}`);
    };

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("resize", resize);
      document.removeEventListener("click", onClick, true);
    };
  }, [router]);

  return <canvas ref={canvasRef} className="ascii-transition" aria-hidden="true" />;
}
