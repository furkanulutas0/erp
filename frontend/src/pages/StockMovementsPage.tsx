import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { exportCsv } from '../lib/hooks'
import type { StockMovement } from '../lib/types'
import { dateTime, stockMovementLabel, variantLabel } from '../lib/format'
import { Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Table, TableSkeleton, Td, Th } from '../components/ui'
import { MoveType, QtyDelta } from './ProductDetailPage'

export function StockMovementsPage() {
  const [f, setF] = useState({ q: '', type: '' })
  const q = useQuery({ queryKey: ['stock-movements', f], queryFn: () => api.get<StockMovement[]>('/inventory/movements', f) })
  const rows = q.data ?? []
  return (
    <div className="space-y-6">
      <PageHeader title="Stok Hareketleri" description="Stok defteri: tüm giriş ve çıkışlar kronolojik olarak. Kayıtlar değiştirilemez; düzeltme yeni hareketle yapılır."
        actions={<Button icon="table_view" onClick={() => exportCsv('stok-hareketleri.csv', ['Tarih', 'Hareket', 'Ürün', 'Varyant', 'SKU', 'Miktar', 'Lokasyon', 'Kaynak', 'İşlemi yapan'],
          rows.map((m) => [dateTime(m.occurredAt), stockMovementLabel[m.type] ?? m.type, m.productName, variantLabel(m.color, m.size), m.sku, m.qty, m.locationName, m.sourceNo, m.userName]))}>Excel İndir</Button>} />
      <Card padded={false}>
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row">
          <div className="md:w-80"><Input icon="search" placeholder="Ürün, SKU veya belge no…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /></div>
          <div className="md:w-60"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="Hareket tipi">
            <option value="">Tüm hareket tipleri</option>{Object.entries(stockMovementLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select></div>
        </div>
        {q.isLoading ? <TableSkeleton /> : q.isError ? <ErrorState error={q.error} /> : rows.length === 0 ? <EmptyState icon="swap_horiz" title="Bu filtrelerle hareket yok" /> : (
          <Table>
            <thead><tr><Th>Tarih</Th><Th>Hareket tipi</Th><Th>Ürün</Th><Th>Varyant</Th><Th align="right">Miktar</Th><Th>Lokasyon</Th><Th>Kaynak belge</Th><Th>İşlemi yapan</Th></tr></thead>
            <tbody>{rows.map((m) => (
              <tr key={m.id} className="hover:bg-surface-secondary/60">
                <Td className="num whitespace-nowrap text-text-secondary">{dateTime(m.occurredAt)}</Td><Td><MoveType type={m.type} /></Td>
                <Td className="font-semibold">{m.productName}</Td><Td>{variantLabel(m.color, m.size)} <div className="num text-caption text-text-muted">{m.sku}</div></Td>
                <Td align="right"><QtyDelta qty={m.qty} /></Td><Td className="text-text-secondary">{m.locationName}</Td>
                <Td className="num text-text-secondary">{m.sourceNo ?? '—'}{m.note && <div className="max-w-56 truncate text-caption text-text-muted">{m.note}</div>}</Td><Td>{m.userName ?? 'Sistem'}</Td>
              </tr>))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}
