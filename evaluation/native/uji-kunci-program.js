'use strict';

/*
 * Revisi JOIV (Reviewer B poin 6c dan 1b): biaya dan sifat kunci penerima per program.
 *
 * 1. Biaya di klien (µs per kunci) untuk: kunci global (HMAC), kunci per program tanpa cache
 *    (HKDF + HMAC setiap kali), dan dengan cache kunci program. 5 ulangan x 100 000 operasi.
 * 2. Keterkaitan lintas program: 10 000 NIK sintetis di dua program. Mode global menghasilkan
 *    kunci yang sama (catatan dua program bisa dikaitkan oleh siapa pun yang membaca ledger);
 *    mode per program tidak menghasilkan satu pun kunci yang sama.
 *
 *   node uji-kunci-program.js keluaran.json
 * Jalankan saat mesin menganggur (bukan bersamaan dengan benchmark).
 */

const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');
const kripto = require(path.join(__dirname, '../../app/src/kripto'));

const RAHASIA = 'rahasia-benchmark-bukan-produksi';
const N = 100000;
const ULANGAN = 5;
const nik = (i) => String(3200000000000000 + i);

const MODE = {
    global: (i) => kripto.kunciPenerima(RAHASIA, nik(i), 'P1448', { mode: 'global' }),
    'program, tanpa cache': (i) => kripto.kunciPenerima(RAHASIA, nik(i), 'P1448', { cache: false }),
    'program, dengan cache': (i) => kripto.kunciPenerima(RAHASIA, nik(i), 'P1448'),
    'HKDF saja': () => kripto.kunciProgram(RAHASIA, 'P1448', { cache: false }),
};

const rerata = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
const sb = (xs) => Math.sqrt(xs.reduce((s, x) => s + (x - rerata(xs)) ** 2, 0) / (xs.length - 1));

function main() {
    const keluaran = process.argv[2] || 'kunci-mikro.json';
    const hasil = { node: process.version, n: N, ulangan: ULANGAN, biaya: [], keterkaitan: {} };
    for (const f of Object.values(MODE)) for (let i = 0; i < 20000; i++) f(i); // pemanasan JIT
    for (const [nama, f] of Object.entries(MODE)) {
        const us = [];
        for (let u = 0; u < ULANGAN; u++) {
            const t = performance.now();
            for (let i = 0; i < N; i++) f(i);
            us.push(((performance.now() - t) * 1000) / N);
        }
        hasil.biaya.push({ mode: nama, usPerKunci: rerata(us), sb: sb(us), perUlangan: us });
        console.log(`${nama}: ${rerata(us).toFixed(2)} ± ${sb(us).toFixed(2)} µs/kunci`);
    }

    const M = 10000;
    for (const mode of ['global', 'program']) {
        const a = new Set();
        let sama = 0;
        for (let i = 0; i < M; i++) a.add(kripto.kunciPenerima(RAHASIA, nik(i), 'P1447', { mode }));
        for (let i = 0; i < M; i++) if (a.has(kripto.kunciPenerima(RAHASIA, nik(i), 'P1448', { mode }))) sama += 1;
        hasil.keterkaitan[mode] = { nik: M, kunciSamaLintasProgram: sama };
        console.log(`Mode ${mode}: ${sama} dari ${M} NIK menghasilkan kunci yang sama di P1447 dan P1448`);
    }
    fs.writeFileSync(keluaran, JSON.stringify(hasil, null, 1));
}

main();
