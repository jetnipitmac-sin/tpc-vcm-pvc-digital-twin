import { FLOW, UNIT_BY_ID, AREAS } from '../data/plant.js'
import { useStore, tr } from '../store.js'

export default function ProcessStrip() {
  const lang = useStore((s) => s.lang)
  const selected = useStore((s) => s.selected)
  const select = useStore((s) => s.select)
  const setHovered = useStore((s) => s.setHovered)
  return (
    <nav className="strip panel" aria-label="Process flow">
      {FLOW.map((f, i) => {
        const u = UNIT_BY_ID[f.id]
        const area = AREAS[u.area]
        const on = selected === f.id || (selected && UNIT_BY_ID[selected]?.kind === u.kind && UNIT_BY_ID[selected]?.area === u.area && u.kind !== 'column')
        return (
          <div className="strip-item" key={f.id}>
            {i > 0 && <span className="strip-arrow">›</span>}
            <button
              className={`strip-chip ${on ? 'on' : ''} ${u.cut ? 'cut' : ''}`}
              style={{ '--c': area.color }}
              onClick={() => select(f.id)}
              onMouseEnter={() => setHovered(f.id)}
              onMouseLeave={() => setHovered(null)}
            >
              <span className="strip-dot" />
              {tr(f.label, lang)}
            </button>
          </div>
        )
      })}
    </nav>
  )
}
