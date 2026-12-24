"use client";

import { useEffect, useState } from "react";

export function CountUp({
  value,
  fallback,
  format,
}: {
  value: number | null | undefined;
  fallback: string;
  format: (value: number) => string;
}) {
  const [shown, setShown] = useState(fallback);

  useEffect(() => {
    if (value == null) {
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => setShown(format(value)));
      return () => cancelAnimationFrame(frame);
    }
    const started = performance.now();
    const duration = 900;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - t) ** 3;
      setShown(format(Math.round(value * eased)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, fallback, format]);

  return <>{value == null ? fallback : shown}</>;
}
