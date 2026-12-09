// Small UI kit: sliders, KPI tiles, pills, segmented control, SVG mini-charts.
import { useStore } from '../store.js'

export const useT = () => {
  const lang = useStore((s) => s.lang)
  return (en, th) => (lang === 'th' ? th ?? en : en)
}

export function Slider({ label, value, min, max, step = 0.1, unit, onChange, fmt = (v) => v.toFixed(1), hint, zone }) {
  const p = ((value - min) / (max - min)) * 100
  const z = zone ? [((zone[0] - min) / (max - min)) * 100, ((zone[1] - min) / (max - min)) * 100] : null
  return (
    <label className="slider">
      <div className="slider-top">
        <span className="slider-label">{label}</span>
        <span className="slider-val">{fmt(value)}<small>{unit}</small></span>
      </div>
      <div className="slider-track">
        {z && <span className="slider-zone" style={{ left: `${z[0]}%`, width: `${z[1] - z[0]}%` }} />}
        <input type="range" min={min} max={max} step={step} value={value} style={{ '--p': `${p}%` }} onChange={(e) => onChange(parseFloat(e.target.value))} />
      </div>
      {hint && <div className="slider-hint">{hint}</div>}
    </label>
  )
}

export function Kpi({ label, value, unit, tone, sub }) {
  return (
    <div className={`kpi ${tone ?? ''}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}<small>{unit}</small></div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  )
}

export function Pill({ tone = 'ok', children }) {
  return <span className={`pill ${tone}`}>{children}</span>
}

export function Segmented({ options, value, onChange }) {
  return (
    <div className="seg">
      {options.map(([v, l]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  )
}

export function Toggle({ on, onChange, label }) {
  return (
    <button className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)}>
      <span className="toggle-knob" />
      {label}
    </button>
  )
}

export function Section({ title, children, right }) {
  return (
    <section className="sec">
      <header className="sec-h"><h4>{title}</h4>{right}</header>
      {children}
    </section>
  )
}

// Line chart: series = [{ points:[[x,y]...], color, label, dash }]
export function LineChart({ series, xLabel, yLabel, xDomain, yDomain, height = 150, marker, bands = [] }) {
  const W = 330, H = height, padL = 36, padR = 10, padT = 10, padB = 26
  const allX = series.flatMap((s) => s.points.map((p) => p[0]))
  const allY = series.flatMap((s) => s.points.map((p) => p[1]))
  const [x0, x1] = xDomain ?? [Math.min(...allX), Math.max(...allX)]
  let [y0, y1] = yDomain ?? [Math.min(...allY), Math.max(...allY)]
  if (y1 - y0 < 1e-6) { y0 -= 1; y1 += 1 }
  const sx = (x) => padL + ((x - x0) / (x1 - x0)) * (W - padL - padR)
  const sy = (y) => H - padB - ((y - y0) / (y1 - y0)) * (H - padT - padB)
  const ticks = (a, b, n = 4) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
  const nf = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1))
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      {bands.map((b, i) => (
        <rect key={i} x={padL} width={W - padL - padR} y={sy(Math.min(b.to, y1))} height={Math.max(0, sy(Math.max(b.from, y0)) - sy(Math.min(b.to, y1)))} fill={b.color} />
      ))}
      {ticks(y0, y1).map((t, i) => (
        <g key={i}>
          <line x1={padL} x2={W - padR} y1={sy(t)} y2={sy(t)} className="grid" />
          <text x={padL - 6} y={sy(t) + 3} className="tick" textAnchor="end">{nf(t)}</text>
        </g>
      ))}
      {ticks(x0, x1).map((t, i) => (
        <text key={i} x={sx(t)} y={H - padB + 14} className="tick" textAnchor="middle">{nf(t)}</text>
      ))}
      {series.map((s, i) => (
        <path key={i} d={s.points.map((p, k) => `${k ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join('')} fill="none" stroke={s.color} strokeWidth={s.width ?? 2.2} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {marker && (
        <g>
          <line x1={sx(marker[0])} x2={sx(marker[0])} y1={padT} y2={H - padB} className="mark-line" />
          <circle cx={sx(marker[0])} cy={sy(marker[1])} r={5} className="mark" />
        </g>
      )}
      {xLabel && <text x={W - padR} y={H - 2} className="axis" textAnchor="end">{xLabel}</text>}
      {yLabel && <text x={padL} y={padT - 1} className="axis" textAnchor="start" dy="-1">{yLabel}</text>}
    </svg>
  )
}

export function Meter({ value, max = 1, zones = [[0.85, 'warn'], [1, 'bad']], label, fmt = (v) => `${(v * 100).toFixed(0)}%` }) {
  const p = Math.min(1, value / max) * 100
  let tone = 'ok'
  for (const [z, t] of zones) if (value >= z) tone = t
  return (
    <div className="meter">
      <div className="meter-top"><span>{label}</span><b className={tone}>{fmt(value)}</b></div>
      <div className="meter-bar">
        {zones.map(([z, t], i) => <span key={i} className={`meter-tick ${t}`} style={{ left: `${(z / max) * 100}%` }} />)}
        <span className={`meter-fill ${tone}`} style={{ width: `${p}%` }} />
      </div>
    </div>
  )
}

export const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : '—')
export const f0 = (v) => (Number.isFinite(v) ? v.toFixed(0) : '—')
export const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : '—')
export const fk = (v) => (Number.isFinite(v) ? (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(0) + 'k' : v.toFixed(0)) : '—')
