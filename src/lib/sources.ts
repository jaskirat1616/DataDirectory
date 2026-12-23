import { cached, fetchJson, fetchText } from "./http";
import { clip, detailPath, pickLang, stripHtml } from "./text";
import type { DatasetDetail, DatasetHit, SourceId } from "./types";
import { SOURCE_LABELS } from "./types";
import { getDomain } from "./domains";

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
      const rows = await fetchJson<{
        features?: { name: string }[];
        rows?: { row: Record<string, unknown> }[];
      }>(
        `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(id)}&config=${encodeURIComponent(first.config)}&split=${encodeURIComponent(first.split)}&offset=0&length=5`,
        { timeoutMs: 8000 },
      );
      const columns = (rows.features || []).map((f) => f.name).slice(0, 6);
      preview = {
        columns,
        rows: (rows.rows || []).map((item) =>
          columns.map((col) => previewCell(item.row?.[col])),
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

function previewCell(value: unknown): string {
  if (value && typeof value === "object" && "src" in value && typeof (value as { src?: unknown }).src === "string") {
    return (value as { src: string }).src;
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
    author: "UCI Machine Learning Repository",
    tags: [...(row.tasks || []), ...(row.characteristics || [])].slice(0, 8),
    domain: row.area,
    score: 100,
    homepage: row.repository_url,
    downloadUrl: row.data_url,
    extra: {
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

export async function searchGithub(query: string, limit: number): Promise<DatasetHit[]> {
  const q = `${query || "dataset"} dataset in:name,description`;
  const data = await fetchJson<{ items?: GithubRepo[] }>(
    `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=${limit}&sort=stars`,
  );
  return (data.items || []).map((row, i) => ({
    id: row.full_name,
    source: "github" as const,
    sourceLabel: SOURCE_LABELS.github,
    title: row.full_name,
    description: clip(row.description || "GitHub repository mentioning a dataset"),
    url: row.html_url,
    detailPath: detailPath("github", row.full_name),
    author: row.owner?.login,
    license: row.license?.spdx_id,
    likes: row.stargazers_count,
    tags: (row.topics || []).slice(0, 6),
    updated: row.updated_at,
    score: 40 - i,
  }));
}

export async function getGithub(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<GithubRepo & { homepage?: string }>(
    `https://api.github.com/repos/${id}`,
  );
  return {
    id: row.full_name,
    source: "github",
    sourceLabel: SOURCE_LABELS.github,
    title: row.full_name,
    description: clip(row.description || "GitHub repository", 1200),
    url: row.html_url,
    detailPath: detailPath("github", row.full_name),
    author: row.owner?.login,
    license: row.license?.spdx_id || undefined,
    likes: row.stargazers_count,
    tags: row.topics || [],
    updated: row.updated_at,
    score: 100,
    homepage: row.homepage || row.html_url,
  };
}

export async function searchSource(
  source: SourceId,
  query: string,
  domain: string | undefined,
  limit: number,
): Promise<DatasetHit[]> {
  const domainQuery = getDomain(domain)?.query;
  const q = query || (source === "huggingface" ? "" : domainQuery || "");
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
    default:
      return [];
  }
}

export async function getSourceDetail(source: SourceId, id: string): Promise<DatasetDetail> {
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
    default:
      throw new Error(`Unknown source ${source}`);
  }
}
