"use client";

import { useEffect, useState } from "react";
import { BootSplash } from "@/components/BootSplash";
import { Catalog } from "@/components/Catalog";
import { SiteFooter } from "@/components/SiteFooter";
import { Topbar, GITHUB } from "@/components/Topbar";
import { GlassPill, InkPill } from "@/components/Pills";
import { formatCount } from "@/lib/text";
import type { CatalogStats } from "@/lib/stats";

const DOMAINS = [
  "Language",
  "Vision",
  "Audio",
  "Medicine",
  "Climate",
  "Government",
  "Biology",
  "Robotics",
  "Finance",
  "Code",
];

export default function Home() {
  const [stats, setStats] = useState<CatalogStats | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((res) => res.json())
      .then((json: CatalogStats) => setStats(json))
      .catch(() => setStats(null));
  }, []);

  return (
    <div className="stage">
      <BootSplash />
      <Topbar />

      <main className="white-sheet">
        <section className="relative px-6 pb-4 pt-[calc(var(--topbar)+env(safe-area-inset-top,0px)+72px)] text-center sm:px-10">
          <h1 className="display rise mx-auto max-w-[12ch] text-[clamp(40px,7.2vw,88px)]" style={{ animationDelay: "80ms" }}>
            Every open dataset, one search.
          </h1>
          <p className="lede rise mx-auto mt-6 max-w-xl" style={{ animationDelay: "160ms" }}>
            DataDirectory searches Hugging Face, the largest open dataset hub, and the other public catalogs beside it.
          </p>
          <div className="rise mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: "220ms" }}>
            <InkPill href="#browse" className="h-[54px] px-8 text-[18px] font-medium tracking-[-0.16px]">
              Search datasets
            </InkPill>
            <GlassPill href={GITHUB} target="_blank" rel="noopener noreferrer" className="h-[54px] px-8 text-[18px] font-medium tracking-[-0.16px]">
              GitHub
            </GlassPill>
          </div>
        </section>

        <section className="px-6 py-16 text-center sm:px-10">
          <div className="mt-2 flex flex-wrap items-center justify-center gap-12 text-left">
            <Stat value={stats?.huggingface ? `${formatCount(stats.huggingface)}` : "1M+"} label="Hugging Face datasets" />
            <Stat value={stats?.zenodo ? formatCount(stats.zenodo) : "—"} label="Zenodo datasets" />
            <Stat value={stats ? String(stats.sources) : "11"} label="Live sources" />
            <Stat value={stats ? String(stats.landmarks) : "—"} label="Landmark records" />
          </div>
        </section>

        <section className="px-6 py-8 text-center sm:px-10">
          <h2 className="display mx-auto max-w-[16ch] text-[clamp(34px,4.8vw,64px)]">
            Search the catalogs that already exist.
          </h2>
          <p className="lede mx-auto mt-5 max-w-xl">
            Language, vision, climate, medicine, government, code. Pick a domain, or type the name you already know.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5">
            {DOMAINS.map((label) => (
              <span key={label} className="chip">{label}</span>
            ))}
          </div>
        </section>

        <Catalog />

        <section id="mcp" className="mx-auto max-w-5xl scroll-mt-24 px-6 py-16 sm:px-10">
          <h2 className="display text-center text-[clamp(32px,4vw,52px)]">Ask from an agent.</h2>
          <p className="lede mx-auto mt-4 max-w-lg text-center">
            The MCP server searches the same catalogs and returns the source link for each hit.
          </p>
          <div className="mt-12 grid gap-3 md:grid-cols-3">
            <InfoCard title="Search" body="search_datasets takes a query, domain, and source, then returns ranked live records." />
            <InfoCard title="Open a record" body="get_dataset loads the catalog page, license, files, and a short preview when the source has one." />
            <InfoCard title="Stay accurate" body="Results come from the source APIs at request time. DataDirectory does not invent rows." />
          </div>
          <div className="mt-12 flex flex-wrap justify-center gap-3">
            <InkPill href="/mcp" className="h-[52px] px-8 text-[17px] font-medium">MCP setup</InkPill>
            <GlassPill href={GITHUB} target="_blank" rel="noopener noreferrer" className="h-[52px] px-8 text-[17px] font-medium">
              GitHub
            </GlassPill>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="display text-[40px] tracking-[-0.04em]">{value}</div>
      <div className="mt-1 text-[15px] text-black/40">{label}</div>
    </div>
  );
}

function InfoCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[32px] bg-[#f2f2f2] p-7 text-left">
      <h3 className="text-[22px] font-medium tracking-[-0.22px]">{title}</h3>
      <p className="mt-3 text-[15px] leading-relaxed text-black/50">{body}</p>
    </div>
  );
}
