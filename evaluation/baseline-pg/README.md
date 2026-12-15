# Baseline non-blockchain: PostgreSQL + tanda tangan per aktor + log berantai hash

Dibuat untuk revisi JOIV ronde 1 (Reviewer B poin 10): pembanding empiris KurbanChain dengan
basis data terpusat yang diberi mekanisme integritas setara CT-log, pada VM dan beban yang sama.

## Desain

- `server.js`: layanan HTTPS (Node.js, `pg`), satu proses. Setiap permintaan adalah JSON kanonik
  `{aktor, fn, args, waktu, nonce}` yang ditandatangani kunci ECDSA P-256 aktor (jenis kunci yang
  sama dengan identitas Fabric). Server memeriksa tanda tangan, kesegaran waktu ±300 s (setara
  pemeriksaan endorser KurbanChain), peran, dan aturan bisnis yang sama dengan chaincode untuk
  fungsi yang diukur (`catatAkad`, `catatPenerimaan`, `lacakKurban`, `verifikasiPaket`).
- Transaksi tulis mengubah state dan menambahkan entri log `{permintaan, tanda tangan,
  hash_sebelum, hash = SHA-256(hash_sebelum ‖ permintaan ‖ tanda tangan)}` dalam satu transaksi
  database; baris `kepala` dikunci (`FOR UPDATE`) sehingga entri berurutan. Indeks unik pada
  `md5(permintaan)` menolak replay.
- PostgreSQL 16 dengan konfigurasi bawaan (`fsync` dan `synchronous_commit` aktif).
- `BASELINE_POLOS=1`: ablasi tanpa tanda tangan dan tanpa log (CRUD biasa).

## Pengukuran

- `beban.js`: pembangkit beban yang meniru Caliper 0.6.0 (2 worker, laju tetap open-loop, ronde
  60 s, persiapan data di luar jendela ukur; send rate, throughput berhasil (Pers. 1), latensi
  rata-rata/p95/maks). Ronde di `ronde-utama.json`: laju yang sama dengan uji Fabric v3 ditambah
  laju lebih tinggi sampai jenuh.
- `uji-manipulasi.js`: biaya audit penuh (rantai hash, tanda tangan, replay state) dan delapan
  skenario manipulasi oleh operator basis data (M1–M5 di dalam transaksi yang di-ROLLBACK,
  M6–M8 lewat server).
- `../native/sampel-sumber-daya.py` mencatat CPU/memori `postgres`, `pg_server`, `pg_beban`.

## Menjalankan

```bash
# PostgreSQL 16 lokal (contoh di port 5433, soket /tmp), jaringan Fabric dimatikan
npm install
PGHOST=/tmp PGPORT=5433 PGUSER=postgres ./jalankan-baseline.sh      # 3 ulangan + uji manipulasi
python3 ../../analysis/compare_baseline.py                           # rekap dan perbandingan
```

Hasil: `evaluation/caliper/hasil/v3/baseline-pg/`; rekap: `analysis/v3_baseline_pg.{csv,md}`.
Kunci aktor dan TLS dibuat otomatis di `kunci/` (tidak ikut repositori).
