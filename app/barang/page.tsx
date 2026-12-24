import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'
import { hitungStok } from '@/lib/stok'
import { TombolHapus } from '../pembelian/Form'

async function cekLogin() {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
}

async function simpan(form: FormData) {
  'use server'
  await cekLogin()
  const nama = String(form.get('nama') ?? '').trim()
  const angka = (k: string) => Math.max(0, Number(form.get(k)) || 0)
  if (!nama) redirect('/barang')
  if (!form.get('ubah') && db.prepare('SELECT 1 FROM barang WHERE lower(nama)=lower(?)').get(nama))
    redirect('/barang?pesan=ada')
  db.prepare(`INSERT INTO barang(nama, box, awal, modal, awal_box, modal_box) VALUES(?,0,?,?,?,?)
    ON CONFLICT(nama) DO UPDATE SET awal=excluded.awal, modal=excluded.modal,
    awal_box=excluded.awal_box, modal_box=excluded.modal_box`)
    .run(nama, angka('awal'), angka('modal'), angka('awal_box'), angka('modal_box'))
  redirect('/barang')
}

async function hapus(form: FormData) {
  'use server'
  await cekLogin()
  const nama = String(form.get('nama') ?? '')
  if (db.prepare('SELECT 1 FROM baris WHERE barang=?').get(nama)) redirect('/barang?pesan=dipakai')
  db.prepare('DELETE FROM barang WHERE nama=?').run(nama)
  redirect('/barang')
}

async function gantiNama(form: FormData) {
  'use server'
  await cekLogin()
  const lama = String(form.get('lama') ?? ''), baru = String(form.get('baru') ?? '').trim()
  if (!baru || baru === lama) redirect('/barang')
  if (db.prepare('SELECT 1 FROM barang WHERE lower(nama)=lower(?) AND nama<>?').get(baru, lama))
    redirect('/barang?pesan=ada')
  db.exec('BEGIN')
  try {
    db.exec('PRAGMA defer_foreign_keys=ON')
    db.prepare('UPDATE barang SET nama=? WHERE nama=?').run(baru, lama)
    db.prepare('UPDATE baris SET barang=? WHERE barang=?').run(baru, lama)
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  redirect('/barang')
}

export default async function Barang({ searchParams }: { searchParams: Promise<{ q?: string; edit?: string; pesan?: string }> }) {
  await cekLogin()
  const { q = '', edit, pesan } = await searchParams
  const stok = hitungStok()
  const nama = [...new Set(stok.map((s) => s.nama))]
  const cari = (n: string, satuan: string) => stok.find((s) => s.nama === n && s.satuan === satuan)!
  const pilih = edit && nama.includes(edit) ? edit : ''
  const kata = q.toLowerCase().split(/\s+/)
  const kotak = 'rounded border p-2'
  const rp = (n: number | null) => (n === null ? '-' : 'Rp' + Math.round(n).toLocaleString('id-ID'))
  const isian = (name: string, label: string, v?: number) => (
    <label className="grid gap-1 text-sm">{label}
      <input name={name} type="number" min="0" step="any" defaultValue={v || ''} className={kotak} />
    </label>
  )
  const tampil = nama.filter((n) => kata.every((k) => n.toLowerCase().includes(k)))
  return (
    <main className="papan mx-auto">
      <div className="bar">
        <h1>Barang</h1>
        <form action="/barang" className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="Cari barang…" aria-label="Cari barang" className="px-3" />
          <button className="utama">Cari</button>
        </form>
      </div>
      <div className="isi">
        {pesan === 'dipakai' && <p className="peringatan mb-3">Barang sudah dipakai di transaksi, tidak bisa dihapus.</p>}
        {pesan === 'ada' && <p className="peringatan mb-3">Nama barang sudah ada.</p>}
        <details key={pilih || 'baru'} open={!!pilih} className="kartu lipat mb-4">
          <summary>{pilih ? `Ubah: ${pilih}` : '+ Tambah barang'}</summary>
          <form action={simpan} className="mt-3 grid gap-2 sm:grid-cols-4">
            <input type="hidden" name="ubah" value={pilih ? '1' : ''} />
            <input name="nama" placeholder="Nama barang" required defaultValue={pilih} readOnly={!!pilih} className={`${kotak} sm:col-span-4`} />
            {isian('awal', 'Stok awal Pcs', pilih ? cari(pilih, 'Pcs').awal : 0)}
            {isian('modal', 'Total nilai stok awal Pcs (Rp)', pilih ? cari(pilih, 'Pcs').modal : 0)}
            {isian('awal_box', 'Stok awal Box', pilih ? cari(pilih, 'Box').awal : 0)}
            {isian('modal_box', 'Total nilai stok awal Box (Rp)', pilih ? cari(pilih, 'Box').modal : 0)}
            <button className="utama p-2">{pilih ? 'Simpan perubahan' : 'Tambah barang'}</button>
            {pilih && <Link href="/barang" className={`${kotak} text-center`}>Batal</Link>}
          </form>
          {pilih && (
            <form action={gantiNama} className="mt-3 flex gap-2">
              <input type="hidden" name="lama" value={pilih} />
              <input name="baru" required defaultValue={pilih} aria-label="Nama baru" className={`${kotak} flex-1`} />
              <button className={kotak}>Ganti nama</button>
            </form>
          )}
        </details>
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2>{q ? `${tampil.length} dari ${nama.length} barang` : `${nama.length} barang`}</h2>
          {q && <Link href="/barang">Tampilkan semua</Link>}
        </div>
        {!tampil.length ? <p>Barang tidak ditemukan.</p> : (
          <div className="kartu overflow-x-auto">
            <table className="tabel barang-tabel w-full">
              <thead><tr>{['Barang', 'Stok Pcs', 'Modal/Pcs', 'Stok Box', 'Modal/Box', 'Aksi'].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {tampil.map((n) => {
                  const p = cari(n, 'Pcs'), b = cari(n, 'Box')
                  return (
                    <tr key={n}>
                      <td>{n}</td>
                      <td className={p.stok < 0 ? 'merah' : ''}>{p.stok}</td>
                      <td>{rp(p.avg)}</td>
                      <td className={b.stok < 0 ? 'merah' : ''}>{b.stok}</td>
                      <td>{rp(b.avg)}</td>
                      <td>
                        <div className="aksi-barang">
                          <Link href={`/barang?edit=${encodeURIComponent(n)}`}>Ubah</Link>
                          <form action={hapus}><input type="hidden" name="nama" value={n} /><TombolHapus /></form>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  )
}
