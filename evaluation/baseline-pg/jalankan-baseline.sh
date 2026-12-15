#!/usr/bin/env bash
# Baseline non-blockchain (revisi JOIV, Reviewer B poin 10): PostgreSQL + tanda tangan per aktor +
# log append-only berantai hash, beban dan VM yang sama dengan KurbanChain.
#
# Prasyarat: PostgreSQL 16 berjalan (PGHOST/PGPORT), jaringan Fabric MATI (agar tidak berebut CPU),
# `npm install` di folder ini.
#
#   PGHOST=/tmp PGPORT=5433 PGUSER=postgres ./jalankan-baseline.sh [ulangan...]     (bawaan: 1 2 3)
#   POLOS=1 ./jalankan-baseline.sh polos      # ablasi: tanpa tanda tangan dan rantai hash
#   ./jalankan-baseline.sh manipulasi          # uji audit/manipulasi pada log ulangan terakhir
# Tanpa argumen: ulangan 1-3 lalu uji manipulasi pada log ulangan 3.
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
EVAL="$(dirname "$DIR")"
HASIL="${HASIL:-$EVAL/caliper/hasil/v3/baseline-pg}"
RONDE="${RONDE:-$DIR/ronde-utama.json}"
export PGHOST="${PGHOST:-/tmp}" PGPORT="${PGPORT:-5433}" PGUSER="${PGUSER:-postgres}" PGDATABASE=kurban
mkdir -p "$HASIL"

PID_SERVER=""
PID_SAMPEL=""
berhenti() {
    [ -n "$PID_SAMPEL" ] && kill "$PID_SAMPEL" 2>/dev/null || true
    [ -n "$PID_SERVER" ] && kill "$PID_SERVER" 2>/dev/null || true
    PID_SAMPEL=""; PID_SERVER=""
    sleep 1
}
trap berhenti EXIT

mulai_server() {
    node "$DIR/siapkan.js"
    psql -q -c 'VACUUM ANALYZE' >/dev/null
    BASELINE_POLOS="${POLOS:-0}" node "$DIR/server.js" >"$HASIL/server-$1.log" 2>&1 &
    PID_SERVER=$!
    sleep 1.5
    kill -0 "$PID_SERVER"
}

if pgrep -f 'peer node start|orderer' >/dev/null; then
    echo "Jaringan Fabric masih berjalan; matikan dulu agar pengukuran adil." >&2
    exit 1
fi

uji_manipulasi() {
    # Memakai log yang ditinggalkan ulangan terakhir (basis data tidak di-reset).
    BASELINE_POLOS=0 node "$DIR/server.js" >"$HASIL/server-manipulasi.log" 2>&1 &
    PID_SERVER=$!
    sleep 1.5
    psql -At -c "SELECT 'entri log: ' || count(*) || ', ukuran log ' || pg_size_pretty(pg_total_relation_size('log')) || ', ukuran DB ' || pg_size_pretty(pg_database_size('kurban')) FROM log" | tee "$HASIL/manipulasi.log"
    node "$DIR/uji-manipulasi.js" "$HASIL/manipulasi.json" | tee -a "$HASIL/manipulasi.log"
    berhenti
}

if [ "${1:-}" = manipulasi ]; then
    uji_manipulasi
    exit 0
fi

for U in "${@:-1 2 3}"; do
    for u in $U; do
        echo "=== Baseline PostgreSQL, ulangan $u ($(date '+%F %T')) ==="
        mulai_server "$u"
        python3 "$EVAL/native/sampel-sumber-daya.py" "$HASIL/sumber$u.csv" 1 &
        PID_SAMPEL=$!
        node "$DIR/beban.js" "$RONDE" "$HASIL/ulangan$u.json" | tee "$HASIL/ulangan$u.log"
        psql -At -c "SELECT count(*) AS entri_log, pg_size_pretty(pg_total_relation_size('log')) AS ukuran_log, pg_size_pretty(pg_database_size('kurban')) AS ukuran_db FROM log" | tee -a "$HASIL/ulangan$u.log"
        berhenti
    done
done
[ -z "${POLOS:-}" ] && [ $# -eq 0 ] && uji_manipulasi
echo "Selesai $(date '+%F %T')"
