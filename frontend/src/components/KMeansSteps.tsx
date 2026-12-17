import { memo, useState, type ReactNode } from "react";
import { rating } from "../format";
import type { KMeansWalkthrough } from "../types";

/**
 * Perhitungan ClusterCF langkah demi langkah pada sampel kecil. Semua angka dikirim backend
 * (app/services/kmeans_walkthrough.py) dari data rating yang sama dengan model; tidak ada yang dikarang di sini.
 * Setiap langkah: apa itu, rumus, tabel variabel (arti, sumber, nilai), contoh hitungan, lalu tabel hasil.
 */

const LETTER = ["A", "B", "C", "D", "E", "F", "G", "H"];
const SAMPLE_COLORS = ["#E5484D", "#4FB3A9", "#F2A93B", "#7E9CF0", "#C98BDB", "#9BC46A", "#E58FB0", "#B9A27A"];
const cl = (c: number) => LETTER[c] ?? String(c);
const n4 = (v: number | null | undefined, d = 4) => (v === null || v === undefined ? "" : rating(v, d));
const MONO = "font-mono";
/** Angka negatif di tengah rumus diberi kurung dan tanda minus asli: 2 − (−0,5). */
const p4 = (v: number) => (v < 0 ? `(−${rating(-v, 4)})` : rating(v, 4));

/* ---------------------------------------------------------------- notasi */

function S({ b, sub, sup }: { b: ReactNode; sub?: ReactNode; sup?: ReactNode }) {
  return (
    <span className="whitespace-nowrap italic">
      {b}
      {sub !== undefined && <sub className="not-italic text-[0.72em]">{sub}</sub>}
      {sup !== undefined && <sup className="not-italic text-[0.72em]">{sup}</sup>}
    </span>
  );
}
const r_ui = <S b="r" sub="u,i" />;
const rbar_u = <S b="r̄" sub="u" />;
const c_ui = <S b="c" sub="u,i" />;
const x_ui = <S b="x" sub="u,i" />;
const mu_ki = <S b="μ" sub="k,i" />;
const d_uk = <S b="d" sub="u,k" />;
const dev_ki = <S b="dev" sub="k,i" />;
const rhat_ui = <S b="r̂" sub="u,i" />;

function Formula({ children }: { children: ReactNode }) {
  return (
    <div className={`overflow-x-auto rounded-[6px] border border-cream/12 bg-ink-3 px-5 py-4 text-[17px] leading-8 text-cream ${MONO}`}>
      {children}
    </div>
  );
}

type VarRow = [symbol: ReactNode, meaning: ReactNode, source: ReactNode, value?: ReactNode];

