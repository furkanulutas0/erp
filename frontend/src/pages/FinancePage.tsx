import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAccounts } from '../lib/hooks'
import type { Account, FinanceMovement, PosReceivable } from '../lib/types'
import { accountTypeIcon, accountTypeLabel, date, financeMovementLabel, relativeDay, tl, tlSigned, todayIso } from '../lib/format'
import { Badge, Button, Card, CardHeader, EmptyState, Field, Icon, Input, Kpi, PageHeader, Select, Skeleton, Table, TableSkeleton, Td, Th, cx } from '../components/ui'
import { Drawer, Modal, useToast } from '../components/overlay'

export function FinancePage() {
  const { can } = useAuth()
  const [params, setParams] = useSearchParams()
  const accounts = useAccounts()
  const [accountFilter, setAccountFilter] = useState('')
  const movements = useQuery({ queryKey: ['finance-movements', accountFilter], queryFn: () => api.get<FinanceMovement[]>('/finance/movements', { accountId: accountFilter, limit: 100 }) })
  const pos = useQuery({ queryKey: ['pos-receivables'], queryFn: () => api.get<PosReceivable[]>('/finance/pos-receivables') })
  const [dialog, setDialog] = useState<'IN' | 'OUT' | 'TRANSFER' | 'ACCOUNT' | null>(null)
  useEffect(() => { const i = params.get('islem'); if (i === 'IN' || i === 'OUT' || i === 'TRANSFER') { setDialog(i); setParams({}, { replace: true }) } }, [params, setParams])
  const [editing, setEditing] = useState<Account | null>(null)
  const list = accounts.data ?? []
  const sumType = (t: Account['type']) => list.filter((a) => a.type === t).reduce((a, x) => a + Number(x.balance ?? 0), 0)
  const cash = sumType('CASH'), bank = sumType('BANK'), posPending = sumType('POS'), cc = sumType('CREDIT_CARD')
  const due = (pos.data ?? []).reduce((a, p) => a + Number(p.dueToday), 0)

  return (
    <div className="space-y-6">
      <PageHeader title="Finans Özeti" badge={<Badge tone="success" icon="verified">Canlı Mutabakat</Badge>}
        description="Kasa, banka ve POS alacaklarınız ile para hareketleri. Tüm hareketler defterden hesaplanır."
        actions={can('finance.write') && <>
          <Button icon="sync_alt" onClick={() => setDialog('TRANSFER')}>Virman</Button>
          <Button icon="north_east" onClick={() => setDialog('OUT')}>Ödeme / Gider Kaydet</Button>
          <Button variant="primary" icon="south_west" onClick={() => setDialog('IN')}>Tahsilat Kaydet</Button>
        </>} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        <Kpi label="Toplam Kasa" icon="point_of_sale" value={tl(cash)} foot="Mağaza nakit mevcudu" valueClass="text-[24px]" />
        <Kpi label="Toplam Banka" icon="account_balance" value={tl(bank)} foot={`${list.filter((a) => a.type === 'BANK').length} vadesiz hesap`} valueClass="text-[24px]" />
        <Kpi label="Beklenen POS Alacağı" icon="credit_card" tone="info" value={tl(posPending)} foot={due > 0 ? `${tl(due)} valörü geldi` : 'Valör bekleyen kartlar'} valueClass="text-[24px] text-info" />
        <Kpi label="Müşteri Cari Alacakları" icon="contacts" tone="neutral" value={tl(0)} foot="Veresiye S6 ile" valueClass="text-[24px] text-text-muted" />
        <Kpi label="Tedarikçi Borçları" icon="local_shipping" tone="neutral" value={tl(0)} foot="Alış faturası S7 ile" valueClass="text-[24px] text-text-muted" />
        <Kpi label="Net Nakit Pozisyonu" icon="account_balance_wallet" tone="success" value={tlSigned(cash + bank + posPending + cc)} foot="Kasa + banka + POS alacağı" valueClass="text-[24px] text-success" />
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-section font-semibold"><Icon name="hub" className="text-primary" />Finans Hesapları <Badge>{list.length} Hesap</Badge></h2>
          {can('finance.accounts.manage') && <Button size="sm" icon="add" onClick={() => setDialog('ACCOUNT')}>Hesap ekle</Button>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {accounts.isLoading && Array.from({ length: 4 }).map((_, i) => <Card key={i}><Skeleton className="h-28" /></Card>)}
          {list.map((a) => (
            <Card key={a.id} className={cx('flex flex-col justify-between gap-4 border-l-4', a.type === 'CASH' ? 'border-l-success' : a.type === 'BANK' ? 'border-l-primary' : a.type === 'POS' ? 'border-l-info' : 'border-l-warning')}>
              <div className="flex items-start justify-between">
                <div><Badge tone={a.type === 'CASH' ? 'success' : a.type === 'BANK' ? 'primary' : 'info'} icon={accountTypeIcon[a.type]}>{accountTypeLabel[a.type]}</Badge>
                  <div className="mt-2 text-card font-semibold">{a.name}</div>
                  <div className="num text-caption text-text-muted">{a.type === 'POS' ? `Valör: ${a.valueDays} gün · %${Number(a.commissionRate)} kom. → ${a.linkedAccountName ?? '—'}` : a.iban ? `${a.iban.slice(0, 14)}…` : a.bankName ?? 'Nakit'}</div></div>
                <div className="flex items-center gap-1">
                  {!a.active && <Badge>Pasif</Badge>}
                  {can('finance.accounts.manage') && <Button size="sm" variant="ghost" icon="edit" aria-label={`${a.name} düzenle`} onClick={() => setEditing(a)} />}
                </div>
              </div>
              <div>
                <div className={cx('num text-[22px] font-semibold', Number(a.balance) < 0 && 'text-danger')}>{tl(a.balance)}</div>
                <div className="mt-1 flex items-center justify-between text-caption text-text-secondary">
                  <span className="flex items-center gap-1"><Icon name="schedule" className="text-[14px]" />Son: {relativeDay(a.lastMovementAt)}</span>
                  <button type="button" className="font-semibold text-primary" onClick={() => setAccountFilter(a.id)}>Hareketler →</button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <Card padded={false} className="lg:col-span-8">
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <CardHeader title={<span className="flex items-center gap-2"><Icon name="swap_horiz" className="text-primary" />Son Para Hareketleri</span>} subtitle="Nakit, kart ve transfer hareketleri; bakiye hesap bazında" />
            <Select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} aria-label="Hesap filtresi">
              <option value="">Tüm Hesaplar</option>{list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          </div>
          {movements.isLoading ? <TableSkeleton /> : !movements.data?.length ? <EmptyState icon="swap_horiz" title="Bu hesapta hareket yok" /> : (
            <Table>
              <thead><tr><Th>Tarih</Th><Th>Hesap</Th><Th>Açıklama</Th><Th>Kategori</Th><Th align="right">Tutar</Th><Th align="right">Bakiye</Th><Th>Belge</Th></tr></thead>
              <tbody>{movements.data.map((m) => (
                <tr key={m.id} className="hover:bg-surface-secondary/60">
                  <Td className="num whitespace-nowrap text-text-secondary">{relativeDay(m.occurredAt)}{m.valueDate && m.accountType === 'POS' && <div className="text-caption text-text-muted">Valör {date(m.valueDate)}</div>}</Td>
                  <Td className="font-medium">{m.accountName}</Td>
                  <Td>{m.description ?? '—'}{m.counterparty && <div className="text-caption text-text-muted">{m.counterparty}</div>}</Td>
                  <Td><Badge>{financeMovementLabel[m.type] ?? m.type}</Badge></Td>
                  <Td align="right" className={cx('num font-semibold', Number(m.amount) >= 0 ? 'text-success' : 'text-danger')}>{tlSigned(m.amount)}</Td>
                  <Td align="right" className="num text-text-secondary">{tl(m.runningBalance)}</Td>
                  <Td className="num text-text-secondary">{m.sourceType === 'SALE' ? <Link className="text-primary" to={`/satislar`}>{m.sourceNo}</Link> : m.sourceNo ?? '—'}</Td>
                </tr>))}
              </tbody>
            </Table>
          )}
        </Card>
        <Card className="space-y-4 lg:col-span-4">
          <CardHeader title={<span className="flex items-center gap-2"><Icon name="notification_important" className="text-warning" />Beklenen POS Alacakları</span>} subtitle="Valör tarihinde bağlı banka hesabına geçer" />
          {(pos.data ?? []).map((p) => (
            <div key={p.accountId} className="rounded-lg bg-surface-low p-3.5">
              <div className="flex items-center justify-between"><span className="text-table font-semibold">{p.name}</span><span className="num text-body font-semibold text-info">{tl(p.pending)}</span></div>
              <div className="mt-1 text-caption text-text-secondary">→ {p.linkedAccountName} · {p.nextValueDate ? `Sonraki valör ${date(p.nextValueDate)}` : 'Bekleyen valör yok'}</div>
              {Number(p.dueToday) > 0 && <div className="mt-2 flex items-center justify-between rounded bg-success-soft px-2 py-1 text-caption font-semibold text-success"><span>Valörü geldi</span><span className="num">{tl(p.dueToday)}</span></div>}
            </div>
          ))}
          <Link to="/finans/pos"><Button className="w-full" icon="price_check">POS Mutabakatı</Button></Link>
          <div className="rounded-lg border border-dashed border-border p-3 text-caption text-text-secondary">Tedarikçi ödemeleri, çek/senet vadeleri ve tekrarlayan giderler S7–S8’de bu listeye eklenecek.</div>
        </Card>
      </div>

      {(dialog === 'IN' || dialog === 'OUT') && <ManualMovement direction={dialog} accounts={list} onClose={() => setDialog(null)} />}
      {dialog === 'TRANSFER' && <TransferModal accounts={list} onClose={() => setDialog(null)} />}
      {dialog === 'ACCOUNT' && <AccountDrawer accounts={list} onClose={() => setDialog(null)} />}
      {editing && <AccountDrawer accounts={list} account={editing} onClose={() => setEditing(null)} />}
    </div>
  )
}

function ManualMovement({ direction, accounts, onClose }: { direction: 'IN' | 'OUT'; accounts: Account[]; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const usable = accounts.filter((a) => a.active && a.type !== 'POS')
  const [f, setF] = useState({ accountId: usable[0]?.id ?? '', amount: '', description: '', counterparty: '', date: todayIso() })
  const m = useMutation({
    mutationFn: () => api.post<{ no: string }>('/finance/movements', { ...f, direction, amount: Number(f.amount) }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['accounts'] }); qc.invalidateQueries({ queryKey: ['finance-movements'] }); toast(`${direction === 'IN' ? 'Tahsilat' : 'Ödeme'} kaydedildi (${r.no}).`); onClose() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Modal open onClose={onClose} title={direction === 'IN' ? 'Tahsilat kaydet' : 'Ödeme / gider kaydet'} description="Para hareketi seçilen hesabın defterine yazılır; silinemez, düzeltme ters kayıtla yapılır."
      footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" loading={m.isPending} disabled={!f.accountId || !(Number(f.amount) > 0) || !f.description.trim()} onClick={() => m.mutate()}>Kaydet</Button></>}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Hesap" required><Select value={f.accountId} onChange={(e) => setF({ ...f, accountId: e.target.value })}>{usable.map((a) => <option key={a.id} value={a.id}>{a.name} ({tl(a.balance)})</option>)}</Select></Field>
        <Field label="Tutar" required><Input prefix="₺" type="number" min="0" step="0.01" autoFocus value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Açıklama" required className="md:col-span-2"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder={direction === 'IN' ? 'Ör. havale ile tahsilat' : 'Ör. kargo ödemesi'} /></Field>
        <Field label={direction === 'IN' ? 'Kimden' : 'Kime'}><Input value={f.counterparty} onChange={(e) => setF({ ...f, counterparty: e.target.value })} /></Field>
        <Field label="Tarih"><Input type="date" value={f.date} max={todayIso()} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}

function TransferModal({ accounts, onClose }: { accounts: Account[]; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const usable = accounts.filter((a) => a.active)
  const [f, setF] = useState({ fromAccountId: usable.find((a) => a.type === 'CASH')?.id ?? '', toAccountId: usable.find((a) => a.type === 'BANK')?.id ?? '', amount: '', description: '' })
  const from = usable.find((a) => a.id === f.fromAccountId)
  const m = useMutation({
    mutationFn: () => api.post<{ no: string }>('/finance/transfers', { ...f, amount: Number(f.amount) }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['accounts'] }); qc.invalidateQueries({ queryKey: ['finance-movements'] }); toast(`Virman yapıldı (${r.no}).`); onClose() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Modal open onClose={onClose} title="Virman" description="Kasadan bankaya, bankadan kasaya veya hesaplar arası transfer."
      footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" loading={m.isPending} disabled={!f.fromAccountId || !f.toAccountId || f.fromAccountId === f.toAccountId || !(Number(f.amount) > 0)} onClick={() => m.mutate()}>Virmanı yap</Button></>}>
      <div className="space-y-4">
        <div className="grid items-end gap-3 md:grid-cols-[1fr_auto_1fr]">
          <Field label="Kaynak hesap"><Select value={f.fromAccountId} onChange={(e) => setF({ ...f, fromAccountId: e.target.value })}>{usable.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
          <Icon name="arrow_forward" className="hidden pb-2.5 text-text-muted md:block" />
          <Field label="Hedef hesap"><Select value={f.toAccountId} onChange={(e) => setF({ ...f, toAccountId: e.target.value })}>{usable.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
        </div>
        <Field label="Tutar" hint={from ? `Kaynak bakiye: ${tl(from.balance)}` : undefined}><Input prefix="₺" type="number" min="0" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Açıklama"><Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Ör. gün sonu nakit bankaya yatırıldı" /></Field>
      </div>
    </Modal>
  )
}

export function AccountDrawer({ accounts, onClose, defaultType = 'BANK', account }: { accounts: Account[]; onClose: () => void; defaultType?: Account['type']; account?: Account }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({
    type: (account?.type ?? defaultType) as string, name: account?.name ?? '', bankName: account?.bankName ?? '', iban: account?.iban ?? '',
    commissionRate: account ? String(Number(account.commissionRate ?? 0)) : '', valueDays: String(account?.valueDays ?? 1),
    linkedAccountId: account?.linkedAccountId ?? '', openingBalance: '', active: account?.active ?? true,
  })
  const banks = accounts.filter((a) => a.type === 'BANK')
  const m = useMutation({
    mutationFn: () => {
      const body = {
        ...f, commissionRate: f.commissionRate ? Number(f.commissionRate) : account ? 0 : null, valueDays: Number(f.valueDays || 0),
        linkedAccountId: f.linkedAccountId || null, openingBalance: f.openingBalance ? Number(f.openingBalance) : null,
      }
      return account ? api.patch(`/finance/accounts/${account.id}`, body) : api.post('/finance/accounts', body)
    },
    onSuccess: () => { qc.invalidateQueries(); toast(account ? 'Hesap güncellendi.' : 'Hesap eklendi.'); onClose() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Drawer open onClose={onClose} title={account ? 'Hesabı düzenle' : 'Yeni finans hesabı'} footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Kaydet</Button></>}>
      <div className="space-y-4">
        <Field label="Hesap türü"><Select value={f.type} disabled={!!account} onChange={(e) => setF({ ...f, type: e.target.value })}>{Object.entries(accountTypeLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <Field label="Hesap adı" required><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={f.type === 'POS' ? 'Garanti POS' : f.type === 'CASH' ? 'Merkez kasa' : 'İş Bankası vadesiz TL'} /></Field>
        {f.type !== 'CASH' && <Field label="Banka"><Input value={f.bankName} onChange={(e) => setF({ ...f, bankName: e.target.value })} /></Field>}
        {f.type === 'BANK' && <Field label="IBAN"><Input value={f.iban} onChange={(e) => setF({ ...f, iban: e.target.value.toUpperCase() })} placeholder="TR00 0000 …" /></Field>}
        {f.type === 'POS' && <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Komisyon oranı (%)"><Input type="number" step="0.01" value={f.commissionRate} onChange={(e) => setF({ ...f, commissionRate: e.target.value })} placeholder="1,85" /></Field>
            <Field label="Valör (gün)"><Input type="number" min="0" value={f.valueDays} onChange={(e) => setF({ ...f, valueDays: e.target.value })} /></Field>
          </div>
          <Field label="Bağlı banka hesabı" required><Select value={f.linkedAccountId} onChange={(e) => setF({ ...f, linkedAccountId: e.target.value })}><option value="">Seçiniz</option>{banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        </>}
        {!account && f.type !== 'POS' && <Field label="Açılış bakiyesi" hint="Mevcut bakiyeyi açılış hareketi olarak kaydeder."><Input prefix="₺" type="number" step="0.01" value={f.openingBalance} onChange={(e) => setF({ ...f, openingBalance: e.target.value })} /></Field>}
        {account && <>
          <label className="flex items-center gap-2 text-table"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Hesap aktif</label>
          {f.type === 'POS' && <p className="text-caption text-text-muted">Komisyon, kartlı satışta müşterinin ödediği tutara eklenir. Komisyon ve valör değişikliği yalnızca yeni satışlara uygulanır.</p>}
        </>}
      </div>
    </Drawer>
  )
}
