import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { BalanceRow } from '../lib/types'
import { tl, variantLabel } from '../lib/format'
import { Icon, Input } from './ui'

/** Ürün/SKU/barkod ile varyant arama (stok girişi, düzeltme). */
export function VariantPicker({ onPick, placeholder = 'Ürün adı, SKU veya barkod ile ekleyin…', autoFocus }: { onPick: (v: BalanceRow) => void; placeholder?: string; autoFocus?: boolean }) {
  const [q, setQ] = useState('')
  const [d, setD] = useState('')
  const [open, setOpen] = useState(false)
  useEffect(() => { const t = setTimeout(() => setD(q.trim()), 200); return () => clearTimeout(t) }, [q])
  const r = useQuery({ queryKey: ['variant-search', d], queryFn: () => api.get<BalanceRow[]>('/inventory/balances', { q: d }), enabled: d.length >= 2 })
  return (
    <div className="relative">
      <Input icon="search" autoFocus={autoFocus} value={q} placeholder={placeholder} onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && d.length >= 2 && (
        <div className="absolute top-11 right-0 left-0 z-30 max-h-80 overflow-y-auto rounded-[10px] bg-surface py-1 shadow-xl ring-1 ring-border">
          {(r.data ?? []).slice(0, 30).map((v) => (
            <button key={v.variantId} type="button" onMouseDown={() => { onPick(v); setQ(''); setOpen(false) }}
              className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left hover:bg-surface-secondary">
              <div><div className="text-table font-semibold">{v.productName} <span className="font-normal text-text-secondary">· {variantLabel(v.color, v.size)}</span></div>
                <div className="num text-caption text-text-muted">{v.sku}{v.barcode ? ` · ${v.barcode}` : ''}</div></div>
              <div className="text-right text-caption"><div className="num font-semibold text-text-primary">{v.onHand} adet</div><div className="num text-text-muted">{tl(v.salePrice)}</div></div>
            </button>
          ))}
          {r.data && r.data.length === 0 && <div className="flex items-center gap-2 px-3.5 py-3 text-table text-text-secondary"><Icon name="search_off" />Sonuç yok</div>}
        </div>
      )}
    </div>
  )
}
