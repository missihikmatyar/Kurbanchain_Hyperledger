'use strict';
// Seeds one demonstration qurban (synthetic data) through the full flow for the public-page screenshots.
const crypto = require('crypto');
const BASE = 'http://localhost:3000';
const P = 'DEMO-SINTETIS-1448', K = 'DEMO-K001', H = 'DEMO-KAMBING01';
async function panggil(metode, url, body, tipe = 'application/json') {
    const res = await fetch(BASE + url, { method: metode, headers: body ? { 'content-type': tipe } : {},
        body: body ? (tipe === 'application/json' ? JSON.stringify(body) : body) : undefined });
    const t = await res.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
    if (!res.ok) throw new Error(`${url}: ${res.status} ${t}`);
    return j;
}
const tx = (peran, fn, args) => panggil('POST', '/api/tx', { peran, fn, args });
const step = async (n, f) => { const r = await f(); console.log('ok', n); return r; };
(async () => {
    const bukti = await step('bukti', () => panggil('POST', '/api/berkas', crypto.randomBytes(256), 'image/png'));
    const mulai = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const akhir = new Date(Date.now() + 3 * 86400 * 1000).toISOString();
    await step('buatProgram', () => tx('lembaga', 'buatProgram', [P, 'Program demo (data sintetis)', 1448, mulai, akhir, 1, '']));
    await step('catatAkad', () => panggil('POST', '/api/akad', { id: K, programId: P, kontak: '081299990000', jenisHewan: 'kambing', porsi: 1, nominal: 3500000 }));
    await step('konfirmasiPembayaran', () => tx('lembaga', 'konfirmasiPembayaran', [K, bukti.sha256]));
    await step('daftarkanHewan', () => tx('peternak', 'daftarkanHewan', [H, P, 'kambing', 15, 34]));
    await step('catatPemeriksaan', () => tx('pemeriksa', 'catatPemeriksaan', [H, 'true', '', bukti.sha256]));
    await step('tetapkanHewan', () => tx('lembaga', 'tetapkanHewan', [K, H]));
    await step('catatPenyembelihan', () => tx('rph', 'catatPenyembelihan', [H, 'RPH Kota Tasikmalaya', 'Juru sembelih bersertifikat', bukti.sha256, bukti.uri]));
    await step('sahkanPenyembelihan', () => tx('pengawas', 'sahkanPenyembelihan', [H, 'true', '']));
    await step('buatPaket', () => tx('panitia', 'buatPaket', [H, 2, 900, 'Kecamatan Cihideung']));
    await step('terima P001', () => panggil('POST', '/api/penerimaan', { paketId: `${H}-P001`, programId: P, nik: '3278000000000001', lokasi: 'Rumah mustahik, RT 03' }));
    await step('terima P002', () => panggil('POST', '/api/penerimaan', { paketId: `${H}-P002`, programId: P, nik: '3278000000000002', lokasi: 'Rumah mustahik, RT 05' }));
    const v = await panggil('GET', `/api/kueri/verifikasiPaket?peran=publik&args=${encodeURIComponent(JSON.stringify([`${H}-P001`]))}`);
    const vr = await panggil('GET', `/api/kueri/verifikasiPaket?peran=panitia&args=${encodeURIComponent(JSON.stringify([`${H}-P001`]))}`);
    console.log('publik:', JSON.stringify(v).slice(0, 600));
    console.log('panitia diterimaPada:', JSON.stringify(vr).match(/"diterimaPada":"[^"]*"/)?.[0], JSON.stringify(vr).match(/"lokasiPenerimaan":[^,]*/)?.[0]);
})().catch((e) => { console.error('GAGAL', e.message); process.exit(1); });
