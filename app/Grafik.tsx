'use client'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

type Titik = { k: string; masuk: number; keluar: number; laba: number; biaya: number }

const rp = (n: number) => (n < 0 ? '-' : '') + 'Rp' + Math.abs(Math.round(n)).toLocaleString('id-ID')
const pendek = (n: number) => new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
const tgl = (k: string) => (k.startsWith('Tgl') ? k : k.length === 10 ? k.slice(8) + '/' + k.slice(5, 7) : k.slice(5) + '/' + k.slice(2, 4))
const sumbu = { tickLine: false, axisLine: false, tick: { fontSize: 12, fill: '#64748b' } }
const kotak = { borderRadius: 10, border: '1px solid #e2e7ef', boxShadow: '0 8px 24px rgb(15 23 42 / .1)' }

export default function Grafik({ data, mana }: { data: Titik[]; mana: number }) {
  const isi = [
    { judul: 'Cash masuk dan keluar', jenis: 'area', seri: [['masuk', 'Masuk', '#2563eb'], ['keluar', 'Keluar', '#94a3b8']] },
    { judul: 'Laba kotor, biaya, dan laba bersih', jenis: 'batang', seri: [['laba', 'Laba kotor', '#2563eb'], ['biaya', 'Biaya', '#f59e0b'], ['bersih', 'Laba bersih', '#16a34a']] },
  ]
  const mingguan = data.length >= 28 && data[0].k.length === 10
    ? Array.from({ length: Math.ceil(data.length / 7) }, (_, i) => {
        const hari = data.slice(i * 7, i * 7 + 7)
        const total = (f: 'masuk' | 'keluar' | 'laba' | 'biaya') => hari.reduce((s, t) => s + t[f], 0)
        return { k: `Tgl ${i * 7 + 1}-${i * 7 + hari.length}`, masuk: total('masuk'), keluar: total('keluar'), laba: total('laba'), biaya: total('biaya') }
      })
    : data
  const ada = mingguan.some((t) => t.laba || t.biaya) ? mingguan.map((t) => ({ ...t, bersih: t.laba - t.biaya })) : []
  return (
    <>
      {isi.slice(mana, mana + 1).map(({ judul, jenis, seri }) => {
        const Bagan = jenis === 'area' ? AreaChart : BarChart
        return (
          <section key={judul} className={mana ? "kartu min-w-0 grafik-laba" : "kartu min-w-0"}>
            <div className="mb-3 flex flex-wrap justify-between gap-2">
              <h2>{judul}</h2>
              <p className="legenda">{seri.map(([k, n, w]) => <span key={k}><i style={{ background: w }} />{n}</span>)}</p>
            </div>
            {jenis === 'area' ? (
              <ResponsiveContainer width="100%" height={170}>
                <Bagan data={mingguan} accessibilityLayer={false}>
                  <CartesianGrid vertical={false} stroke="#eef1f6" />
                  <XAxis dataKey="k" tickFormatter={tgl} minTickGap={20} {...sumbu} />
                  <YAxis tickFormatter={pendek} width={52} {...sumbu} />
                  <Tooltip contentStyle={kotak} formatter={(v) => rp(Number(v))} labelFormatter={(x) => tgl(String(x))} />
                  {seri.map(([x, n, w]) => <Area key={x} type="linear" dot={{ r: 2 }} dataKey={x} name={n} stroke={w} strokeWidth={2} fill={w} fillOpacity={0.1} />)}
                </Bagan>
              </ResponsiveContainer>
            ) : ada.length === 0 ? (
              <p className="label">Belum ada data pada periode ini.</p>
            ) : (
              <div className="wadah-grafik">
                <div>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ada} accessibilityLayer={false} barGap={4} barCategoryGap="22%" margin={{ top: 22 }}>
                      <CartesianGrid vertical={false} stroke="#dfe4ec" strokeDasharray="4 4" />
                      <XAxis dataKey="k" tickFormatter={tgl} minTickGap={8} {...sumbu} />
                      <YAxis tickFormatter={pendek} width={58} {...sumbu} />
                      <ReferenceLine y={0} stroke="#64748b" />
                      <Tooltip contentStyle={kotak} formatter={(v) => rp(Number(v))} labelFormatter={(x) => tgl(String(x))} />
                      {seri.map(([x, n, w]) => (
                        <Bar key={x} dataKey={x} name={n} fill={w} radius={[4, 4, 0, 0]} maxBarSize={10}>
                        </Bar>
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </section>
        )
      })}
    </>
  )
}
