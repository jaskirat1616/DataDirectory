"use client";

import { useEffect, useMemo, useState } from "react";
import { DOMAINS } from "@/lib/domains";
import { formatCount } from "@/lib/text";
import type { DatasetHit, SearchResponse } from "@/lib/types";
import { SOURCE_IDS, SOURCE_LABELS } from "@/lib/types";

const SOURCES = ["all", ...SOURCE_IDS] as const;

export function Catalog() {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [domain, setDomain] = useState("all");
  const [source, setSource] = useState("all");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 280);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setData(null);
    const params = new URLSearchParams({
      q: debounced,
      domain,
      source,
      limit: "36",
    });
    fetch(`/api/search?${params}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("Search failed");
        return res.json() as Promise<SearchResponse>;
      })
      .then((json) => setData(json))
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("Search could not reach the catalogs. Try again.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [debounced, domain, source]);

  const live = useMemo(() => data?.sources.filter((s) => s.ok).length ?? 0, [data]);

  return (
    <section id="browse" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-2xl">
        <label className="sr-only" htmlFor="dataset-search">Search datasets</label>
        <input
          id="dataset-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search MNIST, climate, Iris, speech…"
          className="glass-pill h-[56px] w-full px-6 text-[17px] tracking-[-0.16px] outline-none placeholder:text-black/35"
          autoComplete="off"
        />
      </div>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <FilterChip active={domain === "all"} onClick={() => setDomain("all")}>All domains</FilterChip>
        {DOMAINS.map((item) => (
          <FilterChip key={item.id} active={domain === item.id} onClick={() => setDomain(item.id)}>
            {item.label}
          </FilterChip>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {SOURCES.map((id) => (
          <FilterChip key={id} active={source === id} onClick={() => setSource(id)}>
            {id === "all" ? "All sources" : SOURCE_LABELS[id]}
          </FilterChip>
        ))}
      </div>

      <p className="mt-8 text-center text-[14px] text-black/40">
        {loading
          ? "Searching live catalogs…"
          : error
            ? error
            : `Showing ${data?.total ?? 0} datasets · ${live} sources answered · ${data?.tookMs ?? 0} ms`}
      </p>

      {data?.sources.some((s) => !s.ok) && (
        <p className="mt-2 text-center text-[13px] text-black/35">
          Some catalogs did not answer: {data.sources.filter((s) => !s.ok).map((s) => s.label).join(", ")}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data?.results || []).map((hit) => (
          <DatasetCard key={`${hit.source}:${hit.id}`} hit={hit} />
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
      onClick={onClick}
      className={active ? "ink-pill h-9 px-4 text-[13px] font-medium" : "glass-pill h-9 px-4 text-[13px] text-black/55"}
    >
      {children}
    </button>
  );
}

function DatasetCard({ hit }: { hit: DatasetHit }) {
  return (
    <a href={hit.detailPath} className="skill-card">
      <div className="mb-4 flex items-start justify-between gap-3">
        <h3 className="text-[17px] font-medium leading-snug tracking-[-0.18px]">{hit.title}</h3>
        <span className="shrink-0 rounded-full border border-black/8 bg-white/40 px-2.5 py-1 text-[11px] tracking-[-0.1px] text-black/50">
          {hit.sourceLabel}
        </span>
      </div>
      <p className="line-clamp-3 text-[14px] leading-relaxed text-black/45">{hit.description}</p>
      <p className="mt-4 text-[12px] text-black/35">
        {[hit.author, hit.license, hit.downloads != null ? `${formatCount(hit.downloads)} downloads` : null]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </a>
  );
}
