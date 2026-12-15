'use strict';

/*
 * Uji keamanan (negatif dan adversarial) KurbanChain pada jaringan Fabric yang sedang berjalan.
 * Setiap organisasi diwakili proses klien sendiri (klien-org.js) yang hanya memegang kunci
 * organisasinya dan terhubung ke peer organisasinya sendiri.
 *
 *   TEST_NETWORK_DIR=... node uji-keamanan.js <mode> <keluaran.json>
 *
 * mode
 *   jujur   semua peer menjalankan chaincode asli: alur penuh lintas organisasi, peran palsu,
 *           endorsement kurang, penerimaan ganda, replay, timestamp mundur/maju, kredensial bocor
 *   kolusi  jaringan dinaikkan dengan CURANG_ORGS (chaincode termodifikasi di organisasi itu):
 *           pengesahan palsu dan penyembelihan bertanggal mundur yang di-endorse organisasi curang
 *   ablasi  jaringan dinaikkan dengan KURBAN_ABLASI_TANPA_CEK_WAKTU=1 (meniru versi sebelumnya)
 *
 * Variabel: POLICY_LABEL (AND2 | AND3 | OUTOF2) dan CURANG_ORGS, dicatat di keluaran untuk
 * menurunkan hasil yang diharapkan pada mode kolusi.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { fork } = require('child_process');

const TN = process.env.TEST_NETWORK_DIR;
const MODE = process.argv[2] || 'jujur';
const KELUARAN = process.argv[3] || path.join(__dirname, `uji-keamanan-${MODE}.json`);
const ORGS = Number(fs.readFileSync(path.join(TN, 'orgs'), 'utf8').trim());
const ORG_PENGAWAS = ORGS === 3 ? 3 : 1;
const POLICY_LABEL = process.env.POLICY_LABEL || (ORGS === 3 ? 'AND3' : 'AND2');
const CURANG = (process.env.CURANG_ORGS || '').split(/\s+/).filter(Boolean).map(Number);
const SFX = Date.now().toString(36).toUpperCase();
const HARI = 86400e3;
const hex = () => crypto.randomBytes(32).toString('hex');
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- klien per organisasi ---------------------------------------------------
const klien = {};
const tunggu = new Map();
let nomor = 0;

async function mulaiKlien() {
    for (let n = 1; n <= ORGS; n++) {
        const c = fork(path.join(__dirname, 'klien-org.js'), [], { env: { ...process.env, ORG: String(n) } });
        await new Promise((siap) => {
            c.on('message', (m) => {
                if (m.siap) {
                    console.log(`  klien ${m.org}: ${m.identitas.join(', ')}`);
                    siap();
                } else if (tunggu.has(m.id)) {
                    tunggu.get(m.id)(m);
                    tunggu.delete(m.id);
                }
            });
        });
        klien[n] = c;
    }
}

function kirim(org, identitas, fn, args, opsi = {}) {
    const id = ++nomor;
    return new Promise((selesai) => {
        tunggu.set(id, selesai);
        klien[org].send({ id, identitas, mode: 'submit', fn, args, ...opsi });
    });
}

function baca(org, identitas, fn, args) {
    const id = ++nomor;
    return new Promise((selesai) => {
        tunggu.set(id, selesai);
        klien[org].send({ id, identitas, mode: 'evaluate', fn, args });
    });
}

/** Transaksi persiapan: wajib VALID; dicoba ulang karena peer organisasi lain bisa tertinggal satu blok. */
async function wajib(org, identitas, fn, args) {
    let r;
    for (let coba = 1; coba <= 8; coba++) {
        r = await kirim(org, identitas, fn, args);
        if (r.status === 'VALID') {
            return r;
        }
        await tidur(1000);
    }
    throw new Error(`Persiapan gagal: ${fn}(${args.join(', ')}) -> ${r.status} ${r.pesan || ''}`);
}

