import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { exportCsv } from '../lib/hooks'
import type { SaleRow, SalesSummary } from '../lib/types'
import { dateTime, isoDaysAgo, paymentMethodLabel, tl, todayIso } from '../lib/format'
import { Card, EmptyState, ErrorState, Input, Kpi, PageHeader, Select, StatusBadge, Table, TableSkeleton, Td, Th, Button } from '../components/ui'
import { Methods } from './DashboardPage'

export function SalesPage() {
  const navigate = useNavigate()
  const [f, setF] = useState({ from: isoDaysAgo(6), to: todayIso(), q: '', method: '' })
  const list = useQuery({ queryKey: ['sales', f], queryFn: () => api.get<SaleRow[]>('/sales', f) })
  const sum = useQuery({ queryKey: ['sales-summary', f.from, f.to], queryFn: () => api.get<SalesSummary>('/sales/summary', { from: f.from, to: f.to }) })
  const s = sum.data
  const rows = list.data ?? []
  return (
    <div className="space-y-6">
      <PageHeader title="Satışlar" description="Mağaza satışlarınız, ödeme kırılımı ve fiş detayları."
        actions={<Button icon="table_view" onClick={() => exportCsv('satislar.csv', ['Satış no', 'Tarih', 'Personel', 'Ürün adedi', 'Toplam', 'İndirim', 'Ödeme', 'Durum'],
          rows.map((r) => [r.no, dateTime(r.soldAt), r.userName, r.itemCount, Number(r.total), Number(r.discountTotal), (r.methods ?? '').split(',').map((m) => paymentMethodLabel[m]).join(' + '), r.status]))}>Excel İndir</Button>} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Toplam Satış" icon="receipt_long" value={s ? `${s.count} fiş` : '…'} foot={s && `${s.items} ürün`} />
        <Kpi label="Toplam Ciro" icon="payments" value={s ? tl(s.revenue) : '…'} foot={s && Object.entries(s.byMethod).map(([k, v]) => `${paymentMethodLabel[k]}: ${tl(v)}`).join(' · ')} />
        <Kpi label="Ortalama Sepet" icon="shopping_basket" value={s ? tl(s.avgBasket) : '…'} />
        <Kpi label="İndirim Tutarı" icon="sell" tone="warning" value={s ? tl(s.discountTotal) : '…'} foot="İade tutarı S6 ile" />
      </div>
      <Card padded={false}>
        <div className="grid gap-3 border-b border-border p-4 md:grid-cols-[repeat(4,minmax(0,1fr))]">
          <Input type="date" aria-label="Başlangıç" value={f.from} max={f.to} onChange={(e) => setF({ ...f, from: e.target.value })} />
          <Input type="date" aria-label="Bitiş" value={f.to} min={f.from} onChange={(e) => setF({ ...f, to: e.target.value })} />
          <Input icon="search" placeholder="Satış no, belge no veya ürün…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} aria-label="Ödeme yöntemi">
            <option value="">Tüm ödeme yöntemleri</option><option value="CASH">Nakit</option><option value="CARD">Kredi Kartı</option><option value="TRANSFER">Havale / EFT</option>
          </Select>
        </div>
        {list.isLoading ? <TableSkeleton /> : list.isError ? <ErrorState error={list.error} /> : rows.length === 0 ? <EmptyState icon="receipt_long" title="Bu tarih aralığında satış yok" /> : (
          <Table>
            <thead><tr><Th>Satış No</Th><Th>Tarih</Th><Th>Müşteri</Th><Th>Personel</Th><Th align="center">Ürün</Th><Th align="right">Toplam</Th><Th>Ödeme</Th><Th align="center">Durum</Th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} className="cursor-pointer hover:bg-surface-secondary/60" onClick={() => navigate(`/satislar/${r.id}`)}>
                <Td className="num font-semibold">{r.no}{r.documentNo && <div className="text-caption font-normal text-text-muted">Belge: {r.documentNo}</div>}</Td>
                <Td className="num whitespace-nowrap text-text-secondary">{dateTime(r.soldAt)}</Td>
                <Td className="text-text-secondary">Misafir</Td><Td>{r.userName}</Td>
                <Td align="center" className="num">{r.itemCount}</Td>
                <Td align="right"><span className="num font-semibold">{tl(r.total)}</span>{r.discountTotal > 0 && <div className="num text-caption text-success">−{tl(r.discountTotal)}</div>}</Td>
                <Td><Methods methods={r.methods} /></Td><Td align="center"><StatusBadge status={r.status} /></Td>
              </tr>))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}
