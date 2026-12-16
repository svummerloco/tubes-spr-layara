import { useId, useRef, useState, type CSSProperties } from "react";
import { BENEFITS, FAQ, ROW_PALETTES } from "../design";
import { thousands } from "../format";
import { useCountUp, useScrollProgress } from "../hooks";
import type { MetricsReport, ShowcaseMovie, ShowcaseResponse } from "../types";
import { Button, Eyebrow, Logo, Poster } from "./ui";

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

const H2 = "text-[36px] font-bold leading-[44px] tracking-[-1px] text-cream md:text-[48px] md:leading-[56px]";
const WRAP = "mx-auto max-w-[1440px] px-5 md:px-20";

/* ---------- 02 Keunggulan (bg #141110, 4 kolom 290 px, gap 40) ---------- */

export function Benefits() {
  return (
    <section id="keunggulan" aria-labelledby="keunggulan-title" className="scroll-mt-24 bg-ink-2 py-24 md:py-[120px]">
      <div className={WRAP}>
        <Eyebrow className="reveal">Keunggulan</Eyebrow>
        <h2 id="keunggulan-title" className={`reveal mt-5 max-w-[760px] ${H2}`} style={delay(80)}>
          Lebih sedikit memilih, lebih banyak menonton.
        </h2>
        <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b, i) => (
            <li key={b.title} className="reveal group relative flex flex-col gap-3 pt-6" style={delay(i * 110)}>
              {/* Garis atas: 01 merah seperti desain; lainnya cream 20% yang terisi merah dari kiri saat hover. */}
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-cream/20" />
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-0.5 origin-left bg-brand transition-[scale] duration-500 ease-out ${
                  i === 0 ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                }`}
              />
              <span className="text-[20px] font-bold leading-[1.5] text-accent transition-[translate] duration-300 ease-out group-hover:translate-x-1">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="text-[20px] font-bold leading-[26px] text-cream">{b.title}</h3>
              <p className="text-[15px] leading-6 text-cream/65">{b.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Hasil pengujian (tidak ada di desain, disusun dari token desain) ----------
 * Sementara tidak dipasang di landing page (diminta disembunyikan dulu); komponennya disimpan. */

const METRIC_COLS = ["RMSE", "MAE", "Precision@10", "Recall@10", "NDCG@10"];

export function Evaluation({ report, error }: { report: MetricsReport | null; error: boolean }) {
  const cols = report?.ringkasan.length
    ? Object.keys(report.ringkasan[0]).filter((c) => c !== "model")
    : METRIC_COLS;
  return (
    <section id="evaluasi" aria-labelledby="evaluasi-title" className="scroll-mt-24 border-t border-cream/10 bg-ink py-24 md:py-[120px]">
      <div className={WRAP}>
        <div className="grid gap-6 lg:grid-cols-[700px_1fr] lg:gap-[60px]">
          <div>
            <Eyebrow>Hasil pengujian</Eyebrow>
            <h2 id="evaluasi-title" className={`mt-5 ${H2}`}>
              Seberapa tepat tebakan Layara?
            </h2>
          </div>
          <p className="max-w-[480px] text-[17px] leading-7 text-cream/65 lg:mt-[52px]">
            {report
              ? `${report.folds}-fold cross validation, ${report.n_clusters} cluster KMeans, top-${report.k}. Film dianggap relevan jika rating aslinya ≥ ${String(report.threshold_relevan).replace(".", ",")}. Nilai = rata-rata ± standar deviasi.`
              : error
                ? "Hasil evaluasi belum bisa dimuat dari server."
                : "Memuat hasil evaluasi…"}
          </p>
        </div>

        <div className="poster-row mt-14 overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <caption className="sr-only">Ringkasan metrik model dan baseline</caption>
            <thead>
              <tr className="border-y border-cream/15">
                <th scope="col" className="py-5 pr-6 text-[12px] font-bold tracking-[1.6px] text-cream/45">
                  MODEL
                </th>
                {cols.map((c) => (
                  <th key={c} scope="col" className="px-4 py-5 text-right text-[12px] font-bold tracking-[1.6px] text-cream/45">
                    {c.toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report
                ? report.ringkasan.map((row, i) => (
                    <tr key={row.model} className="border-b border-cream/15">
                      <th
                        scope="row"
                        className={`py-[22px] pr-6 text-[17px] font-bold leading-[26px] ${i === 0 ? "text-cream" : "text-cream/75"}`}
                      >
                        <span className={`border-l-2 pl-4 ${i === 0 ? "border-brand" : "border-transparent"}`}>
                          {row.model}
                        </span>
                      </th>
                      {cols.map((c) => (
                        <td
                          key={c}
                          className={`whitespace-nowrap px-4 py-[22px] text-right text-[15px] tabular-nums ${
                            row[c] === "-" ? "text-cream/30" : i === 0 ? "font-bold text-cream" : "text-cream/65"
                          }`}
                        >
                          {row[c] === "-" ? "—" : row[c]}
                        </td>
                      ))}
                    </tr>
                  ))
                : Array.from({ length: 4 }, (_, i) => (
                    <tr key={i} className="border-b border-cream/15">
                      <td colSpan={cols.length + 1} className="py-[22px]">
                        <div className={`h-6 rounded-[4px] ${error ? "bg-cream/5" : "skeleton"}`} />
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
        <p className="mt-6 text-[13px] leading-5 text-cream/45">
          RMSE dan MAE: makin kecil makin baik. Precision, Recall, dan NDCG: makin besar makin baik. Baseline yang
          tidak menghasilkan prediksi rating atau ranking ditandai —.
        </p>
      </div>
    </section>
  );
}

/* ---------- 03 FAQ ---------- */

export function Faq() {
  const [open, setOpen] = useState(0);
  const base = useId();
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24 bg-ink py-24 md:py-[120px]">
      <div className={`${WRAP} grid gap-12 lg:grid-cols-[420px_1fr] lg:gap-[100px]`}>
        <div>
          <Eyebrow className="reveal">FAQ</Eyebrow>
          <h2 id="faq-title" className={`reveal mt-5 max-w-[420px] ${H2}`} style={delay(80)}>
            Pertanyaan yang sering muncul.
          </h2>
          <p className="reveal mt-7 max-w-[380px] text-[16px] leading-[26px] text-cream/65" style={delay(160)}>
            Nggak nemu jawabannya? Coba langsung dengan salah satu User ID di halaman Sign in.
          </p>
        </div>
        <ul className="border-t border-cream/15 lg:max-w-[760px]">
          {FAQ.map((item, i) => {
            const isOpen = open === i;
            const panel = `${base}-panel-${i}`;
            return (
              <li key={item.q} className="reveal border-b border-cream/15" style={delay(i * 60)}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panel}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    className="group flex w-full items-center gap-6 py-[26px] text-left"
                  >
                    <span className="flex-1 text-[18px] font-bold leading-7 text-cream transition-[translate] duration-300 ease-out group-hover:translate-x-1 md:text-[20px]">
                      {item.q}
                    </span>
                    {/* Ikon + berputar 45° menjadi × (transisi, bukan ganti karakter). */}
                    <span
                      aria-hidden="true"
                      className={`relative size-5 shrink-0 transition-[rotate,color] duration-300 ease-out ${
                        isOpen ? "rotate-45 text-accent" : "text-cream/65 group-hover:text-cream"
                      }`}
                    >
                      <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded bg-current" />
                      <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded bg-current" />
                    </span>
                  </button>
                </h3>
                <div
                  id={panel}
                  role="region"
                  className={`grid transition-[grid-template-rows,margin] duration-300 ease-out ${isOpen ? "-mt-3.5 grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                >
                  <div className="overflow-hidden">
                    <p className="pb-7 text-[16px] leading-[26px] text-cream/65">{item.a}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ---------- 04 CTA ---------- */

export function Cta({ onSignIn, signedIn }: { onSignIn: () => void; signedIn: boolean }) {
  return (
    <section
      aria-labelledby="cta-title"
      className="px-5 py-24 md:py-[110px]"
      style={{ background: "radial-gradient(ellipse 60% 110% at 50% 110%, #5C1D1B 0%, #0E0C0B 100%)" }}
    >
      <div className="mx-auto flex max-w-[1000px] flex-col items-center gap-7 text-center">
        <h2
          id="cta-title"
          className="reveal-scale text-[44px] italic leading-[1.5] tracking-[-1.5px] text-cream md:text-[64px]"
        >
          Malam ini nonton apa?
        </h2>
        <p className="reveal max-w-[620px] text-[18px] leading-7 text-cream/70" style={delay(120)}>
          Masukkan User ID, dan biarkan berandamu yang menjawab.
        </p>
        <div className="reveal flex flex-wrap justify-center gap-3" style={delay(220)}>
          {signedIn ? (
            <Button onClick={onSignIn}>Coba user ID lain</Button>
          ) : (
            <>
              <Button onClick={onSignIn}>Lihat rekomendasiku</Button>
              <Button look="secondary" onClick={() => document.getElementById("cara-kerja")?.scrollIntoView()}>
                Cara kerjanya
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer ---------- */

const FOOTER_COLS = [
  { title: "JELAJAHI", links: [["Beranda", "#beranda"], ["Terpopuler", "#film"], ["Paling disukai", "#paling-disukai"]] },
  { title: "AKUN", links: [["Sign in", "#/masuk"], ["Masuk dengan User ID", "#/masuk"]] },
  { title: "BANTUAN", links: [["FAQ", "#faq"], ["Cara kerja", "#cara-kerja"], ["Keunggulan", "#keunggulan"]] },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-cream/10 bg-ink-3">
      <div className={`${WRAP} pb-10 pt-[72px]`}>
        <div className="flex flex-col justify-between gap-12 lg:flex-row">
          <div className="flex max-w-[360px] flex-col gap-4">
            <Logo variant="footer" />
            <p className="text-[15px] leading-6 text-cream/55">Temukan film berikutnya tanpa ragu.</p>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:w-[640px]">
            {FOOTER_COLS.map((col) => (
              <div key={col.title} className="flex flex-col gap-1">
                <p className="mb-1 text-[12px] font-bold leading-[1.5] tracking-[1.6px] text-cream/45">{col.title}</p>
                {col.links.map(([label, href]) => (
                  <a
                    key={label}
                    href={href}
                    className="inline-flex min-h-11 min-w-11 w-fit items-center text-[15px] leading-[1.5] text-cream/75 transition-[color,translate] duration-200 ease-out hover:translate-x-0.5 hover:text-cream"
                  >
                    {label}
                  </a>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-20 flex justify-between border-t border-cream/10 pt-5 text-[13px] leading-[1.5] text-cream/45">
          <span>© 2026 Layara</span>
          <span>Bahasa Indonesia</span>
        </div>
      </div>
    </footer>
  );
}

/* ---------- Angka dataset (tidak ada di desain) ---------- */

function Stat({ value, label, index }: { value: number | null; label: string; index: number }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const n = useCountUp(value, ref);
  return (
    <div className="reveal flex flex-col gap-1 border-t border-cream/15 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 lg:first:border-l-0 lg:first:pl-0" style={delay(index * 100)}>
      <p ref={ref} className="text-[40px] font-bold leading-[1.2] tracking-[-1px] text-cream tabular-nums md:text-[52px]">
        {value === null ? "—" : thousands(n)}
      </p>
      <p className="text-[14px] leading-[1.5] text-cream/55">{label}</p>
    </div>
  );
}

export function StatsBand({ showcase, nClusters }: { showcase: ShowcaseResponse | null; nClusters: number | null }) {
  return (
    <section aria-label="Isi dataset Layara" className="relative bg-ink pb-4 pt-6 md:pt-2">
      <div className={`${WRAP} grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4 lg:gap-0`}>
        <Stat index={0} value={showcase?.n_ratings ?? null} label="rating dari penonton" />
        <Stat index={1} value={showcase?.n_users ?? null} label="penonton di dataset" />
        <Stat index={2} value={showcase?.n_movies ?? null} label="film yang bisa direkomendasikan" />
        <Stat index={3} value={nClusters} label="kelompok selera (cluster)" />
      </div>
    </section>
  );
}

/* ---------- Cara kerja (tidak ada di desain) ---------- */

const STEPS = [
  {
    title: "Baca ratingmu",
    body: "Layara melihat semua film yang pernah kamu beri rating, dari bintang 0,5 sampai 5, dan rata-rata ratingmu.",
  },
  {
    title: "Cari kelompok seleramu",
    body: "KMeans mengelompokkan penonton berdasarkan pola rating. Kamu masuk ke kelompok yang seleranya paling mirip.",
  },
  {
    title: "Prediksi lalu urutkan",
    body: "Prediksi = rata-ratamu + seberapa kelompokmu menyukai film itu. Film yang belum kamu tonton diurutkan dari prediksi tertinggi.",
  },
] as const;

export function HowItWorks({ nClusters }: { nClusters: number | null }) {
  const section = useRef<HTMLElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  // Garis penghubung terisi seiring scroll melewati section (transform, bukan width).
  useScrollProgress(section, (p) => {
    if (line.current) line.current.style.scale = `${Math.min(1, Math.max(0, (p - 0.2) / 0.45))} 1`;
  });
  return (
    <section
      ref={section}
      id="cara-kerja"
      aria-labelledby="cara-kerja-title"
      className="scroll-mt-24 overflow-hidden bg-ink-2 py-24 md:py-[120px]"
    >
      <div className={WRAP}>
        <div className="grid gap-6 lg:grid-cols-[700px_1fr] lg:gap-[60px]">
          <div>
            <Eyebrow className="reveal">Cara kerja</Eyebrow>
            <h2 id="cara-kerja-title" className={`reveal mt-5 ${H2}`} style={delay(80)}>
              Tiga langkah dari rating ke rekomendasi.
            </h2>
          </div>
          <p className="reveal max-w-[480px] text-[17px] leading-7 text-cream/65 lg:mt-[52px]" style={delay(160)}>
            Metodenya ClusterCF: collaborative filtering berbasis cluster
            {nClusters ? `, dengan ${nClusters} kelompok selera` : ""}. Tidak ada genre atau kata kunci yang ditebak:
            semuanya dari pola rating.
          </p>
        </div>

        <div className="relative mt-16">
          <span aria-hidden="true" className="absolute left-0 right-0 top-[22px] hidden h-px bg-cream/12 lg:block" />
          <span
            ref={line}
            aria-hidden="true"
            className="absolute left-0 right-0 top-[22px] hidden h-px origin-left bg-brand lg:block"
            style={{ scale: "0 1" }}
          />
          <ol className="grid gap-12 lg:grid-cols-3 lg:gap-10">
            {STEPS.map((st, i) => (
              <li key={st.title} className="reveal group" style={delay(i * 150)}>
                <span className="relative z-10 grid size-11 place-items-center rounded-full border border-cream/25 bg-ink-2 text-[15px] font-bold text-cream transition-[border-color,background-color,color] duration-300 group-hover:border-brand group-hover:bg-brand">
                  {i + 1}
                </span>
                <div className="mt-7 h-[150px] overflow-hidden rounded-[4px] border border-cream/10 bg-ink/60 p-5 transition-[border-color] duration-300 group-hover:border-cream/25">
                  {i === 0 ? <RatingsArt /> : i === 1 ? <ClusterArt /> : <RankArt />}
                </div>
                <h3 className="mt-6 text-[20px] font-bold leading-[26px] text-cream">{st.title}</h3>
                <p className="mt-3 max-w-[380px] text-[15px] leading-6 text-cream/65">{st.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* Ilustrasi kecil per langkah. Semua animasi memakai transform/opacity dan dipicu saat kartu tampil (.is-in). */

function RatingsArt() {
  const rows: Array<[string, number]> = [["Se7en", 5], ["Heat", 4], ["Fargo", 4.5], ["Jaws", 2]];
  return (
    <ul aria-hidden="true" className="flex flex-col gap-2.5">
      {rows.map(([t, r], i) => (
        <li key={t} className="flex items-center gap-3 text-[13px]">
          <span className="w-12 text-cream/65">{t}</span>
          <span className="h-1.5 flex-1 rounded-full bg-cream/8">
            <span
              className="art-bar block h-full origin-left rounded-full bg-accent"
              style={{ width: `${(r / 5) * 100}%`, "--d": `${300 + i * 120}ms` } as CSSProperties}
            />
          </span>
          <span className="w-12 whitespace-nowrap text-right font-bold tabular-nums text-cream">
            ★ {String(r).replace(".", ",")}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ClusterArt() {
  // 5 kelompok titik; kelompok kedua (milikmu) disorot merah dengan cincin.
  const groups: Array<[number, number]> = [[50, 40], [150, 70], [255, 35], [95, 100], [215, 100]];
  const dots = [[-14, -6], [8, -12], [12, 8], [-6, 12], [0, 0], [-16, 10]];
  return (
    <svg aria-hidden="true" viewBox="0 0 300 120" className="size-full overflow-visible">
      {groups.map(([cx, cy], g) => (
        <g key={g}>
          {g === 1 && (
            <circle cx={cx} cy={cy} r="30" fill="none" stroke="#E5484D" strokeWidth="1.5" strokeDasharray="4 4" className="art-pop" style={{ "--d": "900ms" } as CSSProperties} />
          )}
          {dots.map(([dx, dy], k) => (
            <circle
              key={k}
              cx={cx + dx}
              cy={cy + dy}
              r={g === 1 && k === 4 ? 5 : 3.5}
              fill={g === 1 ? (k === 4 ? "#F2EDE4" : "#E5484D") : "rgb(242 237 228 / 0.35)"}
              className="art-pop"
              style={{ "--d": `${200 + g * 90 + k * 25}ms` } as CSSProperties}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

function RankArt() {
  const rows: Array<[string, number]> = [["#1", 4.6], ["#2", 4.4], ["#3", 4.1], ["#4", 3.9]];
  return (
    <ul aria-hidden="true" className="flex flex-col gap-2.5">
      {rows.map(([n, r], i) => (
        <li key={n} className="flex items-center gap-3 text-[13px]">
          <span className="w-6 font-bold text-accent">{n}</span>
          <span className="h-5 flex-1 overflow-hidden rounded-[3px] bg-cream/6">
            <span
              className="art-bar block h-full origin-left rounded-[3px] bg-linear-to-r from-brand/70 to-brand"
              style={{ width: `${(r / 5) * 100}%`, "--d": `${400 + i * 120}ms` } as CSSProperties}
            />
          </span>
          <span className="w-10 text-right font-bold tabular-nums text-cream">{String(r).replace(".", ",")}</span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Dinding poster parallax (tidak ada di desain) ---------- */

/** Kecepatan & arah tiap kolom (px pergeseran total sepanjang scroll section). */
const COLUMN_SPEED = [-260, 180, -120, 220, -200, 140];

export function PosterParallax({
  showcase,
  onSignIn,
}: {
  showcase: ShowcaseResponse | null;
  onSignIn: () => void;
}) {
  const section = useRef<HTMLElement>(null);
  const cols = useRef<Array<HTMLDivElement | null>>([]);
  useScrollProgress(section, (p) => {
    cols.current.forEach((el, i) => {
      if (el) el.style.translate = `0 ${((p - 0.5) * COLUMN_SPEED[i]).toFixed(1)}px`;
    });
  });

  const pool: Array<ShowcaseMovie | null> = showcase
    ? [...showcase.most_watched, ...showcase.top_rated.filter((m) => !showcase.most_watched.some((w) => w.item_id === m.item_id))]
    : Array.from({ length: 18 }, () => null);
  const columns = COLUMN_SPEED.map((_, c) => Array.from({ length: 4 }, (_, r) => pool[(c * 4 + r) % pool.length]));

  return (
    <section
      ref={section}
      aria-labelledby="parallax-title"
      className="relative h-[680px] overflow-hidden bg-ink md:h-[820px]"
    >
      <div aria-hidden="true" className="absolute inset-0 flex justify-center">
        <div className="flex -rotate-6 gap-4 pt-[40px] md:gap-5" style={{ marginTop: -160 }}>
          {columns.map((col, c) => (
            <div
              key={c}
              ref={(el) => {
                cols.current[c] = el;
              }}
              className={`flex flex-col gap-4 will-change-[translate] md:gap-5 ${c >= 4 ? "hidden md:flex" : ""} ${c % 2 ? "mt-[120px]" : ""}`}
            >
              {col.map((m, r) => (
                <Poster
                  key={r}
                  title={m?.title ?? ""}
                  palette={ROW_PALETTES[(c + r) % ROW_PALETTES.length]}
                  imageUrl={m?.poster_url ?? null}
                  size="mid"
                  bare
                  decorative
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      {/* Vignette agar teks di tengah terbaca di atas poster. */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 55% 60% at 50% 50%, rgb(14 12 11 / 0.92) 0%, rgb(14 12 11 / 0.7) 45%, rgb(14 12 11 / 0.25) 100%), linear-gradient(180deg, #141110 0%, transparent 18%, transparent 82%, #141110 100%)",
        }}
      />
      <div className="relative mx-auto flex h-full max-w-[820px] flex-col items-center justify-center gap-6 px-5 text-center">
        <Eyebrow className="reveal">Satu klik</Eyebrow>
        <h2
          id="parallax-title"
          className="reveal-scale text-[40px] font-bold leading-[1.1] tracking-[-1.5px] text-cream md:text-[64px]"
          style={delay(80)}
        >
          {showcase ? thousands(showcase.n_movies) : "Ribuan"} film.
          <br />
          <span className="text-accent">Satu yang pas</span> untuk malam ini.
        </h2>
        <p className="reveal max-w-[520px] text-[17px] leading-7 text-cream/70" style={delay(180)}>
          Daripada menggulir katalog tanpa ujung, biarkan penonton yang seleranya mirip denganmu yang memilihkan.
        </p>
        <div className="reveal" style={delay(260)}>
          <Button onClick={onSignIn}>Lihat rekomendasiku</Button>
        </div>
      </div>
    </section>
  );
}
