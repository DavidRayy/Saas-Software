import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'

const rp = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID')

export default async function Pelanggan({ searchParams }: { searchParams: Promise<{ bulan?: string; tahun?: string; cari?: string; lihat?: string }> }) {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
  const sp = await searchParams
  const kini = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 7)
  const bulan = sp.bulan === 'semua' ? '' : /^\d{4}-\d{2}$/.test(sp.bulan ?? '') ? sp.bulan! : kini
  const tahun = /^\d{4}$/.test(sp.tahun ?? '') ? sp.tahun! : ''
  const periode = tahun || bulan
  const cari = (sp.cari ?? '').trim().toLowerCase()
  const lihat = sp.lihat
  const dasar = `/pelanggan?${tahun ? `tahun=${tahun}` : `bulan=${bulan || 'semua'}`}&cari=${encodeURIComponent(sp.cari ?? '')}`
  const rinci = lihat === undefined ? [] : db.prepare(`SELECT b.barang,
    SUM(CASE WHEN b.satuan='Box' THEN b.qty ELSE 0 END) box,
    SUM(CASE WHEN b.satuan='Box' THEN b.qty * b.harga ELSE 0 END) jbox,
    SUM(CASE WHEN b.satuan='Box' THEN 0 ELSE b.qty END) pcs,
    SUM(CASE WHEN b.satuan='Box' THEN 0 ELSE b.qty * b.harga END) jpcs,
    SUM(b.qty * b.harga) total
    FROM trx t JOIN baris b ON b.trx_id=t.id
    WHERE t.jenis='jual' AND substr(t.tgl,1,?+0)=? AND lower(trim(t.nama))=lower(trim(?))
    GROUP BY b.barang ORDER BY total DESC`)
    .all(String(periode.length), periode, lihat) as { barang: string; box: number; jbox: number; pcs: number; jpcs: number; total: number }[]
  const tot = (k: 'box' | 'jbox' | 'pcs' | 'jpcs' | 'total') => rinci.reduce((a, x) => a + x[k], 0)
  const data = (db.prepare(`SELECT MAX(trim(t.nama)) nama, COUNT(DISTINCT t.id) faktur,
    SUM(b.qty * b.harga) total, SUM(CASE WHEN t.lunas=0 THEN b.qty * b.harga ELSE 0 END) belum
    FROM trx t JOIN baris b ON b.trx_id=t.id
    WHERE t.jenis='jual' AND substr(t.tgl,1,?+0)=?
    GROUP BY lower(trim(t.nama)) ORDER BY total DESC`)
    .all(String(periode.length), periode) as { nama: string; faktur: number; total: number; belum: number }[])
    .filter((x) => (x.nama ?? '').toLowerCase().includes(cari))
  const jumlah = (k: 'faktur' | 'total' | 'belum') => data.reduce((a, x) => a + x[k], 0)
  const sel = 'border p-2 text-right whitespace-nowrap'
  return (
    <main className="papan mx-auto">
      <div className="bar"><h1>Penjualan per pelanggan</h1></div>
      <div className="isi">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <form className="flex flex-wrap items-center gap-2">
          <input type="month" name="bulan" defaultValue={bulan || kini} className="px-2" />
          <input name="cari" placeholder="Cari pelanggan" defaultValue={sp.cari ?? ''} className="px-3" />
          <button className="utama">Tampilkan</button>
          <Link href="/pelanggan?bulan=semua" className="px-2">Semua waktu</Link>
        </form>
        <form className="flex flex-wrap items-center gap-2">
          <input type="number" name="tahun" min="2000" max="9999" required defaultValue={tahun || kini.slice(0, 4)} className="w-28 px-3" />
          <button>Tampilkan per tahun</button>
        </form>
      </div>
      <h2 className="mb-2">{tahun ? `Tahun ${tahun}` : bulan ? `Bulan ${bulan}` : 'Semua waktu'}</h2>
      {lihat !== undefined && (
        <section className="mb-6">
          <div className="mb-2 flex gap-4">
            <h3 className="font-bold">Barang dibeli: {lihat || '(tanpa nama)'}</h3>
            <Link href={dasar} className="underline">Tutup</Link>
          </div>
          <div className="kartu overflow-x-auto">
            <table className="tabel pel-tabel rinci w-full">
              <thead>
                <tr>{['Barang', 'Box', 'Jual Box', 'Pcs', 'Jual Pcs', 'Total'].map((h) => <th key={h} className="border p-2">{h}</th>)}</tr>
              </thead>
              <tbody>
                <tr className="total font-bold">
                  <td className="border p-2">TOTAL</td>
                  <td className={sel}>{tot('box')}</td>
                  <td className={sel}>{rp(tot('jbox'))}</td>
                  <td className={sel}>{tot('pcs')}</td>
                  <td className={sel}>{rp(tot('jpcs'))}</td>
                  <td className={sel}>{rp(tot('total'))}</td>
                </tr>
                {rinci.map((r) => (
                  <tr key={r.barang}>
                    <td className="border p-2">{r.barang}</td>
                    <td className={sel}>{r.box}</td>
                    <td className={sel}>{rp(r.jbox)}</td>
                    <td className={sel}>{r.pcs}</td>
                    <td className={sel}>{rp(r.jpcs)}</td>
                    <td className={sel}>{rp(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <div className="kartu overflow-x-auto">
        <table className="tabel pel-tabel w-full">
          <thead>
            <tr>{['Pelanggan', 'Jumlah faktur', 'Total beli', 'Barang dibeli', 'Belum dibayar'].map((h) => <th key={h} className="border p-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            <tr className="total font-bold">
              <td className="border p-2">TOTAL</td>
              <td className={sel}>{jumlah('faktur')}</td>
              <td className={sel}>{rp(jumlah('total'))}</td>
              <td className={sel} />
              <td className={sel}>{rp(jumlah('belum'))}</td>
            </tr>
            {data.map((x) => (
              <tr key={x.nama}>
                <td className="border p-2">{x.nama || '(tanpa nama)'}</td>
                <td className={sel}>{x.faktur}</td>
                <td className={sel}>{rp(x.total)}</td>
                <td className={sel}><Link href={`${dasar}&lihat=${encodeURIComponent(x.nama ?? '')}`} className="tombol-kecil">Lihat</Link></td>
                <td className={x.belum > 0 ? `${sel} merah font-bold` : sel}>{rp(x.belum)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.length === 0 && <p className="mt-3">Belum ada penjualan.</p>}
      </div>
    </main>
  )
}
