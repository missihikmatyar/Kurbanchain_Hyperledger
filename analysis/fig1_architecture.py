#!/usr/bin/env python3
"""Fig. 1 of the revised manuscript: KurbanChain architecture with three organizations.

Usage (from the repository root):  python3 analysis/fig1_architecture.py
Writes analysis/figures/fig1_architecture.png (3.3 in wide, 600 dpi).
"""
import os
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

plt.rcParams.update({'font.family': 'serif', 'font.serif': ['Liberation Serif', 'Times New Roman', 'DejaVu Serif'],
                     'font.size': 5.6})
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'figures')
BLUE = '#1f4e8c'
GREY = '#efefef'

fig = plt.figure(figsize=(3.3, 3.55))
ax = fig.add_axes([0, 0, 1, 1])
ax.set_xlim(0, 100)
ax.set_ylim(0, 107.5)
ax.axis('off')


def box(x, y, w, h, title=None, body=None, fill='white', edge='#333333', lw=0.6, dashed=False, tcolor='black',
        tsize=6.0, bsize=5.4, talign='center', r=1.2):
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=f'round,pad=0,rounding_size={r}', facecolor=fill,
                                edgecolor=edge, linewidth=lw, linestyle='--' if dashed else '-'))
    cx = x + w / 2 if talign == 'center' else x + 1.5
    if title and body:
        ax.text(cx, y + h - 2.4, title, ha=talign, va='top', fontsize=tsize, fontweight='bold', color=tcolor)
        ax.text(x + w / 2, y + (h - 4.2) / 2, body, ha='center', va='center', fontsize=bsize, linespacing=1.15)
    elif title:
        ax.text(cx, y + h / 2, title, ha=talign, va='center', fontsize=tsize, fontweight='bold', color=tcolor)
    elif body:
        ax.text(x + w / 2, y + h / 2, body, ha='center', va='center', fontsize=bsize, linespacing=1.15)


def arrow(p, q, both=False, rad=0.0):
    ax.add_patch(FancyArrowPatch(p, q, arrowstyle='<|-|>' if both else '-|>', mutation_scale=4.5, linewidth=0.55,
                                 color='#333333', connectionstyle=f'arc3,rad={rad}', shrinkA=0, shrinkB=0))


# Users and off-chain store
box(1, 96, 60, 10.5, 'Users', 'donors (tracking) · public (QR verification)\nstaff of each organization (own keys)', fill=GREY)
box(64, 96, 35, 10.5, 'Off-chain store', 'evidence files uploaded\nvia the web app; hashes on-chain', fill=GREY)

# Channel
box(1, 1, 98, 88, dashed=True, edge='#555555')
ax.text(36, 86.2, 'Channel kurbanchannel · policy AND(Org1, Org2, Org3)', ha='left', va='center',
        fontsize=5.8, style='italic')
ax.text(36, 82.6, 'roles bound to organizations · endorser clock check ±300 s', ha='left',
        va='center', fontsize=5.4, style='italic')

ORGS = [
    ('Org1: institution', 'administrator, committee', 'web app: role and\npublic pages; HMAC\nof NIK per program'),
    ('Org2: partners', 'farmer, veterinarian,\nslaughterhouse', 'client of Org2\n(own keys)'),
    ('Org3: Shariah board', 'independent Shariah\nsupervisor', 'client of Org3\n(own keys)'),
]
W, X0, GAP = 30.0, 3.0, 2.0
for i, (name, roles, client) in enumerate(ORGS):
    x = X0 + i * (W + GAP)
    box(x, 20, W, 59, edge=BLUE, lw=0.8)
    ax.text(x + 1.2, 76.5, name, ha='left', va='center', fontsize=6.0, fontweight='bold', color=BLUE)
    ax.text(x + 1.2, 71.2, roles, ha='left', va='center', fontsize=5.3, linespacing=1.1)
    box(x + 1.5, 56.5, W - 3, 10, body=client, fill='white', bsize=5.0)
    box(x + 1.5, 42.5, W - 3, 9.5, body=f'peer0.org{i + 1}\nLevelDB · Gateway', fill=GREY, bsize=5.3)
    box(x + 1.5, 32.0, W - 3, 7.5, body='chaincode server\n(CCaaS, Node.js)', bsize=5.1)
    box(x + 1.5, 22.0, W - 3, 7.5, body='Fabric CA\nX.509 + kurban.role', bsize=5.1)
    arrow((x + W / 2, 56.5), (x + W / 2, 52.0))
    arrow((x + W / 2, 42.5), (x + W / 2, 39.5), both=True)

# Orderer
box(30, 4.0, 40, 10, body='Raft orderer\nblocks of 10 tx / 2 s', fill=GREY, bsize=5.4)
for i in range(3):
    x = X0 + i * (W + GAP) + W / 2
    arrow((50 + (i - 1) * 6, 14.0), (x, 20.0) if i != 1 else (50, 20.0))
ax.text(71, 10.5, 'blocks to\nevery peer', ha='left', va='center', fontsize=5.0)

# Users to web app, files
arrow((30, 96), (30, 66.5))
ax.text(31.2, 91.5, 'HTTPS', fontsize=5.2)

os.makedirs(OUT, exist_ok=True)
fig.savefig(os.path.join(OUT, 'fig1_architecture.png'), dpi=600)
print('wrote', os.path.join(OUT, 'fig1_architecture.png'))
