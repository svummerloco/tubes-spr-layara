# Laporan Layara: landing page diperluas, poster asli, animasi

## Hasil
- **Poster kosong beres.** Penyebab: sebelum User ID dimasukkan, landing hanya punya poster dekoratif dari desain (gradien tanpa gambar). Gambar TMDB baru muncul setelah login. Backend sekarang punya `GET /api/movies/showcase`: 12 film paling banyak dirating + 12 film paling disukai (rata-rata Bayesian) dengan poster TMDB, plus angka dataset. Landing memakainya di hero, dinding poster, baris film, dan section parallax. 24/24 film punya poster.
- **"Hasil pengujian" dilepas dari landing.** Komponennya (`Evaluation`) masih disimpan di `Sections.tsx` untuk dipasang lagi nanti.
- **Landing lebih panjang:** 6.685 px (8 section) di desktop, 9.313 px di mobile. Urutan: Hero → Angka dataset → Film → Cara kerja → Dinding poster parallax → Keunggulan → FAQ → CTA.
- **Parallax & animasi:** lihat `animasi-landing.gif`.
- **Micro-interaction:** hover menu, tombol, poster, langkah Cara kerja, Keunggulan, FAQ, footer (lihat `12a`–`12c`).
- **Perbaikan dari daftar sebelumnya:** semua target sentuh mobile ≥ 44 px, hover kartu film, link skip, teks yang menyebut fitur belum ada.
- **Verifikasi:** typecheck dan `npm run build` lolos, 8 test backend lolos (3 baru untuk showcase), console browser tanpa error, tidak ada scroll horizontal di 390 px, mode reduced-motion menampilkan semua konten tanpa gerak. User 15 tetap: hero Band of Brothers, riwayat dari CSV lokal.

## Section baru
| Section | Isi |
|---|---|
| Angka dataset | 100.004 rating · 671 penonton · 9.066 film · 5 cluster, angka naik dari 0 saat terlihat |
| Film (sebelum login) | "Paling banyak ditonton" (peringkat 1–5 seperti desain asli), "Paling disukai sepanjang masa", baris "Rekomendasi untukmu" dengan poster asli yang diburamkan |
| Film (sesudah login) | Tambahan baris "Paling disukai penonton lain" |
| Cara kerja | 3 langkah ClusterCF (baca rating → cari kelompok selera → prediksi & urutkan), garis merah terisi mengikuti scroll, ilustrasi kecil beranimasi |
| Dinding poster parallax | 6 kolom poster bergerak berlawanan arah dengan kecepatan berbeda saat di-scroll, judul "9.066 film. Satu yang pas untuk malam ini." |

## Animasi
- **Hero:** isi muncul bertahap (eyebrow → judul → meta → sinopsis → tombol), 3 poster utama melayang masuk dengan rotasi, poster mengikuti kursor (2 lapis, arah berlawanan), parallax scroll 4 lapis tetap ada.
- **Reveal saat scroll:** heading, poster, kartu, FAQ muncul naik + memudar bertahap; poster dalam satu baris berjeda 70 ms.
- **Nav:** garis merah tumbuh dari kiri saat hover; section yang sedang dilihat ditandai (scrollspy).
- **Tombol:** primary naik 1 px + glow merah, secondary garis menyala, semua mengecil 2 % saat ditekan.
- **Poster:** terangkat 6 px, bayangan lebih dalam, gambar zoom 6 %, tepi cream menyala, jumlah rating muncul (aktif hanya di perangkat yang punya hover).
- **FAQ:** ikon + berputar jadi ×.
- Semua animasi memakai transform/opacity. `prefers-reduced-motion` menampilkan keadaan akhir tanpa gerak. Tidak ada animasi dekoratif yang berjalan terus.

## Teks yang diganti (fitur yang belum ada)
Keunggulan, FAQ, hero, CTA, dan footer tidak lagi menyebut daftar akun, pilih 3 genre, ubah/hapus rating, kartu kredit, atau daftar tontonan. FAQ baru: "Kenapa masuknya pakai User ID, bukan akun?" dan "Dari mana data film dan posternya?". Label Sign in / Sign up di nav tetap seperti desain.

## Server
- Backend: tab terminal "backend 8000" (`.venv`, `--reload`, endpoint baru langsung aktif).
- Frontend: tab terminal "frontend 5173".

## Isi folder ini
| File | Isi |
|---|---|
| 01-landing-hero.png | Hero sebelum login, poster asli (1440×900 @2x) |
| 02-landing-full.png | Landing penuh (@1x) |
| 03-user-id.png, 04-user-id-error.png | Halaman User ID, error untuk ID 999999 |
| 05-hasil-user15-hero.png | Hero user 15 (Band of Brothers #1) |
| 06-hasil-user15-film.png, 07-hasil-user15-full.png, 07b-riwayat-user15.png | Hasil user 15 |
| 08-mobile-landing.png | Landing 390×844 |
| 09-landing-film-terpopuler.png | Baris "Paling banyak ditonton" |
| 10-cara-kerja.png | Section Cara kerja |
| 11-parallax-poster.png | Dinding poster parallax |
| 12a-hover-menu.png, 12b-hover-sign-in.png, 12c-hover-poster.png | State hover |
| animasi-landing.gif | Hero masuk → parallax kursor → hover menu → scroll (reveal, garis Cara kerja, dinding parallax) |
| alur-user15.gif | Isi ID 15 → loading → hasil → scroll |

## Micro-detail yang masih terbuka
1. Poster belum bisa diklik (belum ada halaman detail film), jadi hover hanya umpan balik visual tanpa kursor tangan.
2. Elemen reveal di ujung kanan baris poster baru muncul saat baris itu digeser. Ini disengaja, tapi bisa terasa telat di trackpad.
3. Label Sign in / Sign up di nav masih dari desain, padahal yang ada hanya isian User ID.
