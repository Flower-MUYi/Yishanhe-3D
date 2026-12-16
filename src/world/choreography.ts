import * as T from 'three'
import { rng, softSpot } from './art'
import { PI, bake, box, coat, group, oval, ring, shaft, turn } from './forms'
import { chain, chariot, gate, mallet, type Paint } from './relics'
import { beast } from './beast'

export const sat = (x: number) => Math.max(0, Math.min(1, x))
export const part = (x: number, a: number, b: number) => sat((x - a) / (b - a))
export const smooth = (x: number, a = 0, b = 1) => {
  const v = part(x, a, b)
  return v * v * (3 - 2 * v)
}
export const steps = [-1, 1]
export function aura(root: T.Group, c: string | number, size: number, x = 0, y = 0, z = 0) {
  const o = new T.Sprite(
    new T.SpriteMaterial({
      map: softSpot('rgba(255,255,255,', 0.93),
      transparent: true,
      opacity: 0.49,
      color: c,
      blending: T.AdditiveBlending,
      depthWrite: false,
    })
  )
  o.scale.setScalar(size)
  o.position.set(x, y, z)
  root.add(o)
  return o
}

// Mountain ledge for 列马车: five-sided inkstone pillars with worn gold veins.
// A stepped silhouette makes the leap legible in a narrow portrait viewport.
function ledge(root: T.Group, p: Paint) {
  const bench = group(root, -1.85, 0, -0.68)
  const random = rng(322),
    stone = coat('#332534', 0.22, 0.48)
  for (let j = 0; j < 15; j++) {
    const a = j * 2.4,
      r = 0.195 * Math.sqrt(j)
    const shelf = group(bench, r * Math.cos(a), 0, r * Math.sin(a))
    shelf.rotation.y = a * 0.66
    const radius = 0.195 + 0.12 * random()
    const top = 0.864 - 0.77 * r * r + 0.08 * random()
    const model = turn(
      shelf,
      j % 3 === 0 ? p.dark : stone,
      [
        [0, -0.03],
        [radius * 1.38, -0.02],
        [radius * 0.92, top * 0.53],
        [radius, top * 0.82],
        [radius * 0.76, top],
        [0, top],
      ],
      5
    )
    model.rotation.z = 0.18 * (random() - 0.5)
    const vein = turn(
      shelf,
      p.gold,
      [
        [radius * 1.008, top * 0.811],
        [radius * 1.005, top * 0.827],
      ],
      5
    )
    vein.rotation.z = model.rotation.z
  }
  bake(bench)
  return bench
}

