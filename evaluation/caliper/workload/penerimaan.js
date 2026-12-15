'use strict';

/*
 * Ronde tulis: pencatatan paket diterima mustahik (beban puncak hari distribusi).
 * Setiap worker menyiapkan paketnya sendiri; semua paket berasal dari satu hewan
 * per worker sehingga ronde ini sekaligus menguji bahwa penerimaan paralel dari
 * hewan yang sama tidak menimbulkan MVCC conflict.
 *
 * Argumen ronde: paketPerWorker >= txNumber / jumlah worker.
 *   modeKunci  'acak' (bawaan: kunci penerima heksadesimal acak, seperti v1/v2),
 *              'global' (HMAC NIK sintetis dengan satu kunci lembaga, perilaku aplikasi v1.0), atau
 *              'program' (HKDF kunci per program lalu HMAC, diturunkan ulang setiap transaksi
 *              tanpa cache = biaya terburuk). Kode turunan kunci sama dengan app/src/kripto.js.
 */

const { WorkloadModuleBase } = require('@hyperledger/caliper-core');
const { permintaan, hexAcak, awalan, siapkanPaket, idPaket, kunciPenerimaUji } = require('./helper');

class Penerimaan extends WorkloadModuleBase {
    async initializeWorkloadModule(workerIndex, totalWorkers, roundIndex, roundArguments, sutAdapter, sutContext) {
        await super.initializeWorkloadModule(workerIndex, totalWorkers, roundIndex, roundArguments, sutAdapter, sutContext);
        this.maks = Number(roundArguments.paketPerWorker || 500);
        this.modeKunci = roundArguments.modeKunci || 'acak';
        this.nikAwal = 3200000000000000 + workerIndex * 1e13 + roundIndex * 1e9;
        const siap = await siapkanPaket(sutAdapter, awalan(workerIndex, roundIndex), this.maks);
        this.hewan = siap.hewan;
        this.program = siap.program;
        this.n = 0;
    }

    async submitTransaction() {
        this.n += 1;
        if (this.n > this.maks) {
            throw new Error(`Paket worker ${this.workerIndex} habis; naikkan paketPerWorker di benchmark`);
        }
        const kunci = this.modeKunci === 'acak' ? hexAcak() : kunciPenerimaUji(this.modeKunci, String(this.nikAwal + this.n), this.program);
        return this.sutAdapter.sendRequests(permintaan('panitia', 'catatPenerimaan', [idPaket(this.hewan, this.n), kunci, 'Titik benchmark']));
    }
}

module.exports.createWorkloadModule = () => new Penerimaan();
