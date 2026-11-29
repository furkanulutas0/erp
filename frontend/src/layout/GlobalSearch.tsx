import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { ProductRow, SaleRow } from '../lib/types'
import { Icon, ProductThumb } from '../components/ui'
import { tl, relativeDay } from '../lib/format'

/** Ürün, SKU, barkod ve satış numarasında arama; sonuçlar kategori bazında gruplanır. ⌘K / Ctrl+K */
export function GlobalSearch() {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [debounced, setDebounced] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const { can } = useAuth()

  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 200); return () => clearTimeout(t) }, [q])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const enabled = debounced.length >= 2
  const products = useQuery({ queryKey: ['search-products', debounced], queryFn: () => api.get<ProductRow[]>('/products', { q: debounced }), enabled: enabled && can('catalog.view') })
  const sales = useQuery({ queryKey: ['search-sales', debounced], queryFn: () => api.get<SaleRow[]>('/sales', { q: debounced, limit: 5 }), enabled: enabled && can('sales.view') })

  const go = (to: string) => { setOpen(false); setQ(''); navigate(to) }
  const p = (products.data ?? []).slice(0, 6)
  const s = (sales.data ?? []).slice(0, 5)

  return (
    <div className="relative w-full max-w-md">
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-text-muted" />
      <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="h-10 w-full rounded-lg border border-border bg-surface-secondary pr-3 pl-9 text-table placeholder:text-text-muted focus:border-primary focus:bg-surface focus:outline-none"
        placeholder="Ürün, SKU, barkod veya satış no ara… (⌘K)" aria-label="Genel arama" />
      {open && enabled && (
        <div className="absolute top-12 right-0 left-0 z-50 max-h-[70vh] overflow-y-auto rounded-[10px] bg-surface py-2 shadow-xl ring-1 ring-border">
          {p.length > 0 && <div className="px-4 pt-1 pb-1 text-caption font-semibold tracking-wider text-text-muted uppercase">Ürünler</div>}
          {p.map((x) => (
            <button key={x.id} type="button" onMouseDown={() => go(`/urunler/${x.id}`)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-surface-secondary">
              <ProductThumb name={x.name} imageUrl={x.imageUrl} className="h-8 w-8 text-caption" />
              <div className="min-w-0 flex-1"><div className="truncate text-table font-semibold">{x.name}</div><div className="text-caption text-text-muted">{x.modelCode} · {x.totalStock} adet</div></div>
              <span className="num text-table font-semibold">{tl(x.minPrice)}</span>
            </button>
          ))}
          {s.length > 0 && <div className="px-4 pt-2 pb-1 text-caption font-semibold tracking-wider text-text-muted uppercase">Satışlar</div>}
          {s.map((x) => (
            <button key={x.id} type="button" onMouseDown={() => go(`/satislar/${x.id}`)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-surface-secondary">
              <Icon name="receipt_long" className="text-[18px] text-text-secondary" />
              <div className="flex-1"><div className="text-table font-semibold">{x.no}</div><div className="text-caption text-text-muted">{relativeDay(x.soldAt)} · {x.userName}</div></div>
              <span className="num text-table font-semibold">{tl(x.total)}</span>
            </button>
          ))}
          {!products.isFetching && !sales.isFetching && p.length === 0 && s.length === 0 && (
            <p className="px-4 py-4 text-center text-table text-text-secondary">“{debounced}” için sonuç bulunamadı.</p>
          )}
        </div>
      )}
    </div>
  )
}
