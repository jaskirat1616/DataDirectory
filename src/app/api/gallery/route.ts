import { NextResponse } from "next/server";
import { getGallery } from "@/lib/gallery";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET() {
  const items = await getGallery();
  return NextResponse.json({ items });
}
