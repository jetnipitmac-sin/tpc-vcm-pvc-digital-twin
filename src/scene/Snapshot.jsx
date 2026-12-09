// High-resolution still: temporarily raises the pixel ratio so the current view renders at
// up to 4K (all post effects included), stamps the project title, and returns a PNG blob.
// DOM overlays (panels, tags) are not part of the canvas, so the still is clean.
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { registry } from './registry.js'
import { UNIT_BY_ID } from '../data/plant.js'
import { useStore } from '../store.js'

const TITLE = 'TPC VCM/PVC Process Digital Twin Prototype'
const BYLINE = 'Prepared for SCG EIP 2027 Interview · by Jetnipit'

function stamp(ctx, W, H) {
  const s = Math.min(W, H) / 1000
  const { selected, lang } = useStore.getState()
  const u = selected ? UNIT_BY_ID[selected] : null
  const unit = u ? `${u.id} · ${u.name[lang] ?? u.name.en}${u.cut ? (lang === 'th' ? ' — มุมมองผ่าครึ่ง + แบบจำลองสด' : ' — live cut-away model') : ''}` : ''
  const pad = 20 * s
  const fTitle = `800 ${25 * s}px Manrope, "IBM Plex Sans Thai", sans-serif`
  const fBy = `600 ${15.5 * s}px Manrope, "IBM Plex Sans Thai", sans-serif`
  const fUnit = `600 ${15.5 * s}px "IBM Plex Sans Thai", Manrope, sans-serif`
  ctx.font = fTitle
  let w = ctx.measureText(TITLE).width
  ctx.font = fBy
  w = Math.max(w, ctx.measureText(BYLINE).width)
  if (unit) { ctx.font = fUnit; w = Math.max(w, ctx.measureText(unit).width) }
  const boxW = w + pad * 2 + 8 * s
  const boxH = (unit ? 104 : 76) * s
  const x = 26 * s, y = H - boxH - 26 * s
  ctx.save()
  ctx.shadowColor = 'rgba(52,44,32,0.28)'
  ctx.shadowBlur = 24 * s
  ctx.shadowOffsetY = 8 * s
  ctx.fillStyle = 'rgba(246,243,236,0.94)'
  ctx.beginPath()
  ctx.roundRect(x, y, boxW, boxH, 14 * s)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#e5762d'
  ctx.beginPath()
  ctx.roundRect(x + pad * 0.55, y + pad * 0.8, 4 * s, boxH - pad * 1.6, 2 * s)
  ctx.fill()
  const tx = x + pad + 8 * s
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#24272b'
  ctx.font = fTitle
  ctx.fillText(TITLE, tx, y + 36 * s)
  ctx.fillStyle = '#5a5e64'
  ctx.font = fBy
  ctx.fillText(BYLINE, tx, y + 60 * s)
  if (unit) {
    ctx.fillStyle = '#c95f1c'
    ctx.font = fUnit
    ctx.fillText(unit, tx, y + 88 * s)
  }
}

export function Snapshot({ setDpr }) {
  const { gl, size } = useThree()
  const job = useRef(null)
  useEffect(() => {
    registry.snapshot = ({ long = 3840 } = {}) =>
      new Promise((resolve, reject) => {
        if (job.current) return reject(new Error('busy'))
        const prev = gl.getPixelRatio()
        const scale = Math.min(4, long / Math.max(size.width, size.height))
        registry.snapshotting = true
        useStore.setState({ hq: true })
        job.current = { resolve, reject, prev, scale, frames: 0 }
        setDpr(+scale.toFixed(3))
      })
    if (import.meta.env.DEV) {
      // dev helper: render and save straight into ./renders via the dev-server endpoint
      window.__saveRender = async (name, long = 3840) => {
        const blob = await registry.snapshot({ long })
        const r = await fetch(`/__save-render?name=${encodeURIComponent(name)}`, { method: 'POST', body: blob })
        return { status: r.status, bytes: blob.size, px: [gl.domElement.width, gl.domElement.height] }
      }
    }
    return () => { registry.snapshot = null }
  }, [gl, size, setDpr])

  // priority 2 → runs right after the EffectComposer (priority 1) has drawn this frame,
  // while the drawing buffer still holds the finished image
  useFrame(() => {
    const j = job.current
    if (!j) return
    j.frames++
    if (Math.abs(gl.getPixelRatio() - j.scale) > 0.01 || j.frames < 14) return
    const src = gl.domElement
    const out = document.createElement('canvas')
    out.width = src.width
    out.height = src.height
    const ctx = out.getContext('2d')
    ctx.drawImage(src, 0, 0)
    stamp(ctx, out.width, out.height)
    job.current = null
    setDpr(j.prev)
    registry.snapshotting = false
    useStore.setState({ hq: false })
    out.toBlob((b) => (b ? j.resolve(b) : j.reject(new Error('toBlob failed'))), 'image/png')
  }, 2)
  return null
}
