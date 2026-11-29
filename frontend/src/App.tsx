import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { useAuth } from './lib/auth'
import { AppLayout } from './layout/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { ProductsPage } from './pages/ProductsPage'
import { ProductNewPage } from './pages/ProductNewPage'
import { ProductDetailPage } from './pages/ProductDetailPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { StockPage } from './pages/StockPage'
import { StockMovementsPage } from './pages/StockMovementsPage'
import { StockEntryPage } from './pages/StockEntryPage'
import { StockCountsPage, StockCountDetailPage } from './pages/StockCountPages'
import { PosPage } from './pages/PosPage'
import { SalesPage } from './pages/SalesPage'
import { SaleDetailPage } from './pages/SaleDetailPage'
import { FinancePage } from './pages/FinancePage'
import { CashPage } from './pages/CashPage'
import { PosAccountsPage } from './pages/PosAccountsPage'
import { UsersPage } from './pages/UsersPage'
import { SettingsPage } from './pages/SettingsPage'
import { AuditPage } from './pages/AuditPage'
import { ComingSoonPage, ForbiddenPage, NotFoundPage } from './pages/StatusPages'
import { OnboardingPage } from './pages/OnboardingPage'

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="flex min-h-screen items-center justify-center"><span className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
  if (!user) return <Navigate to="/giris" replace state={{ from: location.pathname }} />
  if (!user.onboarded && user.permissions.includes('settings.manage') && location.pathname !== '/kurulum') return <Navigate to="/kurulum" replace />
  return <>{children}</>
}

function Need({ perm, children }: { perm: string; children: ReactNode }) {
  const { can } = useAuth()
  return can(perm) ? <>{children}</> : <ForbiddenPage />
}

function Home() {
  const { can } = useAuth()
  if (can('dashboard.view')) return <DashboardPage />
  // Kasiyer dashboard yerine doğrudan kasa ekranına gider.
  return <Navigate to={can('sales.create') ? '/pos' : '/urunler'} replace />
}

export function App() {
  return (
    <Routes>
      <Route path="/giris" element={<LoginPage mode="login" />} />
      <Route path="/kayit" element={<LoginPage mode="register" />} />
      <Route path="/kurulum" element={<Protected><OnboardingPage /></Protected>} />
      <Route path="/pos" element={<Protected><Need perm="sales.create"><PosPage /></Need></Protected>} />
      <Route element={<Protected><AppLayout /></Protected>}>
        <Route index element={<Home />} />
        <Route path="satislar" element={<Need perm="sales.view"><SalesPage /></Need>} />
        <Route path="satislar/:id" element={<Need perm="sales.view"><SaleDetailPage /></Need>} />
        <Route path="urunler" element={<Need perm="catalog.view"><ProductsPage /></Need>} />
        <Route path="urunler/yeni" element={<Need perm="catalog.write"><ProductNewPage /></Need>} />
        <Route path="urunler/:id" element={<Need perm="catalog.view"><ProductDetailPage /></Need>} />
        <Route path="kategoriler" element={<Need perm="catalog.view"><CategoriesPage /></Need>} />
        <Route path="stok" element={<Need perm="inventory.view"><StockPage /></Need>} />
        <Route path="stok/hareketler" element={<Need perm="inventory.view"><StockMovementsPage /></Need>} />
        <Route path="stok/giris" element={<Need perm="inventory.entry"><StockEntryPage /></Need>} />
        <Route path="stok/sayim" element={<Need perm="inventory.count"><StockCountsPage /></Need>} />
        <Route path="stok/sayim/:id" element={<Need perm="inventory.count"><StockCountDetailPage /></Need>} />
        <Route path="finans" element={<Need perm="finance.view"><FinancePage /></Need>} />
        <Route path="finans/kasa" element={<Need perm="finance.view"><CashPage /></Need>} />
        <Route path="finans/pos" element={<Need perm="finance.view"><PosAccountsPage /></Need>} />
        <Route path="kullanicilar" element={<Need perm="users.manage"><UsersPage /></Need>} />
        <Route path="ayarlar" element={<Need perm="settings.manage"><SettingsPage /></Need>} />
        <Route path="denetim" element={<Need perm="audit.view"><AuditPage /></Need>} />
        {['iadeler', 'online-siparisler', 'tedarikciler', 'alis-faturalari', 'musteriler', 'sadakat', 'hediye-cekleri', 'cari', 'giderler', 'cek-senet', 'raporlar']
          .map((p) => <Route key={p} path={p} element={<ComingSoonPage />} />)}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
