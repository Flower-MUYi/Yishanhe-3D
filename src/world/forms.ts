import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { TAU, softSpot } from './art'
export type V = [number, number, number]
export const vec = (...v: V) => new T.Vector3(...v)
export const PI = Math.PI
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function coat(
  color: T.ColorRepresentation,
  metalness = 0.03,
  roughness = 0.48,
  opts: T.MeshStandardMaterialParameters = {}
) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, ...opts })
}
export function glow(color: T.ColorRepresentation, alpha = 1) {
  return new T.MeshBasicMaterial({
    color,
    transparent: alpha < 1,
    opacity: alpha,
    depthWrite: alpha === 1,
    side: T.DoubleSide,
  })
}
export function mesh<G extends T.BufferGeometry, M extends T.Material>(
  parent: T.Object3D,
  geometry: G,
  material: M,
  x = 0,
  y = 0,
  z = 0
) {
  const obj = new T.Mesh(geometry, material)
  obj.position.set(x, y, z)
  obj.castShadow = !material.transparent
  obj.receiveShadow = true
  parent.add(obj)
  return obj
}
export function box(parent: T.Object3D, mat: T.Material, d: V, p: V, bevel = 0) {
  return mesh(parent, bevel ? new RoundedBoxGeometry(...d, 2, bevel) : new T.BoxGeometry(...d), mat, ...p)
}
export function oval(parent: T.Object3D, mat: T.Material, d: V, p: V, n = 20) {
  const piece = mesh(parent, new T.SphereGeometry(1, n, Math.max(8, n / 2)), mat, ...p)
  piece.scale.set(...d)
  return piece
}
export function ring(parent: T.Object3D, mat: T.Material, r: number, tube: number, y: number, n = 64) {
  const rim = mesh(parent, new T.TorusGeometry(r, tube, 8, n), mat, 0, y, 0)
  rim.rotation.x = -PI / 2
  return rim
}
export function turn(parent: T.Object3D, mat: T.Material, profile: number[][], n = 56) {
  return mesh(
    parent,
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      n
    ),
    mat
  )
}
export function strip(parent: T.Object3D, mat: T.Material, pts: V[], radius: number, closed = false) {
  const curve = new T.CatmullRomCurve3(
    pts.map((a) => vec(...a)),
    closed
  )
  return mesh(parent, new T.TubeGeometry(curve, Math.max(12, pts.length * 4), radius, 7, closed), mat)
}
export function shaft(parent: T.Object3D, mat: T.Material, a: V, b: V, r: number, r2 = r, n = 16) {
  const d = vec(...b).sub(vec(...a)),
    m = vec(...a).addScaledVector(d, 0.5)
  const o = mesh(parent, new T.CylinderGeometry(r2, r, d.length(), n), mat, m.x, m.y, m.z)
  o.quaternion.setFromUnitVectors(vec(0, 1, 0), d.normalize())
  return o
}
export function flat<M extends T.Material>(parent: T.Object3D, mat: M, w: number, d: number, y: number) {
  const s = mesh(parent, new T.PlaneGeometry(w, d), mat, 0, y, 0)
  s.rotation.x = -PI / 2
  s.castShadow = false
  return s
}
export function shade(parent: T.Object3D, size: number, y: number, density = 0.74) {
  const m = new T.MeshBasicMaterial({
    map: softSpot('rgba(36,14,6,', density),
    transparent: true,
    depthWrite: false,
  })
  return flat(parent, m, size, size, y)
}
// Bake immobile parts into one draw per material. Only pass owned geometries.
export function bake(root: T.Group) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  const bins = new Map<T.Material, T.BufferGeometry[]>()
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const mat = o.material as T.Material
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    o.geometry.dispose()
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld))
    if (!(mat as T.MeshStandardMaterial).map) g.deleteAttribute('uv')
    if (!bins.has(mat)) bins.set(mat, [])
    bins.get(mat)!.push(g)
  })
  root.clear()
  for (const [m, geos] of bins) {
    const merged = mergeGeometries(geos)
    for (const g of geos) g.dispose()
    if (merged) mesh(root, merged, m)
  }
  return root
}
export function release(root: T.Object3D) {
  const seen = new Set<unknown>()
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points || o instanceof T.Sprite) {
      if (o.geometry && !seen.has(o.geometry)) {
        seen.add(o.geometry)
        o.geometry.dispose()
      }
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (seen.has(mat)) continue
        seen.add(mat)
        for (const slot of ['map', 'bumpMap', 'alphaMap', 'normalMap', 'roughnessMap']) mat[slot]?.dispose()
        mat.dispose()
      }
    }
  })
  root.removeFromParent()
}
export function petalGeometry(length: number, width: number, curl: number) {
  const g = new T.PlaneGeometry(1, 1, 10, 14),
    attr = g.attributes.position
  for (let i = 0; i < attr.count; i++) {
    const u = attr.getX(i) * 2,
      v = attr.getY(i) + 0.5
    const bell = Math.sin(PI * v) ** 0.68 * (0.8 + v * 0.36)
    const x = u * bell * width
    const y = curl * (v * v + 0.2 * (u * u) * bell) - 0.04 * Math.sin(v * TAU) + 0.012 * Math.cos(11 * u) * bell
    attr.setXYZ(i, x, y, v * length)
  }
  g.computeVertexNormals()
  return g
}
export function lotus(parent: T.Group, petal: T.Material, heart: T.Material, tip: T.Material, layers = 3) {
  petal.side = T.DoubleSide
  const leaves: { obj: T.Mesh; layer: number; tilt: number }[] = []
  for (let l = 0; l < layers; l++) {
    const n = 11 - l * 2,
      geo = petalGeometry(1 - l * 0.155, 0.28 - l * 0.019, 0.25 + 0.07 * l)
    for (let j = 0; j < n; j++) {
      const socket = group(parent, 0, 0.04 * l, 0)
      socket.rotation.y = (TAU * j) / n + 0.41 * l
      const obj = mesh(socket, geo, petal, 0, 0, 0.044)
      const tilt = -0.04 - l * 0.24 - (j % 3) * 0.045
      obj.rotation.x = tilt
      leaves.push({ obj, layer: l, tilt })
    }
  }
  oval(parent, heart, [0.21, 0.14, 0.21], [0, 0.15, 0])
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4,
      r = 0.13 + 0.08 * Math.sin(i * 3),
      x = r * Math.sin(a),
      z = r * Math.cos(a)
    shaft(parent, heart, [0.6 * x, 0.18, 0.6 * z], [x, 0.31, z], 0.008, 0.005, 6)
    oval(parent, tip, [0.021, 0.049, 0.021], [x, 0.317, z], 8)
  }
  return leaves
}
