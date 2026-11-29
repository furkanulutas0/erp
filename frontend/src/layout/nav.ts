export type NavItem = { label: string; icon: string; to: string; perm?: string; soon?: string }
export type NavGroup = { title: string; items: NavItem[] }

/** Sidebar yapısı — docs/design.md §4.2 ve Stitch ekranları. "soon": henüz geliştirilmemiş modülün sprinti. */
export const NAV: NavGroup[] = [
  { title: 'Genel', items: [{ label: 'Dashboard', icon: 'dashboard', to: '/', perm: 'dashboard.view' }] },
  {
    title: 'Satış', items: [
      { label: 'Satış Yap (POS)', icon: 'point_of_sale', to: '/pos', perm: 'sales.create' },
      { label: 'Satış Geçmişi', icon: 'receipt_long', to: '/satislar', perm: 'sales.view' },
      { label: 'İadeler', icon: 'assignment_return', to: '/iadeler', perm: 'sales.view', soon: 'S6' },
      { label: 'Online Siparişler', icon: 'shopping_bag', to: '/online-siparisler', perm: 'sales.view', soon: 'S11' },
    ],
  },
  {
    title: 'Ürün Yönetimi', items: [
      { label: 'Ürünler', icon: 'checkroom', to: '/urunler', perm: 'catalog.view' },
      { label: 'Kategoriler', icon: 'category', to: '/kategoriler', perm: 'catalog.view' },
      { label: 'Stok Yönetimi', icon: 'inventory_2', to: '/stok', perm: 'inventory.view' },
      { label: 'Stok Hareketleri', icon: 'swap_horiz', to: '/stok/hareketler', perm: 'inventory.view' },
      { label: 'Stok Sayımı', icon: 'fact_check', to: '/stok/sayim', perm: 'inventory.count' },
    ],
  },
  {
    title: 'Satın Alma', items: [
      { label: 'Tedarikçiler', icon: 'local_shipping', to: '/tedarikciler', perm: 'inventory.entry', soon: 'S7' },
      { label: 'Mal Kabul / Stok Girişi', icon: 'move_to_inbox', to: '/stok/giris', perm: 'inventory.entry' },
      { label: 'Alış Faturaları', icon: 'request_quote', to: '/alis-faturalari', perm: 'inventory.entry', soon: 'S7' },
    ],
  },
  {
    title: 'Müşteriler', items: [
      { label: 'Müşteriler', icon: 'group', to: '/musteriler', perm: 'sales.create', soon: 'S6' },
      { label: 'Sadakat Programı', icon: 'stars', to: '/sadakat', perm: 'settings.manage', soon: 'S9' },
      { label: 'Hediye Çekleri', icon: 'redeem', to: '/hediye-cekleri', perm: 'sales.create', soon: 'S9' },
    ],
  },
  {
    title: 'Finans', items: [
      { label: 'Finans Özeti', icon: 'account_balance_wallet', to: '/finans', perm: 'finance.view' },
      { label: 'Kasa & Vardiyalar', icon: 'payments', to: '/finans/kasa', perm: 'finance.view' },
      { label: 'Banka & POS', icon: 'credit_card', to: '/finans/pos', perm: 'finance.view' },
      { label: 'Cari Hesaplar', icon: 'contacts', to: '/cari', perm: 'finance.view', soon: 'S6' },
      { label: 'Giderler', icon: 'trending_down', to: '/giderler', perm: 'finance.view', soon: 'S8' },
      { label: 'Çek / Senet', icon: 'description', to: '/cek-senet', perm: 'finance.view', soon: 'S8' },
    ],
  },
  {
    title: 'Raporlar', items: [
      { label: 'Raporlar', icon: 'bar_chart', to: '/raporlar', perm: 'reports.view', soon: 'S11' },
      { label: 'Denetim Kayıtları', icon: 'manage_search', to: '/denetim', perm: 'audit.view' },
    ],
  },
  {
    title: 'Sistem', items: [
      { label: 'Kullanıcılar ve Roller', icon: 'admin_panel_settings', to: '/kullanicilar', perm: 'users.manage' },
      { label: 'İşletme Ayarları', icon: 'settings', to: '/ayarlar', perm: 'settings.manage' },
    ],
  },
]

export const ALL_ITEMS = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })))
