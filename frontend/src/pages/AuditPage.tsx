import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { AuditRow } from '../lib/types'
import { dateTime } from '../lib/format'
import { Badge, Card, EmptyState, PageHeader, Select, Table, TableSkeleton, Td, Th } from '../components/ui'
import { Modal } from '../components/overlay'

const MODULES: Record<string, string> = { catalog: 'Ürün', inventory: 'Stok', finance: 'Finans', identity: 'Yetki', tenant: 'Ayarlar' }
const ACTIONS: Record<string, string> = {
  PRODUCT_CREATED: 'Ürün oluşturuldu', PRODUCT_UPDATED: 'Ürün güncellendi', PRICE_CHANGED: 'Fiyat değişti', VARIANT_UPDATED: 'Varyant güncellendi',
  STOCK_ENTRY: 'Stok girişi', STOCK_ADJUSTED: 'Stok düzeltildi', STOCK_COUNT_APPROVED: 'Sayım onaylandı', SHIFT_OPENED: 'Vardiya açıldı',
  SHIFT_CLOSED: 'Vardiya kapandı', SHIFT_DIFFERENCE_APPROVED: 'Kasa farkı onaylandı', ACCOUNT_CREATED: 'Hesap eklendi', ACCOUNT_UPDATED: 'Hesap güncellendi',
  TRANSFER: 'Virman', USER_CREATED: 'Kullanıcı eklendi', USER_UPDATED: 'Kullanıcı güncellendi', ROLE_CREATED: 'Rol eklendi',
  ROLE_PERMISSIONS_CHANGED: 'Rol yetkileri değişti', SETTINGS_CHANGED: 'Ayarlar değişti', LOCATION_CHANGED: 'Mağaza güncellendi',
}

export function AuditPage() {
  const [module, setModule] = useState('')
  const [open, setOpen] = useState<AuditRow | null>(null)
  const q = useQuery({ queryKey: ['audit', module], queryFn: () => api.get<AuditRow[]>('/audit', { module }) })
  return (
    <div className="space-y-6">
      <PageHeader title="Denetim Kayıtları" description="Fiyat, stok, kasa ve yetki değişiklikleri kim, ne zaman, eski/yeni değerle." />
      <Card padded={false}>
        <div className="border-b border-border p-4 md:w-64"><Select value={module} onChange={(e) => setModule(e.target.value)} aria-label="Modül"><option value="">Tüm modüller</option>{Object.entries(MODULES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
        {q.isLoading ? <TableSkeleton /> : !q.data?.length ? <EmptyState icon="manage_search" title="Kayıt bulunamadı" /> : (
          <Table>
            <thead><tr><Th>Tarih</Th><Th>Kullanıcı</Th><Th>Modül</Th><Th>İşlem</Th><Th>Varlık</Th><Th>Değişiklik</Th></tr></thead>
            <tbody>{q.data.map((a) => (
              <tr key={a.id} className="cursor-pointer hover:bg-surface-secondary/60" onClick={() => setOpen(a)}>
                <Td className="num whitespace-nowrap text-text-secondary">{dateTime(a.createdAt)}</Td><Td className="font-medium">{a.userName}</Td>
                <Td><Badge>{MODULES[a.module] ?? a.module}</Badge></Td><Td>{ACTIONS[a.action] ?? a.action}</Td><Td className="text-text-secondary">{a.entity}</Td>
                <Td className="max-w-md truncate font-mono text-caption text-text-secondary">{summarize(a)}</Td>
              </tr>))}
            </tbody>
          </Table>
        )}
      </Card>
      {open && (
        <Modal open onClose={() => setOpen(null)} size="lg" title={ACTIONS[open.action] ?? open.action} description={`${dateTime(open.createdAt)} · ${open.userName} · ${open.entity} ${open.entityId ?? ''}`}>
          <Diff oldValue={open.oldValue} newValue={open.newValue} />
        </Modal>
      )}
    </div>
  )
}

const parse = (s?: string | null) => { try { return s ? (JSON.parse(s) as Record<string, unknown>) : null } catch { return null } }
function summarize(a: AuditRow) {
  const o = parse(a.oldValue), n = parse(a.newValue)
  if (!n) return '—'
  return Object.entries(n).filter(([k]) => !o || JSON.stringify(o[k]) !== JSON.stringify(n[k])).slice(0, 4).map(([k, v]) => `${k}: ${o && k in o ? `${fmt(o[k])} → ` : ''}${fmt(v)}`).join(' · ')
}
const fmt = (v: unknown) => (v === null || v === undefined ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))

function Diff({ oldValue, newValue }: { oldValue?: string | null; newValue?: string | null }) {
  const o = parse(oldValue) ?? {}, n = parse(newValue) ?? {}
  const keys = [...new Set([...Object.keys(o), ...Object.keys(n)])]
  return (
    <Table>
      <thead><tr><Th>Alan</Th><Th>Eski değer</Th><Th>Yeni değer</Th></tr></thead>
      <tbody>{keys.map((k) => {
        const changed = JSON.stringify(o[k]) !== JSON.stringify(n[k])
        return <tr key={k} className={changed ? 'bg-warning-soft/40' : ''}><Td className="font-semibold">{k}</Td><Td className="font-mono text-caption break-all text-danger">{fmt(o[k])}</Td><Td className="font-mono text-caption break-all text-success">{fmt(n[k])}</Td></tr>
      })}</tbody>
    </Table>
  )
}