// One articulated ensemble per martial piece. Rig movement and its supporting
// brushwork share film time; the other seven ensembles live in motifMystic.
export function choreograph(root: T.Group, id: string, p: Paint) {
  const tracks: ((t: number) => void)[] = []
  function cannon(x: number, z: number, start: number, end: number, size: number, arc: number) {
    const { base, roll } = chariot(root, p, true)
    const side = Math.sign(x)
    base.scale.setScalar(size)
    const yaw = side > 0 ? PI - 0.18 : 0.18
    const comet = group(root)
    const seed = oval(comet, p.edge, [0.104, 0.094, 0.094], [0, 0, 0])
    seed.castShadow = false
    const shine = aura(comet, '#ffba6c', 0.74)
    // A thin comet of three diminishing golden rice grains; no particle shower.
    for (let i = 0; i < 3; i++) {
      const f = 1 - i * 0.26
      oval(
        comet,
        i === 1 ? p.gold : p.edge,
        [0.095 * f, 0.028 * f, 0.033 * f],
        [side * (0.21 + i * 0.171), 0, 0],
        10
      ).castShadow = false
    }
    tracks.push((t) => {
      const enter = smooth(t, 0.014, start - 0.056)
      const leave = smooth(t, 0.817, 1)
      const f = part(t, start, end)
      const kick = Math.sin(PI * part(t, start, start + 0.083)) * 0.143
      const pay = enter * 2.28 - kick - 0.292 * leave
      base.position.set(x + side * (2.28 - pay), 0.012, z + 0.13 * (1 - enter))
      base.rotation.y = yaw + 0.26 * side * (1 - enter) - side * 0.134 * leave
      roll((pay * side) / (0.56 * size))
      comet.visible = f > 0 && f < 1
      const from = x - side * 1.009 * size
      const y0 = 1.107 * size
      comet.position.set(from * (1 - f), y0 * (1 - f) + 0.39 * f + arc * 4 * f * (1 - f), z * (1 - f))
      comet.rotation.z = Math.atan((0.39 - y0 + arc * 4 * (1 - 2 * f)) / -from)
      comet.scale.setScalar(0.66 + 0.35 * Math.sin(PI * f))
      shine.material.opacity = 0.35 + 0.29 * Math.sin(PI * f)
    })
  }
  if (id === 'echo') {
    // The first and second pulses arrive on different beats and depths.
    cannon(-2.01, -0.64, 0.306, 0.558, 0.94, 0.79)
    cannon(2.04, 0.084, 0.433, 0.663, 0.97, 0.52)
  }
  const tiger = id === 'tiger',
    cliff = id === 'cliff',
    fire = id === 'blaze'
  if (tiger || cliff || fire || id === 'rider') {
    const { rig, pose } = beast(root, tiger, id === 'rider')
    const size = tiger ? 1.09 : cliff ? 0.91 : fire ? 1.01 : 0.939
    rig.name = 'rig:' + id
    rig.scale.setScalar(size)
    if (id === 'rider') cannon(2.24, -0.61, 0.413, 0.658, 0.72, 0.82)
    const cliffEdge = cliff ? ledge(root, p) : undefined
    // Four signatures: bounding tiger, late cliff descent, charging red horse,
    // rearing ivory horse. Clamp the ending to a held profile, not a blank stage.
    const takeoff = tiger ? 0.338 : cliff ? 0.423 : fire ? 0.283 : 0.39
    const height = tiger ? 0.854 : cliff ? 0.487 : fire ? 0.645 : 0.53
    tracks.push((t) => {
      const run = smooth(t, 0.002, takeoff - 0.042)
      const crouch = Math.sin(PI * part(t, takeoff - 0.112, takeoff))
      const flight = part(t, takeoff, 0.687)
      const landing = smooth(t, 0.686, 0.923)
      const jump = 4 * flight * (1 - flight)
      const pace = t * (fire ? 42 : tiger ? 30 : 34) - landing * 1.2
      const x0 = cliff ? -1.84 : -1.473
      const x =
        x0 -
        (1 - run) * (cliff ? 0.47 : 1.83) +
        flight * (cliff ? 2.039 : tiger ? 1.81 : fire ? 2.13 : 1.155) +
        landing * (fire ? 1.18 : tiger ? 1.27 : cliff ? 1.16 : 0.42)
      const y =
        (cliff ? 0.86 * (1 - flight) : 0) +
        height * jump +
        0.045 * Math.abs(Math.sin(pace * 1.19)) * (1 - landing)
      const z = -0.743 + flight * (tiger ? 1.11 : cliff ? 0.975 : fire ? 1.22 : 0.42) + 0.05 * landing
      rig.position.set(x, y + 0.037 - 0.045 * crouch, z)
      rig.rotation.set(
        0.044 * jump,
        (tiger ? -0.34 : -0.24) - 0.102 * Math.sin(t * 7) + landing * (tiger ? -0.339 : 0.243),
        0.083 * jump - 0.108 * flight + 0.106 * landing - 0.045 * crouch
      )
      pose(pace, jump * (tiger ? 0.38 : 0.67) + crouch * 0.17)
      if (cliffEdge) cliffEdge.position.y = -0.92 * (1 - smooth(t, 0.006, 0.234))
    })
  }
  if (id === 'twin' || id === 'clamp') {
    for (const sign of steps) {
      const gun = id === 'clamp' && sign === 1
      const { base, roll } = chariot(root, p, gun)
      const s = gun ? 0.918 : 0.852
      base.scale.setScalar(s)
      const delay = sign === 1 ? 0.068 : 0
      tracks.push((t) => {
        const enter = smooth(t, 0.012 + delay, 0.315 + delay)
        const answer = smooth(t, 0.319 + delay, 0.618 + delay * 0.55)
        const withdraw = smooth(t, 0.729, 0.975)
        const advance = 2.14 * enter + answer * (gun ? 0.193 : id === 'twin' ? 0.895 : 0.636) - 0.29 * withdraw
        const y = gun ? 0.017 : 0
        const z = sign * (id === 'twin' ? 0.655 : 0.444) - 0.247 + 0.12 * (1 - enter)
        base.position.set(sign * (4.451 - advance), y, z)
        base.rotation.y =
          (sign === 1 ? PI : 0) -
          sign * (0.29 * (1 - answer) + 0.12 * withdraw) +
          (id === 'twin' ? 0.074 : 0.014)
        roll((sign * advance) / (0.56 * s))
      })
    }
  }
  if (id === 'thunder') {
    for (const sign of steps) {
      const obj = mallet(root, p)
      obj.scale.setScalar(0.898)
      const light = aura(obj, '#afa1ff', 1.21, 0, 0.36, 0)
      tracks.push((t) => {
        const gather = smooth(t, 0.024, 0.392)
        const d = part(t, 0.456, 0.664),
          fall = d * d * (2 - d)
        const recover = smooth(t, 0.755, 0.966)
        obj.position.set(
          sign * (1.6 - 0.39 * gather - 0.86 * fall + 0.864 * recover),
          0.245 + 1.11 * (1 - fall) + (1 - gather) * 1.89 + 0.6 * recover + 0.044 * Math.sin(t * 10),
          sign * 0.106
        )
        obj.rotation.y = 0.176 * sign + 0.135 * Math.sin(t * 9)
        obj.rotation.z = sign * (0.23 - 0.302 * gather - 0.618 * fall + 0.35 * recover)
        light.material.opacity = 0.122 + 0.266 * fall - 0.21 * recover
      })
    }
  }
  if (id === 'gate') {
    for (const sign of steps) {
      const door = gate(root, p, sign)
      const bind = chain(root, p, 11)
      const lock = group(root)
      box(lock, p.bronze, [1.924, 0.222, 0.277], [0, 0, 0], 0.033)
      box(lock, p.gold, [1.89, 0.061, 0.023], [0, 0.003, 0.142], 0.011)
      for (const x of [-0.814, 0.814]) box(lock, p.gold, [0.08, 0.247, 0.309], [x, 0, 0], 0.016)
      bake(lock)
      tracks.push((t) => {
        const close = smooth(t, 0.124, 0.575),
          slide = smooth(t, 0.497, 0.66),
          relax = smooth(t, 0.702, 0.95)
        door.position.set(sign * (0.807 + (1 - close) * 1.32), -0.015, 1.024)
        door.rotation.y = sign * (1 - close) * 1.148
        bind.rotation.z = sign * (1.295 + 0.107 * (1 - slide) - 0.067 * relax)
        bind.position.set(sign * (1.984 + (1 - slide) * 2.41), 0.763 + 0.044 * relax, 1.493)
        lock.position.set(sign * (0.962 + (1 - slide) * 2.2), 1.135, 1.27)
      })
    }
  }
  if (id === 'cross') {
    const sky = group(root)
    oval(sky, p.gem, [0.461, 0.461, 0.461], [0, 0, 0], 36)
    const halo = aura(sky, '#ffb862', 1.476)
    const meridian = group(sky)
    for (let i = 0; i < 3; i++) {
      const hoop = ring(meridian, i === 1 ? p.edge : p.gold, 0.531 + i * 0.047, 0.016, 0)
      hoop.rotation.set(i * 0.69, i * 0.87, i * 1.09)
    }
    for (const s of steps) shaft(meridian, p.gold, [0, 0.63 * s, 0], [0, 0.736 * s, 0], 0.075, 0.001, 7)
    bake(meridian)
    tracks.push((t) => {
      const h = smooth(t, 0.108, 0.376),
        drop = part(t, 0.418, 0.663),
        after = smooth(t, 0.69, 0.845)
      sky.position.y = 2.78 + 0.62 * (1 - h) - drop * drop * 1.88
      meridian.rotation.set(t * 5, t * 2, 0)
      sky.scale.setScalar(Math.max(0.001, (0.25 + h * 0.759) * (1 - after)))
      halo.material.opacity = 0.2 + 0.245 * drop
    })
  }
  return (t: number) => tracks.forEach((track) => track(t))
}
