import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

const d = JSON.parse(readFileSync(process.argv[2], 'utf8'))
if (!Array.isArray(d.items) || !Array.isArray(d.trx)) throw new Error('Bukan file cadangan')

process.umask(0o077)
const db = new DatabaseSync('data/app.db')
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS barang(nama TEXT PRIMARY KEY, box REAL, awal REAL, modal REAL, awal_box REAL DEFAULT 0, modal_box REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS trx(id TEXT PRIMARY KEY, jenis TEXT CHECK(jenis IN('jual','beli','biaya')),
  tgl TEXT, tempo TEXT, no TEXT, nama TEXT, jumlah REAL, kredit INTEGER, lunas INTEGER, tgl_lunas TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS baris(trx_id TEXT REFERENCES trx(id) ON DELETE CASCADE, urut INTEGER,
  barang TEXT REFERENCES barang(nama), qty REAL, satuan TEXT, isi REAL, harga REAL,
  PRIMARY KEY(trx_id, urut));`)
if (db.prepare('SELECT count(*) n FROM barang').get().n) throw new Error('Database sudah berisi, impor dibatalkan')

const b = db.prepare('INSERT INTO barang(nama, box, awal, modal, awal_box, modal_box) VALUES(?,?,?,?,?,?)')
const t = db.prepare('INSERT INTO trx(id, jenis, tgl, tempo, no, nama, jumlah, kredit, lunas, tgl_lunas) VALUES(?,?,?,?,?,?,?,?,?,?)')
const l = db.prepare('INSERT INTO baris VALUES(?,?,?,?,?,?,?)')
db.exec('BEGIN')
for (const i of d.items) b.run(i.n, +i.box || 0, +i.awal || 0, +i.modal || 0, +i.awal_box || 0, +i.modal_box || 0)
for (const x of d.trx) {
  t.run(x.id, x.t, x.tgl, x.tempo || '', x.no || '', x.nama || '', +x.jml || 0, x.kredit ? 1 : 0, x.lunas === false ? 0 : 1, x.tgl_lunas || '')
  ;(x.baris || []).forEach((r, n) => {
    if (r.s === 'Box' && !r.isi) console.log(`PERLU DICEK: ${r.n}, faktur ${x.no}, Box tanpa isi`)
    l.run(x.id, n, r.n, r.q, r.s, r.isi || 0, r.h)
  })
}
db.exec("CREATE TABLE IF NOT EXISTS kas(id TEXT PRIMARY KEY, tgl TEXT, jenis TEXT CHECK(jenis IN('awal','masuk','ambil','terima','bayar')), jumlah REAL, ket TEXT)")
for (const k of d.kas || []) db.prepare('INSERT INTO kas(id, tgl, jenis, jumlah, ket) VALUES(?,?,?,?,?)').run(k.id, k.tgl, k.jenis, +k.jumlah || 0, k.ket || '')
db.exec('COMMIT')
console.log(`Selesai: ${d.items.length} barang, ${d.trx.length} transaksi`)
