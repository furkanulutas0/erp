import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAccounts } from '../lib/hooks'
import type { Shift } from '../lib/types'
import { dateTime, tl, tlSigned } from '../lib/format'
import { Button, Card, CardHeader, EmptyState, Field, Icon, Kpi, PageHeader, StatusBadge, Table, TableSkeleton, Td, Textarea, Th, cx } from '../components/ui'
import { Modal, useToast } from '../components/overlay'
import { CloseShiftModal } from './PosPage'

export function CashPage() {
  const { can, user } = useAuth()
  const accounts = useAccounts()
  const shifts = useQuery({ queryKey: ['shifts'], queryFn: () => api.get<Shift[]>('/shifts') })
  const [approve, setApprove] = useState<Shift | null>(null)
  const [closing, setClosing] = useState<Shift | null>(null)
  const qc = useQueryClient()
  const cash = (accounts.data ?? []).filter((a) => a.type === 'CASH')
  const list = shifts.data ?? []
  const open = list.filter((s) => s.status === 'OPEN')
  const pending = list.filter((s) => s.status === 'PENDING_APPROVAL')
  const diffs = list.filter((s) => s.status !== 'OPEN').reduce((a, s) => a + Number(s.difference ?? 0), 0)
  return (
    <div className="space-y-6">
      <PageHeader title="Kasa & Vardiyalar" description="Kasa bakiyesi, açık vardiyalar ve gün sonu kapanışları (Z raporu benzeri). Fark varsa yetkili onayı gerekir." />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {cash.map((a) => <Kpi key={a.id} label={a.name} icon="point_of_sale" tone="success" value={tl(a.balance)} foot={`Bugün +${tl(a.todayIn)} / −${tl(a.todayOut)}`} />)}
        <Kpi label="Açık vardiya" icon="lock_open" value={String(open.length)} foot={open.map((s) => s.userName).join(', ') || 'Açık vardiya yok'} />
        <Kpi label="Onay bekleyen fark" icon="pending_actions" tone="warning" value={String(pending.length)} foot="Kasa farkı kapatma" />
        <Kpi label="Toplam kasa farkı" icon="balance" tone={diffs === 0 ? 'success' : 'warning'} value={tlSigned(diffs)} foot="Son 200 vardiya" />
      </div>
      <Card padded={false}>
        <div className="p-5"><CardHeader title="Vardiya geçmişi" subtitle="Beklenen nakit = açılış + nakit satış + diğer nakit hareketleri" /></div>
        {shifts.isLoading ? <TableSkeleton /> : list.length === 0 ? <EmptyState icon="point_of_sale" title="Henüz vardiya yok" description="Kasa ekranından ilk vardiyayı açın." /> : (
          <Table>
            <thead><tr><Th>Vardiya</Th><Th>Kasiyer</Th><Th>Açılış</Th><Th>Kapanış</Th><Th align="right">Satış</Th><Th align="right">Beklenen</Th><Th align="right">Sayılan</Th><Th align="right">Fark</Th><Th align="center">Durum</Th><Th /></tr></thead>
            <tbody>{list.map((s) => (
              <tr key={s.id} className="hover:bg-surface-secondary/60">
                <Td className="num font-semibold">{s.no}<div className="text-caption font-normal text-text-muted">{s.cashAccountName}</div></Td>
                <Td>{s.userName}</Td><Td className="num text-text-secondary">{dateTime(s.openedAt)}<div className="text-caption">Açılış: {tl(s.openingAmount)}</div></Td>
                <Td className="num text-text-secondary">{dateTime(s.closedAt)}</Td>
                <Td align="right" className="num">{tl(s.salesTotal)}<div className="text-caption text-text-muted">{s.saleCount} fiş</div></Td>
                <Td align="right" className="num">{s.expectedCash != null ? tl(s.expectedCash) : '—'}</Td>
                <Td align="right" className="num">{s.countedCash != null ? tl(s.countedCash) : '—'}</Td>
                <Td align="right" className={cx('num font-semibold', Number(s.difference) > 0 ? 'text-success' : Number(s.difference) < 0 ? 'text-danger' : '')}>{s.difference != null ? tlSigned(s.difference) : '—'}
                  {s.note && <div className="max-w-40 truncate text-caption font-normal text-text-muted" title={s.note}>{s.note}</div>}</Td>
                <Td align="center"><StatusBadge status={s.status} />{s.approvedByName && s.status === 'CLOSED' && <div className="text-caption text-text-muted">{s.approvedByName}</div>}</Td>
                <Td align="right">
                  {s.status === 'PENDING_APPROVAL' && can('shift.approve') && <Button size="sm" variant="primary" onClick={() => setApprove(s)}>Onayla</Button>}
                  {s.status === 'OPEN' && (s.userId === user?.id || can('shift.approve')) && <Button size="sm" onClick={() => setClosing(s)}>Kapat</Button>}
                </Td>
              </tr>))}
            </tbody>
          </Table>
        )}
      </Card>
      {approve && <ApproveModal shift={approve} onClose={() => setApprove(null)} />}
      {closing && <CloseShiftModal shift={closing} onClose={() => setClosing(null)} onClosed={() => { setClosing(null); qc.invalidateQueries() }} />}
    </div>
  )
}

function ApproveModal({ shift, onClose }: { shift: Shift; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [note, setNote] = useState('')
  const m = useMutation({
    mutationFn: () => api.post(`/shifts/${shift.id}/approve`, { note: note || null }),
    onSuccess: () => { qc.invalidateQueries(); toast('Kasa farkı onaylandı ve deftere işlendi.'); onClose() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Modal open onClose={onClose} title={`Kasa farkı onayı · ${shift.no}`} size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Farkı onayla</Button></>}>
      <div className="space-y-4 text-table">
        <div className="grid grid-cols-3 gap-2 rounded-lg bg-surface-secondary p-3">
          <div><div className="text-caption text-text-secondary">Beklenen</div><div className="num font-semibold">{tl(shift.expectedCash)}</div></div>
          <div><div className="text-caption text-text-secondary">Sayılan</div><div className="num font-semibold">{tl(shift.countedCash)}</div></div>
          <div><div className="text-caption text-text-secondary">Fark</div><div className={cx('num font-semibold', Number(shift.difference) < 0 ? 'text-danger' : 'text-success')}>{tlSigned(shift.difference)}</div></div>
        </div>
        <p className="text-text-secondary">Kasiyer açıklaması: <strong className="text-text-primary">{shift.note ?? '—'}</strong></p>
        <div className="flex items-start gap-2 text-text-secondary"><Icon name="history" className="text-[16px]" />Onaylanınca fark “Kasa farkı” hareketi olarak kasa defterine yazılır; geri alınamaz, düzeltme ters kayıtla yapılır.</div>
        <Field label="Onay notu"><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
    </Modal>
  )
}
