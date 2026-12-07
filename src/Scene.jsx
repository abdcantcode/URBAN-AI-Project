import * as THREE from 'three'
import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Html, PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom, ChromaticAberration, Vignette } from '@react-three/postprocessing'
import { S, clamp, smooth, buildValue } from './state'
import { FLOORS } from './content'

/* ------------------------------------------------------------------ */
/* World constants                                                     */
/* ------------------------------------------------------------------ */
const HERO = { h: 64, w: 12 }
const SECTOR = [ // the four other kinds of company around the hero tower
  { x: -40, z: -8, h: 50, w: 10, seed: 2.1 },
  { x: 30, z: -36, h: 56, w: 10, seed: 4.7 },
  { x: -22, z: 38, h: 44, w: 11, seed: 6.3 },
  { x: 42, z: 20, h: 48, w: 9, seed: 8.9 },
]
const col = (h) => new THREE.Color(h) // converts brand hex to linear
const FOG = { dusk: col('#3a3029'), dawn: col('#8d7b6e'), dim: col('#020403') }

// Uniforms shared by every custom material (same objects = one update).
const G = {
  uTime: { value: 0 },
  uFogColor: { value: FOG.dusk.clone() },
  uFogNear: { value: 90 },
  uFogFar: { value: 620 },
  uDawn: { value: 0 },
  uDim: { value: 0 },
}

/* Camera path: [screen position, camera, look-at]. Between keys we ease. */
const KEYS = [
  [0.0, [112, 80, 172], [0, 34, 0]],
  [0.85, [72, 52, 112], [0, 34, 0]],
  [1.0, [72, 52, 112], [0, 34, 0]],
  [1.8, [30, 34, 46], [0, 30, 0]],
  [2.0, [17, 60, 19], [0, 55, 0]],
  [2.9, [17, 18, 19], [0, 14, 0]],
  [3.0, [-19, 44, 22], [0, 36, 0]],
  [3.9, [-21, 24, 23], [0, 22, 0]],
  [4.0, [-34, 44, 58], [0, 32, 0]],
  [4.9, [52, 46, 86], [0, 32, 0]],
  [5.0, [-95, 36, 80], [0, 30, 0]],
  [5.9, [-70, 30, 104], [0, 28, 0]],
  [6.0, [130, 42, 150], [-40, 40, -60]],
  [6.9, [110, 34, 128], [-40, 38, -60]],
  [7.0, [0, 4.8, 13.5], [-3.2, 4.4, 0]],
  [8.0, [0, 4.8, 13.5], [-3.2, 4.4, 0]],
].map(([f, p, t]) => ({ f, p: new THREE.Vector3(...p), t: new THREE.Vector3(...t) }))

const _p = new THREE.Vector3(), _t = new THREE.Vector3()
function samplePath(f) {
  let i = 0
  while (i < KEYS.length - 2 && f >= KEYS[i + 1].f) i++
  const a = KEYS[i], b = KEYS[i + 1]
  const k = smooth((f - a.f) / (b.f - a.f))
  _p.lerpVectors(a.p, b.p, k); _t.lerpVectors(a.t, b.t, k)
  return [_p, _t]
}

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))

/* ------------------------------------------------------------------ */
/* Shaders                                                             */
/* ------------------------------------------------------------------ */
const COMMON = /* glsl */ `
uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uDim; uniform float uTime;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
vec3 facade(vec3 L, vec3 N, float seed, float lit){
  vec3 body = vec3(0.010, 0.016, 0.015);
  if (abs(N.y) > 0.5) return body * 0.7;
  float u = abs(N.x) > 0.5 ? L.z : L.x;
  vec2 cell = vec2(u / 2.4, L.y / 3.4);
  vec2 id = floor(cell); vec2 f = fract(cell);
  float win = step(0.14, f.x) * step(f.x, 0.86) * step(0.22, f.y) * step(f.y, 0.82);
  vec2 k = id + vec2(seed * 17.31, seed * 3.7) + N.xz * 31.7;
  float on = step(lit, hash(k));
  vec3 glass = mix(vec3(0.015, 0.025, 0.026), vec3(0.045, 0.055, 0.055), f.y);
  vec3 warm = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.68, 0.36), hash(k + 3.1)) * (0.35 + 0.9 * hash(k + 7.7));
  vec3 c = mix(body, mix(glass, warm, on), win);
  float fw = max(fwidth(cell.x), fwidth(cell.y));
  vec3 avg = body * 0.55 + (vec3(0.03, 0.04, 0.04) * lit + vec3(0.55, 0.26, 0.09) * (1.0 - lit)) * 0.45;
  c = mix(c, avg, smoothstep(0.18, 0.6, fw));
  c += vec3(0.06, 0.035, 0.02) * (1.0 - smoothstep(0.0, 26.0, L.y));
  return c;
}
vec3 finish(vec3 c, float depth, float dimAmt){
  c = mix(c, uFogColor, smoothstep(uFogNear, uFogFar, depth));
  return c * (1.0 - dimAmt * uDim);
}
`

function cityMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uLit: { value: 0.64 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      varying vec3 vL; varying vec3 vN; varying float vSeed; varying float vDepth;
      void main(){
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vL = position * sc; vN = normal; vSeed = aSeed;
        vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        vDepth = -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform float uLit;
      varying vec3 vL; varying vec3 vN; varying float vSeed; varying float vDepth;
      void main(){
        vec3 c = facade(vL, vN, vSeed, uLit);
        gl_FragColor = vec4(finish(c, vDepth, 0.9), 1.0);
        #include <colorspace_fragment>
      }`,
  })
}

function clearMaterial({ h, w, seed, lit }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      ...G,
      uReveal: { value: 0 }, uH: { value: h }, uW: { value: w },
      uSeed: { value: seed }, uHover: { value: 0 }, uLit: { value: lit },
    },
    vertexShader: /* glsl */ `
      varying vec3 vL; varying vec3 vN; varying vec3 vV; varying float vDepth;
      void main(){
        vL = position; vN = normal;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vV = cameraPosition - wp.xyz;
        vec4 mv = viewMatrix * wp; vDepth = -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform float uReveal; uniform float uH; uniform float uW; uniform float uSeed; uniform float uHover; uniform float uLit;
      varying vec3 vL; varying vec3 vN; varying vec3 vV; varying float vDepth;
      void main(){
        vec3 dark = facade(vL, vN, uSeed, uLit);
        float hw = uW * 0.5;
        bool top = abs(vN.y) > 0.5;
        float a1 = top ? vL.x : (abs(vN.x) > 0.5 ? vL.z : vL.x);
        float dV = hw - abs(a1);
        float dH = top ? hw - abs(vL.z) : min(vL.y, uH - vL.y);
        float edge = 1.0 - smoothstep(0.0, 0.22, min(dV, dH));
        float fl = top ? 0.0 : 1.0 - smoothstep(0.0, 0.07, abs(fract(vL.y / 4.0 + 0.5) - 0.5) * 4.0);
        float ml = top ? 0.0 : 1.0 - smoothstep(0.0, 0.05, abs(fract(a1 / 2.4 + 0.5) - 0.5) * 2.4);
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        vec3 mint = vec3(0.70, 0.88, 0.83);
        vec3 clearC = mint * (edge * 1.8 + fl * 0.45 + ml * 0.12) + vec3(0.04, 0.12, 0.10) * fres * 2.0;
        float clearA = 0.04 + edge * 0.9 + fl * 0.4 + ml * 0.12 + fres * 0.22;
        float y01 = vL.y / uH;
        float below = 1.0 - step(uReveal, y01 - 0.0001);
        float band = top ? 0.0 : exp(-abs(vL.y - uReveal * uH) * 0.9) * step(0.002, uReveal) * step(uReveal, 0.998);
        vec3 c = mix(dark, clearC, below);
        float a = mix(1.0, clearA, below);
        c += mint * edge * uHover * 1.4;
        c += vec3(0.85, 1.0, 0.95) * band * 3.0;
        a = max(a, min(band, 1.0));
        gl_FragColor = vec4(finish(c, vDepth, 0.75), a);
        #include <colorspace_fragment>
      }`,
  })
}

/* ------------------------------------------------------------------ */
/* Sky, ground, city                                                   */
/* ------------------------------------------------------------------ */
function Sky() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      ...G,
      uTopA: { value: col('#0b1916') }, uMidA: { value: col('#6e5040') }, uHorA: { value: col('#d9a273') },
      uTopB: { value: col('#2c4a58') }, uMidB: { value: col('#c98f7a') }, uHorB: { value: col('#f6d3a8') },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopA, uMidA, uHorA, uTopB, uMidB, uHorB, uFogColor; uniform float uDawn, uDim;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 top = mix(uTopA, uTopB, uDawn), mid = mix(uMidA, uMidB, uDawn), hor = mix(uHorA, uHorB, uDawn);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.14, h));
        c = mix(c, top, smoothstep(0.12, 0.55, h));
        vec3 sun = normalize(vec3(-0.55, 0.03 + 0.12 * uDawn, -0.83));
        c += hor * pow(max(dot(d, sun), 0.0), 10.0) * (0.5 + 0.9 * uDawn);
        c = mix(c, uFogColor, 1.0 - smoothstep(-0.02, 0.035, h));
        c = mix(c, vec3(0.002, 0.006, 0.005), uDim);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }), [])
  useFrame(({ camera }, _) => { ref.current.position.copy(camera.position) })
  const ref = useRef()
  return <mesh ref={ref} material={mat} renderOrder={-1}><sphereGeometry args={[1500, 48, 24]} /></mesh>
}

function Ground() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { ...G },
    vertexShader: `varying vec2 vW; varying float vDepth; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vW = wp.xz; vec4 mv = viewMatrix * wp; vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec2 vW; varying float vDepth;
      void main(){
        vec3 c = vec3(0.012, 0.013, 0.011);
        vec2 g = abs(fract((vW + 10.0) / 20.0 + 0.5) - 0.5) * 20.0;
        float road = 1.0 - smoothstep(0.0, 0.3, min(g.x, g.y));
        c += vec3(0.35, 0.18, 0.07) * road * 0.22;
        c += vec3(0.02, 0.06, 0.05) * (1.0 - smoothstep(0.0, 36.0, length(vW)));
        gl_FragColor = vec4(finish(c, vDepth, 0.9), 1.0);
        #include <colorspace_fragment>
      }`,
  }), [])
  return <mesh material={mat} rotation-x={-Math.PI / 2}><planeGeometry args={[4000, 4000]} /></mesh>
}

function segDist(px, pz, ax, az) { // distance from (px,pz) to the segment camera->hero (0,0)
  const l2 = ax * ax + az * az, t = Math.max(0, Math.min(1, (px * ax + pz * az) / l2))
  return Math.hypot(px - ax * t, pz - az * t)
}
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

function City() {
  const { mesh } = useMemo(() => {
    const r = rng(7), items = []
    const maxD = S.low ? 210 : 300
    for (let gx = -15; gx <= 15; gx++) for (let gz = -15; gz <= 15; gz++) {
      const x = gx * 20 + (r() - 0.5) * 5, z = gz * 20 + (r() - 0.5) * 5
      const d = Math.hypot(x, z)
      if (d < 34 || d > maxD || r() < 0.16) continue
      if (SECTOR.some((s) => Math.hypot(s.x - x, s.z - z) < 16)) continue
      const cap = d < 70 ? 20 : d < 110 ? 34 : 34 + (1 - d / maxD) * 120
      let h = 8 + Math.pow(r(), 2.2) * cap
      if (KEYS.some((k) => k.f < 7 && Math.hypot(k.p.x - x, k.p.z - z) < 30)) continue
      if (d > 20 && KEYS.some((k) => k.f < 7 && segDist(x, z, k.p.x, k.p.z) < 24)) h = Math.min(h, 6 + r() * 5)
      items.push({ x, z, h, w: 6 + r() * 8, d: 6 + r() * 8 })
    }
    // a slender supertall on the horizon, built from stacked blocks
    for (const [w, h] of [[16, 120], [12, 200], [8, 270], [4, 330], [1.2, 390]]) items.push({ x: -150, z: -240, h, w, d: w })
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    const seeds = new Float32Array(items.length)
    const m = new THREE.InstancedMesh(geo, cityMaterial(), items.length)
    const o = new THREE.Object3D()
    items.forEach((it, i) => { o.position.set(it.x, 0, it.z); o.scale.set(it.w, it.h, it.d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); seeds[i] = r() * 10 })
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1))
    m.frustumCulled = false
    return { mesh: m }
  }, [])
  return <primitive object={mesh} />
}

/* ------------------------------------------------------------------ */
/* Towers you can see through                                          */
/* ------------------------------------------------------------------ */
function ClearTower({ x = 0, z = 0, h, w, seed, lit, index, reveal }) {
  const mat = useMemo(() => clearMaterial({ h, w, seed, lit }), [h, w, seed, lit])
  const geo = useMemo(() => new THREE.BoxGeometry(w, h, w).translate(0, h / 2, 0), [h, w])
  useFrame((_, dt) => {
    const target = reveal ? reveal() : (S.hover === index ? 1 : 0)
    mat.uniforms.uReveal.value = reveal ? target : damp(mat.uniforms.uReveal.value, target, 4, dt)
    mat.uniforms.uHover.value = damp(mat.uniforms.uHover.value, S.hover === index ? 1 : 0, 6, dt)
  })
  return (
    <mesh
      geometry={geo} material={mat} position={[x, 0, z]} renderOrder={2}
      onPointerOver={(e) => { e.stopPropagation(); S.hover = index; document.body.style.cursor = 'pointer' }}
      onPointerOut={() => { if (S.hover === index) S.hover = -1; document.body.style.cursor = '' }}
      onClick={(e) => { e.stopPropagation(); S.hover = index; S.enter && S.enter() }}
    />
  )
}

function heroReveal() {
  if (S.f >= 1) return 1
  if (S.reduced) return 1
  return Math.max(S.intro * 0.3, 0.3 + 0.7 * smooth(S.f / 0.85))
}

/* Inside the hero tower: floors, desks, the moving work, cost lights. */
function Interior() {
  const { h, w } = HERO, hw = w / 2
  const levels = useMemo(() => { const a = []; for (let y = 8; y < h; y += 4) a.push(y); return a }, [h])

  const plates = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(w - 0.8, 0.14, w - 0.8), new THREE.MeshBasicMaterial({ color: '#0a1714' }), levels.length)
    const o = new THREE.Object3D(); levels.forEach((y, i) => { o.position.set(0, y, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix) })
    return m
  }, [levels, w])

  const edges = useMemo(() => {
    const s = hw - 0.4, pts = []
    levels.forEach((y) => { const Y = y + 0.08; const c = [[-s, -s], [s, -s], [s, s], [-s, s]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; pts.push(a[0], Y, a[1], b[0], Y, b[1]) } })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#3f7f70' }))
  }, [levels, hw])

  const desks = useMemo(() => {
    const r = rng(11), per = 6
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.7, 0.7), new THREE.MeshBasicMaterial({ color: '#173b33' }), levels.length * per)
    const o = new THREE.Object3D(); let i = 0
    levels.forEach((y) => { for (let k = 0; k < per; k++) { o.position.set((r() - 0.5) * (w - 3), y + 0.45, (r() - 0.5) * (w - 3)); o.rotation.y = r() > 0.5 ? 0 : Math.PI / 2; o.updateMatrix(); m.setMatrixAt(i++, o.matrix) } })
    return m
  }, [levels, w])

  const particles = useMemo(() => {
    const n = S.low ? 260 : 560, r = rng(3)
    const start = new Float32Array(n * 3), speed = new Float32Array(n), phase = new Float32Array(n)
    for (let i = 0; i < n; i++) { start[i * 3] = (r() - 0.5) * (w - 2); start[i * 3 + 1] = r() * (h - 8); start[i * 3 + 2] = (r() - 0.5) * (w - 2); speed[i] = 1 + r() * 3; phase[i] = r() * 6.28 }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(start, 3))
    g.setAttribute('aStart', new THREE.Float32BufferAttribute(start, 3))
    g.setAttribute('aSpeed', new THREE.Float32BufferAttribute(speed, 1))
    g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: G.uTime, uBuild: { value: 0 }, uRevealH: { value: 0 }, uH: { value: h }, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute vec3 aStart; attribute float aSpeed; attribute float aPhase;
        uniform float uTime, uBuild, uRevealH, uH, uPx; varying float vA;
        void main(){
          float span = uH - 8.0;
          float y = 8.0 + mod(aStart.y + uTime * aSpeed * (0.3 + 1.7 * uBuild), span);
          vec3 p = vec3(aStart.x + sin(uTime * 0.8 + aPhase) * 0.35, y, aStart.z + cos(uTime * 0.6 + aPhase) * 0.35);
          vA = (0.25 + 0.75 * uBuild) * (1.0 - step(uRevealH, y));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (0.35 + 0.25 * uBuild) * uPx * (420.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uBuild; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
          vec3 c = mix(vec3(1.0, 0.45, 0.12), vec3(0.6, 1.0, 0.85), uBuild) * 2.2;
          gl_FragColor = vec4(c, vA * (1.0 - d * 2.0));
          #include <colorspace_fragment>
        }`,
    })
    const p = new THREE.Points(g, mat); p.frustumCulled = false
    return p
  }, [h, w])

  const markers = useRef([])
  const AMBER = useMemo(() => col('#E0A458').multiplyScalar(1.6), [])
  const MINT = useMemo(() => col('#9ff5d8').multiplyScalar(1.5), [])

  useFrame(({ gl }) => {
    const b = buildValue()
    particles.material.uniforms.uBuild.value = b
    particles.material.uniforms.uRevealH.value = heroReveal() * h
    particles.material.uniforms.uPx.value = gl.getPixelRatio()
    const show = S.f > 1.6 && S.f < 5
    FLOORS.forEach((fl, i) => {
      const m = markers.current[i]; if (!m) return
      const fixed = b > (i + 1) / (FLOORS.length + 1)
      m.visible = show
      m.material.color.copy(fixed ? MINT : AMBER)
      const s = 1 + Math.sin(G.uTime.value * 3 + i) * 0.15
      m.scale.setScalar(s)
    })
  })

  return (
    <group>
      <primitive object={plates} />
      <primitive object={edges} />
      <primitive object={desks} />
      <primitive object={particles} />
      {FLOORS.map((fl, i) => (
        <mesh key={fl.name} ref={(el) => (markers.current[i] = el)} position={[hw - 2.2, fl.y + 1.1, hw - 2.2]}>
          <sphereGeometry args={[0.45, 16, 12]} />
          <meshBasicMaterial toneMapped={false} />
        </mesh>
      ))}
      <Tags hw={hw} />
    </group>
  )
}

