import {
  BufferGeometry, BoxGeometry, CatmullRomCurve3, CurvePath, CylinderGeometry,
  DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry,
  LineCurve3, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
  type Material, type Object3D,
} from 'three'
import type { Passage } from './contract.ts'

export type Point = readonly [x: number, z: number]
export type Knot = readonly [x: number, y: number, z: number]
type Surface = string | Material
type Motion = (t: number) => void
type Role = 'general' | 'knight' | 'rook' | 'adviser'
export const gold = '#e8b764'
export const ink = '#172329'
export const bone = '#ffe8ad'
export const at = (p: Point, h = .092): Knot => [p[0], h, p[1]]
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function ease(t: number, a: number, b: number) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
export function bump(t: number, a: number, b: number) {
  const k = ease(t, a, b)
  return 4 * k * (1 - k)
}
export function polar(p: Point, r: number, a: number): Point {
  return [p[0] + Math.cos(a) * r, p[1] - Math.sin(a) * r]
}

// Hand-cut strokes on the crowns. These stay crisp in an offscreen render,
// independent of installed fonts, canvas textures, or the host's language.
const cuts = {
  马: [[18,12,73,12,69,48],[30,24,25,50,87,50,82,86,74,92,63,89],[9,70,69,68]],
  车: [[12,25,87,22],[47,6,21,52,81,50],[55,34,55,94],[7,74,93,71]],
  士: [[7,42,93,38],[49,7,50,86],[19,87,82,85]],
  仕: [[33,9,23,30,8,48],[23,32,23,92],[38,44,93,41],[65,9,65,85],[40,86,91,85]],
  帅: [[10,24,10,65],[28,9,28,53,24,74,14,90],[45,78,45,30,89,30,89,74,86,78,80,77],[66,7,66,94]],
  将: [[8,23,18,38],[27,9,27,91],[8,72,25,57],[55,8,48,19,38,24],
    [51,16,86,16,74,31,56,41,39,46],[51,28,58,35],[39,57,94,55],
    [78,39,78,87,73,92,64,91],[48,66,57,78]],
}
type Mark = keyof typeof cuts
function lettering(mark: Mark) {
  const vertices: number[] = []
  const width = mark === '将' || mark === '帅' ? 3.85 : 4.95
  function point(x: number, z: number) {
    vertices.push((x - 50) * .00624, 0, (z - 50) * .00624)
  }
  for (const stroke of cuts[mark]) {
    for (let i = 2; i < stroke.length; i += 2) {
      const x = stroke[i - 2]!, z = stroke[i - 1]!, a = stroke[i]!, b = stroke[i + 1]!
      const r = width / Math.hypot(a - x, b - z)
      const dx = (b - z) * r, dz = (x - a) * r
      const u = x + .76 * dz, v = z - .76 * dx
      const f = a - .78 * dz, g = b + .78 * dx
      point(u + .63 * dx, v + .63 * dz); point(f + dx, g + dz); point(u - dx, v - dz)
      point(f + dx, g + dz); point(f - .83 * dx, g - .83 * dz); point(u - dx, v - dz)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  return geometry
}

/** Per-passage materials and poses only. No model survives disposal of root. */
export function atelier(root: Group) {
  const motions: Motion[] = []
  const surfaces = new Map<string, Material>()
  const glyphs = new Map<Mark, BufferGeometry>()
  const redKing = root.userData.defeated === 'r'
  const lead = redKing ? '#08778a' : '#d73c23'
  const flare = redKing ? '#62efed' : '#ff8752'
  function glaze(s: Surface) {
    if (typeof s !== 'string') return s
    let m = surfaces.get(s)
    if (m) return m
    if (s.startsWith('!')) {
      m = new MeshBasicMaterial({ color: s.slice(1), side: DoubleSide, toneMapped: false })
    } else {
      const bronze = s === gold
      m = new MeshStandardMaterial({
        color: s, metalness: bronze ? .46 : .08, roughness: bronze ? .32 : .54,
      })
    }
    surfaces.set(s, m)
    return m
  }
  function group(parent: Object3D, [x, z]: Point = [0, 0], h = 0) {
    const obj = new Group()
    obj.position.set(x, h, z)
    parent.add(obj)
    return obj
  }
  function mesh<G extends BufferGeometry>(parent: Object3D, geo: G, surface: Surface, x = 0, y = 0, z = 0) {
    const mat = glaze(surface)
    const obj = new Mesh(geo, mat)
    obj.position.set(x, y, z)
    obj.castShadow = mat instanceof MeshStandardMaterial
    obj.receiveShadow = obj.castShadow
    parent.add(obj)
    return obj
  }
  function box(parent: Object3D, p: Point, h: number, w: number, depth: number, height: number, s: Surface) {
    return mesh(parent, new BoxGeometry(w, height, depth), s, p[0], h, p[1])
  }
  function disc(parent: Object3D, p: Point, h: number, r: number, depth: number, s: Surface, sides = 56) {
    return mesh(parent, new CylinderGeometry(r, r, depth, sides), s, p[0], h, p[1])
  }
  function rim(parent: Object3D, p: Point, y: number, radius: number, width: number, s: Surface, n = 64) {
    const obj = mesh(parent, new TorusGeometry(radius, width, 6, n), s, p[0], y, p[1])
    obj.rotation.x = -Math.PI / 2
    return obj
  }
  function panel(parent: Object3D, pts: readonly Point[], floor: number, height: number, surface: Surface, bevel = .013) {
    const outline = new Shape(pts.map(([x, z]) => new Vector2(x, -z)))
    const geo = new ExtrudeGeometry(outline, {
      depth: height, bevelEnabled: bevel > 0, bevelThickness: bevel,
      bevelSize: bevel, bevelSegments: 2, curveSegments: 1,
    })
    geo.rotateX(-Math.PI / 2)
    return mesh(parent, geo, surface, 0, floor, 0)
  }
  function beam(parent: Object3D, a: Point, b: Point, h: number, w: number, d: number, s: Surface) {
    const dx = b[0] - a[0], dz = b[1] - a[1]
    const bar = box(parent, [(a[0]+b[0])/2, (a[1]+b[1])/2], h, Math.hypot(dx,dz), w, d, s)
    bar.rotation.y = -Math.atan2(dz, dx)
    return bar
  }
  function track(parent: Object3D, pts: readonly Knot[], r: number, surface: Surface, smooth = false) {
    const nodes = pts.map(p => new Vector3(...p))
    const route = new CurvePath<Vector3>()
    if (smooth) route.add(new CatmullRomCurve3(nodes))
    else for (let i = 1; i < nodes.length; i++) route.add(new LineCurve3(nodes[i-1]!, nodes[i]!))
    const tube = new TubeGeometry(route, Math.max(60, 7 * nodes.length), r, 8, false)
    return mesh(parent, tube, surface)
  }
  function border(parent: Object3D, pts: readonly Point[], y: number, w: number, surface: Surface) {
    const line = pts.map(p => at(p,y))
    line.push(line[0]!)
    return track(parent, line, w, surface)
  }
  // Reveal by prebuilt cross-sections. The gilded bead follows the exact
  // sampled tube (including the horse-leg bend) even when scrubbing backwards.
  function trace(pts: readonly Knot[], begin: number, end: number, r = .035, s = lead, smooth = false) {
    const line = track(root, pts, r, s, smooth)
    const goldTip = mesh(root, new SphereGeometry(1, 14, 10), '!' + bone)
    const geo = line.geometry
    const n = geo.parameters.tubularSegments
    const samples = geo.parameters.path.getSpacedPoints(n)
    motions.push(t => {
      const k = ease(t, begin, end)
      const section = Math.round(k * n)
      line.visible = section > 0
      geo.setDrawRange(0, section * 48)
      goldTip.visible = k > 0 && k < 1
      goldTip.position.copy(samples[section]!)
      goldTip.scale.setScalar(.075 + .027 * k)
    })
    return line
  }
  const body = new LatheGeometry([
    new Vector2(0,0), new Vector2(.87,0), new Vector2(.98,.086), new Vector2(1,.16),
    new Vector2(.972,.245), new Vector2(.968,.455), new Vector2(1,.54), new Vector2(.98,.62),
    new Vector2(.90,.687), new Vector2(.78,.69), new Vector2(.75,.647), new Vector2(0,.647),
  ], 56)
  function piece(role: Role, square: string, p: Point, radius = .315, friendly = false) {
    const defender = role === 'general' || role === 'adviser' || friendly
    const isRed = defender === redKing
    const symbol: Mark = role === 'general' ? (isRed ? '帅' : '将') :
      role === 'adviser' ? (isRed ? '仕' : '士') : role === 'rook' ? '车' : '马'
    const obj = group(root, p, .087)
    obj.name = symbol + '·' + square
    obj.userData.square = square
    obj.userData.side = isRed ? 'r' : 'b'
    obj.userData.role = role
    const tile = group(obj)
    tile.scale.setScalar(radius)
    const lacquer = isRed ? '#a92216' : '#102e34'
    const crown = isRed ? '#ffe9b5' : '#153642'
    mesh(tile, body, lacquer)
    disc(tile, [0,0], .667, .773, .039, crown)
    rim(tile, [0,0], .684, .864, .032, gold)
    rim(tile, [0,0], .206, .98, .026, gold)
    let stamp = glyphs.get(symbol)
    if (!stamp) glyphs.set(symbol, stamp = lettering(symbol))
    const label = mesh(tile, stamp, isRed ? '!#ac1f10' : '!#fff0c5', 0, .708)
    label.scale.setScalar(1.71)
    return obj
  }
  function travel(obj: Group, a: Point, b: Point, start: number, end: number, jump = 0, side = 0) {
    motions.push(t => {
      const u = ease(t, start, end), k = 4 * u * (1-u)
      obj.position.set(mix(a[0], b[0], u) + k * side, .087 + k * jump, mix(a[1], b[1], u))
      obj.rotation.z = -.32 * jump * k * (1 - 2*u)
    })
  }
  function ring(p: Point, start: number, end: number, r: number, s = flare) {
    const o = rim(root, p, .107, r, .026, '!' + s)
    motions.push(t => {
      const u = ease(t, start, end)
      o.visible = u > 0
      o.scale.setScalar(Math.max(.001, u + 1.23 * u * (1-u)))
    })
    return o
  }
  function refuse(king: Group, p: Point, direction: Point, start: number, end: number, walk = .225) {
    motions.push(t => {
      const k = bump(t, start, end)
      king.position.set(p[0] + direction[0] * walk * k, .087 + .056 * k, p[1] + direction[1] * walk * k)
      king.rotation.x = -.16 * k * direction[1]
      king.rotation.z = .16 * k * direction[0]
    })
  }
  function finish(opts: Omit<Passage, 'seek'>): Passage {
    function seek(t: number) {
      const u = Number.isFinite(t) ? Math.min(1, Math.max(0,t)) : 0
      for (let i = 0; i < motions.length; i++) motions[i]!(u)
    }
    seek(0)
    return { ...opts, seek }
  }
  return {
    root, motions, lead, flare, group, box, disc, rim, panel, beam, track, border,
    trace, piece, travel, ring, refuse, finish,
  }
}
export type Bench = ReturnType<typeof atelier>
