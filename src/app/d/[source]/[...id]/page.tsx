import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/SiteFooter";
import { Topbar } from "@/components/Topbar";
import { GlassPill, InkPill } from "@/components/Pills";
import { CopyButton, RecordTools, Summary } from "@/components/RecordTools";
import { RecordCard } from "@/components/RecordCard";
import { getDataset } from "@/lib/search";
import { LANDMARKS } from "@/lib/landmarks";
import { formatCount } from "@/lib/text";
import "./record.css";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function DatasetPage({ params }: {
  params: Promise<{ source: string; id: string[] }>;
}) {
  const { source, id } = await params;
  let dataset;
  try {
    dataset = await getDataset(source, id.map(decodeURIComponent).join("/"));
  } catch {
    notFound();
  }

  const { title, author, domain, sourceLabel, description, url, downloadUrl, files, extra, updated, tags } = dataset;
  const visuals = [...(dataset.visuals || []), ...(files || []).flatMap(file =>
    file.url && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(file.url) ? [{ src: file.url, alt: file.name }] : [])]
    .filter((item, i, all) => /^https?:\/\//i.test(item.src) && all.findIndex(v => v.src === item.src) === i);
  const date = updated && !isNaN(Date.parse(updated))
    ? new Date(updated).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" }) : updated;
  const facts = [
    ["Publisher", author || sourceLabel],
    ["Instances", extra?.Instances], ["Features", extra?.Features], ["Indicators", extra?.Indicators],
    ["Downloads", formatCount(dataset.downloads)], ["Likes", formatCount(dataset.likes)],
    ["Updated", date], ["License", dataset.license],
    ["Files listed", files?.length ? String(files.length) : undefined], ["Domain", domain],
  ].filter(([, value]) => value && value !== "—").slice(0, 4);

  const related = LANDMARKS.filter(item =>
    item.title.toLowerCase() !== title.toLowerCase() && item.url !== url &&
    (item.domain === domain?.toLowerCase() || item.tags.some(tag => tags.includes(tag))))
    .sort((a,b) => Number(b.domain === domain?.toLowerCase()) - Number(a.domain === domain?.toLowerCase())).slice(0, 3);
  const search = `/?q=${encodeURIComponent(tags[0] || title)}#browse`;

  return (
    <div className="stage">
      <title>{title + " · DataDirectory"}</title>
      <Topbar ctaHref="/#browse" ctaLabel="Browse datasets" />
      <main className="white-sheet">
        <article className="record">
          <nav className="flex items-center gap-3 text-sm text-neutral-500">
            <Link href="/#browse" className="underlink">← Catalog</Link><span>/</span>{sourceLabel}
          </nav>
          <header className="record-head">
            <div>
              <h1 className="display">{title}</h1>
              {description && <Summary text={description} />}
              <div className="record-actions">
                <InkPill href={url} target="_blank" rel="noopener noreferrer">Open source <span aria-hidden>↗</span></InkPill>
                {downloadUrl && <GlassPill href={downloadUrl} target="_blank" rel="noopener noreferrer">Download ↓</GlassPill>}
                <CopyButton label="Copy link" />
              </div>
            </div>
            <RecordCard source={sourceLabel} id={dataset.id} />
          </header>
          <dl className="record-facts">
            {facts.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          <RecordTools dataset={dataset} />
          {visuals.length > 0 && (
            <section className="mt-12">
              <h2>Sample images</h2>
              <div className="visual-grid mt-5">
                {visuals.slice(0, 12).map((visual, index) => (
                  <a key={visual.src} href={visual.src} target="_blank" rel="noopener noreferrer" className={index === 0 ? "visual-card visual-card-hero" : "visual-card"}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img loading="lazy" src={visual.src} alt={visual.alt} />
                  </a>
                ))}
              </div>
            </section>
          )}
          <section className="mt-14">
            {related.length > 0 && <>
              <h2>Related datasets</h2>
              <div className="my-5 grid gap-4 md:grid-cols-3">
                {related.map(item => <a className="info-card" key={item.id} href={`/d/landmark/${item.id}`}>
                  <h3 className="text-xl font-medium">{item.title} ↗</h3>
                  <p className="mt-2 text-sm text-neutral-600">{item.description}</p>
                </a>)}
              </div>
            </>}
            <a href={search} className="underlink">Search similar datasets →</a>
          </section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
