'use strict';

/*
 * Uji biaya dan daya deteksi manipulasi pada baseline PostgreSQL (revisi JOIV, Reviewer B poin 10).
 *
 * Audit penuh = (1) menghitung ulang rantai hash log, (2) memverifikasi tanda tangan aktor setiap
 * entri, (3) menurunkan ulang state dari log dan membandingkannya dengan tabel. Waktu tiap tahap
 * diukur pada log hasil benchmark (3 kali). Lalu enam skenario manipulasi oleh operator basis data
 * (yang memegang hak tulis penuh atas tabel dan log, tetapi tidak memegang kunci privat aktor)
 * dijalankan di dalam transaksi yang di-ROLLBACK, dan dicatat tahap audit mana yang mendeteksinya.
 * Dua skenario terakhir (replay dan permintaan kedaluwarsa) dikirim lewat server.
 *
 *   PGHOST=/tmp PGPORT=5433 PGUSER=postgres PGDATABASE=kurban node uji-manipulasi.js keluaran.json
 */

const fs = require('fs');
const crypto = require('crypto');
const { performance } = require('perf_hooks');
const { Client } = require('pg');
const klien = require('./klien');

const NOL = Buffer.alloc(32);
const BATCH = 5000;

// ---------------------------------------------------------------- audit
async function audit(db, { tandaTangan = true, replay = true, jangkar = null } = {}) {
    const t0 = performance.now();
    const kunci = new Map((await db.query('SELECT nama, kunci_publik FROM aktor')).rows.map((r) => [r.nama, crypto.createPublicKey(r.kunci_publik)]));
    const temuan = [];
    const model = { program: new Map(), hewan: new Map(), akad: new Map(), paket: new Map(), penerima: new Map(), paketPerHewan: new Map(), paketProgram: new Map() };
    let sebelum = NOL;
    let seqHarap = 1;
    let n = 0;
    let msBaca = 0;
    let msHash = 0;
    let msTtd = 0;
    let msReplay = 0;
    for (;;) {
        let t = performance.now();
        const { rows } = await db.query(
            'SELECT seq, aktor, permintaan, tanda_tangan, hash_sebelum, hash FROM log WHERE seq >= $1 ORDER BY seq LIMIT $2',
            [seqHarap, BATCH]
        );
        msBaca += performance.now() - t;
        if (rows.length === 0) break;
        for (const e of rows) {
            const seq = Number(e.seq);
            t = performance.now();
            if (seq !== seqHarap) temuan.push({ tahap: 'rantai', seq, pesan: `nomor urut melompat dari ${seqHarap}` });
            if (!e.hash_sebelum.equals(sebelum)) temuan.push({ tahap: 'rantai', seq, pesan: 'hash_sebelum tidak cocok' });
            const h = crypto.createHash('sha256').update(sebelum).update(e.permintaan).update(e.tanda_tangan).digest();
            if (!h.equals(e.hash)) temuan.push({ tahap: 'rantai', seq, pesan: 'hash entri tidak cocok' });
            if (jangkar && jangkar.seq === seq && !h.equals(jangkar.hash)) temuan.push({ tahap: 'jangkar', seq, pesan: 'hash berbeda dengan jangkar eksternal' });
            sebelum = h;
            msHash += performance.now() - t;
            if (tandaTangan) {
                t = performance.now();
                const k = kunci.get(e.aktor);
                const req = JSON.parse(e.permintaan);
                if (!k || req.aktor !== e.aktor || !crypto.verify('sha256', Buffer.from(e.permintaan), k, e.tanda_tangan)) {
                    temuan.push({ tahap: 'tanda tangan', seq, pesan: 'tanda tangan aktor tidak sah' });
                }
                msTtd += performance.now() - t;
            }
            if (replay) {
                t = performance.now();
                terapkan(model, JSON.parse(e.permintaan));
                msReplay += performance.now() - t;
            }
            seqHarap = seq + 1;
            n += 1;
        }
    }
    const kepala = (await db.query('SELECT seq, hash FROM kepala WHERE id = 1')).rows[0];
    if (Number(kepala.seq) !== n || !kepala.hash.equals(sebelum)) temuan.push({ tahap: 'rantai', seq: Number(kepala.seq), pesan: 'kepala tidak cocok dengan ujung log' });
    if (jangkar && jangkar.seq > n) temuan.push({ tahap: 'jangkar', seq: jangkar.seq, pesan: 'log lebih pendek dari jangkar eksternal' });
    let msBanding = 0;
    if (replay) {
        const t = performance.now();
        await bandingkan(db, model, temuan);
        msBanding = performance.now() - t;
    }
    return { entri: n, ms: performance.now() - t0, msBaca, msHash, msTtd, msReplay, msBanding, temuan };
}

