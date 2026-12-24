"use client";

import { Mark } from "./Mark";

// Each catalog ID gives the contour lines a distinct phase and curvature.
export function RecordCard({ source, id }: { source: string; id: string }) {
  const seed = Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return (
    <div className="record-card" aria-hidden="true"
      onPointerMove={event => {
        if (event.pointerType !== "mouse") return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        const style = event.currentTarget.style;
        style.setProperty("--rx", (0.5 - y) * 16 + "deg");
        style.setProperty("--ry", (x - 0.5) * 20 + "deg");
        style.setProperty("--shine", x * 100 + "%");
      }}
      onPointerLeave={event => {
        for (const key of ["--rx", "--ry", "--shine"]) event.currentTarget.style.removeProperty(key);
      }}>
      <div className="flex items-center justify-between"><Mark className="size-8"/><span>{source}</span></div>
      <svg className="contours" viewBox="0 0 360 140" fill="none" stroke="currentColor" strokeWidth=".85">
        {Array.from({ length: 42 }, (_, i) => {
          const y = i * 1.7;
          const offset = Math.sin((i + seed) / 14) * 38;
          return <path key={i} pathLength="1" opacity={0.45 + i / 80}
            d={`M-10 ${45 + y} C ${70 + offset} ${140 - y} ${130 - offset} ${-105 + y * 2.8} 197 ${57 + y / 2} S 310 ${125 - y * 2.2} 370 ${22 + y}`}/>;
        })}
      </svg>
      <div className="flex items-center justify-between gap-4 font-mono text-xs">
        <span className="truncate">{id}</span><i />
      </div>
    </div>
  );
}
