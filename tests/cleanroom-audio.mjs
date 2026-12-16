// Monitor only sources scheduled by the live Sound.resolve path, never system audio.
// This runs in an isolated Playwright profile, not in the shipped app.
export async function instrument(p) {
  await p.evaluate(async () => {
    const { Sound } = await import('/src/audio.ts')
    const active = new Set()
    let inside = false,
      starts = 0,
      clears = 0,
      calls = 0
    for (const source of [OscillatorNode, AudioBufferSourceNode]) {
      const start = source.prototype.start
      source.prototype.start = function (...args) {
        if (inside) {
          starts++
          active.add(this)
          this.addEventListener('ended', () => active.delete(this), { once: true })
        }
        return start.apply(this, args)
      }
    }
    const disconnect = AudioNode.prototype.disconnect
    AudioNode.prototype.disconnect = function (...args) {
      active.delete(this)
      return disconnect.apply(this, args)
    }
    const { clear, resolve } = Sound.prototype
    Sound.prototype.clear = function (...args) {
      clears++
      return clear.apply(this, args)
    }
    Sound.prototype.resolve = function (...args) {
      calls++
      inside = true
      try {
        return resolve.apply(this, args)
      } finally {
        inside = false
      }
    }
    window.transport = () => ({ starts, calls, clears, live: active.size })
  })
}

export async function audioProbe(p) {
  await instrument(p)
  return p.evaluate(async () => {
    const { Sound } = await import('/src/audio.ts')
    const { soundPassage } = await import('/src/world/renewed/directorSound.ts')
    const s = new Sound()
    const notes = [174, 290, 329, 392]
    s.unlock()
    s.toggle(false)
    s.resolve(0, notes, 'rank')
    const muted = window.transport()
    s.toggle(true)
    s.resolve(2, [320, 380, 0, 421], 'still')
    const rest = window.transport()
    s.resolve(1, notes, 'rank')
    s.resolve(2, notes, 'cannon')
    const overlap = window.transport()
    s.clear()
    const cleared = window.transport()
    s.resolve(3, notes, 'knight')
    const resumed = window.transport()
    s.toggle(false)
    const stopped = window.transport()
    const renders = []
    // Verify real PCM, including a mid-note cancellation, in an isolated graph.
    for (const family of ['rank', 'knight', 'cannon', 'still']) {
      for (let phase = 0; phase < 4; phase++) {
        const sampleRate = 48000
        const context = new OfflineAudioContext(2, sampleRate * 2, sampleRate)
        const cancel = soundPassage(context, context.destination, phase, notes, family)
        const suspend = phase === 2 ? context.suspend(0.095) : null
        const result = context.startRendering()
        if (suspend) {
          await suspend
          cancel()
          cancel()
          await context.resume()
        }
        const pcm = await result
        let peak = 0,
          tail = 0,
          energy = 0
        const cutoff = sampleRate * (suspend ? 0.11 : 1.6)
        for (let channel = 0; channel < 2; channel++) {
          const wave = pcm.getChannelData(channel)
          for (let k = 0; k < wave.length; k++) {
            const amp = Math.abs(wave[k])
            peak = Math.max(peak, amp)
            if (k >= cutoff) tail = Math.max(tail, amp)
            energy += amp * amp
          }
        }
        renders.push({ family, phase, peak, tail, energy })
      }
    }
    return { muted, rest, overlap, cleared, resumed, stopped, renders }
  })
}
