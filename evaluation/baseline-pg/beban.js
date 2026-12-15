'use strict';

/*
 * Pembangkit beban untuk baseline PostgreSQL, meniru Caliper 0.6.0 yang dipakai untuk KurbanChain:
 * 2 worker (proses terpisah), kendali laju tetap open-loop (setiap worker mengirim tps/2 tanpa
 * menunggu respons), ronde 60 s, persiapan data per worker per ronde di luar jendela ukur.
 * Metrik dihitung seperti laporan Caliper:
 *   send rate          = total / (waktu kirim terakhir - waktu kirim pertama)
 *   throughput         = total / (waktu selesai terakhir - waktu kirim pertama)
 *   throughput berhasil= berhasil / (waktu selesai terakhir - waktu kirim pertama)   (Pers. 1 naskah)
 *   latensi            = selesai - dibuat (termasuk penandatanganan di klien), hanya transaksi berhasil
 *
 *   node beban.js ronde.json keluaran.json [jumlahWorker]
 */

const fs = require('fs');
const { fork } = require('child_process');
const { performance } = require('perf_hooks');
const { buatAgen, tandatangani, kirimMentah, kirimWajib, hexAcak } = require('./klien');

const JUMLAH_DITERIMA = 5;
const idPaket = (hewan, n) => `${hewan}-P${String(n).padStart(3, '0')}`;
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

// ============================== worker ==============================
async function siapkanPaket(agen, pref, jumlah) {
    const program = `${pref}-P`;
    const hewan = `${pref}-H`;
    const kurban = `${pref}-K`;
    await kirimWajib(agen, 'lembaga', 'buatProgram', [program, new Date(Date.now() - 3600e3).toISOString(), new Date(Date.now() + 2 * 86400e3).toISOString(), 1]);
    await kirimWajib(agen, 'peternak', 'daftarkanHewan', [hewan, program, 'kambing']);
    await kirimWajib(agen, 'lembaga', 'catatAkad', [kurban, program, hexAcak(), 'kambing', 1, 3500000]);
    await kirimWajib(agen, 'lembaga', 'tetapkanHewan', [kurban, hewan]);
    for (let sisa = jumlah; sisa > 0; sisa -= 1000) {
        await kirimWajib(agen, 'panitia', 'buatPaket', [hewan, Math.min(1000, sisa), 1000]);
    }
    return { program, hewan, kurban };
}

class Worker {
    constructor(indeks, total) {
        this.indeks = indeks;
        this.total = total;
        this.agen = buatAgen(Number(process.env.BEBAN_SOKET || 64));
    }

    async siapkan(ronde, nomor) {
        const pref = `B${Date.now().toString(36)}-W${this.indeks}-R${nomor}`;
        const lajuWorker = ronde.tps / this.total;
        this.n = 0;
        if (ronde.beban === 'akad') {
            this.program = `${pref}-P`;
            this.pref = pref;
            await kirimWajib(this.agen, 'lembaga', 'buatProgram', [this.program, new Date(Date.now() - 3600e3).toISOString(), new Date(Date.now() + 2 * 86400e3).toISOString(), 1]);
        } else if (ronde.beban === 'penerimaan') {
            this.maks = Math.ceil(lajuWorker * ronde.durasi * 1.05) + 20;
            this.siap = await siapkanPaket(this.agen, pref, this.maks);
        } else {
            this.jumlahPaket = 20;
            this.siap = await siapkanPaket(this.agen, pref, this.jumlahPaket);
            for (let i = 1; i <= JUMLAH_DITERIMA; i++) {
                await kirimWajib(this.agen, 'panitia', 'catatPenerimaan', [idPaket(this.siap.hewan, i), hexAcak(), '']);
            }
        }
    }

    badan(ronde) {
        this.n += 1;
        const n = this.n;
        switch (ronde.beban) {
            case 'akad': {
                const sapi = n % 4 !== 0;
                return tandatangani('lembaga', 'catatAkad', [`${this.pref}-K${n}`, this.program, hexAcak(), sapi ? 'sapi' : 'kambing', 1, sapi ? 3000000 : 3500000]);
            }
            case 'penerimaan':
                return tandatangani('panitia', 'catatPenerimaan', [idPaket(this.siap.hewan, n), hexAcak(), 'Titik benchmark']);
            case 'lacak':
                return tandatangani('lembaga', 'lacakKurban', [this.siap.kurban]);
            case 'verifikasi':
                return tandatangani('lembaga', 'verifikasiPaket', [idPaket(this.siap.hewan, 1 + (n % this.jumlahPaket))]);
            default:
                throw new Error(`beban ${ronde.beban} tidak dikenal`);
        }
    }

    async jalankan(ronde, t0Epoch) {
        const laju = ronde.tps / this.total;
        const interval = 1000 / laju;
        const total = Math.floor(laju * ronde.durasi);
        const t0 = t0Epoch - performance.timeOrigin;
        const latensi = [];
        const galat = {};
        let gagal = 0;
        let kirimPertama = Infinity;
        let kirimTerakhir = 0;
        let selesaiTerakhir = 0;
        const tertunda = [];
        const satu = async () => {
            const dibuat = performance.now();
            kirimPertama = Math.min(kirimPertama, dibuat);
            kirimTerakhir = Math.max(kirimTerakhir, dibuat);
            let ok = false;
            let pesan = '';
            try {
                const r = await kirimMentah(this.agen, this.badan(ronde));
                ok = r.ok;
                pesan = ok ? '' : String(r.isi.galat).slice(0, 120);
            } catch (e) {
                pesan = e.message;
            }
            const selesai = performance.now();
            selesaiTerakhir = Math.max(selesaiTerakhir, selesai);
            if (ok) latensi.push(selesai - dibuat);
            else {
                gagal += 1;
                galat[pesan] = (galat[pesan] || 0) + 1;
            }
        };
        let i = 0;
        await new Promise((selesai) => {
            const detak = () => {
                const kini = performance.now();
                while (i < total && t0 + i * interval <= kini) {
                    tertunda.push(satu());
                    i += 1;
                }
                if (i >= total) return selesai();
                setTimeout(detak, Math.max(0, t0 + i * interval - performance.now()));
            };
            setTimeout(detak, Math.max(0, t0 - performance.now()));
        });
        await Promise.all(tertunda);
        const keEpoch = (t) => t + performance.timeOrigin;
        return { latensi, gagal, galat, kirimPertama: keEpoch(kirimPertama), kirimTerakhir: keEpoch(kirimTerakhir), selesaiTerakhir: keEpoch(selesaiTerakhir) };
    }
}

