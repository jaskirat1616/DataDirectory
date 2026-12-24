import { SOURCE_IDS, SOURCE_LABELS } from "@/lib/types";

export function SourceMarquee() {
  const labels = SOURCE_IDS.map((id) => SOURCE_LABELS[id]);
  const loop = [...labels, ...labels];
  return (
    <div className="source-marquee" aria-label="Catalogs searched">
      <div className="source-marquee-track">
        {loop.map((label, index) => (
          <span key={`${label}-${index}`} className="source-pill">{label}</span>
        ))}
      </div>
    </div>
  );
}