function terapkan(m, { fn, args }) {
    switch (fn) {
        case 'buatProgram':
            m.program.set(args[0], { maks: Number(args[3]) || 1 });
            break;
        case 'daftarkanHewan':
            m.hewan.set(args[0], { terisi: 0, program: args[1] });
            m.paketPerHewan.set(args[0], 0);
            break;
        case 'catatAkad':
            m.akad.set(args[0], `${args[1]}|${args[2]}|${args[3]}|${Number(args[4])}|${Number(args[5])}|AKAD|`);
            break;
        case 'tetapkanHewan': {
            const [prog, ref, jenis, porsi, nominal] = m.akad.get(args[0]).split('|');
            m.akad.set(args[0], `${prog}|${ref}|${jenis}|${porsi}|${nominal}|DITETAPKAN|${args[1]}`);
            m.hewan.get(args[1]).terisi += Number(porsi);
            break;
        }
        case 'buatPaket': {
            const awal = m.paketPerHewan.get(args[0]);
            const program = m.hewan.get(args[0]).program;
            for (let i = awal + 1; i <= awal + Number(args[1]); i++) {
                const id = `${args[0]}-P${String(i).padStart(3, '0')}`;
                m.paket.set(id, 'SIAP|');
                m.paketProgram.set(id, program);
            }
            m.paketPerHewan.set(args[0], awal + Number(args[1]));
            break;
        }
        case 'catatPenerimaan': {
            m.paket.set(args[0], `DITERIMA|${args[1]}`);
            const k = `${m.paketProgram.get(args[0])}|${args[1]}`;
            m.penerima.set(k, (m.penerima.get(k) || 0) + 1);
            break;
        }
        default:
            throw new Error(`fungsi ${fn} tidak dikenal dalam log`);
    }
}

async function bandingkan(db, m, temuan) {
    const cek = async (tabel, sql, kunciBaris, nilaiBaris, peta) => {
        const ada = new Set();
        let beda = 0;
        let contoh = null;
        const { rows } = await db.query(sql);
        for (const r of rows) {
            const k = kunciBaris(r);
            ada.add(k);
            const v = nilaiBaris(r);
            if (peta.get(k) !== v) {
                beda += 1;
                contoh = contoh || k;
            }
        }
        for (const k of peta.keys()) {
            if (!ada.has(k)) {
                beda += 1;
                contoh = contoh || k;
            }
        }
        if (beda) temuan.push({ tahap: 'replay state', seq: null, pesan: `${beda} baris ${tabel} tidak sesuai log (mis. ${contoh})` });
    };
    await cek('akad', 'SELECT id, program_id, pekurban_ref, jenis, porsi, nominal, status, hewan_id FROM akad', (r) => r.id,
        (r) => `${r.program_id}|${r.pekurban_ref}|${r.jenis}|${r.porsi}|${r.nominal}|${r.status}|${r.hewan_id || ''}`, m.akad);
    await cek('paket', 'SELECT id, status, penerima_key FROM paket', (r) => r.id, (r) => `${r.status}|${r.penerima_key || ''}`, m.paket);
    await cek('penerima', 'SELECT program_id, penerima_key, jumlah FROM penerima', (r) => `${r.program_id}|${r.penerima_key}`, (r) => r.jumlah, m.penerima);
    const hewan = new Map([...m.hewan].map(([k, v]) => [k, v.terisi]));
    await cek('hewan', 'SELECT id, terisi FROM hewan', (r) => r.id, (r) => r.terisi, hewan);
    const program = new Map([...m.program].map(([k, v]) => [k, v.maks]));
    await cek('program', 'SELECT id, maks_paket FROM program', (r) => r.id, (r) => r.maks_paket, program);
}

