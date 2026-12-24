"use client";

import { useEffect, useRef, useState } from "react";
import type { DatasetDetail } from "@/lib/types";
import { formatBytes } from "@/lib/text";
import { DatasetCharts } from "./DatasetCharts";

export function CopyButton({ label, text }: { label: string; text?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 1800);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <button className="glass-pill copy-action" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text ?? window.location.href);
        setState("done");
      } catch { setState("failed"); }
    }}>
      <span key={state} aria-live="polite">
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          {state === "done" ? <path d="M3 10l5 5 9-10" /> : <><rect x="7" y="7" width="10" height="10" rx="3"/><path d="M4 13Q2 13 2 10V5Q2 2 5 2H10Q13 2 13 4"/></>}
        </svg>
        {state === "done" ? "Copied" : state === "failed" ? "Copy failed" : label}
      </span>
    </button>
  );
}

export function Summary({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  return <p className="record-intro">{!expanded && text.length > 310 ? text.slice(0, 310).replace(/\s+\S*$/, "") + "…" : text}
    {text.length > 310 && <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "Show less" : "Read more"}</button>}
  </p>;
}

function Preview({ columns, rows }: NonNullable<DatasetDetail["preview"]>) {
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState({ index: -1, direction: 1 });
  const start = page * 8;
  const visible = sort.index < 0 ? rows : [...rows].sort((a,b) =>
    (a[sort.index] || "").localeCompare(b[sort.index] || "", "en", { numeric: true }) * sort.direction);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Data preview</h2>
        <span className="text-sm text-neutral-600">{rows.length} sample rows · {columns.length} columns shown</span>
      </div>
      <div className="table-wrap mt-5" tabIndex={0}>
        <table>
          <thead><tr>{columns.map((col,i) =>
            <th key={i} aria-sort={sort.index !== i ? "none" : sort.direction === 1 ? "ascending" : "descending"}>
              <button onClick={() => { setSort({index:i, direction: sort.index === i ? -sort.direction : 1}); setPage(0); }}>
                {col} <span aria-hidden>{sort.index !== i ? "↕" : sort.direction === 1 ? "↑" : "↓"}</span>
              </button>
            </th>)}</tr></thead>
          <tbody key={start + ":" + sort.index + ":" + sort.direction}>
            {visible.slice(start, start + 8).map((row, i) => <tr key={i}>{row.map((cell,j) =>
              <td key={j}>{/^https?:\/\//.test(cell) && (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(cell) || cell.includes("/assets/"))
                // eslint-disable-next-line @next/next/no-img-element
                ? <img loading="lazy" alt={columns[j]} src={cell} className="size-14 rounded-lg object-cover" />
                : cell || "—"}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      {rows.length > 8 && <div className="mt-4 flex items-center justify-end gap-4 text-sm">
        <span aria-live="polite">{start+1}–{Math.min(start+8, rows.length)} of {rows.length}</span>
        <button className="glass-pill size-10" aria-label="Previous rows" disabled={!page} onClick={() => setPage(page-1)}>←</button>
        <button className="glass-pill size-10" aria-label="Next rows" disabled={start+8>=rows.length} onClick={() => setPage(page+1)}>→</button>
      </div>}
    </>
  );
}

function Files({ files }: { files: NonNullable<DatasetDetail["files"]> }) {
  const [filter, setFilter] = useState("");
  const matches = files.filter(file => file.name.toLowerCase().includes(filter.toLowerCase()));
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2>Files and resources</h2>
      {files.length > 6 && <input type="search" className="glass-pill h-10 px-4" placeholder="Filter files" aria-label="Filter files" value={filter} onChange={e => setFilter(e.target.value)}/>}
    </div>
    <ul className="mt-5 divide-y divide-black/10">
      {matches.map((file,i) => <li className="flex items-center justify-between gap-4 py-4" key={i}>
        {file.url && /^https?:\/\//i.test(file.url) ? <a className="underlink" href={file.url} target="_blank" rel="noreferrer">{file.name} ↗</a> : file.name}
        <span className="shrink-0 text-sm text-neutral-500">{formatBytes(file.size)}</span>
      </li>)}
    </ul>
    {!matches.length && <p>No matching files.</p>}
  </>;
}

export function RecordTools({ dataset }: { dataset: DatasetDetail }) {
  const { preview, files, extra, id, source, license, author, updated, url, tags, homepage } = dataset;
  const hasRows = !!preview?.columns.length && !!preview.rows.length;
  const tabs = [...(hasRows ? ["Preview"] : []), ...(files?.length ? ["Files"] : []), "Details", "MCP"];
  const [active, setActive] = useState(tabs[0]);
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = track.current!;
    const selected = node.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    function position() {
      node.style.setProperty("--left", selected.offsetLeft + "px");
      node.style.setProperty("--width", selected.offsetWidth + "px");
    }
    const observer = new ResizeObserver(position);
    observer.observe(node);
    position();
    return () => observer.disconnect();
  }, [active]);
  const request = JSON.stringify({ name: "get_dataset", arguments: { source, id } }, null, 2);
  const fields = { Catalog: dataset.sourceLabel, "Dataset ID": id, Publisher: author, License: license,
    Updated: updated, ...extra, ...(homepage && homepage !== url ? { Homepage: homepage } : {}), "Source page": url };
  return (
    <section className="record-tools">
      <div className="overflow-x-auto">
        <div className="record-tabs" ref={track} role="group" aria-label="Dataset sections">
          {tabs.map(label => <button key={label} aria-pressed={active === label} onClick={() => setActive(label)}>{label}</button>)}
        </div>
      </div>
      <div className="record-panel" key={active}>
        {active === "Preview" && hasRows && <Preview {...preview} />}
        {active === "Files" && files && <Files files={files} />}
        {active === "Details" && <>
          <h2>Dataset details</h2>
          <dl className="mt-4 divide-y divide-black/10">
            {Object.entries(fields).map(([key,value]) => value && value !== "—" && <div key={key} className="grid gap-1 py-3 sm:grid-cols-[160px_1fr]">
              <dt className="text-neutral-500">{key}</dt>
              <dd>{/^https?:\/\//i.test(value) ? <a className="underlink" href={value} target="_blank" rel="noreferrer">{value} ↗</a> : value}</dd>
            </div>)}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">{[...new Set(tags)].map(tag =>
            <a className="chip chip-button" key={tag} href={`/?q=${encodeURIComponent(tag)}#browse`}>{tag}</a>)}</div>
        </>}
        {active === "MCP" && <>
          <h2>Use with an AI agent</h2>
          <p className="mt-2 text-neutral-600">Connect the <a className="underlink" href="/mcp">DataDirectory MCP server</a> and call this tool to retrieve the record.</p>
          <pre className="my-5 overflow-auto rounded-3xl bg-neutral-950 p-6 text-sm text-white">{request}</pre>
          <CopyButton text={request} label="Copy request" />
        </>}
        {(active === "Preview" || active === "Files") && <DatasetCharts preview={active === "Preview" ? preview : undefined} files={active === "Files" ? files : undefined} />}
      </div>
    </section>
  );
}
