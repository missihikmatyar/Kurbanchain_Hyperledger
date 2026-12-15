#!/usr/bin/env bash
#
# Eksperimen revisi JOIV ronde 1 (v3). Hasil di evaluation/caliper/hasil/v3/.
#
#   FABRIC_HOME=... KERJA=... bash jalankan-revisi-3.sh [langkah...]
#   langkah: keamanan org2 and3 outof2 kunci (bawaan: semua)
#
#   keamanan  uji negatif dan adversarial (uji-keamanan.js) pada 2 dan 3 organisasi, termasuk
#             kolusi dengan chaincode termodifikasi dan ablasi tanpa pemeriksaan waktu
#   org2      kinerja dua organisasi AND(Org1, Org2) pada mesin ini (pembanding)
#   and3      kinerja tiga organisasi AND(Org1, Org2, Org3)
#   outof2    kinerja tiga organisasi OutOf(2, Org1, Org2, Org3)
#   kunci     kunci penerima global vs per program (Reviewer B poin 6c): biaya di klien
#             (uji-kunci-program.js) dan 4 ulangan Caliper (urutan A/B seimbang) pada dua organisasi
set -uo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "${DIR}/../.." && pwd)"
JARINGAN="${ROOT}/network/native/jaringan-native.sh"
H="${ROOT}/evaluation/caliper/hasil/v3"
export KERJA="${KERJA:-$HOME/kurbanchain-native}"
LANGKAH="${*:-keamanan org2 and3 outof2 kunci}"
BENCH=benchmarks/kurban-v3-organisasi.yaml
OUTOF2="OutOf(2,'Org1MSP.peer','Org2MSP.peer','Org3MSP.peer')"
mkdir -p "${H}"
cap() { printf '\n\033[1;36m[%s] %s\033[0m\n' "$(date '+%H:%M:%S')" "$*"; }

jaringan() {
    # $1 log, lalu variabel lingkungan jaringan sudah diset oleh pemanggil
    bash "${JARINGAN}" turun > /dev/null 2>&1 || true
    bash "${JARINGAN}" semua > "$1" 2>&1
}

uji() {
    # $1 mode, $2 berkas keluaran, $3 label policy
    (cd "${DIR}" && TEST_NETWORK_DIR="${KERJA}" POLICY_LABEL="$3" node uji-keamanan.js "$1" "${H}/$2")
}

ulang_cc() {
    # nyalakan ulang server chaincode dengan lingkungan yang diberikan
    env "$@" bash "${JARINGAN}" muat-ulang-chaincode > /dev/null 2>&1
}

for l in ${LANGKAH}; do
    case "${l}" in
        keamanan)
            cap "Keamanan: tiga organisasi, AND(Org1, Org2, Org3)"
            ORGS=3 jaringan "${H}/jaringan-3org-and3.log" &&
                uji jujur keamanan-3org-and3-jujur.json AND3 &&
                ulang_cc CURANG_ORGS="1 2" && CURANG_ORGS="1 2" uji kolusi keamanan-3org-and3-kolusi12.json AND3
            cap "Keamanan: tiga organisasi, OutOf(2, Org1, Org2, Org3)"
            ORGS=3 CC_POLICY="${OUTOF2}" jaringan "${H}/jaringan-3org-outof2.log" &&
                uji jujur keamanan-3org-outof2-jujur.json OUTOF2 &&
                ulang_cc CURANG_ORGS="1 2" && CURANG_ORGS="1 2" uji kolusi keamanan-3org-outof2-kolusi12.json OUTOF2
            cap "Keamanan: dua organisasi, AND(Org1, Org2), termasuk ablasi tanpa pemeriksaan waktu"
            ORGS=2 jaringan "${H}/jaringan-2org-and2.log" &&
                uji jujur keamanan-2org-and2-jujur.json AND2 &&
                ulang_cc KURBAN_ABLASI_TANPA_CEK_WAKTU=1 && uji ablasi keamanan-2org-and2-ablasi.json AND2 &&
                ulang_cc CURANG_ORGS="2" && CURANG_ORGS="2" uji kolusi keamanan-2org-and2-kolusi2.json AND2 &&
                ulang_cc CURANG_ORGS="1 2" && CURANG_ORGS="1 2" uji kolusi keamanan-2org-and2-kolusi12.json AND2
            ;;
        org2)
            cap "Kinerja dua organisasi AND(Org1, Org2): 3 ulangan"
            ORGS=2 bash "${DIR}/jalankan-skalabilitas.sh" 3 v3/kinerja-2org-and2 "${BENCH}"
            ;;
        and3)
            cap "Kinerja tiga organisasi AND(Org1, Org2, Org3): 3 ulangan"
            ORGS=3 CALIPER_NET=kurban-network-3org.yaml KURBAN_MSP_PENGAWAS=Org3MSP \
                bash "${DIR}/jalankan-skalabilitas.sh" 3 v3/kinerja-3org-and3 "${BENCH}"
            ;;
        outof2)
            cap "Kinerja tiga organisasi OutOf(2, Org1, Org2, Org3): 3 ulangan"
            ORGS=3 CC_POLICY="${OUTOF2}" CALIPER_NET=kurban-network-3org.yaml KURBAN_MSP_PENGAWAS=Org3MSP \
                bash "${DIR}/jalankan-skalabilitas.sh" 3 v3/kinerja-3org-outof2 "${BENCH}"
            ;;
        kunci)
            cap "Kunci penerima global vs per program: biaya di klien, lalu 3 ulangan Caliper (2 organisasi)"
            (cd "${DIR}" && node uji-kunci-program.js "${H}/kunci-mikro.json")
            # 4 ulangan berurutan A, B, A, B (B = program lebih dahulu) agar efek urutan seimbang.
            for u in 1 2 3 4; do
                b=benchmarks/kurban-v3-kunci.yaml; [ $((u % 2)) -eq 0 ] && b=benchmarks/kurban-v3-kunci-b.yaml
                HANYA="${u}" ORGS=2 bash "${DIR}/jalankan-skalabilitas.sh" 4 v3/kinerja-2org-kunci "${b}"
            done
            ;;
        *) echo "Langkah tidak dikenal: ${l}" ;;
    esac
done
bash "${JARINGAN}" turun > /dev/null 2>&1 || true
