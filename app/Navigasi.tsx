'use client'
import { useEffect } from 'react'

export default function Navigasi() {
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return
      const el = document.activeElement as HTMLInputElement
      const semua = Array.from(document.querySelectorAll<HTMLElement>(
        'input:not([type=hidden]), select, textarea, button, a[href], summary'))
        .filter((x) => !(x as HTMLInputElement).disabled && x.getClientRects().length > 0 && !x.closest('details:not([open]) > :not(summary)'))
      const i = semua.indexOf(el)
      const diMenu = (x: Element) => !!x.closest('.menu')
      const isi = semua.filter((x) => !diMenu(x))
      const awalIsi = () => isi.find((x) => x.matches('input, select, textarea')) ?? isi[0]
      const pindah = (x?: HTMLElement) => {
        if (!x) return
        e.preventDefault()
        x.focus()
        if (x instanceof HTMLInputElement) x.select()
      }
      if (i < 0) {
        if (e.key.startsWith('Arrow') && el === document.body) pindah(awalIsi())
        return
      }
      if (e.key === 'Enter') {
        if (!['INPUT', 'SELECT'].includes(el.tagName) || ['submit', 'button', 'file', 'password', 'search'].includes(el.type)) return
        if (el.type === 'checkbox') { e.preventDefault(); el.click(); return }
        if (el.form && el.form.querySelectorAll('input:not([type=hidden]), select, textarea').length === 1) return
        pindah(semua[i + 1])
        return
      }
      const arah = e.key
      if (!arah.startsWith('Arrow')) return
      if (el.tagName === 'TEXTAREA') return
      if (arah === 'ArrowLeft' || arah === 'ArrowRight') {
        if (['date', 'month'].includes(el.type)) return
        if (el.tagName === 'INPUT' && el.selectionStart !== null) {
          if (arah === 'ArrowLeft' && el.selectionStart !== 0) return
          if (arah === 'ArrowRight' && el.selectionEnd !== el.value.length) return
        }
      } else if (el.tagName === 'SELECT' || el.getAttribute('list')) return
      if (diMenu(el) && arah === 'ArrowLeft') { e.preventDefault(); return }
      if (diMenu(el) && arah === 'ArrowRight') { pindah(awalIsi()); return }
      const c = el.getBoundingClientRect()
      let pilih: HTMLElement | undefined
      let nilai = Infinity
      for (const x of semua) {
        if (x === el || diMenu(x) !== diMenu(el)) continue
        const r = x.getBoundingClientRect()
        const dx = Math.abs(r.left + r.width / 2 - c.left - c.width / 2)
        const dy = Math.abs(r.top + r.height / 2 - c.top - c.height / 2)
        let n: number
        if (arah === 'ArrowDown' && r.top >= c.bottom - 4) n = (r.top - c.bottom) * 1000 + dx
        else if (arah === 'ArrowUp' && r.bottom <= c.top + 4) n = (c.top - r.bottom) * 1000 + dx
        else if (arah === 'ArrowRight' && r.left >= c.right - 4 && dy < c.height) n = r.left - c.right
        else if (arah === 'ArrowLeft' && r.right <= c.left + 4 && dy < c.height) n = c.left - r.right
        else continue
        if (n < nilai) { nilai = n; pilih = x }
      }
      e.preventDefault()
      if (!pilih && arah === 'ArrowLeft' && !diMenu(el))
        pilih = semua.find((x) => x.matches('.menu a.aktif')) ?? semua.find(diMenu)
      pindah(pilih)
    }
    document.addEventListener('keydown', tekan)
    return () => document.removeEventListener('keydown', tekan)
  }, [])
  return null
}
