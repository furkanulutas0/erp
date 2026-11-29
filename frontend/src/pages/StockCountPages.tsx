import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { byKind, useTerms } from '../lib/hooks'
import type { CountDetail, CountRow } from '../lib/types'
import { dateTime, variantLabel } from '../lib/format'
import { Badge, Button, Card, CardHeader, EmptyState, Field, Icon, Input, PageHeader, Select, Skeleton, StatusBadge, Table, TableSkeleton, Td, Th, cx } from '../components/ui'
import { ConfirmDialog, useToast } from '../components/overlay'

export function StockCountsPage() {
  const terms = useTerms()
  const navigate = useNavigate()
  const toast = useToast()
  const [f, setF] = useState({ name: '', categoryId: '' })
  const q = useQuery({ queryKey: ['counts'], queryFn: () => api.get<CountRow[]>('/inventory/counts') })
  const start = useMutation({
    mutationFn: () => api.post<{ id: string }>('/inventory/counts', { name: f.name || null, categoryId: f.categoryId || null }),
    onSuccess: (r) => navigate(`/stok/sayim/${r.id}`),
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <div className="space-y-6">
      <PageHeader title="Stok Sayımı" description="Sayılan adetleri girin; sayım onaylanınca farklar “Sayım farkı” hareketi olarak stoğa işlenir. Çevrimdışı satışlardan doğan eksi stoklar da burada düzeltilir." />
      <Card className="space-y-4">
        <CardHeader title="Yeni sayım başlat" subtitle="Sistem stoğu sayım başladığı an dondurulur." />
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <Field label="Sayım adı"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Kasım sonu tam sayım" /></Field>
          <Field label="Kapsam"><Select value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: e.target.value })}>
            <option value="">Tam sayım (tüm ürünler)</option>{byKind(terms.data, 'CATEGORY').map((t) => <option key={t.id} value={t.id}>Kısmi: {t.name}</option>)}
          </Select></Field>
          <Button variant="primary" icon="play_arrow" loading={start.isPending} onClick={() => start.mutate()}>Sayımı başlat</Button>
        </div>
      </Card>
      <Card padded={false}>
        {q.isLoading ? <TableSkeleton /> : !q.data?.length ? <EmptyState icon="fact_check" title="Henüz sayım yapılmadı" /> : (
          <Table>
            <thead><tr><Th>No</Th><Th>Sayım</Th><Th>Kapsam</Th><Th>Başlangıç</Th><Th>Sayım personeli</Th><Th align="right">Sayılan</Th><Th align="right">Farklı satır</Th><Th align="right">Net fark</Th><Th align="center">Durum</Th></tr></thead>
            <tbody>{q.data.map((c) => (
              <tr key={c.id} className="cursor-pointer hover:bg-surface-secondary/60" onClick={() => navigate(`/stok/sayim/${c.id}`)}>
                <Td className="num font-semibold">{c.no}</Td><Td className="font-medium">{c.name}</Td><Td>{c.categoryName ?? 'Tam sayım'}</Td>
                <Td className="num text-text-secondary">{dateTime(c.createdAt)}</Td><Td>{c.createdByName}</Td>
                <Td align="right" className="num">{c.countedLines} / {c.lineCount}</Td><Td align="right" className="num">{c.diffLines}</Td>
                <Td align="right" className={cx('num font-semibold', c.diffQty > 0 ? 'text-success' : c.diffQty < 0 ? 'text-danger' : '')}>{c.diffQty > 0 ? `+${c.diffQty}` : c.diffQty}</Td>
                <Td align="center"><StatusBadge status={c.status} /></Td>
              </tr>))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  )
}

export function StockCountDetailPage() {
  const { id } = useParams()
  const { can } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['count', id], queryFn: () => api.get<CountDetail>(`/inventory/counts/${id}`) })
  const [counted, setCounted] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState('')
  const [confirm, setConfirm] = useState<'submit' | 'approve' | 'cancel' | null>(null)
  useEffect(() => {
    if (q.data) setCounted(Object.fromEntries(q.data.lines.map((l) => [l.id, l.countedQty == null ? '' : String(l.countedQty)])))
  }, [q.data])
  const lines = useMemo(() => (q.data?.lines ?? []).filter((l) => !filter || `${l.productName} ${l.sku} ${l.color} ${l.size}`.toLocaleLowerCase('tr-TR').includes(filter.toLocaleLowerCase('tr-TR'))), [q.data, filter])
  const save = useMutation({
    mutationFn: () => api.put(`/inventory/counts/${id}/lines`, Object.entries(counted).map(([lineId, v]) => ({ lineId, countedQty: v === '' ? null : Number(v) }))),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['count', id] }); toast('Sayım kaydedildi.') },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  const action = useMutation({
    mutationFn: async (a: 'submit' | 'approve' | 'cancel') => {
      if (a === 'submit') await api.put(`/inventory/counts/${id}/lines`, Object.entries(counted).map(([lineId, v]) => ({ lineId, countedQty: v === '' ? null : Number(v) })))
      return api.post<{ movements?: number }>(`/inventory/counts/${id}/${a}`)
    },
    onSuccess: (r, a) => {
      qc.invalidateQueries()
      setConfirm(null)
      toast(a === 'approve' ? `Sayım onaylandı; ${r?.movements ?? 0} stok hareketi oluşturuldu.` : a === 'submit' ? 'Sayım onaya gönderildi.' : 'Sayım iptal edildi.')
    },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  if (q.isLoading || !q.data) return <Card><Skeleton className="h-40" /></Card>
  const c = q.data.count
  const editable = c.status === 'OPEN'
  const diffs = q.data.lines.map((l) => ({ l, d: counted[l.id] === '' || counted[l.id] === undefined ? null : Number(counted[l.id]) - l.systemQty }))
  const plus = diffs.reduce((a, x) => a + (x.d && x.d > 0 ? x.d : 0), 0)
  const minus = diffs.reduce((a, x) => a + (x.d && x.d < 0 ? x.d : 0), 0)
  const countedN = diffs.filter((x) => x.d !== null).length

  return (
    <div className="space-y-6">
      <Link to="/stok/sayim" className="inline-flex items-center gap-1 text-table text-text-secondary hover:text-text-primary"><Icon name="arrow_back" className="text-[16px]" />Sayımlar</Link>
      <PageHeader title={c.name} badge={<StatusBadge status={c.status} />} description={`${c.no} · ${c.categoryName ?? 'Tam sayım'} · ${dateTime(c.createdAt)} · ${c.createdByName ?? ''}`}
        actions={<>
          {editable && <Button icon="save" loading={save.isPending} onClick={() => save.mutate()}>Kaydet</Button>}
          {editable && <Button variant="primary" icon="send" onClick={() => setConfirm('submit')}>Onaya gönder</Button>}
          {c.status === 'SUBMITTED' && can('inventory.approve') && <Button variant="primary" icon="task_alt" onClick={() => setConfirm('approve')}>Farkları onayla</Button>}
          {(editable || c.status === 'SUBMITTED') && <Button variant="ghost" icon="cancel" onClick={() => setConfirm('cancel')}>İptal</Button>}
        </>} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card><div className="text-caption text-text-secondary uppercase">Sayılan satır</div><div className="num mt-1 text-section font-semibold">{countedN} / {q.data.lines.length}</div></Card>
        <Card><div className="text-caption text-text-secondary uppercase">Fazla çıkan</div><div className="num mt-1 text-section font-semibold text-success">+{plus}</div></Card>
        <Card><div className="text-caption text-text-secondary uppercase">Eksik çıkan</div><div className="num mt-1 text-section font-semibold text-danger">{minus}</div></Card>
        <Card><div className="text-caption text-text-secondary uppercase">Net fark</div><div className="num mt-1 text-section font-semibold">{plus + minus > 0 ? '+' : ''}{plus + minus}</div></Card>
      </div>

      <Card padded={false}>
        <div className="border-b border-border p-4 md:w-96"><Input icon="search" placeholder="Listede ara…" value={filter} onChange={(e) => setFilter(e.target.value)} /></div>
        <Table>
          <thead><tr><Th>Ürün</Th><Th>Varyant</Th><Th align="right">Sistem stoğu</Th><Th align="center">Sayılan</Th><Th align="right">Fark</Th></tr></thead>
          <tbody>{lines.map((l) => {
            const v = counted[l.id] ?? ''
            const d = v === '' ? null : Number(v) - l.systemQty
            return (
              <tr key={l.id} className={cx(d !== null && d !== 0 && 'bg-warning-soft/50')}>
                <Td className="font-semibold">{l.productName}<div className="num text-caption font-normal text-text-muted">{l.sku}</div></Td>
                <Td>{variantLabel(l.color, l.size)}</Td>
                <Td align="right" className="num text-text-secondary">{l.systemQty}</Td>
                <Td align="center">
                  <div className="inline-flex items-center gap-1">
                    {editable && <button type="button" aria-label="Azalt" className="h-11 w-11 rounded-lg bg-surface-secondary text-section font-bold" onClick={() => setCounted((x) => ({ ...x, [l.id]: String(Math.max(0, Number(v || l.systemQty) - 1)) }))}>−</button>}
                    <input aria-label="Sayılan adet" disabled={!editable} inputMode="numeric" className="num h-11 w-20 rounded-lg border border-border text-center text-section font-semibold focus:border-primary focus:outline-none disabled:bg-surface-secondary"
                      value={v} placeholder="—" onChange={(e) => setCounted((x) => ({ ...x, [l.id]: e.target.value.replace(/\D/g, '') }))} />
                    {editable && <button type="button" aria-label="Artır" className="h-11 w-11 rounded-lg bg-surface-secondary text-section font-bold" onClick={() => setCounted((x) => ({ ...x, [l.id]: String(Number(v === '' ? l.systemQty : v) + 1) }))}>+</button>}
                    {editable && v === '' && <button type="button" className="ml-1 rounded-md px-2 py-1 text-caption font-semibold text-primary hover:bg-primary-soft" onClick={() => setCounted((x) => ({ ...x, [l.id]: String(Math.max(0, l.systemQty)) }))}>= Sistem</button>}
                  </div>
                </Td>
                <Td align="right">{d === null ? <span className="text-text-muted">—</span> : d === 0 ? <Badge tone="success">Eşit</Badge> : <span className={cx('num font-semibold', d > 0 ? 'text-success' : 'text-danger')}>{d > 0 ? `+${d}` : d}</span>}</Td>
              </tr>
            )
          })}</tbody>
        </Table>
      </Card>

      <ConfirmDialog open={confirm === 'submit'} onClose={() => setConfirm(null)} loading={action.isPending} onConfirm={() => action.mutate('submit')} title="Sayımı onaya gönder"
        effect={<>{countedN} satır sayıldı; {diffs.filter((x) => x.d).length} satırda fark var (net {plus + minus}). Sayılmayan satırlar değiştirilmez.</>}
        reversible="Gönderildikten sonra sayım düzenlenemez; gerekirse iptal edilip yeniden başlatılır." confirmLabel="Onaya gönder" />
      <ConfirmDialog open={confirm === 'approve'} onClose={() => setConfirm(null)} loading={action.isPending} onConfirm={() => action.mutate('approve')} title="Sayım farklarını stoğa işle"
        effect={<>Fazla çıkan <strong className="text-success">+{plus}</strong>, eksik çıkan <strong className="text-danger">{minus}</strong> adet için “Sayım farkı” hareketleri oluşturulacak.</>}
        reversible="Geri alınamaz; düzeltme yeni bir sayım veya stok düzeltmesiyle yapılır." permission="Sayım/düzeltme onayı" confirmLabel="Farkları onayla" />
      <ConfirmDialog open={confirm === 'cancel'} onClose={() => setConfirm(null)} loading={action.isPending} onConfirm={() => action.mutate('cancel')} title="Sayımı iptal et" danger
        effect="Bu sayım iptal edilecek; stokta hiçbir değişiklik yapılmaz." reversible="İptal edilen sayım yeniden açılamaz." confirmLabel="Sayımı iptal et" />
    </div>
  )
}
