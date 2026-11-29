import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Settings } from '../lib/types'
import { Button, Card, CardHeader, Field, Input, PageHeader, Skeleton, Textarea } from '../components/ui'
import { useToast } from '../components/overlay'

type Location = { id: string; name: string; type: string; address?: string; phone?: string }

export function SettingsPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const q = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const locs = useQuery({ queryKey: ['locations'], queryFn: () => api.get<Location[]>('/locations') })
  const [f, setF] = useState<Settings | null>(null)
  const [loc, setLoc] = useState<Location | null>(null)
  useEffect(() => { if (q.data) setF(q.data) }, [q.data])
  useEffect(() => { if (locs.data?.[0]) setLoc(locs.data[0]) }, [locs.data])
  const save = useMutation({
    mutationFn: async () => {
      await api.put('/settings', { name: f!.name, phone: f!.phone, address: f!.address, taxOffice: f!.taxOffice, taxNo: f!.taxNo, settings: { discountLimitPercent: Number(f!.settings.discountLimitPercent), receiptFooter: f!.settings.receiptFooter, criticalStockDefault: Number(f!.settings.criticalStockDefault) } })
      if (loc) await api.put('/locations', loc)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['settings'] }); qc.invalidateQueries({ queryKey: ['locations'] }); toast('Ayarlar kaydedildi.') },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  if (!f) return <Card><Skeleton className="h-60" /></Card>
  const s = f.settings
  const setS = (p: Partial<Settings['settings']>) => setF({ ...f, settings: { ...s, ...p } })
  return (
    <div className="space-y-6">
      <PageHeader title="İşletme Ayarları" description="İşletme, mağaza ve satış ayarları. Değişiklikler denetim kaydına yazılır."
        actions={<Button variant="primary" icon="save" loading={save.isPending} onClick={() => save.mutate()}>Kaydet</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader title="İşletme bilgileri" />
          <Field label="İşletme adı" required><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Telefon"><Input value={f.phone ?? ''} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="05XX XXX XX XX" /></Field>
            <Field label="Para birimi" hint="v1’de TRY olarak sabittir."><Input disabled value="Türk Lirası (₺)" /></Field>
            <Field label="Vergi dairesi"><Input value={f.taxOffice ?? ''} onChange={(e) => setF({ ...f, taxOffice: e.target.value })} /></Field>
            <Field label="VKN / TCKN"><Input value={f.taxNo ?? ''} onChange={(e) => setF({ ...f, taxNo: e.target.value })} /></Field>
          </div>
          <Field label="Adres"><Textarea value={f.address ?? ''} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        </Card>
        <Card className="space-y-4">
          <CardHeader title="Mağaza" subtitle="v1’de kiracı başına tek mağaza." />
          {loc && <>
            <Field label="Mağaza adı"><Input value={loc.name} onChange={(e) => setLoc({ ...loc, name: e.target.value })} /></Field>
            <Field label="Telefon"><Input value={loc.phone ?? ''} onChange={(e) => setLoc({ ...loc, phone: e.target.value })} /></Field>
            <Field label="Adres"><Textarea value={loc.address ?? ''} onChange={(e) => setLoc({ ...loc, address: e.target.value })} /></Field>
          </>}
        </Card>
        <Card className="space-y-4">
          <CardHeader title="Satış ayarları" />
          <Field label="Kasiyer indirim limiti (%)" hint="Bu oranın üzerindeki indirimler kasada müdür PIN onayı ister."><Input type="number" min="0" max="100" value={s.discountLimitPercent} onChange={(e) => setS({ discountLimitPercent: Number(e.target.value) })} /></Field>
          <Field label="Bilgi fişi alt yazısı"><Textarea value={s.receiptFooter} onChange={(e) => setS({ receiptFooter: e.target.value })} /></Field>
        </Card>
        <Card className="space-y-4">
          <CardHeader title="Ürün ayarları" />
          <Field label="Varsayılan kritik stok seviyesi"><Input type="number" min="0" value={s.criticalStockDefault} onChange={(e) => setS({ criticalStockDefault: Number(e.target.value) })} /></Field>
          <Field label="KDV oranları"><Input disabled value={s.vatRates.map((v) => `%${v}`).join(', ')} /></Field>
        </Card>
      </div>
    </div>
  )
}
