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
