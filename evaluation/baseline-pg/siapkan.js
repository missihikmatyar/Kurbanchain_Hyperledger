'use strict';

/*
 * Menyiapkan baseline PostgreSQL: kunci ECDSA P-256 per aktor dan sertifikat TLS (sekali),
 * lalu membuat ulang basis data `kurban` dari skema.sql dan mendaftarkan kunci publik aktor.
 *
 *   PGHOST=/tmp PGPORT=5433 PGUSER=postgres node siapkan.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { Client } = require('pg');
const { DIR_KUNCI } = require('./klien');

const AKTOR = [
    ['lembaga1', 'lembaga'],
    ['panitia1', 'panitia'],
    ['peternak1', 'peternak'],
];

function siapkanKunci() {
    fs.mkdirSync(DIR_KUNCI, { recursive: true, mode: 0o700 });
    for (const [nama] of AKTOR) {
        const berkas = path.join(DIR_KUNCI, `${nama}.key`);
        if (fs.existsSync(berkas)) continue;
        const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
        fs.writeFileSync(berkas, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
        fs.writeFileSync(path.join(DIR_KUNCI, `${nama}.pub`), publicKey.export({ type: 'spki', format: 'pem' }));
    }
    if (!fs.existsSync(path.join(DIR_KUNCI, 'tls.crt'))) {
        execFileSync('openssl', [
            'req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes',
            '-keyout', path.join(DIR_KUNCI, 'tls.key'), '-out', path.join(DIR_KUNCI, 'tls.crt'),
            '-days', '90', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1',
        ], { stdio: 'ignore' });
    }
}

async function main() {
    siapkanKunci();
    const admin = new Client({ database: 'postgres' });
    await admin.connect();
    await admin.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'kurban' AND pid <> pg_backend_pid()");
    await admin.query('DROP DATABASE IF EXISTS kurban');
    await admin.query('CREATE DATABASE kurban');
    await admin.end();

    const db = new Client({ database: 'kurban' });
    await db.connect();
    await db.query(fs.readFileSync(path.join(__dirname, 'skema.sql'), 'utf8'));
    for (const [nama, peran] of AKTOR) {
        await db.query('INSERT INTO aktor VALUES ($1, $2, $3)', [nama, peran, fs.readFileSync(path.join(DIR_KUNCI, `${nama}.pub`), 'utf8')]);
    }
    await db.end();
    console.log(`Basis data kurban dibuat ulang; ${AKTOR.length} aktor terdaftar.`);
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
