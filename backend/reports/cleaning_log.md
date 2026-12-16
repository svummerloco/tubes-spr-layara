# Log Cleaning Dataset Layara

Dijalankan: 2026-12-17 01:22:46

## Langkah 1: Memuat data mentah

_t = 0.8 detik_

Membaca `ratings_small.csv` dan `links_small.csv` sebagai teks (agar nilai rusak terdeteksi). File asli tidak diubah.


| Item | Nilai |
|---|---|
| baris ratings | 100004 |
| baris links | 9125 |
| duplikat persis ratings | 0 |
| duplikat persis links | 0 |

**Jumlah nilai kosong per kolom (data mentah)**

| file | kolom | kosong |
|---|---|---|
| ratings | userId | 0 |
| ratings | movieId | 0 |
| ratings | rating | 0 |
| ratings | timestamp | 0 |
| links | movieId | 0 |
| links | imdbId | 0 |
| links | tmdbId | 13 |

## Langkah 2: [ratings] Buang baris dengan nilai kosong

_t = 1.1 detik_

Baris yang salah satu kolom `userId`, `movieId`, `rating`, atau `timestamp`-nya kosong dibuang.


| Item | Nilai |
|---|---|
| baris sebelum | 100004 |
| dibuang | 0 |
| baris sesudah | 100004 |

## Langkah 3: [ratings] Buang baris dengan nilai bukan angka

_t = 1.6 detik_

Semua kolom harus berupa angka. Nilai yang gagal dikonversi dianggap baris rusak.


| Item | Nilai |
|---|---|
| baris sebelum | 100004 |
| dibuang | 0 |
| baris sesudah | 100004 |

## Langkah 4: [ratings] Validasi userId dan movieId

_t = 1.9 detik_

`userId` dan `movieId` harus bilangan bulat positif.


| Item | Nilai |
|---|---|
| baris sebelum | 100004 |
| dibuang | 0 |
| baris sesudah | 100004 |

## Langkah 5: [ratings] Validasi rentang rating

_t = 1.9 detik_

Rating harus di antara 0.5 dan 5.0 dengan kelipatan 0.5 (skala dataset).


| Item | Nilai |
|---|---|
| baris sebelum | 100004 |
| dibuang | 0 |
| baris sesudah | 100004 |

## Langkah 6: [ratings] Validasi timestamp

_t = 1.9 detik_

`timestamp` harus bilangan bulat Unix yang tidak negatif.


| Item | Nilai |
|---|---|
| baris sebelum | 100004 |
| dibuang | 0 |
| baris sesudah | 100004 |

## Langkah 7: [ratings] Buang duplikat persis

_t = 1.9 detik_

Baris yang isinya identik di semua kolom hanya disimpan satu.


| Item | Nilai |
|---|---|
| baris sebelum | 100004 |
| dibuang | 0 |
| baris sesudah | 100004 |

## Langkah 8: [ratings] Satu rating per pasangan user–film

_t = 2.0 detik_

Jika satu user merating film yang sama lebih dari sekali, yang dipakai rating dengan timestamp terbaru.


| Item | Nilai |
|---|---|
| baris sebelum | 100004 |
| dibuang | 0 |
| baris sesudah | 100004 |

## Langkah 9: [links] Validasi movieId

_t = 2.0 detik_

Baris dengan `movieId` kosong, bukan angka, atau bukan bilangan bulat positif dibuang.


| Item | Nilai |
|---|---|
| baris sebelum | 9125 |
| dibuang | 0 |
| baris sesudah | 9125 |

## Langkah 10: [links] Buang movieId duplikat

_t = 2.0 detik_

Setiap `movieId` hanya boleh punya satu baris pemetaan; yang pertama disimpan.


| Item | Nilai |
|---|---|
| baris sebelum | 9125 |
| dibuang | 0 |
| baris sesudah | 9125 |

## Langkah 11: [links] Periksa tmdbId

_t = 2.0 detik_

`tmdbId` kosong/tidak valid dikosongkan (film tetap dipakai untuk training, hanya tanpa poster). tmdbId yang dipakai lebih dari satu movieId dicatat, tidak dibuang.


| Item | Nilai |
|---|---|
| baris | 9125 |
| tmdbId kosong/tidak valid | 13 |
| baris dengan tmdbId ganda | 0 |

## Langkah 12: [ratings] Cocokkan movieId ratings dengan links

_t = 2.0 detik_

Rating untuk film yang tidak ada di `links` dibuang, karena film itu tidak bisa dipetakan ke TMDB maupun divalidasi.


| Item | Nilai |
|---|---|
| baris sebelum | 100004 |
| dibuang | 0 |
| baris sesudah | 100004 |

## Langkah 13: [links] Simpan hanya film yang punya rating

_t = 2.0 detik_

Film di `links` yang tidak pernah dirating tidak berguna untuk collaborative filtering.


| Item | Nilai |
|---|---|
| baris sebelum | 9125 |
| dibuang | 59 |
| baris sesudah | 9066 |

## Langkah 14: Menyimpan data bersih

_t = 2.3 detik_

Data bersih disimpan terpisah di `backend/data/processed/` (`ratings_clean.csv`, `links_clean.csv`). Baris yang dibuang beserta alasannya ada di `reports/cleaning_dropped_rows.csv`.


| Item | Nilai |
|---|---|
| ratings mentah → bersih | 100004 → 100004 |
| links mentah → bersih | 9125 → 9066 |
| user | 671 |
| film | 9066 |

**Ringkasan langkah cleaning**

| no | file | langkah | baris_sebelum | dibuang | baris_sesudah |
|---|---|---|---|---|---|
| 1 | ratings | Buang baris dengan nilai kosong | 100004 | 0 | 100004 |
| 2 | ratings | Buang baris dengan nilai bukan angka | 100004 | 0 | 100004 |
| 3 | ratings | Validasi userId dan movieId | 100004 | 0 | 100004 |
| 4 | ratings | Validasi rentang rating | 100004 | 0 | 100004 |
| 5 | ratings | Validasi timestamp | 100004 | 0 | 100004 |
| 6 | ratings | Buang duplikat persis | 100004 | 0 | 100004 |
| 7 | ratings | Satu rating per pasangan user–film | 100004 | 0 | 100004 |
| 8 | links | Validasi movieId | 9125 | 0 | 9125 |
| 9 | links | Buang movieId duplikat | 9125 | 0 | 9125 |
| 10 | links | Periksa tmdbId | 9125 | 0 | 9125 |
| 11 | ratings | Cocokkan movieId ratings dengan links | 100004 | 0 | 100004 |
| 12 | links | Simpan hanya film yang punya rating | 9125 | 59 | 9066 |
