import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { byKind, useSizeSets, useTerms } from '../lib/hooks'
import type { Term } from '../lib/types'
import { Badge, Button, Card, CardHeader, Input, PageHeader } from '../components/ui'
import { useToast } from '../components/overlay'

const KINDS: { kind: Term['kind']; title: string; hint: string }[] = [
  { kind: 'CATEGORY', title: 'Kategoriler', hint: 'Elbise, Üst Giyim, Aksesuar…' },
  { kind: 'BRAND', title: 'Markalar', hint: 'Ürünlerin markaları' },
  { kind: 'SEASON', title: 'Sezonlar', hint: '2026 Sonbahar/Kış…' },
  { kind: 'COLOR', title: 'Renk paleti', hint: 'Varyant matrisinde seçilen renkler' },
]

export function CategoriesPage() {
  const terms = useTerms()
  const sizeSets = useSizeSets()
  const { can } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [newSet, setNewSet] = useState({ name: '', sizes: '' })
  const addSet = useMutation({
    mutationFn: () => api.post('/catalog/size-sets', { name: newSet.name, sizes: newSet.sizes.split(',').map((s) => s.trim()).filter(Boolean) }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['size-sets'] }); setNewSet({ name: '', sizes: '' }); toast('Beden seti eklendi.') },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <div className="space-y-6">
      <PageHeader title="Kategoriler ve Ürün Ayarları" description="Kategori, marka, sezon, renk ve beden setlerini yönetin." />
      <div className="grid gap-6 lg:grid-cols-2">
        {KINDS.map((k) => <TermCard key={k.kind} {...k} terms={byKind(terms.data, k.kind)} editable={can('catalog.write')} />)}
        <Card className="space-y-4 lg:col-span-2">
          <CardHeader title="Beden setleri" subtitle="Ürün oluştururken seçilir; varyant matrisi bu bedenlerden üretilir." />
          <div className="flex flex-wrap gap-2">
            {sizeSets.data?.map((s) => <div key={s.id} className="rounded-lg bg-surface-secondary px-3 py-2"><div className="text-table font-semibold">{s.name}</div><div className="text-caption text-text-secondary">{s.sizes.join(' · ')}</div></div>)}
          </div>
          {can('catalog.write') && (
            <div className="flex flex-wrap gap-2">
              <Input className="w-48" placeholder="Set adı (ör. Kemer)" value={newSet.name} onChange={(e) => setNewSet({ ...newSet, name: e.target.value })} />
              <Input className="w-72" placeholder="Bedenler: 75, 85, 95, 105" value={newSet.sizes} onChange={(e) => setNewSet({ ...newSet, sizes: e.target.value })} />
              <Button variant="primary" icon="add" loading={addSet.isPending} disabled={!newSet.name || !newSet.sizes} onClick={() => addSet.mutate()}>Set ekle</Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

function TermCard({ kind, title, hint, terms, editable }: { kind: Term['kind']; title: string; hint: string; terms: Term[]; editable: boolean }) {
  const [name, setName] = useState('')
  const qc = useQueryClient()
  const toast = useToast()
  const m = useMutation({
    mutationFn: () => api.post('/catalog/terms', { kind, name }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['terms'] }); setName('') },
    onError: (e) => toast((e as Error).message, 'error'),
  })
  return (
    <Card className="space-y-4">
      <CardHeader title={title} subtitle={hint} actions={<Badge>{terms.length}</Badge>} />
      <div className="flex flex-wrap gap-2">
        {terms.length === 0 && <span className="text-table text-text-muted">Henüz kayıt yok.</span>}
        {terms.map((t) => <span key={t.id} className="inline-flex items-center gap-1.5 rounded-lg bg-surface-secondary px-2.5 py-1 text-table">{t.name}{kind !== 'COLOR' && <span className="text-caption text-text-muted">{t.productCount}</span>}</span>)}
      </div>
      {editable && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) m.mutate() }}>
          <Input placeholder="Yeni ekle…" value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" icon="add" loading={m.isPending}>Ekle</Button>
        </form>
      )}
    </Card>
  )
}
