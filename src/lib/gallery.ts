import { cached, fetchJson } from "./http";
import { detailPath } from "./text";

export type GalleryItem = {
  src: string;
  alt: string;
  title: string;
  href: string;
  source: string;
};

const VISION_SETS = [
  { id: "ylecun/mnist", title: "MNIST" },
  { id: "zalando-datasets/fashion_mnist", title: "Fashion-MNIST" },
  { id: "uoft-cs/cifar10", title: "CIFAR-10" },
  { id: "scikit-learn/iris", title: "Iris" },
];

type HfRows = {
  features?: { name: string; type?: { _type?: string; names?: string[] } }[];
  rows?: { row: Record<string, unknown> }[];
};

function imageSrc(value: unknown): string | undefined {
  if (value && typeof value === "object" && "src" in value && typeof (value as { src?: unknown }).src === "string") {
    return (value as { src: string }).src;
  }
  return undefined;
}

async function visionItems(): Promise<GalleryItem[]> {
  const groups = await Promise.all(
    VISION_SETS.filter((item) => item.id !== "scikit-learn/iris").map(async (dataset) => {
      try {
        const splits = await fetchJson<{ splits?: { config: string; split: string }[] }>(
          `https://datasets-server.huggingface.co/splits?dataset=${encodeURIComponent(dataset.id)}`,
          { timeoutMs: 7000 },
        );
        const first = splits.splits?.[0];
        if (!first) return [];
        const rows = await fetchJson<HfRows>(
          `https://datasets-server.huggingface.co/rows?dataset=${encodeURIComponent(dataset.id)}&config=${encodeURIComponent(first.config)}&split=${encodeURIComponent(first.split)}&offset=0&length=6`,
          { timeoutMs: 8000 },
        );
        const imageFeature = rows.features?.find((feature) => feature.type?._type === "Image");
        const labelFeature = rows.features?.find((feature) => feature.type?._type === "ClassLabel");
        if (!imageFeature) return [];
        return (rows.rows || []).flatMap((item) => {
          const src = imageSrc(item.row?.[imageFeature.name]);
          if (!src) return [];
          const rawLabel = labelFeature ? item.row?.[labelFeature.name] : undefined;
          const label =
            typeof rawLabel === "number" ? labelFeature?.type?.names?.[rawLabel] || String(rawLabel) : undefined;
          return [{
            src,
            alt: label ? `${dataset.title} · ${label}` : dataset.title,
            title: dataset.title,
            href: detailPath("huggingface", dataset.id),
            source: "Hugging Face",
          }];
        });
      } catch {
        return [];
      }
    }),
  );
  return groups.flat();
}

async function gbifItems(): Promise<GalleryItem[]> {
  try {
    const data = await fetchJson<{
      results?: {
        datasetKey?: string;
        scientificName?: string;
        media?: { identifier?: string; type?: string }[];
      }[];
    }>("https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&limit=12", { timeoutMs: 8000 });
    const items: GalleryItem[] = [];
    for (const row of data.results || []) {
      const src = row.media?.find((media) => {
        const url = media.identifier || "";
        return /^https?:\/\//.test(url) && !/spectrogram/i.test(url) && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url);
      })?.identifier;
      if (!src || !row.datasetKey || items.some((item) => item.src === src)) continue;
      items.push({
        src,
        alt: row.scientificName || "GBIF image",
        title: row.scientificName || "GBIF",
        href: detailPath("gbif", row.datasetKey),
        source: "GBIF",
      });
      if (items.length >= 6) break;
    }
    return items;
  } catch {
    return [];
  }
}

export async function getGallery(): Promise<GalleryItem[]> {
  return cached("gallery-v1", 1000 * 60 * 10, async () => {
    const [vision, gbif] = await Promise.all([visionItems(), gbifItems()]);
    const mixed: GalleryItem[] = [];
    const max = Math.max(vision.length, gbif.length);
    for (let i = 0; i < max; i += 1) {
      if (vision[i]) mixed.push(vision[i]);
      if (gbif[i]) mixed.push(gbif[i]);
    }
    return mixed.slice(0, 18);
  });
}
