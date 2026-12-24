'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { simpan, type Baris, type Isian } from './aksi'

const kotak = 'rounded border p-2 min-w-0'

export function TombolLunas() {
  return <button className="px-3 py-1" onClick={(e) => { if (!confirm('Tandai faktur ini lunas?')) e.preventDefault() }}>Tandai lunas</button>
}

export function TombolHapus() {
  return <button className="hapus px-3 py-1" onClick={(e) => { if (!confirm('Yakin hapus?')) e.preventDefault() }}>Hapus</button>
}

export default function Form({ barang, awal, path, pihak }: { barang: string[]; awal: Isian; path: string; pihak: string }) {
  const [f, setF] = useState(awal)
  const [q, setQ] = useState('')
  const [pesan, setPesan] = useState('')
  const [sibuk, mulai] = useTransition()
  const router = useRouter()
  const kata = q.trim().toLowerCase().split(/\s+/)
  const saran = q.trim() ? barang.filter((n) => kata.every((k) => n.toLowerCase().includes(k))).slice(0, 20) : []
  const ubah = (i: number, k: keyof Baris, v: string) =>
    setF({ ...f, baris: f.baris.map((b, j) => (j === i ? { ...b, [k]: v } : b)) })
  const total = f.baris.reduce((a, b) => a + Number(b.qty) * Number(b.harga), 0)

  return (
    <div className="kartu mb-6 grid gap-2">
      <h2 className="font-bold">{awal.id ? `Ubah faktur ${awal.no}` : 'Faktur baru'}</h2>
      <div className="grid gap-2 sm:grid-cols-4">
        <input type="date" value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} className={kotak} />
        <input placeholder="No faktur" value={f.no} onChange={(e) => setF({ ...f, no: e.target.value })} className={kotak} />
        <input placeholder={pihak} value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} className={kotak} />
        <select value={f.kredit ? '1' : ''} onChange={(e) => setF({ ...f, kredit: !!e.target.value })} className={kotak}>
          <option value="">Cash</option><option value="1">Kredit</option>
        </select>
      </div>
      {f.kredit && (
        <label className="grid gap-1 text-sm">Jatuh tempo
          <input type="date" value={f.tempo} onChange={(e) => setF({ ...f, tempo: e.target.value })} className={kotak} />
        </label>
      )}
      <input placeholder="Ketik kata kunci barang…" value={q} onChange={(e) => setQ(e.target.value)} className={kotak} />
      {saran.map((n) => (
        <button key={n} className="border-b p-1 text-left" onClick={() => {
          setF({ ...f, baris: [...f.baris, { barang: n, qty: '1', satuan: 'Pcs', harga: '' }] })
          setQ('')
        }}>{n}</button>
      ))}
      {f.baris.map((b, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <span className="flex-1">{b.barang}</span>
          <input type="number" min="0" step="any" placeholder="Qty" value={b.qty} onChange={(e) => ubah(i, 'qty', e.target.value)} className={`${kotak} w-20`} />
          <select value={b.satuan} onChange={(e) => ubah(i, 'satuan', e.target.value)} className={kotak}>
            <option>Pcs</option><option>Box</option>
          </select>
          <input type="number" min="0" step="any" placeholder="Harga/satuan" value={b.harga} onChange={(e) => ubah(i, 'harga', e.target.value)} className={`${kotak} w-32`} />
          <button onClick={() => setF({ ...f, baris: f.baris.filter((_, j) => j !== i) })} className={kotak}>×</button>
        </div>
      ))}
      <p>Total: Rp{Math.round(total).toLocaleString('id-ID')}</p>
      {pesan && <p className="text-red-600">{pesan}</p>}
      <button disabled={sibuk} className="utama p-2" onClick={() => mulai(async () => {
        const salah = await simpan(f)
        setPesan(salah)
        if (salah) return
        if (awal.id) router.push(`/${path}`)
        else setF(awal)
      })}>{awal.id ? 'Simpan perubahan' : 'Simpan'}</button>
      {awal.id && <button onClick={() => router.push(`/${path}`)} className={kotak}>Batal</button>}
    </div>
  )
}
