import type { Side } from './game/rules'
import type { SceneKey } from './world/art'
import { soundPassage } from './world/renewed/directorSound'

// The table, not the player, sets the resonance. These are short sound
// gestures, never a background loop. Frequencies describe the three props:
// hollow bamboo, a bronze brazier, and a ringing porcelain lotus.
const voices = {
  dawn: { pitch: 1, ring: 0.21, edge: 2.14, air: 1150, note: 587.33 },
  dusk: { pitch: 0.83, ring: 0.32, edge: 2.7, air: 710, note: 392 },
  moon: { pitch: 1.17, ring: 0.49, edge: 2.36, air: 1680, note: 783.99 },
}
export class Sound {
  enabled = true
  private sceneKey: SceneKey = 'dawn'
  private weather = new Set<AudioScheduledSourceNode>()
  private cueing = false
  private strike = 0
  private ctx?: AudioContext
  private route(c: AudioContext) {
    this.ctx = c
    const limiter = c.createDynamicsCompressor()
    this.output = c.createGain()
    this.output.gain.value = 0.6
    this.output.connect(limiter)
    limiter.connect(c.destination)
  }
  private output?: GainNode
  private passages = new Set<() => void>()
  private active = new Set<AudioScheduledSourceNode>()
  setTimbre(key: SceneKey) {
    this.sceneKey = key
  }
  scene(key: SceneKey) {
    if (key === this.sceneKey) return
    this.setTimbre(key)
    if (!this.enabled || !this.ctx || this.ctx.state === 'closed') return
    // A second choice cancels only the previous table's flourish. In
    // particular, never alter the separate transport for a film.
    for (const node of this.weather) node.stop()
    this.weather.clear()
    this.cueing = true
    try {
      const { note, air } = voices[key]
      if (key === 'dawn') {
        this.noise(air / 2, air * 2, 0.62, 0.072, 0, 0.11)
        this.tone(note / 2, note / 2, 0.48, 0.17)
        this.tone(note * 0.75, note * 0.75, 0.51, 0.115, 0.082)
        this.tone(note * 0.94, note, 0.92, 0.087, 0.16, 'sine', 0.061)
      } else if (key === 'dusk') {
        this.drum()
        this.noise(air * 3, air / 2, 0.81, 0.14, 0.07, 0.14)
        this.tone(note * 1.51, note * 1.48, 0.48, 0.059, 0.105, 'triangle')
        this.tone(note, note * 0.99, 0.85, 0.115, 0.21)
      } else {
        this.noise(air, air * 1.7, 0.55, 0.046, 0.08, 0.14)
        this.tone(note / 2, note / 2, 1.09, 0.127)
        this.tone(note, note, 0.95, 0.097, 0.11)
        this.tone(note * 1.5, note * 1.5, 0.85, 0.064, 0.21)
        this.tone(note * 1.504, note * 1.504, 0.79, 0.027, 0.214)
      }
    } finally {
      this.cueing = false
    }
  }
  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.ctx) this.route(new AudioContext())
    if (this.ctx instanceof AudioContext && this.ctx.state === 'suspended') void this.ctx.resume()
  }
  toggle(on: boolean) {
    this.enabled = on
    if (on) {
      this.unlock()
      this.pick()
    } else this.clear()
  }
  clear() {
    for (const o of this.active) {
      try {
        o.stop()
      } catch {}
    }
    this.active.clear()
    this.weather.clear()
    for (const stop of [...this.passages]) stop()
  }
  private source(
    o: AudioScheduledSourceNode,
    delay: number,
    duration: number,
    volume: number,
    filter?: BiquadFilterNode,
    attack = 0.003
  ) {
    const c = this.ctx!,
      v = c.createGain(),
      start = c.currentTime + delay
    if (filter) {
      o.connect(filter)
      filter.connect(v)
    } else o.connect(v)
    v.gain.setValueAtTime(0.0001, start)
    v.gain.exponentialRampToValueAtTime(volume, start + attack)
    v.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    v.connect(this.output!)
    o.start(start)
    o.stop(start + duration + 0.02)
    this.active.add(o)
    if (this.cueing) this.weather.add(o)
    o.onended = () => {
      o.disconnect()
      v.disconnect()
      filter?.disconnect()
      this.active.delete(o)
      this.weather.delete(o)
    }
  }
  tone(f: number, end: number, t: number, v: number, delay = 0, wave: OscillatorType = 'sine', attack = 0.003) {
    const c = this.ctx
    if (!this.enabled || !c) return
    const o = c.createOscillator()
    o.type = wave
    o.frequency.setValueAtTime(f, c.currentTime + delay)
    o.frequency.exponentialRampToValueAtTime(end, c.currentTime + delay + t * 0.84)
    this.source(o, delay, t, v, undefined, attack)
  }
  noise(f: number, end: number, t: number, v: number, delay = 0, attack = 0.003) {
    const c = this.ctx
    if (!this.enabled || !c) return
    const b = c.createBuffer(1, Math.ceil(t * c.sampleRate), c.sampleRate),
      ch = b.getChannelData(0)
    for (let j = 0; j < b.length; j++) ch[j] = Math.random() * 2 - 1
    const node = c.createBufferSource(),
      eq = c.createBiquadFilter()
    node.buffer = b
    eq.type = 'bandpass'
    eq.Q.value = 0.8
    eq.frequency.setValueAtTime(f, c.currentTime + delay)
    eq.frequency.exponentialRampToValueAtTime(end, c.currentTime + delay + t)
    this.source(node, delay, t, v, eq, attack)
  }
  pick() {
    const { note, edge, air } = voices[this.sceneKey]
    this.noise(2600, air, 0.041, 0.178)
    this.tone(note * 1.1, note, 0.094, 0.128)
    this.tone(note * edge, note * edge, 0.142, 0.04)
  }
  illegal() {
    const { pitch } = voices[this.sceneKey]
    this.tone(255 * pitch, 204 * pitch, 0.112, 0.18, 0, 'triangle')
    this.tone(201 * pitch, 148 * pitch, 0.15, 0.16, 0.08, 'triangle')
  }
  lift() {
    const { note, air } = voices[this.sceneKey]
    this.noise(air * 0.42, air * 2, 0.24, 0.16, 0, 0.055)
    this.tone(note * 0.92, note * 1.24, 0.15, 0.079)
    this.noise(air * 1.79, air, 0.15, 0.07, 0.084, 0.027)
  }
  land(side: Side, capture = false) {
    const { pitch, ring, edge, air } = voices[this.sceneKey]
    const hz = (side === 'r' ? 288 : 245) * pitch * (1 + 0.016 * Math.sin(++this.strike * 2.4))
    // The leading tick, board body and high rim decay at different rates.
    this.noise(3980, air, 0.041, 0.44)
    this.tone(hz * 1.1, hz, 0.143, 0.37)
    this.tone(hz * 3.42, hz * 3.17, 0.074, 0.112)
    this.tone(hz * edge, hz * edge * 0.995, ring, 0.127, 0.006)
    this.noise(660, 319, 0.095, 0.16, 0.018)
    if (capture) {
      this.drum(0.017)
      this.noise(air * 2.54, 695, 0.405, 0.29, 0.04, 0.025)
      this.tone(hz * 4.03, hz * 4, 0.36, 0.079, 0.058)
      this.tone(hz * 1.57, hz * 1.49, 0.37, 0.11, 0.092)
    }
  }
  hint() {
    const { note, ring } = voices[this.sceneKey]
    for (const [i, f] of [note * 0.75, note, note * 1.5].entries())
      this.tone(f, f, 0.43 + ring, 0.144 - i * 0.029, i * 0.085)
  }
  drum(t = 0) {
    this.tone(163, 52, 0.62, 0.369, t, 'sine', 0.008)
    this.noise(425, 96, 0.43, 0.36, t)
  }
  check() {
    this.drum()
    const { pitch } = voices[this.sceneKey]
    const root = 330 * pitch
    this.tone(root * 1.085, root, 0.71, 0.177, 0.043, 'triangle')
    this.tone(root * 1.58, root * 1.5, 0.75, 0.126, 0.059)
    this.tone(root * 2.09, root * 2, 0.9, 0.078, 0.115)
    this.noise(2390, 560, 0.51, 0.132, 0.08, 0.049)
  }
  resolve(phase: number, score: readonly number[], family: string) {
    const context = this.ctx
    if (!this.enabled || !context || !this.output || !score[phase]) return
    const channel = context.createGain()
    channel.connect(this.output)
    let cancel: (() => void) | void
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = () => {
      if (timer !== undefined) clearTimeout(timer)
      this.passages.delete(stop)
      channel.disconnect()
      cancel?.()
    }
    try {
      cancel = soundPassage(context, channel, phase, score, family)
    } catch {
      channel.disconnect()
      return
    }
    this.passages.add(stop)
    timer = setTimeout(stop, 3000)
  }
  dispose() {
    this.clear()
    const context = this.ctx
    this.ctx = undefined
    this.output?.disconnect()
    this.output = undefined
    if (context && context.state !== 'closed') void context.close().catch(() => {})
  }
}
