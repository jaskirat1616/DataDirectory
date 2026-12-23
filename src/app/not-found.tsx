import { SiteFooter } from "@/components/SiteFooter";
import { Topbar } from "@/components/Topbar";
import { InkPill } from "@/components/Pills";

export default function NotFound() {
  return (
    <div className="stage">
      <Topbar ctaHref="/" ctaLabel="Catalog" />
      <main className="white-sheet">
        <section className="mx-auto max-w-xl px-6 pb-24 pt-[calc(var(--topbar)+80px)] text-center">
          <h1 className="display text-[clamp(36px,6vw,64px)]">No dataset here.</h1>
          <p className="lede mt-5">The source did not return that record. Search again from the catalog.</p>
          <div className="mt-8">
            <InkPill href="/" className="h-[48px] px-6 text-[15px] font-medium">Back to search</InkPill>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
