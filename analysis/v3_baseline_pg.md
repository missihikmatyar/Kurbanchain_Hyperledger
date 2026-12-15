## Baseline PostgreSQL (signed requests + hash-chained log), same VM and workload

| Round | Send (tps) | Successful TPS (95% CI) | Avg latency ms (95% CI) | p95 ms | Max ms | Failed % | Host CPU % | Steal % | Postgres % | Server % | Load gen % |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| akad-25tps | 25.0 | 25.0 ± 0.0 | 5.8 ± 3.8 | 8.9 | 155 | 0.00 | 6 | 1.0 | 2 | 3 | 3 |
| akad-100tps | 100.0 | 100.0 ± 0.0 | 4.4 ± 1.7 | 7.7 | 61 | 0.00 | 17 | 2.8 | 9 | 8 | 9 |
| akad-150tps | 150.0 | 150.0 ± 0.0 | 3.9 ± 1.2 | 6.7 | 48 | 0.00 | 21 | 3.0 | 12 | 11 | 9 |
| akad-200tps | 200.0 | 200.0 ± 0.0 | 3.3 ± 0.5 | 5.5 | 67 | 0.00 | 24 | 3.1 | 15 | 13 | 10 |
| akad-400tps | 400.0 | 400.0 ± 0.1 | 3.8 ± 1.4 | 6.8 | 242 | 0.00 | 42 | 4.7 | 29 | 25 | 18 |
| akad-800tps | 800.0 | 628.4 ± 54.5 | 9476.0 ± 3069.8 | 16054.3 | 16765 | 0.00 | 74 | 3.7 | 73 | 39 | 27 |
| penerimaan-50tps | 50.0 | 50.0 ± 0.0 | 5.6 ± 1.4 | 9.3 | 96 | 0.00 | 12 | 1.7 | 6 | 5 | 5 |
| penerimaan-100tps | 100.0 | 100.0 ± 0.0 | 4.8 ± 1.1 | 8.1 | 54 | 0.00 | 18 | 2.4 | 11 | 8 | 7 |
| penerimaan-150tps | 150.0 | 150.0 ± 0.0 | 4.1 ± 0.7 | 6.9 | 42 | 0.00 | 22 | 2.9 | 15 | 11 | 8 |
| penerimaan-400tps | 400.0 | 400.0 ± 0.0 | 4.4 ± 1.3 | 7.6 | 238 | 0.00 | 47 | 4.0 | 39 | 27 | 18 |
| penerimaan-800tps | 800.0 | 589.1 ± 35.6 | 12157.6 ± 4540.5 | 20767.1 | 21673 | 0.00 | 77 | 3.4 | 82 | 38 | 25 |
| lacak-50tps | 50.0 | 50.0 ± 0.0 | 3.0 ± 0.1 | 5.1 | 28 | 0.00 | 10 | 1.1 | 3 | 4 | 5 |
| lacak-250tps | 250.0 | 250.0 ± 0.0 | 2.2 ± 0.2 | 3.9 | 39 | 0.00 | 20 | 3.6 | 10 | 13 | 12 |
| lacak-1000tps | 1000.0 | 999.9 ± 0.2 | 4.5 ± 3.4 | 12.2 | 337 | 0.00 | 69 | 3.8 | 40 | 50 | 39 |
| lacak-2000tps | 2000.0 | 1536.4 ± 494.5 | 10131.8 ± 12234.1 | 18460.6 | 19050 | 0.00 | 85 | 3.2 | 54 | 63 | 49 |
| verifikasi-100tps | 100.0 | 100.0 ± 0.0 | 2.3 ± 0.3 | 4.0 | 30 | 0.00 | 12 | 1.6 | 5 | 5 | 8 |
| verifikasi-400tps | 400.0 | 400.0 ± 0.0 | 1.6 ± 0.1 | 2.9 | 26 | 0.00 | 30 | 3.8 | 13 | 16 | 19 |
| verifikasi-1600tps | 1600.0 | 1599.8 ± 0.2 | 10.9 ± 14.5 | 36.0 | 906 | 0.00 | 80 | 4.3 | 51 | 50 | 50 |
| verifikasi-3200tps | 3199.4 | 2135.5 ± 229.8 | 15749.0 ± 5514.3 | 29089.9 | 30063 | 0.00 | 91 | 3.6 | 65 | 56 | 56 |

## Matched rates: KurbanChain (Fabric 2 org AND) vs PostgreSQL baseline

