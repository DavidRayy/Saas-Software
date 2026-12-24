import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'
import Form, { TombolHapus, TombolLunas } from './Form'
import { lunasi, batalLunas, hapus, type Baris, type Isian } from './aksi'

export type Cari = Promise<{ bulan?: string; hal?: string; ubah?: string; cari?: string }>
type Trx = { id: string; tgl: string; tempo: string; no: string; nama: string; kredit: number; lunas: number; total: number; isi: string }

export default async function Daftar({ jenis, searchParams }: { jenis: 'beli' | 'jual'; searchParams: Cari }) {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
  const beli = jenis === 'beli'
  const path = beli ? 'pembelian' : 'penjualan'
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const sp = await searchParams
  const bulan = /^\d{4}-\d{2}$/.test(sp.bulan ?? '') ? sp.bulan! : hariIni.slice(0, 7)
  const hal = Math.max(1, Math.floor(Number(sp.hal)) || 1)
  const barang = (db.prepare('SELECT nama FROM barang ORDER BY nama').all() as { nama: string }[]).map((b) => b.nama)
  let awal: Isian = { id: '', jenis, tgl: hariIni, tempo: '', no: '', nama: '', kredit: false, baris: [] }
  const t = sp.ubah ? db.prepare('SELECT * FROM trx WHERE id=? AND jenis=?').get(sp.ubah, jenis) as Trx | undefined : undefined
  if (t) awal = { id: t.id, jenis, tgl: t.tgl, tempo: t.tempo || '', no: t.no, nama: t.nama, kredit: !!t.kredit,
    baris: (db.prepare('SELECT barang, qty, satuan, harga FROM baris WHERE trx_id=? ORDER BY urut').all(t.id) as Record<string, unknown>[])
      .map((b): Baris => ({ barang: String(b.barang), qty: String(b.qty), satuan: String(b.satuan), harga: String(b.harga) })) }
  const pilih = `SELECT t.id, t.tgl, t.tempo, t.no, t.nama, t.kredit, t.lunas, SUM(b.qty * b.harga) total,
    group_concat(b.barang || ' × ' || b.qty || ' ' || b.satuan, ', ') isi
    FROM trx t JOIN baris b ON b.trx_id = t.id WHERE t.jenis = ?`
  const tunggak = db.prepare(`${pilih} AND t.lunas = 0 GROUP BY t.id ORDER BY t.tempo`).all(jenis) as Trx[]
  const data = db.prepare(`${pilih} AND substr(t.tgl, 1, 7) = ? GROUP BY t.id ORDER BY t.tgl DESC, t.rowid DESC LIMIT 21 OFFSET ?`)
    .all(jenis, bulan, (hal - 1) * 20) as Trx[]
  const cari = (sp.cari ?? '').trim()
  const hasil = cari ? db.prepare(`${pilih} AND instr(lower(t.no), lower(?)) > 0 GROUP BY t.id ORDER BY t.tgl DESC LIMIT 50`)
    .all(jenis, cari) as Trx[] : []
  const rp = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID')
  const pihak = beli ? 'Supplier' : 'Pelanggan'
  const tabel = (baris: Trx[]) => (
    <div className="kartu overflow-x-auto">
      <table className="tabel daftar w-full border-collapse">
        <thead><tr>{['Tanggal', 'No faktur', pihak, 'Barang', 'Jumlah', 'Status', 'Aksi'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {baris.map((x) => (
            <tr key={x.id}>
              <td className="whitespace-nowrap">{x.tgl}</td>
              <td>{x.no || '-'}</td>
              <td>{x.nama || '-'}</td>
              <td>{x.isi.replace(/\.0 (?=Pcs|Box)/g, ' ')}</td>
              <td className="whitespace-nowrap"><b>{rp(x.total)}</b></td>
              <td>
                <span className={x.kredit && !x.lunas ? 'lencana belum' : 'lencana'}>{x.kredit && !x.lunas ? 'Belum lunas' : 'Lunas'}</span>
                {!!x.kredit && !x.lunas && (
                  <small className={x.tempo && x.tempo < hariIni ? 'merah block' : 'label block'}>tempo {x.tempo || '-'}{x.tempo && x.tempo < hariIni ? ' (lewat)' : ''}</small>
                )}
              </td>
              <td>
                <div className="aksi">
                  {!x.lunas && <form action={lunasi}><input type="hidden" name="id" value={x.id} /><input type="date" name="tgl" required defaultValue={hariIni} min={x.tgl} max={hariIni} /><TombolLunas /></form>}
                  {!!x.kredit && !!x.lunas && <form action={batalLunas}><input type="hidden" name="id" value={x.id} /><button>Batal lunas</button></form>}
                  <Link href={`/${path}?ubah=${x.id}&bulan=${bulan}`}>Ubah</Link>
                  <form action={hapus}><input type="hidden" name="id" value={x.id} /><TombolHapus /></form>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
  return (
    <main className="papan mx-auto">
      <div className="bar">
        <h1>{beli ? 'Pembelian' : 'Penjualan'}</h1>
        <form className="flex gap-2">
          <input name="cari" defaultValue={cari} placeholder="Cari no faktur" aria-label="Cari no faktur" className="px-3" />
          <button>Cari</button>
        </form>
      </div>
      <div className="isi">
        {!!cari && (
          <section className="mb-6">
            <h2 className="mb-2">Hasil cari "{cari}": {hasil.length} faktur</h2>
            {!!hasil.length && tabel(hasil)}
          </section>
        )}
        <Form key={awal.id || 'baru'} barang={barang} awal={awal} path={path} pihak={pihak} />
        {!!tunggak.length && (
          <section className="mb-6">
            <h2 className="mb-2">{beli ? 'Utang' : 'Piutang'} belum lunas: {rp(tunggak.reduce((a, x) => a + x.total, 0))}</h2>
            {tabel(tunggak)}
          </section>
        )}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2>Riwayat per bulan</h2>
          <form className="flex gap-2">
            <input type="month" name="bulan" defaultValue={bulan} className="px-2" />
            <button className="utama">Tampilkan</button>
          </form>
        </div>
        {data.length ? tabel(data.slice(0, 20)) : <p>Tidak ada data.</p>}
        <div className="mt-3 flex gap-4">
          {hal > 1 && <Link href={`/${path}?bulan=${bulan}&hal=${hal - 1}`}>← Sebelumnya</Link>}
          {data.length > 20 && <Link href={`/${path}?bulan=${bulan}&hal=${hal + 1}`}>Berikutnya →</Link>}
        </div>
      </div>
    </main>
  )
}
