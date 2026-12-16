# Laporan Layara: UI baru, cleaning, status

## Hasil
- **UI dibangun ulang dari "Design ui.figcraft"**: hero parallax 4 lapis (0,2× / 0,45× / 0,75× / 1,25×), sticky nav, logo SVG dari vektor asli, Poppins, palet warna desain, Film rows, Keunggulan, FAQ accordion, CTA, Footer, halaman Sign in. Typecheck lolos, console browser tanpa error. Alur diuji: ID salah → error merah, ID 15 → loading → hasil dengan poster TMDB.
- **Cleaning selesai**: ratings 100.004→100.004, links 9.125→9.066, movies_metadata 45.466→45.430, credits 45.476→45.429, keywords 46.419→45.429. Script baru `app/recommender/clean_metadata.py`, laporan `backend/reports/cleaning_metadata_*`.
- **CSV Supabase**: `backend/data/processed/movies.csv` (9.066 baris) dan `ratings.csv` (100.004 baris). Tidak ada yang ditulis ke Supabase.

## Penyesuaian (desain tidak punya bagian ini / backend tidak mendukung)
- Backend tidak punya akun: halaman Sign in diubah jadi isian **User ID** + chip Top-5/10/20. Halaman **Sign up tidak dibuat** (butuh nama/email/genre yang tidak ada di API). Semua tombol Sign up/Daftar mengarah ke halaman User ID.
- Baris "Paling banyak ditonton", "Paling disukai", "Film mirip", "Mulai dari genre" butuh endpoint yang tidak ada. Diganti: "Prediksi tertinggi untukmu" (gaya ranking 1–5), "Rekomendasi untukmu" (sisa top-K), "Film yang paling kamu sukai" (riwayat, kartu seed putus-putus).
- Section "Hasil pengujian" (tabel metrics.json), state loading, state error, dan tata letak mobile tidak ada di desain; disusun dari token desain.
- Sebelum ID dimasukkan, hero tetap memakai konten contoh desain (Spirited Away, ★ 4,2). Teks FAQ/Keunggulan disalin dari desain walau menyebut fitur yang belum ada (genre, hapus rating). Jawaban FAQ di desain masih bertuliskan "CineCluster", diganti "Layara".
- Panel "Art (parallax)" di Sign in: desain tidak menyebut pemicunya, jadi dibuat statis.

## Status bug (diverifikasi 17 Des 2026, server baru dari .venv)
- **Riwayat user 15**: beres. API mengembalikan 10 film dengan `history_source: "csv"` (fallback CSV saat Supabase kosong). Di UI tampil "Film yang paling kamu sukai": Se7en sebagai kartu seed, lalu 9 film lain. Lihat `07b-riwayat-user15.png`.
- **"Film #7502"**: beres. movieId 7502 (tmdbId 191903) tampil sebagai **Band of Brothers** dengan poster, lewat fallback IMDb. Judul hero = "Band of Brothers", teks "Film #…" tidak ditemukan di halaman. Lihat `05-hasil-user15-hero.png`.
- Console browser tanpa error di semua alur.

## Server
- Backend: tab terminal "backend 8000", `backend/.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000`.
- Frontend: tab terminal "frontend 5173", `npm run dev -- --port 5173 --strictPort`.
- Server tersembunyi lama (uvicorn Python sistem + vite) sudah dihentikan atas izin.

## Isi folder ini
| File | Isi |
|---|---|
| 01-landing-hero.png, 02-landing-full.png | Landing sebelum user ID dimasukkan (1440×900 @2x) |
| 03-user-id.png, 04-user-id-error.png | Halaman User ID, lalu error untuk ID 999999 |
| 05-hasil-user15-hero.png | Hero hasil user 15 (Band of Brothers #1) |
| 06-hasil-user15-film.png, 07-hasil-user15-full.png | Baris film dan halaman penuh |
| 07b-riwayat-user15.png | Baris rekomendasi + riwayat user 15 |
| 08-mobile-landing.png | Landing di 390×844 |
| alur-user15.gif | Landing → parallax → isi ID 15 → loading → hasil → scroll |

## Micro-detail
Diaudit dengan prioritas UI UX Pro Max (aksesibilitas → interaksi sentuh → layout).

Sudah beres:
- Tepi putus-putus kartu seed kini SVG `stroke-dasharray 4 4` (kelas `.dash-4`), sesuai desain.
- Judul TMDB panjang tidak lagi menggeser layout hero: ukuran headline bertingkat menurut panjang judul, `line-clamp-3`, tinggi minimum tetap.
- Hero melewati film tanpa judul (memilih item pertama yang punya judul).
- Ring fokus keyboard global (`:focus-visible`, garis 2px cream) dan `prefers-reduced-motion` untuk parallax sudah ada.
- Tidak ada scroll horizontal di 390px.

Masih terbuka:
1. **Target sentuh < 44px di mobile**: link footer (tinggi 23px), "← Beranda" (21px), tombol contoh ID cepat 1/84/167/… (sekitar 20×20px), "Coba user 1" (21px), chip Top-5/10/20 (41px). Saran: padding vertikal agar tinggi minimal 44px.
2. **Hover state kartu film**: kartu di Hero dan baris Film belum punya hover (desain tidak mendefinisikannya). Saran: angkat ringan 2–4px + bayangan, 150–200ms, dimatikan saat reduced-motion.
3. Link skip "Lewati ke daftar film" 32×16px saat difokus; perbesar area kliknya.
4. Teks FAQ/Keunggulan masih menyebut fitur yang belum ada (genre, hapus rating), disalin dari desain.
