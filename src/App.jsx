import { useEffect } from 'react'
import Scene from './scene/Scene.jsx'
import TopBar from './ui/TopBar.jsx'
import ProcessStrip from './ui/ProcessStrip.jsx'
import UnitPanel from './ui/UnitPanel.jsx'
import Intro from './ui/Intro.jsx'
import Legend from './ui/Legend.jsx'
import { useStore } from './store.js'

export default function App() {
  const clear = useStore((s) => s.clear)
  const lang = useStore((s) => s.lang)
  const selected = useStore((s) => s.selected)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') clear() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clear])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  return (
    <div className={`app ${selected ? 'has-sel' : ''}`}>
      <div className="stage"><Scene /></div>
      <TopBar />
      <Legend />
      <ProcessStrip />
      <UnitPanel />
      <Intro />
    </div>
  )
}
