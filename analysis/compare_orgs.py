#!/usr/bin/env python3
"""Compare the two-organization and three-organization networks (revision experiments, v3).

Reads evaluation/caliper/hasil/v3/kinerja-<config>/rekap.csv and sumber-rekap.csv and writes
analysis/v3_organizations.csv and analysis/v3_organizations.md (mean and 95% CI over runs).

Usage (from the repository root):  python3 analysis/compare_orgs.py
"""
import csv
import math
import os
import statistics as st
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
H = os.path.join(ROOT, 'evaluation', 'caliper', 'hasil', 'v3')
OUT = os.path.join(ROOT, 'analysis')
T975 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571}
CFG = [('2 org, AND(1,2)', 'kinerja-2org-and2'), ('3 org, AND(1,2,3)', 'kinerja-3org-and3'),
       ('3 org, OutOf(2,3)', 'kinerja-3org-outof2')]


def ci(xs):
    return T975[len(xs) - 1] * st.stdev(xs) / math.sqrt(len(xs)) if len(xs) > 1 else 0.0


def rounds(folder):
    per = defaultdict(lambda: defaultdict(list))
    for r in csv.DictReader(open(os.path.join(folder, 'rekap.csv'), encoding='utf-8')):
        if r['Name'] == 'pemanasan':
            continue
        for col, key in [('Send Rate (TPS)', 'send'), ('Throughput berhasil (TPS)', 'tps'), ('Avg Latency (s)', 'lat'),
                         ('Max Latency (s)', 'max'), ('Succ', 'succ'), ('Fail', 'fail')]:
            per[r['Name']][key].append(float(r[col]))
    res = defaultdict(dict)
    path = os.path.join(folder, 'sumber-rekap.csv')
    if os.path.exists(path):
        for r in csv.DictReader(open(path, encoding='utf-8')):
            xs = [float(x) for x in r['nilai_per_ulangan'].split(';')]
            res[r['ronde']][r['metrik']] = st.mean(xs)
    return per, res


def main():
    rows = []
    for label, folder in CFG:
        path = os.path.join(H, folder)
        if not os.path.exists(os.path.join(path, 'rekap.csv')):
            continue
        per, res = rounds(path)
        for name, v in per.items():
            total = sum(v['succ']) + sum(v['fail'])
            rows.append({
                'configuration': label, 'round': name, 'runs': len(v['tps']),
                'send_tps': round(st.mean(v['send']), 1), 'success_tps': round(st.mean(v['tps']), 1),
                'success_ci': round(ci(v['tps']), 1), 'avg_latency_s': round(st.mean(v['lat']), 3),
                'avg_latency_ci': round(ci(v['lat']), 3), 'max_latency_s': round(st.mean(v['max']), 2),
                'failed_pct': round(100 * sum(v['fail']) / max(1, total), 2),
                'host_cpu_pct_of_2vcpu': round(res[name].get('host_cpu', float('nan')), 1),
                'peers_cpu_pct_of_1vcpu': round(res[name].get('peer_cpu', float('nan')), 1),
                'chaincode_cpu_pct_of_1vcpu': round(res[name].get('chaincode_cpu', float('nan')), 1),
            })
    order = {name: i for i, name in enumerate(dict.fromkeys(r['round'] for r in rows if r['configuration'] == CFG[0][0]))}
    rows.sort(key=lambda r: (order.get(r['round'], 99), r['configuration']))
    with open(os.path.join(OUT, 'v3_organizations.csv'), 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator='\n')
        w.writeheader()
        w.writerows(rows)
    with open(os.path.join(OUT, 'v3_organizations.md'), 'w', encoding='utf-8') as f:
        f.write('| Round | Configuration | Send (tps) | Successful TPS (95% CI) | Avg latency s (95% CI) | Max latency s | Failed % | Host CPU % of 2 vCPU | Peers CPU % of 1 vCPU |\n')
        f.write('| --- | --- | --- | --- | --- | --- | --- | --- | --- |\n')
        for r in rows:
            f.write(f"| {r['round']} | {r['configuration']} | {r['send_tps']} | {r['success_tps']} ± {r['success_ci']} | "
                    f"{r['avg_latency_s']} ± {r['avg_latency_ci']} | {r['max_latency_s']} | {r['failed_pct']} | "
                    f"{r['host_cpu_pct_of_2vcpu']} | {r['peers_cpu_pct_of_1vcpu']} |\n")
    print(f'Wrote analysis/v3_organizations.csv and .md ({len(rows)} rows)')


if __name__ == '__main__':
    main()
