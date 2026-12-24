import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ShoppingBag, TrendingUp, Percent, Wallet, Search, Download, Filter } from 'lucide-react'
import Grafik from './Grafik'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'
import { hitungStok } from '@/lib/stok'

async function keluar() {
  'use server'
  ;(await cookies()).delete('sesi')
  redirect('/login')
}

export default async function Home({ searchParams }: { searchParams: Promise<{ bulan?: string; tahun?: string }> }) {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
  const sp = await searchParams
  const kini = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 7)
  const bulan = sp.bulan === 'semua' ? '' : /^\d{4}-\d{2}$/.test(sp.bulan ?? '') ? sp.bulan! : kini
  const tahun = /^\d{4}$/.test(sp.tahun ?? '') ? sp.tahun! : ''
  const periode = tahun || bulan
  let jual = 0, laba = 0, tanpa = 0
  const stok = hitungStok((omzet, hpp, tgl) => {
    if (!tgl.startsWith(periode)) return
    jual += omzet
    if (hpp === null) tanpa += omzet
    else laba += omzet - hpp
  })
  const jumlah = (sql: string, ...p: string[]) => (db.prepare(sql).get(...p) as { n: number }).n
  const biaya = jumlah("SELECT COALESCE(SUM(jumlah),0) n FROM trx WHERE jenis='biaya' AND substr(tgl,1,?+0)=?",
    String(periode.length), periode)
  const belumLunas = (jenis: 'jual' | 'beli') => jumlah(`SELECT COALESCE(SUM(b.qty*b.harga),0) n
    FROM trx t JOIN baris b ON b.trx_id=t.id WHERE t.lunas=0 AND t.jenis=?`, jenis)
  const aset = stok.reduce((a, s) => a + (s.avg !== null && s.stok > 0 ? s.stok * s.avg : 0), 0)
  const minus = stok.filter((s) => s.stok < 0)
  const kas = (jenis: 'jual' | 'beli') => jumlah(`SELECT COALESCE(SUM(b.qty*b.harga),0) n
    FROM trx t JOIN baris b ON b.trx_id=t.id WHERE t.jenis=?
    AND ((t.kredit=0 AND substr(t.tgl,1,?+0)=?)
      OR (t.kredit=1 AND t.lunas=1 AND t.tgl_lunas<>'' AND substr(t.tgl_lunas,1,?+0)=?))`,
    jenis, String(periode.length), periode, String(periode.length), periode)
  const nota = (j: 'terima' | 'bayar') => jumlah('SELECT COALESCE(SUM(jumlah),0) n FROM kas WHERE jenis=? AND substr(tgl,1,?+0)=?', j, String(periode.length), periode)
  const masuk = kas('jual') + nota('terima')
  const keluarKas = kas('beli') + biaya + nota('bayar')
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const [th, bl] = kini.split('-').map(Number)
  const depan = bl === 12 ? `${th + 1}-01` : `${th}-${String(bl + 1).padStart(2, '0')}`
  const tagihan = (jenis: 'jual' | 'beli', dari: string, sampai: string) => jumlah(`SELECT COALESCE(SUM(b.qty*b.harga),0) n
    FROM trx t JOIN baris b ON b.trx_id=t.id WHERE t.jenis=? AND t.lunas=0 AND t.tempo>=? AND t.tempo<=?`, jenis, dari, sampai)
  const tanpaTgl = jumlah("SELECT count(*) n FROM trx WHERE kredit=1 AND lunas=1 AND COALESCE(tgl_lunas,'')=''")
  const hariIni2 = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const awal = db.prepare("SELECT tgl, jumlah FROM kas WHERE jenis='awal'").get() as { tgl: string; jumlah: number } | undefined
  let saldo = 0
  if (awal) {
    const faktur = jumlah(`SELECT COALESCE(SUM(CASE t.jenis WHEN 'jual' THEN 1 ELSE -1 END * b.qty * b.harga),0) n
      FROM trx t JOIN baris b ON b.trx_id=t.id
      WHERE (t.kredit=0 AND t.tgl>=? AND t.tgl<=?) OR (t.kredit=1 AND t.lunas=1 AND t.tgl_lunas>=? AND t.tgl_lunas<=?)`,
      awal.tgl, hariIni2, awal.tgl, hariIni2)
    const ongkos = jumlah("SELECT COALESCE(SUM(jumlah),0) n FROM trx WHERE jenis='biaya' AND tgl>=? AND tgl<=?", awal.tgl, hariIni2)
    const lain = jumlah("SELECT COALESCE(SUM(CASE WHEN jenis IN('masuk','terima') THEN jumlah ELSE -jumlah END),0) n FROM kas WHERE jenis<>'awal' AND tgl>=? AND tgl<=?", awal.tgl, hariIni2)
    saldo = awal.jumlah + faktur - ongkos + lain
  }
  const rp = (n: number) => (n < 0 ? '-' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID')
  const pendek = (n: number) => Math.abs(n) >= 1e9 ? (n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M'
    : Math.abs(n) >= 1e6 ? (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'
    : Math.abs(n) >= 1e3 ? (n / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 }) + ' rb' : String(Math.round(n))
  const panjang = periode.length === 7 ? 10 : 7
  const potong = String(panjang), lebar = String(periode.length)

  const arus = db.prepare(`SELECT substr(tgl,1,?+0) k, arah, SUM(n) n FROM (
      SELECT CASE WHEN t.kredit=0 THEN t.tgl ELSE t.tgl_lunas END tgl, CASE t.jenis WHEN 'jual' THEN 'm' ELSE 'k' END arah, b.qty*b.harga n
        FROM trx t JOIN baris b ON b.trx_id=t.id WHERE t.jenis IN('jual','beli') AND (t.kredit=0 OR (t.lunas=1 AND t.tgl_lunas<>''))
      UNION ALL SELECT tgl, 'k', jumlah FROM trx WHERE jenis='biaya'
      UNION ALL SELECT tgl, CASE jenis WHEN 'terima' THEN 'm' ELSE 'k' END, jumlah FROM kas WHERE jenis IN('terima','bayar')
    ) WHERE substr(tgl,1,?+0)=? GROUP BY 1, 2`).all(potong, lebar, periode) as { k: string; arah: string; n: number }[]
  const ongkosPer = db.prepare("SELECT substr(tgl,1,?+0) k, SUM(jumlah) n FROM trx WHERE jenis='biaya' AND substr(tgl,1,?+0)=? GROUP BY 1")
    .all(potong, lebar, periode) as { k: string; n: number }[]
  const labaPer = new Map<string, number>()
  hitungStok((omzet, hpp, tgl) => {
    if (!tgl.startsWith(periode) || hpp === null) return
    const k = tgl.slice(0, panjang)
    labaPer.set(k, (labaPer.get(k) ?? 0) + omzet - hpp)
  })
  const kunci = periode.length === 7
    ? Array.from({ length: new Date(Number(periode.slice(0, 4)), Number(periode.slice(5)), 0).getDate() }, (_, i) => `${periode}-${String(i + 1).padStart(2, '0')}`)
    : periode.length === 4
      ? Array.from({ length: 12 }, (_, i) => `${periode}-${String(i + 1).padStart(2, '0')}`)
      : [...new Set([...arus.map((x) => x.k), ...ongkosPer.map((x) => x.k), ...labaPer.keys()])].sort().slice(-24)
  const titik = kunci.map((k) => ({
    k,
    masuk: arus.find((x) => x.k === k && x.arah === 'm')?.n ?? 0,
    keluar: arus.find((x) => x.k === k && x.arah === 'k')?.n ?? 0,
    laba: labaPer.get(k) ?? 0,
    biaya: ongkosPer.find((x) => x.k === k)?.n ?? 0,
  }))
  const puncakKas = Math.max(1, ...titik.map((t) => Math.max(t.masuk, t.keluar)))
  const puncakLaba = Math.max(1, ...titik.map((t) => Math.max(Math.abs(t.laba), t.biaya)))
  const x = (i: number) => titik.length > 1 ? (i / (titik.length - 1)) * 600 : 300
  const garis = (f: 'masuk' | 'keluar') => titik.map((t, i) => `${x(i)},${170 - (t[f] / puncakKas) * 160}`).join(' ')
  const tandaTgl = (k = '') => k.length === 10 ? k.slice(8) + '/' + k.slice(5, 7) : k.slice(5) + '/' + k.slice(0, 4)

  const namaBulan = (s: string) => new Date(s + '-01T00:00:00Z').toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const judul = tahun ? `Tahun ${tahun}` : bulan ? namaBulan(bulan) : 'Semua waktu'
  const lalu = periode.length === 4 ? String(Number(periode) - 1)
    : periode.length === 7 ? new Date(Date.UTC(Number(periode.slice(0, 4)), Number(periode.slice(5)) - 2, 1)).toISOString().slice(0, 7) : ''
  let jualLalu = 0, labaLalu = 0
  if (lalu) hitungStok((omzet, hpp, tgl) => {
    if (!tgl.startsWith(lalu)) return
    jualLalu += omzet
    if (hpp !== null) labaLalu += omzet - hpp
  })
  const bersihLalu = lalu ? labaLalu - jumlah("SELECT COALESCE(SUM(jumlah),0) n FROM trx WHERE jenis='biaya' AND substr(tgl,1,?+0)=?", String(lalu.length), lalu) : 0
  const banding = (kini: number, dulu: number) => {
    if (!lalu || dulu === 0) return <small className="label">Belum ada pembanding</small>
    const p = ((kini - dulu) / Math.abs(dulu)) * 100
    return <small className={p < 0 ? 'merah' : 'hijau'}>{p < 0 ? '▼ ' : '▲ '}{Math.abs(p).toFixed(1).replace('.', ',')}% <span className="label">vs {lalu.length === 4 ? lalu : namaBulan(lalu)}</span></small>
  }
  const adaHpp = jual - tanpa

  const baru = db.prepare(`SELECT t.id, t.tgl, t.jenis, t.no, t.nama, t.kredit, t.lunas,
    CASE t.jenis WHEN 'biaya' THEN t.jumlah ELSE (SELECT SUM(qty*harga) FROM baris WHERE trx_id=t.id) END total
    FROM trx t ORDER BY t.tgl DESC, t.rowid DESC LIMIT 8`).all() as
    { id: string; tgl: string; jenis: string; no: string; nama: string; kredit: number; lunas: number; total: number }[]
  const namaJenis: Record<string, string> = { jual: 'Penjualan', beli: 'Pembelian', biaya: 'Biaya' }

  const panel = (nama: string, data: [string, number, string?][]) => (
    <section className="kartu">
      <h2 className="mb-2">{nama}</h2>
      {data.map(([l, n, w]) => (
        <div key={l} className="baris-angka"><span>{l}</span><b className={n < 0 ? 'merah' : w}>{rp(n)}</b></div>
      ))}
    </section>
  )
  const posisi: [string, number, string][] = [['Nilai stok', aset, '#2563eb'], ['Piutang', belumLunas('jual'), '#0d9488'], ['Utang', belumLunas('beli'), '#94a3b8']]
  const puncakPosisi = Math.max(1, ...posisi.map((p) => p[1]))

  return (
    <main className="papan mx-auto">
      <div className="bar">
        <h1>Dashboard</h1>
        <form action="/penjualan" className="cari">
          <Search size={16} />
          <input name="cari" placeholder="Cari no faktur jual" aria-label="Cari no faktur jual" />
        </form>
      </div>
      <div className="isi">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="judul">Laporan Keuangan</h2>
        <div className="flex flex-wrap gap-2">
          <a href="/cadangan/unduh" className="tombol"><Download size={16} />Unduh cadangan</a>
          <button form="saring" className="utama inline-flex items-center gap-1.5"><Filter size={15} />Terapkan</button>
        </div>
      </div>
      <div className="dasbor">
        <div className="kolom">
          <div className="saring">
            <form id="saring" action="/">
              <label className="pilih">Bulan
                <select key={periode} name="bulan" defaultValue={bulan || kini} className="border px-2">
                  {[...new Set([bulan || kini, ...Array.from({ length: 24 }, (_, i) => new Date(Date.UTC(Number(kini.slice(0, 4)), Number(kini.slice(5)) - 1 - i, 1)).toISOString().slice(0, 7))])]
                    .map((v) => <option key={v} value={v}>{namaBulan(v)}</option>)}
                </select>
              </label>
              <label className="pilih">Tahun
                <select key={periode} name="tahun" defaultValue={tahun} className="border px-2">
                  <option value="">Per bulan</option>
                  {[...new Set([...(tahun ? [tahun] : []), ...Array.from({ length: 6 }, (_, i) => String(Number(kini.slice(0, 4)) - i))])]
                    .map((v) => <option key={v}>{v}</option>)}
                </select>
              </label>
            </form>
            <Link href="/?bulan=semua" className="py-2">Semua waktu</Link>
          </div>
          <p className="label">Ditampilkan: {judul}</p>
      <div className="empat">
        {[
          { nama: 'Penjualan', Ikon: ShoppingBag, warna: 'biru', nilai: rp(jual), bawah: banding(jual, jualLalu) },
          { nama: 'Laba bersih', Ikon: TrendingUp, warna: 'hijau-muda', nilai: rp(laba - biaya), bawah: banding(laba - biaya, bersihLalu) },
          { nama: 'Margin kotor', Ikon: Percent, warna: 'ungu', nilai: adaHpp > 0 ? ((laba / adaHpp) * 100).toFixed(1).replace('.', ',') + '%' : '-', bawah: <small className="label">dari penjualan ber-HPP</small> },
          { nama: 'Uang kas sekarang', Ikon: Wallet, warna: 'jingga', nilai: awal ? rp(saldo) : '-', bawah: awal ? <small className="label">tidak ikut filter</small> : <Link href="/kas">Isi uang awal</Link> },
        ].map(({ nama, Ikon, warna, nilai, bawah }) => (
          <div key={nama} className="kartu">
            <div className="flex items-center justify-between gap-2"><span className="label">{nama}</span><span className={`ikon ${warna}`}><Ikon size={18} /></span></div>
            <b className="angka">{nilai}</b>{bawah}
          </div>
        ))}
      </div>

          <Grafik data={titik} mana={1} />
        </div>
        <div className="kolom">
          <Grafik data={titik} mana={0} />
        <section className="kartu">
          <h2 className="mb-3">Posisi saat ini</h2>
          <div className="neraca">
            <div>
              {posisi.map(([l, n, w]) => (
                <div key={l} className="baris-angka"><span><i style={{ background: w }} />{l}</span><b>{rp(n)}</b></div>
              ))}
            </div>
            <div className="tiang">
              {posisi.map(([l, n, w]) => (
                <div key={l}><span><i style={{ height: `${(Math.max(0, n) / puncakPosisi) * 100}%`, background: w }} /></span><small>{l}</small></div>
              ))}
            </div>
          </div>
        </section>
        {minus.length > 0 && (
          <section className="kartu">
            <h2 className="mb-2">Stok minus <span className="lencana minus">{minus.length} barang</span></h2>
            <div className="gulung">
              <table className="tabel w-full border-collapse">
                <thead><tr><th>Barang</th><th>Stok</th></tr></thead>
                <tbody>
                  {minus.map((m) => (
                    <tr key={m.nama + m.satuan}><td>{m.nama}</td><td className="merah whitespace-nowrap">{m.stok} {m.satuan}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
        </div>
      </div>

      <h2 className="mb-2 mt-5">Transaksi terbaru</h2>
      <div className="kartu overflow-x-auto">
        <table className="tabel w-full border-collapse">
          <thead><tr>{['Tanggal', 'Jenis', 'No faktur', 'Nama', 'Jumlah', 'Status'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {baru.map((t) => (
              <tr key={t.id}>
                <td>{t.tgl}</td><td>{namaJenis[t.jenis]}</td><td>{t.no || '-'}</td><td>{t.nama || '-'}</td>
                <td className={t.jenis === 'jual' ? 'hijau' : 'merah'}>{t.jenis === 'jual' ? '+' : '-'}{rp(t.total ?? 0)}</td>
                <td><span className={t.kredit && !t.lunas ? 'lencana belum' : 'lencana'}>{t.kredit && !t.lunas ? 'Belum lunas' : 'Lunas'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="tiga mt-4">
        {panel('Laba rugi', [['Laba kotor', laba], ['Biaya', biaya], ['Jual tanpa HPP', tanpa]])}
        {panel('Arus kas', [['Cash masuk', masuk, 'hijau'], ['Cash keluar', keluarKas], ['Selisih', masuk - keluarKas]])}
      <div>
        {panel('Belum dibayar', [
          ['Masuk, tempo bulan ini', tagihan('jual', hariIni, kini + '-31')],
          ['Bayar, tempo bulan ini', tagihan('beli', hariIni, kini + '-31')],
          ['Masuk, tempo bulan depan', tagihan('jual', depan + '-01', depan + '-31')],
          ['Bayar, tempo bulan depan', tagihan('beli', depan + '-01', depan + '-31')],
          ['Piutang menunggak', tagihan('jual', '0000', hariIni < '1' ? '' : new Date(Date.parse(hariIni) - 86400000).toISOString().slice(0, 10))],
          ['Utang menunggak', tagihan('beli', '0000', new Date(Date.parse(hariIni) - 86400000).toISOString().slice(0, 10))],
        ])}
      </div>

      </div>

      {tanpaTgl > 0 && <p className="mt-3">{tanpaTgl} faktur kredit lunas belum punya tanggal bayar, tidak masuk arus kas.</p>}
      <form action={keluar}><button className="mt-4 px-4 py-2">Keluar</button></form>
      </div>
    </main>
  )
}
