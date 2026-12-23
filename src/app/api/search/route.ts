import { NextRequest, NextResponse } from "next/server";
import { searchDatasets } from "@/lib/search";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  try {
    const data = await searchDatasets({
      query: searchParams.get("q") || "",
      domain: searchParams.get("domain") || "",
      source: searchParams.get("source") || "all",
      limit: Number(searchParams.get("limit") || 24),
    });
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Search failed" },
      { status: 500 },
    );
  }
}