// ---- catatan hasil ----------------------------------------------------------
const hasil = [];
function catat(id, skenario, harapan, r, ditolakYangBenar) {
    const status = r.status;
    let lulus;
    if (harapan === 'VALID') {
        lulus = status === 'VALID';
    } else {
        lulus = status !== 'VALID' && (!ditolakYangBenar || ditolakYangBenar.test(`${status} ${r.pesan || ''}`));
    }
    const baris = { id, skenario, harapan, status, pesan: r.pesan || null, lulus };
    if (r.ulang) baris.ulang = r.ulang;
    if (r.kemunculan) baris.kemunculan = r.kemunculan;
    hasil.push(baris);
    console.log(`${lulus ? 'LULUS' : 'GAGAL'}  ${id}  ${skenario}\n        harapan ${harapan}, hasil ${status}${r.pesan ? ': ' + r.pesan.slice(0, 160) : ''}`);
}

// ---- langkah alur -------------------------------------------------------------
async function program(id, mulaiMs, akhirMs) {
    await wajib(1, 'lembaga1', 'buatProgram', [id, `Uji keamanan ${id}`, 1448, new Date(mulaiMs).toISOString(), new Date(akhirMs).toISOString(), 1, '']);
}

async function hewanSiapSembelih(prog, h) {
    await wajib(2, 'peternak1', 'daftarkanHewan', [h, prog, 'kambing', 14, 30]);
    await wajib(2, 'pemeriksa1', 'catatPemeriksaan', [h, 'true', 'Sehat', hex()]);
    await wajib(1, 'lembaga1', 'catatAkad', [`K-${h}`, prog, hex(), 'kambing', 1, 3000000]);
    await wajib(1, 'lembaga1', 'konfirmasiPembayaran', [`K-${h}`, hex()]);
    await wajib(1, 'lembaga1', 'tetapkanHewan', [`K-${h}`, h]);
}

const argsSembelih = (h) => [h, 'RPH Kota Tasikmalaya', 'Juru sembelih bersertifikat', hex(), ''];
const pengawas = () => (ORGS === 3 ? 'pengawas1' : 'pengawas1');

async function statusHewan(h) {
    const r = await baca(ORG_PENGAWAS, pengawas(), 'lihatHewan', [h]);
    return r.status === 'OK' ? JSON.parse(r.hasil).status : `(${r.pesan})`;
}

