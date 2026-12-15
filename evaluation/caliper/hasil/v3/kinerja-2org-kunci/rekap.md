Rekap 4 ulangan Caliper (ulangan1.html, ulangan2.html, ulangan3.html, ulangan4.html). Nilai = rata-rata ± simpangan baku.

| Ronde | n | Send rate (tps) | Throughput (tps) | Throughput berhasil (tps) | Latensi rata-rata (s) | Latensi maks (s) | Berhasil | Gagal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| pemanasan | 4 | 50.1 ± 0.0 | 45.5 ± 0.0 | 45.5 ± 0.0 | 0.12 ± 0.00 | 2.03 ± 0.00 | 1002 ± 0 | 0 ± 0 |
| penerimaan-global-100tps | 4 | 100.0 ± 0.0 | 96.8 ± 0.0 | 96.8 ± 0.0 | 0.11 ± 0.04 | 2.03 ± 0.00 | 6002 ± 0 | 0 ± 0 |
| penerimaan-program-100tps | 4 | 100.0 ± 0.0 | 96.8 ± 0.1 | 96.8 ± 0.1 | 0.13 ± 0.06 | 2.04 ± 0.04 | 6001 ± 2 | 0 ± 0 |
| penerimaan-global-150tps | 4 | 147.1 ± 3.4 | 144.6 ± 6.0 | 144.6 ± 6.0 | 0.18 ± 0.05 | 1.33 ± 0.93 | 8829 ± 199 | 0 ± 0 |
| penerimaan-program-150tps | 4 | 139.6 ± 16.7 | 136.1 ± 17.3 | 136.1 ± 17.3 | 0.20 ± 0.07 | 1.69 ± 0.86 | 8379 ± 995 | 0 ± 0 |
| cek-global-200tps | 4 | 200.0 ± 0.0 | 200.0 ± 0.0 | 200.0 ± 0.0 | 0.00 ± 0.00 | 0.04 ± 0.01 | 12002 ± 0 | 0 ± 0 |
| cek-program-200tps | 4 | 200.0 ± 0.0 | 200.0 ± 0.0 | 200.0 ± 0.0 | 0.00 ± 0.00 | 0.05 ± 0.02 | 12002 ± 0 | 0 ± 0 |
| cek-global-400tps | 4 | 400.0 ± 0.0 | 400.0 ± 0.1 | 400.0 ± 0.1 | 0.01 ± 0.01 | 0.06 ± 0.03 | 24002 ± 1 | 0 ± 0 |
| cek-program-400tps | 4 | 400.0 ± 0.0 | 400.0 ± 0.1 | 400.0 ± 0.1 | 0.01 ± 0.01 | 0.10 ± 0.07 | 24001 ± 2 | 0 ± 0 |

Pemakaian sumber daya selama jendela pengukuran tiap ronde:

| Ronde | CPU host (%) | Steal (%) | CPU peer, 2 proses (% inti) | CPU orderer (% inti) | CPU chaincode, 2 proses (% inti) | CPU Caliper (% inti) | Memori peer (MB) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| pemanasan | 32 ± 2 | 2 ± 1 | 23 ± 1 | 4 ± 0 | 12 ± 1 | 25 ± 2 | 211 ± 10 |
| penerimaan-global-100tps | 74 ± 8 | 2 ± 0 | 59 ± 5 | 10 ± 2 | 23 ± 3 | 54 ± 7 | 301 ± 16 |
| penerimaan-program-100tps | 74 ± 12 | 2 ± 1 | 58 ± 6 | 9 ± 2 | 23 ± 5 | 55 ± 10 | 294 ± 22 |
| penerimaan-global-150tps | 88 ± 1 | 2 ± 0 | 69 ± 1 | 12 ± 1 | 26 ± 1 | 68 ± 1 | 329 ± 13 |
| penerimaan-program-150tps | 88 ± 1 | 1 ± 1 | 69 ± 3 | 12 ± 1 | 26 ± 1 | 67 ± 1 | 325 ± 13 |
| cek-global-200tps | 39 ± 3 | 2 ± 1 | 26 ± 2 | 0 ± 0 | 13 ± 1 | 37 ± 2 | 314 ± 19 |
| cek-program-200tps | 39 ± 3 | 1 ± 0 | 25 ± 3 | 0 ± 0 | 13 ± 2 | 38 ± 3 | 316 ± 4 |
| cek-global-400tps | 67 ± 5 | 2 ± 1 | 43 ± 3 | 0 ± 0 | 23 ± 2 | 65 ± 5 | 297 ± 11 |
| cek-program-400tps | 70 ± 8 | 2 ± 0 | 45 ± 5 | 0 ± 0 | 24 ± 3 | 70 ± 9 | 294 ± 7 |
