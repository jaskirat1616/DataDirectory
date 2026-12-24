import { cached, fetchJson } from "./http";
import { clip, detailPath } from "./text";
import { SOURCE_LABELS, type DatasetHit, type DatasetDetail, type SourceId } from "./types";

const portals = {
  nyc: "data.cityofnewyork.us",
  cdc: "data.cdc.gov",
  chicago: "data.cityofchicago.org",
  calgary: "data.calgary.ca",
  edmonton: "data.edmonton.ca",
  losangeles: "data.lacity.org",
  washington: "data.wa.gov",
  nystate: "data.ny.gov",
} as const;

type Portal = keyof typeof portals;

export function isPortal(source: SourceId): source is Portal {
  return Object.hasOwn(portals, source);
}

type Resource = {
  id: string;
  name: string;
  description?: string;
  attribution?: string;
  updatedAt?: string;
  download_count?: number;
};

type Result = {
  resource: Resource;
  link?: string;
  classification?: { domain_category?: string; domain_tags?: string[] };
};

export async function searchPortal(source: Portal, query: string, limit: number): Promise<DatasetHit[]> {
  const params = new URLSearchParams({ domains: portals[source], only: "dataset", limit: String(limit) });
  if (query) params.set("q", query);
  const data = await fetchJson<{ results: Result[] }>(`https://api.us.socrata.com/api/catalog/v1?${params}`);
  return data.results.map(({ resource, classification, link }, i) => ({
    source, id: resource.id, sourceLabel: SOURCE_LABELS[source],
    title: resource.name, description: clip(resource.description || classification?.domain_category || ""),
    url: link || `https://${portals[source]}/d/${resource.id}`,
    detailPath: detailPath(source, resource.id),
    author: resource.attribution, downloads: resource.download_count,
    tags: classification?.domain_tags?.slice(0, 6) || [],
    domain: classification?.domain_category, updated: resource.updatedAt, score: 50 - i,
  }));
}

type View = Resource & {
  rowsUpdatedAt?: number;
  downloadCount?: number;
  columns?: { name: string; fieldName: string }[];
  tags?: string[];
  category?: string;
  license?: { name?: string };
};

export async function getPortal(source: Portal, id: string): Promise<DatasetDetail> {
  if (!/^[a-z0-9]{4}-[a-z0-9]{4}$/i.test(id)) throw new Error("Invalid catalog ID");
  const base = `https://${portals[source]}`;
  const [view, sample] = await Promise.all([
    fetchJson<View>(`${base}/api/views/${id}.json`),
    fetchJson<Record<string, unknown>[]>(`${base}/resource/${id}.json?$limit=24`, { timeoutMs: 5000 }).catch(() => []),
  ]);
  const fields = view.columns?.slice(0, 12) || [];
  return {
    source, id, sourceLabel: SOURCE_LABELS[source], title: view.name,
    description: clip(view.description || view.category || "", 3000),
    url: `${base}/d/${id}`, detailPath: detailPath(source, id),
    author: view.attribution, downloads: view.downloadCount, license: view.license?.name,
    updated: view.rowsUpdatedAt ? new Date(view.rowsUpdatedAt * 1000).toISOString() : undefined,
    tags: view.tags?.slice(0, 8) || [], domain: view.category, score: 100,
    downloadUrl: `${base}/api/views/${id}/rows.csv?accessType=DOWNLOAD`,
    extra: view.columns ? { Columns: String(view.columns.length) } : undefined,
    preview: fields.length && sample.length ? {
      columns: fields.map(field => field.name),
      rows: sample.map(row => fields.map(({ fieldName }) => {
        const value = row[fieldName];
        return clip(typeof value === "object" && value ? JSON.stringify(value) : String(value ?? ""), 240);
      })),
    } : undefined,
  };
}

type BankSource = {
  id: string; name: string; code: string; description: string; lastupdated: string; dataavailability: string;
};

async function bankIndex() {
  return cached("worldbank-sources", 3600_000, async () => {
    const [, rows] = await fetchJson<[unknown, BankSource[]]>("https://api.worldbank.org/v2/sources?format=json&per_page=500");
    return rows.filter(row => row.dataavailability === "Y");
  });
}

function bankHit(row: BankSource): DatasetHit {
  return {
    source: "worldbank", sourceLabel: SOURCE_LABELS.worldbank, id: row.id,
    title: row.name, description: clip(row.description || `World Bank DataBank collection · ${row.code}`),
    author: "World Bank", tags: [row.code], updated: row.lastupdated, score: 55,
    detailPath: detailPath("worldbank", row.id), url: `https://databank.worldbank.org/source/${row.id}`,
  };
}

export async function searchBank(query: string, limit: number) {
  const tokens = query.toLowerCase().split(/\s+/);
  return (await bankIndex()).filter(row => {
    const text = `${row.name} ${row.description} ${row.code}`.toLowerCase();
    return tokens.every(token => text.includes(token));
  }).slice(0, limit).map(bankHit);
}

export async function getBank(id: string): Promise<DatasetDetail> {
  const row = (await bankIndex()).find(item => item.id === id);
  if (!row) throw new Error("World Bank collection not found");
  const url = `https://api.worldbank.org/v2/sources/${id}/indicator?format=json&per_page=24`;
  const data = await fetchJson<[{ total: number }, { id: string; name: string; sourceNote: string }[]]>(url).catch(() => null);
  return {
    ...bankHit(row),
    extra: { Code: row.code, ...(data?.[0]?.total ? { Indicators: String(data[0].total) } : {}) },
    preview: data?.[1]?.length ? {
      columns: ["Indicator", "Code", "Definition"],
      rows: data[1].map(item => [item.name, item.id, clip(item.sourceNote, 360)]),
    } : undefined,
  };
}
