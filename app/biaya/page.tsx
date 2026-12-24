import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { randomUUID } from 'node:crypto'
import Link from 'next/link'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'
import { TombolHapus } from '../pembelian/Form'

async function cekLogin() {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
}

async function simpan(form: FormData) {
  'use server'
  await cekLogin()
  const id = String(form.get('id') ?? ''), tgl = String(form.get('tgl') ?? '')
  const nama = String(form.get('nama') ?? '').trim(), jml = Number(form.get('jml'))
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl) || !(jml > 0)) redirect('/biaya')
  if (id) db.prepare("UPDATE trx SET tgl=?, nama=?, jumlah=? WHERE id=? AND jenis='biaya'").run(tgl, nama, jml, id)
  else db.prepare(`INSERT INTO trx(id, jenis, tgl, tempo, no, nama, jumlah, kredit, lunas)
    VALUES(?, 'biaya', ?, '', '', ?, ?, 0, 1)`).run(randomUUID(), tgl, nama, jml)
  redirect(`/biaya?bulan=${tgl.slice(0, 7)}`)
}

async function hapus(form: FormData) {
  'use server'
  await cekLogin()
  db.prepare("DELETE FROM trx WHERE id=? AND jenis='biaya'").run(String(form.get('id')))
  redirect('/biaya')
}

type Biaya = { id: string; tgl: string; nama: string; jumlah: number }

export default async function Halaman({ searchParams }: { searchParams: Promise<{ bulan?: string; ubah?: string }> }) {
  await cekLogin()
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const sp = await searchParams
  const bulan = /^\d{4}-\d{2}$/.test(sp.bulan ?? '') ? sp.bulan! : hariIni.slice(0, 7)
  const data = db.prepare(`SELECT id, tgl, nama, jumlah FROM trx
    WHERE jenis='biaya' AND substr(tgl, 1, 7)=? ORDER BY tgl DESC, rowid DESC`).all(bulan) as Biaya[]
  const x = data.find((d) => d.id === sp.ubah)
  const rp = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID')
  const kotak = 'rounded border p-2'
  return (
    <main className="papan mx-auto">
      <div className="bar"><h1>Biaya</h1></div>
      <div className="isi">
        <section className="kartu mb-6">
          <h2 className="mb-3">{x ? 'Ubah biaya' : 'Biaya baru'}</h2>
          <form key={x?.id ?? 'baru'} action={simpan} className="grid gap-2 sm:grid-cols-4">
            <input type="hidden" name="id" value={x?.id ?? ''} />
            <input name="tgl" type="date" required defaultValue={x?.tgl ?? hariIni} className={kotak} />
            <input name="nama" placeholder="Keterangan" defaultValue={x?.nama} className={kotak} />
            <input name="jml" type="number" min="1" required placeholder="Jumlah (Rp)" defaultValue={x?.jumlah} className={kotak} />
            <button className="utama p-2">{x ? 'Simpan perubahan' : 'Simpan'}</button>
            {x && <Link href={`/biaya?bulan=${bulan}`}>Batal</Link>}
          </form>
        </section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2>Total: {rp(data.reduce((a, d) => a + d.jumlah, 0))}</h2>
          <form className="flex gap-2">
            <input type="month" name="bulan" defaultValue={bulan} className="px-2" />
            <button className="utama">Tampilkan</button>
          </form>
        </div>
        {!data.length ? <p>Tidak ada data.</p> : (
          <div className="kartu overflow-x-auto">
            <table className="tabel biaya-tabel w-full border-collapse">
              <thead><tr><th>Tanggal</th><th>Keterangan</th><th>Jumlah</th><th>Aksi</th></tr></thead>
              <tbody>
                {data.map((d) => (
                  <tr key={d.id}>
                    <td className="whitespace-nowrap">{d.tgl}</td>
                    <td>{d.nama || '-'}</td>
                    <td className="whitespace-nowrap"><b>{rp(d.jumlah)}</b></td>
                    <td>
                      <div className="aksi-biaya">
                        <Link href={`/biaya?bulan=${bulan}&ubah=${d.id}`}>Ubah</Link>
                        <form action={hapus}><input type="hidden" name="id" value={d.id} /><TombolHapus /></form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  )
}
