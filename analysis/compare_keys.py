#!/usr/bin/env python3
"""Global vs per-program recipient keys (JOIV revision round 1, Reviewer B point 6c).

Reads evaluation/caliper/hasil/v3/kinerja-2org-kunci/ (rekap.csv, sumber-rekap.csv) and
evaluation/caliper/hasil/v3/kunci-mikro.json. Rounds of the two modes alternate inside every run,
so differences are paired by run: mean difference (program - global) with its 95% CI.
Writes analysis/v3_keys.csv and analysis/v3_keys.md.

Usage (from the repository root):  python3 analysis/compare_keys.py
"""
import csv
import json
import math
import os
import re
import statistics as st
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = os.path.join(ROOT, 'evaluation', 'caliper', 'hasil', 'v3')
FOLDER = os.path.join(H, 'kinerja-2org-kunci')
OUT = os.path.join(ROOT, 'analysis')
T975 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571}
POLA = re.compile(r'^(penerimaan|cek)-(global|program)-(\d+)tps$')


def ci(xs):
    return T975[len(xs) - 1] * st.stdev(xs) / math.sqrt(len(xs)) if len(xs) > 1 else 0.0


def main():
    per = defaultdict(lambda: defaultdict(dict))   # (beban, laju) -> mode -> metrik -> {berkas: nilai}
    for r in csv.DictReader(open(os.path.join(FOLDER, 'rekap.csv'), encoding='utf-8')):
        m = POLA.match(r['Name'])
        if not m:
            continue
        key, mode = (m.group(1), int(m.group(3))), m.group(2)
        for col, k in [('Throughput berhasil (TPS)', 'tps'), ('Avg Latency (s)', 'lat'), ('Max Latency (s)', 'max'),
                       ('Succ', 'succ'), ('Fail', 'fail'), ('Send Rate (TPS)', 'send')]:
            per[key][mode].setdefault(k, {})[r['berkas']] = float(r[col])
    res = defaultdict(dict)
    path = os.path.join(FOLDER, 'sumber-rekap.csv')
    if os.path.exists(path):
        for r in csv.DictReader(open(path, encoding='utf-8')):
            res[r['ronde']][r['metrik']] = [float(x) for x in r['nilai_per_ulangan'].split(';')]

    rows = []
    n = len({r['berkas'] for r in csv.DictReader(open(os.path.join(FOLDER, 'rekap.csv'), encoding='utf-8'))})
    md = [f'## Recipient keys: global HMAC vs per-program HKDF + HMAC (2 org AND, {n} runs in A/B order, paired by run)\n',
          '| Workload | Rate (tps) | Mode | Successful TPS (95% CI) | Avg latency s (95% CI) | Max latency s | Failed % | Peers CPU % of 1 vCPU | Δ TPS program−global (95% CI) | Δ latency ms (95% CI) |',
          '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |']
    for (beban, laju) in sorted(per, key=lambda k: (k[0] != 'penerimaan', k[1])):
        modes = per[(beban, laju)]
        files = sorted(set(modes['global']['tps']) & set(modes['program']['tps']))
        d_tps = [modes['program']['tps'][f] - modes['global']['tps'][f] for f in files]
        d_lat = [1000 * (modes['program']['lat'][f] - modes['global']['lat'][f]) for f in files]
        for mode in ['global', 'program']:
            v = modes[mode]
            tps, lat = list(v['tps'].values()), list(v['lat'].values())
            total = sum(v['succ'].values()) + sum(v['fail'].values())
            name = f'{beban}-{mode}-{laju}tps'
            peer = res.get(name, {}).get('peer_cpu')
            row = {
                'workload': beban, 'rate_tps': laju, 'mode': mode, 'runs': len(tps),
                'success_tps': round(st.mean(tps), 1), 'success_ci': round(ci(tps), 1),
                'avg_latency_s': round(st.mean(lat), 3), 'avg_latency_ci': round(ci(lat), 3),
                'max_latency_s': round(st.mean(v['max'].values()), 2),
                'failed_pct': round(100 * sum(v['fail'].values()) / max(1, total), 2),
                'peers_cpu_pct_of_1vcpu': round(st.mean(peer), 1) if peer else '',
                'paired_diff_tps': round(st.mean(d_tps), 2) if mode == 'program' else '',
                'paired_diff_tps_ci': round(ci(d_tps), 2) if mode == 'program' else '',
                'paired_diff_latency_ms': round(st.mean(d_lat), 1) if mode == 'program' else '',
                'paired_diff_latency_ms_ci': round(ci(d_lat), 1) if mode == 'program' else '',
            }
            rows.append(row)
            dl = f"{row['paired_diff_tps']} ± {row['paired_diff_tps_ci']}" if mode == 'program' else ''
            dm = f"{row['paired_diff_latency_ms']} ± {row['paired_diff_latency_ms_ci']}" if mode == 'program' else ''
            md.append(f"| {beban} | {laju} | {mode} | {row['success_tps']} ± {row['success_ci']} | {row['avg_latency_s']} ± {row['avg_latency_ci']} | "
                      f"{row['max_latency_s']} | {row['failed_pct']} | {row['peers_cpu_pct_of_1vcpu']} | {dl} | {dm} |")
    with open(os.path.join(OUT, 'v3_keys.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator='\n')
        w.writeheader()
        w.writerows(rows)
    mikro = os.path.join(H, 'kunci-mikro.json')
    if os.path.exists(mikro):
        m = json.load(open(mikro))
        md.append(f"\n## Client-side cost ({m['ulangan']} runs × {m['n']} keys, Node {m['node']})\n")
        md.append('| Mode | µs per key (mean ± sd) |')
        md.append('| --- | --- |')
        for b in m['biaya']:
            md.append(f"| {b['mode']} | {b['usPerKunci']:.2f} ± {b['sb']:.2f} |")
        md.append('\n| Mode | NIKs | Same key in two programs |')
        md.append('| --- | --- | --- |')
        for mode, k in m['keterkaitan'].items():
            md.append(f"| {mode} | {k['nik']} | {k['kunciSamaLintasProgram']} |")
    with open(os.path.join(OUT, 'v3_keys.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(md) + '\n')
    print('\n'.join(md))


if __name__ == '__main__':
    main()
