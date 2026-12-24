import { NextResponse, type NextRequest } from 'next/server'
import { publik, sesiAsli } from '@/lib/auth'

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname
  if (sesiAsli(req.cookies.get('sesi')?.value)) return
  if (publik()) {
    if (path === '/cadangan/pulih') return new NextResponse('Dikunci saat mode publik', { status: 403 })
    return
  }
  if (path !== '/login') return NextResponse.redirect(new URL('/login', req.url))
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
