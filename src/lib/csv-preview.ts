import { parse } from "csv-parse/sync";
import { clip } from "./text";

// Keep previews bounded even when a host ignores the Range header.
export async function uciPreview(url: string) {
  if (new URL(url).origin !== "https://archive.ics.uci.edu") return;
  const response = await fetch(url, {
    headers: { Range: "bytes=0-65535" }, signal: AbortSignal.timeout(4500), cache: "no-store",
  });
  if (!response.ok || !response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  try {
    while (text.length < 65536) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
  const [header, ...rows]: string[][] = parse(text, { bom: true, skip_empty_lines: true, to: 37 });
  if (!rows.length || header.length < 2) return;
  return {
    columns: header.slice(0, 16),
    rows: rows.map(row => row.slice(0, 16).map(cell => clip(cell, 240))),
  };
}
