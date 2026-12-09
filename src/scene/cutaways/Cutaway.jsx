import { UNIT_BY_ID } from '../../data/plant.js'
import { useStore } from '../../store.js'
import HXCutaway from './HXCutaway.jsx'
import ReactorCutaway from './ReactorCutaway.jsx'
import ColumnCutaway from './ColumnCutaway.jsx'
import FurnaceCutaway from './FurnaceCutaway.jsx'

const MAP = { hx: HXCutaway, reactor: ReactorCutaway, column: ColumnCutaway, furnace: FurnaceCutaway }

export function Cutaway({ builtUnits }) {
  const selected = useStore((s) => s.selected)
  const u = selected ? UNIT_BY_ID[selected] : null
  if (!u || !u.cut) return null
  const C = MAP[u.cut]
  return <C key={u.id} u={u} built={builtUnits[u.id]} />
}
