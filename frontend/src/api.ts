import type { RecommendationResponse, ShowcaseResponse, UsersMeta } from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * Respons yang berhasil disimpan per URL selama tab terbuka: data dataset tidak berubah, jadi kembali ke
 * landing page atau memilih user yang sama tidak memicu request (dan pencarian TMDB) ulang.
 */
const cache = new Map<string, unknown>();

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (cache.has(path)) return cache.get(path) as T;
  const res = await fetch(path, { signal, headers: { accept: "application/json" } });
  if (!res.ok) {
    let detail = `Permintaan gagal (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      /* respons bukan JSON */
    }
    throw new ApiError(res.status, detail);
  }
  const data = (await res.json()) as T;
  cache.set(path, data);
  return data;
}

export function parseUserId(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d{1,8}$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n > 0 ? n : null;
}

export const api = {
  recommendations: (userId: number, k: number, signal?: AbortSignal) =>
    getJson<RecommendationResponse>(`/api/users/${userId}/recommendations?k=${k}`, signal),
  usersMeta: (signal?: AbortSignal) => getJson<UsersMeta>("/api/users/meta", signal),
  showcase: (signal?: AbortSignal) => getJson<ShowcaseResponse>("/api/movies/showcase", signal),
};
