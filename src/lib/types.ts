export const SOURCE_IDS = [
  "huggingface",
  "kaggle",
  "datagov",
  "zenodo",
  "openml",
  "uci",
  "figshare",
  "europa",
  "aws",
  "github",
  "landmark",
] as const;

export type SourceId = (typeof SOURCE_IDS)[number];

export type DatasetHit = {
  id: string;
  source: SourceId;
  sourceLabel: string;
  title: string;
  description: string;
  url: string;
  detailPath: string;
  author?: string;
  license?: string;
  downloads?: number;
  likes?: number;
  tags: string[];
  domain?: string;
  updated?: string;
  score: number;
};

export type DatasetDetail = DatasetHit & {
  homepage?: string;
  downloadUrl?: string;
  files?: { name: string; url?: string; size?: number }[];
  extra?: Record<string, string>;
  preview?: {
    columns: string[];
    rows: string[][];
  };
};

export type SourceStatus = {
  id: SourceId;
  label: string;
  ok: boolean;
  count: number;
  error?: string;
};

export type SearchResponse = {
  query: string;
  domain: string;
  source: string;
  total: number;
  results: DatasetHit[];
  sources: SourceStatus[];
  tookMs: number;
};

export const SOURCE_LABELS: Record<SourceId, string> = {
  huggingface: "Hugging Face",
  kaggle: "Kaggle",
  datagov: "Data.gov",
  zenodo: "Zenodo",
  openml: "OpenML",
  uci: "UCI",
  figshare: "Figshare",
  europa: "data.europa.eu",
  aws: "AWS Open Data",
  github: "GitHub",
  landmark: "Landmark",
};
