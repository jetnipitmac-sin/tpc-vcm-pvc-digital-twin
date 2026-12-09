// Unit panel: a compact header + always-visible live readout, then three tabs
// (Controls / Results / Info). Desktop = side card that can be collapsed;
// phone = draggable bottom sheet (peek → half → full) so the cut-away stays in view.
import { useEffect, useMemo, useRef, useState } from 'react'
import { UNIT_BY_ID, AREAS, HX_PRESETS, FLUIDS, COLUMN_PRESETS } from '../data/plant.js'
import { useStore, tr } from '../store.js'
import { Slider, Kpi, Pill, Segmented, Toggle, LineChart, Meter, useT, f0, f1, f2, fk } from './kit.jsx'
import { solveHX, HX_GEOM } from '../sim/hx.js'
import { solveTrays } from '../sim/column.js'
import { solveFurnace, FURN } from '../sim/furnace.js'
import { COLD, HOT } from '../scene/materials.js'
import { registry } from '../scene/registry.js'
import { useIsMobile } from './useMobile.js'

const SHEETS = ['peek', 'half', 'full']

export default function UnitPanel() {
  const selected = useStore((s) => s.selected)
  if (!selected) return null
  return <Panel key={selected} u={UNIT_BY_ID[selected]} />
}

function Panel({ u }) {
  const lang = useStore((s) => s.lang)
  const clear = useStore((s) => s.clear)
  const sheet = useStore((s) => s.sheet)
  const setSheet = useStore((s) => s.setSheet)
  const panelMin = useStore((s) => s.panelMin)
  const mobile = useIsMobile()
  const t = useT()
  const ref = useRef()
  const area = AREAS[u.area]
  const Body = { hx: HXPanel, column: ColumnPanel, reactor: ReactorPanel, furnace: FurnacePanel }[u.cut] ?? InfoPanel

  // publish the screen area we cover so the 3D view can re-centre the unit
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const r = el.getBoundingClientRect()
      registry.inset = mobile ? { right: 0, bottom: Math.max(0, window.innerHeight - r.top) } : { right: Math.max(0, window.innerWidth - r.left), bottom: 0 }
    }
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener('resize', update)
    update()
    return () => { ro.disconnect(); window.removeEventListener('resize', update); registry.inset = { right: 0, bottom: 0 } }
  }, [mobile])

  // drag handle for the phone sheet
  const drag = useRef(null)
  const onDown = (e) => {
    if (!mobile || e.target.closest('button')) return
    drag.current = { y: e.clientY, h: ref.current.getBoundingClientRect().height, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e) => {
    const d = drag.current
    if (!d) return
    const dy = e.clientY - d.y
    if (Math.abs(dy) > 6) d.moved = true
    if (d.moved) {
      ref.current.style.transition = 'none'
      ref.current.style.height = `${Math.max(120, Math.min(window.innerHeight - 70, d.h - dy))}px`
    }
  }
  const onUp = (e) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const el = ref.current
    el.style.transition = ''
    el.style.height = ''
    const i = SHEETS.indexOf(sheet)
    const dy = e.clientY - d.y
    if (!d.moved) setSheet(sheet === 'peek' ? 'half' : 'peek')
    else if (dy < -40) setSheet(SHEETS[Math.min(2, i + (dy < -260 ? 2 : 1))])
    else if (dy > 40) setSheet(SHEETS[Math.max(0, i - (dy > 260 ? 2 : 1))])
  }

  const cls = mobile ? `sheet sheet-${sheet}` : `side ${panelMin ? 'is-min' : ''}`
  return (
    <aside ref={ref} className={`unitpanel panel ${cls}`}>
      <div className="up-top" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {mobile && <div className="grab"><span /></div>}
        <header className="up-head">
          <div className="up-title">
            <div className="up-tag" style={{ '--c': area.color }}>
              <span className="dot" />{u.id} · {tr(area, lang)}{u.cut && <em className="live">{t('LIVE', 'สด')}</em>}
            </div>
            <h2>{tr(u.name, lang)}</h2>
          </div>
          {!mobile && (
            <button className="x" onClick={() => useStore.setState({ panelMin: !panelMin })} title={panelMin ? t('Expand', 'ขยาย') : t('Collapse', 'ย่อ')} aria-label={panelMin ? 'expand' : 'collapse'}>
              {panelMin ? '▾' : '▴'}
            </button>
          )}
          <button className="x" onClick={clear} aria-label="close">✕</button>
        </header>
      </div>
      <Body u={u} />
    </aside>
  )
}

