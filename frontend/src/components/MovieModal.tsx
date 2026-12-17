import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError } from "../api";
import { joinMeta, movieTitle, rating, runtime, shortDate, thousands, tmdbSize } from "../format";
import type { MovieDetail, Storage } from "../types";
import { MovieCardButton } from "./MovieCard";
import { Star, StarRating } from "./StarRating";
import { Button } from "./ui";

interface Props {
  userId: number;
  itemId: number | null;
  onClose: () => void;
  onOpen: (itemId: number) => void;
  /** Dipanggil setelah tonton/rating/review tersimpan, supaya baris jelajah ikut diperbarui. */
  onActivity: () => void;
}

const MAX_REVIEW = 2000;

/**
 * Detail film dalam <dialog> native: fokus otomatis masuk ke dialog, Tab terkunci di dalamnya, Escape menutup,
 * dan fokus kembali ke poster yang membukanya.
 */
export function MovieModal({ userId, itemId, onClose, onOpen, onActivity }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState<MovieDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (itemId !== null && !d.open) d.showModal();
    if (itemId === null && d.open) d.close();
    document.documentElement.classList.toggle("modal-open", itemId !== null);
  }, [itemId]);
  useEffect(() => () => document.documentElement.classList.remove("modal-open"), []);

  useEffect(() => {
    if (itemId === null) return;
    const ctrl = new AbortController();
    setDetail(null);
    setError(null);
    scroller.current?.scrollTo({ top: 0 });
    api
      .movie(itemId, userId, ctrl.signal)
      .then(setDetail)
      .catch((e) => {
        if (!ctrl.signal.aborted) setError(e instanceof ApiError ? e.message : "Detail film tidak bisa dimuat.");
      });
    return () => ctrl.abort();
  }, [itemId, userId]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="film-detail-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close(); // klik di luar kotak
      }}
      className="movie-dialog m-auto h-full max-h-none w-full max-w-none bg-transparent p-0 text-cream md:h-[calc(100%-48px)] md:max-w-[880px]"
    >
      <div ref={scroller} className="relative h-full overflow-y-auto overscroll-contain bg-ink-2 md:rounded-[8px]">
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Tutup detail film"
          className="sticky left-full top-3 z-20 mr-3 mt-3 inline-flex size-11 items-center justify-center rounded-full bg-ink/80 text-cream transition-[background-color,scale] duration-200 hover:bg-ink active:scale-95"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
        {error ? (
          <p role="alert" className="-mt-14 p-10 text-accent">{error}</p>
        ) : !detail ? (
          <DetailSkeleton />
        ) : (
          <DetailBody key={detail.item_id} d={detail} userId={userId} onOpen={onOpen} onActivity={onActivity} setDetail={setDetail} />
        )}
      </div>
    </dialog>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat detail film" className="-mt-14">
      <div className="skeleton relative aspect-video w-full" />
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="skeleton relative h-10 w-2/3 rounded" />
        <div className="skeleton relative h-5 w-1/2 rounded" />
        <div className="skeleton relative h-24 w-full rounded" />
      </div>
    </div>
  );
}

