#!/usr/bin/env python3
"""Builds the SLR quality matrix (JOIV revision, Reviewer A point 2).

Gate (QA, 0-5): the five criteria applied at screening (Oct 2026), threshold 3.0, unchanged.
Technical evidence (TE, 0-6): six dimensions scored 0 / 0.5 / 1 for design, prototype and implementation
studies only (rubric in rubric.md). Relevance is recorded separately and never enters either score.
Writes matrix.csv, rater2.csv and summary.md next to this script.
"""
import csv, os, statistics as st

D = os.path.dirname(os.path.abspath(__file__))
# id, short ref, type, QA gate, basis, T1..T6 (None = not applicable / not assessable), note
S = [
 ('A1','Sidarto & Hamka 2021','Implementation',4.0,'full',(0.5,0.5,0,0,0.5,1),'HARA PoA chain at one slaughterhouse; observations only; data on request'),
 ('A2','Alamsyah et al. 2022','Conceptual',3.5,'full',(0.5,0.5,0,0,0,0),'Avalanche recommended; 3 interviews; vendor TPS figures only'),
 ('A3','Akbar et al. 2022','Prototype',3.5,'abstract',(0,0.5,0,0,0,0),'46 black-box test cases; platform not stated in abstract'),
 ('A4','Susanty et al. 2024','Prototype',4.0,'abstract',(0.5,0.5,0,0,0,0.5),'PHP web app; Semarang case; consensus still manual'),
 ('A5','Attarbashi et al. 2024','Prototype + survey',4.5,'full',(0.5,0.5,0,0,0,0),'Ethereum/IPFS; survey n=69 convenience, no reliability test'),
 ('A6','Alourani & Khan 2025','Prototype',4.5,'full',(0.5,0.5,0.5,0,0,0),'Custom Python PoS chain; Nmap/Nessus scans; uptime claim only'),
 ('A7','Surjandari et al. 2021','Prototype',5.0,'full',(1,1,0,1,0.5,0),'Fabric 1.4.3, Raft, 3 channels; Caliper 15.8-21.7 TPS invoke; data on request'),
 ('A8','Mansur et al. 2025','Conceptual + simulation',3.0,'full',(0.5,0.5,0,0,0,0.5),'Consortium framework; meat shop case, questionnaire reliability r=0.741; system dynamics'),
 ('A9','Zaman et al. 2026','Prototype',4.0,'none',(None,)*6,'Full text not accessible in Dec 2026; to be scored by second rater'),
 ('A10','Rahman et al. 2026','Prototype',5.0,'full',(1,1,1,1,1,0),'Fabric 2.5, 3 orgs; Caliper ~275 TPS write; threat model + tamper injection; supplementary code'),
 ('A11','Ferdousi et al. 2020','Prototype',5.0,'full',(1,0.5,0.5,0.5,0.5,0),'Ethereum PoA, 5 contracts; integration tests on 6 nodes; gas charts only'),
 ('A12','Cao et al. 2021','Prototype + focus groups',3.0,'abstract',(0,0.5,0,0,0,0.5),'Design science; consumer focus groups; built with Australian producers'),
 ('A13','Cao et al. 2022','Implementation',3.0,'abstract',(0.5,0.5,0,0,0,1),'Multisignature on STN PoA; live shipment of 92 cattle, ~6000 records'),
 ('A14','Ojugo et al. 2023','Prototype (simulation)',3.5,'full',(0.5,0.5,0,0.5,0,0),'Fabric + RFID pseudocode; Riverbed simulation ~1,101 TPS, hardware not stated'),
 ('A15','Soesanto et al. 2022','Prototype',3.5,'abstract',(0,0.5,0,0,0,0.5),'Sidoarjo slaughterhouse case; interviews, n not stated'),
 ('A16','Feitosa e Silva 2026','Prototype (DSR)',4.5,'partial',(0.5,0.5,0,0,0.5,0.5),'Fabric via GoLedger on 4 VMs; tested with six actors, no metrics'),
 ('A17','Ahmadi Kaliji et al. 2025','Review (scoping)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('B1','Ardhiyansyah et al. 2025','Prototype',4.0,'full',(0.5,0.5,0,0.5,0,0),'Base L2 testnet; gas US$0.17 vs 12.50 for one simulated distribution'),
 ('B2','Biabdillah & Wulandari 2025','Prototype',4.5,'full',(0.5,0.5,0,0,0,0),'EVM contracts; PSSUQ n=8; gas measured but not reported'),
 ('B3','Khatiman et al. 2021','Prototype',4.5,'full',(0.5,0.5,0,0,0,0),'Ethereum MVP on localhost; 5 test tasks'),
 ('B4','Baiquni & Dirgahayu 2023','Prototype',4.0,'full',(0.5,0.5,0,0,0,0),'Ethereum/Ganache; black-box tests of 9 functions'),
 ('B5','Khairi et al. 2022','Prototype',3.5,'full',(0.5,0.5,0,0,0,0.5),'Fabric backend demo for PPZ-MAIWP; officer interviews; dummy website'),
 ('B6','Khairi et al. 2023','Prototype (same project as B5)',4.0,'partial',(0.5,0.5,0,0,0,0.5),'Same system as B5; 4 interviewees'),
 ('B7','Noor Lees Ismail et al. 2023','Conceptual + partial prototype',3.5,'partial',(1,0.5,0,0,0,0),'Fabric, 9 data attributes, 8 Go chaincode functions; demonstration only'),
 ('B8','Afifah et al. 2026','Empirical (survey, n=410)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('B9','Juniati & Widiastuti 2026','Empirical (mixed)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('B10','Mahri et al. 2023','Empirical (survey, n=145)',4.0,'n/a',(None,)*6,'Not a design study'),
 ('B11','Santoso et al. 2020','Empirical (survey, n=200)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('B12','Sani et al. 2026','Empirical (qualitative)',3.5,'n/a',(None,)*6,'Not a design study'),
 ('B13','Wan Mohamed Salleh et al. 2022','Empirical (pilot survey, n=30)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('B14','Rahayu et al. 2025','Review (bibliometric)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('B15','Susanto et al. 2024','Review (bibliometric)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('C1','Suryaningsih et al. 2020','Prototype',3.0,'full',(0,0.5,0,0,0,0.5),'Waqf web/Android app; platform not stated; approved by BWI'),
 ('C2','Osman & Muharam 2024','Implementation (case)',4.0,'full',(0.5,0.5,0,0,0,0.5),'iBantu PoA tokens with BMH; work in progress; 2 experts'),
 ('C3','Kunhibava et al. 2024','Empirical (case study)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('C4','Megat et al. 2024','Empirical (survey, n=210)',4.0,'n/a',(None,)*6,'Not a design study'),
 ('C5','Mokthar et al. 2024','Empirical (survey, n=140)',4.0,'n/a',(None,)*6,'Not a design study'),
 ('C6','Mohaiyadin et al. 2022','Empirical (qualitative)',3.0,'n/a',(None,)*6,'Not a design study'),
 ('C7','Zulaikha & Rusmita 2018','Conceptual',3.0,'abstract',(0,0,0,0,0,0),'Literature-based framework'),
 ('C8','Khairi et al. 2023','Conceptual (governance)',3.0,'partial',(0,0.5,0,0,0,0.5),'Governance framework; Finterra case from public sources; pilots since 2019'),
 ('C9','Hasanah et al. 2026','Conceptual',3.0,'partial',(0.5,0,0,0,0,0),'Consortium cash-waqf model; no validation by design'),
 ('C10','Hamzah et al. 2025','Conceptual',3.0,'partial',(0,0,0,0,0,0),'Blockchain-AI framework, theoretical'),
 ('C11','Kasmon et al. 2023','Review (SLR)',3.5,'n/a',(None,)*6,'Not a design study'),
 ('C12','Abadi et al. 2026','Review (bibliometric)',3.5,'n/a',(None,)*6,'Not a design study'),
 ('C13','Hossain et al. 2026','Review (scientometric)',4.0,'n/a',(None,)*6,'Not a design study'),
]
DIM = ['T1_architecture','T2_validation','T3_security','T4_performance','T5_reproducibility','T6_deployment']
REL = lambda i: 'direct (halal meat / livestock)' if i.startswith('A') else 'analogous (Islamic social finance)'
fmt = lambda x: '' if x is None else (f'{x:.1f}')

rows = []
for i, ref, typ, qa, basis, t, note in S:
    te = None if t[0] is None else sum(t)
    rows.append({'id': i, 'study': ref, 'type': typ, 'relevance': REL(i), 'qa_gate_0_5': f'{qa:.1f}',
                 **{d: fmt(v) for d, v in zip(DIM, t)}, 'te_total_0_6': fmt(te), 'evidence_basis': basis, 'evidence_note': note})
with open(os.path.join(D, 'matrix.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator='\n'); w.writeheader(); w.writerows(rows)
with open(os.path.join(D, 'rater2.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['id', 'study', 'type'] + DIM + ['evidence_basis', 'comment'])
    for r in rows:
        if r['evidence_basis'] != 'n/a':
            w.writerow([r['id'], r['study'], r['type']] + [''] * 6 + ['', ''])

tech = [(i, t, qa) for i, _, _, qa, b, t, _ in S if t[0] is not None]
n = len(tech)
out = [f'Technical studies scored: {n} (A9 not assessable). Counts of scores 1 / 0.5 / 0 per dimension:', '']
out.append('| Dimension | 1 | 0.5 | 0 | Studies with 1 |'); out.append('| --- | --- | --- | --- | --- |')
for k, d in enumerate(DIM):
    one = [i for i, t, _ in tech if t[k] == 1]; half = [i for i, t, _ in tech if t[k] == 0.5]
    out.append(f'| {d} | {len(one)} | {len(half)} | {n - len(one) - len(half)} | {", ".join(one)} |')
tot = sorted(sum(t) for _, t, _ in tech)
out += ['', f'TE total: median {st.median(tot):.1f}, range {tot[0]:.1f}-{tot[-1]:.1f}; '
        f'>= 3.0: {", ".join(i for i, t, _ in tech if sum(t) >= 3)}']
for thr in (3.0, 3.5, 4.0):
    keep = [s for s in S if s[3] >= thr]
    kt = [s for s in keep if s[5][0] is not None]
    sec = sum(1 for s in kt if s[5][2] >= 0.5); perf = sum(1 for s in kt if s[5][3] >= 0.5)
    code = sum(1 for s in kt if s[5][4] == 1); dep = sum(1 for s in kt if s[5][5] == 1)
    out.append(f'Gate >= {thr}: {len(keep)} studies, {len(kt)} technical; security >= 0.5: {sec}; '
               f'performance >= 0.5: {perf}; public code: {code}; operational deployment: {dep}')
open(os.path.join(D, 'summary.md'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
print('\n'.join(out))
