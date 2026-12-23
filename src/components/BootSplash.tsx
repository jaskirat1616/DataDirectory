"use client";

import { useEffect, useState } from "react";
import { Mark } from "./Mark";

export function BootSplash() {
  const [done, setDone] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDone(true), 720);
    const hide = window.setTimeout(() => setHidden(true), 980);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(hide);
    };
  }, []);

  if (hidden) return null;

  return (
    <div className="boot-splash" data-done={done ? "true" : undefined} aria-hidden="true">
      <Mark className="boot-splash-mark" />
    </div>
  );
}
