"use client";

import { formatBytes } from "@/lib/text";

type Preview = { columns: string[]; rows: string[][] };
type FileRow = { name: string; size?: number };

function isImage(value: string): boolean {
  return /^https?:\/\//.test(value) && (value.includes("/assets/") || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(value));
}

function numeric(value: string): number | null {
  if (!value || isImage(value)) return null;
  const n = Number(value.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function columnStats(preview: Preview) {
  return preview.columns.map((name, index) => {
    const values = preview.rows.map((row) => row[index] || "").filter(Boolean);
    const numbers = values.map(numeric).filter((value): value is number => value != null);
    const unique = new Set(values);
    return {
      name,
      index,
      values,
      numbers,
      unique: unique.size,
      numericShare: values.length ? numbers.length / values.length : 0,
    };
  });
}

export function DatasetCharts({ preview, files }: { preview?: Preview; files?: FileRow[] }) {
  const sized = (files || []).filter((file) => (file.size || 0) > 0).sort((a, b) => (b.size || 0) - (a.size || 0)).slice(0, 8);
  const columns = preview ? columnStats(preview) : [];
  const category =
    columns.find((column) => !column.values.some(isImage) && column.unique >= 2 && column.unique <= 12 && column.values.length >= 4 && column.numericShare < 0.5) ||
    columns.find((column) =>
      column.numericShare >= 0.8 &&
      column.unique >= 2 &&
      column.unique <= 10 &&
      column.values.length >= 4 &&
      column.numbers.every((value) => Number.isInteger(value)),
    );
  const numericCols = columns.filter((column) => column.numericShare >= 0.8 && column.numbers.length >= 4 && column.unique > 8 && !/^id$/i.test(column.name));
  const series = numericCols[0];
  const scatterX = numericCols[0];
  const scatterY = numericCols[1];

  const pairs = scatterX && scatterY ? preview?.rows.flatMap(row => {
    const x = numeric(row[scatterX.index]);
    const y = numeric(row[scatterY.index]);
    return x != null && y != null ? [[x,y]] : [];
  }) : [];
  if (!category && !series && sized.length === 0) return null;

  return (
    <section className="mt-12">
      <h2 className="text-[22px] font-medium tracking-[-0.22px]">Data view</h2>
      <p className="mt-2 text-[14px] text-black/40">
        Charts summarize only the sample rows and file sizes shown here.
      </p>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {category && <CountChart title={category.name} values={category.values} />}
        {series && <SeriesChart title={series.name} values={series.numbers} />}
        {scatterX && scatterY && pairs?.length ? <ScatterChart xName={scatterX.name} yName={scatterY.name} xs={pairs.map(p => p[0])} ys={pairs.map(p => p[1])} /> : null}
        {sized.length > 0 && <SizeChart files={sized} />}
      </div>
    </section>
  );
}

function CountChart({ title, values }: { title: string; values: string[] }) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const max = rows[0]?.[1] || 1;
  return (
    <div className="chart-card">
      <h3 className="text-[16px] font-medium tracking-[-0.16px]">{title}</h3>
      <p className="mt-1 text-[13px] text-black/35">Counts in the preview sample</p>
      <div className="mt-4 space-y-2">
        {rows.map(([label, count]) => (
          <div key={label} className="chart-row">
            <span className="chart-label">{label}</span>
            <span className="chart-track"><span className="chart-bar" style={{ width: `${(count / max) * 100}%` }} /></span>
            <span className="chart-value">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SeriesChart({ title, values }: { title: string; values: number[] }) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  return (
    <div className="chart-card">
      <h3 className="text-[16px] font-medium tracking-[-0.16px]">{title}</h3>
      <p className="mt-1 text-[13px] text-black/35">Preview values in row order</p>
      <div className="series-chart mt-5">
        {values.slice(0, 36).map((value, index) => (
          <span
            key={`${value}-${index}`}
            title={String(value)}
            style={{ height: `${Math.max(8, ((value - min) / span) * 100)}%` }}
          />
        ))}
      </div>
    </div>
  );
}

function ScatterChart({ xName, yName, xs, ys }: { xName: string; yName: string; xs: number[]; ys: number[] }) {
  const n = Math.min(xs.length, ys.length, 36);
  const xMin = Math.min(...xs.slice(0, n));
  const xMax = Math.max(...xs.slice(0, n));
  const yMin = Math.min(...ys.slice(0, n));
  const yMax = Math.max(...ys.slice(0, n));
  const xSpan = xMax - xMin || 1;
  const ySpan = yMax - yMin || 1;
  return (
    <div className="chart-card">
      <h3 className="text-[16px] font-medium tracking-[-0.16px]">{xName} and {yName}</h3>
      <p className="mt-1 text-[13px] text-black/35">Each point is one preview row</p>
      <svg className="scatter mt-4" viewBox="0 0 320 220" role="img" aria-label={`${xName} versus ${yName}`}>
        <line x1="28" y1="188" x2="304" y2="188" stroke="rgba(0,0,0,0.12)" />
        <line x1="28" y1="16" x2="28" y2="188" stroke="rgba(0,0,0,0.12)" />
        {Array.from({ length: n }, (_, index) => {
          const cx = 28 + ((xs[index] - xMin) / xSpan) * 268;
          const cy = 188 - ((ys[index] - yMin) / ySpan) * 164;
          return <circle key={index} cx={cx} cy={cy} r="4.5" fill="#111" fillOpacity="0.72" />;
        })}
      </svg>
    </div>
  );
}

function SizeChart({ files }: { files: FileRow[] }) {
  const max = files[0]?.size || 1;
  return (
    <div className="chart-card">
      <h3 className="text-[16px] font-medium tracking-[-0.16px]">File sizes</h3>
      <p className="mt-1 text-[13px] text-black/35">Largest files listed on this record</p>
      <div className="mt-4 space-y-2">
        {files.map((file, index) => (
          <div key={file.name + index} className="chart-row">
            <span className="chart-label">{file.name}</span>
            <span className="chart-track"><span className="chart-bar" style={{ width: `${Math.max(4, ((file.size || 0) / max) * 100)}%` }} /></span>
            <span className="chart-value">{formatBytes(file.size)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
