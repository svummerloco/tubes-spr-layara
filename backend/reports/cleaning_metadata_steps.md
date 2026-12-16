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
