import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
mkdirSync('data', { recursive: true })
mkdirSync('backup', { recursive: true })
const db = new DatabaseSync('data/app.db')
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS barang(nama TEXT PRIMARY KEY, box REAL, awal REAL, modal REAL, awal_box REAL DEFAULT 0, modal_box REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS trx(id TEXT PRIMARY KEY, jenis TEXT CHECK(jenis IN('jual','beli','biaya')),
  tgl TEXT, tempo TEXT, no TEXT, nama TEXT, jumlah REAL, kredit INTEGER, lunas INTEGER, tgl_lunas TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS baris(trx_id TEXT REFERENCES trx(id) ON DELETE CASCADE, urut INTEGER,
  barang TEXT REFERENCES barang(nama), qty REAL, satuan TEXT, isi REAL, harga REAL,
  PRIMARY KEY(trx_id, urut));`)
db.exec("CREATE TABLE IF NOT EXISTS kas(id TEXT PRIMARY KEY, tgl TEXT, jenis TEXT CHECK(jenis IN('awal','masuk','ambil','terima','bayar')), jumlah REAL, ket TEXT)")
console.log('Database siap')