// readout row + tab bar + active tab body
function PanelFrame({ readout, banner, controls, results, about }) {
  const t = useT()
  const tab = useStore((s) => s.tab)
  const setTab = useStore((s) => s.setTab)
  const sheet = useStore((s) => s.sheet)
  const setSheet = useStore((s) => s.setSheet)
  const mobile = useIsMobile()
  const pick = (k) => { setTab(k); if (mobile && sheet === 'peek') setSheet('half') }
  return (
    <>
      {readout && (
        <div className="readout" onClick={() => mobile && sheet === 'peek' && setSheet('half')}>
          {readout.map(([label, value, unit, tone]) => (
            <div className={`ro ${tone ?? ''}`} key={label}><span>{label}</span><b>{value}<small>{unit}</small></b></div>
          ))}
        </div>
      )}
      {banner}
      <nav className="tabs" role="tablist">
        {[['controls', t('Controls', 'ปรับค่า')], ['results', t('Results', 'ผลลัพธ์')], ['about', t('Info', 'ข้อมูล')]].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => pick(k)}>{l}</button>
        ))}
      </nav>
      <div className="up-body">{tab === 'controls' ? controls : tab === 'results' ? results : about}</div>
    </>
  )
}

function About({ u, notes }) {
  const lang = useStore((s) => s.lang)
  return (
    <>
      <p className="up-blurb">{tr(u.blurb, lang)}</p>
      {u.specs?.length > 0 && <div className="specs">{u.specs.map(([k, v]) => <span key={k}><em>{k}</em>{v}</span>)}</div>}
      {notes && <div className="cfd-note">{notes}</div>}
    </>
  )
}

function useParams(u) {
  const params = useStore((s) => s.params[u.id]) ?? useStore.getState().getParams(u.id)
  const setParam = useStore((s) => s.setParam)
  const reset = useStore((s) => s.resetParams)
  return [params, (k, v) => setParam(u.id, k, v), () => reset(u.id)]
}

function ResetRow({ onReset }) {
  const t = useT()
  return <div className="reset-row"><button className="link" onClick={onReset}>↺ {t('Reset to design', 'กลับค่าออกแบบ')}</button></div>
}

function InfoPanel({ u }) {
  const t = useT()
  return (
    <div className="up-body">
      <About u={u} />
      <div className="up-note">{t('Units with an orange dot (exchangers, columns, the cracker, PVC reactors) open a live cut-away.', 'อุปกรณ์ที่มีจุดสีส้ม (เครื่องแลกเปลี่ยนความร้อน หอกลั่น เตาแตกตัว ปฏิกรณ์ PVC) เปิดดูแบบผ่าครึ่งพร้อมแบบจำลองได้')}</div>
    </div>
  )
}