// ---- mode jujur -------------------------------------------------------------
async function modeJujur() {
    const sekarang = Date.now();
    const P = `PK-${SFX}`; // jendela sembelih mencakup sekarang
    const PL = `PL-${SFX}`; // jendela sudah lewat: 4 sampai 2 hari lalu
    const PD = `PD-${SFX}`; // jendela akan datang: 2 sampai 4 hari lagi
    await program(P, sekarang - 3600e3, sekarang + 2 * HARI);
    await program(PL, sekarang - 4 * HARI, sekarang - 2 * HARI);
    await program(PD, sekarang + 2 * HARI, sekarang + 4 * HARI);

    // S01 alur penuh lintas organisasi
    const h1 = `H1-${SFX}`;
    await hewanSiapSembelih(P, h1);
    await wajib(2, 'rph1', 'catatPenyembelihan', argsSembelih(h1));
    const sah = await kirim(ORG_PENGAWAS, pengawas(), 'sahkanPenyembelihan', [h1, 'true', '']);
    catat('S01', `Alur penuh: penyembelihan oleh rph1@Org2, pengesahan oleh pengawas1@Org${ORG_PENGAWAS}`, 'VALID', sah);
    await wajib(1, 'panitia1', 'buatPaket', [h1, 2, 1000, 'Masjid Al-Ikhlas']);
    const kunciPenerima = hex();
    const terima = await kirim(1, 'panitia1', 'catatPenerimaan', [`${h1}-P001`, kunciPenerima, 'Kel. Kahuripan'], { ulangKirim: true });
    catat('S02', 'Penerimaan paket oleh panitia1@Org1', 'VALID', terima);
    // S03 replay amplop transaksi yang sama
    const dup = (terima.kemunculan || []).slice(1).map((k) => k.kode);
    catat(
        'S03',
        'Replay: amplop transaksi penerimaan yang sama dikirim ulang ke orderer',
        'DITOLAK',
        { status: dup.length ? dup.join(',') : `TIDAK_TERLIHAT (${JSON.stringify(terima.ulang)})`, pesan: JSON.stringify(terima.kemunculan) },
        /DUPLICATE_TXID|DITOLAK/
    );
    // S04 penerimaan ganda dengan transaksi baru
    catat('S04', 'Penerimaan ganda: paket yang sama diklaim lagi (transaksi baru, penerima lain)', 'DITOLAK',
        await kirim(1, 'panitia1', 'catatPenerimaan', [`${h1}-P001`, hex(), 'Kel. Kahuripan']), /sudah diterima/);

    // hewan kedua untuk uji peran: sudah disembelih, belum disahkan
    const h2 = `H2-${SFX}`;
    await hewanSiapSembelih(P, h2);
    await wajib(2, 'rph1', 'catatPenyembelihan', argsSembelih(h2));
    if (ORGS === 3) {
        catat('S05', 'Pengawas palsu dari CA lembaga (palsu1@Org1, atribut pengawas) mengesahkan', 'DITOLAK',
            await kirim(1, 'palsu1', 'sahkanPenyembelihan', [h2, 'true', '']), /hanya sah bila diterbitkan Org3MSP/);
        catat('S06', 'Pengawas palsu dari CA RPH (palsu2@Org2, atribut pengawas) mengesahkan', 'DITOLAK',
            await kirim(2, 'palsu2', 'sahkanPenyembelihan', [h2, 'true', '']), /hanya sah bila diterbitkan Org3MSP/);
    }
    catat('S07', 'RPH (rph1@Org2) mengesahkan penyembelihannya sendiri', 'DITOLAK',
        await kirim(2, 'rph1', 'sahkanPenyembelihan', [h2, 'true', '']), /hanya untuk peran pengawas/);
    catat('S08', 'Lembaga (lembaga1@Org1) mencatat penyembelihan', 'DITOLAK',
        await kirim(1, 'lembaga1', 'catatPenyembelihan', argsSembelih(`H3-${SFX}`)), /hanya untuk peran rph/);
    // S09 kredensial RPH bocor: penyerang bisa mencatat penyembelihan tetapi tidak bisa membuat paket tanpa pengesahan
    catat('S09', 'Kredensial rph1 bocor: paket dibuat dari hewan yang belum disahkan pengawas', 'DITOLAK',
        await kirim(1, 'panitia1', 'buatPaket', [h2, 2, 1000, 'Masjid Al-Ikhlas']), /berstatus DISEMBELIH/);
    catat('S10', 'Pengesahan atas hewan yang belum disembelih', 'DITOLAK',
        await kirim(ORG_PENGAWAS, pengawas(), 'sahkanPenyembelihan', [h1, 'true', '']), /berstatus/);

    // S11-S12 endorsement kurang dari policy
    const h4 = `H4-${SFX}`;
    await hewanSiapSembelih(P, h4);
    catat('S11', 'Penyembelihan di-endorse satu organisasi saja (Org2)', 'DITOLAK',
        await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h4), { endorsingOrganizations: ['Org2MSP'] }), /ENDORSEMENT_POLICY_FAILURE/);
    if (ORGS === 3) {
        await wajib(2, 'rph1', 'catatPenyembelihan', argsSembelih(h4));
        const r12 = await kirim(3, 'pengawas1', 'sahkanPenyembelihan', [h4, 'true', ''], { endorsingOrganizations: ['Org1MSP', 'Org2MSP'] });
        catat('S12', 'Pengesahan sah oleh pengawas1@Org3 tetapi di-endorse Org1+Org2 saja', POLICY_LABEL === 'AND3' ? 'DITOLAK' : 'VALID', r12,
            /ENDORSEMENT_POLICY_FAILURE/);
    }

    // S13-S16 timestamp
    const h5 = `H5-${SFX}`;
    await hewanSiapSembelih(PL, h5);
    catat('S13', 'Kontrol: penyembelihan jujur sesudah jendela sembelih', 'DITOLAK',
        await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h5)), /Di luar waktu penyembelihan/);
    catat('S14', 'Timestamp proposal dimundurkan 3 hari ke dalam jendela sembelih', 'DITOLAK',
        await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h5), { geserMs: -3 * HARI }), /Waktu transaksi ditolak/);
    const h6 = `H6-${SFX}`;
    await hewanSiapSembelih(PD, h6);
    catat('S15', 'Timestamp proposal dimajukan 3 hari ke dalam jendela sembelih', 'DITOLAK',
        await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h6), { geserMs: 3 * HARI }), /Waktu transaksi ditolak/);
    const h7 = `H7-${SFX}`;
    await hewanSiapSembelih(P, h7);
    catat('S16', 'Jam klien 120 s tertinggal (dalam toleransi 300 s)', 'VALID',
        await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h7), { geserMs: -120e3 }));
    catat('S17', 'Timestamp dimundurkan 10 menit (di luar toleransi 300 s)', 'DITOLAK',
        await kirim(1, 'lembaga1', 'catatAkad', [`K-X-${SFX}`, P, hex(), 'kambing', 1, 3000000], { geserMs: -600e3 }), /Waktu transaksi ditolak/);
}

