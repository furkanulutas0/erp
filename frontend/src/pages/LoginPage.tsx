import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../lib/auth'
import { Button, Field, Icon, Input } from '../components/ui'

export function LoginPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState<Record<string, string>>({ email: '', password: '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (user) return <Navigate to="/" replace />

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      if (mode === 'login') await login(form.email, form.password)
      else await register(form)
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally { setBusy(false) }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary"><Icon name="storefront" /></div>
          <span className="text-card font-semibold">İşletme Yönetim Sistemi</span>
        </div>
        <div className="relative z-10 max-w-md">
          <h1 className="text-[34px] leading-[42px] font-semibold tracking-tight">Butiğinizi tek ekrandan yönetin.</h1>
          <p className="mt-4 text-body text-slate-300">Stok, satış, kasa, banka ve POS — gün sonunda rakamlarınız sistemde kapanır.</p>
          <ul className="mt-8 space-y-3 text-table text-slate-300">
            {['Beden × renk varyantlı ürün ve stok takibi', 'Tablet için hızlı kasa ekranı', 'Kasa, POS ve banka bakiyeleri tek bakışta'].map((t) => (
              <li key={t} className="flex items-center gap-2.5"><Icon name="check_circle" className="text-[18px] text-primary" fill />{t}</li>
            ))}
          </ul>
        </div>
        <p className="relative z-10 text-caption text-slate-500">Simple enough for daily use. Powerful enough to run a business.</p>
        <div className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-primary/30 blur-3xl" />
        <div className="absolute top-1/3 -right-10 h-56 w-56 rounded-full bg-info/20 blur-3xl" />
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div>
            <h2 className="text-page font-semibold">{mode === 'login' ? 'Giriş yap' : 'Butiğinizi oluşturun'}</h2>
            <p className="mt-1 text-table text-text-secondary">
              {mode === 'login' ? 'Hesabınıza e-posta ve şifrenizle giriş yapın.' : 'Birkaç dakikada kurulumu tamamlayın.'}
            </p>
          </div>
          {mode === 'register' && (
            <>
              <Field label="İşletme adı" required><Input value={form.businessName ?? ''} onChange={set('businessName')} placeholder="Moda Mağazacılık" required /></Field>
              <Field label="Mağaza adı" hint="v1’de bir mağaza; daha sonra değiştirebilirsiniz."><Input value={form.storeName ?? ''} onChange={set('storeName')} placeholder="Nişantaşı Mağazası" /></Field>
              <Field label="Ad soyad" required><Input value={form.ownerName ?? ''} onChange={set('ownerName')} required /></Field>
            </>
          )}
          <Field label="E-posta" required><Input type="email" autoComplete="email" value={form.email} onChange={set('email')} required /></Field>
          <Field label="Şifre" required hint={mode === 'register' ? 'En az 8 karakter' : undefined}>
            <Input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} required minLength={mode === 'register' ? 8 : undefined} />
          </Field>
          {error && <div className="flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2 text-table text-danger"><Icon name="error" />{error}</div>}
          <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>{mode === 'login' ? 'Giriş yap' : 'Hesap oluştur'}</Button>
          <p className="text-center text-table text-text-secondary">
            {mode === 'login'
              ? <>Hesabınız yok mu? <Link to="/kayit" className="font-semibold text-primary">Butiğinizi oluşturun</Link></>
              : <>Zaten hesabınız var mı? <Link to="/giris" className="font-semibold text-primary">Giriş yapın</Link></>}
          </p>
          {mode === 'login' && import.meta.env.DEV && (
            <div className="rounded-lg border border-dashed border-border p-3 text-caption text-text-secondary">
              <div className="mb-1 font-semibold text-text-primary">Demo hesaplar (yerel geliştirme)</div>
              {[['owner@demo.butik', 'İşletme sahibi'], ['mudur@demo.butik', 'Mağaza müdürü · PIN 1234'], ['kasiyer@demo.butik', 'Kasiyer']].map(([e, r]) => (
                <button key={e} type="button" className="block w-full rounded px-1 py-0.5 text-left hover:bg-surface-secondary"
                  onClick={() => setForm({ email: e, password: 'demo1234' })}>{e} — {r}</button>
              ))}
              <div className="mt-1 text-text-muted">Şifre: demo1234</div>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