// --------------------------------------------------------------------------------------------
function HXPanel({ u }) {
  const t = useT()
  const lang = useStore((s) => s.lang)
  const [p, set, reset] = useParams(u)
  const contour = useStore((s) => s.contour)
  const setContour = useStore((s) => s.setContour)
  const cfd = useStore((s) => s.live[u.id]?.cfd)
  const preset = HX_PRESETS[u.preset]
  const r = useMemo(() => solveHX(p, preset), [p, preset])
  const hot = FLUIDS[preset.shell], cold = FLUIDS[preset.tube]
  const d = preset.defaults
  const warnText = {
    lowShellVel: t('Shell velocity < 0.3 m/s — fouling risk', 'ความเร็วด้านเปลือก < 0.3 m/s เสี่ยงตะกรัน'),
    lowTubeVel: t('CW tube velocity < 0.9 m/s — fouling risk', 'ความเร็วน้ำในท่อ < 0.9 m/s เสี่ยงตะกรัน'),
    highShellDP: t('Shell ΔP above 0.7 bar', 'ความดันลดด้านเปลือกเกิน 0.7 bar'),
    cwHot: t('CW return > 45 °C — scaling', 'น้ำหล่อเย็นกลับ > 45 °C เกิดตะกรันง่าย'),
    tightBaffle: t('Baffle spacing < 0.2 Dₛ (TEMA minimum)', 'ระยะ baffle < 0.2 Dₛ (ต่ำกว่าขั้นต่ำ TEMA)'),
  }
  const prof = r.profile
  return (
    <PanelFrame
      readout={[[t('Duty', 'ภาระ'), f2(r.Q / 1e6), ' MW', 'accent'], [t('Hot out', 'ร้อนออก'), f1(r.tShellOut), ' °C', 'hot'], [t('Cold out', 'เย็นออก'), f1(r.tTubeOut), ' °C', 'cold']]}
      banner={r.warnings.length > 0 && <div className="warns">{r.warnings.slice(0, 2).map((w) => <Pill key={w} tone="warn">{warnText[w]}</Pill>)}</div>}
      controls={
        <>
          <Slider label={`${tr(hot.name, lang)} · ${t('shell flow', 'อัตราไหลด้านเปลือก')}`} unit=" kg/s" value={p.mShell} min={d.mShell * 0.3} max={d.mShell * 1.6} step={0.5} onChange={(v) => set('mShell', v)} zone={[d.mShell * 0.8, d.mShell * 1.2]} />
          <Slider label={`${tr(cold.name, lang)} · ${t('tube flow', 'อัตราไหลในท่อ')}`} unit=" kg/s" value={p.mTube} min={d.mTube * 0.3} max={d.mTube * 1.8} step={0.5} onChange={(v) => set('mTube', v)} zone={[d.mTube * 0.8, d.mTube * 1.3]} />
          <div className="grid2">
            <Slider label={t('Hot inlet', 'ร้อนเข้า')} unit=" °C" value={p.tShellIn} min={d.tShellIn - 30} max={d.tShellIn + 30} step={0.5} onChange={(v) => set('tShellIn', v)} />
            <Slider label={t('Cold inlet', 'เย็นเข้า')} unit=" °C" value={p.tTubeIn} min={d.tTubeIn - 10} max={d.tTubeIn + 12} step={0.5} onChange={(v) => set('tTubeIn', v)} />
          </div>
          <Slider label={t('Baffle spacing', 'ระยะห่างแผ่นกั้น (baffle)')} unit=" m" value={p.baffle} min={0.16} max={0.8} step={0.02} fmt={(v) => v.toFixed(2)} onChange={(v) => set('baffle', v)} zone={[0.3 * HX_GEOM.Ds, 0.6 * HX_GEOM.Ds]} hint={t(`${r.Nb} baffles · CFD mesh rebuilds live`, `${r.Nb} แผ่น · เมช CFD สร้างใหม่ทันที`)} />
          <Slider label={t('Fouling factor ×', 'ค่าตะกรัน ×')} unit="" value={p.fouling} min={0} max={4} step={0.1} onChange={(v) => set('fouling', v)} />
          <div className="ctl-label">{t('Section-plane colour', 'สีบนระนาบตัด')}</div>
          <Segmented value={contour} onChange={setContour} options={[['temp', t('Temperature', 'อุณหภูมิ')], ['speed', t('Velocity', 'ความเร็ว')], ['off', t('Off', 'ปิด')]]} />
          {contour !== 'off' && (
            <div className={`cbar ${contour}`}>
              <span>{contour === 'temp' ? `${f1(r.tShellOut - 2)} °C` : t('still', 'นิ่ง')}</span><i /><span>{contour === 'temp' ? `${f1(r.Thi)} °C` : t('fast', 'เร็ว')}</span>
            </div>
          )}
          <ResetRow onReset={reset} />
        </>
      }
      results={
        <>
          <div className="kpis3">
            <Kpi label="U" value={f0(r.U)} unit=" W/m²K" />
            <Kpi label={t('Effectiveness ε', 'ประสิทธิผล ε')} value={f2(r.eps)} />
            <Kpi label="NTU" value={f2(r.NTU)} />
            <Kpi label="LMTD" value={f1(r.LMTD)} unit=" K" />
            <Kpi label={t('Area', 'พื้นที่')} value={f0(r.A)} unit=" m²" sub={`${r.Nt} ${t('tubes', 'ท่อ')}`} />
            <Kpi label={t('Shell ΔP', 'ΔP เปลือก')} value={f1(r.dPs / 1000)} unit=" kPa" />
          </div>
          <LineChart height={130} xLabel={t('x along shell (m)', 'ระยะตามเปลือก (m)')} yLabel="°C" series={[{ points: prof.xs.map((x, i) => [x, prof.Th[i]]), color: HOT }, { points: prof.xs.map((x, i) => [x, prof.Tc[i]]), color: COLD }]} />
          <div className="chart-key"><span style={{ '--c': HOT }}>{tr(hot.name, lang)}</span><span style={{ '--c': COLD }}>{tr(cold.name, lang)}</span></div>
          <div className="kpis3">
            <Kpi label={t('Shell Re', 'Re เปลือก')} value={fk(r.ReS)} sub={`u = ${f2(r.us)} m/s`} />
            <Kpi label={t('Tube Re', 'Re ท่อ')} value={fk(r.ReT)} sub={`u = ${f2(r.ut)} m/s`} />
            <Kpi label="hₛ / hₜ" value={`${f0(r.hs)}/${f0(r.ht)}`} sub="W/m²K" />
          </div>
        </>
      }
      about={<About u={u} notes={<>{t('Shell side: 2D lattice-Boltzmann (D2Q9) through a porous tube bundle; the heat sink self-calibrates to the Kern duty. Numbers: Kern (shell), Gnielinski (tube), ε-NTU.', 'ด้านเปลือก: Lattice-Boltzmann 2 มิติ (D2Q9) ผ่านมัดท่อแบบพรุน แหล่งดูดความร้อนปรับให้ตรงกับภาระตามวิธี Kern ตัวเลข: Kern (เปลือก), Gnielinski (ท่อ), ε-NTU')}{cfd && <span className="mono"> · {fk(cfd.rate)} {t('steps/s', 'ขั้น/วินาที')}</span>}</>} />}
    />
  )
}

