import { useId, useState } from "react";
import { BENEFITS, FAQ } from "../design";
import type { MetricsReport } from "../types";
import { Button, Eyebrow, Logo } from "./ui";

const H2 = "text-[36px] font-bold leading-[44px] tracking-[-1px] text-cream md:text-[48px] md:leading-[56px]";
const WRAP = "mx-auto max-w-[1440px] px-5 md:px-20";

/* ---------- 02 Keunggulan (bg #141110, 4 kolom 290 px, gap 40) ---------- */

export function Benefits() {
  return (
    <section id="keunggulan" aria-labelledby="keunggulan-title" className="scroll-mt-24 bg-ink-2 py-24 md:py-[120px]">
      <div className={WRAP}>
        <Eyebrow>Keunggulan</Eyebrow>
        <h2 id="keunggulan-title" className={`mt-5 max-w-[760px] ${H2}`}>
          Lebih sedikit memilih, lebih banyak menonton.
        </h2>
        <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFITS.map((b, i) => (
            <li
              key={b.title}
              className={`flex flex-col gap-3 border-t-2 pt-6 ${i === 0 ? "border-brand" : "border-cream/20"}`}
            >
              <span className="text-[20px] font-bold leading-[1.5] text-accent">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="text-[20px] font-bold leading-[26px] text-cream">{b.title}</h3>
              <p className="text-[15px] leading-6 text-cream/65">{b.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Hasil pengujian (tidak ada di desain, disusun dari token desain) ---------- */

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
          <Eyebrow>FAQ</Eyebrow>
          <h2 id="faq-title" className={`mt-5 max-w-[420px] ${H2}`}>
            Pertanyaan yang sering muncul.
          </h2>
          <p className="mt-7 max-w-[380px] text-[16px] leading-[26px] text-cream/65">
            Nggak nemu jawabannya? Kirim pesan ke tim kami lewat halaman Bantuan.
          </p>
        </div>
        <ul className="border-t border-cream/15 lg:max-w-[760px]">
          {FAQ.map((item, i) => {
            const isOpen = open === i;
            const panel = `${base}-panel-${i}`;
            return (
              <li key={item.q} className="border-b border-cream/15">
                <h3>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panel}
                    onClick={() => setOpen(isOpen ? -1 : i)}
                    className="group flex w-full items-center gap-6 py-[26px] text-left"
                  >
                    <span className="flex-1 text-[18px] font-bold leading-7 text-cream md:text-[20px]">{item.q}</span>
                    <span
                      aria-hidden="true"
                      className={`w-5 text-center text-[28px] leading-[1.5] transition-colors duration-200 ${
                        isOpen ? "text-accent" : "text-cream/65 group-hover:text-cream"
                      }`}
                    >
                      {isOpen ? "−" : "+"}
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
        <h2 id="cta-title" className="text-[44px] italic leading-[1.5] tracking-[-1.5px] text-cream md:text-[64px]">
          Malam ini nonton apa?
        </h2>
        <p className="max-w-[620px] text-[18px] leading-7 text-cream/70">
          Daftar gratis, pilih tiga genre, dan biarkan berandamu yang menjawab.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {signedIn ? (
            <Button onClick={onSignIn}>Coba user ID lain</Button>
          ) : (
            <>
              <Button onClick={onSignIn}>Sign up, gratis</Button>
              <Button look="secondary" onClick={onSignIn}>
                Sudah punya akun? Sign in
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
  { title: "JELAJAHI", links: [["Beranda", "#beranda"], ["Sedang tren", "#film"], ["Genre", "#film"]] },
  { title: "AKUN", links: [["Sign in", "#/masuk"], ["Sign up", "#/masuk"], ["Daftar tontonan", "#film"]] },
  { title: "BANTUAN", links: [["FAQ", "#faq"], ["Hubungi kami", "#faq"], ["Kebijakan privasi", "#faq"]] },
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
              <div key={col.title} className="flex flex-col gap-3.5">
                <p className="text-[12px] font-bold leading-[1.5] tracking-[1.6px] text-cream/45">{col.title}</p>
                {col.links.map(([label, href]) => (
                  <a
                    key={label}
                    href={href}
                    className="w-fit text-[15px] leading-[1.5] text-cream/75 transition-colors duration-200 hover:text-cream"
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
