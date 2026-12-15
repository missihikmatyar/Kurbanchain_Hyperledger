#!/usr/bin/env python3
"""Inter-rater agreement for the technical-evidence scores (JOIV revision, Reviewer A point 2).

Rater 1: matrix.csv (T1-T6). Rater 2: penilaian_rater2.xlsx (sheet "Penilaian") or rater2.csv.
Only studies scored on all six dimensions by both raters enter the agreement (A9 has no rater-1 score).
Reports, per dimension and pooled over all study-dimension pairs: percent agreement, Cohen's kappa,
and linearly weighted kappa for the ordinal scale 0 / 0.5 / 1, with a 95% bootstrap interval for the
pooled values (studies resampled, 5,000 replicates, fixed seed).
Writes kappa.md and kappa.json next to this script.

Usage: python3 kappa.py [rater2 file]
"""
import csv, json, os, random, sys

D = os.path.dirname(os.path.abspath(__file__))
DIM = ['T1_architecture', 'T2_validation', 'T3_security', 'T4_performance', 'T5_reproducibility', 'T6_deployment']
CAT = [0.0, 0.5, 1.0]


def num(v):
    if v is None or str(v).strip() == '':
        return None
    x = float(str(v).replace(',', '.'))
    if x not in CAT:
        raise ValueError(f'score {v!r} is not 0, 0.5 or 1')
    return x


NOTES = {1: {}, 2: {}}


def read_rater1():
    out = {}
    for r in csv.DictReader(open(os.path.join(D, 'matrix.csv'), encoding='utf-8')):
        s = [num(r[d]) for d in DIM]
        if all(x is not None for x in s):
            out[r['id']] = s
            NOTES[1][r['id']] = r.get('evidence_note', '')
    return out


def read_rater2(path):
    out = {}
    if path.endswith('.xlsx'):
        from openpyxl import load_workbook
        ws = load_workbook(path, data_only=True)['Penilaian']
        for row in ws.iter_rows(min_row=2, max_col=12, values_only=True):
            if not row[0] or not str(row[0])[0] in 'ABC':
                continue
            out[str(row[0]).strip()] = [num(v) for v in row[4:10]]
            NOTES[2][str(row[0]).strip()] = row[11] or ''
    else:
        for r in csv.DictReader(open(path, encoding='utf-8')):
            out[r['id']] = [num(r[d]) for d in DIM]
            NOTES[2][r['id']] = r.get('comment', '')
    return out


def kappa(a, b, weighted=False):
    """Cohen's kappa for two raters over CAT; linear weights if weighted. None if undefined."""
    n, k = len(a), len(CAT)
    if n == 0:
        return None
    idx = {c: i for i, c in enumerate(CAT)}
    obs = [[0] * k for _ in range(k)]
    for x, y in zip(a, b):
        obs[idx[x]][idx[y]] += 1
    ra = [sum(obs[i]) / n for i in range(k)]
    rb = [sum(obs[i][j] for i in range(k)) / n for j in range(k)]
    w = [[1 - abs(i - j) / (k - 1) if weighted else float(i == j) for j in range(k)] for i in range(k)]
    po = sum(w[i][j] * obs[i][j] / n for i in range(k) for j in range(k))
    pe = sum(w[i][j] * ra[i] * rb[j] for i in range(k) for j in range(k))
    return None if abs(1 - pe) < 1e-12 else (po - pe) / (1 - pe)


def agree(a, b):
    return sum(x == y for x, y in zip(a, b)) / len(a) if a else None


def pairs(r1, r2, ids, dims=range(6)):
    a, b = [], []
    for i in ids:
        for d in dims:
            a.append(r1[i][d]); b.append(r2[i][d])
    return a, b


