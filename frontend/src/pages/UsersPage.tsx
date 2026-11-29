import { Fragment, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { RoleRow, UserRow } from '../lib/types'
import { relativeDay } from '../lib/format'
import { Avatar, Badge, Button, Card, Field, Icon, Input, PageHeader, Select, StatusBadge, Switch, Table, TableSkeleton, Tabs, Td, Th, cx } from '../components/ui'
import { Drawer, useToast } from '../components/overlay'

export function UsersPage() {
  const [tab, setTab] = useState<'users' | 'roles'>('users')
  const users = useQuery({ queryKey: ['users'], queryFn: () => api.get<UserRow[]>('/users') })
  const roles = useQuery({ queryKey: ['roles'], queryFn: () => api.get<RoleRow[]>('/roles') })
  const [edit, setEdit] = useState<UserRow | 'new' | null>(null)
  return (
    <div className="space-y-6">
      <PageHeader title="Kullanıcılar ve Roller" description="Personel hesapları, kasada hızlı onay için PIN ve rol bazlı yetkiler. Tüm değişiklikler denetim kaydına yazılır."
        actions={tab === 'users' && <Button variant="primary" icon="person_add" onClick={() => setEdit('new')}>Kullanıcı ekle</Button>} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'users', label: 'Kullanıcılar', icon: 'group' }, { value: 'roles', label: 'Roller ve yetkiler', icon: 'shield_person' }]} />
      {tab === 'users' ? (
        <Card padded={false}>
          {users.isLoading ? <TableSkeleton /> : (
            <Table>
              <thead><tr><Th>Ad soyad</Th><Th>E-posta</Th><Th>Rol</Th><Th>Atanan mağaza</Th><Th align="center">PIN</Th><Th align="center">Durum</Th><Th>Son giriş</Th><Th /></tr></thead>
              <tbody>{users.data?.map((u) => (
                <tr key={u.id} className="hover:bg-surface-secondary/60">
                  <Td><div className="flex items-center gap-2.5"><Avatar name={u.fullName} /><span className="font-semibold">{u.fullName}</span></div></Td>
                  <Td className="text-text-secondary">{u.email}</Td><Td><Badge tone={u.roleCode === 'OWNER' ? 'primary' : 'neutral'}>{u.roleName}</Badge></Td>
                  <Td className="text-text-secondary">{u.locationName ?? '—'}</Td>
                  <Td align="center">{u.hasPin ? <Icon name="check_circle" className="text-[18px] text-success" /> : <span className="text-text-muted">—</span>}</Td>
                  <Td align="center"><StatusBadge status={u.active ? 'ACTIVE' : 'PASSIVE'} /></Td>
                  <Td className="text-text-secondary">{relativeDay(u.lastLoginAt)}</Td>
                  <Td align="right"><Button size="sm" variant="ghost" icon="edit" onClick={() => setEdit(u)}>Düzenle</Button></Td>
                </tr>))}
              </tbody>
            </Table>
          )}
        </Card>
      ) : <RolesMatrix roles={roles.data ?? []} />}
      {edit && <UserDrawer user={edit === 'new' ? null : edit} roles={roles.data ?? []} onClose={() => setEdit(null)} />}
    </div>
  )
}

