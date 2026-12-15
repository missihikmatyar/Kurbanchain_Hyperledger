'use strict';

/*
 * KHUSUS UJI KOLUSI (evaluation/native/uji-keamanan.js). Jangan dipakai di jaringan sungguhan.
 *
 * Meniru organisasi yang menjalankan chaincode termodifikasi di peer-nya: pemeriksaan
 * peran-organisasi (util.wajibPeran) dan pemeriksaan kesegaran waktu di endorser dilewati,
 * sedangkan logika lain dan write set tetap sama dengan chaincode asli. Validasi Fabric tidak
 * mengeksekusi ulang chaincode; ia hanya memeriksa endorsement policy dan versi baca, sehingga
 * transaksi yang di-endorse cukup banyak peer curang tetap sah. Uji ini menunjukkan batas
 * kontrol ganda: berapa organisasi yang harus berkolusi di bawah tiap endorsement policy.
 */
const path = require('path');

const sumber = process.env.KURBAN_SUMBER_CHAINCODE || path.join(__dirname, '..', '..', '..', 'chaincode');
const u = require(path.join(sumber, 'lib', 'util'));
const KurbanContract = require(path.join(sumber, 'lib', 'kurbanContract'));

u.wajibPeran = (ctx, ...peranDiizinkan) => u.peranPemanggil(ctx) || peranDiizinkan[0];

// fabric-contract-api hanya mengenali fungsi yang didefinisikan di prototipe kelas kontrak itu
// sendiri, jadi kelas asli dimodifikasi di tempat (proses ini hanya menjalankan peer curang).
KurbanContract.prototype._cekWaktu = function lewatiPemeriksaanWaktu() {};

module.exports.KurbanContract = KurbanContract;
module.exports.contracts = [KurbanContract];
