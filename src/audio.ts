import type { Side } from './game/rules'
import { soundPassage } from './world/renewed/directorSound'
export class Sound {
  enabled = true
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
    o.onended = () => {
      o.disconnect()
      v.disconnect()
      filter?.disconnect()
      this.active.delete(o)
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
    this.tone(850, 477, 0.088, 0.138)
    this.noise(3050, 1100, 0.052, 0.27)
  }
  illegal() {
    this.tone(219, 165, 0.15, 0.21)
    this.tone(174, 146, 0.18, 0.18, 0.1)
  }
  lift() {
    this.noise(540, 1690, 0.18, 0.16, 0, 0.04)
    this.tone(767, 872, 0.105, 0.094)
  }
  land(side: Side, capture = false) {
    const k = (side === 'r' ? 1.04 : 0.92) * (0.96 + Math.random() * 0.08)
    this.noise(4100, 1500, 0.057, 0.72)
    for (const [hz, t, v] of [
      [265, 0.14, 0.43],
      [555, 0.093, 0.22],
      [932, 0.071, 0.19],
      [1480, 0.053, 0.166],
      [2330, 0.054, 0.12],
    ]) {
      this.tone(hz * k, hz * k * 0.92, t, v)
    }
    this.noise(690, 360, 0.095, 0.21, 0.016)
    if (capture) {
      this.drum(0)
      this.noise(3200, 830, 0.48, 0.58, 0.04)
      this.tone(1616, 1377, 0.36, 0.12, 0.046)
    }
  }
  hint() {
    for (const [i, f] of [587, 880, 1175].entries()) this.tone(f, f, 0.63, 0.15, i * 0.085)
  }
  drum(t = 0) {
    this.tone(143, 47, 0.7, 0.53, t)
    this.noise(426, 89, 0.46, 0.64, t)
  }
  check() {
    this.drum()
    for (const f of [392, 581, 921]) this.tone(f * 1.05, f, 0.96, 0.18, 0.1, 'triangle')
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