// ---------------------------------------------------------------- manipulasi
async function hashUlangDari(db, seqAwal) {
    // Operator menghitung ulang hash dari seqAwal sampai ujung log, lalu memperbarui kepala.
    let sebelum = seqAwal > 1 ? (await db.query('SELECT hash FROM log WHERE seq = $1', [seqAwal - 1])).rows[0].hash : NOL;
    const { rows } = await db.query('SELECT seq, permintaan, tanda_tangan FROM log WHERE seq >= $1 ORDER BY seq', [seqAwal]);
    for (const e of rows) {
        const h = crypto.createHash('sha256').update(sebelum).update(e.permintaan).update(e.tanda_tangan).digest();
        await db.query('UPDATE log SET hash_sebelum = $2, hash = $3 WHERE seq = $1', [e.seq, sebelum, h]);
        sebelum = h;
    }
    const seqAkhir = rows.length ? Number(rows[rows.length - 1].seq) : seqAwal - 1;
    await db.query('UPDATE kepala SET seq = $1, hash = $2 WHERE id = 1', [seqAkhir, sebelum]);
    return rows.length;
}

async function entriPenerimaanTerakhir(db, mundur) {
    const { rows } = await db.query(
        "SELECT seq, permintaan FROM log WHERE permintaan LIKE '%\"fn\":\"catatPenerimaan\"%' ORDER BY seq DESC OFFSET $1 LIMIT 1",
        [mundur]
    );
    return { seq: Number(rows[0].seq), req: JSON.parse(rows[0].permintaan) };
}

