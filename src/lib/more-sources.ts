import { fetchJson } from "./http";
import { clip, detailPath, stripHtml } from "./text";
import type { DatasetDetail, DatasetHit, SourceId } from "./types";
import { SOURCE_LABELS } from "./types";

function hit(partial: Omit<DatasetHit, "detailPath" | "sourceLabel" | "tags"> & { tags?: string[] }): DatasetHit {
  return {
    ...partial,
    sourceLabel: SOURCE_LABELS[partial.source],
    detailPath: detailPath(partial.source, partial.id),
    tags: partial.tags || [],
  };
}

type CkanPackage = {
  id: string;
  name?: string;
  title?: string;
  notes?: string;
  license_title?: string;
  metadata_modified?: string;
  organization?: { title?: string };
  tags?: { display_name?: string; name?: string }[];
  resources?: { name?: string; url?: string; format?: string; size?: number | string }[];
};

async function searchCkan(
  source: SourceId,
  endpoint: string,
  page: (row: CkanPackage) => string,
  query: string,
  limit: number,
): Promise<DatasetHit[]> {
  const params = new URLSearchParams({ rows: String(limit) });
  if (query) params.set("q", query);
  const data = await fetchJson<{ result?: { results?: CkanPackage[] } }>(`${endpoint}?${params}`);
  return (data.result?.results || []).map((row, i) =>
    hit({
      id: row.id,
      source,
      title: row.title || row.name || row.id,
      description: clip(row.notes || `${SOURCE_LABELS[source]} dataset`),
      url: page(row),
      author: row.organization?.title,
      license: row.license_title || undefined,
      tags: (row.tags || []).map((tag) => tag.display_name || tag.name || "").filter(Boolean).slice(0, 6),
      updated: row.metadata_modified,
      score: 45 - i,
    }),
  );
}

function ckanFiles(row: CkanPackage): DatasetDetail["files"] {
  return (row.resources || [])
    .filter((file) => file.url || file.name)
    .slice(0, 30)
    .map((file) => ({
      name: file.name || file.format || "Resource",
      url: file.url,
      size: typeof file.size === "number" ? file.size : undefined,
    }));
}

async function getCkan(
  source: SourceId,
  endpoint: string,
  page: (row: CkanPackage) => string,
  id: string,
): Promise<DatasetDetail> {
  const data = await fetchJson<{ result?: CkanPackage }>(`${endpoint.replace("package_search", "package_show")}?id=${encodeURIComponent(id)}`);
  if (!data.result) throw new Error(`${SOURCE_LABELS[source]} dataset not found`);
  const row = data.result;
  return {
    ...hit({
      id: row.id || id,
      source,
      title: row.title || row.name || id,
      description: clip(row.notes || `${SOURCE_LABELS[source]} dataset`, 1200),
      url: page(row),
      author: row.organization?.title,
      license: row.license_title || undefined,
      tags: (row.tags || []).map((tag) => tag.display_name || tag.name || "").filter(Boolean).slice(0, 8),
      updated: row.metadata_modified,
      score: 100,
    }),
    id,
    detailPath: detailPath(source, id),
    description: clip(row.notes || `${SOURCE_LABELS[source]} dataset`, 1200),
    homepage: page(row),
    url: page(row),
    files: ckanFiles(row),
    extra: { Resources: String(row.resources?.length || 0) },
  };
}

export function searchCanada(query: string, limit: number) {
  return searchCkan(
    "canada",
    "https://open.canada.ca/data/api/action/package_search",
    (row) => `https://open.canada.ca/data/en/dataset/${row.name || row.id}`,
    query,
    limit,
  );
}

export function getCanada(id: string) {
  return getCkan(
    "canada",
    "https://open.canada.ca/data/api/action/package_search",
    (row) => `https://open.canada.ca/data/en/dataset/${row.name || row.id}`,
    id,
  );
}

export function searchAustralia(query: string, limit: number) {
  return searchCkan(
    "australia",
    "https://data.gov.au/data/api/3/action/package_search",
    (row) => `https://data.gov.au/data/dataset/${row.name || row.id}`,
    query,
    limit,
  );
}

export function getAustralia(id: string) {
  return getCkan(
    "australia",
    "https://data.gov.au/data/api/3/action/package_search",
    (row) => `https://data.gov.au/data/dataset/${row.name || row.id}`,
    id,
  );
}

type DryadRow = {
  identifier?: string;
  title?: string;
  abstract?: string;
  authors?: { firstName?: string; lastName?: string; name?: string }[];
  keywords?: string[];
  publicationDate?: string;
  lastModificationDate?: string;
  license?: string;
  sharingLink?: string;
  metrics?: { downloads?: number; views?: number };
};

