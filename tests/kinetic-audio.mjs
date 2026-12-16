// Offline rendering checks the exact shipped Sound class. No microphone,
// speaker volume or system sound is used.
import { Sound } from '../src/audio.ts'

const family = ['dawn', 'dusk', 'moon']
const actions = [
  ['move', (s) => s.land('r', false)],
  ['capture', (s) => s.land('r', true)],
  ['check', (s) => s.check()],
  ['hint', (s) => s.hint()],
]
function synth() {
  const hz = 48000
  const ctx = new OfflineAudioContext(2, hz * 2, hz)
  const s = new Sound()
  // Test only: use the same mixer route with a real OfflineAudioContext.
  s.route(ctx)
  return { ctx, s, hz }
}
function summarize(buf, hz) {
  let max = 0,
    energy = 0,
    tail = 0,
    a = 0,
    b = 0
  for (let c = 0; c < 2; c++) {
    const wave = buf.getChannelData(c)
    for (let i = 0; i < wave.length; i++) {
      const sample = wave[i]
      max = Math.max(max, Math.abs(sample))
      energy += sample * sample
      if (i >= 0.2 * hz) tail = Math.max(tail, Math.abs(sample))
      a += sample * Math.sin(i * 0.096742)
      b += sample * Math.sin(i * 0.128267)
    }
  }
  return { max, energy, tail, fingerprint: [a, b, energy].map((k) => k.toFixed(5)).join('|') }
}
export async function run() {
  const profiles = []
  for (const key of family) {
    for (const [event, play] of actions) {
      const { ctx, s, hz } = synth()
      s.setTimbre(key)
      play(s)
      profiles.push({ key, event, ...summarize(await ctx.startRendering(), hz) })
    }
    const { ctx, s, hz } = synth()
    s.setTimbre(key === 'dawn' ? 'moon' : 'dawn')
    s.scene(key)
    profiles.push({ key, event: 'scene', ...summarize(await ctx.startRendering(), hz) })
  }
  const { ctx, s, hz } = synth()
  s.resolve(3, [196, 220, 345, 392], 'still')
  s.scene('dusk')
  const cursor = ctx.suspend(0.092)
  const rendered = ctx.startRendering()
  await cursor
  const before = { film: s.passages.size, weather: s.weather.size }
  const previous = [...s.weather]
  s.scene('moon')
  const switchTo = {
    film: s.passages.size,
    weather: s.weather.size,
    reused: previous.some((a) => s.weather.has(a)),
  }
  s.toggle(false)
  const after = { film: s.passages.size, weather: s.weather.size, board: s.active.size }
  await ctx.resume()
  return { profiles, before, switchTo, after, stop: summarize(await rendered, hz) }
}