const SKENARIO = [
    {
        kode: 'M1',
        nama: 'Ubah state langsung: paket belum diterima ditandai DITERIMA (tanpa entri log)',
        async lakukan(db) {
            const p = (await db.query("SELECT id FROM paket WHERE status = 'SIAP' LIMIT 1")).rows[0];
            await db.query("UPDATE paket SET status = 'DITERIMA', penerima_key = $2 WHERE id = $1", [p.id, 'f'.repeat(64)]);
            return { target: p.id };
        },
    },
    {
        kode: 'M2',
        nama: 'Ubah isi entri log (kunci penerima) tanpa menghitung ulang hash',
        async lakukan(db) {
            const e = await entriPenerimaanTerakhir(db, 500);
            const palsu = JSON.stringify({ ...e.req, args: [e.req.args[0], 'e'.repeat(64), e.req.args[2]] });
            await db.query('UPDATE log SET permintaan = $2 WHERE seq = $1', [e.seq, palsu]);
            await db.query('UPDATE paket SET penerima_key = $2 WHERE id = $1', [e.req.args[0], 'e'.repeat(64)]);
            return { seq: e.seq };
        },
    },
    {
        kode: 'M3',
        nama: 'Ubah isi entri log lalu menghitung ulang rantai hash dan kepala',
        async lakukan(db) {
            const e = await entriPenerimaanTerakhir(db, 500);
            const palsu = JSON.stringify({ ...e.req, args: [e.req.args[0], 'e'.repeat(64), e.req.args[2]] });
            await db.query('UPDATE log SET permintaan = $2 WHERE seq = $1', [e.seq, palsu]);
            await db.query('UPDATE paket SET penerima_key = $2 WHERE id = $1', [e.req.args[0], 'e'.repeat(64)]);
            await db.query('UPDATE penerima SET penerima_key = $2 WHERE penerima_key = $1', [e.req.args[1], 'e'.repeat(64)]);
            return { seq: e.seq, dihashUlang: await hashUlangDari(db, e.seq) };
        },
    },
    {
        kode: 'M4',
        nama: 'Sisipkan entri palsu (penerimaan fiktif) dengan tanda tangan karangan, rantai dan state disesuaikan',
        async lakukan(db) {
            const p = (await db.query("SELECT id, program_id FROM paket WHERE status = 'SIAP' LIMIT 1")).rows[0];
            const kunciPenerima = 'd'.repeat(64);
            const permintaan = JSON.stringify({ aktor: 'panitia1', fn: 'catatPenerimaan', args: [p.id, kunciPenerima, 'fiktif'], waktu: Date.now(), nonce: 'palsu' });
            const ttd = crypto.randomBytes(71);
            const k = (await db.query('SELECT seq, hash FROM kepala WHERE id = 1')).rows[0];
            const h = crypto.createHash('sha256').update(k.hash).update(permintaan).update(ttd).digest();
            await db.query('INSERT INTO log(seq, aktor, permintaan, tanda_tangan, hash_sebelum, hash) VALUES ($1, $2, $3, $4, $5, $6)', [Number(k.seq) + 1, 'panitia1', permintaan, ttd, k.hash, h]);
            await db.query('UPDATE kepala SET seq = $1, hash = $2 WHERE id = 1', [Number(k.seq) + 1, h]);
            await db.query("UPDATE paket SET status = 'DITERIMA', penerima_key = $2 WHERE id = $1", [p.id, kunciPenerima]);
            await db.query('INSERT INTO penerima VALUES ($1, $2, 1)', [p.program_id, kunciPenerima]);
            return { target: p.id };
        },
    },
    {
        kode: 'M5',
        nama: 'Hapus satu penerimaan sah (entri log + efek state), nomor urut dan rantai hash dihitung ulang',
        jangkar: true,
        async lakukan(db) {
            const e = await entriPenerimaanTerakhir(db, 500);
            const [paketId, kunciPenerima] = e.req.args;
            const prog = (await db.query('SELECT program_id FROM paket WHERE id = $1', [paketId])).rows[0].program_id;
            await db.query('DELETE FROM log WHERE seq = $1', [e.seq]);
            const { rows } = await db.query('SELECT seq FROM log WHERE seq > $1 ORDER BY seq', [e.seq]);
            for (const r of rows) await db.query('UPDATE log SET seq = seq - 1 WHERE seq = $1', [r.seq]);
            await db.query("UPDATE paket SET status = 'SIAP', penerima_key = NULL, lokasi = NULL, diterima = NULL WHERE id = $1", [paketId]);
            await db.query('DELETE FROM penerima WHERE program_id = $1 AND penerima_key = $2', [prog, kunciPenerima]);
            return { seq: e.seq, dihashUlang: await hashUlangDari(db, e.seq) };
        },
    },
];

async function ujiServer() {
    // M6 replay dan M7 permintaan kedaluwarsa, dikirim ke server yang sedang berjalan.
    const agen = klien.buatAgen(4);
    const pref = `MAN${Date.now().toString(36)}`;
    const awal = new Date(Date.now() - 3600e3).toISOString();
    const akhir = new Date(Date.now() + 86400e3).toISOString();
    await klien.kirimWajib(agen, 'lembaga', 'buatProgram', [`${pref}-P`, awal, akhir, 1]);
    await klien.kirimWajib(agen, 'peternak', 'daftarkanHewan', [`${pref}-H`, `${pref}-P`, 'kambing']);
    // buatPaket sengaja dipilih: aturan bisnisnya menerima permintaan kedua (menambah paket),
    // sehingga penolakan replay murni berasal dari indeks unik log, bukan dari aturan bisnis.
    const badan = klien.tandatangani('panitia', 'buatPaket', [`${pref}-H`, 1, 1000]);
    const pertama = await klien.kirimMentah(agen, badan);
    const ulang = await klien.kirimMentah(agen, badan);
    const basi = await klien.kirimMentah(agen, klien.tandatangani('lembaga', 'catatAkad', [`${pref}-K2`, `${pref}-P`, klien.hexAcak(), 'sapi', 1, 3000000], Date.now() - 10 * 60e3));
    const ttdLain = JSON.parse(klien.tandatangani('panitia', 'catatAkad', [`${pref}-K3`, `${pref}-P`, klien.hexAcak(), 'sapi', 1, 3000000]));
    const req = JSON.parse(ttdLain.permintaan);
    req.aktor = 'lembaga1';
    const nyamar = await klien.kirimMentah(agen, JSON.stringify({ permintaan: JSON.stringify(req), tandaTangan: ttdLain.tandaTangan }));
    agen.destroy();
    return [
        { kode: 'M6', nama: 'Replay permintaan bertanda tangan yang sama', sah: pertama.ok, ditolak: !ulang.ok, pesan: ulang.isi.galat },
        { kode: 'M7', nama: 'Permintaan dengan waktu 10 menit lalu (di luar toleransi 300 s)', ditolak: !basi.ok, pesan: basi.isi.galat },
        { kode: 'M8', nama: 'Klaim identitas aktor lain (panitia menandatangani sebagai lembaga)', ditolak: !nyamar.ok, pesan: nyamar.isi.galat },
    ];
}

