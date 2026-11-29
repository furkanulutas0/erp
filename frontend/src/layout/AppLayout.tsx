import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import { api } from '../lib/api'
import type { Dashboard, Shift } from '../lib/types'
import { Avatar, Icon, cx } from '../components/ui'
import { ALL_ITEMS, NAV } from './nav'
import { GlobalSearch } from './GlobalSearch'
import { useOnline } from '../lib/useOnline'

export function AppLayout() {
  const { user, logout, can } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setMobileOpen(false), [location.pathname])

  const current = [...ALL_ITEMS].sort((a, b) => b.to.length - a.to.length)
    .find((i) => (i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to)))

  const sidebar = (
    <aside className="flex h-full w-[248px] flex-col justify-between border-r border-border bg-surface select-none">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-border p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white"><Icon name="storefront" /></div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-body font-semibold leading-tight">{user?.tenantName}</div>
              <div className="mt-0.5 flex items-center gap-1 text-caption text-text-secondary"><span className="truncate">{user?.locationName}</span></div>
            </div>
          </div>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3" aria-label="Ana menü">
          {NAV.map((g) => {
            const items = g.items.filter((i) => !i.perm || can(i.perm))
            if (!items.length) return null
            return (
              <div key={g.title} className="space-y-0.5">
                <div className="px-2 py-1 text-caption font-semibold tracking-wider text-text-muted uppercase">{g.title}</div>
                {items.map((i) => (
                  <NavLink key={i.to} to={i.to} end={i.to === '/' || i.to === '/stok' || i.to === '/finans'}
                    className={({ isActive }) => cx('flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-table transition-colors',
                      isActive ? 'bg-primary-soft font-semibold text-primary' : 'text-text-secondary hover:bg-surface-secondary hover:text-text-primary')}>
                    <Icon name={i.icon} />
                    <span className="flex-1 truncate">{i.label}</span>
                    {i.soon && <span className="rounded bg-surface-secondary px-1.5 py-px text-[10px] font-semibold text-text-muted">{i.soon}</span>}
                  </NavLink>
                ))}
              </div>
            )
          })}
        </nav>
      </div>
      <div className="flex h-[72px] items-center justify-between border-t border-border px-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={user?.fullName ?? '?'} />
          <div className="min-w-0">
            <div className="truncate text-table font-semibold">{user?.fullName}</div>
            <div className="truncate text-caption text-text-secondary">{user?.roleName}</div>
          </div>
        </div>
        <button type="button" onClick={logout} title="Çıkış Yap" aria-label="Çıkış Yap"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-danger-soft hover:text-danger">
          <Icon name="logout" />
        </button>
      </div>
    </aside>
  )

  return (
    <div className="min-h-screen">
      <div className="fixed inset-y-0 left-0 z-50 hidden lg:block">{sidebar}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-[55] bg-slate-900/40 lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="h-full w-[248px]" onClick={(e) => e.stopPropagation()}>{sidebar}</div>
        </div>
      )}
      <div className="lg:pl-[248px]">
        <Header onMenu={() => setMobileOpen(true)} crumb={current ? [current.group, current.label] : []} />
        <main className="mx-auto w-full max-w-[1600px] p-4 pt-20 md:p-8 md:pt-24">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function Header({ onMenu, crumb }: { onMenu: () => void; crumb: string[] }) {
  const { user, can } = useAuth()
  const online = useOnline()
  const navigate = useNavigate()
  const [menu, setMenu] = useState<'new' | 'bell' | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setMenu(null)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])
  const shift = useQuery({ queryKey: ['shift-current'], queryFn: () => api.get<{ shift?: Shift }>('/shifts/current'), enabled: can('shift.own') })
  const dash = useQuery({ queryKey: ['dashboard', 'today'], queryFn: () => api.get<Dashboard>('/reporting/dashboard', { period: 'today' }), enabled: can('dashboard.view') })
  const actions = dash.data?.actions ?? []

  const quick = [
    { label: 'Yeni satış', icon: 'point_of_sale', to: '/pos', perm: 'sales.create' },
    { label: 'Yeni ürün', icon: 'add_box', to: '/urunler/yeni', perm: 'catalog.write' },
    { label: 'Stok girişi', icon: 'move_to_inbox', to: '/stok/giris', perm: 'inventory.entry' },
    { label: 'Stok sayımı', icon: 'fact_check', to: '/stok/sayim', perm: 'inventory.count' },
    { label: 'Tahsilat', icon: 'south_west', to: '/finans?islem=IN', perm: 'finance.write' },
    { label: 'Ödeme / gider', icon: 'north_east', to: '/finans?islem=OUT', perm: 'finance.write' },
    { label: 'Virman', icon: 'sync_alt', to: '/finans?islem=TRANSFER', perm: 'finance.write' },
  ].filter((q) => can(q.perm))

  const shiftOpen = !!shift.data?.shift
  return (
    <header className="fixed top-0 right-0 left-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface px-4 md:px-6 lg:left-[248px]">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button type="button" className="rounded-lg p-1.5 text-text-secondary hover:bg-surface-secondary lg:hidden" onClick={onMenu} aria-label="Menü"><Icon name="menu" /></button>
        <div className="hidden shrink-0 items-center gap-1.5 text-label text-text-secondary md:flex">
          <span>{user?.tenantName}</span>
          {crumb.map((c, i) => (
            <span key={c} className="flex items-center gap-1.5">
              <Icon name="chevron_right" className="text-[14px] text-text-muted" />
              <span className={i === crumb.length - 1 ? 'font-semibold text-text-primary' : ''}>{c}</span>
            </span>
          ))}
        </div>
        <GlobalSearch />
      </div>
      <div ref={ref} className="flex items-center gap-2 md:gap-3">
        <div className={cx('hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-label font-medium xl:flex',
          !online ? 'border-red-200 bg-danger-soft text-danger' : shiftOpen ? 'border-green-200 bg-success-soft text-success' : 'border-border bg-surface-secondary text-text-secondary')}>
          <span className={cx('h-2 w-2 rounded-full', !online ? 'bg-danger' : shiftOpen ? 'animate-pulse bg-success' : 'bg-text-muted')} />
          {!online ? 'Çevrimdışı' : `Online${can('shift.own') ? (shiftOpen ? ' • Kasa Açık' : ' • Kasa Kapalı') : ''}`}
        </div>
        {quick.length > 0 && (
          <div className="relative">
            <button type="button" onClick={() => setMenu(menu === 'new' ? null : 'new')}
              className="flex h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-table font-semibold text-white shadow-sm hover:bg-primary-hover">
              <Icon name="add" /><span className="hidden sm:inline">Yeni İşlem</span><Icon name="expand_more" className="text-[16px]" />
            </button>
            {menu === 'new' && (
              <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-[10px] bg-surface py-1 shadow-xl ring-1 ring-border">
                {quick.map((q) => (
                  <button key={q.to} type="button" onClick={() => { setMenu(null); navigate(q.to) }}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-table hover:bg-surface-secondary">
                    <Icon name={q.icon} className="text-[18px] text-text-secondary" />{q.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="h-6 w-px bg-border" />
        <div className="relative">
          <button type="button" onClick={() => setMenu(menu === 'bell' ? null : 'bell')} aria-label="Bildirimler"
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-secondary hover:text-text-primary">
            <Icon name="notifications" className="text-[20px]" />
            {actions.length > 0 && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-danger" />}
          </button>
          {menu === 'bell' && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-[10px] bg-surface shadow-xl ring-1 ring-border">
              <div className="border-b border-border px-4 py-3 text-table font-semibold">Bildirimler</div>
              {actions.length === 0 ? (
                <p className="px-4 py-6 text-center text-table text-text-secondary">Bekleyen bildirim bulunmuyor.</p>
              ) : actions.map((a) => (
                <Link key={a.type} to={a.link} onClick={() => setMenu(null)} className="flex gap-3 px-4 py-3 hover:bg-surface-secondary">
                  <Icon name="notification_important" className="mt-0.5 text-[18px] text-warning" />
                  <div><div className="text-table font-semibold">{a.title}</div><div className="text-caption text-text-secondary">{a.description}</div></div>
                </Link>
              ))}
            </div>
          )}
        </div>
        <Avatar name={user?.fullName ?? '?'} className="hidden h-8 w-8 text-label sm:flex" />
      </div>
    </header>
  )
}