/* Labels that sit in the world: costs (02), fixes (03), live numbers (04). */
function Tags({ hw }) {
  const refs = useRef([])
  const last = useRef([])
  useFrame(({ camera }) => {
    const f = S.f, b = buildValue()
    FLOORS.forEach((fl, i) => {
      const el = refs.current[i]; if (!el) return
      let mode = null
      if (f >= 1.85 && f < 3.92) mode = b > (i + 1) / (FLOORS.length + 1) ? 'fix' : 'cost'
      else if (f >= 3.92 && f < 5) mode = 'num'
      let text = ''
      if (mode === 'cost') text = fl.cost
      if (mode === 'fix') text = fl.fix
      if (mode === 'num') {
        const k = S.reduced ? 1 : smooth((f - 3.95) / 0.45)
        const v = Math.round(fl.num.from + (fl.num.to - fl.num.from) * k)
        text = `${fl.num.label}: ${v}${fl.num.unit}`
      }
      // in screen 02 the tag near the camera height is the brightest
      const near = f < 3 ? clamp(1 - Math.abs(camera.position.y - fl.y) / 22, 0.35, 1) : 1
      el.style.opacity = mode ? near : 0
      if (last.current[i] !== mode + text) {
        el.dataset.mode = mode || ''
        el.querySelector('.t').textContent = text
        last.current[i] = mode + text
      }
    })
  })
  return FLOORS.map((fl, i) => (
    <Html key={fl.name} position={[hw + 0.6, fl.y + 1.4, hw + 0.6]} zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
      <div className="tag3d" ref={(el) => (refs.current[i] = el)} style={{ opacity: 0 }}>
        <span className="k">{fl.name}<em> · sample</em></span>
        <span className="t" />
      </div>
    </Html>
  ))
}