async function main() {
    const keluaran = process.argv[2] || 'manipulasi.json';
    const db = new Client();
    await db.connect();
    const hasil = { waktu: new Date().toISOString(), biayaAudit: [], skenario: [], server: [] };

    // Biaya audit pada log utuh (3 kali per konfigurasi).
    const konfigurasi = [
        ['rantai hash saja', { tandaTangan: false, replay: false }],
        ['rantai + tanda tangan', { tandaTangan: true, replay: false }],
        ['rantai + tanda tangan + replay state', { tandaTangan: true, replay: true }],
    ];
    for (const [nama, opsi] of konfigurasi) {
        for (let u = 1; u <= 3; u++) {
            const a = await audit(db, opsi);
            hasil.biayaAudit.push({ konfigurasi: nama, ulangan: u, entri: a.entri, ms: a.ms, msBaca: a.msBaca, msHash: a.msHash, msTtd: a.msTtd, msReplay: a.msReplay, msBanding: a.msBanding, temuan: a.temuan.length });
            console.log(`${nama} #${u}: ${a.entri} entri, ${(a.ms / 1000).toFixed(2)} s (${((a.ms * 1000) / a.entri).toFixed(1)} µs/entri), temuan ${a.temuan.length}`);
        }
    }

    // Jangkar eksternal: hash kepala yang dipublikasikan/diserahkan ke pihak luar sebelum manipulasi.
    const kepala = (await db.query('SELECT seq, hash FROM kepala WHERE id = 1')).rows[0];
    const jangkar = { seq: Number(kepala.seq), hash: kepala.hash };

    for (const s of SKENARIO) {
        await db.query('BEGIN');
        let detail;
        let a;
        let aj = null;
        try {
            detail = await s.lakukan(db);
            a = await audit(db, { tandaTangan: true, replay: true });
            if (s.jangkar) aj = await audit(db, { tandaTangan: true, replay: true, jangkar });
        } finally {
            await db.query('ROLLBACK');
        }
        const tahap = (temuan) => [...new Set(temuan.map((t) => t.tahap))];
        const r = {
            kode: s.kode,
            nama: s.nama,
            detail,
            terdeteksi: a.temuan.length > 0,
            tahapPendeteksi: tahap(a.temuan),
            contohTemuan: a.temuan.slice(0, 3),
            denganJangkar: aj ? { terdeteksi: aj.temuan.length > 0, tahapPendeteksi: tahap(aj.temuan), contohTemuan: aj.temuan.slice(0, 3) } : null,
        };
        hasil.skenario.push(r);
        console.log(`${s.kode} ${s.nama}: terdeteksi=${r.terdeteksi} [${r.tahapPendeteksi.join(', ')}]` + (aj ? `; dengan jangkar=${r.denganJangkar.terdeteksi} [${r.denganJangkar.tahapPendeteksi.join(', ')}]` : ''));
    }
    const bersih = await audit(db, { tandaTangan: true, replay: true });
    hasil.auditAkhirBersih = bersih.temuan.length === 0;
    console.log(`Audit setelah ROLLBACK: ${bersih.temuan.length} temuan`);
    await db.end();

    hasil.server = await ujiServer();
    for (const r of hasil.server) console.log(`${r.kode} ${r.nama}: ditolak=${r.ditolak} (${r.pesan})`);
    fs.writeFileSync(keluaran, JSON.stringify(hasil, null, 1));
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});
