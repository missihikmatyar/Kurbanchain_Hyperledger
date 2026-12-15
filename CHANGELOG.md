# Changelog

## 1.1.0 (December 2026)

Revision for the first round of peer review of the accompanying article. Version 1.0.0 remains archived
unchanged on Zenodo.

### Added
- **Three-organization network.** `ORGS=3 bash network/native/jaringan-native.sh semua` adds Org3, an independent
  Shariah board with its own CA, peer, chaincode server and identities. The default endorsement policy is
  AND(Org1, Org2, Org3); chaincode definitions and channel administration require all organizations
  (`LIFECYCLE_POLICY`, `APP_ADMINS_POLICY`). `uji-lifecycle` tests that two organizations cannot commit a new
  chaincode definition without the third.
- **Endorser clock check.** Every write rejects a proposal whose timestamp differs from the endorsing peer's
  clock by more than 300 s (`toleransiWaktuDetik` in `chaincode/lib/konsorsium.json`).
- **Security test suite.** `evaluation/native/uji-keamanan.js` with one client process per organization
  (`klien-org.js`) and a modified chaincode for collusion tests (`evaluation/native/curang/`); 62 tests in
  `evaluation/caliper/hasil/v3/keamanan-*.json`.
- **Per-program recipient keys.** `app/src/kripto.js` derives a program key with HKDF-SHA256 and hashes the
  NIK with HMAC-SHA256 under it (`KUNCI_PENERIMA=program`, default); new query `cekPenerima`.
- **Coarser public pages.** For the public role, parcel verification and donor tracking show the date of
  receipt only and no place of handover; `PUBLIK_RINCI=1` restores the detail.
- **Revision benchmarks (v3).** Two versus three organizations, global versus per-program keys, and a
  PostgreSQL baseline with signed requests and a hash-chained log (`evaluation/baseline-pg/`), with raw
  results in `evaluation/caliper/hasil/v3/` and summaries in `analysis/v3_*.{csv,md}`.
- **Analysis.** Operating ranges per transaction type (`analysis/operating_ranges.md`); the quality appraisal
  of the systematic review with rubric, matrix, second scoring pass and agreement (`analysis/slr/`); the
  architecture figure (`analysis/fig1_architecture.py`) and the public-pages figure
  (`analysis/fig2_public_pages/`).

### Changed
- The web application sends `programId` with each receipt so that the recipient key matches the program.
- Documentation updated for the three-organization topology and the revision experiments.
