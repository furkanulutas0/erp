import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { byKind, useSizeSets, useTerms } from '../lib/hooks'
import type { Term } from '../lib/types'
import { tl, variantLabel } from '../lib/format'
import { Badge, Button, Card, Field, Icon, Input, PageHeader, Select, Table, Td, Textarea, Th, cx } from '../components/ui'
import { useToast } from '../components/overlay'

const STEPS = ['Temel bilgiler', 'Varyantlar', 'Fiyatlandırma', 'Stok', 'Barkod', 'Önizleme']
type V = { size: string; color: string; initialStock: string; minStock: string; barcode: string; salePrice: string; purchasePrice: string }
const key = (s: string, c: string) => `${s}|${c}`

export function ProductNewPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const qc = useQueryClient()
  const terms = useTerms()
  const sizeSets = useSizeSets()
  const [step, setStep] = useState(0)
  const [base, setBase] = useState({ name: '', modelCode: '', categoryId: '', brandId: '', seasonId: '', description: '' })
  const [setId, setSetId] = useState('')
  const [customSizes, setCustomSizes] = useState('')
  const [colors, setColors] = useState<string[]>([])
  const [newColor, setNewColor] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [price, setPrice] = useState({ purchase: '', sale: '', online: '', vat: '10' })
  const [defaults, setDefaults] = useState({ stock: '0', min: '2' })
  const [variants, setVariants] = useState<Record<string, V>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => { if (!setId && sizeSets.data?.length) setSetId(sizeSets.data[0]!.id) }, [sizeSets.data, setId])
  const sizes = useMemo(() => setId === 'custom'
    ? customSizes.split(',').map((s) => s.trim()).filter(Boolean)
    : sizeSets.data?.find((s) => s.id === setId)?.sizes ?? [], [setId, customSizes, sizeSets.data])
  const colorTerms = byKind(terms.data, 'COLOR')

  // matris seçimi değişince varsayılan seçili: tüm kombinasyonlar
  useEffect(() => {
    setSelected(new Set(sizes.flatMap((s) => (colors.length ? colors : ['']).map((c) => key(s, c)))))
  }, [sizes, colors])

  const combos = useMemo(() => [...selected].map((k) => { const [size, color] = k.split('|'); return { size: size!, color: color! } }), [selected])
  const v = (s: string, c: string): V => variants[key(s, c)] ?? { size: s, color: c, initialStock: defaults.stock, minStock: defaults.min, barcode: '', salePrice: '', purchasePrice: '' }
  const setV = (s: string, c: string, patch: Partial<V>) => setVariants((x) => ({ ...x, [key(s, c)]: { ...v(s, c), ...patch } }))

  const save = useMutation({
    mutationFn: () => api.post<{ id: string }>('/products', {
      ...base,
      modelCode: base.modelCode.trim().toUpperCase(),
      categoryId: base.categoryId || null, brandId: base.brandId || null, seasonId: base.seasonId || null,
      vatRate: Number(price.vat),
      variants: combos.map(({ size, color }) => {
        const x = v(size, color)
        return {
          size: size || null, color: color || null, barcode: x.barcode || null,
          purchasePrice: Number(x.purchasePrice || price.purchase || 0), salePrice: Number(x.salePrice || price.sale),
          onlinePrice: price.online ? Number(price.online) : null, minStock: Number(x.minStock || 0), initialStock: Number(x.initialStock || 0),
        }
      }),
    }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['products'] })
      toast('Ürün başarıyla eklendi.')
      navigate(`/urunler/${r.id}`)
    },
    onError: (e) => toast((e as Error).message, 'error'),
  })

  const validate = (i: number) => {
    const e: Record<string, string> = {}
    if (i === 0) {
      if (!base.name.trim()) e.name = 'Ürün adı zorunludur.'
      if (!base.modelCode.trim()) e.modelCode = 'Model kodu zorunludur.'
    }
    if (i === 1 && combos.length === 0) e.matrix = 'En az bir varyant seçin.'
    if (i === 2 && !(Number(price.sale) > 0)) e.sale = 'Mağaza satış fiyatı zorunludur.'
    setErrors(e)
    return Object.keys(e).length === 0
  }
  const next = () => validate(step) && setStep((s) => Math.min(STEPS.length - 1, s + 1))
  const totalStock = combos.reduce((a, c) => a + Number(v(c.size, c.color).initialStock || 0), 0)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Yeni Ürün" description="Model bilgilerini girin, beden × renk matrisinden varyantları seçin."
        actions={<Button variant="ghost" icon="close" onClick={() => navigate('/urunler')}>Vazgeç</Button>} />

      <ol className="grid grid-cols-3 gap-2 md:grid-cols-6">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" disabled={i > step} onClick={() => setStep(i)}
              className={cx('flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-label transition-colors',
                i === step ? 'bg-primary text-white' : i < step ? 'bg-primary-soft text-primary' : 'bg-surface text-text-muted ring-1 ring-border')}>
              <span className={cx('flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-caption font-bold', i === step ? 'bg-white/20' : i < step ? 'bg-primary text-white' : 'bg-surface-secondary')}>
                {i < step ? <Icon name="check" className="text-[14px]" /> : i + 1}
              </span>
              <span className="truncate font-semibold">{s}</span>
            </button>
          </li>
        ))}
      </ol>

      <Card className="p-6">
        {step === 0 && (
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Ürün adı" required error={errors.name}><Input value={base.name} onChange={(e) => setBase({ ...base, name: e.target.value })} placeholder="Basic T-Shirt" autoFocus /></Field>
            <Field label="Model kodu" required error={errors.modelCode} hint="SKU’lar bu koddan üretilir (ör. TSH-01-M-SIY)">
              <Input value={base.modelCode} onChange={(e) => setBase({ ...base, modelCode: e.target.value.toUpperCase() })} placeholder="TSH-01" />
            </Field>
            <TermSelect kind="CATEGORY" label="Kategori" value={base.categoryId} onChange={(id) => setBase({ ...base, categoryId: id })} terms={terms.data} />
            <TermSelect kind="BRAND" label="Marka" value={base.brandId} onChange={(id) => setBase({ ...base, brandId: id })} terms={terms.data} />
            <TermSelect kind="SEASON" label="Sezon" value={base.seasonId} onChange={(id) => setBase({ ...base, seasonId: id })} terms={terms.data} />
            <Field label="Tedarikçi" hint="Tedarikçi modülü S7’de eklenecek."><Input disabled placeholder="—" /></Field>
            <Field label="Açıklama" className="md:col-span-2"><Textarea value={base.description} onChange={(e) => setBase({ ...base, description: e.target.value })} /></Field>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Beden seti">
                <Select value={setId} onChange={(e) => setSetId(e.target.value)}>
                  {sizeSets.data?.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.sizes.join(', ')})</option>)}
                  <option value="custom">Özel set…</option>
                </Select>
              </Field>
              {setId === 'custom' && <Field label="Özel bedenler" hint="Virgülle ayırın: 75, 85, 95"><Input value={customSizes} onChange={(e) => setCustomSizes(e.target.value)} /></Field>}
            </div>
            <div>
              <div className="mb-2 text-label font-medium">Renkler</div>
              <div className="flex flex-wrap gap-2">
                {[...new Set([...colorTerms.map((t) => t.name), ...colors])].map((c) => (
                  <button key={c} type="button" onClick={() => setColors((x) => x.includes(c) ? x.filter((y) => y !== c) : [...x, c])}
                    className={cx('rounded-lg px-3 py-1.5 text-table font-medium ring-1 transition', colors.includes(c) ? 'bg-primary text-white ring-primary' : 'bg-surface ring-border hover:bg-surface-secondary')}>
                    {c}
                  </button>
                ))}
                <div className="flex items-center gap-1">
                  <Input className="h-9 w-32" placeholder="Özel renk" value={newColor} onChange={(e) => setNewColor(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && newColor.trim()) { e.preventDefault(); setColors((x) => [...x, newColor.trim()]); setNewColor('') } }} />
                  <Button size="sm" icon="add" onClick={() => { if (newColor.trim()) { setColors((x) => [...x, newColor.trim()]); setNewColor('') } }} aria-label="Renk ekle" />
                </div>
              </div>
              <p className="mt-2 text-caption text-text-muted">Renk seçmezseniz yalnızca beden varyantları oluşturulur.</p>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-label font-medium">Varyant matrisi <span className="text-text-muted">— oluşturulacak kombinasyonları seçin</span></span>
                <Badge tone="primary">{combos.length} varyant</Badge>
              </div>
              {errors.matrix && <p className="mb-2 text-caption text-danger">{errors.matrix}</p>}
              <div className="overflow-x-auto rounded-lg ring-1 ring-border">
                <table className="w-full text-table">
                  <thead><tr><th className="bg-surface-secondary px-3 py-2 text-left text-label text-text-secondary">Beden / Renk</th>
                    {(colors.length ? colors : ['']).map((c) => <th key={c} className="bg-surface-secondary px-3 py-2 text-label text-text-secondary">{c || 'Tek renk'}</th>)}</tr></thead>
                  <tbody>
                    {sizes.map((s) => (
                      <tr key={s}>
                        <td className="border-t border-border px-3 py-2 font-semibold">{s === 'STD' ? 'Standart' : s}</td>
                        {(colors.length ? colors : ['']).map((c) => {
                          const on = selected.has(key(s, c))
                          return (
                            <td key={c} className="border-t border-border px-3 py-1.5 text-center">
                              <button type="button" aria-label={`${s} ${c}`} aria-pressed={on}
                                onClick={() => setSelected((x) => { const n = new Set(x); if (on) n.delete(key(s, c)); else n.add(key(s, c)); return n })}
                                className={cx('inline-flex h-8 w-8 items-center justify-center rounded-lg transition', on ? 'bg-primary text-white' : 'bg-surface-secondary text-text-muted hover:bg-primary-soft')}>
                                {on && <Icon name="check" />}
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="flex items-center gap-2 rounded-lg bg-info-soft px-3 py-2 text-table text-info"><Icon name="info" />Fiyatlar <strong>KDV dahil</strong> girilir.</div>
            <div className="grid gap-5 md:grid-cols-4">
              <Field label="Alış fiyatı"><Input prefix="₺" type="number" min="0" step="0.01" value={price.purchase} onChange={(e) => setPrice({ ...price, purchase: e.target.value })} /></Field>
              <Field label="Mağaza satış fiyatı" required error={errors.sale}><Input prefix="₺" type="number" min="0" step="0.01" value={price.sale} onChange={(e) => setPrice({ ...price, sale: e.target.value })} /></Field>
              <Field label="Online satış fiyatı"><Input prefix="₺" type="number" min="0" step="0.01" value={price.online} onChange={(e) => setPrice({ ...price, online: e.target.value })} /></Field>
              <Field label="KDV oranı">
                <Select value={price.vat} onChange={(e) => setPrice({ ...price, vat: e.target.value })}>{[0, 1, 10, 20].map((r) => <option key={r} value={r}>%{r}</option>)}</Select>
              </Field>
            </div>
            {Number(price.sale) > 0 && Number(price.purchase) > 0 && (
              <p className="text-table text-text-secondary">Brüt marj (KDV hariç): <strong className="num text-text-primary">
                %{(((Number(price.sale) / (1 + Number(price.vat) / 100)) - Number(price.purchase)) / (Number(price.sale) / (1 + Number(price.vat) / 100)) * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</strong></p>
            )}
            <p className="text-caption text-text-muted">Varyant bazında farklı fiyat gerekirse ürün kaydedildikten sonra varyantlar sekmesinden düzenleyebilirsiniz.</p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Mağaza"><Input disabled value="Ana mağaza" /></Field>
              <Field label="Tümüne başlangıç stoğu"><Input type="number" min="0" value={defaults.stock} onChange={(e) => { setDefaults({ ...defaults, stock: e.target.value }); setVariants((x) => Object.fromEntries(combos.map((c) => [key(c.size, c.color), { ...v(c.size, c.color), ...x[key(c.size, c.color)], initialStock: e.target.value }]))) }} /></Field>
              <Field label="Tümüne minimum stok"><Input type="number" min="0" value={defaults.min} onChange={(e) => { setDefaults({ ...defaults, min: e.target.value }); setVariants((x) => Object.fromEntries(combos.map((c) => [key(c.size, c.color), { ...v(c.size, c.color), ...x[key(c.size, c.color)], minStock: e.target.value }]))) }} /></Field>
            </div>
            <p className="text-caption text-text-muted">Kaydedilirken başlangıç stoğu için “Açılış stoğu” hareketi oluşturulur.</p>
            <VariantGrid combos={combos} render={(c) => (
              <div className="flex gap-2">
                <Input aria-label="Başlangıç stoğu" className="h-9 w-20 text-center" type="number" min="0" value={v(c.size, c.color).initialStock} onChange={(e) => setV(c.size, c.color, { initialStock: e.target.value })} />
                <Input aria-label="Minimum stok" className="h-9 w-16 text-center" type="number" min="0" value={v(c.size, c.color).minStock} onChange={(e) => setV(c.size, c.color, { minStock: e.target.value })} />
              </div>
            )} header="Başlangıç / Min." />
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg bg-surface-secondary px-3 py-2 text-table text-text-secondary"><Icon name="barcode" />v1’de barkod opsiyoneldir ve elle girilir. Okuyucu ve otomatik barkod üretimi sonraki fazda.</div>
            <VariantGrid combos={combos} header="Barkod" render={(c) => (
              <Input aria-label="Barkod" className="h-9 w-48" placeholder="869…" value={v(c.size, c.color).barcode} onChange={(e) => setV(c.size, c.color, { barcode: e.target.value })} />
            )} />
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-4">
              <Summary label="Ürün" value={base.name} sub={base.modelCode} />
              <Summary label="Varyant" value={`${combos.length} adet`} sub={`${sizes.length} beden × ${Math.max(colors.length, 1)} renk`} />
              <Summary label="Satış fiyatı" value={tl(price.sale)} sub={`KDV %${price.vat} dahil`} />
              <Summary label="Başlangıç stoğu" value={`${totalStock} adet`} sub="Açılış hareketi oluşur" />
            </div>
            <Table>
              <thead><tr><Th>Varyant</Th><Th>SKU (otomatik)</Th><Th>Barkod</Th><Th align="right">Stok</Th><Th align="right">Min.</Th></tr></thead>
              <tbody>{combos.map((c) => (
                <tr key={key(c.size, c.color)}>
                  <Td className="font-medium">{variantLabel(c.color, c.size) || '—'}</Td>
                  <Td className="num text-text-secondary">{skuPreview(base.modelCode, c.size, c.color)}</Td>
                  <Td className="num text-text-secondary">{v(c.size, c.color).barcode || '—'}</Td>
                  <Td align="right" className="num">{v(c.size, c.color).initialStock || 0}</Td>
                  <Td align="right" className="num">{v(c.size, c.color).minStock || 0}</Td>
                </tr>))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      <div className="flex items-center justify-between">
        <Button icon="arrow_back" disabled={step === 0} onClick={() => setStep(step - 1)}>Geri</Button>
        {step < STEPS.length - 1
          ? <Button variant="primary" onClick={next}>Devam <Icon name="arrow_forward" /></Button>
          : <Button variant="primary" size="lg" icon="save" loading={save.isPending} onClick={() => save.mutate()}>Ürünü Kaydet</Button>}
      </div>
    </div>
  )
}

function skuPreview(model: string, size: string, color: string) {
  const ascii = (color || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/İ/g, 'I').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3)
  return [model.toUpperCase(), size && size !== 'STD' ? size.toUpperCase() : '', ascii].filter(Boolean).join('-')
}

function Summary({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <div className="rounded-lg bg-surface-low p-3.5"><div className="text-caption text-text-secondary uppercase">{label}</div><div className="num mt-0.5 text-card font-semibold">{value}</div>{sub && <div className="text-caption text-text-muted">{sub}</div>}</div>
}

function VariantGrid({ combos, render, header }: { combos: { size: string; color: string }[]; render: (c: { size: string; color: string }) => React.ReactNode; header: string }) {
  return (
    <Table>
      <thead><tr><Th>Varyant</Th><Th>{header}</Th></tr></thead>
      <tbody>{combos.map((c) => <tr key={key(c.size, c.color)}><Td className="font-medium">{variantLabel(c.color, c.size) || '—'}</Td><Td>{render(c)}</Td></tr>)}</tbody>
    </Table>
  )
}

export function TermSelect({ kind, label, value, onChange, terms }: { kind: Term['kind']; label: string; value: string; onChange: (id: string) => void; terms?: Term[] }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const add = useMutation({
    mutationFn: () => api.post<Term>('/catalog/terms', { kind, name }),
    onSuccess: (t) => { qc.invalidateQueries({ queryKey: ['terms'] }); onChange(t.id); setAdding(false); setName('') },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Field label={label}>
      {adding ? (
        <div className="flex gap-2">
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={`Yeni ${label.toLocaleLowerCase('tr-TR')}`}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (name.trim()) add.mutate() } }} />
          <Button variant="primary" loading={add.isPending} onClick={() => name.trim() && add.mutate()}>Ekle</Button>
          <Button variant="ghost" onClick={() => setAdding(false)} icon="close" aria-label="Vazgeç" />
        </div>
      ) : (
        <div className="flex gap-2">
          <div className="flex-1"><Select value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">Seçiniz</option>{byKind(terms, kind).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select></div>
          <Button icon="add" onClick={() => setAdding(true)} aria-label={`${label} ekle`} />
        </div>
      )}
    </Field>
  )
}
