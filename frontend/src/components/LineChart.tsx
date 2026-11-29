import { useMemo, useState } from 'react'
import { tl, tl0 } from '../lib/format'

type Point = { label: string; value: number | null; previous: number }

/** Sade çizgi grafik: güncel dönem dolu çizgi, önceki dönem kesikli. Hover ile detay. */
export function LineChart({ data, height = 220 }: { data: Point[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 720, H = height, padL = 48, padR = 12, padT = 12, padB = 26
  const { max, ticks } = useMemo(() => {
    const m = Math.max(1, ...data.map((d) => Math.max(d.value ?? 0, d.previous ?? 0)))
    const step = niceStep(m / 4)
    const top = Math.ceil(m / step) * step
    return { max: top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) }
  }, [data])
  const x = (i: number) => padL + (data.length <= 1 ? 0 : (i * (W - padL - padR)) / (data.length - 1))
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / max)
  const path = (vals: (number | null)[]) => vals.reduce<string>((acc, v, i) => (v === null ? acc : `${acc}${acc ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`), '')
  const cur = data.map((d) => (d.value === null ? null : Number(d.value)))
  const prev = data.map((d) => Number(d.previous ?? 0))
  const lastIdx = cur.reduce<number>((a, v, i) => (v !== null ? i : a), -1)
  const area = lastIdx >= 0 ? `${path(cur)}L${x(lastIdx)},${y(0)}L${x(0)},${y(0)}Z` : ''
  const labelEvery = Math.ceil(data.length / 8)

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Satış performansı grafiği"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
          const px = ((e.clientX - r.left) / r.width) * W
          const i = Math.round(((px - padL) / (W - padL - padR)) * (data.length - 1))
          setHover(Math.max(0, Math.min(data.length - 1, i)))
        }}>
        <defs>
          <linearGradient id="lc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeDasharray={t === 0 ? undefined : '3 4'} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{shortTl(t)}</text>
          </g>
        ))}
        {data.map((d, i) => i % labelEvery === 0 || i === data.length - 1 ? (
          <text key={d.label} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill={hover === i ? '#0f172a' : '#94a3b8'}>{d.label}</text>
        ) : null)}
        <path d={path(prev)} fill="none" stroke="#b7c8e1" strokeWidth="2" strokeDasharray="5 5" />
        {area && <path d={area} fill="url(#lc-fill)" />}
        <path d={path(cur)} fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={H - padB} stroke="#cbd5e1" />
            {cur[hover] !== null && <circle cx={x(hover)} cy={y(cur[hover]!)} r="4.5" fill="#fff" stroke="#2563eb" strokeWidth="2.5" />}
            <circle cx={x(hover)} cy={y(prev[hover]!)} r="3.5" fill="#fff" stroke="#b7c8e1" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-1 rounded-lg bg-slate-900 px-3 py-2 text-caption text-white shadow-lg"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${x(hover) / W > 0.7 ? '-105%' : '8px'})` }}>
          <div className="font-semibold">{data[hover]!.label}</div>
          <div className="num mt-0.5">Bu dönem: {cur[hover] === null ? '—' : tl(cur[hover])}</div>
          <div className="num text-slate-300">Önceki: {tl(prev[hover])}</div>
        </div>
      )}
      <div className="mt-2 flex items-center gap-4 text-caption text-text-secondary">
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-primary" />Bu dönem</span>
        <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 border-t-2 border-dashed border-tertiary" />Önceki dönem</span>
      </div>
    </div>
  )
}

function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))))
  const f = raw / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p
}
function shortTl(v: number) {
  if (v >= 1_000_000) return `₺${(v / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}M`
  if (v >= 1000) return `₺${(v / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}B`
  return tl0(v)
}
