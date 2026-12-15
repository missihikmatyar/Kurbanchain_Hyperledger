#!/usr/bin/env python3
"""Compare KurbanChain (Fabric, 2 organizations, AND) with the non-blockchain baseline
(PostgreSQL + per-actor signatures + hash-chained append-only log) on the same VM and workload
(JOIV revision round 1, Reviewer B point 10).

Reads evaluation/caliper/hasil/v3/baseline-pg/ulanganN.json, sumberN.csv, manipulasi.json and
evaluation/caliper/hasil/v3/kinerja-2org-and2/ (rekap.csv, sumber-rekap.csv). Writes
analysis/v3_baseline_pg.csv and analysis/v3_baseline_pg.md (mean and 95% CI over runs).

Usage (from the repository root):  python3 analysis/compare_baseline.py
"""
import csv
import glob
import json
import math
import os
import statistics as st
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = os.path.join(ROOT, 'evaluation', 'caliper', 'hasil', 'v3')
PG = os.path.join(H, 'baseline-pg')
FAB = os.path.join(H, 'kinerja-2org-and2')
OUT = os.path.join(ROOT, 'analysis')
T975 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571}


def ci(xs):
    return T975[len(xs) - 1] * st.stdev(xs) / math.sqrt(len(xs)) if len(xs) > 1 else 0.0


def mci(xs, d=1):
    return f'{st.mean(xs):.{d}f} ± {ci(xs):.{d}f}' if xs else '-'


def resources(rounds, csv_path):
    """Mean of each sampler group inside each round window [awal, akhir]."""
    rows = list(csv.DictReader(open(csv_path)))
    out = {}
    for r in rounds:
        inside = [b for b in rows if r['awal'] <= float(b['waktu']) <= r['akhir']]
        per = defaultdict(list)
        for b in inside:
            per[b['kelompok'] + '_cpu'].append(float(b['cpu_persen_satu_inti']))
            per[b['kelompok'] + '_mem'].append(float(b['rss_mb']))
            if b['kelompok'] == 'postgres':
                per['host_cpu'].append(float(b['cpu_host_persen']))
                per['host_steal'].append(float(b['steal_persen']))
        out[r['ronde']] = {k: st.mean(v) for k, v in per.items() if v}
    return out


def baseline():
    per = defaultdict(lambda: defaultdict(list))
    order = []
    for path in sorted(glob.glob(os.path.join(PG, 'ulangan[0-9].json'))):
        rounds = json.load(open(path))
        src = path.replace('ulangan', 'sumber').replace('.json', '.csv')
        res = resources(rounds, src) if os.path.exists(src) else {}
        for r in rounds:
            if r['ronde'] == 'pemanasan':
                continue
            if r['ronde'] not in order:
                order.append(r['ronde'])
            v = per[r['ronde']]
            for k in ['sendRate', 'throughputBerhasil', 'latRata', 'latP95', 'latMaks', 'berhasil', 'gagal']:
                v[k].append(r[k])
            for k, x in res.get(r['ronde'], {}).items():
                v[k].append(x)
    return order, per


def fabric():
    per = defaultdict(lambda: defaultdict(list))
    if not os.path.exists(os.path.join(FAB, 'rekap.csv')):
        return per
    for r in csv.DictReader(open(os.path.join(FAB, 'rekap.csv'), encoding='utf-8')):
        for col, key in [('Send Rate (TPS)', 'send'), ('Throughput berhasil (TPS)', 'tps'), ('Avg Latency (s)', 'lat'),
                         ('Max Latency (s)', 'max'), ('Succ', 'succ'), ('Fail', 'fail')]:
            per[r['Name']][key].append(float(r[col]))
    path = os.path.join(FAB, 'sumber-rekap.csv')
    if os.path.exists(path):
        for r in csv.DictReader(open(path, encoding='utf-8')):
            per[r['ronde']][r['metrik']] = [float(x) for x in r['nilai_per_ulangan'].split(';')]
    return per


