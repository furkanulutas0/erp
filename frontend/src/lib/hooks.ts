import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { Account, SizeSet, Term } from './types'

export const useTerms = () => useQuery({ queryKey: ['terms'], queryFn: () => api.get<Term[]>('/catalog/terms'), staleTime: 60_000 })
export const useSizeSets = () => useQuery({ queryKey: ['size-sets'], queryFn: () => api.get<SizeSet[]>('/catalog/size-sets'), staleTime: 60_000 })
export const useAccounts = () => useQuery({ queryKey: ['accounts'], queryFn: () => api.get<Account[]>('/finance/accounts') })

export const byKind = (terms: Term[] | undefined, kind: Term['kind']) => (terms ?? []).filter((t) => t.kind === kind)

/** Basit CSV (Excel uyumlu, ; ayraçlı, UTF-8 BOM) dışa aktarım. */
export function exportCsv(filename: string, header: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : typeof v === 'number' ? v.toString().replace('.', ',') : v
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = '﻿' + [header, ...rows].map((r) => r.map(esc).join(';')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}