System CPU excludes the load generator: Fabric = peers + orderer + chaincode servers; baseline = PostgreSQL + service. CPU per transaction = system CPU / successful TPS.

| Round | Fabric TPS | Baseline TPS | Fabric avg latency s | Baseline avg latency s | Fabric system CPU % of 1 vCPU | Baseline system CPU % | Fabric CPU ms/tx | Baseline CPU ms/tx |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| akad-25tps | 24.2 ± 0.0 | 25.0 ± 0.0 | 0.19 ± 0.00 | 0.0058 ± 0.0038 | 25 | 5 | 10.14 | 2.03 |
| akad-100tps | 96.7 ± 0.1 | 100.0 ± 0.0 | 0.07 ± 0.01 | 0.0044 ± 0.0017 | 77 | 17 | 7.94 | 1.73 |
| akad-150tps | 144.4 ± 12.9 | 150.0 ± 0.0 | 0.14 ± 0.10 | 0.0039 ± 0.0012 | 103 | 23 | 7.12 | 1.54 |
| akad-200tps | 151.6 ± 44.7 | 200.0 ± 0.0 | 0.19 ± 0.09 | 0.0033 ± 0.0005 | 105 | 28 | 6.90 | 1.39 |
| penerimaan-50tps | 48.4 ± 0.0 | 50.0 ± 0.0 | 0.11 ± 0.00 | 0.0056 ± 0.0014 | 45 | 11 | 9.23 | 2.19 |
| penerimaan-100tps | 96.7 ± 0.3 | 100.0 ± 0.0 | 0.09 ± 0.04 | 0.0048 ± 0.0011 | 87 | 19 | 8.99 | 1.93 |
| penerimaan-150tps | 142.4 ± 6.5 | 150.0 ± 0.0 | 0.21 ± 0.08 | 0.0041 ± 0.0007 | 104 | 26 | 7.28 | 1.72 |
| lacak-50tps | 50.0 ± 0.0 | 50.0 ± 0.0 | 0.01 ± 0.00 | 0.0030 ± 0.0001 | 32 | 7 | 6.34 | 1.34 |
| lacak-250tps | 249.3 ± 1.5 | 250.0 ± 0.0 | 0.09 ± 0.11 | 0.0022 ± 0.0002 | 96 | 23 | 3.85 | 0.94 |
| verifikasi-100tps | 100.0 ± 0.0 | 100.0 ± 0.0 | 0.01 ± 0.01 | 0.0023 ± 0.0003 | 24 | 10 | 2.37 | 0.97 |
| verifikasi-400tps | 400.0 ± 0.0 | 400.0 ± 0.0 | 0.01 ± 0.01 | 0.0016 ± 0.0001 | 77 | 29 | 1.93 | 0.72 |

## Audit cost on the log left by the last run

| Audit | Entries | Time s (mean ± sd, 3 runs) | µs per entry |
| --- | --- | --- | --- |
| rantai hash saja | 191814 | 1.10 ± 0.07 | 5.7 |
| rantai + tanda tangan | 191814 | 19.74 ± 0.50 | 102.9 |
| rantai + tanda tangan + replay state | 191814 | 20.64 ± 0.33 | 107.6 |

## Tampering by the database operator (no actor private keys)

| Code | Scenario | Detected | By | With external anchor |
| --- | --- | --- | --- | --- |
| M1 | Ubah state langsung: paket belum diterima ditandai DITERIMA (tanpa entri log) | yes | replay state | - |
| M2 | Ubah isi entri log (kunci penerima) tanpa menghitung ulang hash | yes | rantai, tanda tangan, replay state | - |
| M3 | Ubah isi entri log lalu menghitung ulang rantai hash dan kepala | yes | tanda tangan | - |
| M4 | Sisipkan entri palsu (penerimaan fiktif) dengan tanda tangan karangan, rantai dan state disesuaikan | yes | tanda tangan | - |
| M5 | Hapus satu penerimaan sah (entri log + efek state), nomor urut dan rantai hash dihitung ulang | NO | - | yes (jangkar) |
| M6 | Replay permintaan bertanda tangan yang sama | rejected | server: Permintaan yang sama sudah pernah dicatat (replay) | - |
| M7 | Permintaan dengan waktu 10 menit lalu (di luar toleransi 300 s) | rejected | server: Waktu permintaan di luar toleransi | - |
| M8 | Klaim identitas aktor lain (panitia menandatangani sebagai lembaga) | rejected | server: Tanda tangan tidak sah | - |
