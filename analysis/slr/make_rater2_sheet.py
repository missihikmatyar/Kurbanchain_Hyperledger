#!/usr/bin/env python3
"""Builds the blind scoring workbook for the second rater (JOIV revision, Reviewer A point 2).

The workbook lists the 29 design, prototype and implementation studies with a link to each paper,
the technical-evidence rubric (T1-T6), and drop-down cells for 0 / 0.5 / 1. It contains no score of
the first rater. Output: penilaian_rater2.xlsx next to this script. Read back with kappa.py.
"""
import csv, os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule

D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(D, 'penilaian_rater2.xlsx')

LINK = {
 'A1': '10.3389/fbloc.2021.612898', 'A2': '10.3390/economies10060134', 'A3': '10.18461/ijfsd.v13i3.C6',
 'A4': '10.1007/s41870-023-01650-8', 'A5': '10.52747/aqujie.4.2.373',
 'A6': 'https://www.ceeol.com/search/article-detail?id=1353225', 'A7': '10.1186/s40537-020-00405-7',
 'A8': 'https://halal.umsida.ac.id/index.php/jhls/article/view/9', 'A9': '10.1016/j.trpro.2026.04.078',
 'A10': '10.3390/info17090875', 'A11': '10.1109/ACCESS.2020.3019000', 'A12': '10.1016/j.compag.2020.105886',
 'A13': '10.1016/j.bcra.2022.100091', 'A14': '10.11591/ijict.v12i3.pp205-213',
 'A15': 'https://garuda.kemdiktisaintek.go.id/documents/detail/2644613', 'A16': '10.1590/1678-6971/eRAMR2620195',
 'B1': 'https://jei.journal.unida.gontor.ac.id/index.php/IEJ/article/view/14', 'B2': '10.2991/978-94-6463-938-4_45',
 'B3': 'https://journals.iium.edu.my/kict/index.php/IJPCC/article/view/217',
 'B4': 'https://journal.uii.ac.id/AUTOMATA/article/view/28628', 'B5': '10.51377/azjaf.vol3no1.96',
 'B6': '10.22495/jgrv12i1siart9', 'B7': '10.6007/IJARBSS/v13-i5/16991', 'C1': '10.29408/edumatic.v4i2.2402',
 'C2': '10.38009/ekimad.1511062', 'C7': '10.18502/kss.v3i10.3457', 'C8': '10.17265/1548-6583/2023.03.001',
 'C9': 'https://www.siducat.org/index.php/sembj/article/view/2724',
 'C10': 'https://www.bdif.com.bn/knowledge/research/revolutionizing-financial-inclusion-a-blockchain-ai-model-for-zakat-and-waqf-management-in-malaysia-and-beyond/',
}
NOTE = {'A6': 'Preprint: arXiv 2410.07305', 'A9': 'Penilai 1 tidak dapat mengaksesnya; mohon dinilai',
        'B6': 'Sistem yang sama dengan B5', 'C2': 'DergiPark mencantumkan Muharam & Osman'}

RUBRIC = [
 ('T1', 'Architecture transparency', 'Platform, consensus, components and data model or contract functions named',
  'Platform or components at a high level only', 'No system architecture'),
 ('T2', 'Validation methodology', 'Stated protocol with quantitative outcome and setup (e.g. benchmark tool, controlled '
  'experiment, validated instrument with n and reliability)',
  'Informal or under-specified: demo, black-box tests, interviews or small n without reliability', 'None'),
 ('T3', 'Security evaluation', 'Explicit threat model and at least one empirical test, formal verification or audit',
  'Empirical testing without a threat model, or analysis of specific attack scenarios',
  'Generic claims (immutability, tamper-proof) or nothing'),
 ('T4', 'Performance measurement', 'Measured throughput, latency or cost with tool and setup reported',
  'Partial: cost only, simulator output, charts without values, or numbers without setup', 'None, or vendor figures only'),
 ('T5', 'Reproducibility', 'Source code or dataset publicly available',
  'Data on request, or supplementary material described without a link', 'None'),
 ('T6', 'Real-deployment evidence', 'Used by a real organisation with real transactions (pilot or production)',
  "Evaluated with a real organisation's actors or data, but not operating", 'Laboratory, simulation or conceptual'),
]

F = 'Arial'
HEAD = Font(name=F, bold=True, color='FFFFFF')
HFILL = PatternFill('solid', start_color='1F4E79')
INPUT = PatternFill('solid', start_color='FFF2CC')
DONE = PatternFill('solid', start_color='E2EFDA')
THIN = Side(style='thin', color='BFBFBF')
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
WRAP = Alignment(wrap_text=True, vertical='top')
CENTER = Alignment(horizontal='center', vertical='top')