def main():
    order, pg = baseline()
    fab = fabric()
    rows = []
    for name in order:
        v = pg[name]
        total = sum(v['berhasil']) + sum(v['gagal'])
        rows.append({
            'system': 'PostgreSQL baseline', 'round': name, 'runs': len(v['throughputBerhasil']),
            'send_tps': round(st.mean(v['sendRate']), 1), 'success_tps': round(st.mean(v['throughputBerhasil']), 1),
            'success_ci': round(ci(v['throughputBerhasil']), 1), 'avg_latency_s': round(st.mean(v['latRata']), 4),
            'avg_latency_ci': round(ci(v['latRata']), 4), 'p95_latency_s': round(st.mean(v['latP95']), 4),
            'max_latency_s': round(st.mean(v['latMaks']), 3), 'failed_pct': round(100 * sum(v['gagal']) / max(1, total), 2),
            'host_cpu_pct_of_2vcpu': round(st.mean(v['host_cpu']), 1) if v['host_cpu'] else '',
            'steal_pct': round(st.mean(v['host_steal']), 2) if v['host_steal'] else '',
            'postgres_cpu_pct_of_1vcpu': round(st.mean(v['postgres_cpu']), 1) if v['postgres_cpu'] else '',
            'server_cpu_pct_of_1vcpu': round(st.mean(v['pg_server_cpu']), 1) if v['pg_server_cpu'] else '',
            'loadgen_cpu_pct_of_1vcpu': round(st.mean(v['pg_beban_cpu']), 1) if v['pg_beban_cpu'] else '',
            'postgres_mem_mb': round(st.mean(v['postgres_mem']), 0) if v['postgres_mem'] else '',
        })
    for name, v in fab.items():
        if name == 'pemanasan' or not v.get('tps'):
            continue
        total = sum(v['succ']) + sum(v['fail'])
        rows.append({
            'system': 'KurbanChain (Fabric, 2 org AND)', 'round': name, 'runs': len(v['tps']),
            'send_tps': round(st.mean(v['send']), 1), 'success_tps': round(st.mean(v['tps']), 1),
            'success_ci': round(ci(v['tps']), 1), 'avg_latency_s': round(st.mean(v['lat']), 4),
            'avg_latency_ci': round(ci(v['lat']), 4), 'p95_latency_s': '', 'max_latency_s': round(st.mean(v['max']), 3),
            'failed_pct': round(100 * sum(v['fail']) / max(1, total), 2),
            'host_cpu_pct_of_2vcpu': round(st.mean(v['host_cpu']), 1) if v.get('host_cpu') else '',
            'steal_pct': round(st.mean(v['host_steal']), 2) if v.get('host_steal') else '',
            'postgres_cpu_pct_of_1vcpu': '', 'server_cpu_pct_of_1vcpu': '', 'loadgen_cpu_pct_of_1vcpu': '', 'postgres_mem_mb': '',
        })
    with open(os.path.join(OUT, 'v3_baseline_pg.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator='\n')
        w.writeheader()
        w.writerows(rows)

    md = []
    md.append('## Baseline PostgreSQL (signed requests + hash-chained log), same VM and workload\n')
    md.append('| Round | Send (tps) | Successful TPS (95% CI) | Avg latency ms (95% CI) | p95 ms | Max ms | Failed % | Host CPU % | Steal % | Postgres % | Server % | Load gen % |')
    md.append('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
    for name in order:
        v = pg[name]
        total = sum(v['berhasil']) + sum(v['gagal'])
        lat_ms = [x * 1000 for x in v['latRata']]
        f0 = lambda k: f"{st.mean(v[k]):.0f}" if v[k] else '-'
        md.append(f"| {name} | {st.mean(v['sendRate']):.1f} | {mci(v['throughputBerhasil'])} | {mci(lat_ms)} | "
                  f"{st.mean(v['latP95']) * 1000:.1f} | {st.mean(v['latMaks']) * 1000:.0f} | {100 * sum(v['gagal']) / max(1, total):.2f} | "
                  f"{f0('host_cpu')} | {st.mean(v['host_steal']):.1f} | {f0('postgres_cpu')} | {f0('pg_server_cpu')} | {f0('pg_beban_cpu')} |"
                  if v['host_steal'] else
                  f"| {name} | {st.mean(v['sendRate']):.1f} | {mci(v['throughputBerhasil'])} | {mci(lat_ms)} | "
                  f"{st.mean(v['latP95']) * 1000:.1f} | {st.mean(v['latMaks']) * 1000:.0f} | {100 * sum(v['gagal']) / max(1, total):.2f} | - | - | - | - | - |")

    md.append('\n## Matched rates: KurbanChain (Fabric 2 org AND) vs PostgreSQL baseline\n')
    md.append('System CPU excludes the load generator: Fabric = peers + orderer + chaincode servers; '
              'baseline = PostgreSQL + service. CPU per transaction = system CPU / successful TPS.\n')
    md.append('| Round | Fabric TPS | Baseline TPS | Fabric avg latency s | Baseline avg latency s | Fabric system CPU % of 1 vCPU | Baseline system CPU % | Fabric CPU ms/tx | Baseline CPU ms/tx |')
    md.append('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
    for name in order:
        if name in fab and fab[name].get('tps'):
            f_, p = fab[name], pg[name]
            fs = sum(st.mean(f_.get(k, [0])) for k in ('peer_cpu', 'orderer_cpu', 'chaincode_cpu'))
            ps = st.mean(p['postgres_cpu']) + st.mean(p['pg_server_cpu']) if p['postgres_cpu'] else float('nan')
            ft, pt = st.mean(f_['tps']), st.mean(p['throughputBerhasil'])
            md.append(f"| {name} | {mci(f_['tps'])} | {mci(p['throughputBerhasil'])} | {mci(f_['lat'], 2)} | {mci(p['latRata'], 4)} | "
                      f"{fs:.0f} | {ps:.0f} | {10 * fs / ft:.2f} | {10 * ps / pt:.2f} |")

    man = os.path.join(PG, 'manipulasi.json')
    if os.path.exists(man):
        m = json.load(open(man))
        md.append('\n## Audit cost on the log left by the last run\n')
        md.append('| Audit | Entries | Time s (mean ± sd, 3 runs) | µs per entry |')
        md.append('| --- | --- | --- | --- |')
        by = defaultdict(list)
        for a in m['biayaAudit']:
            by[a['konfigurasi']].append(a)
        for k, xs in by.items():
            t = [a['ms'] / 1000 for a in xs]
            us = [a['ms'] * 1000 / a['entri'] for a in xs]
            md.append(f"| {k} | {xs[0]['entri']} | {st.mean(t):.2f} ± {st.stdev(t):.2f} | {st.mean(us):.1f} |")
        md.append('\n## Tampering by the database operator (no actor private keys)\n')
        md.append('| Code | Scenario | Detected | By | With external anchor |')
        md.append('| --- | --- | --- | --- | --- |')
        for s in m['skenario']:
            anc = '-' if not s['denganJangkar'] else f"{'yes' if s['denganJangkar']['terdeteksi'] else 'no'} ({', '.join(s['denganJangkar']['tahapPendeteksi'])})"
            md.append(f"| {s['kode']} | {s['nama']} | {'yes' if s['terdeteksi'] else 'NO'} | {', '.join(s['tahapPendeteksi']) or '-'} | {anc} |")
        for s in m['server']:
            md.append(f"| {s['kode']} | {s['nama']} | {'rejected' if s['ditolak'] else 'ACCEPTED'} | server: {s['pesan']} | - |")
    with open(os.path.join(OUT, 'v3_baseline_pg.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(md) + '\n')
    print('\n'.join(md))


if __name__ == '__main__':
    main()
