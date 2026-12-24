import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto'

const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const sign = (v: string) => {
  const key = process.env.SESSION_SECRET
  if (!key) throw new Error('SESSION_SECRET kosong')
  return createHmac('sha256', key).update(v).digest('hex')
}

export function cekPassword(pw: string) {
  const [salt, hash] = (process.env.ADMIN_HASH ?? '').split(':')
  return !!hash && same(scryptSync(pw, salt, 64).toString('hex'), hash)
}
export function buatSesi() {
  const exp = String(Date.now() + 90 * 864e5)
  return `${exp}.${sign(exp)}`
}
export function sesiAsli(token?: string) {
  const [exp, sig] = (token ?? '').split('.')
  return !!sig && Number(exp) > Date.now() && same(sig, sign(exp))
}
export const publik = () => Date.now() < Number(process.env.PUBLIK_SAMPAI || 0)
export const sesiSah = (token?: string) => publik() || sesiAsli(token)
