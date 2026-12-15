'use strict';

/*
 * Baseline NON-BLOCKCHAIN untuk revisi JOIV (Reviewer B poin 10): layanan HTTPS + PostgreSQL
 * dengan tanda tangan per aktor dan log append-only berantai hash, dijalankan di VM yang sama
 * dengan beban yang sama seperti KurbanChain.
 *
 * Setiap permintaan adalah JSON kanonik {aktor, fn, args, waktu, nonce} yang ditandatangani
 * kunci ECDSA P-256 aktor (jenis kunci yang sama dengan identitas Fabric). Server memeriksa
 * tanda tangan, kesegaran waktu (300 s, setara pemeriksaan di endorser KurbanChain), peran,
 * dan aturan bisnis yang sama dengan chaincode untuk fungsi yang diuji (catatAkad,
 * catatPenerimaan, lacakKurban, verifikasiPaket). Transaksi tulis mengubah state dan
 * menambahkan entri log {permintaan, tanda tangan, hash sebelum, hash} dalam satu transaksi
 * database; baris "kepala" dikunci sehingga entri log berurutan.
 *
 *   PGHOST=/tmp PGPORT=5433 node server.js [port]
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { Pool } = require('pg');

const PORT = Number(process.argv[2] || 8443);
const DIR = __dirname;
const TOLERANSI_MS = 300e3;
// Ablasi: BASELINE_POLOS=1 mematikan verifikasi tanda tangan dan log berantai hash (CRUD biasa),
// untuk mengukur biaya mekanisme integritas itu sendiri.
const POLOS = process.env.BASELINE_POLOS === '1';
const KUOTA = { sapi: 7, kerbau: 7, unta: 7, kambing: 1, domba: 1 };

const pool = new Pool({ database: process.env.PGDATABASE || 'kurban', max: Number(process.env.PG_POOL || 20) });
const AKTOR = new Map();

class Galat extends Error {}

async function muatAktor() {
    const { rows } = await pool.query('SELECT nama, peran, kunci_publik FROM aktor');
    for (const r of rows) {
        AKTOR.set(r.nama, { nama: r.nama, peran: r.peran, kunci: crypto.createPublicKey(r.kunci_publik) });
    }
}

function wajibPeran(aktor, ...peran) {
    if (!peran.includes(aktor.peran)) {
        throw new Galat(`Akses ditolak: fungsi ini hanya untuk peran ${peran.join('/')}, pemanggil berperan ${aktor.peran}`);
    }
}

// ---- logika tulis (dijalankan di dalam transaksi) ---------------------------------
const TULIS = {
    // Fungsi persiapan (tidak diukur), juga lewat permintaan bertanda tangan dan log agar state
    // sepenuhnya dapat diturunkan ulang dari log. Alur pemeriksaan/penyembelihan disederhanakan.
    async buatProgram(c, aktor, [id, mulai, akhir, maksPaket]) {
        wajibPeran(aktor, 'lembaga');
        await c.query('INSERT INTO program(id, mulai, akhir, maks_paket) VALUES ($1, $2, $3, $4)', [id, mulai, akhir, Number(maksPaket) || 1]);
        return { id };
    },

    async daftarkanHewan(c, aktor, [id, programId, jenis]) {
        wajibPeran(aktor, 'peternak');
        if (!KUOTA[jenis]) throw new Galat(`Jenis hewan ${jenis} tidak dikenal`);
        await c.query("INSERT INTO hewan(id, program_id, jenis, kuota, status) VALUES ($1, $2, $3, $4, 'DISAHKAN')", [id, programId, jenis, KUOTA[jenis]]);
        return { id };
    },

    async tetapkanHewan(c, aktor, [kurbanId, hewanId]) {
        wajibPeran(aktor, 'lembaga');
        const a = await c.query('SELECT porsi, hewan_id FROM akad WHERE id = $1 FOR UPDATE', [kurbanId]);
        if (a.rowCount === 0 || a.rows[0].hewan_id) throw new Galat(`Kurban ${kurbanId} tidak ada atau sudah ditetapkan`);
        const h = await c.query('UPDATE hewan SET terisi = terisi + $2 WHERE id = $1 AND terisi + $2 <= kuota RETURNING id', [hewanId, a.rows[0].porsi]);
        if (h.rowCount === 0) throw new Galat(`Kuota hewan ${hewanId} tidak cukup`);
        await c.query("UPDATE akad SET hewan_id = $2, status = 'DITETAPKAN' WHERE id = $1", [kurbanId, hewanId]);
        return { id: kurbanId };
    },

    async buatPaket(c, aktor, [hewanId, jumlah, beratGram]) {
        wajibPeran(aktor, 'panitia');
        const h = await c.query('SELECT program_id FROM hewan WHERE id = $1', [hewanId]);
        if (h.rowCount === 0) throw new Galat(`Hewan ${hewanId} tidak ditemukan`);
        const awal = Number((await c.query('SELECT count(*) AS n FROM paket WHERE hewan_id = $1', [hewanId])).rows[0].n);
        await c.query(
            `INSERT INTO paket(id, hewan_id, program_id, berat_gram, status)
             SELECT $1 || '-P' || lpad(i::text, greatest(3, length(i::text)), '0'), $1, $2, $3, 'SIAP' FROM generate_series($4::int, $5::int) AS i`,
            [hewanId, h.rows[0].program_id, Number(beratGram), awal + 1, awal + Number(jumlah)]
        );
        return { hewanId, jumlah: Number(jumlah) };
    },

    async catatAkad(c, aktor, [id, programId, pekurbanRef, jenis, porsi, nominal]) {
        wajibPeran(aktor, 'lembaga');
        const p = await c.query('SELECT 1 FROM program WHERE id = $1', [programId]);
        if (p.rowCount === 0) throw new Galat(`Program ${programId} tidak ditemukan`);
        const kuota = KUOTA[jenis];
        if (!kuota) throw new Galat(`Jenis hewan ${jenis} tidak dikenal`);
        const n = Number(porsi);
        if (!Number.isInteger(n) || n < 1 || n > kuota) throw new Galat(`Porsi harus 1-${kuota}`);
        if (!/^[0-9a-f]{64}$/.test(pekurbanRef)) throw new Galat('pekurbanRef harus 64 karakter heksadesimal');
        try {
            await c.query(
                'INSERT INTO akad(id, program_id, pekurban_ref, jenis, porsi, nominal, status, dicatat) VALUES ($1,$2,$3,$4,$5,$6,$7, now())',
                [id, programId, pekurbanRef, jenis, n, Number(nominal), 'AKAD']
            );
        } catch (e) {
            if (e.code === '23505') throw new Galat(`Kurban ${id} sudah ada`);
            throw e;
        }
        return { id, status: 'AKAD' };
    },

    async catatPenerimaan(c, aktor, [paketId, penerimaKey, lokasi]) {
        wajibPeran(aktor, 'panitia');
        if (!/^[0-9a-f]{64}$/.test(penerimaKey)) throw new Galat('penerimaKey harus 64 karakter heksadesimal');
        const r = await c.query(
            'SELECT p.status, p.program_id, g.maks_paket FROM paket p JOIN program g ON g.id = p.program_id WHERE p.id = $1 FOR UPDATE OF p',
            [paketId]
        );
        if (r.rowCount === 0) throw new Galat(`Paket ${paketId} tidak ditemukan`);
        const { status, program_id: programId, maks_paket: maks } = r.rows[0];
        if (status === 'DITERIMA') throw new Galat(`Paket ${paketId} sudah diterima`);
        const batas = await c.query(
            `INSERT INTO penerima(program_id, penerima_key, jumlah) VALUES ($1, $2, 1)
             ON CONFLICT (program_id, penerima_key) DO UPDATE SET jumlah = penerima.jumlah + 1
             WHERE penerima.jumlah < $3 RETURNING jumlah`,
            [programId, penerimaKey, maks]
        );
        if (batas.rowCount === 0) throw new Galat(`Penerima ini sudah mencapai batas program ${maks} paket per penerima`);
        await c.query("UPDATE paket SET status = 'DITERIMA', penerima_key = $2, lokasi = $3, diterima = now() WHERE id = $1", [
            paketId, penerimaKey, String(lokasi || '').slice(0, 120),
        ]);
        return { id: paketId, status: 'DITERIMA' };
    },
};

// ---- kueri ---------------------------------------------------------------------
const BACA = {
    async lacakKurban(aktor, [kurbanId]) {
        const a = await pool.query('SELECT * FROM akad WHERE id = $1', [kurbanId]);
        if (a.rowCount === 0) throw new Galat(`Kurban ${kurbanId} tidak ditemukan`);
        const akad = a.rows[0];
        let hewan = null;
        let paket = [];
        if (akad.hewan_id) {
            hewan = (await pool.query('SELECT id, jenis, status, terisi, kuota FROM hewan WHERE id = $1', [akad.hewan_id])).rows[0];
            paket = (await pool.query('SELECT id, status, diterima FROM paket WHERE hewan_id = $1 ORDER BY id', [akad.hewan_id])).rows;
        }
        return {
            kurban: { id: akad.id, status: akad.status, jenis: akad.jenis, porsi: akad.porsi },
            hewan,
            paket: { jumlah: paket.length, diterima: paket.filter((p) => p.status === 'DITERIMA').length, daftar: paket },
        };
    },

    async verifikasiPaket(aktor, [paketId]) {
        const r = await pool.query(
            `SELECT p.id, p.status, p.berat_gram, p.diterima, h.id AS hewan_id, h.jenis, h.status AS status_hewan, g.id AS program_id
             FROM paket p JOIN hewan h ON h.id = p.hewan_id JOIN program g ON g.id = p.program_id WHERE p.id = $1`,
            [paketId]
        );
        if (r.rowCount === 0) throw new Galat(`Paket ${paketId} tidak ditemukan`);
        return { sah: true, ...r.rows[0] };
    },
};

async function tulis(aktor, fn, args, permintaan, tandaTangan) {
    const c = await pool.connect();
    try {
        await c.query('BEGIN');
        const hasil = await TULIS[fn](c, aktor, args);
        if (POLOS) {
            await c.query('COMMIT');
            return hasil;
        }
        // Kunci kepala rantai sesingkat mungkin: sesudah logika bisnis, sampai COMMIT.
        const k = (await c.query('SELECT seq, hash FROM kepala WHERE id = 1 FOR UPDATE')).rows[0];
        const seq = Number(k.seq) + 1;
        const hash = crypto.createHash('sha256').update(k.hash).update(permintaan).update(tandaTangan).digest();
        await c.query(
            'INSERT INTO log(seq, aktor, permintaan, tanda_tangan, hash_sebelum, hash) VALUES ($1, $2, $3, $4, $5, $6)',
            [seq, aktor.nama, permintaan, tandaTangan, k.hash, hash]
        );
        await c.query('UPDATE kepala SET seq = $1, hash = $2 WHERE id = 1', [seq, hash]);
        await c.query('COMMIT');
        return hasil;
    } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        if (e.code === '23505' && /log_permintaan_unik/.test(e.message)) throw new Galat('Permintaan yang sama sudah pernah dicatat (replay)');
        throw e;
    } finally {
        c.release();
    }
}

async function proses(badan) {
    const { permintaan, tandaTangan } = JSON.parse(badan);
    const req = JSON.parse(permintaan);
    const aktor = AKTOR.get(req.aktor);
    if (!aktor) throw new Galat(`Aktor ${req.aktor} tidak terdaftar`);
    const ttd = Buffer.from(tandaTangan, 'base64');
    if (!POLOS && !crypto.verify('sha256', Buffer.from(permintaan), aktor.kunci, ttd)) throw new Galat('Tanda tangan tidak sah');
    if (Math.abs(Number(req.waktu) - Date.now()) > TOLERANSI_MS) throw new Galat('Waktu permintaan di luar toleransi');
    if (TULIS[req.fn]) return tulis(aktor, req.fn, req.args, permintaan, ttd);
    if (BACA[req.fn]) return BACA[req.fn](aktor, req.args);
    throw new Galat(`Fungsi ${req.fn} tidak dikenal`);
}

async function main() {
    await muatAktor();
    const server = https.createServer(
        { key: fs.readFileSync(path.join(DIR, 'kunci', 'tls.key')), cert: fs.readFileSync(path.join(DIR, 'kunci', 'tls.crt')), keepAliveTimeout: 65000 },
        (rq, rs) => {
            let badan = '';
            rq.on('data', (d) => (badan += d));
            rq.on('end', async () => {
                let kode = 200;
                let isi;
                try {
                    isi = { ok: true, hasil: await proses(badan) };
                } catch (e) {
                    kode = e instanceof Galat ? 400 : 500;
                    isi = { ok: false, galat: e.message };
                }
                const keluar = JSON.stringify(isi);
                rs.writeHead(kode, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(keluar) });
                rs.end(keluar);
            });
        }
    );
    server.listen(PORT, '127.0.0.1', () => console.log(`baseline-pg siap di https://127.0.0.1:${PORT} (${AKTOR.size} aktor${POLOS ? ', mode POLOS' : ''})`));
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
