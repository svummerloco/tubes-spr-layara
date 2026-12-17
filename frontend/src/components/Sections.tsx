import { memo, useId, useRef, useState, type CSSProperties } from "react";
import { BENEFITS, FAQ, ROW_PALETTES } from "../design";
import { thousands } from "../format";
import { useCountUp, useScrollProgress } from "../hooks";
import type { ShowcaseMovie, ShowcaseResponse } from "../types";
import { Button, Eyebrow, Logo, Poster } from "./ui";

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

const H2 = "text-[36px] font-bold leading-[44px] tracking-[-1px] text-cream md:text-[48px] md:leading-[56px]";
const WRAP = "mx-auto max-w-[1440px] px-5 md:px-20";

/* ---------- 02 Keunggulan (bg #141110, 4 kolom 290 px, gap 40) ---------- */

export const Benefits = memo(function Benefits() {
  // Item aktif = yang sedang di-hover/difokus. Garis merah ikut pindah; tanpa interaksi kembali ke 01.
  const [active, setActive] = useState(0);
  return (
    <section id="keunggulan" aria-labelledby="keunggulan-title" className="cv-auto scroll-mt-24 bg-ink-2 py-24 md:py-[120px]">
      <div className={WRAP}>
        <Eyebrow className="reveal">Keunggulan</Eyebrow>
        <h2 id="keunggulan-title" className={`reveal mt-5 max-w-[760px] ${H2}`} style={delay(80)}>
          Lebih sedikit memilih, lebih banyak menonton.
        </h2>
        <ol
          className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4"
          onPointerLeave={() => setActive(0)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setActive(0);
          }}
        >
          {BENEFITS.map((b, i) => {
            const on = active === i;
            return (
              <li
                key={b.title}
                tabIndex={0}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className="reveal relative flex flex-col gap-3 rounded-[2px] pt-6 outline-none focus-visible:ring-2 focus-visible:ring-cream/60 focus-visible:ring-offset-8 focus-visible:ring-offset-ink-2"
                style={delay(i * 110)}
              >
                {/* Garis atas cream 20%; garis merah terisi dari kiri hanya di item aktif (default 01 seperti desain). */}
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-cream/20" />
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-0.5 bg-brand transition-[scale] duration-500 ease-out ${
                    on ? "origin-left scale-x-100" : "origin-right scale-x-0"
                  }`}
                />
                <span
                  className={`text-[20px] font-bold leading-[1.5] text-accent transition-[translate] duration-300 ease-out ${
                    on ? "translate-x-1" : ""
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="text-[20px] font-bold leading-[26px] text-cream">{b.title}</h3>
                <p className="text-[15px] leading-6 text-cream/65">{b.body}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
});

/* ---------- 03 FAQ ---------- */

export const Faq = memo(function Faq() {
  const [open, setOpen] = useState(0);
  const base = useId();
  return (
    <section id="faq" aria-labelledby="faq-title" className="cv-auto scroll-mt-24 bg-ink py-24 md:py-[120px]">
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
});

/* ---------- 04 CTA ---------- */

export const Cta = memo(function Cta({ onSignIn }: { onSignIn: () => void }) {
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
          <Button onClick={onSignIn}>Lihat rekomendasiku</Button>
          <Button look="secondary" onClick={() => document.getElementById("rating-tertinggi")?.scrollIntoView()}>
            Lihat rating tertinggi
          </Button>
        </div>
      </div>
    </section>
  );
});

/* ---------- Footer ---------- */

const FOOTER_COLS = [
  { title: "JELAJAHI", links: [["Beranda", "#beranda"], ["Terpopuler", "#film"], ["Rating tertinggi", "#rating-tertinggi"]] },
  { title: "AKUN", links: [["Sign in", "#/masuk"], ["Masuk dengan User ID", "#/masuk"]] },
  {
    title: "BANTUAN",
    links: [["FAQ", "#faq"], ["Keunggulan", "#keunggulan"], ["Laporan clustering", "#/laporan"]],
  },
] as const;

export const Footer = memo(function Footer() {
  return (
    <footer className="cv-auto border-t border-cream/10 bg-ink-3">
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
});

/* ---------- Angka dataset (tidak ada di desain) ---------- */

function Stat({ value, label, index }: { value: number | null; label: string; index: number }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useCountUp(value, ref, thousands);
  return (
    <div className="reveal flex flex-col gap-1 border-t border-cream/15 pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 lg:first:border-l-0 lg:first:pl-0" style={delay(index * 100)}>
      <p ref={ref} className="text-[40px] font-bold leading-[1.2] tracking-[-1px] text-cream tabular-nums md:text-[52px]">
        {value === null ? "—" : "0"}
      </p>
      <p className="text-[14px] leading-[1.5] text-cream/55">{label}</p>
    </div>
  );
}

export const StatsBand = memo(function StatsBand({ showcase }: { showcase: ShowcaseResponse | null }) {
  return (
    <section aria-label="Isi dataset Layara" className="relative bg-ink pb-4 pt-6 md:pt-2">
      <div className={`${WRAP} grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-3 lg:gap-0`}>
        <Stat index={0} value={showcase?.n_ratings ?? null} label="rating dari penonton" />
        <Stat index={1} value={showcase?.n_users ?? null} label="penonton di dataset" />
        <Stat index={2} value={showcase?.n_movies ?? null} label="film yang bisa direkomendasikan" />
      </div>
    </section>
  );
});

/* ---------- Dinding poster parallax (tidak ada di desain) ---------- */

/** Kecepatan & arah tiap kolom (px pergeseran total sepanjang scroll section). */
const COLUMN_SPEED = [-260, 180, -120, 220, -200, 140];

export const PosterParallax = memo(function PosterParallax({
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
          Daripada menggulir katalog tanpa ujung, langsung lihat film yang disiapkan untukmu.
        </p>
        <div className="reveal" style={delay(260)}>
          <Button onClick={onSignIn}>Lihat rekomendasiku</Button>
        </div>
      </div>
    </section>
  );
});
