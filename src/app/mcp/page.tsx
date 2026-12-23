import { SiteFooter } from "@/components/SiteFooter";
import { Topbar, GITHUB } from "@/components/Topbar";
import { GlassPill, InkPill } from "@/components/Pills";

export default function McpPage() {
  return (
    <div className="stage">
      <Topbar ctaHref="/" ctaLabel="Catalog" />
      <main className="white-sheet">
        <article className="mx-auto max-w-3xl px-6 pb-16 pt-[calc(var(--topbar)+env(safe-area-inset-top,0px)+56px)] sm:px-8">
          <p className="text-[15px] tracking-[-0.16px] text-black/35">MCP</p>
          <h1 className="display mt-4 text-[clamp(36px,6vw,64px)]">Search datasets from an agent.</h1>
          <p className="lede mt-5">
            The DataDirectory MCP server uses the same live catalog search as the website. Tools return titles, sources, licenses, and the original dataset URL.
          </p>

          <div className="mt-10 rounded-[32px] bg-[#f2f2f2] p-7">
            <h2 className="text-[22px] font-medium tracking-[-0.22px]">Run locally</h2>
            <pre className="mt-4 overflow-x-auto text-[13px] leading-relaxed text-black/60">{`git clone ${GITHUB}.git
cd DataDirectory
npm install
npm run mcp`}</pre>
          </div>

          <div className="mt-4 rounded-[32px] bg-[#f2f2f2] p-7">
            <h2 className="text-[22px] font-medium tracking-[-0.22px]">Grok config</h2>
            <pre className="mt-4 overflow-x-auto text-[13px] leading-relaxed text-black/60">{`[mcp_servers.datadirectory]
command = "npx"
args = ["tsx", "/absolute/path/to/DataDirectory/mcp/server.ts"]
enabled = true`}</pre>
          </div>

          <div className="mt-8 space-y-4 text-[16px] leading-relaxed text-black/55">
            <p><strong className="font-medium text-black">search_datasets</strong> — query, optional domain and source.</p>
            <p><strong className="font-medium text-black">get_dataset</strong> — source plus dataset id.</p>
            <p><strong className="font-medium text-black">list_sources</strong> — catalogs the server can search.</p>
            <p><strong className="font-medium text-black">list_domains</strong> — domain filters used by the site.</p>
          </div>

          <div className="mt-10 flex flex-wrap gap-3">
            <InkPill href="/" className="h-[48px] px-6 text-[15px] font-medium">Open the catalog</InkPill>
            <GlassPill href={GITHUB} target="_blank" rel="noopener noreferrer" className="h-[48px] px-6 text-[15px] font-medium">
              GitHub
            </GlassPill>
          </div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
