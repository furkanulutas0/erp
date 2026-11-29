import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useTerms } from '../lib/hooks'
import type { ProductDetail, VariantRow } from '../lib/types'
import { dateTime, num, relativeDay, stockMovementLabel, tl, variantLabel } from '../lib/format'
import { Badge, Button, Card, EmptyState, ErrorState, Field, Icon, Input, ProductThumb, Select, Skeleton, StatusBadge, Switch, Table, Tabs, Td, Textarea, Th, cx } from '../components/ui'
import { Modal, useToast } from '../components/overlay'
import { TermSelect } from './ProductNewPage'

type Tab = 'overview' | 'variants' | 'stock' | 'movements' | 'performance'

export function ProductDetailPage() {
  const { id } = useParams()
  const { can } = useAuth()
  const [tab, setTab] = useState<Tab>('overview')
  const [editing, setEditing] = useState(false)
  const [variantEdit, setVariantEdit] = useState<VariantRow | null>(null)
  const q = useQuery({ queryKey: ['product', id], queryFn: () => api.get<ProductDetail>(`/products/${id}`) })
  if (q.isLoading) return <Card><Skeleton className="h-40" /></Card>
  if (q.isError || !q.data) return <Card><ErrorState error={q.error} onRetry={() => q.refetch()} /></Card>
  const { product: p, variants, movements, performance } = q.data
  const total = variants.reduce((a, v) => a + v.onHand, 0)
  const cost = can('catalog.cost.view')
  const avgCost = cost && variants.length ? variants.reduce((a, v) => a + Number(v.avgCost ?? 0) * Math.max(v.onHand, 0), 0) / Math.max(1, variants.reduce((a, v) => a + Math.max(v.onHand, 0), 0)) : null
  const prices = variants.map((v) => Number(v.salePrice))

  return (
    <div className="space-y-6">
      <Link to="/urunler" className="inline-flex items-center gap-1 text-table text-text-secondary hover:text-text-primary"><Icon name="arrow_back" className="text-[16px]" />Ürünler</Link>
      <Card className="flex flex-col gap-5 md:flex-row md:items-center">
        <ProductThumb name={p.name} imageUrl={p.imageUrl} className="h-20 w-20 text-section" />
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-page font-semibold">{p.name}</h1><StatusBadge status={p.active ? 'ACTIVE' : 'PASSIVE'} /></div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-table text-text-secondary">
            <span className="num">{p.modelCode}</span>{p.categoryName && <span>{p.categoryName}</span>}{p.brandName && <span>{p.brandName}</span>}{p.seasonName && <span>{p.seasonName}</span>}<span>KDV %{Number(p.vatRate)}</span>
          </div>
        </div>
        {can('catalog.write') && <Button icon="edit" onClick={() => setEditing(true)}>Düzenle</Button>}
      </Card>

      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'overview', label: 'Genel Bakış', icon: 'dashboard' }, { value: 'variants', label: 'Varyantlar', icon: 'style', count: undefined },
        { value: 'stock', label: 'Stok', icon: 'inventory_2' }, { value: 'movements', label: 'Hareketler', icon: 'swap_horiz' },
        { value: 'performance', label: 'Satış Performansı', icon: 'monitoring' },
      ]} />

      {tab === 'overview' && (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
          <Stat label="Toplam stok" value={`${num(total)} adet`} />
          <Stat label="Toplam satış" value={`${num(performance.unitsSold)} adet`} />
          <Stat label="Ciro" value={tl(performance.revenue)} />
          <Stat label="Ortalama maliyet" value={avgCost !== null ? tl(avgCost) : '—'} hint={cost ? undefined : 'Yetki gerekli'} />
          <Stat label="Satış fiyatı" value={Math.min(...prices) === Math.max(...prices) ? tl(prices[0]) : `${tl(Math.min(...prices))} – ${tl(Math.max(...prices))}`} />
          <Stat label="Son hareket" value={movements[0] ? relativeDay(movements[0].occurredAt) : '—'} />
          {p.description && <Card className="md:col-span-3 xl:col-span-6"><div className="text-label font-medium text-text-secondary">Açıklama</div><p className="mt-1 text-table">{p.description}</p></Card>}
        </div>
      )}

      {tab === 'variants' && (
        <Card padded={false}>
          <Table>
            <thead><tr><Th>Beden</Th><Th>Renk</Th><Th>SKU</Th><Th>Barkod</Th>{cost && <Th align="right">Alış</Th>}{cost && <Th align="right">Ort. maliyet</Th>}<Th align="right">Satış</Th><Th align="right">Stok</Th><Th align="right">Min.</Th><Th align="center">Durum</Th><Th /></tr></thead>
            <tbody>{variants.map((v) => (
              <tr key={v.id} className="hover:bg-surface-secondary/60">
                <Td className="font-semibold">{v.size === 'STD' ? 'Standart' : v.size ?? '—'}</Td><Td>{v.color ?? '—'}</Td>
                <Td className="num text-text-secondary">{v.sku}</Td><Td className="num text-text-secondary">{v.barcode ?? '—'}</Td>
                {cost && <Td align="right" className="num">{tl(v.purchasePrice)}</Td>}{cost && <Td align="right" className="num text-text-secondary">{tl(v.avgCost)}</Td>}
                <Td align="right" className="num font-semibold">{tl(v.salePrice)}</Td>
                <Td align="right"><StockQty qty={v.onHand} min={v.minStock} /></Td><Td align="right" className="num text-text-secondary">{v.minStock}</Td>
                <Td align="center"><StatusBadge status={v.active ? 'ACTIVE' : 'PASSIVE'} /></Td>
                <Td align="right">{(can('catalog.write') || can('catalog.price')) && <Button size="sm" variant="ghost" icon="edit" onClick={() => setVariantEdit(v)}>Düzenle</Button>}</Td>
              </tr>))}
            </tbody>
          </Table>
        </Card>
      )}

      {tab === 'stock' && (
        <Card padded={false}>
          <div className="p-5 text-table text-text-secondary">Lokasyon bazında varyant stokları. v1’de tek mağaza; çok şube ve depo ileride.</div>
          <StockMatrix variants={variants} />
        </Card>
      )}

      {tab === 'movements' && (
        <Card padded={false}>
          {movements.length === 0 ? <EmptyState icon="swap_horiz" title="Bu ürün için hareket yok" /> : (
            <Table>
              <thead><tr><Th>Tarih</Th><Th>Hareket</Th><Th>Varyant</Th><Th align="right">Miktar</Th><Th>Kaynak belge</Th><Th>İşlemi yapan</Th></tr></thead>
              <tbody>{movements.map((m) => (
                <tr key={m.id}><Td className="num text-text-secondary">{dateTime(m.occurredAt)}</Td><Td><MoveType type={m.type} /></Td>
                  <Td>{variantLabel(m.color, m.size)} <span className="num text-caption text-text-muted">{m.sku}</span></Td>
                  <Td align="right"><QtyDelta qty={m.qty} /></Td><Td className="num text-text-secondary">{m.sourceNo ?? m.note ?? '—'}</Td><Td>{m.userName ?? 'Sistem'}</Td></tr>))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {tab === 'performance' && (
        <div className="grid gap-4 md:grid-cols-5">
          <Stat label="Satılan adet" value={num(performance.unitsSold)} />
          <Stat label="Ciro" value={tl(performance.revenue)} />
          <Stat label="Brüt kâr" value={performance.grossProfit != null ? tl(performance.grossProfit) : '—'} hint="Satış − ortalama maliyet" />
          <Stat label="En çok satan beden" value={performance.topSize === 'STD' ? 'Standart' : performance.topSize ?? '—'} />
          <Stat label="En çok satan renk" value={performance.topColor ?? '—'} />
        </div>
      )}

      {editing && <EditProduct detail={q.data} onClose={() => setEditing(false)} />}
      {variantEdit && <EditVariant v={variantEdit} productId={p.id} onClose={() => setVariantEdit(null)} />}
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <Card><div className="text-caption text-text-secondary uppercase">{label}</div><div className="num mt-1 text-section font-semibold">{value}</div>{hint && <div className="text-caption text-text-muted">{hint}</div>}</Card>
}

export function StockQty({ qty, min }: { qty: number; min: number }) {
  return <span className={cx('num font-semibold', qty <= 0 ? 'text-danger' : qty <= min ? 'text-warning' : '')}>{num(qty)}{qty <= 0 ? ' · Tükendi' : qty <= min ? ' · Kritik' : ''}</span>
}

export function QtyDelta({ qty }: { qty: number }) {
  return <span className={cx('num inline-flex items-center gap-0.5 font-semibold', qty > 0 ? 'text-success' : 'text-danger')}>
    <Icon name={qty > 0 ? 'south_west' : 'north_east'} className="text-[14px]" />{qty > 0 ? `+${qty}` : `−${Math.abs(qty)}`}</span>
}

export function MoveType({ type }: { type: string }) {
  const tone = type === 'SALE_OUT' || type === 'WASTE' || type === 'PURCHASE_RETURN' ? 'danger' : type === 'COUNT_DIFF' || type === 'ADJUSTMENT' ? 'warning' : type === 'ONLINE_RESERVE' ? 'info' : 'success'
  return <Badge tone={tone}>{stockMovementLabel[type] ?? type}</Badge>
}

function StockMatrix({ variants }: { variants: VariantRow[] }) {
  const sizes = [...new Set(variants.map((v) => v.size ?? ''))]
  const colors = [...new Set(variants.map((v) => v.color ?? ''))]
  return (
    <Table>
      <thead><tr><Th>Renk / Beden</Th>{sizes.map((s) => <Th key={s} align="center">{s === 'STD' ? 'Standart' : s || '—'}</Th>)}<Th align="right">Toplam</Th></tr></thead>
      <tbody>{colors.map((c) => {
        const row = variants.filter((v) => (v.color ?? '') === c)
        return (
          <tr key={c}><Td className="font-semibold">{c || '—'}</Td>
            {sizes.map((s) => { const v = row.find((x) => (x.size ?? '') === s); return <Td key={s} align="center">{v ? <StockQty qty={v.onHand} min={v.minStock} /> : <span className="text-text-muted">·</span>}</Td> })}
            <Td align="right" className="num font-semibold">{row.reduce((a, v) => a + v.onHand, 0)}</Td></tr>
        )
      })}</tbody>
    </Table>
  )
}

function EditProduct({ detail, onClose }: { detail: ProductDetail; onClose: () => void }) {
  const p = detail.product
  const terms = useTerms()
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({ name: p.name, categoryId: p.categoryId ?? '', brandId: p.brandId ?? '', seasonId: p.seasonId ?? '', vatRate: String(Number(p.vatRate)), description: p.description ?? '', active: p.active })
  const m = useMutation({
    mutationFn: () => api.patch(`/products/${p.id}`, { ...f, vatRate: Number(f.vatRate), categoryId: f.categoryId || null, brandId: f.brandId || null, seasonId: f.seasonId || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['product', p.id] }); qc.invalidateQueries({ queryKey: ['products'] }); toast('Ürün güncellendi.'); onClose() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Modal open onClose={onClose} title="Ürünü düzenle" size="lg" footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Kaydet</Button></>}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Ürün adı" required><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="KDV oranı"><Select value={f.vatRate} onChange={(e) => setF({ ...f, vatRate: e.target.value })}>{[0, 1, 10, 20].map((r) => <option key={r} value={r}>%{r}</option>)}</Select></Field>
        <TermSelect kind="CATEGORY" label="Kategori" value={f.categoryId} onChange={(v) => setF({ ...f, categoryId: v })} terms={terms.data} />
        <TermSelect kind="BRAND" label="Marka" value={f.brandId} onChange={(v) => setF({ ...f, brandId: v })} terms={terms.data} />
        <TermSelect kind="SEASON" label="Sezon" value={f.seasonId} onChange={(v) => setF({ ...f, seasonId: v })} terms={terms.data} />
        <Field label="Durum"><div className="pt-2"><Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} label={f.active ? 'Aktif — satışta' : 'Pasif — kasada görünmez'} /></div></Field>
        <Field label="Açıklama" className="md:col-span-2"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function EditVariant({ v, productId, onClose }: { v: VariantRow; productId: string; onClose: () => void }) {
  const { can } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const canPrice = can('catalog.price')
  const [f, setF] = useState({ salePrice: String(v.salePrice), onlinePrice: v.onlinePrice != null ? String(v.onlinePrice) : '', purchasePrice: v.purchasePrice != null ? String(v.purchasePrice) : '', minStock: String(v.minStock), barcode: '', active: v.active })
  const m = useMutation({
    mutationFn: () => api.patch(`/variants/${v.id}`, {
      salePrice: canPrice ? Number(f.salePrice) : null, onlinePrice: canPrice && f.onlinePrice ? Number(f.onlinePrice) : null,
      purchasePrice: canPrice && f.purchasePrice ? Number(f.purchasePrice) : null, minStock: Number(f.minStock), active: f.active, barcode: f.barcode || null,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['product', productId] }); toast('Varyant güncellendi. Değişiklik denetim kaydına işlendi.'); onClose() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Modal open onClose={onClose} title={`${variantLabel(v.color, v.size)} · ${v.sku}`} description="Fiyat değişiklikleri eski/yeni değerle denetim kaydına yazılır."
      footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Kaydet</Button></>}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Satış fiyatı (KDV dahil)" hint={canPrice ? undefined : 'Fiyat değiştirme yetkiniz yok'}><Input prefix="₺" type="number" step="0.01" disabled={!canPrice} value={f.salePrice} onChange={(e) => setF({ ...f, salePrice: e.target.value })} /></Field>
        <Field label="Online fiyat"><Input prefix="₺" type="number" step="0.01" disabled={!canPrice} value={f.onlinePrice} onChange={(e) => setF({ ...f, onlinePrice: e.target.value })} /></Field>
        {can('catalog.cost.view') && <Field label="Alış fiyatı"><Input prefix="₺" type="number" step="0.01" disabled={!canPrice} value={f.purchasePrice} onChange={(e) => setF({ ...f, purchasePrice: e.target.value })} /></Field>}
        <Field label="Minimum stok"><Input type="number" min="0" value={f.minStock} onChange={(e) => setF({ ...f, minStock: e.target.value })} /></Field>
        <Field label="Barkod ekle" hint={v.barcode ? `Mevcut: ${v.barcode}` : 'Bir varyanta birden fazla barkod eklenebilir'}><Input value={f.barcode} onChange={(e) => setF({ ...f, barcode: e.target.value })} /></Field>
        <Field label="Durum"><div className="pt-2"><Switch checked={f.active} onChange={(x) => setF({ ...f, active: x })} label={f.active ? 'Aktif' : 'Pasif'} /></div></Field>
      </div>
    </Modal>
  )
}
