import { cached, fetchJson } from "./http";
import { LANDMARKS } from "./landmarks";
import { SOURCE_IDS } from "./types";

export type CatalogStats = {
  huggingface: number | null;
  zenodo: number | null;
  uci: number | null;
  aws: number | null;
  europa: number | null;
  datacite: number | null;
  gbifDatasets: number | null;
  gbifRecords: number | null;
  uk: number | null;
  nasa: number | null;
  ncbi: number | null;
  dryad: number | null;
  cern: number | null;
  canada: number | null;
  australia: number | null;
  hdx: number | null;
  france: number | null;
  nyc: number | null;
  ireland: number | null;
  landmarks: number;
  sources: number;
};

async function countHuggingFace(): Promise<number | null> {
  try {
    const html = await fetch("https://www.theaimeters.com/how-many-ai-datasets-are-there", {
      headers: { "User-Agent": "DataDirectory/1.0" },
      cache: "no-store",
    }).then((res) => res.text());
    const match =
      html.match(/Public source count[\s\S]{0,80}?([\d,]+)\s*datasets/i) ||
      html.match(/([\d,]{6,})\s*datasets/i);
    if (!match) return null;
    const n = Number(match[1].replace(/,/g, ""));
    return Number.isFinite(n) && n > 100_000 ? n : null;
  } catch {
    return null;
  }
}

async function countNasa(): Promise<number | null> {
  try {
    const res = await fetch("https://cmr.earthdata.nasa.gov/search/collections.json?page_size=1", {
      headers: { "User-Agent": "DataDirectory/1.0", Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const hits = Number(res.headers.get("cmr-hits"));
    return Number.isFinite(hits) && hits > 0 ? hits : null;
  } catch {
    return null;
  }
}

export async function getStats(): Promise<CatalogStats> {
  return cached("catalog-stats-v6", 1000 * 60 * 15, async () => {
    const [huggingface, zenodo, uci, aws, europa, datacite, gbifDatasets, gbifRecords, uk, nasa, ncbi, dryad, cern, canada, australia, hdx, france, nyc, ireland] = await Promise.all([
      countHuggingFace(),
      fetchJson<{ hits?: { total?: number | { value?: number } } }>(
        "https://zenodo.org/api/records?size=1&type=dataset",
      )
        .then((data) => {
          const total = data.hits?.total;
          if (typeof total === "number") return total;
          if (total && typeof total === "object" && typeof total.value === "number") return total.value;
          return null;
        })
        .catch(() => null),
      fetchJson<{ data?: unknown[] }>("https://archive.ics.uci.edu/api/datasets/list")
        .then((data) => data.data?.length ?? null)
        .catch(() => null),
      fetchJson<{ tree?: { path: string }[] }>(
        "https://api.github.com/repos/awslabs/open-data-registry/git/trees/main?recursive=1",
      )
        .then((data) => (data.tree || []).filter((item) => item.path.startsWith("datasets/") && item.path.endsWith(".yaml")).length)
        .catch(() => null),
      fetchJson<{ result?: { count?: number } }>(
        "https://data.europa.eu/api/hub/search/search?q=data&limit=1&filter=dataset",
      )
        .then((data) => data.result?.count ?? null)
        .catch(() => null),
      fetchJson<{ meta?: { total?: number } }>(
        "https://api.datacite.org/dois?resource-type-id=dataset&page%5Bsize%5D=0",
        { timeoutMs: 35000 },
      )
        .then((data) => data.meta?.total ?? null)
        .catch(() =>
          fetchJson<{ meta?: { total?: number } }>(
            "https://api.datacite.org/dois?resource-type-id=dataset&page%5Bsize%5D=1",
            { timeoutMs: 15000 },
          )
            .then((data) => data.meta?.total ?? null)
            .catch(() => null),
        ),
      fetchJson<{ count?: number }>("https://api.gbif.org/v1/dataset/search?limit=0")
        .then((data) => data.count ?? null)
        .catch(() => null),
      fetchJson<{ count?: number }>("https://api.gbif.org/v1/occurrence/search?limit=0")
        .then((data) => data.count ?? null)
        .catch(() => null),
      fetchJson<{ result?: { count?: number } }>(
        "https://ckan.publishing.service.gov.uk/api/3/action/package_search?rows=0",
      )
        .then((data) => data.result?.count ?? null)
        .catch(() => null),
      countNasa(),
      fetchJson<{ esearchresult?: { count?: string } }>(
        "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=gds&term=gse%5BETYP%5D&retmode=json&retmax=0",
      )
        .then((data) => {
          const n = Number(data.esearchresult?.count);
          return Number.isFinite(n) ? n : null;
        })
        .catch(() => null),
      fetchJson<{ total?: number }>("https://datadryad.org/api/v2/datasets?per_page=1")
        .then((data) => data.total ?? null)
        .catch(() => null),
      fetchJson<{ hits?: { total?: number | { value?: number } } }>("https://opendata.cern.ch/api/records/?size=1")
        .then((data) => {
          const total = data.hits?.total;
          if (typeof total === "number") return total;
          if (total && typeof total === "object" && typeof total.value === "number") return total.value;
          return null;
        })
        .catch(() => null),
      fetchJson<{ result?: { count?: number } }>("https://open.canada.ca/data/api/action/package_search?rows=0")
        .then((data) => data.result?.count ?? null)
        .catch(() => null),
      fetchJson<{ result?: { count?: number } }>("https://data.gov.au/data/api/3/action/package_search?rows=0")
        .then((data) => data.result?.count ?? null)
        .catch(() => null),
      fetchJson<{ result?: { count?: number } }>("https://data.humdata.org/api/3/action/package_search?rows=0")
        .then((data) => data.result?.count ?? null)
        .catch(() => null),
      fetchJson<{ total?: number }>("https://www.data.gouv.fr/api/1/datasets/?page_size=1")
        .then((data) => data.total ?? null)
        .catch(() => null),
      fetchJson<{ resultSetSize?: number }>("https://api.us.socrata.com/api/catalog/v1?domains=data.cityofnewyork.us&only=dataset&limit=1")
        .then((data) => data.resultSetSize ?? null)
        .catch(() => null),
      fetchJson<{ result?: { count?: number } }>("https://data.gov.ie/api/3/action/package_search?rows=0")
        .then((data) => data.result?.count ?? null)
        .catch(() => null),
    ]);

    return {
      huggingface,
      zenodo,
      uci,
      aws,
      europa,
      datacite,
      gbifDatasets,
      gbifRecords,
      uk,
      nasa,
      ncbi,
      dryad,
      cern,
      canada,
      australia,
      hdx,
      france,
      nyc,
      ireland,
      landmarks: LANDMARKS.length,
      sources: SOURCE_IDS.length,
    };
  });
}
