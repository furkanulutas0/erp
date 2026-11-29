import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Icon({ name, className, fill }: { name: string; className?: string; fill?: boolean }) {
  return <span aria-hidden className={cx('ms', fill && 'ms-fill', className ?? 'text-[18px]')}>{name}</span>
}

type BtnVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'soft'
type BtnSize = 'sm' | 'md' | 'lg' | 'xl'
const btnBase = 'inline-flex items-center justify-center gap-1.5 font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed select-none whitespace-nowrap'
const btnVariants: Record<BtnVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-hover shadow-sm',
  secondary: 'bg-surface text-text-primary shadow-sm ring-1 ring-border hover:bg-surface-secondary',
  outline: 'border border-border text-text-primary hover:bg-surface-secondary bg-transparent',
  ghost: 'text-text-secondary hover:text-text-primary hover:bg-surface-secondary',
  danger: 'bg-danger text-white hover:bg-red-700 shadow-sm',
  soft: 'bg-primary-soft text-primary hover:bg-primary hover:text-white',
}
const btnSizes: Record<BtnSize, string> = {
  sm: 'h-8 px-3 text-label', md: 'h-10 px-3.5 text-table', lg: 'h-12 px-5 text-body', xl: 'h-14 px-6 text-section',
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize; icon?: string; loading?: boolean }
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, loading, children, className, disabled, type = 'button', ...rest }, ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={cx(btnBase, btnVariants[variant], btnSizes[size], className)} {...rest}>
      {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : icon && <Icon name={icon} />}
      {children}
    </button>
  )
})

export function IconButton({ icon, label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx('inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-secondary hover:text-text-primary disabled:opacity-40', className)} {...rest}>
      <Icon name={icon} />
    </button>
  )
}

export function Card({ children, className, padded = true }: { children: ReactNode; className?: string; padded?: boolean }) {
  return <div className={cx('rounded-[12px] bg-surface shadow-sm ring-1 ring-border/60', padded && 'p-5', className)}>{children}</div>
}

