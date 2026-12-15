'use strict';

/*
 * Klien SATU organisasi untuk uji keamanan (dipanggil oleh uji-keamanan.js lewat
 * child_process.fork). Setiap proses hanya membaca kunci dan sertifikat organisasinya
 * sendiri (users/*@orgN.example.com) dan terhubung ke peer organisasinya sendiri, meniru
 * penerapan di mana tiap organisasi menjalankan aplikasinya sendiri dengan kunci yang
 * dipegangnya sendiri.
 *
 * Perintah (lewat IPC): { id, identitas, mode: 'submit'|'evaluate', fn, args,
 *   endorsingOrganizations?, geserMs?, ulangKirim? }
 *   geserMs     menggeser timestamp proposal (klien curang); jam proses lain tidak diubah.
 *   ulangKirim  mengirim ulang amplop transaksi yang sama persis setelah commit (replay).
 *
 *   ORG=1 TEST_NETWORK_DIR=... node klien-org.js
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createRequire } = require('module');

const ROOT = path.resolve(__dirname, '..', '..');
const req = createRequire(path.join(ROOT, 'app', 'package.json'));
const grpc = req('@grpc/grpc-js');
const { connect, hash, signers } = req('@hyperledger/fabric-gateway');
const protos = req('@hyperledger/fabric-protos');

const ORG = Number(process.env.ORG);
const TN = process.env.TEST_NETWORK_DIR;
const PORT = { 1: 7051, 2: 9051, 3: 11051 }[ORG];
const DOMAIN = `org${ORG}.example.com`;
const ORG_DIR = path.join(TN, 'organizations', 'peerOrganizations', DOMAIN);
const MSP = `Org${ORG}MSP`;
const KANAL = 'kurbanchannel';
const utf8 = new TextDecoder();
const KODE = Object.fromEntries(Object.entries(protos.peer.TxValidationCode).map(([k, v]) => [v, k]));

// Hanya identitas organisasi ini yang dimuat.
const IDENTITAS = {};
for (const d of fs.readdirSync(path.join(ORG_DIR, 'users'))) {
    const mspDir = path.join(ORG_DIR, 'users', d, 'msp');
    const certDir = path.join(mspDir, 'signcerts');
    const keyDir = path.join(mspDir, 'keystore');
    const cert = fs.existsSync(path.join(certDir, 'cert.pem')) ? 'cert.pem' : fs.readdirSync(certDir)[0];
    IDENTITAS[d.split('@')[0]] = {
        cert: fs.readFileSync(path.join(certDir, cert)),
        key: fs.readFileSync(path.join(keyDir, fs.readdirSync(keyDir)[0])),
    };
}

const tls = grpc.credentials.createSsl(fs.readFileSync(path.join(ORG_DIR, 'peers', `peer0.${DOMAIN}`, 'tls', 'ca.crt')));
const klien = new grpc.Client(`localhost:${PORT}`, tls, { 'grpc.ssl_target_name_override': `peer0.${DOMAIN}` });
const gateways = new Map();

function jaringan(nama) {
    if (!IDENTITAS[nama]) {
        throw new Error(`Identitas ${nama} tidak dimiliki ${MSP} (klien ini hanya memegang: ${Object.keys(IDENTITAS).join(', ')})`);
    }
    if (!gateways.has(nama)) {
        const gw = connect({
            client: klien,
            identity: { mspId: MSP, credentials: IDENTITAS[nama].cert },
            signer: signers.newPrivateKeySigner(crypto.createPrivateKey(IDENTITAS[nama].key)),
            hash: hash.sha256,
            evaluateOptions: () => ({ deadline: Date.now() + 15000 }),
            endorseOptions: () => ({ deadline: Date.now() + 30000 }),
            submitOptions: () => ({ deadline: Date.now() + 15000 }),
            commitStatusOptions: () => ({ deadline: Date.now() + 60000 }),
        });
        gateways.set(nama, gw.getNetwork(KANAL));
    }
    return gateways.get(nama);
}

/**
 * Menjalankan fn dengan `new Date()` tanpa argumen bergeser geserMs. fabric-gateway mengisi
 * timestamp proposal dengan Timestamp.fromDate(new Date()); Date.now() (dipakai untuk deadline
 * gRPC) dan jam sistem tidak diubah, sehingga hanya isi proposal yang dipalsukan.
 */
