// Quiet room tone per chapter, made in the browser (no audio files).
// Off by default; only starts from the sound toggle click.

let ctx, master, filt, oscs = []
const BASE = [55, 58.27, 49, 65.41, 61.74, 73.42, 82.41, 43.65]

function init() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  master = ctx.createGain(); master.gain.value = 0
  filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420
  filt.connect(master); master.connect(ctx.destination)

  // soft brown noise = air of a room
  const len = ctx.sampleRate * 4
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0); let last = 0
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2 }
  const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true
  const ng = ctx.createGain(); ng.gain.value = 0.35
  noise.connect(ng); ng.connect(filt); noise.start()

  // two low tones, slightly detuned
  for (const [mul, g] of [[1, 0.05], [1.5, 0.025]]) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = BASE[0] * mul
    const og = ctx.createGain(); og.gain.value = g
    o.connect(og); og.connect(filt); o.start(); oscs.push([o, mul])
  }
}

export async function soundOn(sec = 0) {
  try {
    if (!ctx) init()
    await ctx.resume()
    soundSection(sec)
    master.gain.setTargetAtTime(0.5, ctx.currentTime, 0.6)
    return true
  } catch { return false }
}

export function soundOff() {
  if (ctx && master) master.gain.setTargetAtTime(0, ctx.currentTime, 0.3)
}

export function soundSection(i) {
  if (!ctx) return
  const t = ctx.currentTime
  for (const [o, mul] of oscs) o.frequency.setTargetAtTime(BASE[i] * mul * (mul > 1 ? 1.003 : 1), t, 1.2)
  filt.frequency.setTargetAtTime(320 + i * 50, t, 1.2)
}