function dryadId(row: DryadRow): string {
  return (row.identifier || "").replace(/^doi:/, "");
}

function dryadHit(row: DryadRow, score: number): DatasetHit {
  const id = dryadId(row);
  const author = row.authors?.[0];
  return hit({
    id,
    source: "dryad",
    title: row.title || id,
    description: clip(row.abstract || "Dryad dataset"),
    url: row.sharingLink || `https://datadryad.org/stash/dataset/doi:${id}`,
    author: author?.name || [author?.firstName, author?.lastName].filter(Boolean).join(" ") || undefined,
    license: row.license,
    downloads: row.metrics?.downloads,
    likes: row.metrics?.views,
    tags: (row.keywords || []).slice(0, 6),
    updated: row.lastModificationDate || row.publicationDate,
    score,
  });
}

export async function searchDryad(query: string, limit: number): Promise<DatasetHit[]> {
  const url = query
    ? `https://datadryad.org/api/v2/search?q=${encodeURIComponent(query)}&per_page=${limit}`
    : `https://datadryad.org/api/v2/datasets?per_page=${limit}`;
  const data = await fetchJson<{ _embedded?: { "stash:datasets"?: DryadRow[] } }>(url);
  return (data._embedded?.["stash:datasets"] || []).map((row, i) => dryadHit(row, 49 - i));
}

export async function getDryad(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<DryadRow>(`https://datadryad.org/api/v2/datasets/${encodeURIComponent(`doi:${id}`)}`);
  const base = dryadHit(row, 100);
  return {
    ...base,
    description: clip(row.abstract || base.description, 1200),
    homepage: base.url,
    extra: { DOI: id },
  };
}

type CernHit = {
  id?: string | number;
  metadata?: {
    recid?: number;
    title?: string;
    abstract?: string | { description?: string };
    authors?: { name?: string }[];
    keywords?: string[];
    license?: { attribution?: string } | string;
    date_published?: string;
    _files?: { key?: string; size?: number; uri?: string }[];
  };
};

function cernAbstract(value: string | { description?: string } | undefined): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value.description || "";
}

function cernHit(row: CernHit, score: number): DatasetHit {
  const meta = row.metadata || {};
  const id = String(meta.recid || row.id || "");
  const license = typeof meta.license === "string" ? meta.license : meta.license?.attribution;
  return hit({
    id,
    source: "cern",
    title: meta.title || `CERN ${id}`,
    description: clip(cernAbstract(meta.abstract) || "CERN open dataset"),
    url: `https://opendata.cern.ch/record/${id}`,
    author: meta.authors?.[0]?.name || "CERN",
    license,
    tags: (meta.keywords || []).slice(0, 6),
    updated: meta.date_published,
    score,
  });
}

export async function searchCern(query: string, limit: number): Promise<DatasetHit[]> {
  const params = new URLSearchParams({ size: String(limit) });
  if (query) params.set("q", query);
  const data = await fetchJson<{ hits?: { hits?: CernHit[] } }>(`https://opendata.cern.ch/api/records/?${params}`);
  return (data.hits?.hits || []).map((row, i) => cernHit(row, 48 - i));
}

export async function getCern(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<CernHit>(`https://opendata.cern.ch/api/records/${encodeURIComponent(id)}`);
  const base = cernHit(row, 100);
  return {
    ...base,
    description: clip(cernAbstract(row.metadata?.abstract) || base.description, 1200),
    homepage: base.url,
    files: (row.metadata?._files || []).slice(0, 30).map((file) => ({
      name: file.key || "file",
      size: file.size,
    })),
    extra: { Files: String(row.metadata?._files?.length || 0) },
  };
}

type NcbiSummary = {
  uid?: string;
  accession?: string;
  title?: string;
  summary?: string;
  taxon?: string;
  pdat?: string;
  gdstype?: string;
};

export async function searchNcbi(query: string, limit: number): Promise<DatasetHit[]> {
  const term = query || "gse[ETYP]";
  const search = await fetchJson<{ esearchresult?: { idlist?: string[] } }>(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=gds&term=${encodeURIComponent(term)}&retmode=json&retmax=${limit}`,
  );
  const ids = search.esearchresult?.idlist || [];
  if (!ids.length) return [];
  const summary = await fetchJson<{ result?: Record<string, NcbiSummary> }>(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=gds&id=${ids.join(",")}&retmode=json`,
  );
  return ids.flatMap((id, i) => {
    const row = summary.result?.[id];
    if (!row) return [];
    const accession = row.accession || id;
    return [
      hit({
        id: accession,
        source: "ncbi",
        title: row.title || accession,
        description: clip(row.summary || "NCBI GEO dataset"),
        url: `https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=${encodeURIComponent(accession)}`,
        author: row.taxon,
        tags: [row.gdstype || "geo"].filter(Boolean),
        updated: row.pdat,
        score: 52 - i,
      }),
    ];
  });
}

