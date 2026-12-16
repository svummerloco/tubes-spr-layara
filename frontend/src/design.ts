/**
 * Isi statis dan palet poster yang disalin apa adanya dari Design ui.figcraft.
 * Poster di desain tidak punya gambar: tiap poster adalah gradien linear dua warna
 * (arah 20%,0 -> 80%,100%) dengan judul + meta di bawah. Palet di bawah dipakai sebagai
 * latar poster dekoratif dan sebagai fallback kalau TMDB tidak mengembalikan poster.
 */

export type Palette = readonly [string, string];

/** Urutan warna dinding poster hero (L1), berulang tiap 6 kolom. */
export const WALL_PALETTES: readonly Palette[] = [
  ["#6B2420", "#140D0C"],
  ["#203247", "#0D0F14"],
  ["#5A4426", "#120E0A"],
  ["#2D3B2B", "#0C100C"],
  ["#3A2440", "#100C12"],
  ["#7A5A3A", "#1A120C"],
];

/** Palet poster di baris-baris section Film (dipakai bergiliran untuk poster tanpa gambar). */
export const ROW_PALETTES: readonly Palette[] = [
  ["#1E3A4C", "#0A0F13"],
  ["#6B5A3A", "#120F0A"],
  ["#4A5A5E", "#0E1112"],
  ["#7A3A2A", "#150C09"],
  ["#7C2A22", "#150B0A"],
  ["#5E5E5A", "#111110"],
  ["#3A3A3A", "#0B0B0B"],
  ["#8A6A3C", "#18110A"],
];

/** Palet 5 poster "Paling banyak ditonton" (Rank 1–5). */
export const RANK_PALETTES: readonly Palette[] = [
  ["#4F6B3A", "#11140C"],
  ["#6A5A44", "#14110C"],
  ["#C9A227", "#1C1406"],
  ["#5B4A5E", "#120E12"],
  ["#1F5C3A", "#06110B"],
];

export interface DecoPoster {
  title: string;
  meta: string;
  palette: Palette;
}

/** Dinding poster hero (L1, 6×3) — judul dan meta dari desain. */
export const HERO_WALL: readonly DecoPoster[] = [
  ["Toy Story", "1995 · Animasi"],
  ["Heat", "1995 · Kriminal"],
  ["Casablanca", "1942 · Romansa"],
  ["Fargo", "1996 · Kriminal"],
  ["Alien", "1979 · Sci-fi"],
  ["Amélie", "2001 · Komedi"],
  ["Se7en", "1995 · Thriller"],
  ["Up", "2009 · Animasi"],
  ["Memento", "2000 · Misteri"],
  ["Oldboy", "2003 · Thriller"],
  ["Vertigo", "1958 · Misteri"],
  ["Big Fish", "2003 · Fantasi"],
  ["Rocky", "1976 · Drama"],
  ["Her", "2013 · Romansa"],
  ["Jaws", "1975 · Thriller"],
  ["Ran", "1985 · Perang"],
  ["Psycho", "1960 · Horor"],
  ["Coco", "2017 · Animasi"],
].map(([title, meta], i) => ({ title, meta, palette: WALL_PALETTES[i % 6] }));

/** Poster utama hero (L2) — tampil sebelum user memasukkan ID. Urutan = urutan tumpukan di desain. */
export const HERO_FEATURED: readonly DecoPoster[] = [
  { title: "Inception", meta: "2010 · Sci-fi · ★ 4,1", palette: ["#1E3A4C", "#0A0F13"] },
  { title: "The Godfather", meta: "1972 · Kriminal · ★ 4,3", palette: ["#7C2A22", "#150B0A"] },
  { title: "Spirited Away", meta: "2001 · Animasi · ★ 4,2", palette: ["#8A6A3C", "#18110A"] },
];