function UserDrawer({ user, roles, onClose }: { user: UserRow | null; roles: RoleRow[]; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '', password: '', pin: '', roleId: user?.roleId ?? roles.find((r) => r.code === 'CASHIER')?.id ?? '', active: user?.active ?? true })
  const m = useMutation({
    mutationFn: () => user
      ? api.patch(`/users/${user.id}`, { fullName: f.fullName, roleId: f.roleId, active: f.active, pin: f.pin || null, password: f.password || null })
      : api.post('/users', { fullName: f.fullName, email: f.email, password: f.password, pin: f.pin || null, roleId: f.roleId }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); qc.invalidateQueries({ queryKey: ['roles'] }); toast(user ? 'Kullanıcı güncellendi.' : 'Kullanıcı eklendi.'); onClose() },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Drawer open onClose={onClose} title={user ? user.fullName : 'Yeni kullanıcı'} footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Kaydet</Button></>}>
      <div className="space-y-4">
        <Field label="Ad soyad" required><Input value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
        <Field label="E-posta" required={!user}><Input type="email" disabled={!!user} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Rol" required><Select value={f.roleId} onChange={(e) => setF({ ...f, roleId: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
        <Field label={user ? 'Yeni şifre' : 'Şifre'} required={!user} hint="En az 8 karakter"><Input type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Field label={user?.hasPin ? 'Yeni PIN' : 'PIN'} hint="4–6 hane. Kasada müdür onayı (indirim, fark) için kullanılır."><Input type="password" inputMode="numeric" maxLength={6} value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, '') })} /></Field>
        {user && <Field label="Durum"><div className="pt-1"><Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} label={f.active ? 'Aktif' : 'Pasif — giriş yapamaz'} /></div></Field>}
      </div>
    </Drawer>
  )
}

function RolesMatrix({ roles }: { roles: RoleRow[] }) {
  const { refresh } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const catalog = useQuery({ queryKey: ['permissions'], queryFn: () => api.get<Record<string, Record<string, string>>>('/permissions') })
  const [draft, setDraft] = useState<Record<string, string[]>>({})
  const perms = (r: RoleRow) => draft[r.id] ?? r.permissions
  const dirty = Object.keys(draft).length > 0
  const m = useMutation({
    mutationFn: async () => { for (const [id, p] of Object.entries(draft)) await api.put(`/roles/${id}`, { permissions: p }) },
    onSuccess: async () => { setDraft({}); qc.invalidateQueries({ queryKey: ['roles'] }); await refresh(); toast('Rol yetkileri güncellendi. Kullanıcılar bir sonraki girişte yeni yetkileri alır.') },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  const toggle = (r: RoleRow, p: string) => setDraft((d) => { const cur = perms(r); return { ...d, [r.id]: cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p] } })
  return (
    <Card padded={false}>
      <div className="flex items-center justify-between p-5">
        <div><h2 className="text-section font-semibold">Yetki tablosu</h2><p className="text-caption text-text-secondary">İşletme sahibi rolü her zaman tüm yetkilere sahiptir.</p></div>
        {dirty && <div className="flex gap-2"><Button variant="ghost" onClick={() => setDraft({})}>Vazgeç</Button><Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Değişiklikleri kaydet</Button></div>}
      </div>
      <Table>
        <thead><tr><Th>Yetki</Th>{roles.map((r) => <Th key={r.id} align="center">{r.name}<div className="text-caption font-normal normal-case">{r.userCount} kullanıcı</div></Th>)}</tr></thead>
        <tbody>{Object.entries(catalog.data ?? {}).map(([group, items]) => (
          <Fragment key={group}>
            <tr><td colSpan={roles.length + 1} className="border-t border-border bg-surface-low px-4 py-2 text-caption font-semibold tracking-wider text-text-muted uppercase">{group}</td></tr>
            {Object.entries(items).map(([code, label]) => (
              <tr key={code} className="hover:bg-surface-secondary/50">
                <Td>{label}<div className="num text-caption text-text-muted">{code}</div></Td>
                {roles.map((r) => {
                  const on = perms(r).includes(code)
                  const locked = r.code === 'OWNER'
                  return <Td key={r.id} align="center">
                    <button type="button" disabled={locked} aria-pressed={on} aria-label={`${r.name}: ${label}`} onClick={() => toggle(r, code)}
                      className={cx('inline-flex h-7 w-7 items-center justify-center rounded-md transition', on ? 'bg-primary text-white' : 'bg-surface-secondary text-text-muted hover:bg-primary-soft', locked && 'cursor-not-allowed opacity-60')}>
                      {on ? <Icon name="check" className="text-[16px]" /> : <Icon name="remove" className="text-[14px]" />}
                    </button>
                  </Td>
                })}
              </tr>
            ))}
          </Fragment>
        ))}</tbody>
      </Table>
    </Card>
  )
}
