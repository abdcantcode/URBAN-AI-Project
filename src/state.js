// Shared, non-React state. The 3D scene reads it every frame, so it never
// triggers React re-renders (the main R3F performance rule).

const mq = (q) => typeof window !== 'undefined' && window.matchMedia(q).matches

export const S = {
  f: 0,               // continuous screen position: 0.0 .. 7.99
  sec: 0,             // current screen index
  mouse: { x: 0, y: 0 },
  hover: -1,          // hovered tower index (-1 none, 99 hero)
  intro: 0,           // auto-play intro of screen 00 (0..1)
  buildManual: null,  // the Today / With URBAN AI slider on screen 03
  flash: 0,           // chapter-change colour split (decays)
  pulse: 0,           // emblem light answer on screen 07
  touch: mq('(pointer: coarse)'),
  reduced: mq('(prefers-reduced-motion: reduce)'),
  low: false,
  webgl2: true,
  enter: null,        // set by App: scrolls to screen 02
}

const mem = typeof navigator !== 'undefined' ? navigator.deviceMemory : undefined
const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : 8
S.low = S.touch || (mem && mem <= 4) || (cores && cores <= 4) || (typeof window !== 'undefined' && window.innerWidth < 760)

const subs = new Set()
export const onSection = (fn) => { subs.add(fn); return () => subs.delete(fn) }

export function setF(f) {
  S.f = f
  const s = Math.max(0, Math.min(7, Math.floor(f)))
  if (s !== S.sec) {
    S.sec = s
    if (!S.reduced) S.flash = 1
    if (s !== 3) S.buildManual = null
    subs.forEach((fn) => fn(s))
  }
}

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t) }

// 0 = today, 1 = with URBAN AI
export function buildValue() {
  if (S.buildManual !== null) return S.buildManual
  if (S.f < 3) return 0
  if (S.f >= 4) return 1
  return smooth((S.f - 3.05) / 0.8)
}

// 'webgl2' | 'webgl' | null
export function webglVersion() {
  try {
    const c = document.createElement('canvas')
    if (c.getContext('webgl2')) return 'webgl2'
    if (c.getContext('webgl') || c.getContext('experimental-webgl')) return 'webgl'
  } catch { /* ignore */ }
  return null
}
