import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/SiteFooter";
import { Topbar } from "@/components/Topbar";
import { GlassPill, InkPill } from "@/components/Pills";
import { getDataset } from "@/lib/search";
import { formatCount } from "@/lib/text";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function DatasetPage({
  params,
}: {
  params: Promise<{ source: string; id: string[] }>;
}) {
  const { source, id } = await params;
  const datasetId = id.map((part) => decodeURIComponent(part)).join("/");
  let dataset;
  try {
    dataset = await getDataset(source, datasetId);
  } catch {
    notFound();
  }

  return (
    <div className="stage">
      <Topbar ctaHref="/" ctaLabel="Catalog" />
      <main className="white-sheet">
        <article className="mx-auto max-w-3xl px-6 pb-8 pt-[calc(var(--topbar)+env(safe-area-inset-top,0px)+56px)] sm:px-8">
          <p className="text-[15px] tracking-[-0.16px] text-black/35">
            {dataset.sourceLabel}
            {dataset.author ? ` · ${dataset.author}` : ""}
            {dataset.license ? ` · ${dataset.license}` : ""}
          </p>
          <h1 className="display mt-4 text-[clamp(36px,6vw,64px)]">{dataset.title}</h1>
          <p className="lede mt-5 whitespace-pre-wrap">{dataset.description}</p>

          {dataset.tags.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-2">
              {dataset.tags.map((tag) => (
                <span key={tag} className="chip text-[14px]">{tag}</span>
              ))}
            </div>
          )}

          <div className="mt-10 flex flex-wrap gap-3">
            <InkPill href={dataset.url} target="_blank" rel="noopener noreferrer" className="h-[48px] px-6 text-[15px] font-medium">
              Open source page
            </InkPill>
            {dataset.downloadUrl && (
              <GlassPill href={dataset.downloadUrl} target="_blank" rel="noopener noreferrer" className="h-[48px] px-6 text-[15px] font-medium">
                Download
              </GlassPill>
            )}
            <GlassPill href="/" className="h-[48px] px-6 text-[15px] font-medium">
              Back to search
            </GlassPill>
          </div>

          <dl className="mt-12 grid gap-4 sm:grid-cols-3">
            <Meta label="Downloads" value={formatCount(dataset.downloads)} />
            <Meta label="Likes" value={formatCount(dataset.likes)} />
            <Meta label="Updated" value={dataset.updated ? dataset.updated.slice(0, 10) : "—"} />
          </dl>

          {dataset.extra && (
            <div className="mt-8 rounded-[32px] bg-[#f2f2f2] p-7">
              {Object.entries(dataset.extra).map(([key, value]) => (
                <p key={key} className="text-[15px] text-black/55">
                  <span className="text-black/35">{key}</span> {value}
                </p>
              ))}
            </div>
          )}

          {dataset.preview && dataset.preview.columns.length > 0 && (
            <div className="mt-8 overflow-x-auto rounded-[28px] border border-black/8">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f7f7f7]">
                    {dataset.preview.columns.map((col) => (
                      <th key={col} className="px-4 py-3 font-medium">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {dataset.preview.rows.map((row, i) => (
                    <tr key={i} className="border-t border-black/6">
                      {row.map((cell, j) => (
                        <td key={j} className="px-4 py-3 text-black/60">
                          {cell.startsWith("http") && (cell.includes("/assets/") || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(cell)) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={cell} alt="" className="h-12 w-12 rounded-md bg-[#f2f2f2] object-cover" />
                          ) : (
                            cell
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {dataset.files && dataset.files.length > 0 && (
            <div className="mt-8">
              <h2 className="text-[22px] font-medium tracking-[-0.22px]">Files</h2>
              <ul className="mt-4 space-y-2 text-[14px] text-black/55">
                {dataset.files.map((file) => (
                  <li key={file.name}>
                    {file.url ? (
                      <a href={file.url} target="_blank" rel="noopener noreferrer" className="underline decoration-black/20">
                        {file.name}
                      </a>
                    ) : (
                      file.name
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[24px] bg-[#f7f7f7] px-5 py-4">
      <dt className="text-[13px] text-black/35">{label}</dt>
      <dd className="mt-1 text-[20px] tracking-[-0.03em]">{value}</dd>
    </div>
  );
}