/* ------------------------------------------------------------------ */
/* Chrome emblem: lobby (01) and offer (07)                            */
/* ------------------------------------------------------------------ */
function Emblem() {
  const geo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(-2, 3); s.lineTo(-2, 0)
    s.absarc(0, 0, 2, Math.PI, Math.PI * 2, false)
    s.lineTo(2, 3); s.lineTo(1.15, 3); s.lineTo(1.15, 0)
    s.absarc(0, 0, 1.15, 0, Math.PI, true)
    s.lineTo(-1.15, 3); s.lineTo(-2, 3)
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.14, bevelSegments: 6, curveSegments: 48 })
    g.center(); return g
  }, [])
  const ref = useRef(), mat = useRef()
  useFrame((_, dt) => {
    const t = G.uTime.value
    ref.current.rotation.y = damp(ref.current.rotation.y, Math.sin(t * 0.35) * 0.45 + S.mouse.x * 0.35, 3, dt)
    ref.current.rotation.x = damp(ref.current.rotation.x, -S.mouse.y * 0.15, 3, dt)
    S.pulse = Math.max(0, S.pulse - dt * 1.5)
    mat.current.envMapIntensity = 1.1 + S.pulse * 1.4
  })
  return (
    <mesh ref={ref} geometry={geo} position={[0, 4.4, 0]} scale={0.92}>
      <meshStandardMaterial ref={mat} color="#ffffff" metalness={1} roughness={0.14} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ */
/* Camera, time, sky changes, chapter flash                            */
/* ------------------------------------------------------------------ */
function Director({ chroma }) {
  const { camera, size } = useThree()
  const cur = useRef(null)
  const fog = useMemo(() => new THREE.Color(), [])
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    if (!S.reduced) G.uTime.value += dt
    const f = S.reduced ? Math.floor(S.f) + 0.6 : S.f
    const [p, t] = samplePath(f)
    const pos = p.clone(), tgt = t.clone()
    const aspect = size.width / size.height
    if (aspect < 1) {
      if (f >= 6.95) { pos.set(0, 3, 21); tgt.set(0, -0.6, 0) }
      else pos.sub(tgt).multiplyScalar(1 + (1 - aspect) * 0.9).add(tgt)
    }
    if (!S.reduced) { pos.x += S.mouse.x * 2.4; pos.y += S.mouse.y * 1.4 }
    if (!cur.current) cur.current = { p: pos.clone(), t: tgt.clone() }
    const k = S.reduced ? 1 : 1 - Math.exp(-dt * 3.2)
    cur.current.p.lerp(pos, k); cur.current.t.lerp(tgt, k)
    camera.position.copy(cur.current.p); camera.lookAt(cur.current.t)
    const fov = aspect < 1 ? 52 : 40
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }

    const dawn = S.f >= 6 && S.f < 7 ? smooth((S.f - 6.05) / 0.8) : 0
    G.uDawn.value = damp(G.uDawn.value, dawn, 3, dt)
    G.uDim.value = damp(G.uDim.value, S.f >= 6.92 ? 1 : 0, 3, dt)
    fog.copy(FOG.dusk).lerp(FOG.dawn, G.uDawn.value).lerp(FOG.dim, G.uDim.value)
    G.uFogColor.value.copy(fog)

    S.flash = Math.max(0, S.flash - dt * 2.2)
    if (chroma.current) chroma.current.offset.set(0.0004 + S.flash * 0.007, 0.0003 + S.flash * 0.004)
  })
  return null
}

