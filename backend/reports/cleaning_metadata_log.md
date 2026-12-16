# Log Cleaning Dataset Pelengkap (metadata, credits, keywords)

Dijalankan: 2026-12-17 01:22:50

## Langkah 1: Memuat data mentah

_t = 2.7 detik_

Membaca tiga file sebagai teks agar nilai rusak terdeteksi. File asli tidak diubah.


| Item | Nilai |
|---|---|
| baris movies_metadata | 45466 |
| baris credits | 45476 |
| baris keywords | 46419 |

**Jumlah nilai kosong per kolom (data mentah)**

| file | kolom | kosong |
|---|---|---|
| movies_metadata | adult | 0 |
| movies_metadata | belongs_to_collection | 40972 |
| movies_metadata | budget | 0 |
| movies_metadata | genres | 0 |
| movies_metadata | homepage | 37684 |
| movies_metadata | id | 0 |
| movies_metadata | imdb_id | 17 |
| movies_metadata | original_language | 11 |
| movies_metadata | original_title | 0 |
| movies_metadata | overview | 959 |
| movies_metadata | popularity | 5 |
| movies_metadata | poster_path | 386 |
| movies_metadata | production_companies | 3 |
| movies_metadata | production_countries | 3 |
| movies_metadata | release_date | 87 |
| movies_metadata | revenue | 6 |
| movies_metadata | runtime | 263 |
| movies_metadata | spoken_languages | 6 |
| movies_metadata | status | 87 |
| movies_metadata | tagline | 25055 |
| movies_metadata | title | 6 |
| movies_metadata | video | 6 |
| movies_metadata | vote_average | 6 |
| movies_metadata | vote_count | 6 |
| credits | cast | 0 |
| credits | crew | 0 |
| credits | id | 0 |
| keywords | id | 0 |
| keywords | keywords | 0 |

## Langkah 2: [movies_metadata] Validasi id (tmdbId)

_t = 2.8 detik_

`id` adalah tmdbId dan harus bilangan bulat positif. Baris yang bergeser kolom (mis. `id` berisi tanggal) dibuang.


| Item | Nilai |
|---|---|
| baris sebelum | 45466 |
| dibuang | 3 |
| baris sesudah | 45463 |

## Langkah 3: [movies_metadata] Buang id duplikat

_t = 2.9 detik_

Satu tmdbId hanya boleh satu baris; baris pertama disimpan.


| Item | Nilai |
|---|---|
| baris sebelum | 45463 |
| dibuang | 30 |
| baris sesudah | 45433 |

## Langkah 4: [movies_metadata] Buang film tanpa judul

_t = 3.0 detik_

Film tanpa `title` tidak bisa ditampilkan dan biasanya baris rusak.


| Item | Nilai |
|---|---|
| baris sebelum | 45433 |
| dibuang | 3 |
| baris sesudah | 45430 |

## Langkah 5: [movies_metadata] Buang baris dengan kolom genres rusak

_t = 4.6 detik_

`genres` harus berupa list yang valid.


| Item | Nilai |
|---|---|
| baris sebelum | 45430 |
| dibuang | 0 |
| baris sesudah | 45430 |

## Langkah 6: [movies_metadata] Ubah kolom angka & nilai 0 menjadi kosong

_t = 9.5 detik_

`budget`, `revenue`, `popularity`, `runtime`, `vote_average`, `vote_count` dijadikan angka. Nilai 0 pada `budget`, `revenue`, dan `runtime` berarti tidak diketahui, jadi dikosongkan (bukan dibuang) agar tidak merusak rata-rata.


| Item | Nilai |
|---|---|
| baris | 45430 |
| budget 0 -> kosong | 36550 |
| revenue 0 -> kosong | 38032 |
| runtime 0 -> kosong | 1558 |

## Langkah 7: [movies_metadata] Validasi release_date

_t = 9.5 detik_

Tanggal rilis diubah ke format YYYY-MM-DD, tanggal tidak valid dikosongkan, dan kolom `release_year` ditambahkan.


| Item | Nilai |
|---|---|
| baris | 45430 |
| tanggal kosong/tidak valid | 84 |

## Langkah 8: [credits] Validasi id (tmdbId)

_t = 9.8 detik_

`id` adalah tmdbId dan harus bilangan bulat positif. Baris yang bergeser kolom (mis. `id` berisi tanggal) dibuang.


| Item | Nilai |
|---|---|
| baris sebelum | 45476 |
| dibuang | 0 |
| baris sesudah | 45476 |

## Langkah 9: [credits] Buang id duplikat

_t = 9.8 detik_

Satu tmdbId hanya boleh satu baris; baris pertama disimpan.


| Item | Nilai |
|---|---|
| baris sebelum | 45476 |
| dibuang | 44 |
| baris sesudah | 45432 |

