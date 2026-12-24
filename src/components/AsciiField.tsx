"use client";

import { useEffect, useRef } from "react";

const glyphs = "·:~/+x01#%◆";
const hues = ["#ff635a", "#fc8d27", "#c94bef", "#7245ff", "#1c6efa", "#00a1c3", "#00b695"];

export function AsciiField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const hero = canvas.parentElement!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0, height = 0, raf = 0, last = 0, time = 0;
    let visible = true;
    let x = -500, y = -500;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const step = width < 700 ? 9 : 12;
      ctx.font = `${step}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = "center";
      // Project two twisting ribbons onto a fixed character grid.
      for (let col = 0; col * step < width; col++) {
        const px = col * step;
        const u = px / width;
        const edge = Math.abs(2*u - 1);
        const phase = 8*u + time;
        const center = height * (.48 + .19*Math.sin(phase) + .08*Math.cos(phase*2.3 - time));
        const radius = height * (.16 + .05*Math.sin(phase*2 - time));
        for (let py = 0; py < height; py += step) {
          const dist = Math.hypot(px-x,py-y);
          const ripple = Math.max(0, 1 - dist/180);
          const v = (py-center + ripple*32*Math.sin(dist*.052-time*6))/radius;
          if (Math.abs(v) > 1.3) continue;
          const wave = Math.sin(phase*1.7-time*.65);
          const band = Math.min(Math.abs(v-wave*.68), Math.abs(v+wave*.68));
          const ink = Math.max(0,1-band*1.65) * (.76+.24*Math.cos(v*24+phase));
          if (ink < .04) continue;
          const tint = Math.sin(phase*.78+v*.9-time*.42);
          ctx.fillStyle = hues[Math.round((1+tint)*3)];
          ctx.globalAlpha = Math.min(.93, ink*(.045 + 1.18*edge**2.6 + .35*ripple));
          ctx.fillText(glyphs[Math.floor(ink*(glyphs.length-1))],px,py);
        }
      }
    };
    function tick(now: number) {
      if (now - last > 32) {
        time += Math.min(now-last, 64) * .00055;
        last = now;
        draw();
      }
      raf = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(raf);
      draw();
      if (visible && !motion.matches) raf = requestAnimationFrame(tick);
    }
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(devicePixelRatio,2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width*ratio;
      canvas.height = height*ratio;
      ctx.setTransform(ratio,0,0,ratio,0,0);
      draw();
    });
    const observer = new IntersectionObserver(([entry]) => {visible = entry.isIntersecting; sync();});
    function move(event: PointerEvent) {
      const rect = hero.getBoundingClientRect();
      x = event.clientX-rect.left;
      y = event.clientY-rect.top;
    }
    function leave() { x = y = -500; }
    resize.observe(canvas);
    observer.observe(canvas);
    hero.addEventListener("pointermove",move);
    hero.addEventListener("pointerleave",leave);
    motion.addEventListener("change",sync);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      observer.disconnect();
      motion.removeEventListener("change",sync);
      hero.removeEventListener("pointermove",move);
      hero.removeEventListener("pointerleave",leave);
    };
  }, []);
  return <canvas ref={ref} className="ascii-field" aria-hidden="true" />;
}
