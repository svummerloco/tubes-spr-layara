import type { MetricsReport, RecommendationResponse, ShowcaseResponse, UsersMeta } from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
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
  return (await res.json()) as T;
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
  metrics: (signal?: AbortSignal) => getJson<MetricsReport>("/api/metrics", signal),
  showcase: (signal?: AbortSignal) => getJson<ShowcaseResponse>("/api/movies/showcase", signal),
};