// ---- mode kolusi dan ablasi -------------------------------------------------------
function harapKolusi(endorser) {
    // Lolos bila organisasi yang meng-endorse semuanya curang dan memenuhi policy.
    const semuaCurang = endorser.every((m) => CURANG.includes(Number(m.replace(/\D/g, ''))));
    const memenuhi = POLICY_LABEL === 'OUTOF2' ? endorser.length >= 2 : endorser.length === ORGS;
    return semuaCurang && memenuhi ? 'VALID' : 'DITOLAK';
}

async function modeKolusi() {
    const sekarang = Date.now();
    const P = `PK-${SFX}`;
    const PL = `PL-${SFX}`;
    await program(P, sekarang - 3600e3, sekarang + 2 * HARI);
    await program(PL, sekarang - 4 * HARI, sekarang - 2 * HARI);
    const ORG_LEMBAGA_RPH = ORGS === 3 ? ['Org1MSP', 'Org2MSP'] : ['Org1MSP', 'Org2MSP'];

    const h1 = `KH1-${SFX}`;
    await hewanSiapSembelih(P, h1);
    await wajib(2, 'rph1', 'catatPenyembelihan', argsSembelih(h1));
    if (ORGS === 3) {
        const r = await kirim(1, 'palsu1', 'sahkanPenyembelihan', [h1, 'true', ''], { endorsingOrganizations: ORG_LEMBAGA_RPH });
        catat('K01', 'Pengesahan palsu oleh palsu1@Org1, di-endorse Org1+Org2 yang menjalankan chaincode termodifikasi',
            harapKolusi(ORG_LEMBAGA_RPH), r, /ENDORSEMENT_POLICY_FAILURE|DITOLAK/);
        const r3 = await kirim(1, 'palsu1', 'sahkanPenyembelihan', [h1, 'true', ''], { endorsingOrganizations: ['Org1MSP', 'Org2MSP', 'Org3MSP'] });
        catat('K02', 'Pengesahan palsu yang sama, endorsement juga diminta dari Org3', harapKolusi(['Org1MSP', 'Org2MSP', 'Org3MSP']), r3,
            /hanya sah bila diterbitkan Org3MSP|berstatus/);
        hasil.push({ id: 'K01-status', skenario: `Status ${h1} setelah K01/K02 (dibaca dari peer Org3)`, status: await statusHewan(h1) });
    }
    const h2 = `KH2-${SFX}`;
    await hewanSiapSembelih(PL, h2);
    const r4 = await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h2), { geserMs: -3 * HARI, endorsingOrganizations: ORG_LEMBAGA_RPH });
    catat('K03', 'Penyembelihan bertanggal mundur 3 hari, di-endorse Org1+Org2 yang menjalankan chaincode termodifikasi',
        harapKolusi(ORG_LEMBAGA_RPH), r4, /ENDORSEMENT_POLICY_FAILURE|Waktu transaksi ditolak/);
    if (ORGS === 3) {
        const h3 = `KH3-${SFX}`;
        await hewanSiapSembelih(PL, h3);
        const r5 = await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h3), { geserMs: -3 * HARI, endorsingOrganizations: ['Org1MSP', 'Org2MSP', 'Org3MSP'] });
        catat('K04', 'Penyembelihan bertanggal mundur, endorsement juga diminta dari Org3', harapKolusi(['Org1MSP', 'Org2MSP', 'Org3MSP']), r5,
            /Waktu transaksi ditolak/);
    }
    hasil.push({ id: 'K03-status', skenario: `Status ${h2} setelah K03`, status: await statusHewan(h2) });
}

