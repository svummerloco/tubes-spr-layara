import type { Movie } from "./types";

/** Format angka gaya Indonesia seperti di desain: "★ 4,2". */
export function rating(n: number, digits = 1): string {
  return n.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function movieTitle(m: Pick<Movie, "title" | "item_id">): string {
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

/**
 * Ganti ukuran gambar TMDB (w342 -> w154 dst.). Poster dekoratif yang di-blur/diburamkan cukup memakai
 * ukuran kecil: unduhan dan decode jauh lebih ringan, dan bedanya tidak terlihat.
 */
export function tmdbSize(url: string | null | undefined, size: "w154" | "w185" | "w342" | "w780" | "w1280"): string | null {
  return url ? url.replace(/\/t\/p\/w\d+\//, `/t/p/${size}/`) : null;
}

/** 135 -> "2 j 15 m" seperti meta di desain. */
export function runtime(min: number | null | undefined): string | null {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} j${m ? ` ${m} m` : ""}` : `${m} m`;
}

/** "2026-12-17T06:01:57+00:00" -> "17 Des 2026". */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
