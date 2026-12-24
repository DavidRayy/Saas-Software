import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'node:crypto'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'
import { TombolHapus } from '../pembelian/Form'

async function cekLogin() {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
}

async function simpan(form: FormData) {
  'use server'
  await cekLogin()
  const tgl = String(form.get('tgl'))
  const jenis = String(form.get('jenis'))
  const teks = String(form.get('jumlah'))
  const jumlah = Number(teks)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl) || !['awal', 'masuk', 'ambil', 'terima', 'bayar'].includes(jenis) || teks === '' || !(jumlah >= 0)) return
  if (jenis === 'awal') db.exec("DELETE FROM kas WHERE jenis='awal'")
  db.prepare('INSERT INTO kas(id, tgl, jenis, jumlah, ket) VALUES(?,?,?,?,?)')
    .run(randomUUID(), tgl, jenis, jumlah, String(form.get('ket') ?? '').trim())
  revalidatePath('/kas')
  revalidatePath('/')
}

async function hapus(form: FormData) {
  'use server'
  await cekLogin()
  db.prepare('DELETE FROM kas WHERE id=?').run(String(form.get('id')))
  revalidatePath('/kas')
  revalidatePath('/')
}

const nama: Record<string, string> = { awal: 'Uang awal', masuk: 'Modal masuk', ambil: 'Ambil pribadi', terima: 'Terima nota lama', bayar: 'Bayar nota lama' }

export default async function Kas() {
  await cekLogin()
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  const data = db.prepare('SELECT * FROM kas ORDER BY tgl DESC, rowid DESC').all() as
    { id: string; tgl: string; jenis: string; jumlah: number; ket: string }[]
  const kotak = 'rounded border p-2'
  return (
    <main className="papan mx-auto">
      <div className="bar"><h1>Kas</h1></div>
      <div className="isi">
        <section className="kartu mb-6">
          <h2>Catat kas</h2>
          <p className="label mb-3">Uang awal = uang tunai dan rekening pada pagi hari tanggal itu, sebelum ada transaksi. Mengisi uang awal lagi akan mengganti yang lama.</p>
          <form action={simpan} className="grid gap-2 sm:grid-cols-5">
            <input type="date" name="tgl" defaultValue={hariIni} required className={kotak} />
            <select name="jenis" className={kotak}>
              {Object.entries(nama).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input type="number" name="jumlah" min="0" required placeholder="Jumlah (Rp)" className={kotak} />
            <input name="ket" placeholder="Keterangan (nama, no. nota)" className={kotak} />
            <button className="utama px-4 py-2">Simpan</button>
          </form>
        </section>
        <h2 className="mb-2">Riwayat kas</h2>
        {!data.length ? <p>Belum ada catatan.</p> : (
          <div className="kartu overflow-x-auto">
            <table className="tabel kas-tabel w-full border-collapse">
              <thead><tr>{['Tanggal', 'Jenis', 'Keterangan', 'Jumlah', 'Aksi'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {data.map((k) => (
                  <tr key={k.id}>
                    <td className="whitespace-nowrap">{k.tgl}</td>
                    <td className="whitespace-nowrap">{nama[k.jenis]}</td>
                    <td>{k.ket || '-'}</td>
                    <td className={`whitespace-nowrap font-bold ${['masuk', 'terima'].includes(k.jenis) ? 'hijau' : ['ambil', 'bayar'].includes(k.jenis) ? 'merah' : ''}`}>Rp{Math.round(k.jumlah).toLocaleString('id-ID')}</td>
                    <td><form action={hapus} className="aksi-kas"><input type="hidden" name="id" value={k.id} /><TombolHapus /></form></td>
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
