import { uciPreview } from "./csv-preview";
import { isPortal, getPortal, searchPortal, searchBank, getBank } from "./catalogs";
import { cached, fetchJson, fetchText } from "./http";
import { clip, detailPath, pickLang, stripHtml } from "./text";
import type { DatasetDetail, DatasetHit, SourceId } from "./types";
import { SOURCE_LABELS } from "./types";
import { getDomain } from "./domains";
import {
  gbifVisuals,
  getAustralia,
  getCanada,
  getCern,
  getDryad,
  getFrance,
  getHdx,
  getIreland,
  getNcbi,
  getOpenNeuro,
  getPangaea,
  searchAustralia,
  searchCanada,
  searchCern,
  searchDryad,
  searchFrance,
  searchHdx,
  searchIreland,
  searchNcbi,
  searchOpenNeuro,
  searchPangaea,
} from "./more-sources";

type HfDataset = {
  id: string;
  author?: string;
  description?: string;
  downloads?: number;
  likes?: number;
  tags?: string[];
  lastModified?: string;
  cardData?: { license?: string | string[]; pretty_name?: string };
  gated?: boolean | string;
  private?: boolean;
};

function tagValue(tags: string[] | undefined, prefix: string): string | undefined {
  const hit = tags?.find((t) => t.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

function hfHit(row: HfDataset, score: number): DatasetHit {
  const license =
    (typeof row.cardData?.license === "string" && row.cardData.license) ||
    tagValue(row.tags, "license:");
  return {
    id: row.id,
    source: "huggingface",
    sourceLabel: SOURCE_LABELS.huggingface,
    title: row.cardData?.pretty_name || row.id,
    description: clip(cleanHfDescription(row.description) || row.tags?.slice(0, 8).join(", ") || "Hugging Face dataset"),
    url: `https://huggingface.co/datasets/${row.id}`,
    detailPath: detailPath("huggingface", row.id),
    author: row.author || row.id.split("/")[0],
    license,
    downloads: row.downloads,
    likes: row.likes,
    tags: (row.tags || []).filter((t) => !t.includes(":")).slice(0, 8),
    domain: tagValue(row.tags, "modality:"),
    updated: row.lastModified,
    score,
  };
}

export async function searchHuggingFace(query: string, domain: string | undefined, limit: number): Promise<DatasetHit[]> {
  const params = new URLSearchParams({
    limit: String(limit),
    full: "true",
    sort: query ? "downloads" : "trendingScore",
    direction: "-1",
  });
  const domainInfo = getDomain(domain);
  const search = query || domainInfo?.query || "";
  if (search) params.set("search", search);
  if (domainInfo?.hfFilter) params.append("filter", domainInfo.hfFilter);

  const rows = await fetchJson<HfDataset[]>(`https://huggingface.co/api/datasets?${params}`);
  return rows.filter((row) => !row.private).map((row, i) => hfHit(row, 70 - i));
}

export async function getHuggingFace(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<HfDataset & { siblings?: { rfilename: string; size?: number }[] }>(
    `https://huggingface.co/api/datasets/${id}`,
  );
  const hit = hfHit(row, 100);
  let preview: DatasetDetail["preview"];
  try {
    const splits = await fetchJson<{ splits?: { config: string; split: string }[] }>(
      `https://datasets-server.huggingface.co/splits?dataset=${encodeURIComponent(id)}`,
      { timeoutMs: 7000 },
    );
    const first = splits.splits?.[0];
    if (first) {
      const rowUrl = (offset: number, length: number) =>
        `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(id)}&config=${encodeURIComponent(first.config)}&split=${encodeURIComponent(first.split)}&offset=${offset}&length=${length}`;
      const rows = await fetchJson<{
        features?: { name: string; type?: { _type?: string; names?: string[] } }[];
        rows?: { row: Record<string, unknown> }[];
      }>(rowUrl(0, 100), { timeoutMs: 8000 });
      let sampled = rows.rows || [];
      if (sampled.length === 100) {
        const later = await fetchJson<{ rows?: { row: Record<string, unknown> }[] }>(rowUrl(100, 50), { timeoutMs: 8000 }).catch(() => null);
        if (later?.rows?.length) sampled = sampled.concat(later.rows);
      }
      if (sampled.length > 36) {
        sampled = Array.from({ length: 36 }, (_, index) => sampled[Math.round((index * (sampled.length - 1)) / 35)]);
      }
      const features = (rows.features || []).slice(0, 6);
      const columns = features.map((f) => f.name);
      preview = {
        columns,
        rows: sampled.map((item) =>
          columns.map((col, index) => previewCell(item.row?.[col], features[index])),
        ),
      };
    }
  } catch {
    preview = undefined;
  }

  return {
    ...hit,
    description: stripHtml(cleanHfDescription(row.description) || hit.description) || hit.description,
    homepage: hit.url,
    files: (row.siblings || []).slice(0, 30).map((file) => ({
      name: file.rfilename,
      size: file.size,
      url: `https://huggingface.co/datasets/${id}/resolve/main/${file.rfilename}`,
    })),
    extra: {
      Gated: row.gated ? String(row.gated) : "no",
      Updated: row.lastModified || "—",
    },
    preview,
    visuals: (preview?.rows || [])
      .flat()
      .filter((cell) => /^https?:\/\//.test(cell) && (cell.includes("/assets/") || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(cell)))
      .slice(0, 12)
      .map((src) => ({ src, alt: hit.title })),
  };
}

function cleanHfDescription(input: string | undefined): string {
  if (!input) return "";
  return input.replace(/See the full description on the dataset page:.*$/i, "").trim();
}

function formatCell(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function previewCell(value: unknown, feature?: { type?: { _type?: string; names?: string[] } }): string {
  if (value && typeof value === "object" && "src" in value && typeof (value as { src?: unknown }).src === "string") {
    return (value as { src: string }).src;
  }
  if (feature?.type?._type === "ClassLabel" && typeof value === "number") {
    return feature.type.names?.[value] || String(value);
  }
  return clip(formatCell(value), 80);
}

type KaggleRow = {
  ref: string;
  title: string;
  subtitle?: string;
  description?: string;
  ownerName?: string;
  licenseName?: string;
  downloadCount?: number;
  voteCount?: number;
  lastUpdated?: string;
  url?: string;
  tags?: { name?: string }[];
};

export async function searchKaggle(query: string, limit: number): Promise<DatasetHit[]> {
  const q = query || "dataset";
  const rows = await fetchJson<KaggleRow[]>(
    `https://www.kaggle.com/api/v1/datasets/list?search=${encodeURIComponent(q)}`,
  );
  return rows.slice(0, limit).map((row, i) => ({
    id: row.ref,
    source: "kaggle" as const,
    sourceLabel: SOURCE_LABELS.kaggle,
    title: row.title,
    description: clip(row.subtitle || row.description || "Kaggle dataset"),
    url: row.url || `https://www.kaggle.com/datasets/${row.ref}`,
    detailPath: detailPath("kaggle", row.ref),
    author: row.ownerName,
    license: row.licenseName,
    downloads: row.downloadCount,
    likes: row.voteCount,
    tags: (row.tags || []).map((t) => t.name || "").filter(Boolean).slice(0, 6),
    updated: row.lastUpdated,
    score: 62 - i,
  }));
}

export async function getKaggle(id: string): Promise<DatasetDetail> {
  const rows = await searchKaggle(id.split("/").pop() || id, 20);
  const hit = rows.find((row) => row.id === id) || rows[0];
  if (!hit) throw new Error("Kaggle dataset not found");
  return { ...hit, id, detailPath: detailPath("kaggle", id), homepage: hit.url };
}

type DataGovResult = {
  slug?: string;
  identifier?: string;
  title?: string;
  description?: string;
  publisher?: string;
  keyword?: string[];
  last_harvested_date?: string;
  organization?: { name?: string };
  dcat?: { landingPage?: string; license?: string; distribution?: { downloadURL?: string; title?: string }[] };
};

export async function searchDataGov(query: string, limit: number): Promise<DatasetHit[]> {
  const q = query || "open data";
  const data = await fetchJson<{ results?: DataGovResult[] }>(
    `https://catalog.data.gov/search?q=${encodeURIComponent(q)}&per_page=${limit}`,
  );
  return (data.results || []).map((row, i) => {
    const id = row.slug || row.identifier || row.title || `datagov-${i}`;
    return {
      id,
      source: "datagov" as const,
      sourceLabel: SOURCE_LABELS.datagov,
      title: row.title || id,
      description: clip(row.description || "US government open dataset"),
      url: row.dcat?.landingPage || `https://catalog.data.gov/dataset/${row.slug || ""}`,
      detailPath: detailPath("datagov", id),
      author: row.organization?.name || row.publisher,
      license: row.dcat?.license,
      tags: (row.keyword || []).slice(0, 6),
      updated: row.last_harvested_date,
      score: 58 - i,
    };
  });
}

export async function getDataGov(id: string): Promise<DatasetDetail> {
  const hits = await searchDataGov(id.replace(/-/g, " "), 12);
  const hit = hits.find((row) => row.id === id) || hits[0];
  if (!hit) throw new Error("Data.gov dataset not found");
  return { ...hit, id, detailPath: detailPath("datagov", id), homepage: hit.url };
}

type ZenodoHit = {
  id: number;
  doi?: string;
  metadata?: {
    title?: string;
    description?: string;
    creators?: { name?: string }[];
    license?: { id?: string };
    keywords?: string[];
    publication_date?: string;
  };
  links?: { self_html?: string; html?: string };
  stats?: { downloads?: number };
  files?: { key: string; size?: number; links?: { self?: string } }[];
};

export async function searchZenodo(query: string, limit: number): Promise<DatasetHit[]> {
  const q = query || "dataset";
  const data = await fetchJson<{ hits?: { hits?: ZenodoHit[] } }>(
    `https://zenodo.org/api/records?q=${encodeURIComponent(q)}&size=${limit}&type=dataset&sort=bestmatch`,
  );
  return (data.hits?.hits || []).map((row, i) => ({
    id: String(row.id),
    source: "zenodo" as const,
    sourceLabel: SOURCE_LABELS.zenodo,
    title: row.metadata?.title || `Zenodo ${row.id}`,
    description: clip(row.metadata?.description || "Zenodo dataset"),
    url: row.links?.self_html || row.links?.html || `https://zenodo.org/records/${row.id}`,
    detailPath: detailPath("zenodo", String(row.id)),
    author: row.metadata?.creators?.[0]?.name,
    license: row.metadata?.license?.id,
    downloads: row.stats?.downloads,
    tags: (row.metadata?.keywords || []).slice(0, 6),
    updated: row.metadata?.publication_date,
    score: 56 - i,
  }));
}

export async function getZenodo(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<ZenodoHit>(`https://zenodo.org/api/records/${encodeURIComponent(id)}`);
  const hit = (await Promise.resolve(searchZenodoHit(row)));
  return {
    ...hit,
    description: stripHtml(row.metadata?.description || hit.description),
    homepage: hit.url,
    files: (row.files || []).slice(0, 30).map((file) => ({
      name: file.key,
      size: file.size,
      url: file.links?.self,
    })),
    extra: { DOI: row.doi || "—" },
  };
}

function searchZenodoHit(row: ZenodoHit): DatasetHit {
  return {
    id: String(row.id),
    source: "zenodo",
    sourceLabel: SOURCE_LABELS.zenodo,
    title: row.metadata?.title || `Zenodo ${row.id}`,
    description: clip(row.metadata?.description || "Zenodo dataset"),
    url: row.links?.self_html || `https://zenodo.org/records/${row.id}`,
    detailPath: detailPath("zenodo", String(row.id)),
    author: row.metadata?.creators?.[0]?.name,
    license: row.metadata?.license?.id,
    downloads: row.stats?.downloads,
    tags: (row.metadata?.keywords || []).slice(0, 6),
    updated: row.metadata?.publication_date,
    score: 100,
  };
}

type OpenMlRow = {
  did: number | string;
  name: string;
  version?: number | string;
  status?: string;
  format?: string;
  NumberOfInstances?: string;
  NumberOfFeatures?: string;
  NumberOfClasses?: string;
};

let openMlWarm: Promise<OpenMlRow[]> | null = null;

async function openMlIndex(): Promise<OpenMlRow[]> {
  return cached("openml-index", 1000 * 60 * 60, async () => {
    const pages = await Promise.all(
      [0, 1000, 2000, 3000, 4000, 5000, 6000].map((offset) =>
        fetchJson<{ data?: { dataset?: OpenMlRow[] } }>(
          `https://www.openml.org/api/v1/json/data/list/limit/1000/offset/${offset}/status/active`,
          { timeoutMs: 15000 },
        ).catch(() => ({ data: { dataset: [] } })),
      ),
    );
    const rows = pages.flatMap((page) => page.data?.dataset || []);
    const seen = new Set<string>();
    return rows.filter((row) => {
      const key = String(row.did);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
}

function warmOpenMl() {
  if (!openMlWarm) {
    openMlWarm = openMlIndex().catch((error) => {
      openMlWarm = null;
      throw error;
    });
  }
  return openMlWarm;
}

export async function searchOpenMl(query: string, limit: number): Promise<DatasetHit[]> {
  const q = query.trim().toLowerCase();
  if (q) {
    try {
      const exact = await fetchJson<{ data?: { dataset?: OpenMlRow | OpenMlRow[] } }>(
        `https://www.openml.org/api/v1/json/data/list/data_name/${encodeURIComponent(q)}/limit/${limit}`,
      );
      const raw = exact.data?.dataset;
      const rows = Array.isArray(raw) ? raw : raw ? [raw] : [];
      if (rows.length) return rows.slice(0, limit).map((row, i) => openMlHit(row, 64 - i));
    } catch {
      // fall through to the cached name index
    }
  }
  const index = await Promise.race([
    warmOpenMl(),
    new Promise<OpenMlRow[]>((resolve) => setTimeout(() => resolve([]), 1800)),
  ]);
  const filtered = (q ? index.filter((row) => row.name.toLowerCase().includes(q)) : index).slice(0, limit);
  return filtered.map((row, i) => openMlHit(row, 54 - i));
}

function openMlHit(row: OpenMlRow, score: number): DatasetHit {
  return {
    id: String(row.did),
    source: "openml",
    sourceLabel: SOURCE_LABELS.openml,
    title: row.name,
    description: clip(
      [
        row.format && `Format ${row.format}`,
        row.NumberOfInstances && `${row.NumberOfInstances} rows`,
        row.NumberOfFeatures && `${row.NumberOfFeatures} features`,
        row.NumberOfClasses && `${row.NumberOfClasses} classes`,
      ]
        .filter(Boolean)
        .join(" · ") || "OpenML dataset",
    ),
    url: `https://www.openml.org/d/${row.did}`,
    detailPath: detailPath("openml", String(row.did)),
    author: "OpenML",
    tags: [row.format, row.status].filter(Boolean) as string[],
    score,
  };
}

export async function getOpenMl(id: string): Promise<DatasetDetail> {
  const data = await fetchJson<{ data_set_description?: Record<string, unknown> }>(
    `https://www.openml.org/api/v1/json/data/${encodeURIComponent(id)}`,
  );
  const row = data.data_set_description || {};
  const name = String(row.name || id);
  return {
    id,
    source: "openml",
    sourceLabel: SOURCE_LABELS.openml,
    title: name,
    description: clip(String(row.description || "OpenML dataset"), 1200),
    url: String(row.url || `https://www.openml.org/d/${id}`),
    detailPath: detailPath("openml", id),
    author: String(row.creator || "OpenML"),
    license: row.licence ? String(row.licence) : undefined,
    tags: [row.format, row.default_target_attribute].filter(Boolean).map(String),
    score: 100,
    homepage: `https://www.openml.org/d/${id}`,
    downloadUrl: row.url ? String(row.url) : undefined,
    extra: {
      Version: String(row.version || "—"),
      Format: String(row.format || "—"),
    },
  };
}

type UciListItem = { id: number; name: string };

async function uciIndex(): Promise<UciListItem[]> {
  return cached("uci-index", 1000 * 60 * 60 * 6, async () => {
    const data = await fetchJson<{ data?: UciListItem[] }>("https://archive.ics.uci.edu/api/datasets/list");
    return data.data || [];
  });
}

export async function searchUci(query: string, limit: number): Promise<DatasetHit[]> {
  const index = await uciIndex();
  const q = query.trim().toLowerCase();
  const rows = (q ? index.filter((row) => row.name.toLowerCase().includes(q)) : index).slice(0, limit);
  return rows.map((row, i) => ({
    id: String(row.id),
    source: "uci" as const,
    sourceLabel: SOURCE_LABELS.uci,
    title: row.name,
    description: "UCI Machine Learning Repository dataset",
    url: `https://archive.ics.uci.edu/dataset/${row.id}`,
    detailPath: detailPath("uci", String(row.id)),
    author: "UCI",
    tags: ["uci"],
    score: 60 - i,
  }));
}

export async function getUci(id: string): Promise<DatasetDetail> {
  const data = await fetchJson<{
    data?: {
      uci_id: number;
      name: string;
      repository_url?: string;
      data_url?: string;
      abstract?: string;
      area?: string;
      tasks?: string[];
      characteristics?: string[];
      num_instances?: number;
      num_features?: number;
      dataset_doi?: string;
      creators?: string[];
      last_updated?: string;
      year_of_dataset_creation?: number;
    };
  }>(`https://archive.ics.uci.edu/api/dataset?id=${encodeURIComponent(id)}`);
  const row = data.data;
  if (!row) throw new Error("UCI dataset not found");
  return {
    id: String(row.uci_id),
    source: "uci",
    sourceLabel: SOURCE_LABELS.uci,
    title: row.name,
    description: clip(row.abstract || "UCI dataset", 1200),
    url: row.repository_url || `https://archive.ics.uci.edu/dataset/${row.uci_id}`,
    detailPath: detailPath("uci", String(row.uci_id)),
    author: row.creators?.join(", ") || "UCI Machine Learning Repository",
    updated: row.last_updated,
    tags: [...(row.tasks || []), ...(row.characteristics || [])].slice(0, 8),
    domain: row.area,
    score: 100,
    homepage: row.repository_url,
    downloadUrl: row.data_url,
    preview: row.data_url ? await uciPreview(row.data_url).catch(() => undefined) : undefined,
    extra: {
      ...(row.dataset_doi ? { DOI: row.dataset_doi } : {}),
      ...(row.year_of_dataset_creation ? { Created: String(row.year_of_dataset_creation) } : {}),
      Area: row.area || "—",
      Instances: row.num_instances != null ? String(row.num_instances) : "—",
      Features: row.num_features != null ? String(row.num_features) : "—",
    },
  };
}

type FigshareRow = {
  id: number;
  title: string;
  doi?: string;
  url_public_html?: string;
  published_date?: string;
  defined_type_name?: string;
};

export async function searchFigshare(query: string, limit: number): Promise<DatasetHit[]> {
  const rows = await fetchJson<FigshareRow[]>("https://api.figshare.com/v2/articles/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      search_for: query || "dataset",
      item_type: 3,
      page_size: limit,
    }),
  });
  return rows.map((row, i) => ({
    id: String(row.id),
    source: "figshare" as const,
    sourceLabel: SOURCE_LABELS.figshare,
    title: stripHtml(row.title),
    description: clip(row.defined_type_name ? `${row.defined_type_name} on Figshare` : "Figshare dataset"),
    url: row.url_public_html || `https://figshare.com/articles/dataset/${row.id}`,
    detailPath: detailPath("figshare", String(row.id)),
    tags: ["figshare"],
    updated: row.published_date,
    score: 50 - i,
  }));
}

export async function getFigshare(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<{
    id: number;
    title: string;
    description?: string;
    url_public_html?: string;
    license?: { name?: string };
    authors?: { full_name?: string }[];
    tags?: string[];
    files?: { name: string; size?: number; download_url?: string }[];
    doi?: string;
    published_date?: string;
  }>(`https://api.figshare.com/v2/articles/${encodeURIComponent(id)}`);
  return {
    id: String(row.id),
    source: "figshare",
    sourceLabel: SOURCE_LABELS.figshare,
    title: stripHtml(row.title),
    description: clip(row.description || "Figshare dataset", 1200),
    url: row.url_public_html || `https://figshare.com/articles/dataset/${row.id}`,
    detailPath: detailPath("figshare", String(row.id)),
    author: row.authors?.[0]?.full_name,
    license: row.license?.name,
    tags: (row.tags || []).slice(0, 8),
    updated: row.published_date,
    score: 100,
    homepage: row.url_public_html,
    files: (row.files || []).slice(0, 30).map((file) => ({
      name: file.name,
      size: file.size,
      url: file.download_url,
    })),
    extra: { DOI: row.doi || "—" },
    visuals: (row.files || [])
      .filter((file) => file.download_url && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(file.name))
      .slice(0, 8)
      .map((file) => ({ src: file.download_url as string, alt: file.name })),
  };
}

type EuropaRow = {
  id: string;
  title?: unknown;
  description?: unknown;
  landing_page?: string | string[];
  publisher?: { name?: string };
  keywords?: { label?: string }[];
  modified?: string | string[];
};

export async function searchEuropa(query: string, limit: number): Promise<DatasetHit[]> {
  const data = await fetchJson<{ result?: { results?: EuropaRow[] } }>(
    `https://data.europa.eu/api/hub/search/search?q=${encodeURIComponent(query || "open data")}&limit=${limit}&filter=dataset`,
  );
  return (data.result?.results || []).map((row, i) => {
    const landing = Array.isArray(row.landing_page) ? row.landing_page[0] : row.landing_page;
    return {
      id: row.id,
      source: "europa" as const,
      sourceLabel: SOURCE_LABELS.europa,
      title: pickLang(row.title) || row.id,
      description: clip(pickLang(row.description) || "European open dataset"),
      url: landing || `https://data.europa.eu/data/datasets/${row.id}`,
      detailPath: detailPath("europa", row.id),
      author: row.publisher?.name,
      tags: (row.keywords || []).map((k) => k.label || "").filter(Boolean).slice(0, 6),
      updated: Array.isArray(row.modified) ? row.modified[0] : row.modified,
      score: 48 - i,
    };
  });
}

export async function getEuropa(id: string): Promise<DatasetDetail> {
  const hits = await searchEuropa(id, 8);
  const hit = hits.find((row) => row.id === id) || hits[0];
  if (!hit) throw new Error("European dataset not found");
  return { ...hit, id, detailPath: detailPath("europa", id), homepage: hit.url };
}

async function awsIndex(): Promise<string[]> {
  return cached("aws-index", 1000 * 60 * 60 * 6, async () => {
    const tree = await fetchJson<{ tree?: { path: string }[] }>(
      "https://api.github.com/repos/awslabs/open-data-registry/git/trees/main?recursive=1",
      { timeoutMs: 15000 },
    );
    return (tree.tree || [])
      .map((item) => item.path)
      .filter((path) => path.startsWith("datasets/") && path.endsWith(".yaml"))
      .map((path) => path.slice("datasets/".length, -".yaml".length));
  });
}

function parseAwsYaml(slug: string, yaml: string): DatasetHit {
  const name = yaml.match(/^Name:\s*(.+)$/m)?.[1]?.replace(/^["']|["']$/g, "") || slug;
  const description = yaml.match(/^Description:\s*(.+)$/m)?.[1] || "AWS open dataset";
  const license = yaml.match(/^License:\s*(.+)$/m)?.[1];
  return {
    id: slug,
    source: "aws",
    sourceLabel: SOURCE_LABELS.aws,
    title: name,
    description: clip(description),
    url: `https://registry.opendata.aws/${slug}/`,
    detailPath: detailPath("aws", slug),
    author: "AWS Open Data",
    license,
    tags: ["aws"],
    score: 52,
  };
}

export async function searchAws(query: string, limit: number): Promise<DatasetHit[]> {
  const index = await awsIndex();
  const q = query.trim().toLowerCase().replace(/\s+/g, "-");
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const slugs = (query
    ? index.filter((slug) => {
        const hay = slug.toLowerCase();
        return hay.includes(q) || tokens.every((token) => hay.includes(token));
      })
    : index
  ).slice(0, limit);
  return slugs.map((slug, i) => ({
    id: slug,
    source: "aws" as const,
    sourceLabel: SOURCE_LABELS.aws,
    title: slug.replace(/-/g, " "),
    description: "Dataset listed in the Registry of Open Data on AWS",
    url: `https://registry.opendata.aws/${slug}/`,
    detailPath: detailPath("aws", slug),
    author: "AWS Open Data",
    tags: ["aws"],
    score: 52 - i,
  }));
}

export async function getAws(id: string): Promise<DatasetDetail> {
  const yaml = await fetchText(
    `https://raw.githubusercontent.com/awslabs/open-data-registry/main/datasets/${encodeURIComponent(id)}.yaml`,
  );
  const hit = parseAwsYaml(id, yaml);
  const documentation = yaml.match(/^Documentation:\s*(.+)$/m)?.[1];
  return {
    ...hit,
    description: clip(yaml.match(/Description:\s*\|?\s*([\s\S]*?)(?:\n[A-Z][A-Za-z]+:|$)/)?.[1] || hit.description, 1200),
    homepage: documentation || hit.url,
    extra: { Registry: hit.url },
  };
}

type GithubRepo = {
  full_name: string;
  html_url: string;
  description?: string;
  stargazers_count?: number;
  updated_at?: string;
  license?: { spdx_id?: string } | null;
  owner?: { login?: string };
  topics?: string[];
};

function githubHit(row: GithubRepo, score: number): DatasetHit {
  return {
    id: row.full_name,
    source: "github",
    sourceLabel: SOURCE_LABELS.github,
    title: row.full_name,
    description: clip(row.description || "GitHub dataset repository"),
    url: row.html_url,
    detailPath: detailPath("github", row.full_name),
    author: row.owner?.login,
    license: row.license?.spdx_id,
    likes: row.stargazers_count,
    tags: (row.topics || []).slice(0, 6),
    updated: row.updated_at,
    score,
  };
}

function looksLikeDatasetRepo(row: GithubRepo): boolean {
  const hay = `${row.full_name} ${row.description || ""} ${(row.topics || []).join(" ")}`.toLowerCase();
  return /\b(dataset|datasets|corpus|corpora|benchmark|open[- ]data)\b/.test(hay);
}

export async function searchGithub(query: string, limit: number): Promise<DatasetHit[]> {
  const topicQ = query ? `${query} topic:dataset` : "topic:dataset";
  const data = await fetchJson<{ items?: GithubRepo[] }>(
    `https://api.github.com/search/repositories?q=${encodeURIComponent(topicQ)}&per_page=${limit}&sort=stars`,
  );
  const items = data.items || [];
  if (items.length < Math.min(limit, 4)) {
    const fallbackQ = query
      ? `${query} dataset in:name,description`
      : "dataset in:name,description stars:>80";
    const fallback = await fetchJson<{ items?: GithubRepo[] }>(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(fallbackQ)}&per_page=${limit}&sort=stars`,
    );
    const seen = new Set(items.map((row) => row.full_name));
    for (const row of fallback.items || []) {
      if (!seen.has(row.full_name) && looksLikeDatasetRepo(row)) items.push(row);
    }
  }
  return items.slice(0, limit).map((row, i) => githubHit(row, 40 - i));
}

const GITHUB_DATA_FILE = /\.(csv|tsv|json|jsonl|parquet|zip|gz|tgz|xlsx|xls|txt|h5|hdf5|npy|npz|arrow|feather|ubyte)$/i;
const GITHUB_IMAGE_FILE = /\.(png|jpe?g|webp|gif)$/i;

type GithubContent = { name: string; path?: string; download_url?: string; html_url?: string; size?: number; type?: string };

async function githubContents(id: string, path = ""): Promise<GithubContent[]> {
  const suffix = path ? `/${path.split("/").map(encodeURIComponent).join("/")}` : "";
  const rows = await fetchJson<GithubContent[] | GithubContent>(`https://api.github.com/repos/${id}/contents${suffix}`);
  return Array.isArray(rows) ? rows : [];
}

export async function getGithub(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<GithubRepo & { homepage?: string }>(`https://api.github.com/repos/${id}`);
  const files: NonNullable<DatasetDetail["files"]> = [];
  const visuals: { src: string; alt: string }[] = [];
  try {
    const root = await githubContents(id);
    const queue = root
      .filter((file) => file.type === "dir" && /^(data|dataset|datasets|raw|assets)$/i.test(file.name))
      .map((file) => file.path || file.name);
    const nested: GithubContent[] = [];
    for (let depth = 0; depth < 2 && queue.length; depth += 1) {
      const batch = queue.splice(0, 4);
      const listings = await Promise.all(batch.map((path) => githubContents(id, path).catch(() => [])));
      for (const listing of listings) {
        nested.push(...listing);
        for (const file of listing) {
          if (file.type === "dir" && file.path) queue.push(file.path);
        }
      }
    }
    for (const file of root) {
      if (file.type === "dir" && files.length < 30) {
        files.push({ name: `${file.name}/`, url: file.html_url });
      }
    }
    for (const file of [...root, ...nested]) {
      if (file.type !== "file") continue;
      if (GITHUB_IMAGE_FILE.test(file.name) && file.download_url && visuals.length < 8) {
        visuals.push({ src: file.download_url, alt: file.name });
      }
      const interesting = GITHUB_DATA_FILE.test(file.name) || /^readme(\.|$)/i.test(file.name);
      if (interesting && files.length < 30) {
        files.push({ name: file.path || file.name, size: file.size, url: file.download_url || file.html_url });
      }
    }
  } catch {
    // repository listing can fail when GitHub rate-limits anonymous requests
  }
  return {
    ...githubHit(row, 100),
    description: clip(row.description || "GitHub dataset repository", 1200),
    homepage: row.homepage || row.html_url,
    files,
    visuals,
    extra: {
      Repository: row.html_url,
      Stars: row.stargazers_count != null ? String(row.stargazers_count) : "—",
    },
  };
}

export async function searchSource(
  source: SourceId,
  query: string,
  domain: string | undefined,
  limit: number,
  timeoutMs?: number,
): Promise<DatasetHit[]> {
  const domainQuery = getDomain(domain)?.query;
  const q = query || (source === "huggingface" ? "" : domainQuery || "");
  if (isPortal(source)) return searchPortal(source, q, limit);
  switch (source) {
    case "huggingface":
      return searchHuggingFace(query, domain, limit);
    case "kaggle":
      return searchKaggle(q, limit);
    case "datagov":
      return searchDataGov(q, limit);
    case "zenodo":
      return searchZenodo(q, limit);
    case "openml":
      return searchOpenMl(query || domainQuery || "", limit);
    case "uci":
      return searchUci(query || domainQuery || "", limit);
    case "figshare":
      return searchFigshare(q, limit);
    case "europa":
      return searchEuropa(q, limit);
    case "aws":
      return searchAws(query || domainQuery || "", limit);
    case "github":
      return searchGithub(q, limit);
    case "datacite":
      return searchDataCite(q, limit, timeoutMs);
    case "gbif":
      return searchGbif(query || domainQuery || "", limit);
    case "datagovuk":
      return searchDataGovUk(q, limit);
    case "nasa":
      return searchNasa(q, limit);
    case "dryad":
      return searchDryad(query || domainQuery || "", limit);
    case "cern":
      return searchCern(q, limit);
    case "canada":
      return searchCanada(q, limit);
    case "australia":
      return searchAustralia(q, limit);
    case "ncbi":
      return searchNcbi(query || domainQuery || "", limit);
    case "pangaea":
      return searchPangaea(q, limit);
    case "hdx":
      return searchHdx(q, limit);
    case "france":
      return searchFrance(query || domainQuery || "", limit);
    case "worldbank":
      return searchBank(q, limit);
    case "ireland":
      return searchIreland(q, limit);
    case "openneuro":
      return searchOpenNeuro(query || domainQuery || "", limit);
    default:
      return [];
  }
}

export async function getSourceDetail(source: SourceId, id: string): Promise<DatasetDetail> {
  if (isPortal(source)) return getPortal(source, id);
  switch (source) {
    case "huggingface":
      return getHuggingFace(id);
    case "kaggle":
      return getKaggle(id);
    case "datagov":
      return getDataGov(id);
    case "zenodo":
      return getZenodo(id);
    case "openml":
      return getOpenMl(id);
    case "uci":
      return getUci(id);
    case "figshare":
      return getFigshare(id);
    case "europa":
      return getEuropa(id);
    case "aws":
      return getAws(id);
    case "github":
      return getGithub(id);
    case "datacite":
      return getDataCite(id);
    case "gbif":
      return getGbif(id);
    case "datagovuk":
      return getDataGovUk(id);
    case "nasa":
      return getNasa(id);
    case "dryad":
      return getDryad(id);
    case "cern":
      return getCern(id);
    case "canada":
      return getCanada(id);
    case "australia":
      return getAustralia(id);
    case "ncbi":
      return getNcbi(id);
    case "pangaea":
      return getPangaea(id);
    case "hdx":
      return getHdx(id);
    case "france":
      return getFrance(id);
    case "worldbank":
      return getBank(id);
    case "ireland":
      return getIreland(id);
    case "openneuro":
      return getOpenNeuro(id);
    default:
      throw new Error(`Unknown source ${source}`);
  }
}

type DataCiteRow = {
  id?: string;
  attributes?: {
    doi?: string;
    titles?: { title?: string }[];
    descriptions?: { description?: string }[];
    creators?: { name?: string }[];
    publisher?: string | { name?: string };
    rightsList?: { rightsIdentifier?: string; rights?: string }[];
    subjects?: { subject?: string }[];
    url?: string;
    updated?: string;
    viewCount?: number;
    downloadCount?: number;
  };
};

function dataCitePublisher(value: string | { name?: string } | undefined): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  return value.name;
}

function dataCiteHit(row: DataCiteRow, score: number): DatasetHit {
  const attrs = row.attributes || {};
  const doi = attrs.doi || row.id || "";
  const publisher = dataCitePublisher(attrs.publisher);
  return {
    id: doi,
    source: "datacite",
    sourceLabel: SOURCE_LABELS.datacite,
    title: attrs.titles?.[0]?.title || doi,
    description: clip(attrs.descriptions?.[0]?.description || "DataCite dataset"),
    url: attrs.url || `https://doi.org/${doi}`,
    detailPath: detailPath("datacite", doi),
    author: attrs.creators?.[0]?.name || publisher,
    license: attrs.rightsList?.[0]?.rightsIdentifier || attrs.rightsList?.[0]?.rights,
    downloads: attrs.downloadCount,
    likes: attrs.viewCount,
    tags: (attrs.subjects || []).map((item) => item.subject || "").filter(Boolean).slice(0, 6),
    updated: attrs.updated,
    score,
  };
}

export async function searchDataCite(query: string, limit: number, timeoutMs = 12000): Promise<DatasetHit[]> {
  const params = new URLSearchParams({
    "resource-type-id": "dataset",
    "page[size]": String(query ? Math.min(Math.max(limit * 2, limit), 40) : limit),
  });
  if (query) params.set("query", query);
  else params.set("sort", "-created");
  const data = await fetchJson<{ data?: DataCiteRow[] }>(`https://api.datacite.org/dois?${params}`, { timeoutMs });
  const rows = data.data || [];
  const tokens = query.toLowerCase().split(/\s+/).filter((token) => token.length > 1);
  const matched = !tokens.length
    ? rows
    : rows.filter((row) => {
        const attrs = row.attributes || {};
        const hay = [
          attrs.titles?.[0]?.title,
          attrs.descriptions?.[0]?.description,
          attrs.doi,
          ...(attrs.subjects || []).map((item) => item.subject),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return tokens.every((token) => hay.includes(token));
      });
  return matched.slice(0, limit).map((row, i) => dataCiteHit(row, 64 - i));
}

export async function getDataCite(id: string): Promise<DatasetDetail> {
  const data = await fetchJson<{ data?: DataCiteRow }>(`https://api.datacite.org/dois/${encodeURIComponent(id)}`);
  if (!data.data) throw new Error("DataCite dataset not found");
  const hit = dataCiteHit(data.data, 100);
  const description = data.data.attributes?.descriptions?.[0]?.description;
  return {
    ...hit,
    description: clip(description || hit.description, 1200),
    homepage: hit.url,
    extra: { DOI: hit.id, Publisher: dataCitePublisher(data.data.attributes?.publisher) || "—" },
  };
}

type GbifDataset = {
  key: string;
  title?: string;
  description?: string;
  doi?: string;
  license?: string;
  publishingOrganizationTitle?: string;
  modified?: string;
  homepage?: string;
};

function gbifHit(row: GbifDataset, score: number): DatasetHit {
  return {
    id: row.key,
    source: "gbif",
    sourceLabel: SOURCE_LABELS.gbif,
    title: row.title || row.key,
    description: clip(row.description || "GBIF dataset"),
    url: `https://www.gbif.org/dataset/${row.key}`,
    detailPath: detailPath("gbif", row.key),
    author: row.publishingOrganizationTitle,
    license: row.license,
    tags: ["biodiversity"],
    updated: row.modified,
    score,
  };
}

export async function searchGbif(query: string, limit: number): Promise<DatasetHit[]> {
  const params = new URLSearchParams({ limit: String(query ? Math.min(Math.max(limit * 2, limit), 40) : limit) });
  if (query) params.set("q", query);
  const data = await fetchJson<{ results?: GbifDataset[] }>(`https://api.gbif.org/v1/dataset/search?${params}`);
  const hits = (data.results || []).map((row, i) => gbifHit(row, 50 - i));
  if (!query.trim()) return hits;
  const tokens = query.toLowerCase().split(/\s+/).filter((token) => token.length > 1);
  return hits.filter((hit) => {
    const hay = `${hit.title} ${hit.description} ${hit.tags.join(" ")}`.toLowerCase();
    return tokens.every((token) => hay.includes(token));
  }).slice(0, limit);
}

export async function getGbif(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<GbifDataset>(`https://api.gbif.org/v1/dataset/${encodeURIComponent(id)}`);
  const hit = gbifHit(row, 100);
  const visuals = await gbifVisuals(id);
  return {
    ...hit,
    description: clip(row.description || hit.description, 1200),
    homepage: row.homepage || hit.url,
    extra: { DOI: row.doi || "—" },
    visuals,
  };
}

type UkPackage = {
  id: string;
  name?: string;
  title?: string;
  notes?: string;
  license_title?: string;
  metadata_modified?: string;
  organization?: { title?: string };
  tags?: { display_name?: string; name?: string }[];
  resources?: { name?: string; url?: string; format?: string }[];
};

function ukHit(row: UkPackage, score: number): DatasetHit {
  return {
    id: row.id,
    source: "datagovuk",
    sourceLabel: SOURCE_LABELS.datagovuk,
    title: row.title || row.name || row.id,
    description: clip(row.notes || "UK open dataset"),
    url: `https://www.data.gov.uk/dataset/${row.id}/${row.name || ""}`.replace(/\/$/, ""),
    detailPath: detailPath("datagovuk", row.id),
    author: row.organization?.title,
    license: row.license_title || undefined,
    tags: (row.tags || []).map((tag) => tag.display_name || tag.name || "").filter(Boolean).slice(0, 6),
    updated: row.metadata_modified,
    score,
  };
}

export async function searchDataGovUk(query: string, limit: number): Promise<DatasetHit[]> {
  const params = new URLSearchParams({ rows: String(limit) });
  if (query) params.set("q", query);
  const data = await fetchJson<{ result?: { results?: UkPackage[] } }>(
    `https://ckan.publishing.service.gov.uk/api/3/action/package_search?${params}`,
  );
  return (data.result?.results || []).map((row, i) => ukHit(row, 46 - i));
}

export async function getDataGovUk(id: string): Promise<DatasetDetail> {
  const data = await fetchJson<{ result?: UkPackage }>(
    `https://ckan.publishing.service.gov.uk/api/3/action/package_show?id=${encodeURIComponent(id)}`,
  );
  if (!data.result) throw new Error("UK dataset not found");
  const hit = ukHit(data.result, 100);
  return {
    ...hit,
    description: clip(data.result.notes || hit.description, 1200),
    homepage: hit.url,
    files: (data.result.resources || []).slice(0, 30).map((file) => ({
      name: file.name || file.format || "Resource",
      url: file.url,
    })),
  };
}

type NasaCollection = {
  id?: string;
  title?: string;
  dataset_id?: string;
  summary?: string;
  data_center?: string;
  short_name?: string;
  time_start?: string;
  links?: { href?: string; rel?: string }[];
};

function nasaHit(row: NasaCollection, score: number): DatasetHit {
  const id = row.id || row.short_name || "";
  const landing = row.links?.find((link) => link.rel?.includes("data#"))?.href;
  return {
    id,
    source: "nasa",
    sourceLabel: SOURCE_LABELS.nasa,
    title: row.dataset_id || row.title || id,
    description: clip(row.summary || "NASA Earthdata collection"),
    url: landing || `https://search.earthdata.nasa.gov/search/granules?p=${encodeURIComponent(id)}`,
    detailPath: detailPath("nasa", id),
    author: row.data_center,
    tags: ["earth science"],
    updated: row.time_start,
    score,
  };
}

export async function searchNasa(query: string, limit: number): Promise<DatasetHit[]> {
  const params = new URLSearchParams({ page_size: String(limit) });
  if (query) params.set("keyword", query);
  const data = await fetchJson<{ feed?: { entry?: NasaCollection[] } }>(
    `https://cmr.earthdata.nasa.gov/search/collections.json?${params}`,
  );
  return (data.feed?.entry || []).map((row, i) => nasaHit(row, 47 - i));
}

export async function getNasa(id: string): Promise<DatasetDetail> {
  const data = await fetchJson<{ feed?: { entry?: NasaCollection[] } }>(
    `https://cmr.earthdata.nasa.gov/search/collections.json?concept_id=${encodeURIComponent(id)}&page_size=1`,
  );
  const row = data.feed?.entry?.[0];
  if (!row) throw new Error("NASA collection not found");
  const hit = nasaHit(row, 100);
  let visuals: DatasetDetail["visuals"] = [];
  try {
    const umm = await fetchJson<{ RelatedUrls?: { URL?: string; Type?: string; Description?: string }[] }>(
      `https://cmr.earthdata.nasa.gov/search/concepts/${encodeURIComponent(id)}.umm_json`,
      { timeoutMs: 7000 },
    );
    visuals = (umm.RelatedUrls || [])
      .filter((link) => link.URL && (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(link.URL) || /visual/i.test(link.Type || "")))
      .filter((link) => /^https?:\/\//.test(link.URL || "") && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(link.URL || ""))
      .slice(0, 6)
      .map((link) => ({ src: link.URL as string, alt: link.Description || hit.title }));
  } catch {
    visuals = [];
  }
  return {
    ...hit,
    description: clip(row.summary || hit.description, 1200),
    homepage: hit.url,
    extra: { "Concept ID": id, "Short name": row.short_name || "—" },
    visuals,
  };
}
