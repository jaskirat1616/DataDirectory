"use client";

import { useEffect, useState } from "react";
import { DOMAINS } from "@/lib/domains";
import { formatCount } from "@/lib/text";
import type { DatasetHit, SearchResponse } from "@/lib/types";
import { SOURCE_IDS, SOURCE_LABELS } from "@/lib/types";

const SOURCES = ["all", ...SOURCE_IDS] as const;

export function Catalog({
  query,
  onQuery,
}: {
  query: string;
  onQuery: (value: string) => void;
}) {
  const [debounced, setDebounced] = useState(query.trim());
  const [domain, setDomain] = useState("all");
  const [source, setSource] = useState("all");
  const [panel, setPanel] = useState("");
  const [response, setResponse] = useState<{ key: string; data?: SearchResponse }>();
  const key = new URLSearchParams({ q: debounced, domain, source, limit: "36" }).toString();
  const loading = response?.key !== key;
  const error = !loading && !response.data ? "Search could not reach the catalogs. Try again." : "";
  const data = !loading ? response.data : undefined;

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced((query || "").trim()), 280);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/search?${key}`, { signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw new Error("Search failed");
        const data: SearchResponse = await res.json();
        if (!controller.signal.aborted) setResponse({ key, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResponse({ key });
      });
    return () => controller.abort();
  }, [key]);

  const live = data?.sources.filter(s => s.ok).length ?? 0;

  return (
    <section id="browse" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <label className="sr-only" htmlFor="dataset-search">Search datasets</label>
        <input
          id="dataset-search"
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search MNIST, climate, Iris, speech…"
          className="catalog-search glass-pill h-[56px] w-full px-6 text-[17px] tracking-[-0.16px] outline-none placeholder:text-black/35"
          autoComplete="off"
        />
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {["Domain", "Source"].map(type => (
          <button key={type} className="filter-toggle glass-pill" aria-expanded={panel === type}
            onClick={() => setPanel(panel === type ? "" : type)}>
            {type === "Domain" ? DOMAINS.find(item => item.id === domain)?.label || "All domains"
              : SOURCE_LABELS[source as DatasetHit["source"]] || "All sources"}
            <span aria-hidden>⌄</span>
          </button>
        ))}
        {(domain !== "all" || source !== "all") && <button className="chip-button rounded-full px-4 text-sm" onClick={() => {setDomain("all"); setSource("all"); setPanel("");}}>Reset</button>}
      </div>
      {panel && <div key={panel} className="source-filters mt-5">
        {panel === "Domain" ? [{ id: "all", label: "All domains" }, ...DOMAINS].map(item => (
          <FilterChip key={item.id} active={domain === item.id} onClick={() => { setDomain(item.id); setPanel(""); }}>{item.label}</FilterChip>
        )) : SOURCES.map(id => (
          <FilterChip key={id} active={source === id} onClick={() => { setSource(id); setPanel(""); }}>
            {id === "all" ? "All sources" : SOURCE_LABELS[id]}
          </FilterChip>
        ))}
      </div>}

      <p role="status" className="mt-8 text-center text-[14px] text-neutral-600">
        {loading
          ? <><span className="search-dots" aria-hidden><i/><i/><i/></span> Searching live catalogs…</>
          : error
            ? error
            : `Showing ${data?.total ?? 0} datasets · ${live} ${live === 1 ? "source" : "sources"} answered · ${data?.tookMs ?? 0} ms`}
      </p>

      {data?.sources.some((s) => !s.ok) && (
        <p className="mt-2 text-center text-[13px] text-black/35">
          Some catalogs did not answer: {data.sources.filter((s) => !s.ok).map((s) => s.label).join(", ")}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading && !data
          ? Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton-card" />)
          : (data?.results || []).map((hit, index) => (
              <DatasetCard key={`${hit.source}:${hit.id}`} hit={hit} index={index} />
            ))}
      </div>

      {!loading && !error && (data?.results.length ?? 0) === 0 && (
        <p className="py-20 text-center text-[18px] text-black/40">Nothing matched. Try a shorter name or another source.</p>
      )}
    </section>
  );
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={active ? "ink-pill h-9 px-4 text-[13px] font-medium" : "glass-pill h-9 px-4 text-[13px] text-black/55"}
    >
      {children}
    </button>
  );
}

function DatasetCard({ hit, index }: { hit: DatasetHit; index: number }) {
  return (
    <a
      href={hit.detailPath}
      className="skill-card tilt-card"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width;
        const y = (event.clientY - rect.top) / rect.height;
        event.currentTarget.style.setProperty("--mx", `${x * 100}%`);
        event.currentTarget.style.setProperty("--my", `${y * 100}%`);
        event.currentTarget.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 7}deg) rotateY(${(x - 0.5) * 9}deg) translateY(-4px)`;
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.transform = "";
      }}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <h3 className="text-[17px] font-medium leading-snug tracking-[-0.18px]">{hit.title}</h3>
        <span className="shrink-0 rounded-full border border-black/8 bg-white/40 px-2.5 py-1 text-[11px] tracking-[-0.1px] text-black/50">
          {hit.sourceLabel}
        </span>
      </div>
      <p className="line-clamp-3 text-[14px] leading-relaxed text-black/45">{hit.description}</p>
      <div className="mt-5 flex items-end justify-between gap-3">
        <p className="text-[12px] text-black/35">
          {[hit.author, hit.license, hit.downloads != null ? `${formatCount(hit.downloads)} downloads` : null]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <span className="open-record">Open <span aria-hidden>↗</span></span>
      </div>
    </a>
  );
}
