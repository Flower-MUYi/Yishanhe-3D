import * as T from 'three'

// A whole layer of ink washes, gilded edges and linework is submitted in
// one indexed draw. Each knot is a *pair* of vertices across the wet brush.
// Unlike a screen-space sprite, a stroke can bank, lift, and pass behind a stone.
const knots = 6144
const chipLimit = 56
const dynamic = (length: number, size: number) =>
  new T.BufferAttribute(new Float32Array(length * size), size).setUsage(T.DynamicDrawUsage)

export class BoardInk {
  private vertices = dynamic(2 * knots, 3)
  private pigments = dynamic(2 * knots, 4)
  private triangles = new T.BufferAttribute(new Uint16Array(knots * 6), 1).setUsage(T.DynamicDrawUsage)
  private ink = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
  )
  private flakes = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({ roughness: 0.31, metalness: 0.32, flatShading: true }),
    chipLimit
  )
  private stamp = new T.Object3D()
  private cursor = 0
  private indices = 0
  private first = 0

  constructor(parent: T.Group) {
    const g = this.ink.geometry
    g.setAttribute('position', this.vertices)
    g.setAttribute('color', this.pigments)
    g.setIndex(this.triangles)
    this.ink.name = 'kinetic-ink'
    this.ink.renderOrder = 6
    this.ink.frustumCulled = this.flakes.frustumCulled = false
    this.flakes.name = 'kinetic-flakes'
    this.flakes.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.flakes.setColorAt(0, new T.Color())
    this.flakes.instanceColor!.setUsage(T.DynamicDrawUsage)
    parent.add(this.ink, this.flakes)
    this.clear()
    this.publish()
  }
  clear() {
    this.cursor = this.indices = this.flakes.count = 0
  }
  publish() {
    const update = (a: T.BufferAttribute, count: number) => {
      a.clearUpdateRanges()
      a.addUpdateRange(0, count * a.itemSize)
      a.needsUpdate = true
    }
    this.ink.visible = this.indices > 0
    this.ink.geometry.setDrawRange(0, this.indices)
    if (this.ink.visible) {
      update(this.vertices, this.cursor)
      update(this.pigments, this.cursor)
      update(this.triangles, this.indices)
    }
    this.flakes.visible = this.flakes.count > 0
    if (this.flakes.visible) {
      update(this.flakes.instanceMatrix, this.flakes.count)
      update(this.flakes.instanceColor!, this.flakes.count)
    }
  }
  stroke(steps: number, draw: (t: number) => void) {
    if (this.cursor + (steps + 1) * 2 > 2 * knots) return
    this.first = this.cursor
    for (let i = 0; i <= steps; i++) draw(i / steps)
  }
  knot(
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    tint: T.Color,
    alpha: number,
    edge = 1
  ) {
    const n = this.cursor
    this.vertices.setXYZ(n, x - dx, y - dy, z - dz)
    this.vertices.setXYZ(n + 1, x + dx, y + dy, z + dz)
    this.pigments.setXYZW(n, tint.r, tint.g, tint.b, alpha)
    this.pigments.setXYZW(n + 1, tint.r, tint.g, tint.b, alpha * edge)
    if (n > this.first) {
      this.triangles.setXYZ(this.indices, n - 2, n - 1, n)
      this.triangles.setXYZ(this.indices + 3, n, n - 1, n + 1)
      this.indices += 6
    }
    this.cursor += 2
  }
  // Positive rise curls the wet tip up from the board; negative sweep
  // reverses the brush direction without reversing the taper or dry edge.
  arc(
    x: number,
    z: number,
    r: number,
    angle: number,
    sweep: number,
    width: number,
    tint: T.Color,
    alpha: number,
    rise = 0,
    flare = 0,
    y = 0.067
  ) {
    const full = Math.abs(sweep) >= Math.PI * 2 - 0.001
    this.stroke(Math.max(7, Math.ceil(Math.abs(sweep) * 8)), (t) => {
      const a = angle + t * sweep,
        c = Math.cos(a),
        s = Math.sin(a)
      const pressure = full ? 1 : Math.sin(t * Math.PI) ** 0.68
      const radius = r + flare * t
      const w = width * pressure * (full ? 1 : 0.64 + t * 0.65)
      this.knot(
        x + c * radius,
        y + rise * pressure * t,
        z + s * radius,
        c * w,
        w * Math.min(1.3, rise * 5),
        s * w,
        tint,
        alpha,
        full ? 1 : 0.56
      )
    })
  }
  diamond(x: number, y: number, z: number, a: number, l: number, w: number, tint: T.Color, alpha: number) {
    const c = Math.cos(a),
      s = Math.sin(a)
    this.stroke(2, (t) => {
      const d = (t * 2 - 1) * l,
        h = t === 0.5 ? w : 0
      this.knot(x + c * d, y, z + s * d, -s * h, 0, c * h, tint, alpha)
    })
  }
  flake(
    x: number,
    y: number,
    z: number,
    yaw: number,
    roll: number,
    width: number,
    length: number,
    tint: T.Color
  ) {
    if (this.flakes.count >= chipLimit || width < 0.001) return
    const o = this.stamp
    o.position.set(x, y, z)
    o.rotation.set(roll * 0.65, -yaw, roll, 'YXZ')
    o.scale.set(length, width, width * 0.58)
    o.updateMatrix()
    this.flakes.setMatrixAt(this.flakes.count, o.matrix)
    this.flakes.setColorAt(this.flakes.count++, tint)
  }
  dispose() {
    this.flakes.dispose()
    for (const mesh of [this.ink, this.flakes]) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
}
