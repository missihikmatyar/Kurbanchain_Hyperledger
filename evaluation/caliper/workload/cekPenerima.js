'use strict';

/*
 * Ronde baca (revisi JOIV, Reviewer B poin 6c): kueri yang bergantung pada kunci penerima.
 * Panitia memeriksa kelayakan penerima (cekPenerima) dari NIK; kunci dihitung di klien setiap
 * transaksi, lalu satu getState pada kunci komposit (program, penerima).
 *
 * Argumen ronde: modeKunci 'global' atau 'program' (tanpa cache, biaya terburuk).
 * Separuh NIK yang diperiksa sudah menerima paket, separuh belum.
 */

const { WorkloadModuleBase } = require('@hyperledger/caliper-core');
const { permintaan, kirimWajib, awalan, siapkanPaket, idPaket, kunciPenerimaUji } = require('./helper');

const JUMLAH_NIK = 10;
const SUDAH_MENERIMA = 5;

class CekPenerima extends WorkloadModuleBase {
    async initializeWorkloadModule(workerIndex, totalWorkers, roundIndex, roundArguments, sutAdapter, sutContext) {
        await super.initializeWorkloadModule(workerIndex, totalWorkers, roundIndex, roundArguments, sutAdapter, sutContext);
        this.modeKunci = roundArguments.modeKunci || 'program';
        const siap = await siapkanPaket(sutAdapter, awalan(workerIndex, roundIndex), SUDAH_MENERIMA);
        this.program = siap.program;
        this.nik = Array.from({ length: JUMLAH_NIK }, (_, i) => String(3300000000000000 + workerIndex * 1e13 + roundIndex * 1e9 + i));
        for (let i = 0; i < SUDAH_MENERIMA; i++) {
            await kirimWajib(sutAdapter, 'panitia', 'catatPenerimaan', [idPaket(siap.hewan, i + 1), kunciPenerimaUji(this.modeKunci, this.nik[i], this.program), '']);
        }
        this.n = 0;
    }

    async submitTransaction() {
        this.n += 1;
        const kunci = kunciPenerimaUji(this.modeKunci, this.nik[this.n % JUMLAH_NIK], this.program);
        return this.sutAdapter.sendRequests(permintaan('panitia', 'cekPenerima', [this.program, kunci], true));
    }
}

module.exports.createWorkloadModule = () => new CekPenerima();
