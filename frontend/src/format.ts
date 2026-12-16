import type { Movie } from "./types";

/** Format angka gaya Indonesia seperti di desain: "★ 4,2". */
export function rating(n: number, digits = 1): string {
  return n.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function movieTitle(m: Movie): string {
  return m.title?.trim() || `Film #${m.item_id}`;
}

/** Gabungkan bagian meta dengan " · " (pemisah yang dipakai di desain), abaikan yang kosong. */
export function joinMeta(...parts: Array<string | null | undefined | false>): string {
  return parts.filter(Boolean).join(" · ");
}

/** 100004 -> "100.004" (pemisah ribuan Indonesia). */
export function thousands(n: number): string {
  return n.toLocaleString("id-ID");
}