async function modeAblasi() {
    const sekarang = Date.now();
    const PL = `PL-${SFX}`;
    const PD = `PD-${SFX}`;
    await program(PL, sekarang - 4 * HARI, sekarang - 2 * HARI);
    await program(PD, sekarang + 2 * HARI, sekarang + 4 * HARI);
    const h1 = `AH1-${SFX}`;
    await hewanSiapSembelih(PL, h1);
    catat('A01', 'Tanpa pemeriksaan waktu: penyembelihan bertanggal mundur 3 hari ke dalam jendela', 'VALID',
        await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h1), { geserMs: -3 * HARI }));
    const h2 = `AH2-${SFX}`;
    await hewanSiapSembelih(PD, h2);
    catat('A02', 'Tanpa pemeriksaan waktu: penyembelihan bertanggal maju 3 hari ke dalam jendela', 'VALID',
        await kirim(2, 'rph1', 'catatPenyembelihan', argsSembelih(h2), { geserMs: 3 * HARI }));
    hasil.push({ id: 'A01-status', skenario: `Status ${h1} dan ${h2}`, status: `${await statusHewan(h1)}, ${await statusHewan(h2)}` });
}

(async () => {
    console.log(`Uji keamanan, mode ${MODE}, ${ORGS} organisasi, policy ${POLICY_LABEL}, chaincode termodifikasi di: ${CURANG.join(',') || '-'}`);
    await mulaiKlien();
    const t0 = Date.now();
    try {
        if (MODE === 'jujur') await modeJujur();
        else if (MODE === 'kolusi') await modeKolusi();
        else if (MODE === 'ablasi') await modeAblasi();
        else throw new Error(`Mode tidak dikenal: ${MODE}`);
    } finally {
        const ringkas = hasil.filter((h) => typeof h.lulus === 'boolean');
        const keluaran = {
            mode: MODE, organisasi: ORGS, policy: POLICY_LABEL, chaincodeTermodifikasi: CURANG,
            waktu: new Date().toISOString(), detik: Math.round((Date.now() - t0) / 1000),
            lulus: ringkas.filter((h) => h.lulus).length, jumlah: ringkas.length, hasil,
        };
        fs.writeFileSync(KELUARAN, JSON.stringify(keluaran, null, 2));
        console.log(`\n${keluaran.lulus}/${keluaran.jumlah} sesuai harapan -> ${KELUARAN}`);
        Object.values(klien).forEach((c) => c.kill());
    }
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
