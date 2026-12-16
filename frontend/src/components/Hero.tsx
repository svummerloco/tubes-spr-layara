import { useRef, type CSSProperties } from "react";
import { HERO_FEATURED, HERO_WALL, ROW_PALETTES, WALL_PALETTES } from "../design";
import { joinMeta, movieTitle, rating, thousands } from "../format";
import { useParallax, usePointerParallax } from "../hooks";
import type { Movie, RecommendationResponse, ShowcaseResponse } from "../types";
import { Button, Eyebrow, Poster } from "./ui";

interface Props {
  result: RecommendationResponse | null;
  showcase: ShowcaseResponse | null;
  nClusters: number | null;
  onSignIn: () => void;
  onChangeUser: () => void;
}

/** Posisi poster utama (L2) di frame 1440×880 desain: [left, top, rotasi]. */
const FEATURED_POS: Array<[number, number, number]> = [
  [841, 264, -6],
  [1167, 290, 5],
  [1013, 168, 1],
];

// Stage 1440 px: di layar lebar ditengahkan, di layar lebih sempit menempel kanan
// supaya poster utama tetap di sisi kanan seperti desain.
const STAGE = { right: "max(0px, calc((100% - 1440px) / 2))" } as const;

function headlineSize(title: string): string {
  // Desain: Bold 104 / line-height 104 / ls -3 untuk "Spirited Away". Judul TMDB bisa jauh lebih
  // panjang, jadi ukurannya diturunkan bertahap agar tetap muat di kolom 640 px.
  const n = title.length;
  // Semua tingkat diuji muat di kotak headline 208 px (2 baris ukuran desain), jadi isi di bawahnya tidak bergeser.
  if (n <= 16) return "text-[clamp(52px,8vw,104px)] leading-[1] tracking-[-3px]";
  if (n <= 28) return "text-[clamp(40px,4.8vw,64px)] leading-[1.04] tracking-[-1.8px]";
  if (n <= 44) return "text-[clamp(36px,4.2vw,56px)] leading-[1.06] tracking-[-1.4px]";
  return "text-[clamp(32px,3.6vw,48px)] leading-[1.1] tracking-[-1px]";
}