def style_header(ws, row, ncol):
    for c in range(1, ncol + 1):
        cell = ws.cell(row=row, column=c)
        cell.font, cell.fill, cell.alignment, cell.border = HEAD, HFILL, Alignment(wrap_text=True, vertical='center'), BOX


def url(v):
    return v if v.startswith('http') else 'https://doi.org/' + v


studies = list(csv.DictReader(open(os.path.join(D, 'rater2.csv'), encoding='utf-8')))
assert len(studies) == 29 and set(s['id'] for s in studies) == set(LINK)

wb = Workbook()

# ---------------------------------------------------------------- Petunjuk
ws = wb.active
ws.title = 'Petunjuk'
ws.sheet_view.showGridLines = False
lines = [
 ('Lembar penilaian penilai kedua: bukti teknis studi SLR KurbanChain', 'title'),
 ('Untuk revisi JOIV (Reviewer A, poin 2). Hasilnya dipakai untuk menghitung Cohen\'s kappa antara dua penilai.', ''),
 ('', ''),
 ('Cara mengisi', 'h'),
 ('1. Buka sheet "Rubrik" dan baca keenam dimensi T1–T6 beserta kriteria skor 1, 0,5 dan 0.', ''),
 ('2. Di sheet "Penilaian", buka tiap studi lewat tautannya dan baca teks lengkapnya bila tersedia.', ''),
 ('3. Isi hanya sel berwarna kuning: skor T1–T6 (pilih 0, 0.5 atau 1), dasar bukti, dan catatan singkat.', ''),
 ('4. Dasar bukti: full = teks lengkap, partial = sebagian (mis. pratinjau), abstract = abstrak saja, none = tidak dapat diakses.', ''),
 ('5. Bila sebuah studi sama sekali tidak dapat diakses, pilih "none" dan kosongkan skornya.', ''),
 ('6. Catatan: satu kalimat bukti, mis. alat uji, angka yang dilaporkan, atau alasan skor 0,5.', ''),
 ('7. Kolom "Lengkap" berubah hijau bila keenam skor sudah terisi.', ''),
 ('', ''),
 ('Penting', 'h'),
 ('Nilailah secara mandiri. Jangan membuka matrix.csv, summary.md, atau angka di naskah sebelum selesai, dan jangan berdiskusi dengan penilai pertama sampai lembar ini dikembalikan.', ''),
 ('Simpan berkas dengan nama yang sama dan kirim kembali ke penulis pertama. Selisih skor dibahas setelah kappa dihitung.', ''),
 ('', ''),
 ('Contoh pengisian (studi fiktif, bukan bagian dari penilaian)', 'h'),
]
for i, (t, kind) in enumerate(lines, 1):
    c = ws.cell(row=i, column=1, value=t)
    c.font = Font(name=F, bold=kind in ('title', 'h'), size=14 if kind == 'title' else 10)
    c.alignment = Alignment(wrap_text=True, vertical='top')
    ws.merge_cells(start_row=i, start_column=1, end_row=i, end_column=10)
    if len(t) > 110:
        ws.row_dimensions[i].height = 28
ex_head = ['ID', 'Studi', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'Dasar bukti', 'Catatan']
ex_row = ['X1', 'Contoh dkk. 2024', 1, 0.5, 0, 0.5, 0, 0, 'full',
          'Fabric 2.x, 2 org; demo tanpa protokol uji; biaya gas saja tanpa setup']
r0 = len(lines) + 1
for j, v in enumerate(ex_head, 1):
    ws.cell(row=r0, column=j, value=v)
style_header(ws, r0, len(ex_head))
for j, v in enumerate(ex_row, 1):
    c = ws.cell(row=r0 + 1, column=j, value=v)
    c.font, c.border, c.alignment = Font(name=F, italic=True, color='595959'), BOX, WRAP
ws.row_dimensions[r0 + 1].height = 30
ws.column_dimensions['A'].width = 8
ws.column_dimensions['B'].width = 22
for col in 'CDEFGH':
    ws.column_dimensions[col].width = 6
ws.column_dimensions['I'].width = 12
ws.column_dimensions['J'].width = 48

# ---------------------------------------------------------------- Rubrik
wr = wb.create_sheet('Rubrik')
hdr = ['Dimensi', 'Nama', 'Skor 1', 'Skor 0,5', 'Skor 0']
for j, v in enumerate(hdr, 1):
    wr.cell(row=1, column=j, value=v)
style_header(wr, 1, len(hdr))
for i, row in enumerate(RUBRIC, 2):
    for j, v in enumerate(row, 1):
        c = wr.cell(row=i, column=j, value=v)
        c.font, c.alignment, c.border = Font(name=F, bold=(j <= 2)), WRAP, BOX
    wr.row_dimensions[i].height = 62