if (process.env.BEBAN_WORKER) {
    const w = new Worker(Number(process.env.BEBAN_WORKER) - 1, Number(process.env.BEBAN_TOTAL));
    process.on('message', async (m) => {
        try {
            if (m.cmd === 'siapkan') {
                await w.siapkan(m.ronde, m.nomor);
                process.send({ cmd: 'siap' });
            } else if (m.cmd === 'mulai') {
                process.send({ cmd: 'hasil', hasil: await w.jalankan(m.ronde, m.t0) });
            } else if (m.cmd === 'selesai') {
                process.exit(0);
            }
        } catch (e) {
            process.send({ cmd: 'galat', pesan: e.stack });
        }
    });
    return;
}

// ============================== master ==============================
function persentil(urut, p) {
    if (urut.length === 0) return NaN;
    return urut[Math.min(urut.length - 1, Math.floor((p / 100) * urut.length))];
}

function tungguSemua(anak, cmd) {
    return Promise.all(anak.map((c) => new Promise((resolve, reject) => {
        const f = (m) => {
            if (m.cmd === cmd) {
                c.off('message', f);
                resolve(m);
            } else if (m.cmd === 'galat') {
                c.off('message', f);
                reject(new Error(m.pesan));
            }
        };
        c.on('message', f);
    })));
}

async function master() {
    const [berkasRonde, keluaran, jumlah = '2'] = process.argv.slice(2);
    const daftar = JSON.parse(fs.readFileSync(berkasRonde, 'utf8'));
    const nWorker = Number(jumlah);
    const anak = [];
    for (let k = 1; k <= nWorker; k++) {
        anak.push(fork(__filename, [], { env: { ...process.env, BEBAN_WORKER: String(k), BEBAN_TOTAL: String(nWorker) } }));
    }
    const hasil = [];
    console.log('| Ronde | Send rate | Throughput | Throughput berhasil | Lat. rata (s) | p95 (s) | Lat. maks (s) | Berhasil | Gagal |');
    console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (let r = 0; r < daftar.length; r++) {
        const ronde = daftar[r];
        anak.forEach((c) => c.send({ cmd: 'siapkan', ronde, nomor: r }));
        await tungguSemua(anak, 'siap');
        await tidur(1000);
        const t0 = Date.now() + 500;
        anak.forEach((c) => c.send({ cmd: 'mulai', ronde, t0 }));
        const per = (await tungguSemua(anak, 'hasil')).map((m) => m.hasil);
        const lat = per.flatMap((h) => h.latensi).sort((a, b) => a - b);
        const gagal = per.reduce((s, h) => s + h.gagal, 0);
        const galat = {};
        per.forEach((h) => Object.entries(h.galat).forEach(([k, v]) => (galat[k] = (galat[k] || 0) + v)));
        const awal = Math.min(...per.map((h) => h.kirimPertama));
        const kirimAkhir = Math.max(...per.map((h) => h.kirimTerakhir));
        const akhir = Math.max(...per.map((h) => h.selesaiTerakhir));
        const totalTx = lat.length + gagal;
        const ring = {
            ronde: ronde.label,
            beban: ronde.beban,
            target: ronde.tps,
            durasi: ronde.durasi,
            berhasil: lat.length,
            gagal,
            sendRate: totalTx / ((kirimAkhir - awal) / 1000),
            throughput: totalTx / ((akhir - awal) / 1000),
            throughputBerhasil: lat.length / ((akhir - awal) / 1000),
            latRata: lat.reduce((s, x) => s + x, 0) / Math.max(1, lat.length) / 1000,
            latMin: (lat[0] || NaN) / 1000,
            latP50: persentil(lat, 50) / 1000,
            latP95: persentil(lat, 95) / 1000,
            latP99: persentil(lat, 99) / 1000,
            latMaks: (lat[lat.length - 1] || NaN) / 1000,
            awal: awal / 1000,
            akhir: akhir / 1000,
            galat,
        };
        hasil.push(ring);
        fs.writeFileSync(keluaran, JSON.stringify(hasil, null, 1));
        const f = (x, d = 1) => x.toFixed(d);
        console.log(`| ${ring.ronde} | ${f(ring.sendRate)} | ${f(ring.throughput)} | ${f(ring.throughputBerhasil)} | ${f(ring.latRata, 3)} | ${f(ring.latP95, 3)} | ${f(ring.latMaks, 3)} | ${ring.berhasil} | ${ring.gagal} |`);
        if (gagal) console.log(`   galat: ${JSON.stringify(galat)}`);
        await tidur(2000);
    }
    anak.forEach((c) => c.send({ cmd: 'selesai' }));
}

master().catch((e) => {
    console.error(e);
    process.exit(1);
});
