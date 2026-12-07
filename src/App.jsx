import { lazy, Suspense, useEffect, useRef, useState, useCallback, Component } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { S, setF, onSection, webglVersion, buildValue } from './state'
import { SCREENS, OFFER, CASES, CHAT_URL, PROOF_IS_SAMPLE } from './content'
import { soundOn, soundOff, soundSection } from './sound'

const Scene = lazy(() => import('./Scene.jsx'))

// If the 3D world fails, keep the page and say why instead of failing silently.
class SceneGuard extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { console.error('[URBAN AI] 3D scene failed:', error); this.props.onFail(String(error?.message || error)) }
  render() { return this.state.error ? null : this.props.children }
}

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
function scramble(el) {
  if (!el || S.reduced) return
  const text = el.dataset.text
  cancelAnimationFrame(el._raf)
  let frame = 0
  const total = 26
  const step = () => {
    const done = (frame / total) * text.length
    el.textContent = text.split('').map((c, i) => (c === ' ' || i < done ? c : CHARS[(Math.random() * CHARS.length) | 0])).join('')
    if (frame++ < total) el._raf = requestAnimationFrame(step)
    else el.textContent = text
  }
  step()
}

function Emblem({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 3v9a7 7 0 0 0 14 0V3h-3.2v9a3.8 3.8 0 0 1-7.6 0V3z" fill="currentColor" />
    </svg>
  )
}

