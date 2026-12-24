"use client";

import { formatCount } from "@/lib/text";
import type { CatalogStats } from "@/lib/stats";

const ROWS: { key: keyof CatalogStats; label: string }[] = [
  { key: "datacite", label: "DataCite" },
  { key: "europa", label: "data.europa.eu" },
  { key: "huggingface", label: "Hugging Face" },
  { key: "zenodo", label: "Zenodo" },
  { key: "ncbi", label: "NCBI GEO" },
  { key: "australia", label: "data.gov.au" },
  { key: "gbifDatasets", label: "GBIF datasets" },
  { key: "cern", label: "CERN" },
  { key: "france", label: "data.gouv.fr" },
  { key: "dryad", label: "Dryad" },
  { key: "uk", label: "data.gov.uk" },
  { key: "nasa", label: "NASA" },
  { key: "canada", label: "Open Canada" },
  { key: "hdx", label: "HDX" },
  { key: "ireland", label: "data.gov.ie" },
  { key: "nyc", label: "NYC Open Data" },
  { key: "aws", label: "AWS Open Data" },
  { key: "uci", label: "UCI" },
];

export function CatalogChart({ stats }: { stats: CatalogStats | null }) {
  const rows = ROWS.flatMap((row) => {
    const value = stats?.[row.key];
    return typeof value === "number" && value > 0 ? [{ label: row.label, value }] : [];
  }).sort((a, b) => b.value - a.value);

  if (rows.length === 0) return null;
  const max = Math.log10(rows[0].value + 1);

  return (
    <section className="mx-auto max-w-5xl px-6 py-6 sm:px-8">
      <h2 className="display text-center text-[clamp(32px,4vw,52px)]">Catalog sizes, live.</h2>
      <p className="lede mx-auto mt-3 max-w-xl text-center">
        Dataset counts from each catalog. The bars use a log scale so smaller catalogs stay visible beside DataCite.
      </p>
      <div className="chart-card mt-8">
        {rows.map((row) => (
          <div key={row.label} className="chart-row">
            <span className="chart-label">{row.label}</span>
            <span className="chart-track">
              <span className="chart-bar" style={{ width: `${Math.max(4, (Math.log10(row.value + 1) / max) * 100)}%` }} />
            </span>
            <span className="chart-value">{formatCount(row.value)}</span>
          </div>
        ))}
      </div>
      {stats?.gbifRecords ? (
        <p className="mt-4 text-center text-[14px] text-black/40">
          GBIF also publishes {formatCount(stats.gbifRecords)} occurrence records. Those are observations inside datasets, so they are left off this chart.
        </p>
      ) : null}
    </section>
  );
}