## Langkah 10: [credits] Buang baris dengan cast/crew rusak

_t = 54.5 detik_

Kolom `cast` dan `crew` harus berupa list yang valid.


| Item | Nilai |
|---|---|
| baris sebelum | 45432 |
| dibuang | 0 |
| baris sesudah | 45432 |

## Langkah 11: [credits] Ratakan cast & crew

_t = 56.3 detik_

Dari list cast diambil 5 pemeran utama (urut `order`), dari crew diambil sutradara (`job == Director`). Jumlah cast/crew disimpan. Baris tanpa cast dan crew tetap disimpan.


| Item | Nilai |
|---|---|
| baris | 45432 |
| tanpa cast & crew | 421 |
| tanpa sutradara | 887 |

## Langkah 12: [keywords] Validasi id (tmdbId)

_t = 57.3 detik_

`id` adalah tmdbId dan harus bilangan bulat positif. Baris yang bergeser kolom (mis. `id` berisi tanggal) dibuang.


| Item | Nilai |
|---|---|
| baris sebelum | 46419 |
| dibuang | 0 |
| baris sesudah | 46419 |

## Langkah 13: [keywords] Buang id duplikat

_t = 57.4 detik_

Satu tmdbId hanya boleh satu baris; baris pertama disimpan.


| Item | Nilai |
|---|---|
| baris sebelum | 46419 |
| dibuang | 987 |
| baris sesudah | 45432 |

## Langkah 14: [keywords] Buang baris dengan keywords rusak

_t = 59.5 detik_

Kolom `keywords` harus berupa list yang valid.


| Item | Nilai |
|---|---|
| baris sebelum | 45432 |
| dibuang | 0 |
| baris sesudah | 45432 |

## Langkah 15: [keywords] Ratakan keywords

_t = 59.6 detik_

List keyword diubah menjadi teks dipisah ` | `.


| Item | Nilai |
|---|---|
| baris | 45432 |
| tanpa keyword | 14340 |

## Langkah 16: [credits] Cocokkan dengan movies_metadata

_t = 59.7 detik_

Credits untuk tmdbId yang tidak ada di movies_metadata bersih dibuang.


| Item | Nilai |
|---|---|
| baris sebelum | 45432 |
| dibuang | 3 |
| baris sesudah | 45429 |

## Langkah 17: [keywords] Cocokkan dengan movies_metadata

_t = 59.7 detik_

Keywords untuk tmdbId yang tidak ada di movies_metadata bersih dibuang.


| Item | Nilai |
|---|---|
| baris sebelum | 45432 |
| dibuang | 3 |
| baris sesudah | 45429 |

## Langkah 18: Menyimpan data bersih

_t = 61.2 detik_

Data bersih disimpan di `backend/data/processed/`. Baris yang dibuang beserta alasannya ada di `reports/cleaning_metadata_dropped_rows.csv`.


| Item | Nilai |
|---|---|
| movies_metadata | 45466 → 45430 |
| credits | 45476 → 45429 |
| keywords | 46419 → 45429 |
| film_di_links_clean | 9066 |
| punya_tmdbId | 9053 |
| punya_metadata_bersih | 9025 |

**Ringkasan langkah cleaning**

| no | file | langkah | baris_sebelum | dibuang | baris_sesudah |
|---|---|---|---|---|---|
| 1 | movies_metadata | Validasi id (tmdbId) | 45466 | 3 | 45463 |
| 2 | movies_metadata | Buang id duplikat | 45463 | 30 | 45433 |
| 3 | movies_metadata | Buang film tanpa judul | 45433 | 3 | 45430 |
| 4 | movies_metadata | Buang baris dengan kolom genres rusak | 45430 | 0 | 45430 |
| 5 | movies_metadata | Ubah kolom angka & nilai 0 menjadi kosong | 45430 | 0 | 45430 |
| 6 | movies_metadata | Validasi release_date | 45430 | 0 | 45430 |
| 7 | credits | Validasi id (tmdbId) | 45476 | 0 | 45476 |
| 8 | credits | Buang id duplikat | 45476 | 44 | 45432 |
| 9 | credits | Buang baris dengan cast/crew rusak | 45432 | 0 | 45432 |
| 10 | credits | Ratakan cast & crew | 45432 | 0 | 45432 |
| 11 | keywords | Validasi id (tmdbId) | 46419 | 0 | 46419 |
| 12 | keywords | Buang id duplikat | 46419 | 987 | 45432 |
| 13 | keywords | Buang baris dengan keywords rusak | 45432 | 0 | 45432 |
| 14 | keywords | Ratakan keywords | 45432 | 0 | 45432 |
| 15 | credits | Cocokkan dengan movies_metadata | 45432 | 3 | 45429 |
| 16 | keywords | Cocokkan dengan movies_metadata | 45432 | 3 | 45429 |