export function CardHeader({ title, subtitle, actions, className }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between', className)}>
      <div>
        <h2 className="text-section font-semibold text-text-primary">{title}</h2>
        {subtitle && <p className="mt-0.5 text-caption text-text-secondary">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function PageHeader({ title, description, actions, badge }: { title: string; description?: string; actions?: ReactNode; badge?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-page font-semibold tracking-tight">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-1 text-body text-text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}

export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
const tones: Record<Tone, string> = {
  neutral: 'bg-surface-secondary text-text-secondary',
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
}
export function Badge({ tone = 'neutral', children, icon, className }: { tone?: Tone; children: ReactNode; icon?: string; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-caption font-semibold whitespace-nowrap', tones[tone], className)}>
      {icon && <Icon name={icon} className="text-[13px]" />}
      {children}
    </span>
  )
}

/** Tüm modüllerde aynı durum → aynı renk ve ifade. */
const STATUS: Record<string, [string, Tone]> = {
  ACTIVE: ['Aktif', 'success'], PASSIVE: ['Pasif', 'neutral'], DRAFT: ['Taslak', 'neutral'], PENDING: ['Bekliyor', 'warning'],
  PENDING_APPROVAL: ['Onay Bekliyor', 'warning'], SUBMITTED: ['Onay Bekliyor', 'warning'], COMPLETED: ['Tamamlandı', 'success'],
  APPROVED: ['Tamamlandı', 'success'], CLOSED: ['Kapandı', 'success'], OPEN: ['Açık', 'primary'], CANCELLED: ['İptal Edildi', 'danger'],
  REFUNDED: ['İade Edildi', 'info'], PARTIAL: ['Kısmi Ödeme', 'warning'], PAID: ['Ödendi', 'success'], OVERDUE: ['Gecikmiş', 'danger'],
  NORMAL: ['Normal', 'success'], CRITICAL: ['Kritik', 'warning'], OUT: ['Tükendi', 'danger'],
}
export function StatusBadge({ status }: { status: string }) {
  const [label, tone] = STATUS[status] ?? [status, 'neutral' as Tone]
  return <Badge tone={tone}>{label}</Badge>
}

type FieldProps = { label?: string; hint?: string; error?: string; required?: boolean; children: ReactNode; className?: string }
export function Field({ label, hint, error, required, children, className }: FieldProps) {
  return (
    <label className={cx('flex flex-col gap-1.5', className)}>
      {label && (
        <span className="text-label font-medium text-text-primary">
          {label} {required && <span className="text-danger">*</span>}
        </span>
      )}
      {children}
      {error ? <span className="text-caption text-danger">{error}</span> : hint && <span className="text-caption text-text-muted">{hint}</span>}
    </label>
  )
}

const inputBase = 'h-10 w-full rounded-lg border border-border bg-surface px-3 text-table text-text-primary placeholder:text-text-muted transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-surface-secondary disabled:text-text-muted'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { prefix?: string; icon?: string }>(function Input(
  { className, prefix, icon, ...rest }, ref,
) {
  if (!prefix && !icon) return <input ref={ref} className={cx(inputBase, className)} {...rest} />
  return (
    <div className="relative">
      {icon && <Icon name={icon} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-text-muted" />}
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-table text-text-muted">{prefix}</span>}
      <input ref={ref} className={cx(inputBase, icon ? 'pl-9' : 'pl-7', className)} {...rest} />
    </div>
  )
})

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select className={cx(inputBase, 'appearance-none pr-8', className)} {...rest}>{children}</select>
      <Icon name="expand_more" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[18px] text-text-muted" />
    </div>
  )
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(inputBase, 'h-auto min-h-20 py-2', className)} {...rest} />
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="inline-flex items-center gap-2 text-table">
      <span className={cx('relative h-5 w-9 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-surface-variant')}>
        <span className={cx('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
      </span>
      {label}
    </button>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex items-center gap-1 self-start rounded-lg bg-surface-secondary p-1">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)}
          className={cx('rounded-md px-3 py-1 text-label transition-colors', value === o.value ? 'bg-surface font-semibold text-text-primary shadow-sm' : 'text-text-secondary hover:text-text-primary')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; icon?: string; count?: number }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((t) => (
        <button key={t.value} type="button" onClick={() => onChange(t.value)}
          className={cx('-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-table whitespace-nowrap transition-colors',
            value === t.value ? 'border-primary font-semibold text-primary' : 'border-transparent text-text-secondary hover:text-text-primary')}>
          {t.icon && <Icon name={t.icon} />}
          {t.label}
          {t.count !== undefined && t.count > 0 && <span className="rounded-full bg-warning-soft px-1.5 text-caption font-bold text-warning">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Kpi({ label, value, icon, foot, tone = 'primary', valueClass }: { label: string; value: ReactNode; icon: string; foot?: ReactNode; tone?: Tone; valueClass?: string }) {
  return (
    <Card className="flex flex-col justify-between">
      <div className="flex items-start justify-between">
        <span className="text-label font-medium tracking-wide text-text-secondary uppercase">{label}</span>
        <div className={cx('flex h-8 w-8 items-center justify-center rounded-lg', tones[tone])}><Icon name={icon} /></div>
      </div>
      <div className="mt-3">
        <div className={cx('num text-kpi font-semibold tracking-tight', valueClass)}>{value}</div>
        {foot && <div className="mt-2 flex flex-wrap items-center gap-1.5 text-caption text-text-muted">{foot}</div>}
      </div>
    </Card>
  )
}

export function Delta({ value, suffix = 'önceki döneme göre' }: { value: number | null; suffix?: string }) {
  if (value === null) return <span className="text-caption text-text-muted">Karşılaştırma yok</span>
  const up = value >= 0
  return (
    <>
      <Badge tone={up ? 'success' : 'danger'} icon={up ? 'trending_up' : 'trending_down'}>
        {up ? '+' : '−'}%{Math.abs(value).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}
      </Badge>
      <span className="text-caption text-text-muted">{suffix}</span>
    </>
  )
}

export function EmptyState({ icon, title, description, action }: { icon: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon name={icon} className="text-[24px]" /></div>
      <h3 className="text-card font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-md text-table text-text-secondary">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton', className ?? 'h-4 w-full')} />
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4">{Array.from({ length: cols }).map((__, j) => <Skeleton key={j} className="h-4 flex-1" />)}</div>
      ))}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = error as { message?: string; reference?: string }
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-soft text-danger"><Icon name="error" /></div>
      <p className="text-table text-text-secondary">{e?.message ?? 'İşlem şu anda tamamlanamadı. Lütfen tekrar deneyin.'}</p>
      {e?.reference && <p className="text-caption text-text-muted">Destek referansı: {e.reference}</p>}
      {onRetry && <Button size="sm" icon="refresh" onClick={onRetry}>Tekrar dene</Button>}
    </div>
  )
}

/** Tablo: hafif ayırıcılar, gri başlık (Stitch). */
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return <div className="overflow-x-auto"><table className={cx('w-full border-collapse text-left text-table', className)}>{children}</table></div>
}
export function Th({ children, className, align }: { children?: ReactNode; className?: string; align?: 'right' | 'center' }) {
  return <th className={cx('bg-surface-secondary px-4 py-2.5 text-label font-semibold text-text-secondary uppercase whitespace-nowrap', align === 'right' && 'text-right', align === 'center' && 'text-center', className)}>{children}</th>
}
export function Td({ children, className, align }: { children?: ReactNode; className?: string; align?: 'right' | 'center' }) {
  return <td className={cx('border-t border-border/70 px-4 py-3 align-middle', align === 'right' && 'text-right', align === 'center' && 'text-center', className)}>{children}</td>
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const palette = ['bg-primary-soft text-primary', 'bg-success-soft text-success', 'bg-warning-soft text-warning', 'bg-info-soft text-info']
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length
  return (
    <div className={cx('flex shrink-0 items-center justify-center rounded-full font-semibold', palette[idx], className ?? 'h-8 w-8 text-label')}>
      {name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toLocaleUpperCase('tr-TR')).join('')}
    </div>
  )
}

/** Ürün görseli yoksa kategoriye göre renkli yer tutucu. */
export function ProductThumb({ name, imageUrl, className }: { name: string; imageUrl?: string | null; className?: string }) {
  if (imageUrl) return <img src={imageUrl} alt="" className={cx('rounded-lg object-cover', className ?? 'h-10 w-10')} />
  const hues = ['from-slate-100 to-slate-200 text-slate-500', 'from-blue-50 to-blue-100 text-blue-500', 'from-amber-50 to-amber-100 text-amber-600',
    'from-emerald-50 to-emerald-100 text-emerald-600', 'from-rose-50 to-rose-100 text-rose-500', 'from-violet-50 to-violet-100 text-violet-500']
  const idx = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % hues.length
  return (
    <div className={cx('flex items-center justify-center rounded-lg bg-gradient-to-br font-semibold', hues[idx], className ?? 'h-10 w-10 text-label')}>
      {name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toLocaleUpperCase('tr-TR')).join('')}
    </div>
  )
}