// --------------------------------------------------------------------------------------------
function ColumnPanel({ u }) {
  const t = useT()
  const [p, set, reset] = useParams(u)
  const preset = COLUMN_PRESETS[u.preset]
  const r = useMemo(() => solveTrays(preset, p), [preset, p])
  const env = useMemo(() => {
    const fl = [], we = []
    for (let k = 0.2; k <= 1.6001; k += 0.05) {
      const s = solveTrays(preset, { ...p, throughput: k })
      fl.push([k * 100, s.flood * 100]); we.push([k * 100, Math.min(250, s.weepRatio * 100)])
    }
    return { fl, we }
  }, [preset, p])
  const tone = { normal: 'ok', weeping: 'warn', entrainment: 'warn', flooding: 'bad' }[r.status]
  const short = { normal: t('Stable', 'ปกติ'), weeping: 'Weeping', entrainment: 'Entrain.', flooding: 'Flooding' }[r.status]
  const label = { normal: '', weeping: t('Weeping — vapour too low, liquid drains through holes', 'Weeping — ไอน้อยเกิน ของเหลวรั่วผ่านรูถาด'), entrainment: t('Entrainment — droplets carried to the tray above', 'Entrainment — ละอองถูกพาขึ้นถาดบน'), flooding: t('Flooding — froth/downcomer fills the tray spacing', 'Flooding — ฟองหรือท่อลงเต็มระยะถาด') }[r.status]
  const ft = r.flood > 0.92 ? 'bad' : r.flood > 0.82 ? 'warn' : 'ok'
  return (
    <PanelFrame
      readout={[[t('Flood', 'การท่วม'), f0(r.flood * 100), ' %', ft], [t('Tray ΔP', 'ΔP/ถาด'), f0(r.dP), ' Pa'], [t('Status', 'สถานะ'), short, '', tone]]}
      banner={r.status !== 'normal' && <div className="warns"><Pill tone={tone}>{label}</Pill></div>}
      controls={
        <>
          <Slider label={t('Throughput (% design)', 'กำลังการผลิต (% ออกแบบ)')} unit=" %" value={p.throughput * 100} min={20} max={160} step={1} fmt={(v) => v.toFixed(0)} onChange={(v) => set('throughput', v / 100)} zone={[60, 105]} hint={`${preset.product} ${f1(r.Dist * 3.6)} t/h`} />
          <Slider label={t('Reflux ratio R', 'อัตราส่วนรีฟลักซ์ R')} unit="" value={p.R} min={preset.Rrange[0]} max={preset.Rrange[1]} step={0.05} fmt={(v) => v.toFixed(2)} onChange={(v) => set('R', v)} />
          <Slider label={t('Top pressure', 'ความดันยอดหอ')} unit=" bar" value={p.P} min={preset.Prange[0]} max={preset.Prange[1]} step={0.1} onChange={(v) => set('P', v)} hint={`ρᵥ = ${f1(r.rhoV)} kg/m³`} />
          <Meter label={t('Approach to flood', 'ระดับเข้าใกล้การท่วม')} value={r.flood} max={1.2} zones={[[0.82, 'warn'], [0.92, 'bad']]} />
          <ResetRow onReset={reset} />
        </>
      }
      results={
        <>
          <Meter label={t('Approach to flood', 'ระดับเข้าใกล้การท่วม')} value={r.flood} max={1.2} zones={[[0.82, 'warn'], [0.92, 'bad']]} />
          <Meter label={t('Downcomer back-up', 'ระดับของเหลวในท่อลง')} value={r.dcFrac} max={0.7} zones={[[0.42, 'warn'], [0.5, 'bad']]} />
          <div className="kpis3">
            <Kpi label={t('Weir crest', 'สันฝาย how')} value={f1(r.how)} unit=" mm" />
            <Kpi label={t('Froth height', 'ความสูงฟอง')} value={f0(r.hf)} unit=" mm" />
            <Kpi label={t('Weep margin', 'ระยะจุดรั่ว')} value={f2(r.weepRatio)} tone={r.weepRatio < 1 ? 'bad' : ''} sub="uₕ/uₕ,min" />
            <Kpi label={t('Entrainment ψ', 'ละออง ψ')} value={f2(r.entr)} />
            <Kpi label="F_LV" value={f2(r.FLV)} />
            <Kpi label="u_flood" value={f2(r.uf)} unit=" m/s" />
          </div>
          <div className="ctl-label">{t('Operating window vs throughput', 'ช่วงการเดินเครื่องเทียบกำลังการผลิต')}</div>
          <LineChart height={130} xLabel={t('throughput %', 'กำลังการผลิต %')} yLabel="%" yDomain={[0, 160]}
            bands={[{ from: 82, to: 92, color: 'rgba(224,165,49,0.16)' }, { from: 92, to: 200, color: 'rgba(210,74,53,0.14)' }]}
            series={[{ points: env.fl, color: '#d24a35' }, { points: env.we, color: '#3f78b0', dash: '5 4' }]}
            marker={[p.throughput * 100, r.flood * 100]} />
          <div className="chart-key"><span style={{ '--c': '#d24a35' }}>{t('% flood', '% การท่วม')}</span><span style={{ '--c': '#3f78b0' }} className="dash">{t('weep margin (100 = weep point)', 'ระยะจุดรั่ว (100 = เริ่มรั่ว)')}</span></div>
        </>
      }
      about={<About u={u} notes={t('Sieve-tray hydraulics after Sinnott (Coulson & Richardson Vol. 6): Fair flooding, Francis weir, weep point, dry-plate ΔP, downcomer back-up, Bennett froth density.', 'ชลศาสตร์ถาดตะแกรงตาม Sinnott (Coulson & Richardson เล่ม 6): การท่วมแบบ Fair, สมการฝาย Francis, จุดรั่ว, ΔP แผ่นแห้ง, ระดับของเหลวในท่อลง, ความหนาแน่นฟองแบบ Bennett')} />}
    />
  )
}

