import { cookies } from 'next/headers'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'

export async function GET() {
  if (!sesiSah((await cookies()).get('sesi')?.value)) return new Response('Tidak diizinkan', { status: 401 })
  const items = db.prepare('SELECT nama n, box, awal, modal, awal_box, modal_box FROM barang ORDER BY rowid').all()
  const baris = db.prepare('SELECT barang n, qty q, satuan s, isi, harga h FROM baris WHERE trx_id=? ORDER BY urut')
  const trx = (db.prepare('SELECT * FROM trx ORDER BY rowid').all() as Record<string, any>[]).map((x) => ({
    id: x.id, t: x.jenis, tgl: x.tgl, tempo: x.tempo, no: x.no, nama: x.nama,
    kredit: !!x.kredit, lunas: !!x.lunas, tgl_lunas: x.tgl_lunas || '',
    ...(x.jenis === 'biaya' ? { jml: x.jumlah } : { baris: baris.all(x.id) }),
  }))
  const tgl = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  return new Response(JSON.stringify({ items, trx, kas: db.prepare('SELECT * FROM kas ORDER BY rowid').all() }), { headers: {
    'Content-Type': 'application/json',
    'Content-Disposition': `attachment; filename="cadangan-alkes-${tgl}.json"`,
  } })
}
