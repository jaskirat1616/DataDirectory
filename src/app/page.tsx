import { Home } from "@/components/Home";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <Home initial={typeof q === "string" ? q : ""} key={String(q)} />;
}
