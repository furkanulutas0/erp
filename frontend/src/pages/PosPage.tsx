import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { byKind, useAccounts, useTerms } from '../lib/hooks'
import type { PosProduct, PosVariant, SaleDetail, Settings, Shift, ShiftSummary } from '../lib/types'
import { dateTime, paymentMethodIcon, paymentMethodLabel, posSurcharge, saleSurcharge, time, tl, uuid, variantLabel } from '../lib/format'
import { useOnline } from '../lib/useOnline'
import { Badge, Button, Card, EmptyState, Field, Icon, IconButton, Input, ProductThumb, Select, Skeleton, Textarea, cx } from '../components/ui'
import { Drawer, Modal, useToast } from '../components/overlay'

type CartLine = { variantId: string; productId: string; name: string; label: string; sku: string; price: number; vatRate: number; qty: number; discount: number; available: number }
type Cart = { clientUuid: string; lines: CartLine[]; cartDiscount: number; createdAt: string }
type Suspended = Cart & { id: string; total: number; cashier: string; suspendedAt: string }
const newCart = (): Cart => ({ clientUuid: uuid(), lines: [], cartDiscount: 0, createdAt: new Date().toISOString() })
const SUSPENDED_KEY = 'butik.pos.suspended'
const CART_KEY = 'butik.pos.cart'

function loadCart(): Cart { try { return JSON.parse(localStorage.getItem(CART_KEY) ?? '') as Cart } catch { return newCart() } }

