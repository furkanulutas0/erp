import { Link, useLocation } from 'react-router'
import { Button, Card, Icon } from '../components/ui'
import { ALL_ITEMS } from '../layout/nav'

export function ForbiddenPage() {
  return (
    <Card className="mx-auto mt-10 max-w-lg text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-warning-soft text-warning"><Icon name="lock" className="text-[24px]" /></div>
      <h1 className="text-section font-semibold">Bu işlemi gerçekleştirmek için yetkiniz bulunmuyor.</h1>
      <p className="mt-2 text-table text-text-secondary">Erişim gerekiyorsa işletme sahibinden rolünüze yetki eklemesini isteyin.</p>
      <Link to="/"><Button variant="primary" className="mt-5" icon="home">Ana sayfaya dön</Button></Link>
    </Card>
  )
}

export function NotFoundPage() {
  return (
    <Card className="mx-auto mt-10 max-w-lg text-center">
      <h1 className="text-section font-semibold">Sayfa bulunamadı</h1>
      <Link to="/"><Button variant="primary" className="mt-5" icon="home">Ana sayfaya dön</Button></Link>
    </Card>
  )
}

const ROADMAP: Record<string, string> = {
  S6: 'Müşteri kartı, müşteri carisi, veresiye ve tahsilat, iade ve değişim, onay akışları',
  S7: 'Tedarikçi, satınalma siparişi, mal kabul, alış faturası, alış iadesi',
  S8: 'Çek/senet, vade takvimi, giderler ve tekrarlayan gider',
  S9: 'Sadakat puanı, hediye çeki, doğum günü indirimi, müşteri API’si',
  S11: 'Online kanallar ve siparişler, stok rezervi, raporlar',
}

export function ComingSoonPage() {
  const { pathname } = useLocation()
  const item = ALL_ITEMS.find((i) => i.to === pathname)
  return (
    <Card className="mx-auto mt-10 max-w-xl text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon name={item?.icon ?? 'construction'} className="text-[24px]" /></div>
      <h1 className="text-section font-semibold">{item?.label ?? 'Modül'} yakında</h1>
      <p className="mt-2 text-table text-text-secondary">
        Bu modül geliştirme planında <strong>{item?.soon}</strong> sprintinde yer alıyor
        {item?.soon && ROADMAP[item.soon] ? `: ${ROADMAP[item.soon]}.` : '.'}
      </p>
      <Link to="/"><Button className="mt-5" icon="arrow_back">Dashboard’a dön</Button></Link>
    </Card>
  )
}
