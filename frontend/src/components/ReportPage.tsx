import { memo, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { api } from "../api";
import { rating, thousands } from "../format";
import type { ClusterInfo, ClusteringReport, MetricKey, ReportSummaryRow } from "../types";
import { KMeansSteps } from "./KMeansSteps";
import { Button, Logo, Spinner } from "./ui";

/**
 * Dashboard laporan tugas: hasil ClusterCF (K-Means) dari output model yang asli.
 * Grafik digambar dengan SVG/CSS sendiri (tanpa library chart) supaya bundle tetap kecil. Setiap grafik
 * memakai label angka langsung dan punya tabel data, jadi warna tidak menjadi satu-satunya pembeda.
 */

/** Warna kategori cluster: hue berbeda dengan kecerahan cukup di atas latar gelap. */
const CLUSTER_COLORS = ["#E5484D", "#F2A93B", "#4FB3A9", "#7E9CF0", "#C98BDB", "#9BC46A", "#E58FB0", "#B9A27A"];
const clusterColor = (c: number) => CLUSTER_COLORS[c % CLUSTER_COLORS.length];

const MODEL_SHORT: Record<string, string> = {
  "ClusterCF (KMeans)": "ClusterCF",
  "Baseline: Global Mean": "Global Mean",
  "Baseline: User Mean": "User Mean",
  "Baseline: Popularitas": "Popularitas",
};
const short = (m: string) => MODEL_SHORT[m] ?? m;
const OURS = "ClusterCF (KMeans)";

const num = (n: number, d = 4) => rating(n, d);
const pct = (n: number, d = 1) => `${rating(n * 100, d)}%`;

const WRAP = "mx-auto max-w-[1280px] px-5 md:px-10";
const REPORT_HASH = "#/laporan";

/** Bagian tujuan dari alamat #/laporan/<bagian>, misalnya "perhitungan". */
function sectionFromHash(): string | null {
  const m = window.location.hash.match(/^#\/laporan\/([\w-]+)$/);
  return m ? m[1] : null;
}

/**
 * Gulir ke judul bagian. Langsung (tanpa animasi panjang): halaman ini sangat panjang dan sebagian isinya baru
 * digambar saat terlihat (content-visibility), jadi scroll halus bisa berhenti di posisi yang meleset.
 * Diperiksa sekali lagi di frame berikutnya kalau tata letak bergeser. Judul diberi fokus untuk pembaca layar.
 */
function scrollToSection(id: string): boolean {
  const heading = document.getElementById(`${id}-t`);
  if (!heading) return false;
  const go = () => {
    const header = document.querySelector("header")?.getBoundingClientRect().height ?? 64;
    const top = heading.getBoundingClientRect().top + window.scrollY - header - 16;
    window.scrollTo({ top: Math.max(0, top), behavior: "instant" as ScrollBehavior });
  };
  go();
  requestAnimationFrame(() => requestAnimationFrame(go));
  heading.focus({ preventScroll: true });
  return true;
}

export function ReportPage({ onBack }: { onBack: () => void }) {
  const [data, setData] = useState<ClusteringReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = (signal?: AbortSignal) => {
    setError(null);
    api
      .clusteringReport(signal)
      .then(setData)
      .catch(() => {
        if (!signal?.aborted) setError("Laporan tidak bisa dimuat. Server mungkin sedang bangun, coba lagi sebentar.");
      });
  };
  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    const prevTitle = document.title;
    document.title = "Laporan Clustering · Layara";
    return () => {
      ctrl.abort();
      document.title = prevTitle;
    };
  }, []);

  return (
    <div className="dissolve min-h-screen bg-ink">
      <header className="sticky top-0 z-30 border-b border-cream/10 bg-ink/95">
        <nav aria-label="Navigasi laporan" className={`${WRAP} flex h-16 items-center justify-between gap-4`}>
          <a href="#" onClick={(e) => (e.preventDefault(), onBack())} aria-label="Kembali ke beranda Layara" className="inline-flex min-h-11 items-center">
            <Logo />
          </a>
          <Button look="secondary" size="sm" onClick={onBack}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Kembali
          </Button>
        </nav>
      </header>

      <main className={`${WRAP} pb-24 pt-12 md:pt-16`}>
        <p className="text-[12px] font-bold uppercase tracking-[2.4px] text-accent">Laporan tugas · Sistem rekomendasi</p>
        <h1 className="mt-3 max-w-[860px] text-[34px] font-bold leading-[1.1] tracking-[-1px] text-cream md:text-[48px]">
          Hasil clustering ClusterCF (K-Means)
        </h1>
        <p className="mt-4 max-w-[760px] text-[16px] leading-7 text-cream/70">
          User dikelompokkan dengan K-Means berdasarkan pola rating yang sudah di-centering. Prediksi rating = rata-rata
          user + deviasi rating film di cluster-nya. Semua angka di halaman ini dibaca dari output training
          (<code className="text-cream/85">backend/reports/</code>) dan model yang sedang dimuat API.
        </p>

        {error ? (
          <div className="mt-12 flex flex-col items-start gap-4">
            <p role="alert" className="text-accent">{error}</p>
            <Button onClick={() => load()}>Coba lagi</Button>
          </div>
        ) : !data ? (
          <div className="mt-16 flex items-center gap-3 text-cream/70" role="status">
            <Spinner /> Menghitung laporan dari model…
          </div>
        ) : (
          <ReportBody r={data} />
        )}
      </main>
    </div>
  );
}

