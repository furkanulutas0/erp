import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { byKind, exportCsv, useTerms } from '../lib/hooks'
import type { ProductRow } from '../lib/types'
import { num, tl, tl0 } from '../lib/format'
import { Badge, Button, Card, EmptyState, ErrorState, Icon, Input, Kpi, PageHeader, ProductThumb, Select, StatusBadge, Table, TableSkeleton, Td, Th } from '../components/ui'

export function ProductsPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const terms = useTerms()
  const [f, setF] = useState({ q: '', categoryId: '', brandId: '', seasonId: '', stock: '', status: '' })
  const [page, setPage] = useState(0)
  const [size, setSize] = useState(25)
  const q = useQuery({ queryKey: ['products', f], queryFn: () => api.get<ProductRow[]>('/products', f) })
  const rows = q.data ?? []
  const paged = rows.slice(page * size, page * size + size)
  const set = (k: keyof typeof f) => (v: string) => { setF((x) => ({ ...x, [k]: v })); setPage(0) }
  const stats = useMemo(() => ({
    products: rows.length,
    variants: rows.reduce((a, r) => a + r.variantCount, 0),
    critical: rows.reduce((a, r) => a + r.criticalVariants + r.outOfStockVariants, 0),
    out: rows.filter((r) => r.totalStock <= 0).length,
    value: rows.reduce((a, r) => a + Number(r.totalStock) * Number(r.minPrice ?? 0), 0),
  }), [rows])
  const anyFilter = Object.values(f).some(Boolean)
  const showCost = can('catalog.cost.view')

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Katalog Ürün Sayısı" icon="checkroom" value={num(stats.products)} foot={`${byKind(terms.data, 'CATEGORY').length} kategoride`} />
        <Kpi label="Aktif Varyantlar" icon="style" value={num(stats.variants)} foot="Beden & renk kombinasyonu" />
        <Kpi label="Kritik & Tükendi" icon="notification_important" tone="warning" value={num(stats.critical)} foot={`${stats.out} ürün tamamen tükendi`} />
        <Kpi label="Toplam Raf Değeri" icon="payments" tone="success" value={tl0(stats.value)} foot="Satış fiyatı üzerinden" />
      </div>

      <PageHeader title="Ürünler" description="Ürünlerinizi, varyantlarınızı ve fiyatlarınızı yönetin."
        actions={<>
          <Link to="/kategoriler"><Button icon="category">Kategorileri Yönet</Button></Link>
          <Button icon="file_download" onClick={() => exportCsv('urunler.csv', ['Ürün', 'Model kodu', 'Kategori', 'Marka', 'Varyant', 'Stok', 'Satış fiyatı', 'Durum'],
            rows.map((r) => [r.name, r.modelCode, r.categoryName, r.brandName, r.variantCount, r.totalStock, Number(r.minPrice ?? 0), r.active ? 'Aktif' : 'Pasif']))}>Excel’e Aktar</Button>
          {can('catalog.write') && <Link to="/urunler/yeni"><Button variant="primary" icon="add">Yeni Ürün</Button></Link>}
        </>} />

      <Card padded={false}>
        <div className="flex flex-col gap-3 border-b border-border p-4 xl:flex-row xl:items-center">
          <div className="xl:w-80"><Input icon="search" placeholder="Ürün adı, model kodu, SKU veya barkod…" value={f.q} onChange={(e) => set('q')(e.target.value)} /></div>
          <div className="grid flex-1 grid-cols-2 gap-2 md:grid-cols-5">
            <Select value={f.categoryId} onChange={(e) => set('categoryId')(e.target.value)} aria-label="Kategori">
              <option value="">Kategori: Tümü</option>{byKind(terms.data, 'CATEGORY').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
            <Select value={f.brandId} onChange={(e) => set('brandId')(e.target.value)} aria-label="Marka">
              <option value="">Marka: Tümü</option>{byKind(terms.data, 'BRAND').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
            <Select value={f.seasonId} onChange={(e) => set('seasonId')(e.target.value)} aria-label="Sezon">
              <option value="">Tüm Sezonlar</option>{byKind(terms.data, 'SEASON').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
            <Select value={f.stock} onChange={(e) => set('stock')(e.target.value)} aria-label="Stok durumu">
              <option value="">Stok: Tümü</option><option value="in">Stokta var</option><option value="critical">Kritik stok</option><option value="out">Tükenen varyantı olan</option>
            </Select>
            <Select value={f.status} onChange={(e) => set('status')(e.target.value)} aria-label="Durum">
              <option value="">Durum: Tümü</option><option value="ACTIVE">Aktif</option><option value="PASSIVE">Pasif</option>
            </Select>
          </div>
          {anyFilter && <Button variant="ghost" icon="filter_alt_off" onClick={() => setF({ q: '', categoryId: '', brandId: '', seasonId: '', stock: '', status: '' })}>Temizle</Button>}
        </div>

        {q.isLoading ? <TableSkeleton /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : rows.length === 0 ? (
          anyFilter ? <EmptyState icon="search_off" title="Filtrelere uyan ürün yok" description="Farklı bir arama veya filtre deneyin." /> :
            <EmptyState icon="checkroom" title="Henüz ürün eklenmemiş." description="İşletmenizin ürünlerini ekleyerek stok ve satış yönetimine başlayabilirsiniz."
              action={can('catalog.write') && <Link to="/urunler/yeni"><Button variant="primary" icon="add">İlk Ürünü Ekle</Button></Link>} />
        ) : (
          <>
            <Table>
              <thead><tr>
                <Th>Ürün</Th><Th>Model Kodu</Th><Th>Kategori</Th><Th>Varyantlar</Th><Th align="right">Toplam Stok</Th>
                {showCost && <Th align="right">Alış Fiyatı</Th>}<Th align="right">Satış Fiyatı</Th><Th align="center">Durum</Th><Th />
              </tr></thead>
              <tbody>
                {paged.map((r) => (
                  <tr key={r.id} className="group cursor-pointer hover:bg-surface-secondary/60" onClick={() => navigate(`/urunler/${r.id}`)}>
                    <Td><div className="flex items-center gap-3"><ProductThumb name={r.name} imageUrl={r.imageUrl} />
                      <div><div className="font-semibold">{r.name}</div><div className="text-caption text-text-muted">{r.brandName ?? '—'}{r.seasonName ? ` · ${r.seasonName}` : ''}</div></div></div></Td>
                    <Td className="num text-text-secondary">{r.modelCode}</Td>
                    <Td>{r.categoryName ? <Badge>{r.categoryName}</Badge> : <span className="text-text-muted">—</span>}</Td>
                    <Td><div className="font-medium">{r.variantCount} varyant</div><div className="max-w-56 truncate text-caption text-text-muted">{[r.sizes?.replaceAll(',', ', '), r.colors?.replaceAll(',', ', ')].filter(Boolean).join(' • ')}</div></Td>
                    <Td align="right">
                      <div className="num font-semibold">{num(r.totalStock)} adet</div>
                      {r.outOfStockVariants > 0 ? <div className="text-caption text-danger">{r.outOfStockVariants} tükendi</div> : r.criticalVariants > 0 ? <div className="text-caption text-warning">{r.criticalVariants} kritik</div> : null}
                    </Td>
                    {showCost && <Td align="right" className="num text-text-secondary">{r.avgPurchasePrice != null ? tl(r.avgPurchasePrice) : '—'}</Td>}
                    <Td align="right" className="num font-semibold">{r.minPrice === r.maxPrice ? tl(r.minPrice) : `${tl0(r.minPrice)} – ${tl0(r.maxPrice)}`}</Td>
                    <Td align="center"><StatusBadge status={r.active ? 'ACTIVE' : 'PASSIVE'} /></Td>
                    <Td align="right"><Icon name="chevron_right" className="text-[18px] text-text-muted group-hover:text-primary" /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-table text-text-secondary">
              <div className="flex items-center gap-2">Sayfa başına
                <select className="rounded-md border border-border bg-surface px-2 py-1" value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0) }}>
                  {[10, 25, 50, 100].map((n) => <option key={n}>{n}</option>)}
                </select>
                <span>• {rows.length} kayıttan {page * size + 1} – {Math.min(rows.length, (page + 1) * size)} arası</span>
              </div>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" icon="chevron_left" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Önceki" />
                <span className="px-2">{page + 1} / {Math.max(1, Math.ceil(rows.length / size))}</span>
                <Button size="sm" variant="ghost" icon="chevron_right" disabled={(page + 1) * size >= rows.length} onClick={() => setPage(page + 1)} aria-label="Sonraki" />
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