export function Hero({ result, showcase, nClusters, onSignIn, onChangeUser }: Props) {
  const section = useRef<HTMLElement>(null);
  const p1 = useRef<HTMLDivElement>(null);
  const p2 = useRef<HTMLDivElement>(null);
  usePointerParallax(section, [
    [p1, -10],
    [p2, 22],
  ]);
  const l0 = useRef<HTMLDivElement>(null);
  const l1 = useRef<HTMLDivElement>(null);
  const l2 = useRef<HTMLDivElement>(null);
  const l3 = useRef<HTMLDivElement>(null);
  useParallax(
    [
      [l0, 0.2],
      [l1, 0.45],
      [l2, 0.75],
      [l3, 1.25],
    ],
    880,
  );

  // Sesudah login: rekomendasi teratas yang judulnya tersedia ("Film #id" tidak layak jadi headline).
  // Sebelum login: film yang paling banyak dirating di dataset, dengan poster TMDB asli.
  const popular = showcase?.most_watched.filter((m) => m.title?.trim()) ?? [];
  const top = result ? (result.items.find((m) => m.title?.trim()) ?? result.items[0] ?? null) : null;
  const lead = top ?? popular[0] ?? null;

  const featuredSource: Array<(Movie & { meta: string }) | undefined> = result
    ? [result.items[1], result.items[2], result.items[0]].map(
        (m) => m && { ...m, meta: joinMeta(m.release_year, `prediksi ★ ${rating(m.predicted_rating)}`) },
      )
    : [popular[1], popular[2], popular[0]].map(
        (m) => m && { ...m, meta: joinMeta(m.release_year, `★ ${rating(m.avg_rating)}`) },
      );
  const featured = featuredSource.some(Boolean)
    ? featuredSource.map((m, i) =>
        m ? { title: movieTitle(m), meta: m.meta, palette: HERO_FEATURED[i].palette, imageUrl: m.poster_url } : null,
      )
    : HERO_FEATURED.map((p) => ({ ...p, imageUrl: null }));

  const wallSource: Movie[] = result
    ? [...result.items, ...result.history]
    : [...(showcase?.most_watched.slice(3) ?? []), ...(showcase?.top_rated ?? [])];
  const wall = HERO_WALL.map((p, i) => {
    const m = wallSource.length ? wallSource[i % wallSource.length] : null;
    return m
      ? { title: movieTitle(m), meta: m.release_year ?? "", palette: WALL_PALETTES[i % 6], imageUrl: m.poster_url }
      : { ...p, imageUrl: null };
  });

  const title = lead ? movieTitle(lead) : "Spirited Away";
  const bigYear = lead ? lead.release_year : "2001";
  const leadPopular = !top && popular[0] ? popular[0] : null;
  const animKey = result ? `u${result.user_id}` : leadPopular ? "pop" : "demo";

  return (
    <section
      ref={section}
      id="beranda"
      aria-labelledby="hero-title"
      className="relative h-[760px] overflow-hidden bg-ink md:h-[880px]"
    >
      {/* L0 Backdrop — speed 0,2× */}
      <div ref={l0} aria-hidden="true" className="absolute inset-0 will-change-[translate]">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 78% 105% at 72% 30%, #5C1D1B 0%, #2A1211 55%, #0E0C0B 100%)",
          }}
        />
        <div className="absolute inset-y-0 w-[1440px]" style={STAGE}>
          <svg className="absolute left-10 top-0 opacity-60" width="1400" height="880" viewBox="0 0 1400 880">
            <defs>
              <linearGradient id="beam" x1="1" y1="0" x2="0.2" y2="1">
                <stop offset="0" stopColor="#F2EDE4" stopOpacity="0.18" />
                <stop offset="1" stopColor="#F2EDE4" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M1400 0L1400 70L340 880L0 880Z" fill="url(#beam)" />
          </svg>
          {bigYear && (
            <p className="absolute left-[520px] top-10 select-none text-[380px] font-bold leading-[1.5] tracking-[-12px] text-cream/4">
              {bigYear}
            </p>
          )}
        </div>
      </div>

      {/* L1 Dinding poster — speed 0,45×, opacity 28%, blur 3, rotasi 8° */}
      <div ref={l1} aria-hidden="true" className="absolute inset-y-0 w-[1440px] will-change-[translate]" style={STAGE}>
        <div ref={p1} className="absolute inset-0 transition-transform duration-700 ease-out">
        <div
          key={animKey}
          className="dissolve absolute left-[662px] top-[-133px] flex w-[1104px] origin-top-left rotate-[8deg] flex-wrap gap-x-4 gap-y-2.5 opacity-28 blur-[3px]"
        >
          {wall.map((p, i) => (
            <Poster key={i} {...p} decorative />
          ))}
        </div>
        </div>
      </div>

      {/* L2 Poster utama — speed 0,75× */}
      <div
        ref={l2}
        aria-hidden="true"
        className="absolute inset-y-0 hidden w-[1440px] will-change-[translate] lg:block"
        style={STAGE}
      >
        <div ref={p2} className="absolute inset-0 transition-transform duration-500 ease-out">
          {featured.map((p, i) =>
            p ? (
              <div
                key={`${animKey}-${i}`}
                className="absolute origin-top-left"
                style={{ left: FEATURED_POS[i][0], top: FEATURED_POS[i][1], rotate: `${FEATURED_POS[i][2]}deg` }}
              >
                <div
                  className="poster-in"
                  style={{ "--d": `${200 + i * 140}ms`, "--r0": `${i === 1 ? 6 : -6}deg` } as CSSProperties}
                >
                  <Poster {...p} size="featured" palette={p.palette ?? ROW_PALETTES[i]} decorative hoverable />
                </div>
              </div>
            ) : null,
          )}
          <div
            key={`chip-${animKey}`}
            className="poster-in absolute left-[1150px] top-[140px]"
            style={{ "--d": "700ms", "--r0": "-8deg" } as CSSProperties}
          >
            <div className="flex origin-top-left -rotate-3 items-center gap-2.5 rounded-[4px] bg-cream px-3.5 py-2.5 shadow-[0_12px_28px_rgba(0,0,0,0.6)]">
              <span className="text-[26px] font-bold leading-[1.5] text-brand">#1</span>
              <span className="whitespace-pre-line text-[12px] font-bold leading-4 text-chip-ink">
                {result ? "prediksi tertinggi\nuntukmu" : "paling banyak\ndirating penonton"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Pudaran statis di dasar hero (tidak ikut parallax): lapisan kursi bergerak 1,25× sehingga
          tanpa ini tepi bawah dinding poster terlihat terpotong saat di-scroll. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56"
        style={{ background: "linear-gradient(180deg, rgb(14 12 11 / 0) 0%, #0E0C0B 70%)" }}
      />

      {/* L3 Foreground — speed 1,25× */}
      <div ref={l3} aria-hidden="true" className="pointer-events-none absolute inset-0 will-change-[translate]">
        <div
          className="absolute inset-y-0 left-0 w-full md:w-[min(900px,70%)]"
          style={{
            background:
              "linear-gradient(90deg, rgb(14 12 11 / 0.95) 0%, rgb(14 12 11 / 0.7) 60%, rgb(14 12 11 / 0) 100%)",
          }}
        />
        <div
          className="absolute inset-x-0 top-[560px] h-80"
          style={{ background: "linear-gradient(180deg, rgb(14 12 11 / 0) 0%, #0E0C0B 100%)" }}
        />
        <div className="absolute left-[-40px] top-[692px] flex gap-2.5 md:top-[812px]">
          {Array.from({ length: 16 }, (_, i) => (
            <div key={i} className="h-[140px] w-[118px] shrink-0 rounded-[44px] bg-seat" />
          ))}
        </div>
      </div>

      {/* Konten — speed 1× */}
      <div className="pointer-events-none relative mx-auto h-full max-w-[1440px] px-5 md:px-20">
        <div key={animKey} className="pointer-events-auto flex max-w-[640px] flex-col gap-7 pt-[150px] md:pt-[250px]">
          <Eyebrow className="rise">
            {result ? "Rekomendasi teratas untukmu" : leadPopular ? "Paling banyak ditonton di Layara" : "Film unggulan minggu ini"}
          </Eyebrow>
          {/* Tinggi kotak headline tetap (≈ 2 baris ukuran desain) agar judul pendek/panjang tidak menggeser isi di bawahnya. */}
          <h1
            id="hero-title"
            className={`rise -mt-1 flex min-h-[clamp(104px,16vw,208px)] items-end font-bold text-cream ${headlineSize(title)}`}
            style={{ "--d": "80ms" } as CSSProperties}
          >
            <span className="line-clamp-3">{title}</span>
          </h1>
          <p
            className="rise text-[15px] font-bold leading-[1.5] tracking-[0.3px] text-cream/85 [word-spacing:2px]"
            style={{ "--d": "160ms" } as CSSProperties}
          >
            {top
              ? joinMeta(top.release_year, `prediksi ★ ${rating(top.predicted_rating)}`, `cluster ${result!.cluster}`)
              : leadPopular
                ? joinMeta(leadPopular.release_year, `★ ${rating(leadPopular.avg_rating)}`, `${thousands(leadPopular.n_ratings)} rating`)
                : "2001  ·  Animasi, Fantasi  ·  2 j 5 m  ·  ★ 4,2"}
          </p>
          <p
            className="rise line-clamp-3 max-w-[560px] text-[17px] leading-[28px] text-cream/70 md:text-[19px] md:leading-[30px]"
            style={{ "--d": "240ms" } as CSSProperties}
          >
            {lead
              ? lead.overview || "Sinopsis belum tersedia untuk film ini."
              : "Chihiro, sepuluh tahun, tersesat di dunia roh dan harus bekerja di pemandian milik seorang penyihir demi menyelamatkan orang tuanya."}
          </p>
          <div className="rise flex flex-wrap gap-3 pt-2" style={{ "--d": "320ms" } as CSSProperties}>
            {result ? (
              <>
                <Button onClick={() => document.getElementById("film")?.scrollIntoView()}>
                  Lihat semua rekomendasi
                </Button>
                <Button look="secondary" onClick={onChangeUser}>
                  Ganti user ID
                </Button>
              </>
            ) : (
              <>
                <Button onClick={onSignIn}>Lihat rekomendasiku</Button>
                <Button look="secondary" onClick={() => document.getElementById("film")?.scrollIntoView()}>
                  Jelajahi film
                </Button>
              </>
            )}
          </div>
          <p
            className="rise text-[13px] leading-[1.5] tracking-[0.3px] text-cream/45"
            style={{ "--d": "400ms" } as CSSProperties}
          >
            {result
              ? `Diprediksi ClusterCF (KMeans${nClusters ? `, ${nClusters} cluster` : ""}) dari pengguna berselera serupa.`
              : "Gratis dan tanpa daftar: masuk dengan User ID dari dataset."}
          </p>
        </div>
      </div>
    </section>
  );
}
