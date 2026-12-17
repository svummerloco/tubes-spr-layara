# Update 17 Des 2026 (3): server, screenshot ulang, dua temuan, micro detail

## Server
- Server lama yang tersembunyi (uvicorn dengan Python sistem di port 8000, vite di 5173) sudah tidak berjalan.
- Backend: tab terminal "backend 8000", `.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000`.
- Frontend: tab terminal "frontend 5173", `npm install` lalu `npm run dev -- --port 5173 --strictPort` (`npm install` diperlukan untuk `@fontsource/poppins`).

## Dua temuan, keduanya beres
- **Riwayat rating user 15 kosong.** Penyebabnya server lama yang masih menjalankan kode lama di Python sistem. Saat itu tabel `ratings` belum ada di Supabase (404 PGRST205). `services/history.py` sekarang memakai CSV lokal kalau Supabase gagal atau membalas daftar kosong. Dicek ulang di server baru: `/api/users/15/recommendations` mengembalikan 10 film riwayat (Se7en, The Usual Suspects, Antonia's Line, …) dari Supabase. Catatan: di beranda baru, baris "Riwayat tontonanmu" hanya muncul setelah user menekan **Tonton** di web, jadi user 15 yang belum menonton apa pun di web memang tidak punya baris itu.
- **"Film #7502".** tmdbId 191903 di `links.csv` salah. Film ini sebenarnya *Band of Brothers* (tt0185906, miniseri 2001). `services/tmdb.py` mencari ulang lewat IMDb id kalau TMDB membalas 404, jadi sekarang billboard menampilkan judul, poster, dan tahun 2001. Di semua halaman tidak ada lagi teks "Film #…".

## Screenshot dan GIF
Semua file di folder ini diambil ulang dari server baru (1440×900 @2x, mobile 390×844, console browser tanpa error):
- `01`–`04`, `08`, `09`, `11`, `12a`–`12c`: landing, User ID, mobile, hover.
- `05` billboard beranda user 15, `06` baris Rekomendasi / Populer / Rating tertinggi, `07` beranda penuh.
- `10-keunggulan.png` menggantikan `10-cara-kerja.png` (section Cara kerja sudah dihapus).
- `07b-riwayat-user15.png` dihapus karena baris riwayat tidak ada sebelum user menekan Tonton. Screenshot dibuat tanpa menekan Tonton atau menulis review, supaya Supabase tidak berubah.
- `animasi-landing.gif` dan `alur-user15.gif` (isi ID 15 → beranda → scroll).
- `13`–`18` dari update (2) masih sesuai dan tidak diubah.

## Daftar micro detail (gabungan semua laporan, sudah dirapikan)
Selesai:
1. Tepi kartu seed/placeholder: garis putus-putus SVG dash 4 / gap 4 cream 30% (`.dash-4`), bukan CSS `dashed`.
2. Hover state (tidak ada di desain, disusun dari token): menu, tombol, poster, Keunggulan, FAQ, footer (`12a`–`12c`).
3. Judul TMDB panjang: kotak headline hero tingginya tetap, dengan 4 tingkat ukuran huruf, jadi isi di bawahnya tidak bergeser.
4. Hero dan billboard melewati film tanpa judul.
5. Poster sekarang bisa diklik (modal detail film), dan judul dipindah ke bawah poster sehingga tidak dobel dengan judul di gambar poster.
6. Target sentuh mobile ≥ 44 px, link skip, dan teks yang menyebut fitur belum ada sudah diganti.

Masih terbuka:
1. Di beranda, saat di-scroll, judul baris di belakang header yang transparan masih tembus samar di dekat logo (`06`).
2. Chip "#1" di hero landing menutupi sudut poster utama di lebar 1440 px.
3. Elemen reveal di ujung kanan baris poster landing baru muncul saat baris itu digeser (disengaja, tapi bisa terasa telat di trackpad).
4. Label Sign in / Sign up di nav masih dari desain, padahal yang ada hanya isian User ID tanpa password.

---

# Update 17 Des 2026 (2): beranda ala Netflix, Tonton, rating & review, Sign in, performa

## Hasil
- **Beranda setelah login** (`#/jelajah`): billboard film paling cocok, lalu baris poster yang bisa digeser: Rekomendasi untukmu, "Karena kamu menonton …", Riwayat tontonanmu, Populer di Layara, Rating tertinggi, dan sampai 6 baris genre sesuai seleramu. Setiap poster bisa diklik untuk membuka detail film dalam modal (`#/jelajah/film/ID`, jadi bisa dibagikan dan tombol Back menutup modal). Screenshot: `14-beranda-user15.png`, `15-beranda-baris.png`, `18-mobile-beranda.png`.
- **Tombol Tonton** (di billboard dan detail film) menandai film sudah ditonton, tanpa memutar video dan tanpa wajib memberi rating. Riwayat tonton ikut dipakai rekomendasi: film yang sudah ditonton tidak direkomendasikan lagi, dan dianggap sinyal suka ringan (rata-rata user + 0,5) saat menyusun skor. Rating dari web menggantikan nilai dari dataset. Screenshot: `16-detail-film.png`.
- **Rating bintang (kelipatan 0,5) dan/atau review teks** (maksimal 2.000 karakter), keduanya opsional dan bisa dihapus. Review user lain tampil di detail film. Screenshot: `17-rating-review.png`.
- **Disimpan di Supabase** lewat backend: tabel `watch_history` dan `reviews` (`supabase/002_watch_history_reviews.sql`, diterapkan lewat Supabase MCP). RLS aktif tanpa policy dan hak `anon`/`authenticated` dicabut, jadi anon key tidak bisa membaca maupun menulis (sudah dicek: `has_table_privilege('anon', …)` = false). Kalau Supabase gagal, data tetap tersimpan di `backend/data/activity/activity.json` dan otomatis dikirim ulang begitu Supabase bisa dihubungi. Web memberi tahu kalau data sedang tersimpan lokal.
- **Poster asli di halaman Sign in** (`13-sign-in-poster.png`). Penyebab kotak kosong: request showcase gagal saat backend masih start dan tidak pernah diulang, ditambah poster dari cache browser yang selesai dimuat sebelum `onLoad` terpasang sehingga tetap transparan. Sekarang request diulang otomatis, dan gambar yang sudah selesai dimuat langsung ditampilkan.
- **Tidak ada info "cara kerja" model** di halaman mana pun. Field `cluster` juga dihapus dari respons API.

## Performa: sebelum dan sesudah
Build produksi lama (commit a47543f) dan baru diukur bergantian di backend yang sama. Headless Chrome, CPU diperlambat 4×.

**Scroll seluruh landing page** (1440×900, median 3 run, 2 putaran):

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Waktu recalc style selama scroll | 3,8 s | 2,5 s (−34%) |
| Waktu layout | 1,2–1,4 s | 1,16 s |
| Frame p95 | 22 ms | 19 ms |
| Siap dipakai (load) | 4,4–4,8 s | 4,0 s |

**Halaman setelah login** (dulu halaman hasil, sekarang beranda dengan 200+ poster): siap 11,2 s → 6,8 s, recalc style 4,0 s → 0,9 s, frame jank (>50 ms) 11 → 4, long task 205 → 115 ms.

**Lighthouse 12.8 landing page** (median 3 run bergantian):

| Ukuran | Mobile sebelum | Mobile sesudah | Desktop sebelum | Desktop sesudah |
|---|---|---|---|---|
| First Contentful Paint | 2,44 s | 1,57 s (−36%) | 0,74 s | 0,40 s (−46%) |
| Largest Contentful Paint | 3,53 s | 2,18 s (−38%) | 1,04 s | 0,52 s (−50%) |
| Kerja main thread | 4,9 s | 4,9 s | 1,46 s | 1,08 s (−26%) |
| Total Blocking Time | 1.439 ms | 2.220 ms* | 410 ms | 291 ms |
| Skor | 66 | 69 | 80 | 84 |
| Total unduhan | 605 kB | 607 kB | 637 kB | 638 kB |

*TBT mobile sangat naik-turun di PC ini (sebelum: 789–1.791 ms, sesudah: 636–2.564 ms), jadi tidak bisa disimpulkan naik atau turun.

**Backend:** `/api/users/15/browse` 6,8 s → 0,24 s pada request pertama, dan respons JSON dikompres gzip (46,6 kB → 9,4 kB).

## Penyebab lag yang ditemukan lewat profiling, dan perbaikannya
1. **Puluhan animasi kilau tak berujung.** Setiap poster lazy yang belum dimuat (termasuk yang jauh di luar layar) menjalankan animasi skeleton sendiri. Trace scroll mencatat 5.401 recalc style dari `::after` dalam 150 frame. Sekarang placeholder poster statis, dan kilau hanya dipakai untuk skeleton halaman.
2. **`html:has(.movie-dialog[open])`.** Selector `:has()` di `<html>` membuat browser mengecek ulang dokumen setiap ada node berubah (231× dalam trace scroll). Diganti class `modal-open` yang diset modal.
3. **Google Fonts render-blocking.** CSS font dari fonts.googleapis.com menahan paint pertama. Poppins sekarang di-host sendiri (`@fontsource/poppins`, hanya subset latin 400/400 italic/700). Ini sumber utama FCP/LCP yang lebih cepat.
4. **Judul/poster TMDB diambil saat request.** Sekarang cache disk (`backend/data/cache/tmdb.json`, 9.053 film, isi sekali dengan `python -m app.services.tmdb_prefetch`).
5. **Kerja di luar layar.** Baris poster dan section landing di bawah layar memakai `content-visibility: auto`. Parallax berhenti menulis style setelah melewati hero, dan listener scroll section poster hanya aktif selama section terlihat.
6. **Ukuran poster.** Dinding poster sempat diganti ke w185/w154, tapi poster yang sama dipakai di w342 di section lain sehingga cache tidak terbagi dan unduhan naik 110 kB. Landing dikembalikan ke w342. w154 hanya dipakai di halaman Sign in.
7. **Halaman dipecah.** Sign in dan beranda dimuat terpisah (`React.lazy`): BrowsePage 7,1 kB gzip, SignInPage 2,4 kB.

## Library baru
- `@fontsource/poppins` (frontend): font self-hosted, pengganti Google Fonts.
- Lighthouse 12.8 dan puppeteer-core hanya dipakai sebagai alat ukur di folder sementara, tidak masuk proyek.

## Catatan
- Login hanya dengan User ID dataset tanpa password (sesuai desain tugas). Artinya siapa pun yang bisa mengakses backend bisa menulis tontonan atau review atas nama user mana pun. Supabase sendiri tetap tertutup dari akses publik.
- Data uji (user 15) sudah dihapus dari Supabase. Tabel `watch_history` dan `reviews` kosong.
- Screenshot `05`–`07` sudah diambil ulang di update (3).

---

# Update 17 Des 2026: Supabase, tanpa "cara kerja", performa

## Hasil
- **Supabase aktif.** Tabel `movies` (9.066 baris) dan `ratings` (100.004 baris), jumlah barisnya sama dengan CSV. Riwayat rating di web dibaca dari Supabase (`history_source: "supabase"`). Kalau Supabase gagal, kosong, atau belum diisi, web otomatis memakai CSV lokal (ada 4 tes untuk ini).
- **Tidak ada lagi penjelasan cara kerja model.** Dihapus: section Cara kerja, menu nav, link footer, tombol "Cara kerjanya" di CTA, FAQ "Bagaimana Layara tahu…", teks ClusterCF/KMeans/cluster di hero, nav, subjudul baris, angka "kelompok selera", kalimat "penonton yang seleranya mirip", dan komponen Hasil pengujian yang tersembunyi.
- **Penggantinya: section "Film dengan rating tertinggi"** (`#rating-tertinggi`, juga di nav dan footer). Berisi 12 film dengan rata-rata rating tertinggi dari data ratings (film yang penilainya sedikit ditimbang turun), poster TMDB, peringkat, ★ rata-rata, dan jumlah penilai. Baris "Paling disukai" yang dulu ada di section Film dipindah ke sini supaya tidak dobel. Poster belum bisa diklik karena halaman detail film belum ada.
- **Lebih ringan.** Lighthouse 12.8 (headless Chrome, build produksi), build lama dan baru diukur bergantian, median 5× mobile dan 3× desktop:

| Ukuran | Mobile sebelum | Mobile sesudah | Desktop sebelum | Desktop sesudah |
|---|---|---|---|---|
| Total Blocking Time | 2.453 ms | 1.584 ms (−35%) | 585 ms | 403 ms (−31%) |
| Kerja main thread | 6,4 s | 4,9 s (−23%) | 1,9 s | 1,4 s (−23%) |
| Paint/render | 446 ms | 166 ms (−63%) | 103 ms | 38 ms (−63%) |
| Animasi non-composited | 52 | 0 | 63 | 1 |
| Elemen DOM | 813 | 688 | 798 | 674 |
| Skor performa | 62 | 62 | 74 | 80 |
| JS awal (gzip) | 84,8 kB | 82,7 kB + 2,3 kB halaman Sign in terpisah | | |
| `/api/movies/showcase` pertama setelah server start | 2,36 s | 0,005 s | | |

Catatan pengukuran: PC ini sering tersendat. Ada satu run dengan task "unattributable" 7 detik, jadi skor per run bisa naik-turun 20–30 poin. Yang konsisten di semua putaran: TBT, paint, animasi non-composited, dan DOM. Skor desktop pada putaran kedua justru terbalik (85 → 75), jadi skor tidak dipakai sebagai patokan. FCP/LCP tidak berubah berarti (sekitar 2,4–2,9 s mobile, sekitar 0,75 s desktop) karena dibatasi jaringan dan font.

## Penyebab lag dan perbaikannya
1. **Kilau skeleton.** Animasi `background-position` berjalan terus di tiap poster yang belum dimuat (58 sekaligus), termasuk poster lazy di luar layar yang tidak pernah dimuat. Akibatnya repaint tiap frame. Sekarang pakai `transform` di `::after` (dikerjakan compositor).
2. **Reveal dan count-up.** `useReveal` menjalankan `querySelectorAll` di setiap mutasi DOM. Count-up angka memanggil `setState` 60× per detik, jadi pemindaian itu ikut jalan tiap frame. Sekarang count-up menulis teks langsung ke elemen (tanpa render React), dan pemindaian hanya jalan kalau ada elemen baru, paling banyak sekali per frame.
3. **Parallax kursor di hero.** Lapisan yang digeser tidak punya layer sendiri, jadi setiap gerakan mouse me-repaint dinding poster yang di-blur. Sekarang diberi `will-change: transform`.
4. **Hover poster.** Sebelumnya menganimasikan `box-shadow` (paint) dan `grid-template-rows` (layout). Sekarang hanya `translate` dan `opacity`.
5. **Render ulang React.** Semua section dibungkus `memo`, dan request `/api/metrics` dihapus (dulu hanya dipakai untuk teks cluster).
6. **Request berulang.** Respons API di-cache per URL di frontend, ditambah `Cache-Control: max-age=600` untuk showcase dan meta. Cache poster TMDB untuk landing page diisi di latar saat backend start.
7. **Code splitting.** Halaman Sign in dimuat dengan `React.lazy`.

Yang dicoba lalu dibatalkan:
- **`srcset` TMDB (w154/w185/w500).** Jumlah gambar jadi 42, bukan 19, karena poster yang sama tampil di beberapa tempat dengan URL berbeda dan tidak lagi berbagi cache. w342 tetap dipakai: pas untuk poster 168 px di layar 2×.
- **`fetchpriority="high"` untuk poster hero.** LCP mobile malah memburuk karena poster itu tersembunyi di mobile tapi tetap diunduh.

Bagian laporan lama di bawah menggambarkan versi sebelumnya.

---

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
| 06-hasil-user15-film.png, 07-hasil-user15-full.png | Beranda user 15 |
| 08-mobile-landing.png | Landing 390×844 |
| 09-landing-film-terpopuler.png | Baris "Paling banyak ditonton" |
| 10-keunggulan.png | Section Keunggulan |
| 11-parallax-poster.png | Dinding poster parallax |
| 12a-hover-menu.png, 12b-hover-sign-in.png, 12c-hover-poster.png | State hover |
| animasi-landing.gif | Hero masuk → parallax kursor → hover menu → scroll (reveal, garis Cara kerja, dinding parallax) |
| alur-user15.gif | Isi ID 15 → loading → hasil → scroll |

## Micro-detail yang masih terbuka
1. Poster belum bisa diklik (belum ada halaman detail film), jadi hover hanya umpan balik visual tanpa kursor tangan.
2. Elemen reveal di ujung kanan baris poster baru muncul saat baris itu digeser. Ini disengaja, tapi bisa terasa telat di trackpad.
3. Label Sign in / Sign up di nav masih dari desain, padahal yang ada hanya isian User ID.
