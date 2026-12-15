-- Baseline non-blockchain (revisi JOIV, Reviewer B poin 10): PostgreSQL + tanda tangan per aktor
-- + log append-only berantai hash. State dan log ditulis dalam satu transaksi database.
DROP TABLE IF EXISTS log, kepala, penerima, paket, akad, hewan, program, aktor CASCADE;

CREATE TABLE aktor (
    nama        text PRIMARY KEY,
    peran       text NOT NULL,
    kunci_publik text NOT NULL            -- PEM, ECDSA P-256 (sama dengan identitas Fabric)
);

CREATE TABLE program (
    id          text PRIMARY KEY,
    mulai       timestamptz NOT NULL,
    akhir       timestamptz NOT NULL,
    maks_paket  int NOT NULL
);

CREATE TABLE hewan (
    id          text PRIMARY KEY,
    program_id  text NOT NULL REFERENCES program(id),
    jenis       text NOT NULL,
    kuota       int NOT NULL,
    terisi      int NOT NULL DEFAULT 0,
    status      text NOT NULL
);

CREATE TABLE akad (
    id          text PRIMARY KEY,
    program_id  text NOT NULL REFERENCES program(id),
    pekurban_ref text NOT NULL,
    jenis       text NOT NULL,
    porsi       int NOT NULL,
    nominal     bigint NOT NULL,
    status      text NOT NULL,
    hewan_id    text REFERENCES hewan(id),
    dicatat     timestamptz NOT NULL
);
CREATE INDEX akad_hewan ON akad(hewan_id);

CREATE TABLE paket (
    id          text PRIMARY KEY,
    hewan_id    text NOT NULL REFERENCES hewan(id),
    program_id  text NOT NULL REFERENCES program(id),
    berat_gram  int NOT NULL,
    status      text NOT NULL,
    penerima_key text,
    lokasi      text,
    diterima    timestamptz
);
CREATE INDEX paket_hewan ON paket(hewan_id);

CREATE TABLE penerima (
    program_id  text NOT NULL,
    penerima_key text NOT NULL,
    jumlah      int NOT NULL,
    PRIMARY KEY (program_id, penerima_key)
);

-- Kepala rantai: satu baris yang dikunci setiap transaksi tulis, sehingga entri log berurutan.
CREATE TABLE kepala (
    id          int PRIMARY KEY CHECK (id = 1),
    seq         bigint NOT NULL,
    hash        bytea NOT NULL
);
INSERT INTO kepala VALUES (1, 0, decode(repeat('00', 32), 'hex'));

CREATE TABLE log (
    seq         bigint PRIMARY KEY,
    aktor       text NOT NULL,
    permintaan  text NOT NULL,            -- JSON kanonik yang ditandatangani aktor
    tanda_tangan bytea NOT NULL,
    hash_sebelum bytea NOT NULL,
    hash        bytea NOT NULL,
    waktu       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX log_permintaan_unik ON log (md5(permintaan));  -- menolak replay permintaan yang sama
