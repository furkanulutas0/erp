const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2, maximumFractionDigits: 2 })
const moneyShort = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 })
const number = new Intl.NumberFormat('tr-TR')
const pct = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

type Num = number | string | null | undefined
const n = (v: Num) => (v === null || v === undefined || v === '' ? 0 : Number(v))

/** ₺1.250,00 */
export const tl = (v: Num) => money.format(n(v))
/** ₺1.250 */
export const tl0 = (v: Num) => moneyShort.format(n(v))
/** İşaretli tutar: +₺100,00 / −₺100,00 — pozitif/negatif yalnızca renkle anlatılmaz. */
export const tlSigned = (v: Num) => {
  const x = n(v)
  return `${x > 0 ? '+' : x < 0 ? '−' : ''}${money.format(Math.abs(x))}`
}
export const num = (v: Num) => number.format(n(v))
export const percent = (v: Num) => `%${pct.format(n(v))}`

export const change = (cur: Num, prev: Num): number | null => {
  const c = n(cur), p = n(prev)
  if (p === 0) return c === 0 ? 0 : null
  return ((c - p) / Math.abs(p)) * 100
}

const tz = 'Europe/Istanbul'
export const date = (v?: string | null) =>
  v ? new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString('tr-TR', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'
export const time = (v?: string | null) =>
  v ? new Date(v).toLocaleTimeString('tr-TR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }) : '—'
export const dateTime = (v?: string | null) => (v ? `${date(v)} ${time(v)}` : '—')

export const relativeDay = (v?: string | null) => {
  if (!v) return '—'
  const d = new Date(v)
  const today = new Date()
  const key = (x: Date) => x.toLocaleDateString('tr-TR', { timeZone: tz })
  const y = new Date(); y.setDate(today.getDate() - 1)
  if (key(d) === key(today)) return `Bugün ${time(v)}`
  if (key(d) === key(y)) return `Dün ${time(v)}`
  return dateTime(v)
}

export const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: tz })
export const isoDaysAgo = (days: number) => {
  const d = new Date(); d.setDate(d.getDate() - days)
  return d.toLocaleDateString('en-CA', { timeZone: tz })
}

export const initials = (name?: string | null) =>
  (name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toLocaleUpperCase('tr-TR')).join('')

export const variantLabel = (color?: string | null, size?: string | null) =>
  [color, size === 'STD' ? 'Standart' : size].filter(Boolean).join(' / ')

export const uuid = () =>
  (crypto as Crypto & { randomUUID?: () => string }).randomUUID?.() ??
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })

export const paymentMethodLabel: Record<string, string> = {
  CASH: 'Nakit', CARD: 'Kredi Kartı', TRANSFER: 'Havale / EFT', GIFT: 'Hediye Çeki', CREDIT: 'Veresiye',
}
export const paymentMethodIcon: Record<string, string> = {
  CASH: 'payments', CARD: 'credit_card', TRANSFER: 'account_balance', GIFT: 'redeem', CREDIT: 'contacts',
}
export const stockMovementLabel: Record<string, string> = {
  OPENING: 'Açılış stoğu', PURCHASE_IN: 'Alış girişi', SALE_OUT: 'Satış çıkışı', SALE_RETURN: 'Satış iadesi',
  PURCHASE_RETURN: 'Alış iadesi', TRANSFER: 'Transfer', COUNT_DIFF: 'Sayım farkı', WASTE: 'Fire / zayi',
  ADJUSTMENT: 'Stok düzeltme', ONLINE_RESERVE: 'Online rezerv',
}
export const financeMovementLabel: Record<string, string> = {
  OPENING_BALANCE: 'Açılış bakiyesi', SALE: 'Mağaza satışı', SALE_REFUND: 'Satış iadesi', POS_COMMISSION: 'POS komisyonu',
  POS_SETTLEMENT: 'POS valör geçişi', TRANSFER_IN: 'Virman girişi', TRANSFER_OUT: 'Virman çıkışı', INCOME: 'Tahsilat',
  EXPENSE: 'Ödeme / gider', CASH_DIFFERENCE: 'Kasa farkı', SHIFT_OPENING: 'Vardiya açılışı',
}
export const accountTypeLabel: Record<string, string> = {
  CASH: 'Nakit Kasa', BANK: 'Banka', POS: 'POS Cihazı', CREDIT_CARD: 'İşletme Kredi Kartı',
}
export const accountTypeIcon: Record<string, string> = {
  CASH: 'point_of_sale', BANK: 'account_balance', POS: 'credit_card', CREDIT_CARD: 'credit_score',
}

/** Kartla ödemede tutarın üstüne eklenen POS komisyonu. Kuruş üzerinden, sunucuyla aynı yuvarlama. */
export const posSurcharge = (amount: number, rate: number) => Math.round((Math.round(amount * 100) * Math.round(rate * 1000)) / 100000) / 100
/** Satış toplamının ürünler dışında kalan kısmı (POS komisyonu). */
export const saleSurcharge = (s: { total: number; subtotal: number; discountTotal: number }) => Math.round((Number(s.total) - Number(s.subtotal) + Number(s.discountTotal)) * 100) / 100