function ReportBody({ r }: { r: ClusteringReport }) {
  const ours = r.summary.find((s) => s.model === OURS);
  const userMean = r.summary.find((s) => s.model === "Baseline: User Mean");
  const gain = ours?.RMSE && userMean?.RMSE ? 1 - ours.RMSE.mean / userMean.RMSE.mean : null;

  // Daftar isi hanya berisi bagian yang benar-benar dirender, supaya tidak ada link yang tidak ke mana-mana.
  const toc: Array<[string, string]> = [
    ["ukuran-cluster", "Ukuran cluster"],
    ...(r.clusters.some((c) => c.top_films?.length) ? [["profil-cluster", "Profil cluster"] as [string, string]] : []),
    ...(r.projection ? [["proyeksi", "Sebaran user"] as [string, string]] : []),
    ["evaluasi", "ClusterCF vs baseline"],
    ...(r.tuning.length ? [["tuning", "Tuning k"] as [string, string]] : []),
    ...(r.per_fold.length ? [["per-fold", "Per fold"] as [string, string]] : []),
    ...(r.dataset ? [["dataset", "Dataset"] as [string, string]] : []),
    ["perhitungan", "Perhitungan langkah demi langkah"],
  ];

  // Dibuka lewat alamat #/laporan/<bagian> (tab baru, link dibagikan, tombol Back): gulir setelah isi tampil.
  useEffect(() => {
    const target = sectionFromHash();
    if (!target) return;
    // Browser memulihkan posisi scroll lama setelah reload dan bisa menimpa scroll kita: matikan selama di
    // halaman ini, lalu gulir lagi sebentar kemudian kalau judul belum berada di atas.
    const prev = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const raf = requestAnimationFrame(() => scrollToSection(target));
    const retry = window.setTimeout(() => {
      const top = document.getElementById(`${target}-t`)?.getBoundingClientRect().top ?? 0;
      if (top > 200 || top < 0) scrollToSection(target);
    }, 350);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(retry);
      history.scrollRestoration = prev;
    };
  }, []);

  const jump = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // biarkan buka di tab baru
    e.preventDefault();
    history.replaceState(null, "", `${REPORT_HASH}/${id}`);
    scrollToSection(id);
  };

  return (
    <div className="mt-10 flex flex-col gap-14">
      <nav aria-label="Isi laporan" className="-mb-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[14px]">
          {toc.map(([id, label]) => (
            <li key={id}>
              <a
                href={`${REPORT_HASH}/${id}`}
                onClick={(e) => jump(e, id)}
                className="inline-flex min-h-11 items-center text-cream/70 underline decoration-cream/25 underline-offset-4 transition-colors hover:text-cream hover:decoration-cream/70"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex flex-wrap gap-2">
        {[
          "Algoritma: K-Means (scikit-learn)",
          r.config.n_clusters !== null && `k = ${r.config.n_clusters} cluster`,
          r.config.folds !== null && `${r.config.folds}-fold cross validation`,
          r.config.k !== null && `Top-${r.config.k}`,
          r.config.threshold_relevan !== null && `Relevan jika rating ≥ ${rating(r.config.threshold_relevan)}`,
          !r.model_loaded && "Model belum dimuat: hanya data laporan",
        ]
          .filter(Boolean)
          .map((t) => (
            <span key={String(t)} className="rounded-full border border-cream/15 px-3 py-1.5 text-[13px] leading-5 text-cream/75">
              {t}
            </span>
          ))}
      </div>

      {/* KPI */}
      <section aria-label="Ringkasan angka" className="grid grid-cols-2 gap-px overflow-hidden rounded-[6px] border border-cream/10 bg-cream/10 md:grid-cols-3 lg:grid-cols-6">
        <Kpi label="Jumlah cluster" value={r.config.n_clusters !== null ? String(r.config.n_clusters) : "—"} note="dipilih dari tuning (RMSE terendah)" />
        <Kpi label="RMSE" value={ours?.RMSE ? num(ours.RMSE.mean) : "—"} note={ours?.RMSE ? `± ${num(ours.RMSE.std)} · makin kecil makin baik` : undefined} />
        <Kpi label="MAE" value={ours?.MAE ? num(ours.MAE.mean) : "—"} note={ours?.MAE ? `± ${num(ours.MAE.std)}` : undefined} />
        <Kpi label="NDCG@10" value={ours?.["NDCG@10"] ? num(ours["NDCG@10"].mean) : "—"} note={ours?.["NDCG@10"] ? `± ${num(ours["NDCG@10"].std)}` : undefined} />
        <Kpi label="Lebih baik dari User Mean" value={gain !== null ? pct(gain) : "—"} note="penurunan RMSE" />
        <Kpi
          label="Silhouette (cosine)"
          value={r.silhouette !== null ? num(r.silhouette) : "—"}
          note={r.inertia !== null ? `inertia K-Means ${rating(r.inertia, 1)}` : undefined}
        />
      </section>

      <Panel
        id="ukuran-cluster"
        title="Ukuran tiap cluster"
        desc="Jumlah user di setiap cluster pada model final (dilatih ulang dengan seluruh data)."
      >
        <ClusterSizes clusters={r.clusters} />
      </Panel>

      {r.clusters.some((c) => c.top_films?.length) && (
        <Panel
          id="profil-cluster"
          title="Profil cluster"
          desc="Genre khas = porsi rating ≥ 4 di genre itu dibanding seluruh user (lift). Film khas = deviasi rating tertinggi di cluster, dari film yang dinilai cukup banyak anggota."
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {r.clusters.map((c) => (
              <ClusterCard key={c.id} c={c} />
            ))}
          </div>
        </Panel>
      )}

      {r.projection && (
        <Panel
          id="proyeksi"
          title="Sebaran user (proyeksi 2D)"
          desc={`Vektor rating user diproyeksikan ke 2 komponen TruncatedSVD (menjelaskan ${pct(r.projection.explained_variance[0] + r.projection.explained_variance[1], 2)} variansi). Data rating sangat jarang, jadi cluster saling tumpang tindih di 2D; ini juga terlihat dari silhouette yang mendekati 0.`}
        >
          <Scatter projection={r.projection} clusters={r.clusters} />
        </Panel>
      )}

      <Panel
        id="evaluasi"
        title="ClusterCF vs baseline"
        desc={`Rata-rata ${r.config.folds ?? ""}-fold cross validation, garis tipis = ± simpangan baku antar fold.`}
      >
        <div className="grid gap-10 lg:grid-cols-2">
          <MetricBars rows={r.summary} metrics={["RMSE", "MAE"]} caption="Error prediksi rating (makin kecil makin baik)" />
          <MetricBars rows={r.summary} metrics={["Precision@10", "Recall@10", "NDCG@10"]} caption="Kualitas ranking Top-10 (makin besar makin baik)" />
        </div>
        <SummaryTable rows={r.summary} />
        <p className="mt-4 max-w-[860px] text-[14px] leading-6 text-cream/60">
          Catatan: untuk prediksi rating, ClusterCF lebih akurat dari kedua baseline rata-rata. Untuk ranking Top-10,
          baseline popularitas masih lebih tinggi, karena film populer memang paling sering dirating di dataset ini.
        </p>
      </Panel>

      {r.tuning.length > 0 && (
        <Panel id="tuning" title="Tuning jumlah cluster" desc="Cross validation untuk tiap kandidat jumlah cluster. Titik terisi = jumlah cluster yang dipakai model final.">
          <div className="grid gap-10 md:grid-cols-2">
            <LineChart rows={r.tuning} metric="RMSE" chosen={r.config.n_clusters} better="kecil" />
            <LineChart rows={r.tuning} metric="NDCG@10" chosen={r.config.n_clusters} better="besar" />
          </div>
        </Panel>
      )}

      {r.per_fold.length > 0 && (
        <Panel id="per-fold" title="Hasil per fold" desc="Nilai setiap fold untuk model final, agar terlihat seberapa stabil hasilnya.">
          <FoldTable rows={r.per_fold} />
        </Panel>
      )}

      {r.dataset && (
        <Panel id="dataset" title="Dataset" desc="MovieLens (ratings_small) setelah pembersihan.">
          <DatasetBlock d={r.dataset} />
        </Panel>
      )}

      <Panel
        id="perhitungan"
        title="Perhitungan langkah demi langkah"
        desc="Cara angka-angka di atas didapat: K-Means dan prediksi ClusterCF dijalankan ulang pada sampel kecil, dengan rumus, arti dan sumber setiap variabel, contoh hitungan, dan tabel hasil setiap langkah."
      >
        {r.walkthrough ? (
          <KMeansSteps w={r.walkthrough} fullClusters={r.config.n_clusters} />
        ) : (
          <p role="status" className="max-w-[860px] rounded-[6px] border border-cream/15 bg-ink-2 px-5 py-4 text-[15px] leading-7 text-cream/75">
            Perhitungan belum tersedia: server tidak mengirim data perhitungan. Biasanya karena backend versi lama masih
            berjalan atau data rating (<code className="text-cream/90">backend/data/processed/ratings_clean.csv</code>) tidak
            ada. Jalankan ulang backend, lalu muat ulang halaman ini.
          </p>
        )}
      </Panel>
    </div>
  );
}

/* ---------------------------------------------------------------- building blocks */

function Panel({ id, title, desc, children }: { id: string; title: string; desc?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-t`} className="scroll-mt-20">
      <h2 id={`${id}-t`} tabIndex={-1} className="scroll-mt-24 text-[22px] font-bold leading-[1.3] text-cream outline-none md:text-[26px]">
        {title}
      </h2>
      {desc && <p className="mt-2 max-w-[860px] text-[15px] leading-6 text-cream/60">{desc}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-col gap-1 bg-ink-2 p-5">
      <p className="text-[13px] leading-5 text-cream/60">{label}</p>
      <p className="text-[30px] font-bold leading-[1.15] tracking-[-0.5px] text-cream tabular-nums">{value}</p>
      {note && <p className="text-[12px] leading-[18px] text-cream/50">{note}</p>}
    </div>
  );
}

const ClusterSizes = memo(function ClusterSizes({ clusters }: { clusters: ClusterInfo[] }) {
  const total = clusters.reduce((a, c) => a + c.n_users, 0) || 1;
  const max = Math.max(1, ...clusters.map((c) => c.n_users));
  return (
    <figure>
      <ul className="flex flex-col gap-3" aria-label="Jumlah user per cluster">
        {clusters.map((c) => (
          <li key={c.id} className="grid grid-cols-[88px_1fr] items-center gap-4 md:grid-cols-[110px_1fr]">
            <span className="flex items-center gap-2 text-[14px] font-bold text-cream">
              <span aria-hidden="true" className="size-3 rounded-[3px]" style={{ background: clusterColor(c.id) }} />
              Cluster {c.id}
            </span>
            <div className="flex items-center gap-3">
              <div className="h-7 flex-1 rounded-[3px] bg-cream/6">
                <div
                  className="grow-x h-full origin-left rounded-[3px]"
                  style={{ width: `${(c.n_users / max) * 100}%`, background: clusterColor(c.id) }}
                />
              </div>
              <span className="w-[120px] shrink-0 text-right text-[14px] tabular-nums text-cream/85">
                {thousands(c.n_users)} user · {pct(c.n_users / total)}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <figcaption className="mt-3 text-[13px] text-cream/50">Total {thousands(total)} user.</figcaption>
    </figure>
  );
});

function ClusterCard({ c }: { c: ClusterInfo }) {
  return (
    <article className="flex flex-col gap-4 rounded-[6px] border border-cream/10 bg-ink-2 p-5" style={{ borderTopColor: clusterColor(c.id), borderTopWidth: 3 }}>
      <header className="flex items-baseline justify-between gap-3">
        <h3 className="text-[18px] font-bold text-cream">Cluster {c.id}</h3>
        <span className="text-[13px] tabular-nums text-cream/60">{thousands(c.n_users)} user</span>
      </header>
      <dl className="grid grid-cols-2 gap-3 text-[13px]">
        <div>
          <dt className="text-cream/55">Rata-rata rating user</dt>
          <dd className="text-[17px] font-bold tabular-nums text-cream">{c.avg_user_mean != null ? `★ ${rating(c.avg_user_mean, 2)}` : "—"}</dd>
        </div>
        <div>
          <dt className="text-cream/55">Median rating per user</dt>
          <dd className="text-[17px] font-bold tabular-nums text-cream">{c.median_ratings_per_user != null ? thousands(c.median_ratings_per_user) : "—"}</dd>
        </div>
      </dl>
      {!!c.top_genres?.length && (
        <div>
          <p className="text-[13px] text-cream/55">Genre khas</p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {c.top_genres.map((g) => (
              <li key={g.genre} className="rounded-full bg-cream/8 px-2.5 py-1 text-[13px] text-cream/90">
                {g.genre} <span className="tabular-nums text-cream/55">×{rating(g.lift, 2)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!c.top_films?.length && (
        <div>
          <p className="text-[13px] text-cream/55">Film khas (deviasi rating)</p>
          <ol className="mt-1.5 flex flex-col gap-1">
            {c.top_films.map((f, n) => (
              <li key={f.item_id} className="flex justify-between gap-3 text-[14px] leading-6">
                <span className="min-w-0 truncate text-cream/90">
                  {n + 1}. {f.title}
                  {f.year && <span className="text-cream/50"> ({f.year})</span>}
                </span>
                <span className="shrink-0 tabular-nums text-cream/70">+{rating(f.deviation, 2)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </article>
  );
}

/** Scatter SVG. Klik legenda untuk menyorot satu cluster (yang lain memudar). */
const Scatter = memo(function Scatter({
  projection,
  clusters,
}: {
  projection: NonNullable<ClusteringReport["projection"]>;
  clusters: ClusterInfo[];
}) {
  const [focus, setFocus] = useState<number | null>(null);
  const W = 720;
  const H = 420;
  const P = 28;
  const { sx, sy } = useMemo(() => {
    // Batas pakai persentil 1–99 supaya beberapa user ekstrem tidak membuat sisanya menumpuk di satu titik.
    const q = (a: number[], p: number) => a[Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1))))];
    const xs = projection.points.map((p) => p[0]).sort((a, b) => a - b);
    const ys = projection.points.map((p) => p[1]).sort((a, b) => a - b);
    const [x0, x1, y0, y1] = [q(xs, 0.01), q(xs, 0.99), q(ys, 0.01), q(ys, 0.99)];
    const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    return {
      sx: (v: number) => P + ((clamp(v, x0, x1) - x0) / (x1 - x0 || 1)) * (W - 2 * P),
      sy: (v: number) => H - P - ((clamp(v, y0, y1) - y0) / (y1 - y0 || 1)) * (H - 2 * P),
    };
  }, [projection]);

  return (
    <figure>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sorot cluster">
        <LegendButton active={focus === null} onClick={() => setFocus(null)} label="Semua" />
        {clusters.map((c) => (
          <LegendButton key={c.id} active={focus === c.id} color={clusterColor(c.id)} onClick={() => setFocus(focus === c.id ? null : c.id)} label={`Cluster ${c.id}`} />
        ))}
      </div>
      <div className="mt-4 overflow-hidden rounded-[6px] border border-cream/10 bg-ink-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Sebaran ${projection.points.length} user dalam 2 dimensi, diwarnai menurut cluster`}>
          <line x1={P} x2={W - P} y1={H - P} y2={H - P} stroke="rgb(242 237 228 / 0.15)" />
          <line x1={P} x2={P} y1={P} y2={H - P} stroke="rgb(242 237 228 / 0.15)" />
          <text x={W - P} y={H - 8} textAnchor="end" fontSize="12" fill="rgb(242 237 228 / 0.5)">Komponen 1</text>
          <text x={8} y={P - 10} fontSize="12" fill="rgb(242 237 228 / 0.5)">Komponen 2</text>
          {projection.points.map(([x, y, c, uid]) => {
            const dim = focus !== null && focus !== c;
            return (
              <circle
                key={uid}
                cx={sx(x)}
                cy={sy(y)}
                r={dim ? 2.5 : 3.5}
                fill={clusterColor(c)}
                fillOpacity={dim ? 0.08 : 0.75}
              >
                <title>{`User ${uid} · cluster ${c}`}</title>
              </circle>
            );
          })}
        </svg>
      </div>
    </figure>
  );
});

