'use strict';

/* Klien bersama untuk baseline PostgreSQL: menandatangani permintaan dengan kunci aktor dan mengirimkannya. */

const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

const DIR_KUNCI = path.join(__dirname, 'kunci');
const AKTOR = { lembaga: 'lembaga1', panitia: 'panitia1', peternak: 'peternak1' };
const KUNCI = {};

function kunciPrivat(nama) {
    if (!KUNCI[nama]) KUNCI[nama] = crypto.createPrivateKey(fs.readFileSync(path.join(DIR_KUNCI, `${nama}.key`)));
    return KUNCI[nama];
}

/** Permintaan kanonik yang ditandatangani: {aktor, fn, args, waktu, nonce}. */
function tandatangani(peran, fn, args, waktu = Date.now()) {
    const aktor = AKTOR[peran] || peran;
    const permintaan = JSON.stringify({ aktor, fn, args: args.map(String), waktu, nonce: crypto.randomBytes(12).toString('hex') });
    const tandaTangan = crypto.sign('sha256', Buffer.from(permintaan), kunciPrivat(aktor)).toString('base64');
    return JSON.stringify({ permintaan, tandaTangan });
}

function buatAgen(maksSoket = 64) {
    return new https.Agent({ keepAlive: true, maxSockets: maksSoket, ca: fs.readFileSync(path.join(DIR_KUNCI, 'tls.crt')) });
}

const PORT = Number(process.env.BASELINE_PORT || 8443);

/** Mengirim badan yang sudah ditandatangani; resolve {ok, kode, isi}, tidak pernah reject kecuali galat jaringan/timeout. */
function kirimMentah(agen, badan, timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
        const rq = https.request(
            { host: '127.0.0.1', port: PORT, method: 'POST', path: '/', agent: agen, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(badan) } },
            (rs) => {
                let data = '';
                rs.setEncoding('utf8');
                rs.on('data', (d) => (data += d));
                rs.on('end', () => {
                    let isi;
                    try {
                        isi = JSON.parse(data);
                    } catch (e) {
                        isi = { ok: false, galat: data };
                    }
                    resolve({ ok: rs.statusCode === 200 && isi.ok, kode: rs.statusCode, isi });
                });
            }
        );
        rq.setTimeout(timeoutMs, () => rq.destroy(new Error('timeout')));
        rq.on('error', reject);
        rq.end(badan);
    });
}

const kirim = (agen, peran, fn, args) => kirimMentah(agen, tandatangani(peran, fn, args));

async function kirimWajib(agen, peran, fn, args) {
    const r = await kirim(agen, peran, fn, args);
    if (!r.ok) throw new Error(`Persiapan gagal pada ${fn}(${args.join(', ')}): ${r.isi.galat}`);
    return r.isi.hasil;
}

const hexAcak = () => crypto.randomBytes(32).toString('hex');

module.exports = { AKTOR, tandatangani, buatAgen, kirimMentah, kirim, kirimWajib, hexAcak, DIR_KUNCI };
