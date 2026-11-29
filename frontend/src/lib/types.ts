export type Me = {
  id: string; fullName: string; email: string; roleCode: string; roleName: string; tenantId: string; tenantName: string
  locationId: string; locationName: string; onboarded: boolean; permissions: string[]
}
export type Session = { token: string; user: Me }

export type Term = { id: string; kind: 'CATEGORY' | 'BRAND' | 'SEASON' | 'COLOR'; name: string; productCount: number }
export type SizeSet = { id: string; name: string; sizes: string[] }

export type ProductRow = {
  id: string; name: string; modelCode: string; categoryName?: string; categoryId?: string; brandName?: string
  seasonName?: string; imageUrl?: string; active: boolean; variantCount: number; totalStock: number
  minPrice?: number; maxPrice?: number; avgPurchasePrice?: number | null; sizes?: string; colors?: string
  criticalVariants: number; outOfStockVariants: number
}
export type VariantRow = {
  id: string; sku: string; size?: string; color?: string; barcode?: string; purchasePrice?: number | null
  salePrice: number; onlinePrice?: number | null; avgCost?: number | null; minStock: number; onHand: number
  reserved: number; active: boolean
}
export type ProductDetail = {
  product: {
    id: string; name: string; modelCode: string; categoryId?: string; categoryName?: string; brandId?: string
    brandName?: string; seasonId?: string; seasonName?: string; vatRate: number; description?: string
    imageUrl?: string; active: boolean; createdAt: string
  }
  variants: VariantRow[]
  movements: { id: string; occurredAt: string; type: string; qty: number; sku: string; size?: string; color?: string; sourceNo?: string; note?: string; userName?: string }[]
  performance: { unitsSold: number; revenue: number; grossProfit?: number | null; topSize?: string; topColor?: string }
}

export type BalanceRow = {
  variantId: string; productId: string; productName: string; modelCode: string; categoryName?: string; sku: string
  barcode?: string; size?: string; color?: string; onHand: number; reserved: number; available: number; minStock: number
  avgCost?: number | null; salePrice: number; status: 'NORMAL' | 'CRITICAL' | 'OUT'
}
export type StockSummary = {
  totalUnits: number; stockValue?: number | null; retailValue: number; criticalVariants: number
  outOfStockVariants: number; activeProducts: number; activeVariants: number
}
export type StockMovement = {
  id: string; occurredAt: string; type: string; qty: number; unitCost?: number | null; productName: string; sku: string
  size?: string; color?: string; locationName: string; sourceType?: string; sourceNo?: string; note?: string; userName?: string
}
export type CountRow = {
  id: string; no: string; name: string; scope: string; categoryName?: string; status: 'OPEN' | 'SUBMITTED' | 'APPROVED' | 'CANCELLED'
  createdAt: string; createdByName?: string; lineCount: number; countedLines: number; diffLines: number; diffQty: number
}
export type CountDetail = {
  count: CountRow
  lines: { id: string; variantId: string; productName: string; sku: string; size?: string; color?: string; systemQty: number; countedQty: number | null }[]
}

export type PosVariant = { id: string; sku: string; size?: string; color?: string; price: number; available: number }
export type PosProduct = {
  id: string; name: string; modelCode: string; categoryName?: string; categoryId?: string; imageUrl?: string
  vatRate: number; variants: PosVariant[]
}

export type Account = {
  id: string; type: 'CASH' | 'BANK' | 'POS' | 'CREDIT_CARD'; name: string; bankName?: string; iban?: string | null
  commissionRate?: number | null; valueDays: number; linkedAccountId?: string | null; linkedAccountName?: string | null
  active: boolean; balance?: number | null; lastMovementAt?: string | null; todayIn?: number | null; todayOut?: number | null
}
export type FinanceMovement = {
  id: string; occurredAt: string; accountId: string; accountName: string; accountType: string; type: string
  amount: number; description?: string; counterparty?: string; valueDate?: string; sourceType?: string
  sourceNo?: string; userName?: string; runningBalance: number
}
export type PosReceivable = {
  accountId: string; name: string; bankName?: string; commissionRate: number; valueDays: number
  linkedAccountName?: string; grossSales: number; commission: number; expectedNet: number; settled: number
  pending: number; nextValueDate?: string | null; dueToday: number
}

export type Shift = {
  id: string; no: string; userId: string; userName: string; cashAccountId: string; cashAccountName: string
  openedAt: string; openingAmount: number; closedAt?: string | null; expectedCash?: number | null
  countedCash?: number | null; difference?: number | null; cardSlips?: string | null; note?: string | null
  status: 'OPEN' | 'PENDING_APPROVAL' | 'CLOSED'; approvedByName?: string | null; saleCount: number; salesTotal: number
}
export type ShiftSummary = {
  shift: Shift; cashSales: number; cashOther: number; expectedCash: number
  cardTotals: { account_id: string; name: string; total: number; count: number }[]; transferTotal: number
}

export type SaleRow = {
  id: string; no: string; soldAt: string; userName: string; shiftNo?: string; itemCount: number; subtotal: number
  discountTotal: number; total: number; vatTotal: number; costTotal?: number | null; commission?: number | null
  methods?: string; status: string; documentNo?: string; channel: string; note?: string; approvedByName?: string | null
}
export type SaleDetail = {
  sale: SaleRow
  lines: { id: string; variantId: string; productName: string; variantLabel?: string; sku: string; qty: number; unitPrice: number; discount: number; lineTotal: number; vatRate: number }[]
  payments: { id: string; method: string; amount: number; tendered?: number | null; accountName: string; commission: number; installments: number }[]
  warnings: string[]
}
export type SalesSummary = { count: number; revenue: number; avgBasket: number; discountTotal: number; items: number; byMethod: Record<string, number> }

export type Kpi = { revenue: number; saleCount: number; grossProfit: number; avgBasket: number; items: number; discountTotal: number }
export type Dashboard = {
  current: Kpi; previous: Kpi
  series: { label: string; value: number | null; previous: number }[]
  finance: { cash: number; bank: number; posPending: number; creditCard: number; customerReceivables: number; supplierPayables: number }
  stock: StockSummary
  critical: { productId: string; productName: string; sku: string; variantLabel: string; onHand: number; minStock: number }[]
  recentSales: { id: string; no: string; soldAt: string; userName: string; itemCount: number; total: number; methods?: string; status: string }[]
  actions: { type: string; title: string; description: string; count: number; link: string }[]
  categories: { name: string; revenue: number }[]
  deadStock30d: number
}

export type UserRow = {
  id: string; fullName: string; email: string; roleId: string; roleName: string; roleCode: string
  locationName?: string; active: boolean; hasPin: boolean; lastLoginAt?: string | null
}
export type RoleRow = { id: string; code: string; name: string; system: boolean; permissions: string[]; userCount: number }
export type Settings = {
  id: string; name: string; phone?: string; address?: string; taxOffice?: string; taxNo?: string; onboarded: boolean
  settings: { currency: string; discountLimitPercent: number; vatRates: number[]; defaultVatRate: number; receiptFooter: string; criticalStockDefault: number }
}
export type AuditRow = {
  id: string; createdAt: string; userName: string; module: string; action: string; entity: string; entityId?: string
  oldValue?: string | null; newValue?: string | null
}
