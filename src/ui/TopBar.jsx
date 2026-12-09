import { useStore } from '../store.js'
import { useMemo, useState } from 'react'
import { registry } from '../scene/registry.js'
import { useT } from './kit.jsx'
import { solveFurnace } from '../sim/furnace.js'

export default function TopBar() {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const setLang = useStore((s) => s.setLang)
  const flowOn = useStore((s) => s.flowOn)
  const labelsOn = useStore((s) => s.labelsOn)
  const toggle = useStore((s) => s.toggle)
  const clear = useStore((s) => s.clear)
  const furnP = useStore((s) => s.params['F-201'])
  const k = useMemo(() => solveFurnace(furnP ?? { fired: 51.7, feed: 40 }), [furnP])
  const selected = useStore((s) => s.selected)
  const [busy, setBusy] = useState(false)
  const shoot = async () => {
    if (!registry.snapshot || busy) return
    setBusy(true)
    try {
      const blob = await registry.snapshot({ long: 3840 })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `TPC-VCM-PVC-digital-twin-${selected ?? 'overview'}.png`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    } catch (e) { console.warn(e) } finally { setBusy(false) }
  }
  const vcm = k.vcm * 3.6
  return (
    <header className="topbar">
      <div className="brand panel">
        <div className="logo" aria-hidden>
          <svg viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="#e5762d" /><circle cx="15" cy="24" r="8" fill="#f6f3ec" /><rect x="24" y="7" width="6" height="25" rx="3" fill="#f6f3ec" /></svg>
        </div>
        <div className="brand-text">
          <div className="brand-name">
            <span className="bn-full">TPC VCM/PVC Process Digital Twin <span className="v">Prototype</span></span>
            <span className="bn-short">TPC VCM/PVC <span className="v">Twin</span></span>
          </div>
          <div className="brand-sub">
            <span className="bn-full">Prepared for SCG EIP 2027 Interview · by Jetnipit</span>
            <span className="bn-short">SCG EIP 2027 · Jetnipit</span>
          </div>
        </div>
      </div>
      <div className="kpis panel">
        <div className="tk"><span>{t('VCM make', 'ผลิต VCM')}</span><b>{vcm.toFixed(1)}<small> t/h</small></b></div>
        <div className="tk"><span>{t('PVC (≈)', 'PVC (≈)')}</span><b>{(vcm * 0.96).toFixed(1)}<small> t/h</small></b></div>
        <div className="tk"><span>{t('Cracker COT', 'อุณหภูมิออกเตา')}</span><b>{k.COT.toFixed(0)}<small> °C</small></b></div>
        <div className="tk"><span>{t('Conversion', 'การแปลงผัน')}</span><b>{(k.X * 100).toFixed(1)}<small> %</small></b></div>
      </div>
      <div className="tools panel">
        <button className={`chip ${flowOn ? 'on' : ''}`} onClick={() => toggle('flowOn')} title={t('Animated flow in pipes', 'แสดงทิศการไหลในท่อ')}>
          <span className="ico">⇢</span><span className="lbl">{t('Flow', 'การไหล')}</span>
        </button>
        <button className={`chip tags ${labelsOn ? 'on' : ''}`} onClick={() => toggle('labelsOn')}>
          <span className="ico">◉</span><span className="lbl">{t('Tags', 'ป้าย')}</span>
        </button>
        <button className={`chip ${busy ? 'busy' : ''}`} onClick={shoot} title={t('Render a sharp 4K image of this view', 'เรนเดอร์ภาพคมชัด 4K ของมุมนี้')}>
          <span className="ico">◎</span><span className="lbl">{busy ? t('Rendering…', 'กำลังเรนเดอร์…') : t('Render 4K', 'เรนเดอร์ 4K')}</span>
        </button>
        <button className="chip" onClick={clear} title={t('Overview', 'ภาพรวม')}><span className="ico">⌂</span><span className="lbl">{t('Overview', 'ภาพรวม')}</span></button>
        <div className="lang">
          <button className={lang === 'th' ? 'on' : ''} onClick={() => setLang('th')}>TH</button>
          <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>EN</button>
        </div>
      </div>
    </header>
  )
}
