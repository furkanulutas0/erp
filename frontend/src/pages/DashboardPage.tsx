import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { Dashboard } from '../lib/types'
import { change, num, paymentMethodIcon, paymentMethodLabel, percent, relativeDay, tl, tl0 } from '../lib/format'
import { Badge, Button, Card, CardHeader, Delta, EmptyState, ErrorState, Icon, Kpi, PageHeader, Segmented, Skeleton, StatusBadge, Table, Td, Th, cx } from '../components/ui'
import { LineChart } from '../components/LineChart'

type Period = 'today' | 'week' | 'month'
const PERIOD_LABEL: Record<Period, string> = { today: 'önceki güne göre', week: 'önceki 7 güne göre', month: 'önceki 30 güne göre' }

export function DashboardPage() {
  const { user, can } = useAuth()
  const [period, setPeriod] = useState<Period>('today')
  const q = useQuery({ queryKey: ['dashboard', period], queryFn: () => api.get<Dashboard>('/reporting/dashboard', { period }), refetchInterval: 60_000 })
  const d = q.data
  const hour = new Date().getHours()
  const greet = hour < 5 ? 'İyi geceler' : hour < 12 ? 'Günaydın' : hour < 18 ? 'İyi günler' : 'İyi akşamlar'
  const first = user?.fullName.split(' ')[0]
  const today = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="space-y-6">
      <PageHeader title={`${greet}, ${first}`} description="İşletmenizin bugünkü durumuna genel bakış ve operasyonel özet."
        badge={<Badge tone="primary">Canlı Veri</Badge>}
        actions={<>
          <Segmented value={period} onChange={setPeriod} options={[{ value: 'today', label: 'Bugün' }, { value: 'week', label: 'Bu Hafta' }, { value: 'month', label: 'Bu Ay' }]} />
          <div className="flex h-10 items-center gap-2 rounded-lg bg-surface px-3.5 text-table font-semibold shadow-sm ring-1 ring-border/60">
            <Icon name="calendar_today" className="text-[18px] text-text-secondary" />{today}
          </div>
          <div className="flex h-10 items-center gap-2 rounded-lg bg-surface px-3.5 text-table font-semibold shadow-sm ring-1 ring-border/60">
            <Icon name="storefront" className="text-[18px] text-text-secondary" />{user?.locationName}
          </div>
          {can('sales.create') && <Link to="/pos"><Button variant="primary" icon="point_of_sale">Satış Yap</Button></Link>}
        </>} />

      {q.isError ? <Card><ErrorState error={q.error} onRetry={() => q.refetch()} /></Card> : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {!d ? Array.from({ length: 4 }).map((_, i) => <Card key={i}><Skeleton className="h-4 w-24" /><Skeleton className="mt-4 h-8 w-32" /><Skeleton className="mt-3 h-4 w-40" /></Card>) : <>
              <Kpi label={period === 'today' ? 'Bugünkü Satış' : 'Toplam Satış'} icon="payments" value={tl0(d.current.revenue)}
                foot={<Delta value={change(d.current.revenue, d.previous.revenue)} suffix={PERIOD_LABEL[period]} />} />
              <Kpi label="Satış Adedi" icon="receipt_long"
                value={<>{num(d.current.saleCount)} <span className="text-section font-normal text-text-secondary">fiş</span></>}
                foot={<Delta value={change(d.current.saleCount, d.previous.saleCount)} suffix={PERIOD_LABEL[period]} />} />
              <Kpi label="Brüt Kâr" icon="account_balance_wallet" value={tl0(d.current.grossProfit)}
                foot={<><Delta value={change(d.current.grossProfit, d.previous.grossProfit)} suffix="" />
                  <span>{d.current.revenue > 0 ? `${percent((d.current.grossProfit / (d.current.revenue - 0)) * 100)} marj` : 'KDV hariç satış − maliyet − komisyon'}</span></>} />
              <Kpi label="Ortalama Sepet" icon="shopping_basket" value={tl0(d.current.avgBasket)}
                foot={<><Delta value={change(d.current.avgBasket, d.previous.avgBasket)} suffix="" />
                  <span>{d.current.saleCount ? (d.current.items / d.current.saleCount).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : 0} ürün / fiş</span></>} />
            </>}
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <Card className="space-y-5 p-6">
                <CardHeader title="Satış Performansı" subtitle={period === 'today' ? 'Gün içi kümülatif ciro, dünle karşılaştırmalı' : 'Günlük ciro, önceki dönemle karşılaştırmalı'} />
                {d ? (
                  <>
                    <div className="grid grid-cols-3 gap-3 rounded-lg bg-surface-low p-3.5">
                      <Metric label="Toplam ciro" value={tl(d.current.revenue)} />
                      <Metric label="İndirim" value={tl(d.current.discountTotal)} />
                      <Metric label="Satılan ürün" value={`${num(d.current.items)} adet`} accent />
                    </div>
                    <LineChart data={d.series} />
                  </>
                ) : <Skeleton className="h-56 w-full" />}
              </Card>

              <Card padded={false} className="overflow-hidden">
                <div className="p-5"><CardHeader title="Son İşlemler" subtitle="Gerçekleşen son satışlar" /></div>
                {!d ? <div className="p-5"><Skeleton className="h-40" /></div> : d.recentSales.length === 0 ? (
                  <EmptyState icon="receipt_long" title="Henüz satış bulunmuyor" description="Kasa ekranından ilk satışınızı yapın." action={can('sales.create') && <Link to="/pos"><Button variant="primary" icon="point_of_sale">Satış Yap</Button></Link>} />
                ) : (
                  <Table>
                    <thead><tr><Th>Fiş No / Saat</Th><Th>Kasiyer</Th><Th align="center">Ürün</Th><Th>Ödeme Türü</Th><Th align="right">Tutar</Th><Th align="center">Durum</Th></tr></thead>
                    <tbody>
                      {d.recentSales.map((s) => (
                        <tr key={s.id} className="group hover:bg-surface-secondary/60">
                          <Td><Link to={`/satislar/${s.id}`} className="num font-semibold hover:text-primary">{s.no}</Link><div className="text-caption text-text-muted">{relativeDay(s.soldAt)}</div></Td>
                          <Td className="font-medium">{s.userName}</Td>
                          <Td align="center" className="num text-text-secondary">{s.itemCount} Parça</Td>
                          <Td><Methods methods={s.methods} /></Td>
                          <Td align="right" className="num font-semibold">{tl(s.total)}</Td>
                          <Td align="center"><StatusBadge status={s.status} /></Td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                {can('sales.view') && <div className="border-t border-border p-3 text-center"><Link to="/satislar" className="inline-flex items-center gap-1 text-table font-semibold text-primary">Tüm Satış Geçmişini İncele <Icon name="arrow_forward" className="text-[16px]" /></Link></div>}
              </Card>
            </div>

            <div className="space-y-6 lg:col-span-4">
              <Card className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2"><span className={cx('h-2.5 w-2.5 rounded-full', d?.actions.length ? 'bg-warning' : 'bg-success')} /><h2 className="text-card font-semibold">Kritik Uyarılar & Aksiyonlar</h2></div>
                  {d && <Badge tone={d.actions.length ? 'warning' : 'success'}>{d.actions.length} Aksiyon</Badge>}
                </div>
                {!d ? <Skeleton className="h-28" /> : d.actions.length === 0 ? (
                  <div className="flex items-center gap-2.5 rounded-lg bg-success-soft p-3 text-table text-success"><Icon name="check_circle" />Bekleyen aksiyon bulunmuyor.</div>
                ) : d.actions.map((a) => (
                  <Link key={a.type} to={a.link} className="group flex items-start justify-between gap-3 rounded-lg bg-surface-low p-3 transition-colors hover:bg-surface-secondary">
                    <div className="flex items-start gap-2.5">
                      <div className={cx('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', ACTION_STYLE[a.type]?.[1] ?? 'bg-warning-soft text-warning')}>
                        <Icon name={ACTION_STYLE[a.type]?.[0] ?? 'priority_high'} />
                      </div>
                      <div><div className="text-table font-semibold group-hover:text-primary">{a.title}</div><div className="mt-0.5 text-caption text-text-secondary">{a.description}</div></div>
                    </div>
                    <span className="shrink-0 rounded bg-surface px-2.5 py-1 text-label font-semibold shadow-sm group-hover:bg-primary group-hover:text-white">İncele</span>
                  </Link>
                ))}
              </Card>

              {can('finance.view') && (
                <Card className="space-y-4">
                  <div className="flex items-center justify-between"><h2 className="text-card font-semibold">Finansal Durum Özeti</h2><span className="text-caption text-text-secondary">Anlık</span></div>
                  {!d ? <Skeleton className="h-40" /> : <>
                    <div className="space-y-2.5">
                      <FinRow icon="point_of_sale" label="Toplam Kasa" sub="Nakit fiziksel bakiye" value={d.finance.cash} to="/finans/kasa" />
                      <FinRow icon="account_balance" label="Banka Hesapları" sub="Vadesiz hesaplar" value={d.finance.bank} to="/finans" />
                      <FinRow icon="pending_actions" label="Beklenen POS Alacağı" sub="Valör bekleyen kartlı satışlar" value={d.finance.posPending} to="/finans/pos" tone="text-info" />
                      <FinRow icon="local_shipping" label="Tedarikçi Borçları" sub="Satın alma modülü (S7)" value={d.finance.supplierPayables} to="/tedarikciler" muted />
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-3 text-table">
                      <span className="text-caption text-text-secondary">Net Likidite Pozisyonu</span>
                      <span className="num font-semibold text-success">{tl(d.finance.cash + d.finance.bank + d.finance.posPending - d.finance.supplierPayables)}</span>
                    </div>
                  </>}
                </Card>
              )}

              <Card className="space-y-4">
                <div className="flex items-center justify-between"><h2 className="text-card font-semibold">Stok Durumu</h2><Link to="/stok" className="text-caption font-semibold text-primary">Stoğa git</Link></div>
                {!d ? <Skeleton className="h-32" /> : <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <MiniStat label="Aktif model" value={num(d.stock.activeProducts)} />
                    <MiniStat label="Varyant" value={num(d.stock.activeVariants)} />
                    <MiniStat label="Stok değeri" value={d.stock.stockValue != null ? tl0(d.stock.stockValue) : '—'} />
                    <MiniStat label="30 gün satılmayan" value={`${d.deadStock30d} ürün`} />
                  </div>
                  {d.critical.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-caption font-semibold tracking-wider text-text-muted uppercase">Kritik stoklar</div>
                      <ul className="divide-y divide-border/70">
                        {d.critical.slice(0, 5).map((c) => (
                          <li key={c.sku} className="flex items-center justify-between py-2">
                            <Link to={`/urunler/${c.productId}`} className="min-w-0"><div className="truncate text-table font-medium hover:text-primary">{c.productName}</div><div className="text-caption text-text-muted">{c.variantLabel} · {c.sku}</div></Link>
                            <Badge tone={c.onHand <= 0 ? 'danger' : 'warning'}>{c.onHand <= 0 ? 'Tükendi' : `${c.onHand} adet`}</Badge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>}
              </Card>

              {d && d.categories.length > 0 && <CategoryBreakdown cats={d.categories} />}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

const ACTION_STYLE: Record<string, [string, string]> = {
  SHIFT_DIFF: ['point_of_sale', 'bg-warning-soft text-warning'], COUNT: ['fact_check', 'bg-primary-soft text-primary'],
  NEGATIVE_STOCK: ['remove_shopping_cart', 'bg-danger-soft text-danger'], CRITICAL_STOCK: ['inventory_2', 'bg-danger-soft text-danger'],
  POS_DUE: ['schedule_send', 'bg-info-soft text-info'], OPEN_SHIFT: ['lock_open', 'bg-success-soft text-success'],
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return <div><span className="text-caption text-text-secondary uppercase">{label}</span><div className={cx('num mt-0.5 text-body font-semibold', accent && 'text-primary')}>{value}</div></div>
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-surface-low p-3"><div className="text-caption text-text-secondary">{label}</div><div className="num mt-0.5 text-body font-semibold">{value}</div></div>
}

function FinRow({ icon, label, sub, value, to, tone, muted }: { icon: string; label: string; sub: string; value: number; to: string; tone?: string; muted?: boolean }) {
  return (
    <Link to={to} className={cx('flex items-center justify-between rounded-lg bg-surface-secondary/70 p-3 hover:bg-surface-secondary', muted && 'opacity-60')}>
      <div className="flex items-center gap-2.5">
        <div className={cx('flex h-7 w-7 items-center justify-center rounded bg-surface shadow-sm', tone)}><Icon name={icon} className="text-[16px]" /></div>
        <div><div className="text-table font-semibold">{label}</div><div className="text-caption text-text-secondary">{sub}</div></div>
      </div>
      <span className={cx('num text-card font-semibold', tone)}>{tl(value)}</span>
    </Link>
  )
}

function Methods({ methods }: { methods?: string }) {
  return (
    <div className="flex flex-wrap gap-1">
      {(methods ?? '').split(',').filter(Boolean).map((m) => (
        <span key={m} className="inline-flex items-center gap-1 rounded bg-surface-secondary px-2 py-0.5 text-label font-medium">
          <Icon name={paymentMethodIcon[m] ?? 'payments'} className={cx('text-[14px]', m === 'CASH' ? 'text-success' : 'text-primary')} />{paymentMethodLabel[m] ?? m}
        </span>
      ))}
    </div>
  )
}
export { Methods }

const CAT_COLORS = ['bg-primary', 'bg-blue-400', 'bg-tertiary', 'bg-text-muted', 'bg-slate-300', 'bg-slate-200']
function CategoryBreakdown({ cats }: { cats: { name: string; revenue: number }[] }) {
  const total = cats.reduce((a, c) => a + Number(c.revenue), 0) || 1
  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between"><h2 className="text-card font-semibold">Kategori Dağılımı</h2><span className="text-caption text-text-secondary">Ciro payı</span></div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-secondary">
        {cats.map((c, i) => <div key={c.name} className={cx('h-full', CAT_COLORS[i])} style={{ width: `${(Number(c.revenue) / total) * 100}%` }} title={c.name} />)}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {cats.map((c, i) => (
          <div key={c.name} className="flex items-center gap-2">
            <span className={cx('h-2.5 w-2.5 shrink-0 rounded-full', CAT_COLORS[i])} />
            <div className="min-w-0"><div className="truncate text-caption text-text-secondary">{c.name}</div>
              <div className="num text-table font-semibold">{percent((Number(c.revenue) / total) * 100)} <span className="text-caption font-normal text-text-muted">({tl0(c.revenue)})</span></div></div>
          </div>
        ))}
      </div>
    </Card>
  )
}
