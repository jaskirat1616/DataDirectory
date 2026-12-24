import { getDomain } from "./domains";
import { searchLandmarks, getLandmark } from "./landmarks";
import { getSourceDetail, searchSource } from "./sources";
import { detailPath } from "./text";
import type { DatasetDetail, DatasetHit, SearchResponse, SourceId, SourceStatus } from "./types";
import { SOURCE_IDS, SOURCE_LABELS } from "./types";

const LIVE_SOURCES = SOURCE_IDS.filter((id) => id !== "landmark");

function rank(hit: DatasetHit, query: string): number {
  const q = query.trim().toLowerCase();
  let score = hit.score;
  if (!q) {
    if (hit.downloads) score += Math.log10(hit.downloads + 1) * 4;
    if (hit.likes) score += Math.log10(hit.likes + 1) * 2;
    return score;
  }
  const title = hit.title.toLowerCase();
  if (title === q) score += 80;
  else if (title.startsWith(q)) score += 40;
  else if (title.includes(q)) score += 22;
  const hay = `${hit.description} ${hit.tags.join(" ")} ${hit.author || ""}`.toLowerCase();
  if (hay.includes(q)) score += 8;
  if (hit.downloads) score += Math.log10(hit.downloads + 1);
  return score;
}

function dedupe(hits: DatasetHit[]): DatasetHit[] {
  const seen = new Set<string>();
  const out: DatasetHit[] = [];
  for (const hit of hits) {
    const key = `${hit.source}:${hit.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(hit);
  }
  return out;
}

export async function searchDatasets(opts: {
  query?: string;
  domain?: string;
  source?: string;
  limit?: number;
}): Promise<SearchResponse> {
  const started = Date.now();
  const query = (opts.query || "").trim();
  const domain = opts.domain && opts.domain !== "all" ? opts.domain : "";
  const source = opts.source && opts.source !== "all" ? opts.source : "all";
  const limit = Math.min(Math.max(opts.limit || 24, 1), 60);
  const perSource = source === "all" ? Math.max(6, Math.ceil(limit / 2)) : limit;
  const dataciteTimeout = source === "all" ? 4500 : 20000;

  const domainInfo = getDomain(domain);
  const landmarkQuery = query || domainInfo?.query || "";
  const landmarks =
    source === "all" || source === "landmark"
      ? searchLandmarks(query ? query : "", domain || undefined).slice(0, query || domain ? 12 : 18)
      : [];

  const targets = (source === "all" ? LIVE_SOURCES : LIVE_SOURCES.filter((id) => id === source)) as SourceId[];

  const settled = await Promise.all(
    targets.map(async (id) => {
      try {
        const results = await searchSource(id, query, domain || undefined, perSource, id === "datacite" ? dataciteTimeout : undefined);
        const status: SourceStatus = { id, label: SOURCE_LABELS[id], ok: true, count: results.length };
        return { status, results };
      } catch (error) {
        const status: SourceStatus = {
          id,
          label: SOURCE_LABELS[id],
          ok: false,
          count: 0,
          error: error instanceof Error ? error.message : "Source failed",
        };
        return { status, results: [] as DatasetHit[] };
      }
    }),
  );

  const sources: SourceStatus[] = [
    ...(source === "all" || source === "landmark" ? [{
      id: "landmark" as const,
      label: SOURCE_LABELS.landmark,
      ok: true,
      count: landmarks.length,
    }] : []),
    ...settled.map((item) => item.status),
  ];

  let results = dedupe([...landmarks, ...settled.flatMap((item) => item.results)]);
  if (domain && source !== "landmark") {
    results = results.filter((hit) => {
      if (hit.source === "landmark") return hit.domain === domain;
      if (hit.source === "huggingface" && domainInfo?.hfFilter) return true;
      if (!query && landmarkQuery) return true;
      const hay = `${hit.title} ${hit.description} ${hit.tags.join(" ")} ${hit.domain || ""}`.toLowerCase();
      return domainInfo ? hay.includes(domain) || domainInfo.query.split(" ").some((token) => hay.includes(token)) : true;
    });
  }

  results = results
    .map((hit) => ({ ...hit, score: rank(hit, query) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  // If a domain filter wiped live results, keep the unfiltered live hits rather than an empty page.
  if (results.length === 0) {
    results = dedupe([...landmarks, ...settled.flatMap((item) => item.results)])
      .map((hit) => ({ ...hit, score: rank(hit, query) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  return {
    query,
    domain,
    source,
    total: results.length,
    results,
    sources,
    tookMs: Date.now() - started,
  };
}

export async function getDataset(source: string, id: string): Promise<DatasetDetail> {
  if (source === "landmark") {
    const item = getLandmark(id);
    if (!item) throw new Error("Landmark dataset not found");
    if (item.linkedSource && item.linkedId) {
      try {
        const linked = await getSourceDetail(item.linkedSource as SourceId, item.linkedId);
        return {
          ...linked,
          title: item.title,
          description: linked.description || item.description,
          extra: { ...(linked.extra || {}), Canonical: item.url },
        };
      } catch {
        // show the landmark record if the linked catalog is unavailable
      }
    }
    return {
      id: item.id,
      source: "landmark",
      sourceLabel: SOURCE_LABELS.landmark,
      title: item.title,
      description: item.description,
      url: item.url,
      detailPath: detailPath("landmark", item.id),
      author: item.author,
      license: item.license,
      tags: item.tags,
      domain: item.domain,
      score: 100,
      homepage: item.url,
    };
  }
  if (!SOURCE_IDS.includes(source as SourceId)) throw new Error("Unknown source");
  return getSourceDetail(source as SourceId, id);
}
