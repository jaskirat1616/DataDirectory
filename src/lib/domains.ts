export type Domain = {
  id: string;
  label: string;
  query: string;
  hfFilter?: string;
};

export const DOMAINS: Domain[] = [
  { id: "language", label: "Language", query: "text language nlp", hfFilter: "modality:text" },
  { id: "vision", label: "Vision", query: "image vision", hfFilter: "modality:image" },
  { id: "audio", label: "Audio", query: "audio speech", hfFilter: "modality:audio" },
  { id: "tabular", label: "Tabular", query: "tabular csv", hfFilter: "modality:tabular" },
  { id: "video", label: "Video", query: "video", hfFilter: "modality:video" },
  { id: "multimodal", label: "Multimodal", query: "multimodal", hfFilter: "modality:document" },
  { id: "robotics", label: "Robotics", query: "robotics", hfFilter: "robotics" },
  { id: "biology", label: "Biology", query: "biology genomics protein" },
  { id: "medicine", label: "Medicine", query: "medical health clinical" },
  { id: "climate", label: "Climate", query: "climate weather" },
  { id: "government", label: "Government", query: "government census" },
  { id: "finance", label: "Finance", query: "finance economics" },
  { id: "geospatial", label: "Geospatial", query: "geospatial gis satellite" },
  { id: "code", label: "Code", query: "code programming", hfFilter: "modality:text" },
  { id: "science", label: "Science", query: "science physics chemistry" },
  { id: "education", label: "Education", query: "education" },
  { id: "timeseries", label: "Time series", query: "time series", hfFilter: "modality:timeseries" },
  { id: "3d", label: "3D", query: "3d point cloud", hfFilter: "modality:3d" },
];

export function getDomain(id: string | null | undefined): Domain | undefined {
  if (!id || id === "all") return undefined;
  return DOMAINS.find((d) => d.id === id);
}