export async function getNcbi(id: string): Promise<DatasetDetail> {
  const hits = await searchNcbi(id, 5);
  const found = hits.find((row) => row.id.toLowerCase() === id.toLowerCase()) || hits[0];
  if (!found) throw new Error("NCBI dataset not found");
  return { ...found, id, detailPath: detailPath("ncbi", id), homepage: found.url, description: found.description };
}

type PangaeaRow = { URI?: string; html?: string };

function pangaeaId(uri: string): string {
  return uri.replace(/^doi:/, "");
}

function pangaeaHit(row: PangaeaRow, score: number): DatasetHit {
  const id = pangaeaId(row.URI || "");
  const text = stripHtml(row.html || "");
  return hit({
    id,
    source: "pangaea",
    title: clip(text, 140) || id,
    description: clip(text || "PANGAEA dataset"),
    url: `https://doi.pangaea.de/${id}`,
    author: "PANGAEA",
    tags: ["earth science"],
    score,
  });
}

export async function searchPangaea(query: string, limit: number): Promise<DatasetHit[]> {
  const data = await fetchJson<{ results?: PangaeaRow[] }>(
    `https://www.pangaea.de/advanced/search.php?q=${encodeURIComponent(query || "dataset")}&count=${limit}&format=textjson`,
  );
  return (data.results || []).map((row, i) => pangaeaHit(row, 44 - i)).filter((row) => row.id);
}

export async function getPangaea(id: string): Promise<DatasetDetail> {
  const hits = await searchPangaea(id, 5);
  const found = hits.find((row) => row.id === id) || hits[0];
  if (!found) throw new Error("PANGAEA dataset not found");
  return { ...found, id, detailPath: detailPath("pangaea", id), homepage: `https://doi.pangaea.de/${id}` };
}

export async function gbifVisuals(datasetKey: string): Promise<{ src: string; alt: string }[]> {
  try {
    const data = await fetchJson<{
      results?: { media?: { identifier?: string; title?: string }[]; scientificName?: string }[];
    }>(
      `https://api.gbif.org/v1/occurrence/search?datasetKey=${encodeURIComponent(datasetKey)}&mediaType=StillImage&limit=8`,
      { timeoutMs: 7000 },
    );
    const visuals: { src: string; alt: string }[] = [];
    for (const row of data.results || []) {
      const src = row.media?.find((item) => item.identifier?.startsWith("http"))?.identifier;
      if (!src || visuals.some((item) => item.src === src)) continue;
      visuals.push({ src, alt: row.media?.[0]?.title || row.scientificName || "GBIF image" });
    }
    return visuals;
  } catch {
    return [];
  }
}

export function searchHdx(query: string, limit: number) {
  return searchCkan(
    "hdx",
    "https://data.humdata.org/api/3/action/package_search",
    (row) => `https://data.humdata.org/dataset/${row.name || row.id}`,
    query,
    limit,
  );
}

export function getHdx(id: string) {
  return getCkan(
    "hdx",
    "https://data.humdata.org/api/3/action/package_search",
    (row) => `https://data.humdata.org/dataset/${row.name || row.id}`,
    id,
  );
}

export function searchIreland(query: string, limit: number) {
  return searchCkan(
    "ireland",
    "https://data.gov.ie/api/3/action/package_search",
    (row) => `https://data.gov.ie/dataset/${row.name || row.id}`,
    query,
    limit,
  );
}

export function getIreland(id: string) {
  return getCkan(
    "ireland",
    "https://data.gov.ie/api/3/action/package_search",
    (row) => `https://data.gov.ie/dataset/${row.name || row.id}`,
    id,
  );
}

type FranceDataset = {
  id: string;
  title?: string;
  description?: string;
  page?: string;
  license?: string;
  tags?: string[];
  last_modified?: string;
  organization?: { name?: string };
  metrics?: { views?: number; followers?: number };
  resources?: { title?: string; url?: string; format?: string; filesize?: number }[];
};

