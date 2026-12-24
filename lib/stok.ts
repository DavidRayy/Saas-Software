import { db } from './db'

export function hitungStok(padaJual?: (omzet: number, hpp: number | null, tgl: string, barang: string, satuan: string, qty: number) => void) {
  const barang = db.prepare('SELECT nama, awal, modal, awal_box, modal_box FROM barang ORDER BY nama').all() as
    { nama: string; awal: number; modal: number; awal_box: number; modal_box: number }[]
  const buat = (nama: string, satuan: string, awal: number, modal: number) =>
    ({ nama, satuan, awal, modal, stok: awal, avg: awal > 0 && modal > 0 ? modal / awal : null })
  const semua = barang.flatMap((b) => [
    buat(b.nama, 'Pcs', b.awal || 0, b.modal || 0),
    buat(b.nama, 'Box', b.awal_box || 0, b.modal_box || 0),
  ])
  const m = new Map(semua.map((s) => [`${s.nama}|${s.satuan}`, s]))
  const baris = db.prepare(`SELECT t.jenis, t.tgl, b.barang, b.qty, b.satuan, b.harga
    FROM trx t JOIN baris b ON b.trx_id = t.id
    ORDER BY t.tgl, CASE t.jenis WHEN 'beli' THEN 0 ELSE 1 END, t.rowid, b.urut`).all() as
    { jenis: string; tgl: string; barang: string; qty: number; satuan: string; harga: number }[]
  for (const r of baris) {
    const s = m.get(`${r.barang}|${r.satuan}`)
    if (!s) continue
    if (r.jenis === 'beli') {
      const lama = s.avg === null ? 0 : Math.max(s.stok, 0)
      s.avg = (lama * (s.avg ?? 0) + r.qty * r.harga) / (lama + r.qty)
      s.stok += r.qty
    } else {
      padaJual?.(r.qty * r.harga, s.avg === null ? null : r.qty * s.avg, r.tgl, r.barang, r.satuan, r.qty)
      s.stok -= r.qty
    }
  }
  return semua
}
