"use client";

import { useEffect, useState } from "react";
import { AsciiField } from "@/components/AsciiField";
import { BootSplash } from "@/components/BootSplash";
import { Catalog } from "@/components/Catalog";
import { CatalogChart } from "@/components/CatalogChart";
import { CountUp } from "@/components/CountUp";
import { Reveal } from "@/components/Reveal";
import { SiteFooter } from "@/components/SiteFooter";
import { SourceMarquee } from "@/components/SourceMarquee";
import { Topbar, GITHUB } from "@/components/Topbar";
import { GlassPill, InkPill } from "@/components/Pills";
import { formatCount } from "@/lib/text";
import { SOURCE_IDS } from "@/lib/types";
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

const SUGGESTIONS = ["MNIST", "climate", "Iris", "speech", "taxi trips", "genome"];

export function Home({ initial }: { initial: string }) {
  const [stats, setStats] = useState<CatalogStats | null>(null);
  const [query, setQuery] = useState(initial);

  useEffect(() => {
    fetch("/api/stats")
      .then((res) => res.json())
      .then((json: CatalogStats) => setStats(json))
      .catch(() => setStats(null));
  }, []);

  function searchFor(value: string) {
    setQuery(value);
    document.getElementById("browse")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  }

  return (
    <div className="stage">
      <BootSplash />
      <Topbar />

      <main className="white-sheet">
        <section className="hero px-6 pb-8 pt-[calc(var(--topbar)+env(safe-area-inset-top,0px)+64px)] text-center sm:px-10">
          <AsciiField />
          <div className="hero-search mx-auto max-w-3xl">
            <p className="rise text-[13px] font-medium uppercase tracking-[0.18em] text-black/35" style={{ animationDelay: "40ms" }}>
              <span className="live-light" />Live open catalogs
            </p>
            <h1 className="display rise mx-auto mt-4 max-w-[13ch] text-[clamp(42px,7.4vw,92px)]" style={{ animationDelay: "80ms" }}>
              Every open dataset, one search.
            </h1>
            <p className="lede rise mx-auto mt-6 max-w-xl" style={{ animationDelay: "150ms" }}>
              Find open data across {SOURCE_IDS.length} catalogs. Preview the rows, grab the files, or send a dataset to your AI agent.
            </p>
            <form
              className="rise mx-auto mt-8 max-w-2xl"
              style={{ animationDelay: "210ms" }}
              onSubmit={(event) => {
                event.preventDefault();
                searchFor(query);
              }}
            >
              <label className="sr-only" htmlFor="hero-search">Search datasets</label>
              <div className="hero-search-bar glass-pill">
                <svg aria-hidden="true" className="search-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
                <input
                  id="hero-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search MNIST, climate, Iris, speech…"
                  autoComplete="off"
                />
                <button type="submit" className="ink-pill h-11 px-5 text-[15px] font-medium">
                  Search <span aria-hidden>→</span>
                </button>
              </div>
            </form>
            <div className="rise mt-4 flex flex-wrap justify-center gap-2" style={{ animationDelay: "260ms" }}>
              {SUGGESTIONS.map((item) => (
                <button key={item} type="button" className="chip chip-button" onClick={() => searchFor(item)}>
                  {item}
                </button>
              ))}
            </div>
            <div className="rise mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: "300ms" }}>
              <InkPill href="#browse" className="h-[54px] px-8 text-[18px] font-medium tracking-[-0.16px]">
                Browse catalogs
              </InkPill>
              <GlassPill href={GITHUB} target="_blank" rel="noopener noreferrer" className="h-[54px] px-8 text-[18px] font-medium tracking-[-0.16px]">
                GitHub
              </GlassPill>
            </div>
          </div>
        </section>

        <Reveal>
        <section className="px-6 py-14 text-center sm:px-10">
          <div className="mx-auto flex max-w-5xl flex-wrap items-start justify-center gap-x-12 gap-y-8 text-left">
            <Stat value={<CountUp value={stats?.datacite} fallback="80M" format={formatCount} />} label="DataCite datasets" />
            <Stat value={<CountUp value={stats?.gbifRecords} fallback="3.9B" format={formatCount} />} label="GBIF occurrence records" />
            <Stat value={<CountUp value={stats?.huggingface} fallback="1M+" format={formatCount} />} label="Hugging Face datasets" />
            <Stat value={<CountUp value={stats?.sources ?? SOURCE_IDS.length} fallback={String(SOURCE_IDS.length)} format={String} />} label="Catalogs" />
          </div>
          <p className="mx-auto mt-8 max-w-2xl text-[14px] leading-relaxed text-black/40">
            Counts are live catalog totals. GBIF occurrence records are observations inside datasets, not separate datasets.
            No public index holds every dataset on Earth. DataDirectory searches the catalogs that publish one.
          </p>
        </section>
        </Reveal>



        <Reveal>
        <section className="px-6 pb-6 text-center sm:px-10">
          <h2 className="display mx-auto max-w-[16ch] text-[clamp(34px,4.8vw,64px)]">
            Explore the catalogs.
          </h2>
          <p className="lede mx-auto mt-5 max-w-xl">
            Language, vision, climate, medicine, government, code. Pick a domain, or type the name you already know.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5">
            {DOMAINS.map((label) => (
              <button key={label} type="button" className="chip chip-button" onClick={() => searchFor(label.toLowerCase())}>
                {label}
              </button>
            ))}
          </div>
          <div className="mt-10">
            <SourceMarquee />
          </div>
        </section>
        </Reveal>

        <Catalog query={query} onQuery={setQuery} />
        <Reveal><CatalogChart stats={stats} /></Reveal>

        <Reveal>
        <section id="mcp" className="mx-auto max-w-5xl scroll-mt-24 px-6 py-16 sm:px-10">
          <h2 className="display text-center text-[clamp(32px,4vw,52px)]">Ask from an agent.</h2>
          <p className="lede mx-auto mt-4 max-w-lg text-center">
            The MCP server searches the same catalogs and returns the source link for each hit.
          </p>
          <div className="mt-12 grid gap-3 md:grid-cols-3">
            <InfoCard title="Search" body="Use search_datasets to find ranked results by name, domain, or source." />
            <InfoCard title="Open a record" body="get_dataset loads the catalog page, license, files, visuals, and a short preview when the source has one." />
            <InfoCard title="Stay accurate" body="Results come from the source APIs at request time. DataDirectory does not invent rows." />
          </div>
          <div className="mt-12 flex flex-wrap justify-center gap-3">
            <InkPill href="/mcp" className="h-[52px] px-8 text-[17px] font-medium">MCP setup</InkPill>
            <GlassPill href={GITHUB} target="_blank" rel="noopener noreferrer" className="h-[52px] px-8 text-[17px] font-medium">
              GitHub
            </GlassPill>
          </div>
        </section>
        </Reveal>
      </main>

      <SiteFooter />
    </div>
  );
}

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="min-w-[140px]">
      <div className="display text-[40px] tracking-[-0.04em]">{value}</div>
      <div className="mt-1 text-[15px] text-black/40">{label}</div>
    </div>
  );
}

function InfoCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="info-card tilt-card text-left">
      <h3 className="text-[22px] font-medium tracking-[-0.22px]">{title}</h3>
      <p className="mt-3 text-[15px] leading-relaxed text-black/50">{body}</p>
    </div>
  );
}