function franceHit(row: FranceDataset, score: number): DatasetHit {
  return hit({
    id: row.id,
    source: "france",
    title: row.title || row.id,
    description: clip(row.description || "data.gouv.fr dataset"),
    url: row.page || `https://www.data.gouv.fr/datasets/${row.id}`,
    author: row.organization?.name,
    license: row.license,
    likes: row.metrics?.followers,
    tags: (row.tags || []).slice(0, 6),
    updated: row.last_modified,
    score,
  });
}

export async function searchFrance(query: string, limit: number): Promise<DatasetHit[]> {
  const params = new URLSearchParams({ page_size: String(limit) });
  if (query) params.set("q", query);
  const data = await fetchJson<{ data?: FranceDataset[] }>(`https://www.data.gouv.fr/api/1/datasets/?${params}`);
  return (data.data || []).map((row, i) => franceHit(row, 51 - i));
}

export async function getFrance(id: string): Promise<DatasetDetail> {
  const row = await fetchJson<FranceDataset>(`https://www.data.gouv.fr/api/1/datasets/${encodeURIComponent(id)}/`);
  const base = franceHit(row, 100);
  return {
    ...base,
    description: clip(row.description || base.description, 1200),
    homepage: base.url,
    files: (row.resources || []).slice(0, 30).map((file) => ({
      name: file.title || file.format || "Resource",
      url: file.url,
      size: file.filesize,
    })),
    extra: { Resources: String(row.resources?.length || 0) },
  };
}

type OpenNeuroNode = {
  id?: string;
  name?: string;
  public?: boolean;
  created?: string;
  latestSnapshot?: {
    description?: { Name?: string; License?: string; DatasetDOI?: string };
    summary?: { modalities?: string[] };
  };
};

async function openNeuro(query: string): Promise<unknown> {
  return fetchJson("https://openneuro.org/crn/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
    timeoutMs: 10000,
  });
}

function openNeuroHit(node: OpenNeuroNode, score: number): DatasetHit {
  const id = node.id || "";
  const snap = node.latestSnapshot;
  return hit({
    id,
    source: "openneuro",
    title: snap?.description?.Name || node.name || id,
    description: clip(
      [snap?.summary?.modalities?.join(", "), node.name].filter(Boolean).join(" · ") || "OpenNeuro dataset",
    ),
    url: `https://openneuro.org/datasets/${id}`,
    author: "OpenNeuro",
    license: snap?.description?.License,
    tags: (snap?.summary?.modalities || []).slice(0, 6),
    updated: node.created,
    score,
  });
}

export async function searchOpenNeuro(query: string, limit: number): Promise<DatasetHit[]> {
  const keyword = (query || "mri").replace(/[^a-zA-Z0-9 _-]/g, " ").trim() || "mri";
  const data = (await openNeuro(
    `query { advancedSearch(first: ${Math.min(limit * 2, 20)}, allDatasets: true, query: {keywords: ["${keyword}"]}) { edges { node { id name public created latestSnapshot { description { Name License DatasetDOI } summary { modalities } } } } } }`,
  )) as { data?: { advancedSearch?: { edges?: { node?: OpenNeuroNode | null }[] } } };
  return (data.data?.advancedSearch?.edges || [])
    .map((edge) => edge?.node)
    .filter((node): node is OpenNeuroNode => Boolean(node?.id && node.public !== false))
    .slice(0, limit)
    .map((node, i) => openNeuroHit(node, 53 - i));
}

export async function getOpenNeuro(id: string): Promise<DatasetDetail> {
  const data = (await openNeuro(
    `query { dataset(id: "${id.replace(/[^a-zA-Z0-9._-]/g, "")}") { id name public created latestSnapshot { tag description { Name License DatasetDOI } summary { modalities subjects } } } }`,
  )) as { data?: { dataset?: OpenNeuroNode & { latestSnapshot?: { tag?: string; summary?: { subjects?: number; modalities?: string[] } } } } };
  const node = data.data?.dataset;
  if (!node?.id) throw new Error("OpenNeuro dataset not found");
  const base = openNeuroHit(node, 100);
  const doi = node.latestSnapshot?.description?.DatasetDOI;
  return {
    ...base,
    description: clip(
      `${base.title}. ${node.latestSnapshot?.summary?.modalities?.join(", ") || "Neuroimaging"} dataset on OpenNeuro.`,
      1200,
    ),
    homepage: base.url,
    extra: {
      DOI: doi || "—",
      Snapshot: node.latestSnapshot?.tag || "—",
      Subjects: node.latestSnapshot?.summary?.subjects != null ? String(node.latestSnapshot.summary.subjects) : "—",
    },
  };
}
