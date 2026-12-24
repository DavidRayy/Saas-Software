import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { buatSesi, cekPassword } from '@/lib/auth'

const gagalan = new Map<string, { n: number; sampai: number }>()

async function masuk(form: FormData) {
  'use server'
  const ip = (await headers()).get('x-forwarded-for')?.split(',').pop()?.trim() || 'lokal'
  let g = gagalan.get(ip)
  if (!g || g.sampai < Date.now()) g = { n: 0, sampai: Date.now() + 15 * 60_000 }
  if (g.n >= 5) redirect('/login?gagal=2')
  g.n++
  gagalan.set(ip, g)
  if (!cekPassword(String(form.get('password')))) {
    await new Promise((r) => setTimeout(r, 1500))
    redirect('/login?gagal=1')
  }
  gagalan.delete(ip)
  const store = await cookies()
  store.set('sesi', buatSesi(), {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: 90 * 86400,
    secure: process.env.COOKIE_SECURE === '1',
  })
  redirect('/')
}

export default async function Login({ searchParams }: { searchParams: Promise<{ gagal?: string }> }) {
  const { gagal } = await searchParams
  return (
    <form action={masuk} className="mx-auto mt-24 flex max-w-xs flex-col gap-3 p-4">
      <h1 className="text-lg font-bold">Saas-Software</h1>
      <input name="password" type="password" placeholder="Password" required className="rounded border p-2" />
      {gagal && <p className="text-red-600">{gagal === '2' ? 'Terlalu banyak percobaan. Tunggu 15 menit.' : 'Password salah.'}</p>}
      <button className="rounded bg-teal-700 p-2 text-white">Masuk</button>
    </form>
  )
}
