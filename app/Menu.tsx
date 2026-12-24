'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const daftar = [
  ['/', 'Beranda', 'M3 11l9-8 9 8M5 10v10h14V10'],
  ['/penjualan', 'Penjualan', 'M5 19L19 5M9 5h10v10'],
  ['/pembelian', 'Pembelian', 'M19 5L5 19M15 19H5V9'],
  ['/biaya', 'Biaya', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'],
  ['/barang', 'Barang', 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10'],
  ['/ringkasan', 'Ringkasan', 'M4 20V10M10 20V4M16 20v-7M22 20H2'],
  ['/pelanggan', 'Pelanggan', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6'],
  ['/kas', 'Kas', 'M3 6h18v13H3zM3 10h18M16 15h2'],
  ['/cadangan', 'Cadangan', 'M12 3v12M7 10l5 5 5-5M4 21h16'],
]

export default function Menu() {
  const path = usePathname()
  if (path === '/login') return null
  return (
    <aside className="menu">
      <b>Saas-Software</b>
      {daftar.map(([href, nama, ikon]) => (
        <Link key={href} href={href} className={path === href ? 'aktif' : ''}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ikon} /></svg>
          {nama}
        </Link>
      ))}
    </aside>
  )
}