function Vars({ rows }: { rows: VarRow[] }) {
  return (
    <div className="overflow-x-auto rounded-[6px] border border-cream/10">
      <table className="w-full min-w-[720px] border-collapse text-[14px] leading-6">
        <caption className="sr-only">Arti dan sumber setiap variabel</caption>
        <thead className="bg-ink-2 text-left text-[12px] font-bold uppercase tracking-[1px] text-cream/55">
          <tr>
            <th scope="col" className="w-[110px] px-3 py-2">Simbol</th>
            <th scope="col" className="px-3 py-2">Arti</th>
            <th scope="col" className="px-3 py-2">Sumber</th>
            <th scope="col" className="w-[150px] px-3 py-2">Nilai / contoh</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([sym, mean, src, val], i) => (
            <tr key={i} className="border-t border-cream/10 align-top">
              <th scope="row" className={`px-3 py-2.5 text-left text-[16px] font-normal text-cream ${MONO}`}>{sym}</th>
              <td className="px-3 py-2.5 text-cream/85">{mean}</td>
              <td className="px-3 py-2.5 text-cream/70">{src}</td>
              <td className={`px-3 py-2.5 tabular-nums text-cream/85 ${MONO}`}>{val}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Code({ children }: { children: ReactNode }) {
  return <code className={`rounded-[3px] bg-cream/8 px-1.5 py-0.5 text-[0.92em] text-cream ${MONO}`}>{children}</code>;
}

function Example({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[6px] border-l-[3px] border-accent bg-accent/8 px-5 py-4 text-[15px] leading-7 text-cream/90">
      <p className="mb-1 text-[12px] font-bold uppercase tracking-[1.4px] text-accent">Contoh hitungan</p>
      {children}
    </div>
  );
}

function Step({ n, id, title, what, children }: { n: number; id: string; title: string; what: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-t`} className="cv-auto scroll-mt-20 border-t border-cream/10 pt-10">
      <p className="text-[12px] font-bold uppercase tracking-[2px] text-accent">Langkah {n}</p>
      <h3 id={`${id}-t`} className="mt-1 text-[21px] font-bold leading-[1.3] text-cream md:text-[24px]">{title}</h3>
      <div className="mt-3 max-w-[900px] text-[15px] leading-7 text-cream/75">{what}</div>
      <div className="mt-6 flex flex-col gap-5">{children}</div>
    </section>
  );
}

function Sub({ children }: { children: ReactNode }) {
  return <h4 className="text-[13px] font-bold uppercase tracking-[1.2px] text-cream/60">{children}</h4>;
}

/* ---------------------------------------------------------------- tabel matriks */

interface MatrixProps {
  caption: string;
  rowHead: string;
  rows: ReactNode[];
  cols: Array<{ label: string; title?: string }>;
  cell: (r: number, c: number) => ReactNode;
  cellClass?: (r: number, c: number) => string;
  extra?: Array<{ label: string; value: (r: number) => ReactNode }>;
  maxH?: boolean;
}

function Matrix({ caption, rowHead, rows, cols, cell, cellClass, extra = [], maxH = true }: MatrixProps) {
  return (
    <div className={`overflow-auto rounded-[6px] border border-cream/10 ${maxH ? "max-h-[460px]" : ""}`}>
      <table className="w-max min-w-full border-collapse text-[13px] tabular-nums">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-10 bg-ink-2">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-ink-2 px-3 py-2 text-left font-bold text-cream/60">{rowHead}</th>
            {cols.map((c) => (
              <th key={c.label} scope="col" title={c.title} className="px-2.5 py-2 text-right font-bold text-cream/60">
                {c.title ? <abbr title={c.title} className="no-underline">{c.label}</abbr> : c.label}
              </th>
            ))}
            {extra.map((e) => (
              <th key={e.label} scope="col" className="border-l border-cream/10 px-3 py-2 text-right font-bold text-cream/80">{e.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((label, r) => (
            <tr key={r} className="border-t border-cream/8">
              <th scope="row" className="sticky left-0 bg-ink px-3 py-1.5 text-left font-bold text-cream/90">{label}</th>
              {cols.map((_, c) => (
                <td key={c} className={`px-2.5 py-1.5 text-right ${cellClass?.(r, c) ?? "text-cream/80"}`}>{cell(r, c)}</td>
              ))}
              {extra.map((e) => (
                <td key={e.label} className="border-l border-cream/10 px-3 py-1.5 text-right font-bold text-cream">{e.value(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ClusterTag({ c }: { c: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-bold text-cream">
      <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: SAMPLE_COLORS[c % SAMPLE_COLORS.length] }} />
      {cl(c)}
    </span>
  );
}

/* ---------------------------------------------------------------- komponen utama */

export const KMeansSteps = memo(function KMeansSteps({ w, fullClusters }: { w: KMeansWalkthrough; fullClusters: number | null }) {
  const [iterIdx, setIterIdx] = useState(0);
  const { params: P, sources: SRC } = w;
  const films = w.films.map((f, i) => ({ label: `F${i + 1}`, title: `${f.title}${f.year ? ` (${f.year})` : ""}` }));
  const userLabels = w.users.map((u) => `User ${u}`);
  const isTest = (r: number, c: number) => w.test[r]?.item_index === c;
  const K = P.k;
  const centroidCols = Array.from({ length: K }, (_, k) => k);
  const last = w.iterations[w.iterations.length - 1];

  // Contoh hitungan: user pertama di sampel yang bukan centroid awal (jaraknya ke centroid tidak 0).
  const u = Math.max(0, w.users.findIndex((_, i) => !w.init_rows.includes(i)));
  const uid = w.users[u];
  const uRated = w.ratings[u].map((v, i) => [v, i] as const).filter(([v]) => v !== null) as Array<readonly [number, number]>;
  const uSum = uRated.reduce((a, [v]) => a + v, 0);
  const ex = uRated[0];
  const exC = w.centered[u][ex[1]];
  const sumSq = w.centered[u].reduce((a, v) => a + v * v, 0);
  const it0 = w.iterations[0];
  const cK = w.final_assign[u];
  const pred = w.predictions[u];
  const predFilm = films[pred.item_index];
  const members = (k: number) => w.final_assign.map((a, i) => (a === k ? i : -1)).filter((i) => i >= 0);
  const it = w.iterations[Math.min(iterIdx, w.iterations.length - 1)];
  const prevAssign = iterIdx > 0 ? w.iterations[iterIdx - 1].assign : null;
  const nTest = w.predictions.length;
  const errs = w.predictions.map((p) => p.pred_clustercf - p.actual);
  const sse = errs.reduce((a, e) => a + e * e, 0);
  const sae = errs.reduce((a, e) => a + Math.abs(e), 0);

  return (
    <div className="flex flex-col gap-12">
      {/* Ringkasan sampel */}
      <div className="grid gap-4 rounded-[6px] border border-cream/10 bg-ink-2 p-5 text-[15px] leading-7 text-cream/80 md:grid-cols-2">
        <p>
          Model penuh dilatih pada 671 user × 9.066 film, terlalu besar untuk ditulis sebagai tabel. Karena itu algoritma{" "}
          <b className="text-cream">yang sama</b> dijalankan pada <b className="text-cream">sampel kecil</b>:{" "}
          {P.n_users} user × {P.n_items} film dengan <b className="text-cream">k = {K} cluster</b>
          {fullClusters !== null && ` (model penuh memakai ${fullClusters})`}. Angka di bagian ini berbeda dengan hasil
          model penuh di atas, tetapi rumusnya sama persis.
        </p>
        <ul className="flex flex-col gap-1 text-[14px]">
          <li>Data rating: <Code>{SRC.ratings}</Code></li>
          <li>Kolom: <Code>{SRC.ratings_columns.user}</Code>, <Code>{SRC.ratings_columns.film}</Code>, <Code>{SRC.ratings_columns.rating}</Code></li>
          <li>Hasil pembersihan dari: <Code>{SRC.ratings_raw}</Code></li>
          <li>Kode perhitungan: <Code>{SRC.code}</Code></li>
          <li>Rumus model asli: <Code>{SRC.model_code}</Code></li>
        </ul>
      </div>

      {/* ------------------------------------------------ 0. Data */}
      <Step
        n={0}
        id="langkah-data"
        title="Sampel data rating dan data uji"
        what={
          <>
            <p>
              Dipilih {P.n_items} film yang paling sering dirating di seluruh dataset, lalu {P.n_users} user yang paling banyak
              merating ke-{P.n_items} film itu. Hasilnya matriks rating <i>R</i> berukuran {P.n_users} × {P.n_items}. Sel kosong berarti
              user belum merating film tersebut.
            </p>
            <p className="mt-2">
              Untuk menguji model, <b className="text-cream">satu rating per user disembunyikan</b> (dipilih acak dengan seed {P.seed}).
              Rating ini disebut <b className="text-cream">data uji</b>. Langkah 1–7 tidak boleh melihatnya, lalu di langkah 8–9 data
              uji dipakai untuk mengukur seberapa jauh tebakan model meleset. Di tabel, sel data uji ditandai <span className="rounded-[3px] bg-sail/25 px-1.5 text-cream">uji</span>.
            </p>
          </>
        }
      >
        <Vars
          rows={[
            [<i>U</i>, "Himpunan user di sampel", <>Kolom <Code>userId</Code> di <Code>ratings_clean.csv</Code>, {P.n_users} user paling aktif</>, `${P.n_users} user`],
            [<i>I</i>, "Himpunan film di sampel (F1–F" + P.n_items + ")", <>Kolom <Code>movieId</Code>, {P.n_items} film paling sering dirating; judul dari <Code>movies_metadata_clean.csv</Code></>, `${P.n_items} film`],
            [r_ui, "Rating user u untuk film i (0,5–5)", <>Kolom <Code>rating</Code> di <Code>ratings_clean.csv</Code></>, `User ${uid}, ${films[ex[1]].label}: ${n4(ex[0], 1)}`],
            [<S b="I" sub="u" />, "Film yang sudah dirating user u (tanpa data uji)", "Sel yang terisi di baris user u", `User ${uid}: ${uRated.length} film`],
          ]}
        />
        <Sub>Daftar film</Sub>
        <ol className="grid gap-x-6 gap-y-1 text-[14px] text-cream/80 sm:grid-cols-2 lg:grid-cols-3">
          {films.map((f, i) => (
            <li key={f.label}>
              <b className="text-cream">{f.label}</b> · {f.title} <span className="text-cream/45">(movieId {w.films[i].item_id})</span>
            </li>
          ))}
        </ol>
        <Sub>Matriks rating R (training) dan posisi data uji</Sub>
        <Matrix
          caption="Matriks rating sampel"
          rowHead="User"
          rows={userLabels}
          cols={films}
          cell={(r, c) => (isTest(r, c) ? "uji" : n4(w.ratings[r][c], 1))}
          cellClass={(r, c) => (isTest(r, c) ? "bg-sail/25 text-cream" : "text-cream/85")}
        />
      </Step>

      {/* ------------------------------------------------ 1. Rata-rata user */}
      <Step
        n={1}
        id="langkah-rata"
        title="Rata-rata rating tiap user"
        what="Setiap orang punya kebiasaan memberi nilai sendiri: ada yang royal, ada yang pelit. Rata-rata ini dipakai sebagai patokan pribadi user, dan nanti juga sebagai dasar prediksi."
      >
        <Formula>
          {rbar_u} = ( Σ<sub>i∈I<sub>u</sub></sub> {r_ui} ) / |<S b="I" sub="u" />|
        </Formula>
        <Vars
          rows={[
            [rbar_u, "Rata-rata rating user u", "Dihitung dari baris user u di matriks R (langkah 0)", `User ${uid}: ${n4(w.user_mean[u])}`],
            [<>Σ {r_ui}</>, "Jumlah semua rating user u", "Langkah 0", n4(uSum, 1)],
            [<>|<S b="I" sub="u" />|</>, "Banyaknya film yang dirating user u (data uji tidak dihitung)", "Langkah 0", String(w.counts[u])],
          ]}
        />
        <Example>
          User {uid} merating {w.counts[u]} film dengan total {n4(uSum, 1)}, jadi {rbar_u} = {n4(uSum, 1)} / {w.counts[u]} ={" "}
          <b>{n4(w.user_mean[u])}</b>.
        </Example>
        <Matrix
          caption="Rata-rata rating tiap user"
          rowHead="User"
          rows={userLabels}
          cols={[]}
          cell={() => null}
          extra={[
            { label: "Σ rating", value: (r) => n4(w.ratings[r].reduce<number>((a, v) => a + (v ?? 0), 0), 1) },
            { label: "|Iu|", value: (r) => w.counts[r] },
            { label: "r̄u", value: (r) => n4(w.user_mean[r]) },
          ]}
        />
      </Step>

      {/* ------------------------------------------------ 2. Centering */}
      <Step
        n={2}
        id="langkah-centering"
        title="Centering: rating dikurangi rata-rata user"
        what="Supaya yang dibandingkan adalah selera, bukan kebiasaan royal atau pelit. Nilai positif berarti user lebih suka film itu dibanding biasanya, negatif berarti kurang suka. Film yang belum dirating diisi 0 (netral)."
      >
        <Formula>
          {c_ui} = {r_ui} − {rbar_u} &nbsp; jika film i sudah dirating, &nbsp; {c_ui} = 0 &nbsp; jika belum
        </Formula>
        <Vars
          rows={[
            [c_ui, "Rating user u untuk film i setelah dikurangi rata-ratanya", "Dihitung di langkah ini", `User ${uid}, ${films[ex[1]].label}: ${n4(exC)}`],
            [r_ui, "Rating asli", "Langkah 0 (matriks R)", n4(ex[0], 1)],
            [rbar_u, "Rata-rata rating user u", "Langkah 1", n4(w.user_mean[u])],
          ]}
        />
        <Example>
          User {uid} memberi {films[ex[1]].title.split(" (")[0]} ({films[ex[1]].label}) nilai {n4(ex[0], 1)}, sedangkan rata-ratanya{" "}
          {n4(w.user_mean[u])}. Jadi {c_ui} = {n4(ex[0], 1)} − {n4(w.user_mean[u])} = <b>{n4(exC)}</b>.
        </Example>
        <Matrix
          caption="Matriks rating setelah centering"
          rowHead="User"
          rows={userLabels}
          cols={films}
          cell={(r, c) => n4(w.centered[r][c])}
          cellClass={(r, c) =>
            w.ratings[r][c] === null ? "text-cream/30" : w.centered[r][c] > 0 ? "text-[#7fd1c7]" : w.centered[r][c] < 0 ? "text-[#f08a8d]" : "text-cream/80"
          }
        />
        <p className="text-[13px] text-cream/55">Hijau = di atas rata-rata user, merah = di bawah, abu-abu = belum dirating (diisi 0).</p>
      </Step>

      {/* ------------------------------------------------ 3. Normalisasi */}
      <Step
        n={3}
        id="langkah-normalisasi"
        title="Normalisasi panjang vektor (L2)"
        what={
          <>
            Setiap baris user dianggap sebagai vektor, lalu dibagi panjangnya sehingga panjang semua vektor menjadi 1. Dengan begitu
            user yang merating banyak film tidak otomatis terlihat "jauh" dari user lain, dan jarak K-Means mengukur{" "}
            <b className="text-cream">kemiripan arah selera</b> (setara cosine similarity). Model asli melakukan hal yang sama dengan{" "}
            <Code>sklearn.preprocessing.normalize</Code>.
          </>
        }
      >
        <Formula>
          ‖<S b="c" sub="u" />‖ = √( Σ<sub>i</sub> {c_ui}<sup>2</sup> ) &nbsp;&nbsp;&nbsp; {x_ui} = {c_ui} / ‖<S b="c" sub="u" />‖
        </Formula>
        <Vars
          rows={[
            [<>‖<S b="c" sub="u" />‖</>, "Panjang vektor selera user u", "Dari matriks centering (langkah 2)", `User ${uid}: ${n4(w.norms[u])}`],
            [x_ui, "Nilai selera user u untuk film i setelah dinormalisasi. Inilah input K-Means", "Dihitung di langkah ini", `${films[ex[1]].label}: ${n4(w.normalized[u][ex[1]])}`],
          ]}
        />
        <Example>
          Jumlah kuadrat baris user {uid} = {n4(sumSq)}, jadi ‖<S b="c" sub="u" />‖ = √{n4(sumSq)} = {n4(w.norms[u])}. Untuk{" "}
          {films[ex[1]].label}: {x_ui} = {n4(exC)} / {n4(w.norms[u])} = <b>{n4(w.normalized[u][ex[1]])}</b>.
        </Example>
        <Matrix
          caption="Matriks setelah normalisasi"
          rowHead="User"
          rows={userLabels}
          cols={films}
          cell={(r, c) => n4(w.normalized[r][c])}
          extra={[{ label: "‖cu‖", value: (r) => n4(w.norms[r]) }]}
        />
      </Step>

      {/* ------------------------------------------------ 4. Centroid awal */}
      <Step
        n={4}
        id="langkah-centroid-awal"
        title={`Centroid awal (k = ${K})`}
        what={
          <>
            Centroid adalah titik pusat sebuah cluster, yaitu "selera rata-rata" anggotanya. Sebagai titik awal dipakai {K} user nyata
            dengan aturan <b className="text-cream">farthest-first</b>: user dengan rating terbanyak, lalu berulang kali user yang paling
            jauh dari centroid yang sudah terpilih, supaya titik awalnya tersebar. Model penuh memakai k-means++ dari scikit-learn yang
            idenya serupa (titik awal dipilih saling berjauhan).
          </>
        }
      >
        <Vars
          rows={[
            [<i>k</i>, "Jumlah cluster pada sampel", "Parameter (ditentukan untuk sampel)", String(K)],
            [mu_ki, "Koordinat centroid cluster k pada film i", "Baris user terpilih dari matriks langkah 3", "lihat tabel"],
          ]}
        />
        <Example>
          Centroid awal:{" "}
          {w.init_rows.map((r, k) => (
            <span key={k}>
              {k > 0 && ", "}
              <ClusterTag c={k} /> = user {w.users[r]}
            </span>
          ))}
          .
        </Example>
        <Matrix
          caption="Centroid awal"
          rowHead="Centroid"
          rows={centroidCols.map((k) => <ClusterTag key={k} c={k} />)}
          cols={films}
          cell={(r, c) => n4(it0.centroids_in[r][c])}
          maxH={false}
        />
      </Step>

      {/* ------------------------------------------------ 5. Iterasi */}
      <Step
        n={5}
        id="langkah-iterasi"
        title="Iterasi K-Means: jarak, assign cluster, update centroid"
        what={
          <>
            <p>Setiap iterasi terdiri dari tiga langkah kecil yang diulang sampai tidak ada user yang pindah cluster (konvergen):</p>
            <ol className="mt-2 list-decimal pl-5">
              <li><b className="text-cream">Hitung jarak</b> setiap user ke setiap centroid.</li>
              <li><b className="text-cream">Assign</b>: user masuk ke cluster dengan centroid terdekat.</li>
              <li><b className="text-cream">Update centroid</b>: centroid baru = rata-rata semua anggotanya.</li>
            </ol>
            <p className="mt-2">
              Pada sampel ini K-Means {P.converged ? `konvergen setelah ${P.n_iterations} iterasi` : `belum konvergen setelah ${P.n_iterations} iterasi (batas)`}.
            </p>
          </>
        }
      >
        <Formula>
          {d_uk} = Σ<sub>i</sub> ( {x_ui} − {mu_ki} )<sup>2</sup>
          <br />
          cluster(u) = argmin<sub>k</sub> {d_uk}
          <br />
          {mu_ki} (baru) = ( Σ<sub>u ∈ cluster k</sub> {x_ui} ) / <S b="n" sub="k" />
          <br />
          <i>J</i> = Σ<sub>u</sub> min<sub>k</sub> {d_uk} &nbsp; (inertia)
        </Formula>
        <Vars
          rows={[
            [d_uk, "Jarak kuadrat (Euclidean) user u ke centroid k. Makin kecil makin mirip", "Langkah 3 (x) dan centroid iterasi sebelumnya (μ)", `User ${uid} → ${cl(0)}: ${n4(it0.distances[u][0])}`],
            ["cluster(u)", "Cluster user u = centroid dengan jarak terkecil", "Kolom jarak di iterasi yang sama", `User ${uid}: ${cl(it0.assign[u])} (iterasi 1)`],
            [<S b="n" sub="k" />, "Banyaknya anggota cluster k", "Hasil assign", it0.sizes.map((s, k) => `${cl(k)}=${s}`).join(", ")],
            [mu_ki, "Centroid baru: rata-rata nilai x anggota cluster k untuk film i", "Langkah 3 + hasil assign", "lihat tabel"],
            [<i>J</i>, "Inertia: total jarak setiap user ke centroid-nya. Harus turun atau tetap di setiap iterasi", "Dihitung dari kolom jarak", n4(it0.inertia)],
          ]}
        />
        <Example>
          Iterasi 1, user {uid}: jarak ke centroid{" "}
          {centroidCols.map((k) => (
            <span key={k}>
              {k > 0 && ", "}
              {cl(k)} = {n4(it0.distances[u][k])}
            </span>
          ))}
          . Yang terkecil adalah {cl(it0.assign[u])}, jadi user {uid} masuk <ClusterTag c={it0.assign[u]} />. Rincian jarak ke {cl(0)}: ({p4(w.normalized[u][0])} −{" "}
          {p4(it0.centroids_in[0][0])})² + ({p4(w.normalized[u][1])} − {p4(it0.centroids_in[0][1])})² + … (sampai F{P.n_items}) ={" "}
          {n4(it0.distances[u][0])}.
        </Example>

        <InertiaBars iterations={w.iterations} active={iterIdx} onPick={setIterIdx} />

        <div role="tablist" aria-label="Pilih iterasi" className="flex flex-wrap gap-2">
          {w.iterations.map((x, i) => (
            <button
              key={x.iteration}
              type="button"
              role="tab"
              aria-selected={i === iterIdx}
              onClick={() => setIterIdx(i)}
              className={`min-h-11 rounded-full border px-4 text-[14px] transition-colors duration-200 ${
                i === iterIdx ? "border-cream/60 bg-cream/10 font-bold text-cream" : "border-cream/15 text-cream/70 hover:border-cream/35 hover:text-cream"
              }`}
            >
              Iterasi {x.iteration}
            </button>
          ))}
        </div>

        <div role="tabpanel" aria-label={`Iterasi ${it.iteration}`} className="flex flex-col gap-5">
          <p className="text-[15px] text-cream/80">
            Iterasi {it.iteration}: ukuran cluster {it.sizes.map((s, k) => `${cl(k)} = ${s}`).join(", ")} · inertia J = {n4(it.inertia)} ·{" "}
            {it.changed === null ? "iterasi pertama" : it.changed === 0 ? "tidak ada user yang pindah → konvergen" : `${it.changed} user pindah cluster`}.
          </p>
          <Sub>a. Centroid yang dipakai (hasil iterasi sebelumnya{it.iteration === 1 ? ", yaitu centroid awal" : ""})</Sub>
          <Matrix
            caption={`Centroid masuk iterasi ${it.iteration}`}
            rowHead="Centroid"
            rows={centroidCols.map((k) => <ClusterTag key={k} c={k} />)}
            cols={films}
            cell={(r, c) => n4(it.centroids_in[r][c])}
            maxH={false}
          />
          <Sub>b. Jarak setiap user ke setiap centroid dan hasil assign</Sub>
          <Matrix
            caption={`Jarak dan assign iterasi ${it.iteration}`}
            rowHead="User"
            rows={userLabels}
            cols={centroidCols.map((k) => ({ label: `d(u, ${cl(k)})` }))}
            cell={(r, c) => n4(it.distances[r][c])}
            cellClass={(r, c) => (it.assign[r] === c ? "font-bold text-cream bg-cream/8" : "text-cream/65")}
            extra={[
              { label: "Cluster", value: (r) => <ClusterTag c={it.assign[r]} /> },
              {
                label: "Pindah?",
                value: (r) => (prevAssign && prevAssign[r] !== it.assign[r] ? `ya (dari ${cl(prevAssign[r])})` : "–"),
              },
            ]}
          />
          <Sub>c. Centroid baru (rata-rata anggota) untuk iterasi berikutnya</Sub>
          <Matrix
            caption={`Centroid baru iterasi ${it.iteration}`}
            rowHead="Centroid"
            rows={centroidCols.map((k) => <ClusterTag key={k} c={k} />)}
            cols={films}
            cell={(r, c) => n4(it.centroids_out[r][c])}
            extra={[{ label: "n_k", value: (r) => it.sizes[r] }]}
            maxH={false}
          />
        </div>
      </Step>

      {/* ------------------------------------------------ 6. Hasil cluster */}
      <Step
        n={6}
        id="langkah-hasil"
        title="Hasil akhir clustering sampel"
        what={`Anggota setiap cluster setelah iterasi terakhir (iterasi ${last.iteration}). Huruf A, B, C hanya label pada sampel ini; tidak sama dengan cluster 0–4 pada model penuh.`}
      >
        <div className="grid gap-4 md:grid-cols-3">
          {centroidCols.map((k) => (
            <div key={k} className="rounded-[6px] border border-cream/10 bg-ink-2 p-4" style={{ borderTopColor: SAMPLE_COLORS[k], borderTopWidth: 3 }}>
              <p className="flex items-center justify-between text-[15px]">
                <ClusterTag c={k} />
                <span className="text-cream/60">{members(k).length} user</span>
              </p>
              <p className="mt-2 text-[14px] leading-6 text-cream/80">{members(k).map((i) => w.users[i]).join(", ")}</p>
            </div>
          ))}
        </div>
      </Step>

      {/* ------------------------------------------------ 7. Deviasi */}
      <Step
        n={7}
        id="langkah-deviasi"
        title="Deviasi rating film di tiap cluster"
        what={
          <>
            Inti ClusterCF: untuk setiap cluster dihitung seberapa jauh anggotanya menilai sebuah film di atas atau di bawah kebiasaan
            mereka sendiri. Pembagi ditambah <b className="text-cream">λ (shrinkage)</b> agar film yang baru dirating sedikit anggota
            tidak langsung dianggap sangat disukai atau dibenci. Rumus ini sama dengan <Code>cluster_item_dev</Code> di{" "}
            <Code>model.py</Code>.
          </>
        }
      >
        <Formula>
          {dev_ki} = ( Σ<sub>u ∈ cluster k, i ∈ I<sub>u</sub></sub> {c_ui} ) / ( <S b="n" sub="k,i" /> + λ )
        </Formula>
        <Vars
          rows={[
            [dev_ki, "Deviasi film i di cluster k. Positif = cluster ini menyukai film itu lebih dari biasanya", "Dihitung di langkah ini", "lihat tabel"],
            [<>Σ {c_ui}</>, "Jumlah nilai centering anggota cluster k yang merating film i", "Langkah 2 (c) + langkah 6 (anggota)", "lihat tabel"],
            [<S b="n" sub="k,i" />, "Banyaknya anggota cluster k yang merating film i", "Langkah 0 + langkah 6", "lihat tabel"],
            ["λ", "Shrinkage, peredam untuk film yang jarang dirating", "Parameter model (ClusterCF.shrinkage)", n4(P.shrinkage, 1)],
          ]}
        />
        <Example>
          Cluster {cl(cK)} dan {predFilm.label}: Σ c = {n4(w.dev_sum[cK][pred.item_index])}, n = {w.dev_count[cK][pred.item_index]}, jadi{" "}
          {dev_ki} = {n4(w.dev_sum[cK][pred.item_index])} / ({w.dev_count[cK][pred.item_index]} + {n4(P.shrinkage, 0)}) ={" "}
          <b>{n4(w.deviation[cK][pred.item_index])}</b>.
        </Example>
        <Matrix
          caption="Deviasi film per cluster"
          rowHead="Cluster"
          rows={centroidCols.map((k) => <ClusterTag key={k} c={k} />)}
          cols={films}
          cell={(r, c) => (
            <span className="flex flex-col items-end leading-4">
              <span className={w.deviation[r][c] >= 0 ? "text-[#7fd1c7]" : "text-[#f08a8d]"}>{n4(w.deviation[r][c])}</span>
              <span className="text-[11px] text-cream/45">
                {n4(w.dev_sum[r][c], 2)} / ({w.dev_count[r][c]}+{n4(P.shrinkage, 0)})
              </span>
            </span>
          )}
          maxH={false}
        />
      </Step>

      {/* ------------------------------------------------ 8. Prediksi */}
      <Step
        n={8}
        id="langkah-prediksi"
        title="Prediksi rating untuk data uji"
        what="Prediksi ClusterCF = patokan pribadi user ditambah deviasi film itu di cluster-nya, dibatasi ke rentang rating 0,5–5. Sebagai pembanding dipakai dua baseline: menebak rata-rata user saja, dan menebak rata-rata semua rating."
      >
        <Formula>
          {rhat_ui} = min( 5, max( 0,5, {rbar_u} + <S b="dev" sub="cluster(u), i" /> ) )
          <br />
          baseline User Mean: {rhat_ui} = {rbar_u} &nbsp;&nbsp; baseline Global Mean: {rhat_ui} = <S b="r̄" />
        </Formula>
        <Vars
          rows={[
            [rhat_ui, "Rating yang ditebak model", "Dihitung di langkah ini", `User ${uid}, ${predFilm.label}: ${n4(pred.pred_clustercf)}`],
            [rbar_u, "Rata-rata user", "Langkah 1", n4(pred.user_mean)],
            [<S b="dev" sub="cluster(u), i" />, "Deviasi film di cluster user", "Langkah 7 + langkah 6", n4(pred.deviation)],
            [<S b="r̄" />, "Rata-rata semua rating training di sampel", "Matriks R (langkah 0)", n4(w.global_mean)],
            [r_ui, "Rating asli yang disembunyikan", "Data uji (langkah 0)", n4(pred.actual, 1)],
          ]}
        />
        <Example>
          User {uid} ada di cluster {cl(cK)}. Untuk {predFilm.label} ({predFilm.title}): {rhat_ui} = {n4(pred.user_mean)} + {p4(pred.deviation)} ={" "}
          <b>{n4(pred.pred_clustercf)}</b>. Rating aslinya {n4(pred.actual, 1)}, jadi meleset {n4(pred.pred_clustercf - pred.actual)}.
        </Example>
        <Matrix
          caption="Prediksi data uji"
          rowHead="User"
          rows={w.predictions.map((p) => `User ${p.user_id}`)}
          cols={[
            { label: "Film" },
            { label: "Rating asli" },
            { label: "r̄u" },
            { label: "Cluster" },
            { label: "dev" },
            { label: "ClusterCF" },
            { label: "Error" },
            { label: "User Mean" },
            { label: "Global Mean" },
          ]}
          cell={(r, c) => {
            const p = w.predictions[r];
            return [
              <abbr key="f" title={films[p.item_index].title} className="no-underline">{films[p.item_index].label}</abbr>,
              n4(p.actual, 1),
              n4(p.user_mean),
              <ClusterTag key="c" c={p.cluster} />,
              n4(p.deviation),
              <b key="p" className="text-cream">{n4(p.pred_clustercf)}</b>,
              n4(p.pred_clustercf - p.actual),
              n4(p.pred_user_mean),
              n4(p.pred_global),
            ][c];
          }}
        />
      </Step>

      {/* ------------------------------------------------ 9. Evaluasi */}
      <Step
        n={9}
        id="langkah-evaluasi"
        title="Evaluasi: RMSE dan MAE"
        what="Keduanya mengukur rata-rata besar kesalahan tebakan rating, dalam satuan bintang. MAE adalah rata-rata selisih mutlak. RMSE mengkuadratkan selisih dulu, jadi kesalahan besar dihukum lebih berat. Makin kecil makin baik."
      >
        <Formula>
          RMSE = √( (1/<i>n</i>) Σ ( {rhat_ui} − {r_ui} )<sup>2</sup> ) &nbsp;&nbsp;&nbsp; MAE = (1/<i>n</i>) Σ | {rhat_ui} − {r_ui} |
        </Formula>
        <Vars
          rows={[
            [<i>n</i>, "Banyaknya rating data uji", "Langkah 0 (satu per user)", String(nTest)],
            [<>{rhat_ui} − {r_ui}</>, "Error satu tebakan", "Kolom Error di langkah 8", "lihat tabel"],
          ]}
        />
        <Example>
          Untuk ClusterCF: Σ error² = {n4(sse)}, jadi RMSE = √({n4(sse)} / {nTest}) = <b>{n4(w.metrics.ClusterCF.RMSE)}</b>. Σ |error| ={" "}
          {n4(sae)}, jadi MAE = {n4(sae)} / {nTest} = <b>{n4(w.metrics.ClusterCF.MAE)}</b>.
        </Example>
        <div className="overflow-x-auto rounded-[6px] border border-cream/10">
          <table className="w-full min-w-[480px] border-collapse text-[14px] tabular-nums">
            <caption className="sr-only">RMSE dan MAE pada sampel</caption>
            <thead className="bg-ink-2 text-[12px] font-bold uppercase tracking-[1px] text-cream/55">
              <tr>
                <th scope="col" className="px-3 py-2.5 text-left">Metode (sampel)</th>
                <th scope="col" className="px-3 py-2.5 text-right">RMSE</th>
                <th scope="col" className="px-3 py-2.5 text-right">MAE</th>
              </tr>
            </thead>
            <tbody>
              {(["ClusterCF", "User Mean", "Global Mean"] as const).map((m) => (
                <tr key={m} className={`border-t border-cream/10 ${m === "ClusterCF" ? "bg-brand/10" : ""}`}>
                  <th scope="row" className="px-3 py-2.5 text-left font-bold text-cream">{m}</th>
                  <td className="px-3 py-2.5 text-right text-cream/85">{n4(w.metrics[m].RMSE)}</td>
                  <td className="px-3 py-2.5 text-right text-cream/85">{n4(w.metrics[m].MAE)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="max-w-[900px] text-[14px] leading-6 text-cream/60">
          Angka sampel ini hanya ilustrasi rumus ({nTest} rating uji). Angka resmi untuk laporan adalah hasil 5-fold cross validation
          model penuh di bagian "ClusterCF vs baseline" di atas (sumber: <Code>backend/reports/metrics.json</Code>).
        </p>
      </Step>
    </div>
  );
});

function InertiaBars({
  iterations,
  active,
  onPick,
}: {
  iterations: KMeansWalkthrough["iterations"];
  active: number;
  onPick: (i: number) => void;
}) {
  const max = Math.max(...iterations.map((x) => x.inertia));
  return (
    <figure>
      <figcaption className="text-[15px] font-bold text-cream/90">
        Inertia J per iterasi <span className="font-normal text-cream/55">(turun lalu stabil = konvergen; klik untuk melihat iterasinya)</span>
      </figcaption>
      <div className="mt-3 flex h-[150px] items-end gap-3">
        {iterations.map((x, i) => (
          <button
            key={x.iteration}
            type="button"
            onClick={() => onPick(i)}
            aria-label={`Iterasi ${x.iteration}, inertia ${n4(x.inertia)}`}
            className="group flex h-full min-w-11 flex-1 flex-col items-center justify-end gap-1"
          >
            <span className="text-[11px] tabular-nums text-cream/70">{n4(x.inertia, 2)}</span>
            <span
              className={`grow-y w-full max-w-[64px] origin-bottom rounded-t-[3px] transition-colors ${i === active ? "bg-brand" : "bg-cream/30 group-hover:bg-cream/50"}`}
              style={{ height: `${(x.inertia / max) * 80}%` }}
            />
            <span className={`text-[12px] ${i === active ? "font-bold text-cream" : "text-cream/60"}`}>it {x.iteration}</span>
          </button>
        ))}
      </div>
    </figure>
  );
}
