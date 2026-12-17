import type {
  BrowseResponse,
  ClusteringReport,
  MovieDetail,
  RecommendationResponse,
  ReviewSaved,
  ShowcaseResponse,
  UsersMeta,
  WatchOut,
} from "./types";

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

/**
 * URL backend. Saat dev kosong: /api/* diteruskan proxy Vite. Saat build produksi (Vercel) diisi lewat
 * environment variable VITE_API_URL, mis. https://<user>-layara-api.hf.space (tanpa garis miring di akhir).
 */
export const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API_BASE + path, { ...init, headers: { accept: "application/json", ...init.headers } });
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
  return (await res.json()) as T;
}

/** GET yang hasilnya tetap selama tab terbuka (data dataset): disimpan per URL. */
async function getCached<T>(path: string, signal?: AbortSignal): Promise<T> {
  if (cache.has(path)) return cache.get(path) as T;
  const data = await request<T>(path, { signal });
  cache.set(path, data);
  return data;
}

const send = <T>(method: string, path: string, body?: unknown) =>
  request<T>(path, {
    method,
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export function parseUserId(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d{1,8}$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n > 0 ? n : null;
}

export const api = {
  recommendations: (userId: number, k: number, signal?: AbortSignal) =>
    request<RecommendationResponse>(`/api/users/${userId}/recommendations?k=${k}`, { signal }),
  usersMeta: (signal?: AbortSignal) => getCached<UsersMeta>("/api/users/meta", signal),
  clusteringReport: (signal?: AbortSignal) => getCached<ClusteringReport>("/api/report/clustering", signal),
  showcase: (signal?: AbortSignal) => getCached<ShowcaseResponse>("/api/movies/showcase", signal),
  // Riwayat tonton & review bisa berubah: selalu diambil ulang.
  browse: (userId: number, signal?: AbortSignal) => request<BrowseResponse>(`/api/users/${userId}/browse`, { signal }),
  movie: (itemId: number, userId: number, signal?: AbortSignal) =>
    request<MovieDetail>(`/api/movies/${itemId}?user_id=${userId}`, { signal }),
  watch: (userId: number, itemId: number) => send<WatchOut>("POST", `/api/users/${userId}/watched`, { item_id: itemId }),
  saveReview: (userId: number, itemId: number, rating: number | null, review: string | null) =>
    send<ReviewSaved>("PUT", `/api/users/${userId}/reviews/${itemId}`, { rating, review }),
  deleteReview: (userId: number, itemId: number) => send<ReviewSaved>("DELETE", `/api/users/${userId}/reviews/${itemId}`),
};
