import { cookies, headers } from 'next/headers'
import { chmodSync } from 'node:fs'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'

const balik = (p: string) => new Response(null, { status: 303, headers: { Location: `/cadangan?pesan=${p}` } })

export async function POST(req: Request) {
  if (!sesiSah((await cookies()).get('sesi')?.value)) return new Response('Tidak diizinkan', { status: 401 })
  const h = await headers()
  if (h.get('origin')?.replace(/^https?:\/\//, '') !== h.get('host')) return new Response('Ditolak', { status: 403 })
  let mulai = false
  try {
    const d = JSON.parse(await ((await req.formData()).get('file') as File).text())
    if (!Array.isArray(d.items) || !d.items.length || !Array.isArray(d.trx)) throw new Error('format')
    const salinan = `backup/sebelum-pulih-${Date.now()}.db`
    db.exec(`VACUUM INTO '${salinan}'`)
    chmodSync(salinan, 0o600)
    db.exec('BEGIN')
    mulai = true
    db.exec('DELETE FROM baris; DELETE FROM trx; DELETE FROM barang')
    const b = db.prepare('INSERT INTO barang(nama, box, awal, modal, awal_box, modal_box) VALUES(?,?,?,?,?,?)')
    const t = db.prepare(`INSERT INTO trx(id, jenis, tgl, tempo, no, nama, jumlah, kredit, lunas, tgl_lunas)
      VALUES(?,?,?,?,?,?,?,?,?,?)`)
    const l = db.prepare('INSERT INTO baris(trx_id, urut, barang, qty, satuan, isi, harga) VALUES(?,?,?,?,?,?,?)')
    for (const i of d.items) b.run(i.n, +i.box || 0, +i.awal || 0, +i.modal || 0, +i.awal_box || 0, +i.modal_box || 0)
    for (const x of d.trx) {
      t.run(x.id, x.t, x.tgl, x.tempo || '', x.no || '', x.nama || '', +x.jml || 0, x.kredit ? 1 : 0, x.lunas === false ? 0 : 1, x.tgl_lunas || '')
      ;(x.baris || []).forEach((r: any, n: number) => l.run(x.id, n, r.n, +r.q, r.s, +r.isi || 0, +r.h))
    }
    if (Array.isArray(d.kas)) {
      db.exec('DELETE FROM kas')
      for (const k of d.kas || []) db.prepare('INSERT INTO kas(id, tgl, jenis, jumlah, ket) VALUES(?,?,?,?,?)').run(k.id, k.tgl, k.jenis, +k.jumlah || 0, k.ket || '')
    }
    db.exec('COMMIT')
  } catch (e) {
    if (mulai) db.exec('ROLLBACK')
    console.error(e)
    return balik('gagal')
  }
  return balik('berhasil')
}
