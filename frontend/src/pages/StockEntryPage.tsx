import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { BalanceRow } from '../lib/types'
import { num, tl, variantLabel } from '../lib/format'
import { Button, Card, CardHeader, EmptyState, Field, IconButton, Input, PageHeader, Table, Td, Textarea, Th } from '../components/ui'
import { VariantPicker } from '../components/VariantPicker'
import { useToast } from '../components/overlay'

type Line = { v: BalanceRow; qty: string; cost: string }

export function StockEntryPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [lines, setLines] = useState<Line[]>([])
  const [head, setHead] = useState({ supplierName: '', documentNo: '', note: '' })
  const [done, setDone] = useState<{ no: string; totalQty: number; totalCost: number } | null>(null)
  const add = (v: BalanceRow) => setLines((ls) => ls.some((l) => l.v.variantId === v.variantId) ? ls : [...ls, { v, qty: '1', cost: v.avgCost != null ? String(Number(v.avgCost).toFixed(2)) : '' }])
  const totalQty = lines.reduce((a, l) => a + Number(l.qty || 0), 0)
  const totalCost = lines.reduce((a, l) => a + Number(l.qty || 0) * Number(l.cost || 0), 0)
  const m = useMutation({
    mutationFn: () => api.post<{ no: string; totalQty: number; totalCost: number }>('/inventory/entries', { ...head, lines: lines.map((l) => ({ variantId: l.v.variantId, qty: Number(l.qty), unitCost: Number(l.cost || 0) })) }),
    onSuccess: (r) => { qc.invalidateQueries(); setDone(r); toast('Stok girişi yapıldı.') },
    onError: (e) => toast((e as Error).message, 'error'),
  })

  if (done) return (
    <Card className="mx-auto max-w-lg text-center">
      <EmptyState icon="task_alt" title={`Stok girişi tamamlandı · ${done.no}`} description={`${num(done.totalQty)} adet ürün stoğa eklendi, toplam maliyet ${tl(done.totalCost)}. Ortalama maliyetler güncellendi.`}
        action={<div className="flex gap-2"><Button onClick={() => { setDone(null); setLines([]); setHead({ supplierName: '', documentNo: '', note: '' }) }}>Yeni giriş</Button><Button variant="primary" onClick={() => navigate('/stok/hareketler')}>Hareketleri gör</Button></div>} />
    </Card>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Stok Girişi / Mal Kabul" description="Gelen ürünleri satır satır ekleyin; kabul edildiğinde alış girişi hareketi oluşur ve ortalama maliyet güncellenir." />
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-4">
          <CardHeader title="Giriş bilgileri" />
          <Field label="Tedarikçi" hint="Tedarikçi kartları S7’de; şimdilik adını yazın."><Input value={head.supplierName} onChange={(e) => setHead({ ...head, supplierName: e.target.value })} placeholder="Ege Tekstil" /></Field>
          <Field label="İrsaliye / fatura no"><Input value={head.documentNo} onChange={(e) => setHead({ ...head, documentNo: e.target.value })} /></Field>
          <Field label="Lokasyon"><Input disabled value="Ana mağaza" /></Field>
          <Field label="Açıklama"><Textarea value={head.note} onChange={(e) => setHead({ ...head, note: e.target.value })} /></Field>
        </Card>
        <Card padded={false} className="lg:col-span-8">
          <div className="space-y-3 p-5"><CardHeader title="Ürünler" subtitle="Barkod okutma sonraki fazda; ürün adı, SKU veya barkod yazarak ekleyin." /><VariantPicker onPick={add} autoFocus /></div>
          {lines.length === 0 ? <EmptyState icon="move_to_inbox" title="Henüz satır eklenmedi" description="Yukarıdan arayarak ürün ekleyin." /> : (
            <Table>
              <thead><tr><Th>Ürün</Th><Th align="right">Mevcut</Th><Th align="right">Adet</Th><Th align="right">Birim maliyet</Th><Th align="right">Tutar</Th><Th /></tr></thead>
              <tbody>{lines.map((l, i) => (
                <tr key={l.v.variantId}>
                  <Td><div className="font-semibold">{l.v.productName}</div><div className="text-caption text-text-muted">{variantLabel(l.v.color, l.v.size)} · {l.v.sku}</div></Td>
                  <Td align="right" className="num text-text-secondary">{l.v.onHand}</Td>
                  <Td align="right"><Input aria-label="Adet" className="ml-auto h-9 w-20 text-right" type="number" min="1" value={l.qty} onChange={(e) => setLines((ls) => ls.map((x, j) => j === i ? { ...x, qty: e.target.value } : x))} /></Td>
                  <Td align="right"><Input aria-label="Birim maliyet" className="ml-auto h-9 w-28 text-right" type="number" min="0" step="0.01" value={l.cost} onChange={(e) => setLines((ls) => ls.map((x, j) => j === i ? { ...x, cost: e.target.value } : x))} /></Td>
                  <Td align="right" className="num font-semibold">{tl(Number(l.qty || 0) * Number(l.cost || 0))}</Td>
                  <Td align="right"><IconButton icon="delete" label="Satırı sil" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} /></Td>
                </tr>))}
              </tbody>
            </Table>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-5">
            <div className="text-table text-text-secondary">Toplam <strong className="num text-text-primary">{num(totalQty)} adet</strong> · Maliyet <strong className="num text-text-primary">{tl(totalCost)}</strong></div>
            <Button variant="primary" size="lg" icon="move_to_inbox" loading={m.isPending} disabled={!lines.length || lines.some((l) => !(Number(l.qty) > 0))} onClick={() => m.mutate()}>Stok Girişi Yap</Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