export function PosPage() {
  const { user, can, logout } = useAuth()
  const online = useOnline()
  const toast = useToast()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const terms = useTerms()
  const shiftQ = useQuery({ queryKey: ['shift-current'], queryFn: () => api.get<{ shift?: Shift }>('/shifts/current') })
  const shift = shiftQ.data?.shift
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [category, setCategory] = useState('')
  const [cart, setCart] = useState<Cart>(loadCart)
  const [picking, setPicking] = useState<PosProduct | null>(null)
  const [paying, setPaying] = useState(false)
  const [discountOpen, setDiscountOpen] = useState(false)
  const [suspendedOpen, setSuspendedOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)
  const [completed, setCompleted] = useState<SaleDetail | null>(null)
  const [suspended, setSuspended] = useState<Suspended[]>(() => { try { return JSON.parse(localStorage.getItem(SUSPENDED_KEY) ?? '[]') } catch { return [] } })
  const search = useRef<HTMLInputElement>(null)

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(cart)) }, [cart])
  useEffect(() => { localStorage.setItem(SUSPENDED_KEY, JSON.stringify(suspended)) }, [suspended])
  useEffect(() => { const t = setTimeout(() => setDebounced(q.trim()), 150); return () => clearTimeout(t) }, [q])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'F2') { e.preventDefault(); search.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const catalog = useQuery({ queryKey: ['pos-catalog', debounced, category], queryFn: () => api.get<PosProduct[]>('/pos/catalog', { q: debounced, categoryId: category }), enabled: !!shift })

  const totals = useMemo(() => {
    const subtotal = cart.lines.reduce((a, l) => a + l.price * l.qty, 0)
    const lineDisc = cart.lines.reduce((a, l) => a + l.discount, 0)
    const after = subtotal - lineDisc
    const total = Math.max(0, after - cart.cartDiscount)
    const vat = cart.lines.reduce((a, l) => {
      const lineTotal = l.price * l.qty - l.discount
      const share = after > 0 ? (cart.cartDiscount * lineTotal) / after : 0
      const net = lineTotal - share
      return a + (net * l.vatRate) / (100 + l.vatRate)
    }, 0)
    return { subtotal, discount: lineDisc + cart.cartDiscount, total: Math.round(total * 100) / 100, vat, items: cart.lines.reduce((a, l) => a + l.qty, 0) }
  }, [cart])

  const add = useCallback((p: PosProduct, v: PosVariant) => {
    setCart((c) => {
      const existing = c.lines.find((l) => l.variantId === v.id)
      if (existing) return { ...c, lines: c.lines.map((l) => l.variantId === v.id ? { ...l, qty: l.qty + 1 } : l) }
      return { ...c, lines: [...c.lines, { variantId: v.id, productId: p.id, name: p.name, label: variantLabel(v.color, v.size), sku: v.sku, price: Number(v.price), vatRate: Number(p.vatRate), qty: 1, discount: 0, available: v.available }] }
    })
  }, [])
  const choose = (p: PosProduct) => (p.variants.length === 1 ? add(p, p.variants[0]!) : setPicking(p))
  const setQty = (id: string, qty: number) => setCart((c) => ({ ...c, lines: qty <= 0 ? c.lines.filter((l) => l.variantId !== id) : c.lines.map((l) => l.variantId === id ? { ...l, qty, discount: Math.min(l.discount, l.price * qty) } : l) }))

  const suspend = () => {
    if (!cart.lines.length) return
    setSuspended((s) => [...s, { ...cart, id: uuid(), total: totals.total, cashier: user?.fullName ?? '', suspendedAt: new Date().toISOString() }])
    setCart(newCart())
    toast('Sepet bekletmeye alındı.', 'info')
  }

  if (completed) return <SaleCompleted sale={completed} onNew={() => { setCompleted(null); setCart(newCart()); qc.invalidateQueries({ queryKey: ['shift-current'] }); setTimeout(() => search.current?.focus(), 50) }} />

  return (
    <div className="min-h-screen bg-background">
      {/* Üst kontrol barı */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 bg-surface px-4 py-3 shadow-sm md:px-6">
        <div className="flex flex-wrap items-center gap-3">
          {can('dashboard.view') || can('catalog.view') ? (
            <Link to="/" className="inline-flex items-center gap-2 rounded-lg bg-surface-secondary px-3 py-1.5 text-body font-semibold hover:bg-surface-variant"><Icon name="arrow_back" />Yönetim Paneli</Link>
          ) : (
            <button type="button" onClick={logout} className="inline-flex items-center gap-2 rounded-lg bg-surface-secondary px-3 py-1.5 text-body font-semibold hover:bg-surface-variant"><Icon name="logout" />Çıkış</button>
          )}
          <div className="h-5 w-0.5 bg-surface-variant" />
          <div className="flex items-center gap-2"><Icon name="storefront" className="text-[20px] text-primary" /><span className="text-body font-semibold">{user?.locationName}</span></div>
          <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-caption text-text-secondary">Kasiyer: <strong className="text-text-primary">{user?.fullName}</strong></span>
          {shift && <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-caption text-text-secondary">Vardiya: <strong className="text-text-primary">{shift.no}</strong> · {time(shift.openedAt)}</span>}
        </div>
        <div className="flex items-center gap-3">
          <div className={cx('flex items-center gap-1.5 rounded-full px-3 py-1 text-label font-semibold', online ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
            <span className={cx('h-2 w-2 rounded-full', online ? 'animate-pulse bg-success' : 'bg-danger')} />{online ? 'Online • Senkronize' : 'Çevrimdışı'}
          </div>
          <button type="button" onClick={() => setSuspendedOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-warning-soft px-3 py-1.5 text-table font-semibold text-warning hover:bg-warning/20">
            <Icon name="pause_circle" />Bekletilen Sepet
            {suspended.length > 0 && <span className="ml-1 flex h-5 w-5 items-center justify-center rounded-full bg-warning text-[10px] font-bold text-white">{suspended.length}</span>}
          </button>
          {shift && <>
            <div className="h-6 w-0.5 bg-surface-variant" />
            <div className="flex items-center gap-2"><span className="text-caption text-text-secondary uppercase">Vardiya cirosu:</span><span className="num text-section font-bold">{tl(shift.salesTotal)}</span></div>
            <Button size="sm" icon="lock" onClick={() => setCloseOpen(true)}>Vardiyayı Kapat</Button>
          </>}
        </div>
      </header>

      {shiftQ.isLoading ? <div className="p-6"><Skeleton className="h-64" /></div> : !shift ? <OpenShift /> : (
        <div className="grid grid-cols-12 items-start gap-6 p-4 md:p-6">
          {/* SOL: katalog (~%60) */}
          <section className="col-span-12 flex flex-col gap-4 lg:col-span-7">
            <div className="flex items-center gap-3 rounded-xl bg-surface p-3 shadow-sm">
              <div className="relative flex-1">
                <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[22px] text-primary" />
                <input ref={search} autoFocus value={q} onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && catalog.data?.length === 1) choose(catalog.data[0]!) }}
                  className="h-12 w-full rounded-lg bg-surface-secondary pr-12 pl-12 text-body font-semibold placeholder:font-normal placeholder:text-text-muted focus:bg-surface focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  placeholder="Ürün adı, model kodu, SKU veya barkod yazın (F2)…" aria-label="Ürün ara" />
                <span className="absolute top-1/2 right-3 -translate-y-1/2 rounded bg-surface-variant px-1.5 py-0.5 text-[11px] font-bold tracking-wider text-text-secondary">F2</span>
              </div>
              {q && <Button size="lg" variant="soft" icon="close" onClick={() => setQ('')}>Temizle</Button>}
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[{ id: '', name: 'Tümü' }, ...byKind(terms.data, 'CATEGORY')].map((c) => (
                <button key={c.id} type="button" onClick={() => setCategory(c.id)}
                  className={cx('h-11 shrink-0 rounded-lg px-4 text-table shadow-sm transition', category === c.id ? 'bg-primary font-semibold text-white' : 'bg-surface text-text-secondary hover:bg-surface-secondary hover:text-text-primary')}>{c.name}</button>
              ))}
            </div>
            {catalog.isLoading ? (
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-56" />)}</div>
            ) : !catalog.data?.length ? (
              <Card><EmptyState icon="search_off" title="Ürün bulunamadı" description="Farklı bir arama deneyin veya kategori filtresini kaldırın." /></Card>
            ) : (
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 xl:grid-cols-4">
                {catalog.data.map((p) => {
                  const stock = p.variants.reduce((a, v) => a + v.available, 0)
                  const prices = p.variants.map((v) => Number(v.price))
                  const sizes = [...new Set(p.variants.map((v) => v.size).filter(Boolean))]
                  const inCart = cart.lines.filter((l) => l.productId === p.id).reduce((a, l) => a + l.qty, 0)
                  return (
                    <button key={p.id} type="button" onClick={() => choose(p)}
                      className="group relative flex flex-col justify-between rounded-xl bg-surface p-2.5 text-left shadow-sm ring-primary transition hover:shadow-md focus-visible:ring-2 active:scale-[0.99]">
                      <div className="relative mb-2 aspect-square w-full overflow-hidden rounded-lg">
                        <ProductThumb name={p.name} imageUrl={p.imageUrl} className="h-full w-full text-[28px]" />
                        <span className={cx('absolute top-2 right-2 rounded px-1.5 py-0.5 text-[10px] font-bold', stock <= 0 ? 'bg-danger-soft text-danger' : stock <= 5 ? 'bg-warning-soft text-warning' : 'bg-surface/90 text-text-secondary')}>Stok: {stock}</span>
                        {inCart > 0 && <span className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white">Sepette {inCart}</span>}
                      </div>
                      <h4 className="truncate text-table font-semibold">{p.name}</h4>
                      <div className="mt-1 flex items-baseline justify-between">
                        <span className="num text-body font-bold text-primary">{Math.min(...prices) === Math.max(...prices) ? tl(prices[0]) : `${tl(Math.min(...prices))}+`}</span>
                        <span className="text-caption text-text-muted">{p.modelCode}</span>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1 pt-1">
                        {sizes.slice(0, 6).map((s) => <span key={s} className="rounded bg-surface-secondary px-1.5 py-0.5 text-[10px] font-semibold text-text-secondary">{s === 'STD' ? 'Standart' : s}</span>)}
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* SAĞ: sepet ve ödeme (~%40) — her zaman görünür */}
          <section className="col-span-12 flex flex-col gap-4 lg:sticky lg:top-[76px] lg:col-span-5">
            <div className="rounded-xl bg-surface p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2"><Icon name="person" className="text-[20px] text-primary" /><span className="text-body font-semibold">Müşteri Bilgisi</span></div>
                <Badge>Misafir Müşteri</Badge>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-surface-secondary p-3 text-table text-text-secondary">
                <Icon name="badge" className="text-[20px] text-text-muted" />Müşteri kartı, puan ve hediye çeki S6/S9 ile eklenecek. Satış misafir olarak kaydedilir.
              </div>
            </div>

            <div className="flex flex-col rounded-xl bg-surface p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between pb-1">
                <span className="flex items-center gap-2 text-body font-semibold"><Icon name="shopping_cart" className="text-[20px] text-primary" />Sepetteki Ürünler ({cart.lines.length} Kalem)</span>
                {cart.lines.length > 0 && <button type="button" onClick={() => setCart(newCart())} className="flex items-center gap-1 rounded px-2 py-1 text-caption text-danger hover:bg-danger-soft"><Icon name="delete" className="text-[14px]" />Temizle</button>}
              </div>
              <div className="max-h-[320px] space-y-2.5 overflow-y-auto pr-1">
                {cart.lines.length === 0 && <div className="flex flex-col items-center gap-2 py-10 text-center text-table text-text-muted"><Icon name="add_shopping_cart" className="text-[32px]" />Ürün seçerek sepete ekleyin</div>}
                {cart.lines.map((l) => (
                  <div key={l.variantId} className="flex items-center justify-between gap-3 rounded-lg bg-surface-secondary p-3">
                    <div className="min-w-0 flex-1">
                      <h5 className="truncate text-table font-semibold">{l.name}</h5>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-caption text-text-secondary">
                        <span>{l.label}</span><span>•</span><span className="num font-semibold text-text-primary">{l.qty > 1 ? `${l.qty}× ` : ''}{tl(l.price)}</span>
                        {l.discount > 0 && <span className="num font-semibold text-success">−{tl(l.discount)}</span>}
                        {l.qty > l.available && <span className="font-semibold text-warning">Stok: {l.available}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <div className="flex items-center rounded-lg bg-surface shadow-sm">
                        <button type="button" aria-label="Azalt" className="h-11 w-11 text-section font-bold text-text-secondary hover:text-text-primary" onClick={() => setQty(l.variantId, l.qty - 1)}>−</button>
                        <span className="num w-7 text-center text-body font-semibold">{l.qty}</span>
                        <button type="button" aria-label="Artır" className="h-11 w-11 text-section font-bold text-text-secondary hover:text-text-primary" onClick={() => setQty(l.variantId, l.qty + 1)}>+</button>
                      </div>
                      <span className="num min-w-[76px] text-right text-table font-bold">{tl(l.price * l.qty - l.discount)}</span>
                      <IconButton icon="close" label="Satırı sil" className="h-10 w-10 hover:bg-danger-soft hover:text-danger" onClick={() => setQty(l.variantId, 0)} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 pt-1">
                <button type="button" disabled={!cart.lines.length} onClick={suspend} className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-surface-secondary text-label font-semibold text-text-secondary hover:bg-surface-variant hover:text-text-primary disabled:opacity-50"><Icon name="pause" className="text-[16px]" />Sepeti Beklet</button>
                <button type="button" disabled={!cart.lines.length} onClick={() => setDiscountOpen(true)} className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-surface-secondary text-label font-semibold text-text-secondary hover:bg-surface-variant hover:text-text-primary disabled:opacity-50"><Icon name="sell" className="text-[16px]" />İndirim (%/₺)</button>
                <button type="button" disabled={!cart.lines.length} onClick={() => setCart(newCart())} className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-danger-soft text-label font-semibold text-danger hover:bg-danger/20 disabled:opacity-50"><Icon name="cancel" className="text-[16px]" />İptal Et</button>
              </div>
              <div className="mt-4 space-y-1.5 rounded-lg bg-surface-secondary p-3.5">
                <Row label="Ara Toplam" value={tl(totals.subtotal)} />
                {totals.discount > 0 && <Row label="İndirim" value={`−${tl(totals.discount)}`} tone="text-success" />}
                <Row label="KDV (dahil)" value={tl(totals.vat)} />
                <div className="mt-1 flex items-baseline justify-between pt-2">
                  <span className="text-body font-semibold tracking-wide uppercase">Genel Toplam</span>
                  <span className="num text-[28px] leading-8 font-bold text-primary">{tl(totals.total)}</span>
                </div>
              </div>
              <button type="button" disabled={!cart.lines.length || !online} onClick={() => setPaying(true)}
                className="mt-4 flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-primary text-section font-bold tracking-wide text-white shadow-md transition hover:bg-primary-hover hover:shadow-lg active:scale-[0.99] disabled:opacity-50">
                <Icon name="point_of_sale" className="text-[24px]" />ÖDEME AL ({tl(totals.total)})<Icon name="arrow_forward" className="text-[20px]" />
              </button>
              {!online && <p className="mt-2 text-center text-caption text-danger">Bağlantı yok. Çevrimdışı satış (yerel kayıt + senkron) S10’da eklenecek; sepetiniz cihazda korunuyor.</p>}
            </div>
          </section>
        </div>
      )}

      {picking && <VariantChooser product={picking} onClose={() => setPicking(null)} onPick={(v) => { add(picking, v); setPicking(null) }} />}
      {discountOpen && <DiscountModal cart={cart} subtotal={totals.subtotal} onClose={() => setDiscountOpen(false)} onApply={(c) => { setCart(c); setDiscountOpen(false) }} />}
      {paying && <PaymentModal cart={cart} total={totals.total} onClose={() => setPaying(false)} onDone={(s) => { setPaying(false); setCompleted(s); qc.invalidateQueries({ queryKey: ['pos-catalog'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }) }} />}
      <Drawer open={suspendedOpen} onClose={() => setSuspendedOpen(false)} title="Bekletilen Sepetler">
        {suspended.length === 0 ? <EmptyState icon="pause_circle" title="Bekletilen sepet yok" /> : (
          <div className="space-y-3">{suspended.map((s, i) => (
            <div key={s.id} className="rounded-xl bg-surface-secondary p-4">
              <div className="flex items-center justify-between"><span className="text-table font-semibold">Sepet #{i + 1}</span><span className="num text-body font-bold">{tl(s.total)}</span></div>
              <div className="mt-1 text-caption text-text-secondary">{s.lines.length} kalem · {s.cashier} · {dateTime(s.suspendedAt)} · Misafir</div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="primary" icon="play_arrow" onClick={() => {
                  if (cart.lines.length) setSuspended((x) => [...x.filter((y) => y.id !== s.id), { ...cart, id: uuid(), total: totals.total, cashier: user?.fullName ?? '', suspendedAt: new Date().toISOString() }])
                  else setSuspended((x) => x.filter((y) => y.id !== s.id))
                  setCart({ clientUuid: s.clientUuid, lines: s.lines, cartDiscount: s.cartDiscount, createdAt: s.createdAt }); setSuspendedOpen(false)
                }}>Devam et</Button>
                <Button size="sm" variant="ghost" icon="delete" onClick={() => setSuspended((x) => x.filter((y) => y.id !== s.id))}>Sil</Button>
              </div>
            </div>))}
          </div>
        )}
      </Drawer>
      {closeOpen && shift && <CloseShiftModal shift={shift} onClose={() => setCloseOpen(false)} onClosed={() => { setCloseOpen(false); qc.invalidateQueries(); if (!can('dashboard.view')) navigate('/pos') }} />}
    </div>
  )
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return <div className={cx('flex items-center justify-between text-table text-text-secondary', tone)}><span>{label}</span><span className="num font-medium text-current">{value}</span></div>
}

function OpenShift() {
  const accounts = useAccounts()
  const qc = useQueryClient()
  const toast = useToast()
  const cash = (accounts.data ?? []).filter((a) => a.type === 'CASH')
  const [f, setF] = useState({ cashAccountId: '', openingAmount: '' })
  const m = useMutation({
    mutationFn: () => api.post('/shifts/open', { cashAccountId: f.cashAccountId || cash[0]?.id, openingAmount: Number(f.openingAmount || 0) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['shift-current'] }); toast('Vardiya açıldı. İyi satışlar!') },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <div className="flex justify-center p-6">
      <Card className="w-full max-w-md space-y-5 p-6">
        <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon name="lock_open" className="text-[22px]" /></div>
          <div><h2 className="text-section font-semibold">Kasa vardiyası açın</h2><p className="text-table text-text-secondary">Satışa başlamadan önce kasadaki açılış nakdini girin.</p></div></div>
        <Field label="Kasa"><Select value={f.cashAccountId} onChange={(e) => setF({ ...f, cashAccountId: e.target.value })}>{cash.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
        <Field label="Açılış nakit tutarı"><Input prefix="₺" type="number" min="0" step="0.01" className="h-12 text-section" value={f.openingAmount} onChange={(e) => setF({ ...f, openingAmount: e.target.value })} placeholder="0,00" autoFocus /></Field>
        <Button variant="primary" size="xl" className="w-full" icon="play_arrow" loading={m.isPending} onClick={() => m.mutate()}>Vardiyayı Aç</Button>
      </Card>
    </div>
  )
}

function VariantChooser({ product, onClose, onPick }: { product: PosProduct; onClose: () => void; onPick: (v: PosVariant) => void }) {
  const sizes = [...new Set(product.variants.map((v) => v.size ?? ''))]
  const colors = [...new Set(product.variants.map((v) => v.color ?? ''))]
  const [color, setColor] = useState(colors.length === 1 ? colors[0]! : '')
  const [size, setSize] = useState(sizes.length === 1 ? sizes[0]! : '')
  const match = product.variants.find((v) => (v.size ?? '') === size && (v.color ?? '') === color)
  useEffect(() => { if (match && (sizes.length === 1 || colors.length === 1)) { /* tek eksen: seçince anında ekle */ } }, [match, sizes.length, colors.length])
  const avail = (s: string, c: string) => product.variants.find((v) => (v.size ?? '') === s && (v.color ?? '') === c)
  return (
    <Modal open onClose={onClose} title={product.name} description={`${product.modelCode} · ${product.categoryName ?? ''}`} size="md"
      footer={<><Button variant="ghost" size="lg" onClick={onClose}>Vazgeç</Button><Button variant="primary" size="lg" icon="add_shopping_cart" disabled={!match} onClick={() => match && onPick(match)}>{match ? `Sepete ekle · ${tl(match.price)}` : 'Beden ve renk seçin'}</Button></>}>
      <div className="space-y-5">
        {colors.length > 1 || colors[0] ? (
          <div><div className="mb-2 text-label font-semibold text-text-secondary uppercase">Renk</div>
            <div className="flex flex-wrap gap-2">{colors.map((c) => (
              <button key={c} type="button" onClick={() => setColor(c)} className={cx('h-12 min-w-20 rounded-lg px-4 text-body font-semibold ring-1 transition', color === c ? 'bg-primary text-white ring-primary' : 'bg-surface ring-border hover:bg-surface-secondary')}>{c || 'Tek renk'}</button>
            ))}</div></div>
        ) : null}
        <div><div className="mb-2 text-label font-semibold text-text-secondary uppercase">Beden</div>
          <div className="flex flex-wrap gap-2">{sizes.map((s) => {
            const v = color || colors.length === 1 ? avail(s, color) : product.variants.find((x) => (x.size ?? '') === s)
            const stock = v?.available ?? 0
            const exists = !!(color || colors.length === 1 ? avail(s, color) : v)
            return (
              <button key={s} type="button" disabled={!exists} onClick={() => setSize(s)}
                className={cx('flex h-14 min-w-16 flex-col items-center justify-center rounded-lg px-3 ring-1 transition disabled:opacity-30',
                  size === s ? 'bg-primary text-white ring-primary' : 'bg-surface ring-border hover:bg-surface-secondary')}>
                <span className="text-body font-semibold">{s === 'STD' ? 'Standart' : s || '—'}</span>
                {(color || colors.length === 1) && exists && <span className={cx('text-[10px] font-semibold', size === s ? 'text-white/80' : stock <= 0 ? 'text-danger' : 'text-text-muted')}>{stock <= 0 ? 'Stok yok' : `${stock} adet`}</span>}
              </button>
            )
          })}</div></div>
        {match && match.available <= 0 && <div className="flex items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-table text-warning"><Icon name="warning" />Sistemde stok görünmüyor. Satış yapılabilir; eksi stok sayımla kontrol edilir.</div>}
      </div>
    </Modal>
  )
}

function DiscountModal({ cart, subtotal, onClose, onApply }: { cart: Cart; subtotal: number; onClose: () => void; onApply: (c: Cart) => void }) {
  const [scope, setScope] = useState<'cart' | string>('cart')
  const [kind, setKind] = useState<'pct' | 'amt'>('pct')
  const [value, setValue] = useState('')
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const { can } = useAuth()
  const base = scope === 'cart' ? subtotal - cart.lines.reduce((a, l) => a + l.discount, 0) : (() => { const l = cart.lines.find((x) => x.variantId === scope)!; return l.price * l.qty })()
  const amount = Math.min(base, Math.round((kind === 'pct' ? (base * Number(value || 0)) / 100 : Number(value || 0)) * 100) / 100)
  const limit = settings.data?.settings.discountLimitPercent ?? 10
  const totalAfter = (scope === 'cart' ? amount : cart.cartDiscount) + cart.lines.reduce((a, l) => a + (l.variantId === scope ? amount : l.discount), 0)
  const overLimit = !can('sales.discount.unlimited') && subtotal > 0 && (totalAfter / subtotal) * 100 > limit
  const apply = () => onApply(scope === 'cart' ? { ...cart, cartDiscount: amount } : { ...cart, lines: cart.lines.map((l) => l.variantId === scope ? { ...l, discount: amount } : l) })
  return (
    <Modal open onClose={onClose} title="İndirim uygula" footer={<><Button variant="ghost" size="lg" onClick={() => onApply(scope === 'cart' ? { ...cart, cartDiscount: 0 } : { ...cart, lines: cart.lines.map((l) => l.variantId === scope ? { ...l, discount: 0 } : l) })}>İndirimi kaldır</Button><Button variant="primary" size="lg" onClick={apply}>Uygula · −{tl(amount)}</Button></>}>
      <div className="space-y-4">
        <Field label="İndirim kapsamı"><Select value={scope} onChange={(e) => setScope(e.target.value)}>
          <option value="cart">Sepet indirimi</option>{cart.lines.map((l) => <option key={l.variantId} value={l.variantId}>Satır: {l.name} · {l.label}</option>)}
        </Select></Field>
        <div className="grid grid-cols-2 gap-2">
          {(['pct', 'amt'] as const).map((k) => <button key={k} type="button" onClick={() => setKind(k)} className={cx('h-12 rounded-lg text-body font-semibold ring-1', kind === k ? 'bg-primary text-white ring-primary' : 'ring-border')}>{k === 'pct' ? 'Yüzde (%)' : 'Tutar (₺)'}</button>)}
        </div>
        <Input autoFocus type="number" min="0" className="h-14 text-center text-[24px] font-bold" value={value} onChange={(e) => setValue(e.target.value)} placeholder={kind === 'pct' ? '%10' : '₺100'} />
        {kind === 'pct' && <div className="flex gap-2">{[5, 10, 15, 20].map((p) => <Button key={p} className="flex-1" size="lg" onClick={() => setValue(String(p))}>%{p}</Button>)}</div>}
        {overLimit && <div className="flex items-center gap-2 rounded-lg bg-warning-soft px-3 py-2 text-table text-warning"><Icon name="shield_person" />İndirim limitiniz %{limit}. Ödemede müdür onayı (PIN) istenecek.</div>}
      </div>
    </Modal>
  )
}

type PayRow = { id: string; method: 'CASH' | 'CARD' | 'TRANSFER'; amount: string; accountId: string; tendered: string }

function PaymentModal({ cart, total, onClose, onDone }: { cart: Cart; total: number; onClose: () => void; onDone: (s: SaleDetail) => void }) {
  const accounts = useAccounts()
  const toast = useToast()
  const pos = (accounts.data ?? []).filter((a) => a.type === 'POS')
  const banks = (accounts.data ?? []).filter((a) => a.type === 'BANK')
  const [rows, setRows] = useState<PayRow[]>([{ id: uuid(), method: 'CASH', amount: total.toFixed(2), accountId: '', tendered: '' }])
  const [documentNo, setDocumentNo] = useState('')
  const [approval, setApproval] = useState<{ needed: boolean; message?: string; email: string; pin: string }>({ needed: false, email: '', pin: '' })
  const paid = rows.reduce((a, r) => a + Number(r.amount || 0), 0)
  const remaining = Math.round((total - paid) * 100) / 100
  const cash = rows.find((r) => r.method === 'CASH')
  const change = cash && Number(cash.tendered) > Number(cash.amount) ? Number(cash.tendered) - Number(cash.amount) : 0
  const surchargeOf = (r: PayRow) => r.method === 'CARD' ? posSurcharge(Number(r.amount || 0), Number(pos.find((a) => a.id === r.accountId)?.commissionRate ?? 0)) : 0
  const surcharge = rows.reduce((a, r) => a + surchargeOf(r), 0)
  const setRow = (id: string, p: Partial<PayRow>) => setRows((rs) => rs.map((r) => r.id === id ? { ...r, ...p } : r))
  const pick = (method: PayRow['method']) => {
    // tek ödeme: yöntemi değiştir; parçalı ödemede kalan tutar için yeni satır
    if (rows.length === 1 && remaining === 0) setRows([{ ...rows[0]!, method, accountId: method === 'CARD' ? pos[0]?.id ?? '' : method === 'TRANSFER' ? banks[0]?.id ?? '' : '' }])
    else setRows((rs) => [...rs, { id: uuid(), method, amount: Math.max(0, remaining).toFixed(2), accountId: method === 'CARD' ? pos[0]?.id ?? '' : method === 'TRANSFER' ? banks[0]?.id ?? '' : '', tendered: '' }])
  }
  useEffect(() => { if (rows.length === 1 && rows[0]!.method === 'CARD' && !rows[0]!.accountId && pos[0]) setRow(rows[0]!.id, { accountId: pos[0].id }) }, [pos, rows])

  const m = useMutation({
    mutationFn: () => api.post<SaleDetail>('/sales', {
      clientUuid: cart.clientUuid,
      lines: cart.lines.map((l) => ({ variantId: l.variantId, qty: l.qty, discount: l.discount })),
      cartDiscount: cart.cartDiscount,
      payments: rows.filter((r) => Number(r.amount) > 0).map((r) => ({ method: r.method, amount: Number(r.amount), accountId: r.accountId || null, tendered: r.method === 'CASH' && r.tendered ? Number(r.tendered) : null })),
      documentNo: documentNo || null,
      approval: approval.needed && approval.email ? { email: approval.email, pin: approval.pin } : null,
    }),
    onSuccess: (s) => { s.warnings.forEach((w) => toast(w, 'info')); toast('Satış tamamlandı.'); onDone(s) },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'DISCOUNT_APPROVAL_REQUIRED') setApproval((a) => ({ ...a, needed: true, message: e.message }))
      else toast(e.message, 'error')
    },
  })
  const valid = remaining === 0 && rows.every((r) => Number(r.amount) > 0 && (r.method === 'CASH' || r.accountId)) && (!approval.needed || (approval.email && approval.pin))

  return (
    <Modal open onClose={onClose} size="lg" title={<span className="flex items-center gap-3">Ödeme <span className="num text-primary">{tl(total + surcharge)}</span>{surcharge > 0 && <span className="num text-caption font-normal text-text-secondary">Ürünler {tl(total)} + POS komisyonu {tl(surcharge)}</span>}</span>}
      footer={<><Button variant="ghost" size="lg" onClick={onClose}>Sepete dön</Button>
        <Button variant="primary" size="xl" icon="task_alt" loading={m.isPending} disabled={!valid} onClick={() => m.mutate()}>Satışı Tamamla</Button></>}>
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-2 md:grid-cols-5">
          {(['CASH', 'CARD', 'TRANSFER'] as const).map((k) => (
            <button key={k} type="button" onClick={() => pick(k)} disabled={(k === 'CARD' && !pos.length) || (k === 'TRANSFER' && !banks.length)}
              className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-surface-secondary text-label font-semibold transition hover:bg-primary-soft hover:text-primary disabled:opacity-40">
              <Icon name={paymentMethodIcon[k]!} className="text-[22px]" />{paymentMethodLabel[k]}
            </button>
          ))}
          <button type="button" disabled title="Hediye çeki S9’da" className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-surface-secondary text-label font-semibold opacity-40"><Icon name="redeem" className="text-[22px]" />Hediye Çeki<span className="text-[10px] font-normal">S9</span></button>
          <button type="button" disabled title="Veresiye müşteri carisi gerektirir (S6)" className="flex h-16 flex-col items-center justify-center gap-1 rounded-xl bg-surface-secondary text-label font-semibold opacity-40"><Icon name="contacts" className="text-[22px]" />Veresiye<span className="text-[10px] font-normal">S6</span></button>
        </div>
        <p className="-mt-2 text-caption text-text-muted">Parçalı ödeme: kalan tutar varken başka bir yönteme dokunun, kalan tutar için yeni satır eklenir.</p>

        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.id} className="grid grid-cols-12 items-end gap-2 rounded-xl bg-surface-low p-3">
              <div className="col-span-12 flex items-center gap-2 text-table font-semibold md:col-span-3 md:pb-2.5"><Icon name={paymentMethodIcon[r.method]!} className="text-primary" />{paymentMethodLabel[r.method]}</div>
              <Field label="Tutar" className="col-span-5 md:col-span-3"><Input prefix="₺" type="number" min="0" step="0.01" className="h-11 text-body font-semibold" value={r.amount} onChange={(e) => setRow(r.id, { amount: e.target.value })} /></Field>
              {r.method === 'CASH' && <Field label="Alınan nakit" className="col-span-5 md:col-span-4"><Input prefix="₺" type="number" min="0" step="0.01" className="h-11 text-body" value={r.tendered} onChange={(e) => setRow(r.id, { tendered: e.target.value })} placeholder={r.amount} /></Field>}
              {r.method === 'CARD' && <Field label="POS cihazı" className="col-span-5 md:col-span-4"><Select className="h-11" value={r.accountId} onChange={(e) => setRow(r.id, { accountId: e.target.value })}>{pos.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>}
              {r.method === 'TRANSFER' && <Field label="Banka hesabı" className="col-span-5 md:col-span-4"><Select className="h-11" value={r.accountId} onChange={(e) => setRow(r.id, { accountId: e.target.value })}>{banks.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>}
              <div className="col-span-2 flex justify-end md:pb-1">{rows.length > 1 && <IconButton icon="delete" label="Ödeme satırını sil" className="h-10 w-10" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} />}</div>
              {surchargeOf(r) > 0 && <div className="col-span-12 flex items-center justify-between rounded-lg bg-info-soft px-3 py-2 text-table text-info">
                <span>POS komisyonu <span className="num">+{tl(surchargeOf(r))}</span></span>
                <span className="font-semibold">Karttan çekilecek: <span className="num text-section font-bold">{tl(Number(r.amount) + surchargeOf(r))}</span></span>
              </div>}
            </div>
          ))}
        </div>
        {cash && (
          <div className="flex flex-wrap gap-2">
            {[...new Set([Math.ceil(Number(cash.amount) / 50) * 50, Math.ceil(Number(cash.amount) / 100) * 100, Math.ceil(Number(cash.amount) / 200) * 200])].filter((v) => v > 0).map((v) => (
              <Button key={v} size="lg" onClick={() => setRow(cash.id, { tendered: String(v) })}>{tl(v)}</Button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-3 gap-3">
          <Sum label="Ödenen" value={tl(paid)} />
          <Sum label={remaining >= 0 ? 'Kalan' : 'Fazla'} value={tl(Math.abs(remaining))} tone={remaining === 0 ? 'text-success' : 'text-danger'} />
          <Sum label="Para üstü" value={tl(change)} tone={change > 0 ? 'text-primary' : undefined} big />
        </div>
        <Field label="Resmi belge no (opsiyonel)" hint="ÖKC fişi / e-Arşiv bu uygulama dışında kesilir; numarasını buraya not edebilirsiniz.">
          <Input value={documentNo} onChange={(e) => setDocumentNo(e.target.value)} />
        </Field>
        {approval.needed && (
          <div className="space-y-3 rounded-xl border border-warning/40 bg-warning-soft p-4">
            <div className="flex items-start gap-2 text-table font-semibold text-warning"><Icon name="shield_person" />{approval.message ?? 'Bu indirim müdür onayı gerektiriyor.'}</div>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Onaylayan e-posta"><Input type="email" value={approval.email} onChange={(e) => setApproval({ ...approval, email: e.target.value })} placeholder="mudur@…" /></Field>
              <Field label="PIN"><Input type="password" inputMode="numeric" maxLength={6} value={approval.pin} onChange={(e) => setApproval({ ...approval, pin: e.target.value.replace(/\D/g, '') })} /></Field>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

function Sum({ label, value, tone, big }: { label: string; value: string; tone?: string; big?: boolean }) {
  return <div className="rounded-xl bg-surface-secondary p-3"><div className="text-caption text-text-secondary uppercase">{label}</div><div className={cx('num font-bold', big ? 'text-[22px]' : 'text-section', tone)}>{value}</div></div>
}

function SaleCompleted({ sale, onNew }: { sale: SaleDetail; onNew: () => void }) {
  const { user, can } = useAuth()
  const settings = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Settings>('/settings') })
  const s = sale.sale
  const online = useOnline()
  const change = sale.payments.reduce((a, p) => a + (p.tendered ? Number(p.tendered) - Number(p.amount) : 0), 0)
  const text = [`${user?.tenantName} — Bilgi Fişi`, `${s.no} · ${dateTime(s.soldAt)}`, ...sale.lines.map((l) => `${l.qty}× ${l.productName} (${l.variantLabel}) ${tl(l.lineTotal)}`),
    s.discountTotal > 0 ? `İndirim: −${tl(s.discountTotal)}` : '', saleSurcharge(s) > 0 ? `POS komisyonu: ${tl(saleSurcharge(s))}` : '', `Toplam: ${tl(s.total)}`, 'Bu belge bilgi fişidir, mali değeri yoktur.'].filter(Boolean).join('\n')
  useEffect(() => { const onKey = (e: KeyboardEvent) => e.key === 'Enter' && onNew(); window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey) }, [onNew])
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="no-print w-full max-w-lg space-y-6 p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success"><Icon name="check_circle" className="text-[40px]" fill /></div>
        <div><h1 className="text-page font-semibold">Satış tamamlandı</h1><p className="num mt-1 text-body text-text-secondary">{s.no} · {dateTime(s.soldAt)} · Misafir müşteri</p></div>
        <div className="num text-[40px] leading-none font-bold text-primary">{tl(s.total)}</div>
        <div className="space-y-1.5 rounded-xl bg-surface-secondary p-4 text-left text-table">
          {saleSurcharge(s) > 0 && <div className="flex justify-between border-b border-border pb-1.5 text-text-secondary"><span>Toplama dahil POS komisyonu</span><span className="num">{tl(saleSurcharge(s))}</span></div>}
          {sale.payments.map((p) => <div key={p.id} className="flex justify-between"><span className="flex items-center gap-2"><Icon name={paymentMethodIcon[p.method] ?? 'payments'} className="text-[16px] text-text-secondary" />{paymentMethodLabel[p.method]}{p.method === 'CARD' && ` · ${p.accountName}`}</span><span className="num font-semibold">{tl(p.amount)}</span></div>)}
          {change > 0 && <div className="flex justify-between border-t border-border pt-1.5 font-semibold text-primary"><span>Para üstü</span><span className="num">{tl(change)}</span></div>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button size="xl" variant="primary" icon="add_shopping_cart" className="col-span-2" onClick={onNew} autoFocus>Yeni Satış</Button>
          <Button size="lg" icon="print" onClick={() => window.print()}>Bilgi fişi yazdır</Button>
          {online
            ? <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><Button size="lg" icon="chat" className="w-full">WhatsApp ile gönder</Button></a>
            : <Button size="lg" icon="chat" disabled title="İnternet bağlantısı gerekir">WhatsApp ile gönder</Button>}
          {can('sales.view') && <Link to={`/satislar/${s.id}`} className="col-span-2"><Button size="lg" variant="ghost" icon="receipt_long" className="w-full">Satış detayına git</Button></Link>}
        </div>
        <p className="text-caption text-text-muted">Resmi satış belgesi (ÖKC fişi / e-Arşiv) bu uygulama dışında oluşturulur.</p>
      </Card>
      <Receipt sale={sale} tenant={user?.tenantName ?? ''} footer={settings.data?.settings.receiptFooter} />
    </div>
  )
}

export function Receipt({ sale, tenant, footer }: { sale: SaleDetail; tenant: string; footer?: string }) {
  const s = sale.sale
  return (
    <div className="print-only mx-auto w-[72mm] font-mono text-[11px] leading-snug text-black">
      <div className="text-center font-bold">{tenant}</div>
      <div className="text-center">BİLGİ FİŞİ</div>
      <div className="mt-1 border-t border-dashed border-black pt-1">{s.no} · {dateTime(s.soldAt)}</div>
      <div>Kasiyer: {s.userName}</div>
      <div className="my-1 border-t border-dashed border-black" />
      {sale.lines.map((l) => (
        <div key={l.id}><div>{l.productName} {l.variantLabel}</div><div className="flex justify-between"><span>{l.qty} x {tl(l.unitPrice)}</span><span>{tl(l.lineTotal)}</span></div></div>
      ))}
      <div className="my-1 border-t border-dashed border-black" />
      {s.discountTotal > 0 && <div className="flex justify-between"><span>İndirim</span><span>−{tl(s.discountTotal)}</span></div>}
      {saleSurcharge(s) > 0 && <div className="flex justify-between"><span>POS komisyonu</span><span>{tl(saleSurcharge(s))}</span></div>}
      <div className="flex justify-between font-bold"><span>TOPLAM</span><span>{tl(s.total)}</span></div>
      <div className="flex justify-between"><span>KDV (dahil)</span><span>{tl(s.vatTotal)}</span></div>
      {sale.payments.map((p) => <div key={p.id} className="flex justify-between"><span>{paymentMethodLabel[p.method]}</span><span>{tl(p.amount)}</span></div>)}
      <div className="mt-2 border-t border-dashed border-black pt-1 text-center">{footer ?? 'Bu belge bilgi fişidir, mali değeri yoktur.'}</div>
    </div>
  )
}

export function CloseShiftModal({ shift, onClose, onClosed }: { shift: Shift; onClose: () => void; onClosed: () => void }) {
  const toast = useToast()
  const { can } = useAuth()
  const q = useQuery({ queryKey: ['shift-summary', shift.id], queryFn: () => api.get<ShiftSummary>(`/shifts/${shift.id}/summary`) })
  const [counted, setCounted] = useState('')
  const [slips, setSlips] = useState<Record<string, string>>({})
  const [note, setNote] = useState('')
  const s = q.data
  const diff = s && counted !== '' ? Math.round((Number(counted) - Number(s.expectedCash)) * 100) / 100 : null
  const m = useMutation({
    mutationFn: () => api.post<Shift>(`/shifts/${shift.id}/close`, { countedCash: Number(counted), cardSlips: Object.fromEntries(Object.entries(slips).map(([k, v]) => [k, Number(v || 0)])), note: note || null }),
    onSuccess: (r) => { toast(r.status === 'PENDING_APPROVAL' ? 'Vardiya kapatıldı; kasa farkı yetkili onayına gönderildi.' : 'Vardiya kapatıldı.'); onClosed() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Modal open onClose={onClose} size="lg" title={`Vardiya kapanışı · ${shift.no}`} description={`Açılış ${dateTime(shift.openedAt)} · ${shift.saleCount} satış`}
      footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" size="lg" icon="lock" loading={m.isPending} disabled={counted === '' || (diff !== 0 && !note.trim())} onClick={() => m.mutate()}>Vardiyayı Kapat</Button></>}>
      {!s ? <Skeleton className="h-48" /> : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Sum label="Açılış nakdi" value={tl(s.shift.openingAmount)} />
            <Sum label="Nakit satış" value={tl(s.cashSales)} />
            <Sum label="Diğer nakit" value={tl(s.cashOther)} />
            <Sum label="Beklenen nakit" value={tl(s.expectedCash)} tone="text-primary" />
          </div>
          <Field label="Sayılan nakit" required><Input prefix="₺" type="number" min="0" step="0.01" autoFocus className="h-14 text-[22px] font-bold" value={counted} onChange={(e) => setCounted(e.target.value)} /></Field>
          {diff !== null && (
            <div className={cx('flex items-center justify-between rounded-xl p-4', diff === 0 ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')}>
              <span className="flex items-center gap-2 text-table font-semibold"><Icon name={diff === 0 ? 'check_circle' : 'warning'} />{diff === 0 ? 'Kasa eşleşiyor' : diff > 0 ? 'Kasa fazlası' : 'Kasa açığı'}</span>
              <span className="num text-section font-bold">{diff > 0 ? '+' : diff < 0 ? '−' : ''}{tl(Math.abs(diff))}</span>
            </div>
          )}
          {diff !== null && diff !== 0 && !can('shift.approve') && <p className="text-caption text-text-secondary">Fark olduğu için kapanış yetkili onayına gidecek.</p>}
          {s.cardTotals.length > 0 && (
            <div>
              <div className="mb-2 text-label font-semibold text-text-secondary uppercase">POS cihazı bazında kart toplamları</div>
              <div className="space-y-2">{s.cardTotals.map((c) => (
                <div key={c.account_id} className="grid grid-cols-3 items-center gap-3 rounded-lg bg-surface-low p-3">
                  <span className="text-table font-semibold">{c.name}<span className="block text-caption font-normal text-text-muted">{c.count} işlem</span></span>
                  <span className="num text-table">Sistem: <strong>{tl(c.total)}</strong></span>
                  <Input prefix="₺" type="number" step="0.01" aria-label="Gün sonu slip toplamı" placeholder="Slip toplamı" value={slips[c.account_id] ?? ''} onChange={(e) => setSlips({ ...slips, [c.account_id]: e.target.value })} />
                </div>
              ))}</div>
            </div>
          )}
          {Number(s.transferTotal) > 0 && <p className="text-table text-text-secondary">Havale/EFT tahsilatları: <strong className="num">{tl(s.transferTotal)}</strong></p>}
          <Field label="Açıklama" required={diff !== null && diff !== 0}><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={diff ? 'Fark açıklaması zorunlu' : 'Opsiyonel'} /></Field>
        </div>
      )}
    </Modal>
  )
}