function denganJamGeser(geserMs, fn) {
    if (!geserMs) {
        return fn();
    }
    const DateAsli = global.Date;
    class DateGeser extends DateAsli {
        constructor(...a) {
            if (a.length === 0) {
                super(DateAsli.now() + geserMs);
            } else {
                super(...a);
            }
        }
    }
    global.Date = DateGeser;
    try {
        return fn();
    } finally {
        global.Date = DateAsli;
    }
}

function pesanGalat(err) {
    const rincian = (err.details || []).map((d) => `${d.mspId || ''}: ${d.message}`).filter(Boolean);
    const pesan = rincian.length > 0 ? rincian.join(' | ') : err.message;
    return pesan.replace(/chaincode response \d+, /g, '').replace(/transaction returned with failure: /g, '').slice(0, 400);
}

/** Kode validasi setiap kemunculan txId di blok-blok mulai dariBlok (untuk uji replay). */
async function kodeValidasi(network, txId, dariBlok, batasMs = 15000) {
    const hasil = [];
    const blok = await network.getBlockEvents({ startBlock: BigInt(dariBlok) });
    const henti = setTimeout(() => blok.close(), batasMs);
    try {
        for await (const b of blok) {
            const filter = b.getMetadata().getMetadataList_asU8()[protos.common.BlockMetadataIndex.TRANSACTIONS_FILTER];
            b.getData().getDataList_asU8().forEach((env, i) => {
                const payload = protos.common.Payload.deserializeBinary(protos.common.Envelope.deserializeBinary(env).getPayload_asU8());
                const ch = protos.common.ChannelHeader.deserializeBinary(payload.getHeader().getChannelHeader_asU8());
                if (ch.getTxId() === txId) {
                    hasil.push({ blok: Number(b.getHeader().getNumber()), kode: KODE[filter[i]] || String(filter[i]) });
                }
            });
            if (hasil.length >= 2) {
                break;
            }
        }
    } catch (e) {
        // ditutup oleh batas waktu
    } finally {
        clearTimeout(henti);
        blok.close();
    }
    return hasil;
}

async function jalankan(m) {
    const network = jaringan(m.identitas);
    const kontrak = network.getContract('kurban');
    if (m.mode === 'evaluate') {
        try {
            return { status: 'OK', hasil: utf8.decode(await kontrak.evaluateTransaction(m.fn, ...m.args)) };
        } catch (e) {
            return { status: 'DITOLAK', pesan: pesanGalat(e) };
        }
    }
    const opsi = { arguments: m.args.map(String) };
    if (m.endorsingOrganizations) {
        opsi.endorsingOrganizations = m.endorsingOrganizations;
    }
    const proposal = denganJamGeser(m.geserMs || 0, () => kontrak.newProposal(m.fn, opsi));
    let tx;
    try {
        tx = await proposal.endorse();
    } catch (e) {
        return { status: 'DITOLAK_ENDORSEMENT', pesan: pesanGalat(e) };
    }
    let commit;
    try {
        commit = await tx.submit();
    } catch (e) {
        return { status: 'DITOLAK_ORDERER', pesan: pesanGalat(e) };
    }
    const st = await commit.getStatus();
    const out = {
        status: st.successful ? 'VALID' : KODE[st.code] || String(st.code),
        txId: tx.getTransactionId(),
        blok: Number(st.blockNumber),
    };
    if (m.ulangKirim) {
        try {
            await tx.submit();
            out.ulang = { status: 'DITERIMA_ORDERER' };
        } catch (e) {
            out.ulang = { status: 'DITOLAK', pesan: pesanGalat(e) };
        }
        out.kemunculan = await kodeValidasi(network, out.txId, out.blok);
    }
    return out;
}

process.on('message', async (m) => {
    let jawab;
    try {
        jawab = await jalankan(m);
    } catch (e) {
        jawab = { status: 'GALAT', pesan: e.message };
    }
    process.send({ id: m.id, org: MSP, ...jawab });
});
process.send({ siap: true, org: MSP, identitas: Object.keys(IDENTITAS) });
