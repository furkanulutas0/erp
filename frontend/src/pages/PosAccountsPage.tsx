import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAccounts } from '../lib/hooks'
import type { Account, PosReceivable } from '../lib/types'
import { date, tl } from '../lib/format'
import { Badge, Button, Card, CardHeader, EmptyState, Icon, PageHeader, Table, TableSkeleton, Td, Th } from '../components/ui'
import { ConfirmDialog, useToast } from '../components/overlay'
import { AccountDrawer } from './FinancePage'

export function PosAccountsPage() {
  const { can } = useAuth()
  const accounts = useAccounts()
  const q = useQuery({ queryKey: ['pos-receivables'], queryFn: () => api.get<PosReceivable[]>('/finance/pos-receivables') })
  const [settle, setSettle] = useState<PosReceivable | null>(null)
  const [adding, setAdding] = useState<'POS' | 'BANK' | null>(null)
  const [editing, setEditing] = useState<Account | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const m = useMutation({
    mutationFn: (p: PosReceivable) => api.post<{ no: string }>(`/finance/pos/${p.accountId}/settle`, {}),
    onSuccess: (r) => { qc.invalidateQueries(); toast(`Valör geçişi bankaya aktarıldı (${r.no}).`); setSettle(null) },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  const banks = (accounts.data ?? []).filter((a) => a.type === 'BANK')
  return (
    <div className="space-y-6">
      <PageHeader title="Banka & POS" description="POS cihazlarının komisyon ve valör bilgileri, beklenen net ödemeler ve gerçekleşen banka geçişleri."
        actions={can('finance.accounts.manage') && <><Button icon="account_balance" onClick={() => setAdding('BANK')}>Banka hesabı ekle</Button><Button variant="primary" icon="add" onClick={() => setAdding('POS')}>POS cihazı ekle</Button></>} />
      <Card padded={false}>
        <div className="p-5"><CardHeader title="POS Mutabakatı" subtitle="Beklenen net = brüt satış − komisyon. Valörü gelen tutar bağlı banka hesabına aktarılır." /></div>
        {q.isLoading ? <TableSkeleton /> : !q.data?.length ? <EmptyState icon="credit_card" title="Tanımlı POS cihazı yok" description="Kartlı satış alabilmek için bir POS cihazı ve bağlı banka hesabı tanımlayın." /> : (
          <Table>
            <thead><tr><Th>POS</Th><Th align="right">Brüt</Th><Th align="right">Komisyon</Th><Th align="right">Beklenen Net</Th><Th align="right">Gerçekleşen</Th><Th align="right">Bekleyen</Th><Th>Sonraki valör</Th><Th align="right">Valörü gelen</Th><Th /></tr></thead>
            <tbody>{q.data.map((p) => (
              <tr key={p.accountId} className="hover:bg-surface-secondary/60">
                <Td><div className="flex items-center gap-2.5"><div className="flex h-8 w-8 items-center justify-center rounded-lg bg-info-soft text-info"><Icon name="credit_card" /></div>
                  <div><div className="font-semibold">{p.name}</div><div className="text-caption text-text-muted">%{Number(p.commissionRate)} · {p.valueDays} gün valör → {p.linkedAccountName}</div></div>
                  {can('finance.accounts.manage') && <Button size="sm" variant="ghost" icon="edit" aria-label={`${p.name} düzenle`} onClick={() => setEditing(accounts.data?.find((a) => a.id === p.accountId) ?? null)} />}
                  {accounts.data?.some((a) => a.id === p.accountId && !a.active) && <Badge>Pasif</Badge>}</div></Td>
                <Td align="right" className="num">{tl(p.grossSales)}</Td><Td align="right" className="num text-danger">−{tl(p.commission)}</Td>
                <Td align="right" className="num font-semibold">{tl(p.expectedNet)}</Td><Td align="right" className="num text-success">{tl(p.settled)}</Td>
                <Td align="right" className="num font-semibold text-info">{tl(p.pending)}</Td>
                <Td className="num">{p.nextValueDate ? date(p.nextValueDate) : '—'}</Td>
                <Td align="right">{Number(p.dueToday) > 0 ? <Badge tone="success">{tl(p.dueToday)}</Badge> : <span className="text-text-muted">—</span>}</Td>
                <Td align="right">{can('finance.write') && <Button size="sm" variant="primary" disabled={!(Number(p.dueToday) > 0)} onClick={() => setSettle(p)}>Bankaya aktar</Button>}</Td>
              </tr>))}
            </tbody>
          </Table>
        )}
      </Card>
      <Card className="space-y-3">
        <CardHeader title="Banka hesapları" subtitle="Ekstre (CSV/Excel) yükleme ve otomatik eşleştirme Faz 2’de." />
        <div className="grid gap-3 md:grid-cols-3">{banks.map((b) => (
          <div key={b.id} className="rounded-lg bg-surface-low p-4"><div className="flex items-start justify-between gap-2"><div className="text-table font-semibold">{b.name}</div>
            <div className="flex items-center gap-1">{!b.active && <Badge>Pasif</Badge>}{can('finance.accounts.manage') && <Button size="sm" variant="ghost" icon="edit" aria-label={`${b.name} düzenle`} onClick={() => setEditing(b)} />}</div></div><div className="num text-caption text-text-muted">{b.bankName} · {b.iban ?? '—'}</div><div className="num mt-2 text-section font-semibold">{tl(b.balance)}</div></div>
        ))}</div>
      </Card>
      {settle && <ConfirmDialog open onClose={() => setSettle(null)} loading={m.isPending} onConfirm={() => m.mutate(settle)} title="POS valör geçişi"
        effect={<>{settle.name} hesabından <strong className="num">{tl(settle.dueToday)}</strong> {settle.linkedAccountName} hesabına aktarılacak.</>}
        reversible="Geri almak için ters yönde virman yapılır." confirmLabel="Bankaya aktar" />}
      {adding && <AccountDrawer accounts={accounts.data ?? []} defaultType={adding} onClose={() => setAdding(null)} />}
      {editing && <AccountDrawer accounts={accounts.data ?? []} account={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}
