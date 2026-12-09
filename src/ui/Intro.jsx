import { useStore } from '../store.js'
import { useT } from './kit.jsx'

export default function Intro() {
  const t = useT()
  const intro = useStore((s) => s.intro)
  const dismiss = useStore((s) => s.dismissIntro)
  const select = useStore((s) => s.select)
  if (!intro) return null
  const go = (id) => { dismiss(); if (id) setTimeout(() => select(id), 250) }
  return (
    <div className="intro">
      <div className="intro-card panel">
        <div className="intro-kicker">ProSim v2 · Prototype</div>
        <h1 className="intro-title">TPC VCM/PVC Process Digital Twin Prototype</h1>
        <div className="intro-by">Prepared for <b>SCG EIP 2027 Interview</b> · by <b>Jetnipit</b></div>
        <h2 className="intro-lead">{t('A miniature VCM → PVC plant you can open up', 'โรงงาน VCM → PVC จิ๋ว ที่เปิดดูข้างในได้')}</h2>
        <p>
          {t(
            'A balanced-process vinyl chain in the style of the Map Ta Phut complex: ethylene + chlorine → EDC → cracking → VCM → suspension PVC. Click the tagged units to cut them open and watch the fluid move, driven by live engineering models.',
            'สายการผลิตไวนิลแบบสมดุลสไตล์นิคมมาบตาพุด: เอทิลีน + คลอรีน → EDC → แตกตัว → VCM → PVC แบบแขวนลอย คลิกอุปกรณ์ที่มีป้ายเพื่อผ่าดูข้างใน เห็นของไหลเคลื่อนที่จริงตามแบบจำลองทางวิศวกรรม'
          )}
        </p>
        <div className="intro-grid">
          <button onClick={() => go('E-301')}><b>E-301</b><span>{t('Heat exchanger · lattice-Boltzmann CFD', 'เครื่องแลกเปลี่ยนความร้อน · CFD แบบ Lattice-Boltzmann')}</span></button>
          <button onClick={() => go('R-402')}><b>R-402</b><span>{t('PVC reactor · agitation + runaway', 'ปฏิกรณ์ PVC · การกวน + ความร้อนสะสม')}</span></button>
          <button onClick={() => go('C-302')}><b>C-302</b><span>{t('VCM column · tray hydraulics', 'หอกลั่น VCM · ชลศาสตร์ถาด')}</span></button>
          <button onClick={() => go('F-201')}><b>F-201</b><span>{t('Cracking furnace · kinetics', 'เตาแตกตัว · จลนศาสตร์')}</span></button>
        </div>
        <button className="intro-go" onClick={() => go(null)}>{t('Explore the plant', 'เข้าชมโรงงาน')} →</button>
        <div className="intro-note">{t('Layout, tags and numbers are illustrative — not actual plant data.', 'ผังโรงงาน หมายเลขอุปกรณ์ และตัวเลขเป็นเพียงตัวอย่างประกอบ ไม่ใช่ข้อมูลจริงของโรงงาน')}</div>
      </div>
    </div>
  )
}
