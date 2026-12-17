import { memo, useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { api } from "../api";
import { joinMeta, movieTitle, rating, runtime, tmdbSize } from "../format";
import type { BrowseResponse, BrowseRow, HeroMovie } from "../types";
import { MovieCardButton } from "./MovieCard";
import { CheckIcon, MovieModal, PlayIcon } from "./MovieModal";
import { Button, Logo } from "./ui";

interface Props {
  userId: number;
  initial: BrowseResponse | null;
  onSwitchUser: () => void;
  onLogout: () => void;
}

const FILM_HASH = /^#\/jelajah\/film\/(\d+)$/;
const filmFromHash = () => {
  const m = window.location.hash.match(FILM_HASH);
  return m ? Number(m[1]) : null;
};

/** Halaman setelah login: film utama di atas, lalu baris-baris poster yang bisa digeser. */
export function BrowsePage({ userId, initial, onSwitchUser, onLogout }: Props) {
  const [data, setData] = useState<BrowseResponse | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [film, setFilm] = useState<number | null>(filmFromHash);
  const openedHere = useRef(false);

  const load = useCallback(
    (signal?: AbortSignal) =>
      api
        .browse(userId, signal)
        .then((d) => {
          setData(d);
          setError(null);
        })
        .catch(() => {
          if (!signal?.aborted) setError("Beranda tidak bisa dimuat. Pastikan backend berjalan.");
        }),
    [userId],
  );

  useEffect(() => {
    if (initial?.user_id === userId) return;
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [userId, initial, load]);

  // Detail film punya alamat sendiri (#/jelajah/film/123): bisa dibagikan, dan tombol Back menutupnya.
  useEffect(() => {
    const onHash = () => setFilm(filmFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const open = useCallback((itemId: number) => {
    if (filmFromHash() !== null) {
      // Dari "Film serupa": ganti isi dialog tanpa menumpuk riwayat Back.
      history.replaceState(null, "", `#/jelajah/film/${itemId}`);
      setFilm(itemId);
      return;
    }
    openedHere.current = true;
    window.location.hash = `#/jelajah/film/${itemId}`;
  }, []);

  const close = useCallback(() => {
    if (filmFromHash() === null) return;
    if (openedHere.current) {
      openedHere.current = false;
      history.back();
    } else {
      history.replaceState(null, "", "#/jelajah");
      setFilm(null);
    }
  }, []);

  // Setelah tonton/rating: muat ulang baris di latar (daftar tidak berkedip, posisi scroll tetap).
  const refresh = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onActivity = useCallback(() => {
    clearTimeout(refresh.current);
    refresh.current = setTimeout(() => load(), 250);
  }, [load]);
  useEffect(() => () => clearTimeout(refresh.current), []);

  return (
    <div className="dissolve min-h-screen bg-ink">
      <BrowseNav userId={userId} stats={data} onSwitchUser={onSwitchUser} onLogout={onLogout} />
      <main>
        {error && !data ? (
          <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
            <p role="alert" className="text-accent">{error}</p>
            <Button onClick={() => load()}>Coba lagi</Button>
          </div>
        ) : !data ? (
          <BrowseSkeleton />
        ) : (
          <>
            {data.hero && <Billboard hero={data.hero} userId={userId} onOpen={open} onActivity={onActivity} />}
            <div className="relative z-10 -mt-16 flex flex-col gap-10 pb-24 md:-mt-28 md:gap-12">
              {data.rows.map((row, i) => (
                <PosterRow key={row.key} row={row} onOpen={open} eager={i === 0} />
              ))}
            </div>
          </>
        )}
      </main>
      <MovieModal userId={userId} itemId={film} onClose={close} onOpen={open} onActivity={onActivity} />
    </div>
  );
}

const BrowseNav = memo(function BrowseNav({
  userId,
  stats,
  onSwitchUser,
  onLogout,
}: {
  userId: number;
  stats: BrowseResponse | null;
  onSwitchUser: () => void;
  onLogout: () => void;
}) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className="fixed inset-x-0 top-0 z-40">
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-ink/95 transition-opacity duration-300 ${stuck ? "opacity-100" : "opacity-0"}`}
      />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-ink/80 to-transparent" />
      <nav aria-label="Navigasi beranda" className="relative flex h-16 items-center justify-between gap-4 px-5 md:h-[72px] md:px-12">
        <a href="#/jelajah" onClick={() => window.scrollTo({ top: 0 })} aria-label="Layara, ke atas beranda" className="inline-flex min-h-11 items-center">
          <Logo />
        </a>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden text-right text-[12px] leading-4 text-cream/60 sm:block">
            <span className="block text-[13px] font-bold text-cream">User {userId}</span>
            {stats && `${stats.n_watched} ditonton · ${stats.n_reviews} dirating`}
          </span>
          <Button look="secondary" size="sm" onClick={onSwitchUser} className="whitespace-nowrap !px-3 sm:!px-[22px]">
            <span className="sm:hidden">Ganti</span>
            <span className="hidden sm:inline">Ganti user</span>
          </Button>
          <Button look="ghost" size="sm" onClick={onLogout} className="whitespace-nowrap !px-3 sm:!px-[22px]">
            Keluar
          </Button>
        </div>
      </nav>
    </header>
  );
});

const Billboard = memo(function Billboard({
  hero,
  userId,
  onOpen,
  onActivity,
}: {
  hero: HeroMovie;
  userId: number;
  onOpen: (id: number) => void;
  onActivity: () => void;
}) {
  const title = movieTitle(hero);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const watch = async () => {
    setBusy(true);
    try {
      const w = await api.watch(userId, hero.item_id);
      setStatus(
        w.storage === "supabase"
          ? `${title} ditandai sudah ditonton. Beri rating lewat Info lainnya kalau mau.`
          : `${title} ditandai sudah ditonton (disimpan di server, dikirim ke Supabase nanti).`,
      );
      onActivity();
    } catch {
      setStatus("Gagal menyimpan. Periksa koneksi ke server.");
    } finally {
      setBusy(false);
    }
  };
  const small = tmdbSize(hero.backdrop_url, "w780");
  const large = tmdbSize(hero.backdrop_url, "w1280");
  return (
    <section aria-labelledby="billboard-title" className="relative flex min-h-[560px] items-end overflow-hidden md:h-[82vh] md:max-h-[820px]">
      <div aria-hidden="true" className="absolute inset-0">
        {small ? (
          <img
            src={small}
            srcSet={`${small} 780w, ${large} 1280w`}
            sizes="100vw"
            alt=""
            fetchPriority="high"
            decoding="async"
            className="size-full object-cover object-top"
          />
        ) : (
          <div className="size-full" style={{ background: "radial-gradient(ellipse 78% 105% at 72% 30%, #5C1D1B 0%, #0E0C0B 100%)" }} />
        )}
        <div className="absolute inset-0 bg-linear-to-r from-ink via-ink/70 to-transparent md:via-ink/45" />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-ink via-ink/60 to-transparent" />
      </div>
      <div className="relative flex w-full max-w-[640px] flex-col gap-4 px-5 pb-28 pt-32 md:px-12 md:pb-40">
        <p className="rise text-[12px] font-bold uppercase tracking-[2.4px] text-accent">Paling cocok untukmu</p>
        <h1
          id="billboard-title"
          className="rise line-clamp-3 text-[40px] font-bold leading-[1.02] tracking-[-1.5px] text-cream md:text-[64px]"
          style={{ "--d": "60ms" } as CSSProperties}
        >
          {title}
        </h1>
        <p className="rise text-[14px] font-bold tracking-[0.3px] text-cream/85" style={{ "--d": "120ms" } as CSSProperties}>
          {joinMeta(
            hero.release_year,
            runtime(hero.runtime),
            hero.genres.slice(0, 2).join(", "),
            hero.match !== null ? `perkiraan untukmu ★ ${rating(hero.match)}` : null,
          )}
        </p>
        <p
          className="rise line-clamp-3 text-[16px] leading-7 text-cream/75 md:text-[17px]"
          style={{ "--d": "180ms" } as CSSProperties}
        >
          {hero.overview || "Sinopsis belum tersedia untuk film ini."}
        </p>
        <div className="rise flex flex-wrap gap-3 pt-1" style={{ "--d": "240ms" } as CSSProperties}>
          <Button onClick={watch} loading={busy} disabled={busy}>
            {!busy && (hero.watched ? <CheckIcon /> : <PlayIcon />)}
            {hero.watched ? "Tonton lagi" : "Tonton"}
          </Button>
          <Button look="secondary" onClick={() => onOpen(hero.item_id)}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" fill="none" />
              <path d="M12 11v6M12 7.5v.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            Info lainnya
          </Button>
        </div>
        <p role="status" aria-live="polite" className="min-h-5 text-[13px] leading-5 text-cream/70">
          {status}
        </p>
      </div>
    </section>
  );
});

/** Satu baris poster. Baris di luar layar dilewati browser saat render (content-visibility). */
const PosterRow = memo(function PosterRow({
  row,
  onOpen,
  eager,
}: {
  row: BrowseRow;
  onOpen: (id: number) => void;
  eager?: boolean;
}) {
  const scroller = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const id = `baris-${row.key}`;

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const start = el.scrollLeft < 8;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
    setEdges((e) => (e.start === start && e.end === end ? e : { start, end }));
  }, []);
  useEffect(update, [update, row.items.length]);

  const page = (dir: 1 | -1) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  if (!row.items.length) return null;
  return (
    <section aria-labelledby={id} className={`group/row relative ${eager ? "" : "row-lazy"}`}>
      <h2 id={id} className="px-5 text-[19px] font-bold leading-[1.4] text-cream md:px-12 md:text-[22px]">
        {row.title}
      </h2>
      <div className="relative mt-3">
        <ul
          ref={scroller}
          onScroll={update}
          className="poster-row flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 pt-1 md:scroll-px-12 md:gap-4 md:px-12"
        >
          {row.items.map((m, i) => (
            <li key={m.item_id} className="snap-start">
              <MovieCardButton movie={m} onOpen={onOpen} eager={eager && i < 8} />
            </li>
          ))}
        </ul>
        <RowArrow dir={-1} hidden={edges.start} label={`Geser ${row.title} ke kiri`} onClick={() => page(-1)} />
        <RowArrow dir={1} hidden={edges.end} label={`Geser ${row.title} ke kanan`} onClick={() => page(1)} />
      </div>
    </section>
  );
});

function RowArrow({ dir, hidden, label, onClick }: { dir: 1 | -1; hidden: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      tabIndex={hidden ? -1 : 0}
      className={`row-arrow absolute inset-y-1 hidden w-11 items-center justify-center bg-ink/70 text-cream transition-opacity duration-200 hover:bg-ink/90 md:flex md:w-12 ${
        dir < 0 ? "left-0" : "right-0"
      } ${hidden ? "pointer-events-none !opacity-0" : ""}`}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" className={dir < 0 ? "rotate-180" : ""}>
        <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

function BrowseSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat beranda">
      <div className="skeleton relative h-[560px] md:h-[82vh] md:max-h-[820px]" />
      <div className="flex flex-col gap-10 px-5 py-10 md:px-12">
        {[0, 1].map((r) => (
          <div key={r} className="flex gap-4 overflow-hidden">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="skeleton relative aspect-[2/3] w-[132px] shrink-0 rounded-[4px] sm:w-[156px] lg:w-[172px]" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
