'use client'
export default function Pulih() {
  return (
    <form action="/cadangan/pulih" method="post" encType="multipart/form-data" className="grid gap-3"
      onSubmit={(e) => { if (!confirm('Ganti semua data dengan isi cadangan?')) e.preventDefault() }}>
      <input type="file" name="file" accept=".json" required />
      <button className="tombol-pulih">Pulihkan</button>
    </form>
  )
}
