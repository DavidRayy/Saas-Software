import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { sesiSah } from '@/lib/auth'
import { hitungStok } from '@/lib/stok'

const rp = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID')

export default async function Ringkasan({ searchParams }: { searchParams: Promise<{ bulan?: string; tahun?: string; cari?: string }> }) {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
  const sp = await searchParams
  const kini = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 7)
  const bulan = sp.bulan === 'semua' ? '' : /^\d{4}-\d{2}$/.test(sp.bulan ?? '') ? sp.bulan! : kini
  const tahun = /^\d{4}$/.test(sp.tahun ?? '') ? sp.tahun! : ''
  const periode = tahun || bulan
  const cari = (sp.cari ?? '').trim().toLowerCase()
  const urut = (sp as { urut?: string }).urut ?? ''
  const m = new Map<string, { nama: string; box: number; pcs: number; jbox: number; jpcs: number; jual: number; hpp: number; tanpa: number }>()
  const stok = hitungStok((omzet, hpp, tgl, nama, satuan, qty) => {
    if (!tgl.startsWith(periode)) return
    const x = m.get(nama) ?? { nama, box: 0, pcs: 0, jbox: 0, jpcs: 0, jual: 0, hpp: 0, tanpa: 0 }
    if (satuan === 'Box') { x.box += qty; x.jbox += omzet }
    else { x.pcs += qty; x.jpcs += omzet }
    x.jual += omzet
    if (hpp === null) x.tanpa += omzet
    else x.hpp += hpp
    m.set(nama, x)
  })
  const data = [...new Set(stok.map((s) => s.nama))]
    .filter((n) => n.toLowerCase().includes(cari))
    .map((n) => m.get(n) ?? { nama: n, box: 0, pcs: 0, jbox: 0, jpcs: 0, jual: 0, hpp: 0, tanpa: 0 })
    .sort((a, b) => (urut === 'box' ? b.box - a.box : urut === 'pcs' ? b.pcs - a.pcs : 0) || b.jual - a.jual || a.nama.localeCompare(b.nama))
  const total = data.reduce((t, x) => ({ box: t.box + x.box, pcs: t.pcs + x.pcs, jbox: t.jbox + x.jbox, jpcs: t.jpcs + x.jpcs, jual: t.jual + x.jual, hpp: t.hpp + x.hpp, tanpa: t.tanpa + x.tanpa }),
    { box: 0, pcs: 0, jbox: 0, jpcs: 0, jual: 0, hpp: 0, tanpa: 0 })
  const dasar = `/ringkasan?${tahun ? `tahun=${tahun}` : `bulan=${bulan || 'semua'}`}&cari=${encodeURIComponent(sp.cari ?? '')}`
  const sel = 'border p-2 text-right whitespace-nowrap'
  const isi = (x: { box: number; pcs: number; jbox: number; jpcs: number; jual: number; hpp: number; tanpa: number }) => {
    const ada = x.jual - x.tanpa
    return (
      <>
        <td className={sel}>{x.box}</td>
        <td className={sel}>{rp(x.jbox)}</td>
        <td className={sel}>{x.pcs}</td>
        <td className={sel}>{rp(x.jpcs)}</td>
        <td className={sel}>{rp(x.jual)}</td>
        <td className={sel}>{ada > 0 ? rp(x.hpp) : x.jual > 0 ? 'belum ada' : '-'}</td>
        <td className={sel}>{ada > 0 ? rp(ada - x.hpp) : '-'}</td>
        <td className={sel}>{x.tanpa > 0 ? rp(x.tanpa) : '-'}</td>
        <td className={sel}>{ada > 0 ? (((ada - x.hpp) / ada) * 100).toFixed(1).replace('.', ',') + '%' : '-'}</td>
      </>
    )
  }
  return (
    <main className="papan mx-auto">
      <div className="bar"><h1>Ringkasan penjualan barang</h1></div>
      <div className="isi">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <form className="flex flex-wrap items-center gap-2">
            <input type="month" name="bulan" defaultValue={bulan || kini} className="px-2" />
            <input name="cari" placeholder="Cari barang" defaultValue={sp.cari ?? ''} className="px-3" />
            <button className="utama">Tampilkan</button>
            <Link href="/ringkasan?bulan=semua" className="px-2">Semua waktu</Link>
          </form>
          <form className="flex flex-wrap items-center gap-2">
            <input type="number" name="tahun" min="2000" max="9999" required defaultValue={tahun || kini.slice(0, 4)} className="w-28 px-3" />
            <button>Tampilkan per tahun</button>
          </form>
        </div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2>{tahun ? `Tahun ${tahun}` : bulan ? `Bulan ${bulan}` : 'Semua waktu'}</h2>
          <div className="urutan">Urutkan:
            {[['', 'Total jual'], ['box', 'Box'], ['pcs', 'Pcs']].map(([k, l]) => (
              <Link key={l} href={k ? `${dasar}&urut=${k}` : dasar} className={(urut === 'box' || urut === 'pcs' ? urut : '') === k ? 'aktif' : ''}>{l}</Link>
            ))}
          </div>
        </div>
        <div className="kartu overflow-x-auto">
          <table className="tabel ringkas-tabel w-full">
            <thead>
              <tr>{['Barang', 'Box', 'Jual Box', 'Pcs', 'Jual Pcs', 'Total jual', 'HPP', 'Laba kotor', 'Jual tanpa HPP', 'Margin'].map((h) => <th key={h}>{h}</th>)}</tr>
            </thead>
            <tbody>
              <tr className="total font-bold">
                <td className="border p-2">TOTAL</td>
                {isi(total)}
              </tr>
              {data.map((x) => (
                <tr key={x.nama}>
                  <td className="border p-2">{x.nama}</td>
                  {isi(x)}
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
