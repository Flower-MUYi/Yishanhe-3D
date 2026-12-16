/**
 * Four small models of resonant objects. The family determines their material,
 * the miniature supplies the actual four pitches. There are no samples and no
 * wall clock or RNG dependencies in the excitation.
 */
type Voice = {
  partials: readonly (readonly [multiple: number, amplitude: number, decay: number])[]
  duration: number
  attack: number
  bend: number
  strike: number
}

const voices: Record<string, Voice> = {
  // A taut plucked string and the low note returned by its bridge.
  rank: {
    partials: [
      [1, 0.61, 1],
      [2.002, 0.2, 0.51],
      [3.012, 0.09, 0.3],
      [0.5, 0.1, 0.82],
    ],
    duration: 0.88,
    attack: 0.004,
    bend: 1.012,
    strike: 0.047,
  },
  // A round clay cavity; the lip's resonances fall away before the body.
  cannon: {
    partials: [
      [0.5, 0.46, 1],
      [1, 0.32, 0.86],
      [1.61, 0.15, 0.42],
      [2.76, 0.07, 0.25],
    ],
    duration: 1.07,
    attack: 0.006,
    bend: 1.19,
    strike: 0.092,
  },
  // A pair of wooden blocks. A softer displaced note follows the first tap.
  knight: {
    partials: [
      [1, 0.52, 1],
      [1.501, 0.23, 0.78],
      [2.31, 0.16, 0.38],
      [3.18, 0.09, 0.23],
    ],
    duration: 0.52,
    attack: 0.0035,
    bend: 1.038,
    strike: 0.084,
  },
  // Slowly bowed, near-unison crystal. The score may deliberately leave rests.
  still: {
    partials: [
      [1, 0.41, 0.92],
      [1.004, 0.29, 1],
      [2.006, 0.14, 0.75],
      [0.5, 0.16, 0.89],
    ],
    duration: 1.3,
    attack: 0.054,
    bend: 0.996,
    strike: 0.008,
  },
}

export function soundPassage(
  context: AudioContext,
  destination: AudioNode,
  phase: number,
  score: readonly number[],
  family: string
): (() => void) | undefined {
  const hz = score[phase]
  if (!Number.isFinite(hz) || hz <= 0 || context.state === 'closed') return
  const voice = voices[family] ?? voices.still
  const pitch = Math.max(65, Math.min(1250, hz))
  const t0 = context.currentTime + 0.006
  const length = voice.duration * (phase === 3 ? 1.17 : 1)
  const pan = context.createStereoPanner()
  pan.pan.value = [-0.235, 0.215, -0.085, 0][phase] ?? 0
  pan.connect(destination)

  const sources = new Set<AudioScheduledSourceNode>()
  const sockets = new Set<AudioNode>()
  let finished = false
  function stop() {
    if (finished) return
    finished = true
    for (const node of sources) {
      node.onended = null
      node.stop()
      node.disconnect()
    }
    for (const node of sockets) node.disconnect()
    pan.disconnect()
    sockets.clear()
    sources.clear()
  }
  function emit(
    source: AudioScheduledSourceNode,
    start: number,
    gain: number,
    duration: number,
    attack: number
  ) {
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(0, start)
    envelope.gain.linearRampToValueAtTime(gain, start + attack)
    envelope.gain.exponentialRampToValueAtTime(0.00001, start + duration)
    source.connect(envelope).connect(pan)
    sockets.add(envelope)
    sources.add(source)
    source.onended = () => {
      source.disconnect()
      envelope.disconnect()
      sockets.delete(envelope)
      sources.delete(source)
      if (!sources.size) stop()
    }
    source.start(start)
    source.stop(start + duration + 0.005)
  }
  const weight = [0.21, 0.24, 0.28, 0.245][phase] ?? 0.22
  for (const [multiple, amplitude, decay] of voice.partials) {
    const oscillator = context.createOscillator()
    oscillator.frequency.setValueAtTime(multiple * pitch * voice.bend, t0)
    oscillator.frequency.exponentialRampToValueAtTime(multiple * pitch, t0 + 0.067)
    emit(oscillator, t0, amplitude * weight, length * decay, voice.attack)
  }
  if (family === 'knight') {
    const response = context.createOscillator()
    response.frequency.value = pitch * 0.751
    emit(response, t0 + 0.087, weight * 0.36, 0.23, 0.003)
  }
  // The short dry sound of contact. A deterministic low-pass random walk
  // suppresses brittle high frequencies on phones.
  const noise = context.createBuffer(1, Math.ceil(0.064 * context.sampleRate), context.sampleRate)
  const contact = noise.getChannelData(0)
  let seed = (Math.round(pitch * 13) + phase * 73 + 29) >>> 0
  let last = 0
  for (let i = 0; i < contact.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    last = last * 0.69 + (seed / 2147483648 - 1) * 0.31
    contact[i] = last
  }
  const tap = context.createBufferSource()
  tap.buffer = noise
  emit(tap, t0, voice.strike, 0.061, 0.002)
  return stop
}
