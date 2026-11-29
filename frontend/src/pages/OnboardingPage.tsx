import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Button, Card, Field, Icon, Input, Textarea, cx } from '../components/ui'
import { useToast } from '../components/overlay'

const STEPS = ['İşletme bilgileri', 'Mağaza', 'Finans hesapları', 'Hazır']

/** İlk kurulum: işletme → mağaza → kasa/banka/POS → dashboard. Ürünler ve personel daveti daha sonra yapılabilir. */
export function OnboardingPage() {
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [biz, setBiz] = useState({ name: user?.tenantName ?? '', phone: '', address: '', taxOffice: '', taxNo: '' })
  const [store, setStore] = useState({ name: user?.locationName ?? '', address: '', phone: '' })
  const [fin, setFin] = useState({ bankName: '', bankAccount: '', iban: '', posName: '', commission: '1.85', valueDays: '1' })
  const finish = useMutation({
    mutationFn: async () => {
      await api.put('/settings', biz)
      const locs = await api.get<{ id: string }[]>('/locations')
      if (locs[0]) await api.put('/locations', { id: locs[0].id, ...store })
      if (fin.bankAccount) {
        const bank = await api.post<{ id: string }>('/finance/accounts', { type: 'BANK', name: fin.bankAccount, bankName: fin.bankName, iban: fin.iban })
        if (fin.posName) await api.post('/finance/accounts', { type: 'POS', name: fin.posName, bankName: fin.bankName, commissionRate: Number(fin.commission), valueDays: Number(fin.valueDays), linkedAccountId: bank.id })
      }
      await api.post('/settings/onboarding-complete')
      await refresh()
    },
    onSuccess: () => { toast('Kurulum tamamlandı. Hoş geldiniz!'); navigate('/', { replace: true }) },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  const skip = async () => { await api.post('/settings/onboarding-complete'); await refresh(); navigate('/', { replace: true }) }

  return (
    <div className="flex min-h-screen items-start justify-center bg-background p-6 md:pt-16">
      <div className="w-full max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white"><Icon name="storefront" /></div><div><h1 className="text-section font-semibold">Butiğinizi kuralım</h1><p className="text-table text-text-secondary">Birkaç adımda hazır. İstediğiniz zaman sonra tamamlayabilirsiniz.</p></div></div>
          <Button variant="ghost" onClick={skip}>Daha sonra</Button>
        </div>
        <div className="flex gap-2">{STEPS.map((s, i) => <div key={s} className="flex-1"><div className={cx('h-1.5 rounded-full', i <= step ? 'bg-primary' : 'bg-surface-variant')} /><div className={cx('mt-1.5 text-caption', i === step ? 'font-semibold text-primary' : 'text-text-muted')}>{s}</div></div>)}</div>
        <Card className="space-y-4 p-6">
          {step === 0 && <>
            <Field label="İşletme adı" required><Input value={biz.name} onChange={(e) => setBiz({ ...biz, name: e.target.value })} /></Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Telefon"><Input value={biz.phone} onChange={(e) => setBiz({ ...biz, phone: e.target.value })} placeholder="05XX XXX XX XX" /></Field>
              <Field label="Vergi dairesi (opsiyonel)"><Input value={biz.taxOffice} onChange={(e) => setBiz({ ...biz, taxOffice: e.target.value })} /></Field>
            </div>
            <Field label="Adres"><Textarea value={biz.address} onChange={(e) => setBiz({ ...biz, address: e.target.value })} /></Field>
          </>}
          {step === 1 && <>
            <Field label="Mağaza adı" required hint="v1 için en az bir mağaza zorunludur."><Input value={store.name} onChange={(e) => setStore({ ...store, name: e.target.value })} /></Field>
            <Field label="Mağaza telefonu"><Input value={store.phone} onChange={(e) => setStore({ ...store, phone: e.target.value })} /></Field>
            <Field label="Mağaza adresi"><Textarea value={store.address} onChange={(e) => setStore({ ...store, address: e.target.value })} /></Field>
          </>}
          {step === 2 && <>
            <div className="flex items-center gap-2 rounded-lg bg-success-soft px-3 py-2 text-table text-success"><Icon name="check_circle" />“Mağaza Kasası” otomatik oluşturuldu.</div>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Banka"><Input value={fin.bankName} onChange={(e) => setFin({ ...fin, bankName: e.target.value })} placeholder="Garanti BBVA" /></Field>
              <Field label="Hesap adı"><Input value={fin.bankAccount} onChange={(e) => setFin({ ...fin, bankAccount: e.target.value })} placeholder="Vadesiz TL" /></Field>
            </div>
            <Field label="IBAN"><Input value={fin.iban} onChange={(e) => setFin({ ...fin, iban: e.target.value.toUpperCase() })} /></Field>
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="POS cihazı adı"><Input value={fin.posName} onChange={(e) => setFin({ ...fin, posName: e.target.value })} placeholder="Garanti POS" /></Field>
              <Field label="Komisyon (%)"><Input type="number" step="0.01" value={fin.commission} onChange={(e) => setFin({ ...fin, commission: e.target.value })} /></Field>
              <Field label="Valör (gün)"><Input type="number" value={fin.valueDays} onChange={(e) => setFin({ ...fin, valueDays: e.target.value })} /></Field>
            </div>
            <p className="text-caption text-text-muted">POS cihazı, banka hesabına bağlanır. Bu adımı atlayıp Finans’tan da ekleyebilirsiniz.</p>
          </>}
          {step === 3 && (
            <div className="space-y-3 py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-soft text-success"><Icon name="rocket_launch" className="text-[28px]" /></div>
              <h2 className="text-section font-semibold">Her şey hazır</h2>
              <p className="text-table text-text-secondary">Sıradaki adımlar: ürünlerinizi ekleyin, personelinizi davet edin ve kasa ekranından ilk satışı yapın.</p>
            </div>
          )}
        </Card>
        <div className="flex justify-between">
          <Button icon="arrow_back" disabled={step === 0} onClick={() => setStep(step - 1)}>Geri</Button>
          {step < 3 ? <Button variant="primary" onClick={() => setStep(step + 1)}>Devam <Icon name="arrow_forward" /></Button>
            : <Button variant="primary" size="lg" icon="dashboard" loading={finish.isPending} onClick={() => finish.mutate()}>Dashboard’a git</Button>}
        </div>
      </div>
    </div>
  )
}