/** Dinding poster panel kiri halaman Sign in (16 poster tanpa teks). */
export const SIGNIN_WALL: readonly Palette[] = [
  ["#6B2420", "#140D0C"], ["#203247", "#0D0F14"], ["#3B2A22", "#120E0C"], ["#6B2420", "#140D0C"],
  ["#7A5A3A", "#1A120C"], ["#3B2A22", "#120E0C"], ["#6B2420", "#140D0C"], ["#203247", "#0D0F14"],
  ["#3B2A22", "#120E0C"], ["#6B2420", "#140D0C"], ["#7A5A3A", "#1A120C"], ["#3B2A22", "#120E0C"],
  ["#6B2420", "#140D0C"], ["#203247", "#0D0F14"], ["#7A5A3A", "#1A120C"], ["#6B2420", "#140D0C"],
];

export const SIGNIN_FEATURED: readonly DecoPoster[] = [
  { title: "Blade Runner", meta: "lanjutkan dari 1:12:40", palette: ["#1E3A4C", "#0A0F13"] },
  { title: "The Godfather", meta: "di daftar tontonanmu", palette: ["#7C2A22", "#150B0A"] },
];

/**
 * Teks Keunggulan dan FAQ di desain menyebut fitur yang belum ada (daftar akun, pilih genre, ubah/hapus
 * rating). Ditulis ulang agar sesuai aplikasi: masuk dengan User ID dataset, rekomendasi ClusterCF.
 */
export const BENEFITS = [
  {
    title: "Dari penonton yang seleranya mirip",
    body: "Penonton dikelompokkan berdasarkan pola rating. Prediksimu dihitung dari kelompok yang paling mirip denganmu.",
  },
  {
    title: "Hanya film yang belum kamu tonton",
    body: "Film yang sudah kamu beri rating tidak muncul lagi. Setiap rekomendasi adalah film baru untukmu.",
  },
  {
    title: "Langsung terisi, tanpa daftar",
    body: "Cukup masukkan User ID dari dataset. Tidak perlu email, kata sandi, atau kartu kredit.",
  },
  {
    title: "Data terbuka, poster asli",
    body: "Rating dari dataset publik MovieLens. Judul, poster, dan sinopsis diambil dari TMDB.",
  },
] as const;

export const FAQ = [
  {
    q: "Apa itu Layara?",
    a: "Layara adalah aplikasi untuk menemukan film yang cocok denganmu. Dari rating yang sudah kamu berikan, Layara menyusun daftar film yang kemungkinan besar kamu sukai.",
  },
  {
    q: "Apakah Layara gratis?",
    a: "Ya. Semua fiturnya bisa dipakai tanpa biaya, dan tidak ada akun berbayar.",
  },
  {
    q: "Bagaimana Layara tahu film yang aku suka?",
    a: "Dari rating yang kamu berikan. Kami mencari penonton lain dengan selera serupa, lalu menampilkan film yang mereka sukai dan belum kamu tonton.",
  },
  {
    q: "Kenapa masuknya pakai User ID, bukan akun?",
    a: "Saat ini Layara memakai data rating dari dataset MovieLens. Masukkan salah satu User ID di dataset untuk melihat rekomendasi penonton tersebut. Pendaftaran akun dan pilihan genre belum tersedia.",
  },
  {
    q: "Bisakah aku menonton filmnya langsung di sini?",
    a: "Belum. Layara fokus membantu kamu memilih. Tiap film menampilkan poster, tahun rilis, sinopsis, dan prediksi rating untukmu.",
  },
  {
    q: "Dari mana data film dan posternya?",
    a: "Rating berasal dari The Movies Dataset (MovieLens) di Kaggle. Judul, poster, tahun, dan sinopsis diambil dari TMDB.",
  },
] as const;

export const NAV_LINKS = [
  { label: "Beranda", href: "#beranda" },
  { label: "Film", href: "#film" },
  { label: "Cara kerja", href: "#cara-kerja" },
  { label: "Keunggulan", href: "#keunggulan" },
  { label: "FAQ", href: "#faq" },
] as const;

export function gradient([from, to]: Palette, wide = false): string {
  // Desain: from (0.2, 0) -> to (0.8, 1) untuk poster kecil, (0.1, 0) -> (0.9, 1) untuk poster utama.
  return `linear-gradient(${wide ? 165 : 158}deg, ${from} 0%, ${to} 100%)`;
}