export default function App() {
  const [sec, setSec] = useState(0)
  const [sheet, setSheet] = useState(null)
  const [sound, setSound] = useState(false)
  const [scene, setScene] = useState(false)
  const [notice, setNotice] = useState('')
  const lenis = useRef(null)
  const tops = useRef([])
  const sectionEls = useRef([])
  const titleEls = useRef([])
  const closeBtn = useRef(null)
  const lastFocus = useRef(null)

  const measure = useCallback(() => {
    tops.current = sectionEls.current.map((el) => ({ top: el.offsetTop, h: el.offsetHeight }))
  }, [])

  const update = useCallback(() => {
    const y = window.scrollY
    const t = tops.current
    if (!t.length) return
    let i = 0
    while (i < t.length - 1 && y >= t[i + 1].top) i++
    const local = Math.min(0.999, Math.max(0, (y - t[i].top) / t[i].h))
    setF(i + local)
  }, [])

  const goTo = useCallback((i) => {
    const el = sectionEls.current[i]
    if (!el) return
    if (lenis.current) lenis.current.scrollTo(el, { duration: 1.8 })
    else window.scrollTo({ top: el.offsetTop, behavior: S.reduced ? 'auto' : 'smooth' })
  }, [])

  // scroll engine
  useEffect(() => {
    measure()
    let raf
    if (!S.reduced) {
      lenis.current = new Lenis({ lerp: 0.09, smoothWheel: true })
      lenis.current.on('scroll', update)
      const loop = (t) => { lenis.current.raf(t); raf = requestAnimationFrame(loop) }
      raf = requestAnimationFrame(loop)
    }
    window.addEventListener('scroll', update, { passive: true })
    const onResize = () => { measure(); update() }
    window.addEventListener('resize', onResize)
    const onMove = (e) => { S.mouse.x = (e.clientX / window.innerWidth) * 2 - 1; S.mouse.y = -((e.clientY / window.innerHeight) * 2 - 1) }
    if (!S.touch) window.addEventListener('pointermove', onMove)
    S.enter = () => goTo(2)
    update()
    const off = onSection((s) => setSec(s))
    return () => {
      cancelAnimationFrame(raf); lenis.current?.destroy()
      window.removeEventListener('scroll', update); window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onMove); off()
    }
  }, [measure, update, goTo])

  // load the 3D world after first paint, so words and button show at once
  useEffect(() => {
    const gl = webglVersion()
    S.webgl2 = gl === 'webgl2'
    if (!gl) {
      console.warn('[URBAN AI] WebGL is not available in this browser, so the 3D city is off.')
      setNotice('3D is off in this browser. Turn on hardware acceleration (graphics acceleration) in the browser settings and reload.')
      return
    }
    const id = setTimeout(() => setScene(true), 60)
    gsap.to(S, { intro: 1, duration: 3.2, delay: 0.9, ease: 'power2.inOut' })
    return () => clearTimeout(id)
  }, [])

  useEffect(() => { scramble(titleEls.current[sec]); if (sound) soundSection(sec) }, [sec, sound])

  // side sheet: world holds still behind it
  useEffect(() => {
    if (sheet === null) return
    lastFocus.current = document.activeElement
    lenis.current?.stop()
    document.documentElement.classList.add('locked')
    closeBtn.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') setSheet(null) }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      lenis.current?.start()
      document.documentElement.classList.remove('locked')
      lastFocus.current?.focus?.()
    }
  }, [sheet])

  const toggleSound = async () => {
    if (sound) { soundOff(); setSound(false) }
    else if (await soundOn(sec)) setSound(true)
  }

  // keep the slider in step with the scroll when the visitor is not dragging it
  const slider = useRef(null)
  useEffect(() => {
    if (sec !== 3) return
    let raf
    const tick = () => { if (S.buildManual === null && slider.current) slider.current.value = Math.round(buildValue() * 100); raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [sec])

  const onSlide = (e) => { S.buildManual = Number(e.target.value) / 100 }

  const deep = sheet !== null ? SCREENS[sheet].deep : null

  return (
    <>
      <div className="scrim" aria-hidden="true" />
      {scene && (
        <SceneGuard onFail={(m) => setNotice(`The 3D view could not start: ${m}`)}>
          <Suspense fallback={<p className="loading" role="status">Loading the city…</p>}><Scene /></Suspense>
        </SceneGuard>
      )}
      {notice && <p className="notice" role="status">{notice}</p>}

      <header className="top">
        <a className="brand" href="#film" onClick={(e) => { e.preventDefault(); goTo(0) }}>
          <Emblem /> <span>URBAN AI</span>
        </a>
        <div className="top-actions">
          <button className="icon" onClick={toggleSound} aria-pressed={sound} aria-label={sound ? 'Turn sound off' : 'Turn sound on'}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
              {sound ? <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
                : <path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
            </svg>
          </button>
          <a className="btn btn-sm hide-phone" href={CHAT_URL}>Free AI Roadmap</a>
        </div>
      </header>

      <nav className="rail" aria-label="Chapters">
        {SCREENS.map((s, i) => (
          <button key={s.id} className="tick" aria-current={sec === i ? 'step' : undefined} onClick={() => goTo(i)}>
            <span className="tick-line" aria-hidden="true" />
            <span className="tick-label">{s.n} · {s.label}</span>
          </button>
        ))}
      </nav>

      <main>
        {SCREENS.map((s, i) => {
          const H = i === 0 ? 'h1' : 'h2'
          return (
            <section key={s.id} id={s.id} ref={(el) => (sectionEls.current[i] = el)} className={`screen screen-${s.id}${sec === i ? ' on' : ''}`}>
              <div className="panel">
                <div className="copy">
                  <span className="eyebrow">{s.n} · {s.label}</span>
                  <H className="title" aria-label={s.title}>
                    <span aria-hidden="true" data-text={s.title} ref={(el) => (titleEls.current[i] = el)}>{s.title}</span>
                  </H>
                  {s.sub && <p className="sub">{S.touch && s.subTouch ? s.subTouch : s.sub}</p>}

                  {s.cta && <a className="btn" href={CHAT_URL}>{s.cta}</a>}

                  {s.slider && (
                    <label className="slider">
                      <span>Today</span>
                      <input ref={slider} type="range" min="0" max="100" defaultValue={0} onInput={onSlide} aria-label="Compare today with URBAN AI" />
                      <span>With URBAN AI</span>
                    </label>
                  )}

                  {s.cases && (
                    <>
                      <div className="cases">
                        {CASES.map((c) => (
                          <article className="case" key={c.who}>
                            <span className="case-who">{c.who}</span>
                            <span className="case-metric">{c.metric}</span>
                            <span className="case-num"><s>{c.from}</s> <b>{c.to}</b></span>
                          </article>
                        ))}
                      </div>
                      {PROOF_IS_SAMPLE && <p className="note">Sample figures. Client results replace these before launch.</p>}
                    </>
                  )}

                  {s.offer && (
                    <div className="offer">
                      <ol className="stack">
                        {OFFER.items.map((it, k) => (
                          <li key={it} style={{ transitionDelay: `${0.25 + k * 0.22}s` }} onPointerEnter={() => (S.pulse = 1)}>{it}</li>
                        ))}
                      </ol>
                      <p className="price">Price: <b>{OFFER.price}</b></p>
                      <a className="btn" href={CHAT_URL}>{OFFER.button}</a>
                      <p className="time">{OFFER.time}</p>
                    </div>
                  )}

                  {s.deep && (
                    <button className="more" onClick={() => setSheet(i)} aria-haspopup="dialog">
                      <span aria-hidden="true">+</span> More
                    </button>
                  )}
                </div>
                {i === 0 && <span className="hint" aria-hidden="true">Scroll</span>}
              </div>
            </section>
          )
        })}
      </main>

      <footer className="foot">
        <p className="closing">{OFFER.closing}</p>
        <p className="small">URBAN AI · Dubai</p>
      </footer>

      <a className="btn thumb" href={CHAT_URL}>Get my free AI Roadmap</a>

      <div className={`sheet-back${deep ? ' open' : ''}`} onClick={() => setSheet(null)} />
      <aside className={`sheet${deep ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={deep ? deep.h : 'More'} aria-hidden={!deep}>
        {deep && (
          <>
            <button ref={closeBtn} className="close" onClick={() => setSheet(null)} aria-label="Close">×</button>
            <span className="eyebrow">{SCREENS[sheet].n} · {SCREENS[sheet].label}</span>
            <h3>{deep.h}</h3>
            {deep.body.map((p) => <p key={p}>{p}</p>)}
            {deep.list && (
              <>
                <h4>{deep.listTitle}</h4>
                <ul>{deep.list.map((l) => <li key={l}>{l}</li>)}</ul>
              </>
            )}
            <a className="btn" href={CHAT_URL}>Get my free AI Roadmap</a>
          </>
        )}
      </aside>
    </>
  )
}
