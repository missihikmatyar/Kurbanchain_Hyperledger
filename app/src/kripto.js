'use strict';

const crypto = require('crypto');

/**
 * HMAC-SHA256 dengan kunci rahasia lembaga. Dipakai untuk NIK mustahik dan
 * kontak pekurban: keduanya mudah ditebak bila hanya di-hash biasa.
 * Label berbeda membuat hasil untuk NIK dan kontak tidak bisa dicocokkan.
 */
function hmac(secret, label, nilai) {
    return crypto.createHmac('sha256', secret).update(`${label}:${nilai}`, 'utf8').digest('hex');
}

/**
 * Kunci per program (revisi JOIV, Reviewer B poin 6c dan 1b): K_p = HKDF-SHA256(rahasia lembaga,
 * salt tetap, info = ID program). Kunci penerima = HMAC(K_p, "nik:" + NIK), sehingga NIK yang sama
 * menghasilkan kunci berbeda di program (tahun) berbeda dan catatan lintas program tidak bisa
 * dikaitkan oleh pembaca ledger, sementara batas paket per penerima dalam satu program tetap
 * ditegakkan chaincode. Mode lama (satu kunci untuk semua program): KUNCI_PENERIMA=global.
 */
const SALT_PROGRAM = 'kurbanchain/kunci-penerima/v1';
const CACHE_PROGRAM = new Map();
const CACHE_MAKS = 64;

function kunciProgram(secret, programId, { cache = true } = {}) {
    const id = String(programId || '').trim();
    if (!id) {
        throw new Error('ID program wajib diisi untuk kunci penerima per program');
    }
    const k = `${secret}\u0000${id}`;
    if (cache && CACHE_PROGRAM.has(k)) {
        return CACHE_PROGRAM.get(k);
    }
    const kunci = Buffer.from(crypto.hkdfSync('sha256', secret, SALT_PROGRAM, `program:${id}`, 32));
    if (cache) {
        if (CACHE_PROGRAM.size >= CACHE_MAKS) {
            CACHE_PROGRAM.delete(CACHE_PROGRAM.keys().next().value);
        }
        CACHE_PROGRAM.set(k, kunci);
    }
    return kunci;
}

/** mode 'program' (bawaan) atau 'global' (satu kunci lembaga untuk semua program, perilaku versi 1.0). */
function kunciPenerima(secret, nik, programId, { mode = 'program', cache = true } = {}) {
    const bersih = normalisasiNik(nik);
    if (mode === 'global') {
        return hmac(secret, 'nik', bersih);
    }
    return hmac(kunciProgram(secret, programId, { cache }), 'nik', bersih);
}

function normalisasiNik(nik) {
    const bersih = String(nik || '').replace(/\D/g, '');
    if (!/^\d{16}$/.test(bersih)) {
        throw new Error('NIK harus 16 digit angka');
    }
    return bersih;
}

function normalisasiKontak(kontak) {
    let k = String(kontak || '').trim().toLowerCase();
    if (!k) {
        throw new Error('Kontak pekurban (nomor HP atau email) wajib diisi');
    }
    if (!k.includes('@')) {
        k = k.replace(/[^\d+]/g, '');
        if (k.startsWith('+62')) {
            k = '0' + k.slice(3);
        } else if (k.startsWith('62')) {
            k = '0' + k.slice(2);
        }
        if (!/^0\d{8,14}$/.test(k)) {
            throw new Error('Nomor HP tidak valid');
        }
    }
    return k;
}

function sha256(buffer) {
    return crypto.createHash('sha256').update(buffer).digest('hex');
}

module.exports = {
    kunciPenerima,
    kunciProgram,
    referensiPekurban: (secret, kontak) => hmac(secret, 'kontak', normalisasiKontak(kontak)),
    normalisasiNik,
    normalisasiKontak,
    sha256,
};
