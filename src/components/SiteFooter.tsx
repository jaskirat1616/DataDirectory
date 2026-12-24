import Link from "next/link";
import { Mark } from "./Mark";
import { GlassPill, InkPill } from "./Pills";
import { GITHUB } from "./Topbar";

export function SiteFooter() {
  return (
    <footer className="site-footer px-8 pb-14 pt-24 sm:px-12 lg:px-16">
      <div className="mx-auto max-w-6xl">
        <p className="display text-[clamp(42px,8vw,96px)] text-black/15">DataDirectory</p>
        <p className="mt-3 max-w-md text-[18px] leading-[1.45] tracking-[-0.16px] text-black/45">
          A live index of open datasets. DataCite holds the largest set of dataset DOIs. Hugging Face, GBIF, and the other catalogs are searched beside it.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <InkPill href="/#browse" className="h-[52px] px-7 text-[17px] font-medium tracking-[-0.16px]">
            Search datasets
          </InkPill>
          <GlassPill href={GITHUB} target="_blank" rel="noopener noreferrer" className="h-[52px] px-7 text-[17px] font-medium tracking-[-0.16px]">
            GitHub
          </GlassPill>
        </div>

        <div className="mt-24 flex flex-col gap-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Mark className="h-10 w-10 text-black/40" />
            <p className="mt-3 text-[15px] font-medium tracking-[-0.16px] text-black/35">DataDirectory</p>
            <p className="mt-1 text-[14px] leading-[1.5] text-black/30">
              Metadata stays with the source catalog. Files are not rehosted here.
              <br />© {new Date().getFullYear()}
            </p>
          </div>
          <nav className="flex flex-col gap-2 text-[15px] text-black/35">
            <Link href="/#browse" className="transition-colors hover:text-black/70">Catalog</Link>
            <a href="/mcp" className="transition-colors hover:text-black/70">MCP</a>
            <a href={GITHUB} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-black/70">GitHub</a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
