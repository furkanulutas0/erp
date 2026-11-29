import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, Icon, cx } from './ui'

export function Modal({ open, onClose, title, children, footer, size = 'md', description }: {
  open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  const w = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size]
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal className={cx('flex max-h-[92vh] w-full flex-col rounded-t-[16px] bg-surface shadow-2xl sm:rounded-[16px]', w)}>
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div>
            <h2 className="text-section font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-table text-text-secondary">{description}</p>}
          </div>
          <button type="button" aria-label="Kapat" onClick={onClose} className="rounded-lg p-1 text-text-secondary hover:bg-surface-secondary"><Icon name="close" /></button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function Drawer({ open, onClose, title, children, footer, width = 'max-w-md' }: {
  open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; width?: string
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-slate-900/30" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={cx('flex h-full w-full flex-col bg-surface shadow-2xl', width)}>
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="text-section font-semibold">{title}</h2>
          <button type="button" aria-label="Kapat" onClick={onClose} className="rounded-lg p-1 text-text-secondary hover:bg-surface-secondary"><Icon name="close" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>}
      </aside>
    </div>
  )
}

/** Kritik işlem onayı: ne yapılacak, etkisi, geri alınabilir mi, gereken yetki. */
export function ConfirmDialog({ open, onClose, onConfirm, title, effect, reversible, permission, confirmLabel = 'Onayla', danger, loading }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; effect: ReactNode; reversible: string
  permission?: string; confirmLabel?: string; danger?: boolean; loading?: boolean
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Vazgeç</Button><Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <div className="space-y-3 text-table">
        <div className="rounded-lg bg-surface-secondary p-3">{effect}</div>
        <div className="flex items-start gap-2 text-text-secondary"><Icon name="history" className="mt-px text-[16px]" />{reversible}</div>
        {permission && <div className="flex items-start gap-2 text-text-secondary"><Icon name="shield_person" className="mt-px text-[16px]" />Gerekli yetki: {permission}</div>}
      </div>
    </Modal>
  )
}

type Toast = { id: number; message: string; tone: 'success' | 'error' | 'info' }
const ToastContext = createContext<(message: string, tone?: Toast['tone']) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const seq = useRef(0)
  const push = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    const id = ++seq.current
    setToasts((t) => [...t, { id, message, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200)
  }, [])
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[80] flex flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={cx('pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-table font-medium text-white shadow-xl',
            t.tone === 'success' ? 'bg-slate-900' : t.tone === 'error' ? 'bg-danger' : 'bg-info')}>
            <Icon name={t.tone === 'success' ? 'check_circle' : t.tone === 'error' ? 'error' : 'info'} className="text-[18px]" />
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
export const useToast = () => useContext(ToastContext)
