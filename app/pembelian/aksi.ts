'use server'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { randomUUID } from 'node:crypto'
import { sesiSah } from '@/lib/auth'
import { db } from '@/lib/db'

async function cekLogin() {
  if (!sesiSah((await cookies()).get('sesi')?.value)) redirect('/login')
}
const segarkan = () => { revalidatePath('/pembelian'); revalidatePath('/penjualan') }

export type Baris = { barang: string; qty: string; satuan: string; harga: string }
export type Isian = { id: string; jenis: 'beli' | 'jual'; tgl: string; tempo: string; no: string; nama: string; kredit: boolean; baris: Baris[] }

export async function simpan(x: Isian) {
  await cekLogin()
  const tanggal = /^\d{4}-\d{2}-\d{2}$/
  if (!['beli', 'jual'].includes(x.jenis)) return 'Jenis salah.'
  if (!tanggal.test(x.tgl) || !x.no.trim() || !x.baris.length) return 'Isi tanggal, no faktur, dan minimal satu barang.'
  if (x.kredit && (!tanggal.test(x.tempo) || x.tempo < x.tgl)) return 'Kredit wajib ada jatuh tempo, tidak boleh sebelum tanggal faktur.'
  const ada = db.prepare('SELECT 1 FROM barang WHERE nama=?')
  for (const b of x.baris)
    if (!ada.get(b.barang) || !(Number(b.qty) > 0) || !(Number(b.harga) > 0) || !['Pcs', 'Box'].includes(b.satuan))
      return `Periksa ${b.barang}: qty dan harga wajib lebih dari 0.`
  const lama = x.id ? db.prepare('SELECT kredit, lunas FROM trx WHERE id=? AND jenis=?').get(x.id, x.jenis) as
    { kredit: number; lunas: number } | undefined : undefined
  if (x.id && !lama) return 'Transaksi tidak ditemukan.'
  const dobel = db.prepare(`SELECT 1 FROM trx WHERE jenis=? AND id<>? AND lower(trim(no))=lower(?)
    AND (jenis='jual' OR lower(trim(nama))=lower(?))`).get(x.jenis, x.id, x.no.trim(), x.nama.trim())
  if (dobel) return `No faktur ${x.no.trim()} sudah ada.`
  const id = x.id || randomUUID()
  const lunas = x.kredit ? (lama?.kredit && lama.lunas ? 1 : 0) : 1
  const data = [x.tgl, x.kredit ? x.tempo : '', x.no.trim(), x.nama.trim(), x.kredit ? 1 : 0, lunas]
  db.exec('BEGIN')
  try {
    if (lama) {
      db.prepare('UPDATE trx SET tgl=?, tempo=?, no=?, nama=?, kredit=?, lunas=? WHERE id=?').run(...data, id)
      db.prepare('DELETE FROM baris WHERE trx_id=?').run(id)
    } else {
      db.prepare('INSERT INTO trx(tgl, tempo, no, nama, kredit, lunas, id, jenis, jumlah) VALUES(?,?,?,?,?,?,?,?,0)')
        .run(...data, id, x.jenis)
    }
    const l = db.prepare('INSERT INTO baris(trx_id, urut, barang, qty, satuan, isi, harga) VALUES(?,?,?,?,?,1,?)')
    x.baris.forEach((b, n) => l.run(id, n, b.barang, Number(b.qty), b.satuan, Number(b.harga)))
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
  segarkan()
  return ''
}

export async function lunasi(form: FormData) {
  await cekLogin()
  const tgl = String(form.get('tgl') ?? '')
  const hariIni = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl) || tgl > hariIni) return
  db.prepare("UPDATE trx SET lunas=1, tgl_lunas=? WHERE id=? AND lunas=0 AND tgl<=? AND jenis IN('beli','jual')").run(tgl, String(form.get('id')), tgl)
  segarkan()
}

export async function hapus(form: FormData) {
  await cekLogin()
  db.prepare("DELETE FROM trx WHERE id=? AND jenis IN('beli','jual')").run(String(form.get('id')))
  segarkan()
}

export async function batalLunas(form: FormData) {
  await cekLogin()
  db.prepare("UPDATE trx SET lunas=0, tgl_lunas='' WHERE id=? AND kredit=1 AND jenis IN('beli','jual')").run(String(form.get('id')))
  segarkan()
}