// --------------------------------------------------------------------------------------------
function ReactorPanel({ u }) {
  const t = useT()
  const [p, set, reset] = useParams(u)
  const live = useStore((s) => s.live[u.id])
  const [hist, setHist] = useState([])
  const tick = useRef(0)
  useEffect(() => {
    if (!live) return
    tick.current++
    setHist((h) => [...h.slice(-149), [tick.current, live.state.Tr, live.state.TjIn]])
  }, [live])
  const st = live?.state, o = live?.out
  const alarm = st?.alarm ?? 0
  const hours = st ? st.t / 3600 : 0
  const mt = o ? (o.margin < 1.1 ? 'bad' : o.margin < 1.3 ? 'warn' : 'ok') : ''
  const banner = (
    <>
      {alarm >= 2 && (
        <div className={`alarm ${alarm === 3 ? 'bad' : 'warn'}`}>
          <b>{alarm === 3 ? t('RUNAWAY — inject short-stop!', 'ปฏิกิริยาเร่งตัว — ฉีดสารหยุดปฏิกิริยา!') : t('High reactor temperature', 'อุณหภูมิปฏิกรณ์สูง')}</b>
          <button onClick={() => set('kill', Date.now())}>{t('Short-stop', 'หยุดปฏิกิริยา')}</button>
        </div>
      )}
      {st?.killed && (
        <div className="alarm info">
          <b>{t('Reaction short-stopped', 'หยุดปฏิกิริยาแล้ว')}</b>
          <button onClick={() => set('restart', Date.now())}>{t('Recharge batch', 'เริ่มแบตช์ใหม่')}</button>
        </div>
      )}
    </>
  )
  return (
    <PanelFrame
      readout={[[t('Reactor T', 'อุณหภูมิ'), st ? st.Tr.toFixed(1) : '—', ' °C', alarm >= 2 ? 'bad' : alarm === 1 ? 'warn' : ''], [t('Conversion', 'แปลงผัน'), st ? (st.X * 100).toFixed(0) : '—', ' %'], [t('Cool margin', 'ส่วนเผื่อระบาย'), o ? f2(o.margin) : '—', '×', mt]]}
      banner={banner}
      controls={
        <>
          <Slider label={t('Agitator speed', 'ความเร็วใบกวน')} unit=" rpm" value={p.rpm} min={15} max={130} step={1} fmt={(v) => v.toFixed(0)} onChange={(v) => set('rpm', v)} zone={[55, 95]} />
          <div className="row2">
            <Toggle on={p.baffles} onChange={(v) => set('baffles', v)} label={t('Baffles', 'แผ่นกั้น')} />
            <Toggle on={p.auto} onChange={(v) => set('auto', v)} label={t('TIC auto', 'ควบคุมอัตโนมัติ')} />
          </div>
          <Slider label={t('Jacket water flow', 'อัตราไหลน้ำแจ็กเก็ต')} unit=" kg/s" value={p.mj} min={8} max={70} step={1} fmt={(v) => v.toFixed(0)} onChange={(v) => set('mj', v)} />
          {p.auto
            ? <Slider label={t('Setpoint', 'ค่าเป้าหมาย')} unit=" °C" value={p.Tsp} min={50} max={66} step={0.5} onChange={(v) => set('Tsp', v)} hint={t('Higher T → lower K-value (shorter chains)', 'อุณหภูมิสูง → ค่า K ต่ำลง (สายโซ่สั้นลง)')} />
            : <Slider label={t('Jacket inlet (manual)', 'น้ำเข้าแจ็กเก็ต (แมนนวล)')} unit=" °C" value={p.TjManual} min={6} max={70} step={0.5} onChange={(v) => set('TjManual', v)} />}
          <div className="grid2">
            <Slider label={t('Initiator ×', 'ตัวริเริ่ม ×')} unit="" value={p.initiator} min={0.3} max={2.5} step={0.05} fmt={(v) => v.toFixed(2)} onChange={(v) => set('initiator', v)} />
            <Slider label={t('Sim speed', 'ความเร็วจำลอง')} unit="×" value={p.speed} min={10} max={240} step={10} fmt={(v) => v.toFixed(0)} onChange={(v) => set('speed', v)} />
          </div>
          <ResetRow onReset={reset} />
        </>
      }
      results={
        <>
          <div className="big-row">
            <div className="big"><span>{t('Batch time', 'เวลาแบตช์')}</span><b>{Math.floor(hours)}<small>h</small>{String(Math.floor((hours % 1) * 60)).padStart(2, '0')}<small>m</small></b></div>
            <div className="big"><span>{t('Jacket in', 'น้ำเข้าแจ็กเก็ต')}</span><b>{st ? st.TjIn.toFixed(1) : '—'}<small> °C</small></b></div>
            <div className="big"><span>U</span><b>{o ? f0(o.hr.U) : '—'}<small> W/m²K</small></b></div>
          </div>
          <div className="progress"><span style={{ width: `${Math.min(100, ((st?.X ?? 0) / 0.86) * 100)}%` }} /></div>
          {hist.length > 2 && (
            <LineChart height={110} yLabel="°C" xLabel={t('recent', 'ล่าสุด')} yDomain={[0, 80]}
              bands={[{ from: 65, to: 72, color: 'rgba(224,165,49,0.16)' }, { from: 72, to: 90, color: 'rgba(210,74,53,0.14)' }]}
              series={[{ points: hist.map((h) => [h[0], h[1]]), color: HOT }, { points: hist.map((h) => [h[0], h[2]]), color: COLD, dash: '4 3' }]} />
          )}
          <div className="chart-key"><span style={{ '--c': HOT }}>{t('reactor T', 'อุณหภูมิในถัง')}</span><span style={{ '--c': COLD }} className="dash">{t('jacket inlet', 'น้ำเข้าแจ็กเก็ต')}</span></div>
          {o && (
            <div className="hb">
              <div className="hb-row"><span>{t('Generated', 'ความร้อนเกิด')}</span><div className="hb-bar"><i className="hot" style={{ width: `${Math.min(100, (o.gen.Q / 3.5e6) * 100)}%` }} /></div><b>{(o.gen.Q / 1e6).toFixed(2)} MW</b></div>
              <div className="hb-row"><span>{t('Removed', 'ระบายออก')}</span><div className="hb-bar"><i className="cold" style={{ width: `${Math.min(100, (o.hr.Q / 3.5e6) * 100)}%` }} /></div><b>{(o.hr.Q / 1e6).toFixed(2)} MW</b></div>
              <div className="hb-row"><span>{t('Max removal', 'ระบายได้สูงสุด')}</span><div className="hb-bar"><i className="ghost" style={{ width: `${Math.min(100, (o.hrMax.Q / 3.5e6) * 100)}%` }} /></div><b>{(o.hrMax.Q / 1e6).toFixed(2)} MW</b></div>
            </div>
          )}
          {o && (
            <div className="kpis3">
              <Kpi label="Re" value={fk(o.ag.Re)} />
              <Kpi label={t('Power', 'กำลัง')} value={f0(o.ag.P / 1000)} unit=" kW" sub={`${f2(o.ag.pv / 1000)} kW/m³`} />
              <Kpi label={t('Tip speed', 'ปลายใบ')} value={f1(o.ag.tip)} unit=" m/s" />
              <Kpi label={t('Mixing time', 'เวลาผสม')} value={f0(o.ag.thetaMix)} unit=" s" />
              <Kpi label={t('Vortex', 'วอร์เท็กซ์')} value={f0(o.ag.vortexDepth * 100)} unit=" cm" tone={o.ag.vortexDepth > 0.25 ? 'warn' : ''} />
              <Kpi label="Nₚ" value={f2(o.ag.Np)} />
            </div>
          )}
        </>
      }
      about={<About u={u} notes={t('Flow field: axisymmetric Stokes streamfunction (two loops per Rushton, sized by Nq) + Rankine swirl. Heat: Arrhenius release with gel effect, Chilton–Drew–Jebens inside film, PI control of the jacket inlet. Simulated time runs faster than real time.', 'สนามการไหล: streamfunction ของ Stokes แบบสมมาตรแกน (2 วงต่อใบกวน Rushton ตามค่า Nq) + การหมุนแบบ Rankine ความร้อน: Arrhenius พร้อม gel effect, ฟิล์มด้านในตาม Chilton–Drew–Jebens, ควบคุม PI ที่อุณหภูมิน้ำเข้าแจ็กเก็ต เวลาจำลองเร็วกว่าเวลาจริง')} />}
    />
  )
}

