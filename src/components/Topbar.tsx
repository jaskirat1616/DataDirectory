import Link from "next/link";
import { Mark } from "./Mark";
import { GlassPill, InkPill } from "./Pills";

export const GITHUB = "https://github.com/jaskirat1616/DataDirectory";

export function Topbar({
  ctaHref = "/#browse",
  ctaLabel = "Search datasets",
}: {
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <header className="topbar enter">
      <Link href="/" className="topbar-logo" aria-label="DataDirectory home">
        <Mark className="h-10 w-10" />
      </Link>
      <div className="topbar-actions">
        <GlassPill href={GITHUB} target="_blank" rel="noopener noreferrer" className="topbar-github">
          GitHub
        </GlassPill>
        <InkPill href={ctaHref} className="topbar-cta">
          {ctaLabel}
        </InkPill>
      </div>
    </header>
  );
}
