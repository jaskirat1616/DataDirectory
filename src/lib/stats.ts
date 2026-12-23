import { cached, fetchJson } from "./http";
import { LANDMARKS } from "./landmarks";

export type CatalogStats = {
  huggingface: number | null;
  zenodo: number | null;
  uci: number | null;
  aws: number | null;
  europa: number | null;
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

export async function getStats(): Promise<CatalogStats> {
  return cached("catalog-stats-v2", 1000 * 60 * 15, async () => {
    const [huggingface, zenodo, uci, aws, europa] = await Promise.all([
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
    ]);

    return {
      huggingface,
      zenodo,
      uci,
      aws,
      europa,
      landmarks: LANDMARKS.length,
      sources: 11,
    };
  });
}