for col, w in zip('ABCDE', (9, 22, 42, 42, 30)):
    wr.column_dimensions[col].width = w
n = len(RUBRIC) + 3
notes = ['Hanya isi yang dilaporkan dalam publikasi yang dinilai; klaim tanpa bukti diberi skor terendah yang sesuai.',
         'Penilaian keamanan (T3) dan kinerja (T4) dinilai terpisah: uji keamanan tanpa angka kinerja tetap 0 pada T4.',
         'T6 = 1 hanya bila sistem dipakai organisasi nyata dengan transaksi nyata, bukan sekadar wawancara atau data contoh.']
for k, t in enumerate(notes):
    c = wr.cell(row=n + k, column=1, value=t)
    c.font, c.alignment = Font(name=F, italic=True), Alignment(wrap_text=True, vertical='top')
    wr.merge_cells(start_row=n + k, start_column=1, end_row=n + k, end_column=5)
    wr.row_dimensions[n + k].height = 28

# ---------------------------------------------------------------- Penilaian
wp = wb.create_sheet('Penilaian')
cols = ['ID', 'Studi', 'Jenis', 'Tautan', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'Dasar bukti', 'Catatan', 'Lengkap', 'Keterangan']
for j, v in enumerate(cols, 1):
    wp.cell(row=1, column=j, value=v)
style_header(wp, 1, len(cols))
dv_score = DataValidation(type='list', formula1='"0,0.5,1"', allow_blank=True,
                          error='Pilih 0, 0.5 atau 1', errorTitle='Skor tidak valid', showErrorMessage=True)
dv_basis = DataValidation(type='list', formula1='"full,partial,abstract,none"', allow_blank=True,
                          error='Pilih full, partial, abstract atau none', showErrorMessage=True)
wp.add_data_validation(dv_score)
wp.add_data_validation(dv_basis)
for i, s in enumerate(studies, 2):
    sid = s['id']
    vals = [sid, s['study'], s['type']]
    for j, v in enumerate(vals, 1):
        c = wp.cell(row=i, column=j, value=v)
        c.font, c.alignment, c.border = Font(name=F), WRAP, BOX
    link = wp.cell(row=i, column=4, value='buka')
    link.hyperlink = url(LINK[sid])
    link.font, link.alignment, link.border = Font(name=F, color='0563C1', underline='single'), CENTER, BOX
    for j in range(5, 13):
        c = wp.cell(row=i, column=j)
        c.fill, c.border, c.font = INPUT, BOX, Font(name=F, color='0000FF')
        c.alignment = CENTER if j <= 11 else WRAP
    dv_score.add(f'E{i}:J{i}')
    dv_basis.add(f'K{i}')
    lc = wp.cell(row=i, column=13, value=f'=IF(COUNT(E{i}:J{i})=6,"ya",IF(K{i}="none","tidak diakses",COUNT(E{i}:J{i})&"/6"))')
    lc.font, lc.alignment, lc.border = Font(name=F), CENTER, BOX
    kc = wp.cell(row=i, column=14, value=NOTE.get(sid, ''))
    kc.font, kc.alignment, kc.border = Font(name=F, italic=True, color='595959'), WRAP, BOX
    wp.row_dimensions[i].height = 30
last = len(studies) + 1
wp.conditional_formatting.add(f'M2:M{last}', FormulaRule(formula=[f'$M2="ya"'], fill=DONE))
t = last + 2
wp.cell(row=t, column=2, value='Studi lengkap').font = Font(name=F, bold=True)
c = wp.cell(row=t, column=3, value=f'=COUNTIF(M2:M{last},"ya")&" dari {len(studies)}"')
c.font = Font(name=F, bold=True)
wp.cell(row=t + 1, column=2, value='Sel kuning diisi penilai; kolom lain jangan diubah.').font = Font(name=F, italic=True)
for col, w in zip('ABCDEFGHIJKLMN', (6, 26, 20, 7, 6, 6, 6, 6, 6, 6, 11, 46, 12, 34)):
    wp.column_dimensions[col].width = w
wp.freeze_panes = 'E2'
wb.active = wb.index(wp)
for w in wb.worksheets:
    w.sheet_view.tabSelected = (w is wp)

for w in wb.worksheets:  # print on landscape pages, one page wide
    w.page_setup.orientation = 'landscape'
    w.page_setup.paperSize = w.PAPERSIZE_A4
    w.sheet_properties.pageSetUpPr.fitToPage = True
    w.page_setup.fitToWidth, w.page_setup.fitToHeight = 1, 0
wp.print_title_rows = '1:1'

wb.save(OUT)
print('wrote', OUT)
