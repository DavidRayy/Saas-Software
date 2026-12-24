import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { sesiSah } from '@/lib/auth'
import Pulih from './Pulih'

export default async function Cadangan({ searchParams }: { searchParams: Promise<{ pesan?: string }> }) {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
  const { pesan } = await searchParams
  return (
    <main className="papan mx-auto">
      <div className="bar"><h1>Cadangan</h1></div>
      <div className="isi">
        {pesan && <p className={pesan === 'berhasil' ? 'sukses mb-4' : 'peringatan mb-4'}>{pesan === 'berhasil' ? 'Data berhasil dipulihkan.' : 'Gagal. Data tidak diubah.'}</p>}
        <div className="dua">
          <section className="kartu">
            <h2>Unduh cadangan</h2>
            <p className="label mb-4 mt-1">Simpan salinan semua data ke laptop. Lakukan tiap sore.</p>
            <a href="/cadangan/unduh" className="tombol-unduh">Unduh cadangan data</a>
          </section>
          <section className="kartu">
            <h2>Pulihkan cadangan</h2>
            <p className="peringatan mb-4 mt-2">Data sekarang akan diganti dengan isi file cadangan.</p>
            <Pulih />
          </section>
        </div>
      </div>
    </main>
  )
}
