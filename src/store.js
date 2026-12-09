import { create } from 'zustand'
import { UNIT_BY_ID, HX_PRESETS, COLUMN_PRESETS } from './data/plant.js'
import { FURN } from './sim/furnace.js'

function defaultsFor(id) {
  const u = UNIT_BY_ID[id]
  if (!u) return {}
  if (u.cut === 'hx') return { ...HX_PRESETS[u.preset].defaults }
  if (u.cut === 'column') {
    const p = COLUMN_PRESETS[u.preset]
    return { throughput: 1, R: p.R, P: p.P }
  }
  if (u.cut === 'reactor') return { rpm: 70, baffles: true, mj: 40, Tsp: 57, auto: true, TjManual: 25, initiator: 1, speed: 60 }
  if (u.cut === 'furnace') return { fired: FURN.firedDesign, feed: FURN.Fdesign }
  return {}
}

export const useStore = create((set, get) => ({
  lang: 'th',
  setLang: (lang) => set({ lang }),
  selected: null,
  hovered: null,
  view: 0, // bump to force camera re-frame
  tab: 'controls',
  setTab: (tab) => set({ tab }),
  sheet: 'peek', // mobile bottom sheet: peek | half | full
  setSheet: (sheet) => set({ sheet }),
  panelMin: false,
  select: (id) =>
    set((s) => ({
      selected: id,
      view: s.view + 1,
      tab: 'controls',
      sheet: 'peek',
      panelMin: false,
      params: s.params[id] ? s.params : { ...s.params, [id]: defaultsFor(id) },
    })),
  clear: () => set((s) => ({ selected: null, view: s.view + 1 })),
  setHovered: (id) => set({ hovered: id }),
  flowOn: true,
  labelsOn: true,
  toggle: (key) => set((s) => ({ [key]: !s[key] })),
  contour: 'temp', // hx cut-plane overlay: temp | speed | off
  setContour: (contour) => set({ contour }),
  slowmo: 1,
  params: {},
  getParams: (id) => get().params[id] ?? defaultsFor(id),
  setParam: (id, key, value) =>
    set((s) => ({ params: { ...s.params, [id]: { ...(s.params[id] ?? defaultsFor(id)), [key]: value } } })),
  resetParams: (id) => set((s) => ({ params: { ...s.params, [id]: defaultsFor(id) } })),
  live: {}, // throttled live outputs from running models (by unit id)
  setLive: (id, data) => set((s) => ({ live: { ...s.live, [id]: data } })),
  intro: true,
  dismissIntro: () => set({ intro: false }),
}))

export const tr = (obj, lang) => (obj ? (typeof obj === 'string' ? obj : obj[lang] ?? obj.en) : '')

if (import.meta.env.DEV && typeof window !== 'undefined') window.__store = useStore // dev-only handle for debugging
