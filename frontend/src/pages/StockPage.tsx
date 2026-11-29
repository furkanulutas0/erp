import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { byKind, exportCsv, useTerms } from '../lib/hooks'
import type { BalanceRow, StockSummary } from '../lib/types'
import { num, tl, tl0, variantLabel } from '../lib/format'
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, Kpi, PageHeader, Select, StatusBadge, Table, TableSkeleton, Td, Textarea, Th } from '../components/ui'
import { Modal, useToast } from '../components/overlay'

export function StockPage() {
  const { can } = useAuth()
  const terms = useTerms()
  const [params, setParams] = useSearchParams()
  const [f, setF] = useState({ q: '', categoryId: '', size: '', color: '', status: params.get('status') ?? '' })
  const [adjust, setAdjust] = useState<BalanceRow | null>(null)
  const summary = useQuery({ queryKey: ['stock-summary'], queryFn: () => api.get<StockSummary>('/inventory/summary') })
  const rows = useQuery({ queryKey: ['balances', f], queryFn: () => api.get<BalanceRow[]>('/inventory/balances', f) })
  const s = summary.data
  const list = rows.data ?? []
  const sizes = [...new Set(list.map((r) => r.size).filter(Boolean))] as string[]
  const set = (k: keyof typeof f) => (v: string) => { setF((x) => ({ ...x, [k]: v })); if (k === 'status') setParams(v ? { status: v } : {}) }
  const cost = can('catalog.cost.view')

  return (
    <div className="space-y-6">
      <PageHeader title="Stok Yönetimi" badge={<Badge tone="success" icon="sync">Canlı</Badge>}
        description="Mağaza envanterini, varyant stoklarını ve kritik seviyeleri takip edin. Stok yalnızca hareketlerle değişir."
        actions={<>
          {can('inventory.count') && <Link to="/stok/sayim"><Button icon="fact_check">Stok Sayımı Başlat</Button></Link>}
          <Link to="/stok/hareketler"><Button icon="swap_horiz">Stok Hareketleri</Button></Link>
          {can('inventory.entry') && <Link to="/stok/giris"><Button variant="primary" icon="add">Stok Girişi Yap</Button></Link>}
        </>} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Toplam Stok Adedi" icon="inventory_2" value={s ? <>{num(s.totalUnits)} <span className="text-section font-normal text-text-secondary">adet</span></> : '…'} foot={s && `${num(s.activeVariants)} varyant · ${num(s.activeProducts)} model`} />
        <Kpi label="Toplam Stok Değeri" icon="payments" tone="success" value={s ? (s.stockValue != null ? tl0(s.stockValue) : '—') : '…'} foot={s && `Maliyet bazlı · Perakende: ${tl0(s.retailValue)}`} />
        <Kpi label="Kritik Stok Seviyesinde" icon="notification_important" tone="warning" value={s ? <>{s.criticalVariants} <span className="text-section font-normal text-text-secondary">varyant</span></> : '…'} foot="Minimum seviyede veya altında" />
        <Kpi label="Stokta Olmayanlar" icon="production_quantity_limits" tone="danger" value={s ? <>{s.outOfStockVariants} <span className="text-section font-normal text-text-secondary">varyant</span></> : '…'} foot="Tükenen veya eksiye düşen" />
      </div>

      <Card padded={false}>
        <div className="flex flex-col gap-3 border-b border-border p-4 xl:flex-row">
          <div className="xl:w-80"><Input icon="search" placeholder="SKU, barkod veya ürün adı…" value={f.q} onChange={(e) => set('q')(e.target.value)} /></div>
          <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-4">
            <Select value={f.categoryId} onChange={(e) => set('categoryId')(e.target.value)} aria-label="Kategori"><option value="">Tüm Kategoriler</option>{byKind(terms.data, 'CATEGORY').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
            <Select value={f.size} onChange={(e) => set('size')(e.target.value)} aria-label="Beden"><option value="">Tüm Bedenler</option>{sizes.map((x) => <option key={x}>{x}</option>)}</Select>
            <Select value={f.color} onChange={(e) => set('color')(e.target.value)} aria-label="Renk"><option value="">Tüm Renkler</option>{byKind(terms.data, 'COLOR').map((t) => <option key={t.id}>{t.name}</option>)}</Select>
            <Select value={f.status} onChange={(e) => set('status')(e.target.value)} aria-label="Stok durumu">
              <option value="">Tüm Seviyeler</option><option value="NORMAL">Normal stok</option><option value="CRITICAL">Kritik stok (≤ eşik)</option><option value="OUT">Tükenenler</option>
            </Select>
          </div>
          <Button icon="table_view" onClick={() => exportCsv('stok.csv', ['Ürün', 'Varyant', 'SKU', 'Barkod', 'Mevcut', 'Rezerve', 'Kullanılabilir', 'Satış fiyatı'],
            list.map((r) => [r.productName, variantLabel(r.color, r.size), r.sku, r.barcode, r.onHand, r.reserved, r.available, Number(r.salePrice)]))}>Excel İndir</Button>
        </div>
        {rows.isLoading ? <TableSkeleton /> : rows.isError ? <ErrorState error={rows.error} /> : list.length === 0 ? (
          <EmptyState icon="inventory_2" title="Bu filtrelerle stok kaydı yok" description="Filtreleri temizleyin veya yeni ürün ekleyin." />
        ) : (
          <Table>
            <thead><tr><Th>Ürün Adı & Model</Th><Th>Varyant</Th><Th>SKU</Th><Th>Barkod</Th><Th align="right">Mevcut</Th><Th align="right">Rezerve</Th><Th align="right">Kullanılabilir</Th><Th align="right">Eşik</Th>{cost && <Th align="right">Ort. maliyet</Th>}<Th align="center">Durum</Th><Th /></tr></thead>
            <tbody>{list.map((r) => (
              <tr key={r.variantId} className="hover:bg-surface-secondary/60">
                <Td><Link to={`/urunler/${r.productId}`} className="font-semibold hover:text-primary">{r.productName}</Link><div className="text-caption text-text-muted">{r.categoryName ?? '—'} · {r.modelCode}</div></Td>
                <Td className="font-medium whitespace-nowrap">{variantLabel(r.color, r.size)}</Td>
                <Td className="num whitespace-nowrap text-text-secondary">{r.sku}</Td><Td className="num whitespace-nowrap text-text-secondary">{r.barcode ?? '—'}</Td>
                <Td align="right" className="num font-semibold">{r.onHand} adet</Td><Td align="right" className="num text-text-secondary">{r.reserved}</Td>
                <Td align="right" className="num font-semibold">{r.available}</Td><Td align="right" className="num text-text-secondary">{r.minStock}</Td>
                {cost && <Td align="right" className="num text-text-secondary">{tl(r.avgCost)}</Td>}
                <Td align="center"><StatusBadge status={r.status} /></Td>
                <Td align="right">{can('inventory.approve') && <Button size="sm" variant="ghost" icon="tune" onClick={() => setAdjust(r)}>Düzelt</Button>}</Td>
              </tr>))}
            </tbody>
          </Table>
        )}
        <div className="border-t border-border px-4 py-3 text-table text-text-secondary">Toplam {list.length} varyant listelendi</div>
      </Card>
      {adjust && <AdjustModal row={adjust} onClose={() => setAdjust(null)} />}
    </div>
  )
}

function AdjustModal({ row, onClose }: { row: BalanceRow; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({ newQty: String(row.onHand), reason: 'ADJUSTMENT', note: '' })
  const diff = Number(f.newQty) - row.onHand
  const m = useMutation({
    mutationFn: () => api.post<{ no: string }>('/inventory/adjustments', { variantId: row.variantId, newQty: Number(f.newQty), reason: f.reason, note: f.note }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['balances'] }); qc.invalidateQueries({ queryKey: ['stock-summary'] }); toast(`Stok hareketi oluşturuldu (${r.no}).`); onClose() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Modal open onClose={onClose} title="Stok düzeltme" description={`${row.productName} · ${variantLabel(row.color, row.size)} · ${row.sku}`}
      footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" loading={m.isPending} disabled={diff === 0 || !f.note.trim()} onClick={() => m.mutate()}>Düzeltme hareketi oluştur</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg bg-surface-secondary p-3"><div className="text-caption text-text-secondary">Mevcut stok</div><div className="num text-section font-semibold">{row.onHand}</div></div>
          <Field label="Yeni miktar"><Input type="number" value={f.newQty} onChange={(e) => setF({ ...f, newQty: e.target.value })} /></Field>
          <div className="rounded-lg bg-surface-secondary p-3"><div className="text-caption text-text-secondary">Fark</div><div className={`num text-section font-semibold ${diff > 0 ? 'text-success' : diff < 0 ? 'text-danger' : ''}`}>{diff > 0 ? `+${diff}` : diff}</div></div>
        </div>
        <Field label="Düzeltme nedeni"><Select value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}><option value="ADJUSTMENT">Stok düzeltme</option><option value="WASTE">Fire / zayi</option></Select></Field>
        <Field label="Açıklama" required><Textarea value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Örn. reyonda hasarlı ürün tespit edildi" /></Field>
        <p className="text-caption text-text-muted">Bakiye doğrudan değiştirilmez; fark kadar bir stok hareketi oluşur ve denetim kaydına yazılır.</p>
      </div>
    </Modal>
  )
}
