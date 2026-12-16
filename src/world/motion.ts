import * as T from 'three'
import { TAU, rng } from './art'
import { coat, glow, group, mesh, ring, vec } from './forms'
import { place } from './board'
import type { Side } from '../game/rules'

export function impact(
  parent: T.Group,
  square: number,
  side: Side,
  capture: boolean,
  check: boolean,
  direction: T.Vector3,
  light: boolean
) {
  const root = group(parent)
  root.position.copy(place(square, 0.099))
  const m = glow(side === 'r' ? '#df8b31' : '#168579', 0.8)
  const white = glow('#fff6b2', 0.96)
  const pulse = ring(root, m, 1, 0.031, 0),
    trace = ring(root, white, 1, 0.01, 0.016)
  const random = rng(997 + square)
  const matte = coat(side === 'r' ? '#1c3234' : '#f6daa6', 0.33, 0.39)
  const gold = coat('#f7c367', 0.52, 0.26)
  const cells = Array.from({ length: capture ? (light ? 11 : 21) : 0 }, (_, i) => {
    const theta = (i * TAU) / (light ? 11 : 21) + random() * 0.1
    const goldShard = i % 3 === 0
    const geo =
      i % 2 ? new T.CylinderGeometry(0.41, 0.39, 0.144, 5, 1, false, 0, 0.341) : new T.TetrahedronGeometry(0.11)
    geo.center()
    const shard = mesh(root, geo, goldShard ? gold : matte)
    const d = vec(Math.sin(theta), 0, Math.cos(theta))
    const v = d
      .clone()
      .multiplyScalar(1.65 + random() * 2.39)
      .addScaledVector(direction, 0.91)
    v.y = 1.96 + random() * 2.31
    return { shard, d, v, angle: random() * 6, spin: random() * 13 }
  })
  const glints = Array.from({ length: capture || check ? (light ? 7 : 19) : 0 }, () => {
    const glow = mesh(root, new T.OctahedronGeometry(0.023, 0), white)
    const a = random() * TAU
    return { glow, a, r: 0.71 + random() * 1.35, h: random() * 1.74 }
  })
  return (u: number) => {
    const t = u * 0.57
    const wave = 1 - (1 - u) ** 3
    m.opacity = 0.86 * (1 - u) ** 2
    white.opacity = 1 - u
    pulse.scale.setScalar(0.432 + wave * (capture ? 1.07 : 0.27))
    trace.scale.setScalar(0.471 + wave * (capture ? 0.82 : 0.16))
    for (const { shard, d, v, spin, angle } of cells) {
      shard.position.copy(d).multiplyScalar(0.29).addScaledVector(v, t)
      const y = 0.079 + t * v.y - 9.34 * t * t
      shard.position.y = Math.max(0.006, y)
      shard.rotation.set(spin * t, angle + t * 17, d.x * 9 * t)
      shard.scale.setScalar((1 - u * u) * (y > 0 ? 0.68 : 0.43))
    }
    for (const { glow, a, r, h } of glints) {
      glow.position.set(Math.sin(a) * wave * r, 4 * h * u * (1 - u), Math.cos(a) * wave * r)
      glow.rotation.z = a + 9 * u
      glow.scale.set(1 - u, 3 * (1 - u), 1 - u)
    }
  }
}
export function brushTrail(parent: T.Group, a: T.Vector3, b: T.Vector3, capture: boolean) {
  const delta = b.clone().sub(a)
  const side = delta
    .clone()
    .normalize()
    .cross(vec(0, 1, 0))
  const brush = group(parent)
  const streaks = [0, 0.086, -0.087].map((d, j) => {
    const material = glow(j ? '#fff8bf' : capture ? '#ffb133' : '#f4d78e', 0.5)
    const path = new T.BufferGeometry()
    path.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(66), 3))
    const triangles = []
    for (let i = 0; i < 20; i += 2) triangles.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
    path.setIndex(triangles)
    const o = mesh(brush, path, material)
    o.frustumCulled = false
    return { path, material, d, j }
  })
  return (k: number, height: number) => {
    const tip = a.clone()
    brush.visible = k > 0.02 && k < 0.992
    for (const { path, material, d, j } of streaks) {
      const attr = path.attributes.position
      for (let n = 0; n <= 10; n++) {
        const x = n / 10,
          t = Math.max(0, k - (1 - x) * 0.61)
        for (const sign of [-1, 1]) {
          tip
            .copy(a)
            .addScaledVector(delta, t)
            .addScaledVector(side, d + sign * (j ? 0.008 : 0.043) * x)
          tip.y += 0.12 + height * 4 * t * (1 - t)
          attr.setXYZ(n * 2 + (sign > 0 ? 1 : 0), tip.x, tip.y, tip.z)
        }
      }
      material.opacity = Math.sin(k * Math.PI) * (j ? 0.7 : 0.48)
      attr.needsUpdate = true
    }
  }
}
