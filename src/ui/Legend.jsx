import { useStore } from '../store.js'
import { useT } from './kit.jsx'
import { PALETTE } from '../scene/materials.js'

export default function Legend() {
  const t = useT()
  const selected = useStore((s) => s.selected)
  if (selected) return null
  const rows = [
    [PALETTE.orange, t('Process line', 'ท่อกระบวนการ')],
    [PALETTE.blue, t('Cooling water', 'น้ำหล่อเย็น')],
    [PALETTE.grey, t('HCl / slurry / flare', 'HCl / สเลอรี / แฟลร์')],
    [PALETTE.alu, t('Steam (insulated)', 'ไอน้ำ (หุ้มฉนวน)')],
    [PALETTE.red, t('Fire water', 'น้ำดับเพลิง')],
  ]
  return (
    <aside className="legend panel">
      <div className="legend-h">{t('Piping', 'ระบบท่อ')}</div>
      {rows.map(([c, l]) => (
        <div className="legend-row" key={l}><span className="legend-sw" style={{ background: c }} />{l}</div>
      ))}
      <div className="legend-help">{t('Drag to orbit · right-drag to pan · scroll to zoom · click a unit', 'ลากเพื่อหมุน · คลิกขวาลากเพื่อเลื่อน · สกรอลล์เพื่อซูม · คลิกที่อุปกรณ์')}</div>
    </aside>
  )
}
