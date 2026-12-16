import * as T from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'
import { chars, team, real, down, col, row } from '../game/rules'
import { GX, GZ, TAU, boardSkin, coordinates, marble, scenes, softSpot, type SceneKey } from './art'
import { PI, group, bake, box, oval, coat, ring, turn, flat, vec } from './forms'
import paths from './glyphs.json'

export const place = (i: number, y = 0) => vec(col(i) - 4, y, row(i) - 4.5)
const brass = (k: SceneKey) => coat(scenes[k].gold, 0.6, 0.28)
export function table(key: SceneKey) {
  const root = new T.Group(),
    frame = group(root)
  const s = scenes[key],
    gold = brass(key),
    wood = coat(s.edge, 0.12, 0.33),
    black = coat('#28170e', 0.17, 0.32)
  box(frame, black, [9.58, 0.16, 11.09], [0, -0.36, 0], 0.075)
  box(frame, gold, [9.62, 0.06, 11.12], [0, -0.29, 0], 0.027)
  box(frame, wood, [9.74, 0.235, 11.25], [0, -0.179, 0], 0.094)
  box(frame, gold, [9.71, 0.039, 11.22], [0, -0.167, 0], 0.014)
  box(frame, wood, [9.69, 0.14, 11.18], [0, -0.066, 0], 0.063)
  box(frame, gold, [9.53, 0.092, 11.03], [0, -0.038, 0], 0.04)
  box(frame, wood, [9.49, 0.069, 10.99], [0, -0.02, 0], 0.034)
  box(frame, gold, [9.32, 0.05, 10.82], [0, -0.001, 0], 0.024)
  box(frame, black, [9.29, 0.045, 10.79], [0, 0.004, 0], 0.021)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const anchor = group(frame, a * 4.84, -0.176, b * 5.585)
      for (const v of [0, 1]) {
        const arm = group(anchor)
        if (v) arm.rotation.y = PI / 2
        const sign = v ? a : b
        const side = v ? -b : a
        box(arm, gold, [0.66, 0.212, 0.036], [-0.286 * side, 0, 0.028 * sign], 0.018)
        for (let j = 0; j < 3; j++)
          oval(arm, black, [0.025, 0.025, 0.018], [-(0.12 + j * 0.206) * side, 0, 0.05 * sign], 10)
        for (let j = 0; j < 3; j++) {
          box(
            arm,
            gold,
            [0.076, 0.013, 0.076],
            [-(0.106 + j * 0.111) * side, 0.203, -0.069 * sign],
            0.004
          ).rotation.y = PI / 4
        }
      }
      box(frame, wood, [0.83, 0.13, 0.85], [a * 4.16, -0.468, b * 4.76], 0.04)
    }
  bake(frame)
  const skin = boardSkin(key)
  const surface = flat(
    root,
    coat(0xffffff, 0.015, 0.61, { map: skin, bumpMap: skin, bumpScale: 0.013 }),
    GX,
    GZ,
    0.031
  )
  surface.receiveShadow = true
  const numbers = [false, true].map((f) =>
    flat(
      root,
      new T.MeshBasicMaterial({ map: coordinates(f, key), transparent: true, depthWrite: false }),
      GX,
      GZ,
      0.033
    )
  )
  numbers[1].visible = false
  const shadow = flat(root, new T.ShadowMaterial({ opacity: 0.28 }), 45, 45, -0.536)
  shadow.receiveShadow = true
  const bottom = flat(
    root,
    new T.MeshBasicMaterial({ map: softSpot('rgba(49,23,6,', 0.64), transparent: true, depthWrite: false }),
    16,
    17,
    -0.532
  )
  bottom.scale.set(1.07, 1, 1)
  bottom.position.x = 0.12
  bottom.position.z = 0.22
  return { root, frame, numbers, surface, shadow }
}
function character(char: string, mat: T.Material, power: boolean) {
  const d = paths[char as keyof typeof paths]
  const svg = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="' + d + '"/></svg>')
  const shape = svg.paths.flatMap((p) => p.toShapes())
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 9,
    steps: 1,
    bevelEnabled: !power,
    bevelThickness: 3.5,
    bevelSize: 4.7,
    bevelSegments: 1,
    curveSegments: power ? 2 : 3,
  })
  geo.center()
  geo.computeBoundingBox()
  const size = geo.boundingBox!.getSize(vec(0, 0, 0)),
    factor = 0.556 / Math.max(size.x, size.y)
  geo.scale(factor, factor, factor)
  geo.rotateX(PI / 2)
  return new T.Mesh(geo, mat)
}
export class Stones {
  bank = new Map<string, T.Group>()
  contact = new T.MeshBasicMaterial({
    map: softSpot('rgba(39,15,3,', 0.68),
    transparent: true,
    depthWrite: false,
  })
  shadow = new T.PlaneGeometry(1.23, 1.23)
  key: SceneKey
  power = false
  constructor(key: SceneKey) {
    this.key = key
  }
  create(u: number) {
    const dark = team(u) === 'b',
      s = scenes[this.key],
      isCovered = down(u)
    const char = isCovered ? '?' : chars[team(u)][real(u)]
    const id = team(u) + char + Number(this.power)
    const round = this.power ? 36 : 80
    if (!this.bank.has(id)) {
      const base = new T.Group()
      const body = coat(dark ? s.dark : s.pale, dark ? 0.23 : 0.045, dark ? 0.25 : 0.32, { map: marble(dark) })
      const trim = coat(dark ? '#d6ad62' : '#b59456', 0.57, 0.22)
      const ink = coat(dark ? '#ffe3a1' : '#a51d11', dark ? 0.38 : 0.13, 0.28, {
        emissive: dark ? '#432602' : '#370300',
        emissiveIntensity: 0.33,
      })
      const edge = coat(dark ? '#101c21' : '#c9975c', 0.17, 0.37)
      turn(
        base,
        body,
        [
          [0, 0.007],
          [0.352, 0.007],
          [0.382, 0.011],
          [0.402, 0.021],
          [0.422, 0.041],
          [0.426, 0.063],
          [0.426, 0.083],
          [0.421, 0.09],
          [0.421, 0.12],
          [0.43, 0.139],
          [0.43, 0.166],
          [0.427, 0.194],
          [0.419, 0.218],
          [0.409, 0.232],
          [0.393, 0.242],
          [0.372, 0.244],
          [0.357, 0.239],
          [0.346, 0.228],
          [0.334, 0.223],
          [0, 0.223],
        ],
        round
      )
      ring(base, trim, 0.424, 0.005, 0.119, round)
      if (!this.power) ring(base, edge, 0.424, 0.004, 0.09)
      ring(base, trim, 0.411, 0.006, 0.228, round)
      ring(base, ink, 0.365, 0.008, 0.241, round)
      ring(base, ink, 0.336, 0.006, 0.225, round)
      if (!this.power) ring(base, trim, 0.349, 0.003, 0.235, round)
      if (!isCovered) {
        const letter = character(char, ink, this.power)
        letter.position.y = 0.23
        base.add(letter)
      } else {
        ring(base, trim, 0.267, 0.008, 0.231, round)
        ring(base, ink, 0.102, 0.009, 0.231, round)
        for (let k = 0; k < 8; k++) {
          const a = (TAU * k) / 8
          const disk = oval(
            base,
            ink,
            [0.045, 0.01, 0.093],
            [Math.sin(a) * 0.182, 0.233, Math.cos(a) * 0.182],
            this.power ? 8 : 16
          )
          disk.rotation.y = a + 0.3
        }
        box(base, trim, [0.111, 0.019, 0.111], [0, 0.232, 0], 0.012).rotation.y = PI / 4
      }
      bake(base)
      this.bank.set(id, base)
    }
    const g = new T.Group(),
      coin = this.bank.get(id)!.clone()
    coin.name = 'coin'
    g.add(coin)
    const sh = new T.Mesh(this.shadow, this.contact)
    sh.rotation.x = -PI / 2
    sh.position.set(0, 0.006, 0.025)
    sh.name = 'shade'
    g.add(sh)
    return g
  }
}