def boot(r1, r2, ids, f, reps=5000, seed=20261215):
    rng, vals = random.Random(seed), []
    for _ in range(reps):
        s = [rng.choice(ids) for _ in ids]
        v = f(*pairs(r1, r2, s))
        if v is not None:
            vals.append(v)
    vals.sort()
    return (vals[int(0.025 * len(vals))], vals[int(0.975 * len(vals)) - 1]) if vals else (None, None)


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'penilaian_rater2.xlsx')
    r1, r2 = read_rater1(), read_rater2(path)
    ids = sorted(i for i in r1 if i in r2 and all(x is not None for x in r2[i]))
    missing = sorted(i for i in r1 if i not in ids)
    if not ids:
        sys.exit(f'No study scored by both raters yet ({path}).')
    res = {'rater2_file': os.path.basename(path), 'studies': len(ids), 'missing_rater2': missing, 'dimensions': {}}
    for d, name in enumerate(DIM):
        a, b = pairs(r1, r2, ids, [d])
        res['dimensions'][name] = {'agreement': agree(a, b), 'kappa': kappa(a, b), 'kappa_linear': kappa(a, b, True),
                                   'rater1_dist': {str(c): a.count(c) for c in CAT}, 'rater2_dist': {str(c): b.count(c) for c in CAT}}
    a, b = pairs(r1, r2, ids)
    res['pooled'] = {'pairs': len(a), 'agreement': agree(a, b), 'kappa': kappa(a, b), 'kappa_linear': kappa(a, b, True),
                     'kappa_ci95': boot(r1, r2, ids, kappa), 'kappa_linear_ci95': boot(r1, r2, ids, lambda x, y: kappa(x, y, True))}
    res['disagreements'] = [{'id': i, 'dimension': DIM[d], 'rater1': r1[i][d], 'rater2': r2[i][d]}
                            for i in ids for d in range(6) if r1[i][d] != r2[i][d]]
    json.dump(res, open(os.path.join(D, 'kappa.json'), 'w'), indent=1)

    f = lambda v: 'n/a' if v is None else f'{v:.2f}'
    p = res['pooled']
    md = [f'# Inter-rater agreement, technical-evidence scores\n',
          f'Rater 2 file: `{res["rater2_file"]}`. Studies scored by both raters: {len(ids)}'
          + (f' (missing: {", ".join(missing)})' if missing else '') + f'; pairs: {p["pairs"]}.\n',
          '| Dimension | Agreement | Cohen\'s kappa | Linear weighted kappa |', '| --- | --- | --- | --- |']
    for name, v in res['dimensions'].items():
        md.append(f'| {name} | {v["agreement"]:.0%} | {f(v["kappa"])} | {f(v["kappa_linear"])} |')
    md.append(f'| **Pooled** | {p["agreement"]:.0%} | {f(p["kappa"])} ({f(p["kappa_ci95"][0])}–{f(p["kappa_ci95"][1])}) '
              f'| {f(p["kappa_linear"])} ({f(p["kappa_linear_ci95"][0])}–{f(p["kappa_linear_ci95"][1])}) |')
    md.append('\nIntervals: 95% bootstrap over studies. n/a: kappa undefined because both raters gave one value only.')
    md.append(f'\nDisagreements to resolve by discussion: {len(res["disagreements"])}.\n')
    for i in sorted({x['id'] for x in res['disagreements']}, key=lambda s: (s[0], int(s[1:]))):
        dd = [x for x in res['disagreements'] if x['id'] == i]
        md.append(f'- **{i}**: ' + '; '.join(f'{x["dimension"]} rater 1 = {x["rater1"]:g}, rater 2 = {x["rater2"]:g}' for x in dd))
        md.append(f'  - rater 1: {NOTES[1].get(i, "")}')
        if NOTES[2].get(i):
            md.append(f'  - rater 2: {NOTES[2][i]}')
    md.append(f'\nPooled result: Cohen\'s κ = {f(p["kappa"])} (95% CI {f(p["kappa_ci95"][0])}–{f(p["kappa_ci95"][1])}), '
              f'linear weighted κ = {f(p["kappa_linear"])}, over {p["pairs"]} paired ratings of {len(ids)} studies.')
    open(os.path.join(D, 'kappa.md'), 'w').write('\n'.join(md) + '\n')
    print('\n'.join(md))


if __name__ == '__main__':
    main()