export default function Scene() {
  const chroma = useRef()
  const [dpr, setDpr] = useState(S.low ? [1, 1.5] : [1, 2])
  const fx = !S.low && S.webgl2
  return (
    <div className="scene" aria-hidden="true">
      <Canvas
        flat dpr={dpr}
        camera={{ fov: 40, near: 0.5, far: 3000, position: [112, 80, 172] }}
        gl={{ antialias: !fx, powerPreference: 'high-performance', alpha: false }}
        onPointerMissed={() => { S.hover = -1 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); console.warn('[URBAN AI] WebGL context lost') })
          console.info('[URBAN AI] 3D started:', gl.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1')
        }}
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} />
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={5} color="#2fb38f" position={[-5, 1, 4]} scale={[1.2, 9, 1]} />
          <Lightformer form="rect" intensity={3} color="#1a6b5a" position={[5, 0, -4]} scale={[1.2, 9, 1]} />
          <Lightformer form="rect" intensity={9} color="#ffffff" position={[0, 6, 5]} scale={[10, 0.35, 1]} />
          <Lightformer form="rect" intensity={1.5} color="#DDF1EC" position={[0, -5, 3]} scale={[8, 1, 1]} />
        </Environment>
        <Sky />
        <Ground />
        <City />
        {SECTOR.map((s, i) => <ClearTower key={i} index={i} x={s.x} z={s.z} h={s.h} w={s.w} seed={s.seed} lit={0.7} />)}
        <ClearTower index={99} h={HERO.h} w={HERO.w} seed={1.3} lit={0.985} reveal={heroReveal} />
        <Interior />
        <Emblem />
        <Director chroma={chroma} />
        {fx && (
          <EffectComposer multisampling={4}>
            <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.85} luminanceSmoothing={0.2} />
            <ChromaticAberration ref={chroma} offset={[0.0004, 0.0003]} radialModulation={false} />
            <Vignette darkness={0.55} offset={0.25} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  )
}
