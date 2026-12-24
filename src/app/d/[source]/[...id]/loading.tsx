import { Topbar } from "@/components/Topbar";

export default function Loading() {
  return <>
    <Topbar ctaHref="/#browse" ctaLabel="Browse datasets" />
    <div className="mx-auto max-w-6xl space-y-8 px-6 pt-32" role="status">
      <p className="text-neutral-500">Loading dataset…</p>
      <div className="grid gap-8 md:grid-cols-[2fr_1fr]">
        <div className="skeleton-card"/><div className="skeleton-card"/>
      </div>
      <div className="skeleton-card h-72"/>
    </div>
  </>;
}
