import { NextRequest, NextResponse } from "next/server";
import { getDataset } from "@/lib/search";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const source = req.nextUrl.searchParams.get("source") || "";
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!source || !id) {
    return NextResponse.json({ error: "source and id are required" }, { status: 400 });
  }
  try {
    const data = await getDataset(source, id);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Lookup failed" },
      { status: 404 },
    );
  }
}