// --------------------------------------------------------------------------------------------
function FurnacePanel({ u }) {
  const t = useT()
  const [p, set, reset] = useParams(u)
  const r = useMemo(() => solveFurnace(p), [p])
  return (
    <PanelFrame
      readout={[['COT', f0(r.COT), ' °C', 'hot'], [t('Conversion', 'แปลงผัน'), f1(r.X * 100), ' %', 'accent'], ['VCM', f1(r.vcm * 3.6), ' t/h']]}
      controls={
        <>
          <Slider label={t('Fired duty', 'ความร้อนจากหัวเผา')} unit=" MW" value={p.fired} min={30} max={70} step={0.5} onChange={(v) => set('fired', v)} zone={[46, 56]} />
          <Slider label={t('EDC feed', 'อัตราป้อน EDC')} unit=" kg/s" value={p.feed} min={20} max={55} step={0.5} onChange={(v) => set('feed', v)} hint={`τ = ${f1(r.tau)} s ${t('in the radiant coil', 'ในขดท่อส่วนแผ่รังสี')}`} />
          <Meter label={t('Coke-rate index', 'ดัชนีอัตราการเกิดโค้ก')} value={r.cokeIdx} max={3} zones={[[1.4, 'warn'], [2.2, 'bad']]} fmt={(v) => `${v.toFixed(2)}×`} />
          <div className="run">{t('Run length to decoke', 'ระยะเดินเครื่องก่อนเผาโค้ก')} <b>{f0(r.runDays)}</b> {t('days', 'วัน')}</div>
          <ResetRow onReset={reset} />
        </>
      }
      results={
        <>
          <div className="kpis3">
            <Kpi label={t('Selectivity', 'การเลือกเกิด')} value={f1(r.S * 100)} unit=" %" />
            <Kpi label={t('HCl make', 'ผลิต HCl')} value={f1(r.hcl * 3.6)} unit=" t/h" />
            <Kpi label={t('Tube metal', 'ผิวท่อ')} value={f0(r.TMT)} unit=" °C" tone={r.TMT > 620 ? 'warn' : ''} />
          </div>
          <div className="ctl-label">{t('Conversion vs coil-outlet temperature', 'การแปลงผันเทียบอุณหภูมิออกขดท่อ')}</div>
          <LineChart height={130} xLabel="COT °C" yLabel="X %" yDomain={[0, 100]} series={[{ points: r.curve.map(([T, X]) => [T, X * 100]), color: '#d24a35' }]} marker={[r.COT, r.X * 100]} bands={[{ from: 50, to: 60, color: 'rgba(94,154,107,0.14)' }]} />
          <div className="cfd-note">{t('Green band: the usual 50–60 % window.', 'แถบเขียว: ช่วงปกติ 50–60 %')}</div>
        </>
      }
      about={<About u={u} notes={t(`First-order plug-flow kinetics (Eₐ = ${FURN.Ea / 1000} kJ/mol) on a linear coil temperature ramp, closed by a radiant-section energy balance. Beads cross the coil in the real residence time τ.`, `จลนศาสตร์อันดับหนึ่งแบบ plug-flow (Eₐ = ${FURN.Ea / 1000} kJ/mol) กับอุณหภูมิขดท่อเชิงเส้น ปิดด้วยสมดุลพลังงานส่วนแผ่รังสี เม็ดในขดท่อวิ่งครบรอบในเวลาพักจริง τ`)} />}
    />
  )
}