function DetailBody({
  d,
  userId,
  onOpen,
  onActivity,
  setDetail,
}: {
  d: MovieDetail;
  userId: number;
  onOpen: (itemId: number) => void;
  onActivity: () => void;
  setDetail: (d: MovieDetail) => void;
}) {
  const title = movieTitle(d);
  const backdrop = tmdbSize(d.backdrop_url, "w780");
  const [watching, setWatching] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "ok" | "warn" | "error" } | null>(null);
  const watched = d.me?.watched ?? false;

  const report = (storage: Storage, ok: string) => setNotice(noticeFor(storage, ok));

  async function watch() {
    setWatching(true);
    setNotice(null);
    try {
      const w = await api.watch(userId, d.item_id);
      setDetail({ ...d, watched: true, me: { ...(d.me ?? { review: null }), watched: true, watch_count: w.watch_count, last_watched_at: w.last_watched_at } });
      report(w.storage, w.watch_count > 1 ? `Ditonton lagi (${w.watch_count}×).` : "Ditandai sudah ditonton.");
      onActivity();
    } catch (e) {
      setNotice({ text: e instanceof ApiError ? e.message : "Gagal menyimpan. Periksa koneksi ke server.", tone: "error" });
    } finally {
      setWatching(false);
    }
  }

  return (
    <article className="-mt-14">
      <header className="relative">
        <div className="relative aspect-video w-full overflow-hidden bg-ink md:rounded-t-[8px]">
          {backdrop ? (
            <img src={backdrop} alt="" className="size-full object-cover" decoding="async" />
          ) : d.poster_url ? (
            <img src={d.poster_url} alt="" className="size-full scale-110 object-cover opacity-50 blur-md" decoding="async" />
          ) : null}
          <div className="absolute inset-0 bg-linear-to-t from-ink-2 via-ink-2/40 to-transparent" />
        </div>
        <div className="relative -mt-24 flex flex-col gap-4 px-6 md:-mt-32 md:px-10">
          <h2 id="film-detail-title" className="max-w-[640px] text-[32px] font-bold leading-[1.1] tracking-[-1px] md:text-[44px]">
            {title}
          </h2>
          <p className="text-[14px] font-bold tracking-[0.3px] text-cream/80">
            {joinMeta(d.release_year, runtime(d.runtime), d.genres.join(", "))}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={watch} loading={watching} disabled={watching} aria-describedby="watch-note">
              {!watching && <PlayIcon />}
              {watched ? "Tonton lagi" : "Tonton"}
            </Button>
            {watched && (
              <span className="inline-flex min-h-11 items-center gap-2 rounded-[4px] bg-cream/8 px-4 text-[14px] font-bold text-cream">
                <CheckIcon /> Sudah ditonton
                {d.me && d.me.watch_count > 1 ? ` · ${d.me.watch_count}×` : ""}
              </span>
            )}
          </div>
          <p id="watch-note" className="text-[12px] leading-5 text-cream/45">
            Menekan Tonton menandai film ini sudah kamu tonton. Rating dan review tetap opsional.
          </p>
          <Notice notice={notice} />
        </div>
      </header>

      <div className="grid gap-8 px-6 pb-10 pt-6 md:grid-cols-[1fr_240px] md:px-10">
        <div className="flex flex-col gap-5">
          <p className="text-[16px] leading-7 text-cream/80">{d.overview || "Sinopsis belum tersedia untuk film ini."}</p>
        </div>
        <dl className="flex flex-col gap-3 text-[14px] leading-5">
          {d.avg_rating !== null && (
            <div>
              <dt className="text-cream/45">Rating penonton</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-bold">
                <Star fill={1} size={16} /> {rating(d.avg_rating)}
                <span className="font-normal text-cream/55">· {thousands(d.n_ratings)} penilai</span>
              </dd>
            </div>
          )}
          {d.match !== null && (
            <div>
              <dt className="text-cream/45">Perkiraan untukmu</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-bold text-accent">
                <Star fill={1} size={16} /> {rating(d.match)}
              </dd>
            </div>
          )}
          {d.me?.last_watched_at && (
            <div>
              <dt className="text-cream/45">Terakhir kamu tonton</dt>
              <dd className="mt-1 font-bold">{shortDate(d.me.last_watched_at)}</dd>
            </div>
          )}
        </dl>
      </div>

      <ReviewForm d={d} userId={userId} setDetail={setDetail} onActivity={onActivity} />

      {d.reviews.length > 0 && (
        <section aria-labelledby="ulasan-lain" className="border-t border-cream/10 px-6 py-8 md:px-10">
          <h3 id="ulasan-lain" className="text-[20px] font-bold">Ulasan penonton lain</h3>
          <ul className="mt-4 flex flex-col gap-4">
            {d.reviews.map((r) => (
              <li key={r.user_id} className="rounded-[6px] bg-cream/5 p-4">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-cream/55">
                  <span className="font-bold text-cream">User {r.user_id}</span>
                  {r.rating !== null && (
                    <span className="inline-flex items-center gap-1 font-bold text-cream">
                      <Star fill={1} size={14} /> {rating(r.rating)}
                    </span>
                  )}
                  <span>{shortDate(r.updated_at)}</span>
                </p>
                {r.review && <p className="mt-2 whitespace-pre-line text-[15px] leading-6 text-cream/80">{r.review}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {d.similar.length > 0 && (
        <section aria-labelledby="film-serupa" className="border-t border-cream/10 px-6 py-8 md:px-10">
          <h3 id="film-serupa" className="text-[20px] font-bold">Film serupa</h3>
          <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {d.similar.map((m) => (
              <li key={m.item_id}>
                <MovieCardButton movie={m} onOpen={onOpen} fluid />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

type NoticeT = { text: string; tone: "ok" | "warn" | "error" };

function noticeFor(storage: Storage, ok: string): NoticeT {
  return storage === "supabase"
    ? { text: ok, tone: "ok" }
    : { text: `${ok} Supabase sedang tidak terjangkau, jadi disimpan di server dulu dan dikirim otomatis nanti.`, tone: "warn" };
}

function ReviewForm({
  d,
  userId,
  setDetail,
  onActivity,
}: {
  d: MovieDetail;
  userId: number;
  setDetail: (d: MovieDetail) => void;
  onActivity: () => void;
}) {
  const [notice, setNotice] = useState<NoticeT | null>(null);
  const report = (storage: Storage, ok: string) => setNotice(noticeFor(storage, ok));
  const ids = useId();
  const saved = d.me?.review ?? null;
  const [stars, setStars] = useState<number | null>(saved?.rating ?? null);
  const [text, setText] = useState(saved?.review ?? "");
  const [busy, setBusy] = useState(false);
  const dirty = stars !== (saved?.rating ?? null) || text.trim() !== (saved?.review ?? "");
  const empty = stars === null && !text.trim();

  async function run(action: () => Promise<{ review: MovieDetail["reviews"][number] | null; storage: Storage }>, ok: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await action();
      setDetail({ ...d, my_rating: res.review?.rating ?? null, me: { ...(d.me ?? { watched: false, watch_count: 0, last_watched_at: null }), review: res.review } });
      if (!res.review) {
        setStars(null);
        setText("");
      }
      report(res.storage, ok);
      onActivity();
    } catch (e) {
      setNotice({ text: e instanceof ApiError ? e.message : "Gagal menyimpan. Periksa koneksi ke server.", tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={`${ids}-h`} className="border-t border-cream/10 px-6 py-8 md:px-10">
      <h3 id={`${ids}-h`} className="text-[20px] font-bold">Rating & review kamu</h3>
      <p className="mt-1 text-[14px] text-cream/55">Opsional. Boleh bintang saja, review saja, atau keduanya.</p>
      <form
        className="mt-5 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!empty && dirty) run(() => api.saveReview(userId, d.item_id, stars, text.trim() || null), "Rating dan review tersimpan.");
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <StarRating value={stars} onChange={setStars} disabled={busy} />
          {stars !== null && (
            <button
              type="button"
              onClick={() => setStars(null)}
              className="min-h-11 rounded-[4px] px-3 text-[13px] font-bold text-cream/60 transition-colors hover:text-cream"
            >
              Kosongkan bintang
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${ids}-t`} className="text-[13px] font-bold text-cream/75">
            Review
          </label>
          <textarea
            id={`${ids}-t`}
            value={text}
            maxLength={MAX_REVIEW}
            rows={4}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
            placeholder="Apa pendapatmu tentang film ini?"
            aria-describedby={`${ids}-c`}
            className="w-full resize-y rounded-[4px] border border-cream/20 bg-cream/5 px-4 py-3 text-[15px] leading-6 text-cream outline-none transition-colors placeholder:text-cream/40 hover:border-cream/35 focus:border-cream/60 disabled:opacity-60"
          />
          <p id={`${ids}-c`} className="text-right text-[12px] tabular-nums text-cream/45">
            {text.length} / {MAX_REVIEW}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={busy} disabled={busy || empty || !dirty}>
            {saved ? "Simpan perubahan" : "Simpan"}
          </Button>
          {saved && (
            <Button
              look="secondary"
              disabled={busy}
              onClick={() => run(() => api.deleteReview(userId, d.item_id), "Rating dan review dihapus.")}
            >
              Hapus
            </Button>
          )}
        </div>
        <Notice notice={notice} />
      </form>
    </section>
  );
}

function Notice({ notice }: { notice: { text: string; tone: "ok" | "warn" | "error" } | null }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className={`min-h-5 text-[13px] leading-5 ${
        notice?.tone === "error" ? "text-accent" : notice?.tone === "warn" ? "text-[#F5B83D]" : "text-cream/70"
      }`}
    >
      {notice?.text}
    </p>
  );
}

export function PlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" fill="currentColor" />
    </svg>
  );
}

export function CheckIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
