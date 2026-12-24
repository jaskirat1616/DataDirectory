import { NextResponse } from "next/server";
import { getStats } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  const stats = await getStats();
  return NextResponse.json(stats);
}