function LegendButton({ active, color, label, onClick }: { active: boolean; color?: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-[14px] transition-colors duration-200 ${
        active ? "border-cream/60 bg-cream/10 text-cream" : "border-cream/15 text-cream/70 hover:border-cream/35 hover:text-cream"
      }`}
    >
      {color && <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: color }} />}
      {label}
    </button>
  );
}

/** Bar horizontal berkelompok per metrik, dengan error bar ± std dan label nilai langsung. */
function MetricBars({ rows, metrics, caption }: { rows: ReportSummaryRow[]; metrics: MetricKey[]; caption: string }) {
  return (
    <figure>
      <figcaption className="text-[15px] font-bold text-cream/90">{caption}</figcaption>
      <div className="mt-4 flex flex-col gap-6">
        {metrics.map((m) => {
          const vals = rows.filter((r) => r[m]).map((r) => ({ model: r.model, v: r[m]! }));
          const max = Math.max(...vals.map((x) => x.v.mean + x.v.std)) * 1.08 || 1;
          return (
            <div key={m}>
              <p className="text-[13px] font-bold tracking-[0.4px] text-cream/60">{m}</p>
              <ul className="mt-2 flex flex-col gap-2">
                {vals.map(({ model, v }) => {
                  const isOurs = model === OURS;
                  return (
                    <li key={model} className="grid grid-cols-[96px_1fr_64px] items-center gap-3 text-[13px]">
                      <span className={isOurs ? "font-bold text-cream" : "text-cream/70"}>{short(model)}</span>
                      <div className="relative h-5 rounded-[3px] bg-cream/6">
                        <div
                          className={`grow-x absolute inset-y-0 left-0 origin-left rounded-[3px] ${isOurs ? "bg-brand" : "bg-cream/35"}`}
                          style={{ width: `${(v.mean / max) * 100}%` }}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute top-1/2 h-3 -translate-y-1/2 border-x border-cream/80"
                          style={{ left: `${((v.mean - v.std) / max) * 100}%`, width: `${((2 * v.std) / max) * 100}%` }}
                        >
                          <span className="absolute inset-x-0 top-1/2 h-px bg-cream/80" />
                        </span>
                      </div>
                      <span className={`text-right tabular-nums ${isOurs ? "font-bold text-cream" : "text-cream/75"}`}>{num(v.mean)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

const TH = "px-3 py-2.5 text-left text-[12px] font-bold uppercase tracking-[1px] text-cream/55";
const TD = "px-3 py-2.5 text-[14px] tabular-nums text-cream/85";
const METRICS: MetricKey[] = ["RMSE", "MAE", "Precision@10", "Recall@10", "NDCG@10"];

function SummaryTable({ rows }: { rows: ReportSummaryRow[] }) {
  return (
    <div className="mt-8 overflow-x-auto rounded-[6px] border border-cream/10">
      <table className="w-full min-w-[640px] border-collapse">
        <caption className="sr-only">Ringkasan metrik evaluasi (rata-rata ± simpangan baku)</caption>
        <thead className="bg-ink-2">
          <tr>
            <th scope="col" className={TH}>Model</th>
            {METRICS.map((m) => (
              <th key={m} scope="col" className={`${TH} text-right`}>{m}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.model} className={`border-t border-cream/10 ${r.model === OURS ? "bg-brand/10" : ""}`}>
              <th scope="row" className={`${TD} text-left font-bold text-cream`}>{r.model}</th>
              {METRICS.map((m) => (
                <td key={m} className={`${TD} text-right`}>
                  {r[m] ? `${num(r[m]!.mean)} ± ${num(r[m]!.std)}` : "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LineChart({
  rows,
  metric,
  chosen,
  better,
}: {
  rows: ClusteringReport["tuning"];
  metric: MetricKey;
  chosen: number | null;
  better: "kecil" | "besar";
}) {
  const W = 420;
  const H = 220;
  const L = 28;
  const R = 28;
  const T = 24;
  const B = 36;
  const ys = rows.map((r) => r[metric]);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = (hi - lo) * 0.25 || 0.01;
  const y0 = lo - pad;
  const y1 = hi + pad;
  const x = (i: number) => L + (rows.length > 1 ? (i / (rows.length - 1)) * (W - L - R) : (W - L - R) / 2);
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const ticks = [y0 + pad, (lo + hi) / 2, hi];
  return (
    <figure>
      <figcaption className="text-[15px] font-bold text-cream/90">
        {metric} <span className="font-normal text-cream/55">(makin {better} makin baik)</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 block h-auto w-full" role="img" aria-label={`${metric} untuk jumlah cluster ${rows.map((r) => `${r.n_clusters}: ${num(r[metric])}`).join(", ")}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgb(242 237 228 / 0.08)" />
          </g>
        ))}
        <polyline
          points={rows.map((r, i) => `${x(i)},${y(r[metric])}`).join(" ")}
          fill="none"
          stroke="#E5484D"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {rows.map((r, i) => {
          const on = r.n_clusters === chosen;
          return (
            <g key={r.n_clusters}>
              <circle cx={x(i)} cy={y(r[metric])} r={on ? 6 : 4.5} fill={on ? "#E5484D" : "#141110"} stroke="#E5484D" strokeWidth="2" />
              <text x={x(i)} y={y(r[metric]) - 11} textAnchor="middle" fontSize="11" fill="rgb(242 237 228 / 0.8)">{num(r[metric])}</text>
              <text x={x(i)} y={H - 12} textAnchor="middle" fontSize="12" fontWeight={on ? 700 : 400} fill={on ? "#F2EDE4" : "rgb(242 237 228 / 0.6)"}>
                k={r.n_clusters}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function FoldTable({ rows }: { rows: ClusteringReport["per_fold"] }) {
  const ours = rows.filter((r) => r.model === OURS);
  return (
    <div className="overflow-x-auto rounded-[6px] border border-cream/10">
      <table className="w-full min-w-[640px] border-collapse">
        <caption className="sr-only">Metrik ClusterCF per fold</caption>
        <thead className="bg-ink-2">
          <tr>
            <th scope="col" className={TH}>Fold</th>
            {METRICS.map((m) => (
              <th key={m} scope="col" className={`${TH} text-right`}>{m}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ours.map((r) => (
            <tr key={r.fold} className="border-t border-cream/10">
              <th scope="row" className={`${TD} text-left font-bold text-cream`}>{r.fold}</th>
              {METRICS.map((m) => (
                <td key={m} className={`${TD} text-right`}>{r[m] !== null ? num(r[m]!) : "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DatasetBlock({ d }: { d: NonNullable<ClusteringReport["dataset"]> }) {
  const dist = Object.entries(d.distribusi_rating).sort((a, b) => Number(a[0]) - Number(b[0]));
  const max = Math.max(...dist.map(([, n]) => n));
  return (
    <div className="grid gap-10 lg:grid-cols-[320px_1fr]">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
        {[
          ["Rating", thousands(d.jumlah_rating)],
          ["User", thousands(d.jumlah_user)],
          ["Film", thousands(d.jumlah_item)],
          ["Sparsity", `${rating(d.sparsity_persen, 2)}%`],
          ["Rata-rata rating", `★ ${rating(d.rating_rata2, 2)}`],
          ["Rating / user (median)", thousands(d.rating_per_user_min_median_max[1])],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-[13px] text-cream/55">{k}</dt>
            <dd className="text-[22px] font-bold tabular-nums text-cream">{v}</dd>
          </div>
        ))}
      </dl>
      <figure>
        <figcaption className="text-[15px] font-bold text-cream/90">Distribusi nilai rating</figcaption>
        <div className="mt-4 flex h-[180px] items-end gap-1.5 md:gap-2.5" role="img" aria-label={dist.map(([k, n]) => `${k}: ${thousands(n)}`).join(", ")}>
          {dist.map(([k, n]) => (
            <div key={k} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div className="flex w-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[11px] tabular-nums text-cream/60">{n >= 1000 ? `${rating(n / 1000, 1)}rb` : n}</span>
                <div className="grow-y w-full origin-bottom rounded-t-[3px] bg-accent/80" style={{ height: `${(n / max) * 85}%` }} />
              </div>
              <span className="text-[12px] tabular-nums text-cream/70">{k.replace(".", ",")}</span>
            </div>
          ))}
        </div>
      </figure>
    </div>
  );
}
