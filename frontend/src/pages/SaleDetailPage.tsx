import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { AuditRow, SaleDetail, Settings } from '../lib/types'
import { dateTime, paymentMethodIcon, paymentMethodLabel, tl, saleSurcharge } from '../lib/format'
import { Badge, Button, Card, EmptyState, ErrorState, Icon, PageHeader, Skeleton, StatusBadge, Table, Tabs, Td, Th } from '../components/ui'
import { Receipt } from './PosPage'

type Tab = 'overview' | 'lines' | 'payments' | 'returns' | 'audit'

export function SaleDetailPage() {
  const { id } = useParams()
  const { user, can } = useAuth()
  const [tab, setTab] = useState<Tab>('overview')
  const q = useQuery({ queryKey: ['sale', id], queryFn: () => api.get<SaleDetail>(`/sales/${id}`) })
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const audit = useQuery({ queryKey: ['audit', id], queryFn: () => api.get<AuditRow[]>('/audit', { entityId: id }), enabled: tab === 'audit' && can('audit.view') })
  if (q.isLoading) return <Card><Skeleton className="h-40" /></Card>
  if (q.isError || !q.data) return <Card><ErrorState error={q.error} /></Card>
  const { sale: s, lines, payments } = q.data
  const cost = s.costTotal != null
  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        <Link to="/satislar" className="inline-flex items-center gap-1 text-table text-text-secondary hover:text-text-primary"><Icon name="arrow_back" className="text-[16px]" />Satışlar</Link>
        <PageHeader title={`Satış ${s.no}`} badge={<StatusBadge status={s.status} />} description={`${dateTime(s.soldAt)} · Kasiyer: ${s.userName}${s.shiftNo ? ` · Vardiya ${s.shiftNo}` : ''}`}
          actions={<>
            <Button icon="print" onClick={() => window.print()}>Bilgi fişi yazdır</Button>
            <Button icon="assignment_return" disabled title="İade ve değişim S6’da">İade / Değişim</Button>
            <Button icon="cancel" disabled title="Onaylı satış iptali S6’da">Satışı iptal et</Button>
          </>} />
        <Tabs value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Genel Bakış' }, { value: 'lines', label: 'Ürünler' }, { value: 'payments', label: 'Ödemeler' }, { value: 'returns', label: 'İadeler' }, ...(can('audit.view') ? [{ value: 'audit' as Tab, label: 'Audit geçmişi' }] : [])]} />
        {tab === 'overview' && (
          <div className="grid gap-4 md:grid-cols-4">
            <Card><div className="text-caption text-text-secondary uppercase">Toplam</div><div className="num mt-1 text-section font-semibold text-primary">{tl(s.total)}</div><div className="text-caption text-text-muted">KDV dahil · KDV {tl(s.vatTotal)}</div></Card>
            <Card><div className="text-caption text-text-secondary uppercase">Ara toplam / indirim</div><div className="num mt-1 text-section font-semibold">{tl(s.subtotal)}</div><div className="num text-caption text-success">{s.discountTotal > 0 ? `−${tl(s.discountTotal)} indirim` : 'İndirim yok'}{saleSurcharge(s) > 0 && ` · +${tl(saleSurcharge(s))} POS komisyonu`}</div></Card>
            {cost ? <Card><div className="text-caption text-text-secondary uppercase">Brüt kâr</div><div className="num mt-1 text-section font-semibold">{tl(Number(s.total) - Number(s.vatTotal) - Number(s.costTotal) - Number(s.commission ?? 0))}</div><div className="text-caption text-text-muted">KDV hariç − maliyet {tl(s.costTotal)} − komisyon {tl(s.commission)}</div></Card>
              : <Card><div className="text-caption text-text-secondary uppercase">Ürün</div><div className="num mt-1 text-section font-semibold">{s.itemCount} adet</div></Card>}
            <Card><div className="text-caption text-text-secondary uppercase">Müşteri / Belge</div><div className="mt-1 text-section font-semibold">Misafir</div><div className="text-caption text-text-muted">Resmi belge: {s.documentNo ?? 'girilmedi'}{s.approvedByName ? ` · İndirim onayı: ${s.approvedByName}` : ''}</div></Card>
          </div>
        )}
        {tab === 'lines' && (
          <Card padded={false}><Table>
            <thead><tr><Th>Ürün</Th><Th>SKU</Th><Th align="right">Adet</Th><Th align="right">Birim fiyat</Th><Th align="right">İndirim</Th><Th align="right">KDV</Th><Th align="right">Satır toplamı</Th></tr></thead>
            <tbody>{lines.map((l) => <tr key={l.id}><Td className="font-semibold">{l.productName}<div className="text-caption font-normal text-text-muted">{l.variantLabel}</div></Td><Td className="num text-text-secondary">{l.sku}</Td>
              <Td align="right" className="num">{l.qty}</Td><Td align="right" className="num">{tl(l.unitPrice)}</Td><Td align="right" className="num text-success">{Number(l.discount) ? `−${tl(l.discount)}` : '—'}</Td>
              <Td align="right" className="num text-text-secondary">%{Number(l.vatRate)}</Td><Td align="right" className="num font-semibold">{tl(l.lineTotal)}</Td></tr>)}</tbody>
          </Table></Card>
        )}
        {tab === 'payments' && (
          <Card padded={false}><Table>
            <thead><tr><Th>Yöntem</Th><Th>Hesap</Th><Th align="right">Tutar</Th><Th align="right">Alınan</Th>{cost && <Th align="right">Komisyon</Th>}</tr></thead>
            <tbody>{payments.map((p) => <tr key={p.id}><Td><span className="flex items-center gap-2 font-semibold"><Icon name={paymentMethodIcon[p.method] ?? 'payments'} className="text-primary" />{paymentMethodLabel[p.method]}</span></Td><Td>{p.accountName}</Td>
              <Td align="right" className="num font-semibold">{tl(p.amount)}</Td><Td align="right" className="num text-text-secondary">{p.tendered ? tl(p.tendered) : '—'}</Td>{cost && <Td align="right" className="num text-text-secondary">{tl(p.commission)}</Td>}</tr>)}</tbody>
          </Table></Card>
        )}
        {tab === 'returns' && <Card><EmptyState icon="assignment_return" title="Bu satışa ait iade yok" description="Fişli iade ve değişim akışı S6 sprintinde eklenecek." /></Card>}
        {tab === 'audit' && (
          <Card padded={false}>{!audit.data?.length ? <EmptyState icon="manage_search" title="Bu satış için denetim kaydı yok" description="Satışlar belge olarak saklanır; iptal ve iade işlemleri burada görünecek." /> :
            <Table><thead><tr><Th>Tarih</Th><Th>Kullanıcı</Th><Th>İşlem</Th></tr></thead><tbody>{audit.data.map((a) => <tr key={a.id}><Td>{dateTime(a.createdAt)}</Td><Td>{a.userName}</Td><Td><Badge>{a.action}</Badge></Td></tr>)}</tbody></Table>}
          </Card>
        )}
      </div>
      <Receipt sale={q.data} tenant={user?.tenantName ?? ''} footer={settings.data?.settings.receiptFooter} />
    </div>
  )
}
