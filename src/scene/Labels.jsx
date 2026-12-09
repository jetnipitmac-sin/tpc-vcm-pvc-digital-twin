import { Html } from '@react-three/drei'
import { UNITS } from '../data/plant.js'
import { useStore, tr } from '../store.js'

function Label({ u, top }) {
  const lang = useStore((s) => s.lang)
  const hovered = useStore((s) => s.hovered === u.id)
  const labelsOn = useStore((s) => s.labelsOn)
  const selected = useStore((s) => s.selected)
  const select = useStore((s) => s.select)
  const show = !selected && (hovered || (labelsOn && u.cut))
  if (!show) return null
  return (
    <Html position={[u.pos[0], top + 1.2, u.pos[2]]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div className={`tag3d ${u.cut ? 'is-cut' : ''} ${hovered ? 'is-hover' : ''}`} onClick={() => select(u.id)}>
        <span className="tag3d-id">{u.id}</span>
        {hovered && <span className="tag3d-name">{tr(u.name, lang)}</span>}
        {u.cut && <span className="tag3d-dot" />}
      </div>
    </Html>
  )
}

export function Labels({ builtUnits }) {
  return UNITS.map((u) => <Label key={u.id} u={u} top={builtUnits[u.id].info.top} />)
}
