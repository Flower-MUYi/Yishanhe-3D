import * as T from 'three'
import type { Passage } from './contract'

export type Knot = readonly [x: number, y: number, z: number]
export type Clock = readonly [phase: 0 | 1 | 2 | 3, offset?: number]
type Tint = string
type Shape = 'shard' | 'ember' | 'rain' | 'petal' | 'dust'
type Part = (t: number, calm: boolean) => number
const v = ([x, y, z]: Knot) => new T.Vector3(x, y, z)
const unit = (x: number) => T.MathUtils.clamp(x, 0, 1)
const mix = T.MathUtils.lerp
export const ease = (x: number) => {
  const t = unit(x)
  return t * t * (3 - 2 * t)
}
const tail = (x: number) => 1 - ease(x)
const intensity = (u: number, attack: number, hold: number) => ease(u / attack) * tail((u - hold) / (1 - hold))
const up = new T.Vector3(0, 1, 0)
const z = new T.Vector3(0, 0, 1)

const shellVert = `
  varying vec2 route;
  varying vec4 frame;
  void main() {
    route = uv;
    frame = projectionMatrix * modelViewMatrix * vec4(position,1.);
    gl_Position = frame;
  }`
const mask = `
  uniform vec4 guard[12];
  uniform float ratio;
  float protection(vec4 pos) {
    vec2 pt = pos.xy/pos.w;
    float shield = 1.;
    for(int i=0;i<12;++i) {
      vec4 g = guard[i];
      vec2 d = (pt-g.xy)*vec2(ratio,1.);
      float r2 = dot(d,d);
      float distanceMask = 1. - smoothstep(g.z * g.z * .52, g.z * g.z, r2);
      // Attenuate only a foreground layer that might cover the reading face.
      shield *= 1. - .83 * distanceMask * step(pos.z/pos.w, g.w);
    }
    return shield;
  }`
const shellFrag = `
  uniform vec3 dye, gleam;
  uniform float u, alpha, stretch, current, full, shine, phase;
  varying vec2 route;
  varying vec4 frame;
  ${mask}
  void main() {
    float x = route.x, y = route.y * 2. - 1.;
    float edge = max(0.,1. - abs(y));
    float fill = smoothstep(.02,.13,x) * (1. - smoothstep(.93,1.,x));
    float p = current < 0. ? 1.-x : x;
    float van = full > .5 ? 1. : (1.-smoothstep(u-.035,u+.075,p));
    float stream = full > .5 ? .72 : exp(-7.2 * abs((u-.07)-p) / stretch);
    float strand = .81+.19*sin(31.*x + 8.*y - 9.*u + phase);
    float halo = smoothstep(.0,1.,edge)*edge*.54;
    float core = exp(-26.*y*y)*(.15+.85*stream);
    float tint = clamp(core*(.58+.4*shine),0.,.91);
    vec3 ink = mix(dye,gleam,tint);
    float m = (halo * (.16+.68*stream)*strand + core*.77);
    gl_FragColor = vec4(ink, alpha*m*fill*van*protection(frame));
    #include <colorspace_fragment>
  }`

type RailOpts = {
  width?: number
  tail?: number
  shine?: number
  negative?: boolean
  grounded?: boolean
  echo?: boolean
  bright?: number
}
type PulseOpts = {
  rx: number
  rz: number
  plane?: 'floor' | 'upright' | 'wall'
  sides?: number
  spin?: number
  open?: number
  width?: number
  scale?: number
  bright?: number
}
type BurstOpts = {
  count?: number
  direction?: number
  spread?: number
  speed?: number
  height?: number
  kind?: Shape
  flick?: number
  bright?: number
}

type VeilOpts = {
  height: number
  breadth?: number
  roll?: number
  gain?: number
  turn?: number
  facets?: boolean
}

type Guard = { guard: { value: T.Vector4[] }; ratio: { value: number } }
function geometry(path: readonly Knot[], width: number, grounded: boolean, interp: boolean) {
  const vectors = path.map(v)
  const rows = Math.min(120, Math.max(22, path.length * 10))
  const curve = interp ? new T.CatmullRomCurve3(vectors, false, 'centripetal') : new T.CurvePath<T.Vector3>()
  if (curve instanceof T.CurvePath)
    for (let i = 1; i < vectors.length; i++) curve.add(new T.LineCurve3(vectors[i - 1], vectors[i]))
  const p = new Float32Array(rows * 12)
  const uv = new Float32Array(rows * 8)
  const tris: number[] = []
  const a = new T.Vector3(),
    b = new T.Vector3()
  const lateral = new T.Vector3(),
    vertical = new T.Vector3()
  for (let i = 0; i < rows; i++) {
    const s = i / (rows - 1)
    curve.getPointAt(s, a)
    curve.getTangentAt(s, b)
    if (b.lengthSq() < 0.1) b.set(0, 0, 1)
    lateral.crossVectors(b, up)
    if (lateral.lengthSq() < 0.02) lateral.crossVectors(b, z)
    lateral.normalize()
    vertical.crossVectors(lateral, b).normalize()
    const shape = width * (0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.3)
    for (const [i2, c] of [lateral, grounded ? lateral : vertical].entries()) {
      for (let d = 0; d < 2; d++) {
        const n = i * 4 + i2 * 2 + d
        const x = (d ? shape : -shape) * (grounded && i2 ? 0.36 : 1)
        p.set([a.x + c.x * x, a.y + c.y * x + (grounded && i2 ? 0.003 : 0), a.z + c.z * x], 3 * n)
        uv.set([s, d], 2 * n)
      }
      if (!i) continue
      const j = i * 4 + i2 * 2
      tris.push(j - 4, j - 3, j, j - 3, j + 1, j)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  g.setIndex(tris)
  return { geometry: g, curve }
}

function shell(colors: [Tint, Tint], access: Guard) {
  const uniforms = {
    dye: { value: new T.Color(colors[0]) },
    gleam: { value: new T.Color(colors[1]) },
    u: { value: 0 },
    alpha: { value: 0 },
    stretch: { value: 1 },
    full: { value: 0 },
    shine: { value: 0.74 },
    phase: { value: 0.4 },
    current: { value: 1 },
    ...access,
  }
  const sh = new T.ShaderMaterial({
    uniforms,
    vertexShader: shellVert,
    fragmentShader: shellFrag,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    blending: T.AdditiveBlending,
  })
  return sh
}
function fragment(kind: Shape) {
  switch (kind) {
    case 'petal':
      return new T.DodecahedronGeometry(0.98, 0)
    case 'dust':
      return new T.OctahedronGeometry(0.54, 0)
    case 'shard':
      return new T.TetrahedronGeometry(0.88, 0)
    case 'rain':
      return new T.OctahedronGeometry(0.66, 0)
    default:
      return new T.TetrahedronGeometry(0.61, 0)
  }
}

export class KineticCraft {
  readonly lamp = new T.PointLight('#fff5c4', 0, 3.8, 2)
  readonly secondary = new T.PointLight('#63ddfb', 0, 3.3, 2)
  readonly group = new T.Group()
  private readonly access: Guard = {
    guard: { value: Array.from({ length: 12 }, () => new T.Vector4(99, 99, 0.001, 1)) },
    ratio: { value: 1 },
  }
  private readonly parts: Part[] = []
  private readonly shields: { node: T.Object3D; centre: T.Vector3; side: T.Vector3 }[] = []
  private readonly target = new T.Vector3()
  private readonly spark = new T.Vector3()
  private readonly c = new T.Vector3()
  private readonly right = new T.Vector3()
  private readonly rest: T.Vector3
  private readonly restColor: T.Color
  private strength = 0
  private nextStrength = 0
  private seed: number
  private readonly notes: string[] = []
  constructor(
    scene: T.Scene,
    root: T.Object3D,
    private readonly passage: Passage,
    readonly motif: string
  ) {
    this.rest = v(passage.focus)
    this.restColor = new T.Color(passage.color)
    this.group.name = 'kinetics'
    this.group.userData = { motif, events: this.notes }
    scene.add(this.group, this.lamp, this.secondary)
    this.lamp.name = 'cue key · primary'
    this.secondary.name = 'cue key · response'
    const box = new T.Box3()
    root.updateMatrixWorld(true)
    root.traverse((node) => {
      if (this.shields.length === 12 || !node.userData.square) return
      const from = box.makeEmpty().setFromObject(node)
      if (from.isEmpty()) return
      // For raised sculptures, cover the focal face rather than the silhouette.
      const c = from.getCenter(new T.Vector3())
      const extent = from.getSize(new T.Vector3())
      const flatFace = extent.y < Math.max(extent.x, extent.z) * 0.54
      if (flatFace) c.y = from.max.y + 0.007
      const local = node.worldToLocal(c.clone())
      c.x += Math.min(0.49, Math.max(0.22, extent.x * 0.44))
      this.shields.push({ node, centre: local, side: node.worldToLocal(c) })
    })
    this.seed = [...motif].reduce((n, s) => (Math.imul(n, 33) + s.charCodeAt(0)) >>> 0, 5381)
  }
  time(clock: Clock) {
    return this.passage.beats[clock[0]] + (clock[1] ?? 0)
  }
  private install(name: string, kind: string, mesh: T.Object3D) {
    mesh.name = name
    mesh.userData.kind = kind
    mesh.frustumCulled = false
    const layer = kind === 'debris' ? 9 : kind === 'veil' ? 7 : 8
    mesh.renderOrder = layer + this.notes.length / 100
    mesh.visible = false
    this.notes.push(name)
    this.group.add(mesh)
  }
  private glow(point: T.Vector3, color: T.Color, amount: number) {
    if (amount > this.strength) {
      this.nextStrength = this.strength
      this.secondary.position.copy(this.lamp.position)
      this.secondary.color.copy(this.lamp.color)
      this.strength = amount
      this.lamp.position.copy(point)
      this.lamp.color.copy(color)
    } else if (amount > this.nextStrength) {
      this.nextStrength = amount
      this.secondary.position.copy(point)
      this.secondary.color.copy(color)
    }
  }
  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  rail(
    name: string,
    path: readonly Knot[],
    clock: Clock,
    length: number,
    colors: [Tint, Tint],
    opts: RailOpts = {}
  ) {
    const {
      width = 0.1,
      tail: trail = 1,
      shine = 0.74,
      negative = false,
      grounded = false,
      echo = false,
      bright = 1,
    } = opts
    const upCurve = geometry(path, width, grounded, !grounded)
    const mat = shell(colors, this.access)
    mat.uniforms.stretch.value = trail
    mat.uniforms.current.value = negative ? -1 : 1
    mat.uniforms.shine.value = shine
    mat.uniforms.phase.value = 6 * this.random()
    const mesh = new T.Mesh(upCurve.geometry, mat)
    this.install(name, 'ribbon', mesh)
    const t0 = this.time(clock)
    const matEcho = echo ? shell(colors, this.access) : undefined
    let reflection: T.Mesh | undefined
    if (matEcho) {
      matEcho.uniforms.shine.value = 0.27
      matEcho.uniforms.stretch.value = trail * 1.41
      const glint = path.map(([x, y, z]) => [x, 0.023 + Math.min(0.13, y * 0.029), z] as Knot)
      reflection = new T.Mesh(geometry(glint, width * 1.8, true, false).geometry, matEcho)
      reflection.name = name + ' · tonal bounce'
      reflection.frustumCulled = false
      reflection.renderOrder = 6 + this.notes.length / 100
      reflection.visible = false
      this.group.add(reflection)
    }
    const glow = new T.Vector3()
    this.parts.push((t, calm) => {
      const k = unit((t - t0) / length)
      const step = mix(k, ease(k), 0.65)
      const gain = intensity(k, 0.1, 0.58) * bright
      mesh.visible = gain > 0.003
      if (reflection) reflection.visible = mesh.visible && !calm
      if (!mesh.visible) return 0
      mat.uniforms.u.value = mix(-0.05, 1.17, step)
      mat.uniforms.alpha.value = gain * (calm ? 0.69 : 1)
      upCurve.curve.getPointAt(negative ? 1 - step : step, glow).y += 0.085
      this.glow(glow, mat.uniforms.dye.value, 2.65 * gain)
      if (matEcho) {
        matEcho.uniforms.u.value = mat.uniforms.u.value
        matEcho.uniforms.alpha.value = 0.23 * gain
        matEcho.uniforms.current.value = mat.uniforms.current.value
      }
      return gain * 0.6
    })
  }
  /**
   * A rising, not camera-facing surface. Its lower edge follows the authored
   * outline; folded translucence keeps full parallax with the material set.
   */
  veil(
    name: string,
    foot: readonly Knot[],
    clock: Clock,
    length: number,
    colors: [Tint, Tint],
    opts: VeilOpts
  ) {
    const { height, breadth = 0.28, roll = 0.135, gain = 0.72, turn = 1, facets = false } = opts
    const t0 = this.time(clock)
    const nodes = foot.map(v)
    const curve = facets ? new T.CurvePath<T.Vector3>() : new T.CatmullRomCurve3(nodes, false, 'centripetal')
    if (curve instanceof T.CurvePath)
      for (let i = 1; i < nodes.length; i++) curve.add(new T.LineCurve3(nodes[i - 1], nodes[i]))
    const segment = Math.max(22, Math.min(66, foot.length * 8))
    const loft = 8
    const data = new Float32Array((segment + 1) * (loft + 1) * 3)
    const normal = new Float32Array(data.length)
    const uv = new Float32Array((data.length / 3) * 2)
    const faces: number[] = []
    const n = new T.Vector3()
    for (let i = 0; i <= segment; i++) {
      const u = i / segment
      const c = curve.getPointAt(u)
      const tangent = curve.getTangentAt(u)
      n.crossVectors(up, tangent).normalize()
      for (let j = 0; j <= loft; j++) {
        const w = j / loft
        const k = i * (loft + 1) + j
        data.set(c.toArray(), 3 * k)
        normal.set(n.toArray(), 3 * k)
        uv.set([u, w], 2 * k)
        if (i && j) {
          const m = k - loft - 1
          faces.push(m - 1, m, k - 1, k - 1, m, k)
        }
      }
    }
    const geo = new T.BufferGeometry()
    geo.setIndex(faces)
    geo.setAttribute('position', new T.BufferAttribute(data, 3))
    geo.setAttribute('normal', new T.BufferAttribute(normal, 3))
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
    const uniforms = {
      src: { value: new T.Color(colors[0]) },
      tip: { value: new T.Color(colors[1]) },
      height: { value: height },
      roll: { value: roll },
      breadth: { value: breadth },
      turn: { value: turn },
      volume: { value: 0 },
      weight: { value: 0 },
      phase: { value: 2 * Math.PI * this.random() },
      ...this.access,
    }
    const mat = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      side: T.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        uniform float height,roll,breadth,turn,phase,volume;
        varying vec2 coords;
        varying vec4 frame;
        void main(){
          coords=uv;
          float shape = pow(max(.01, sin(3.14159*uv.x)), .38);
          float undulation = .73 + .19 * cos(11.*uv.x - 2.*volume + phase) + .07 * sin(22.*uv.x + phase);
          float y = height * volume * uv.y * shape * undulation;
          float curl = uv.y*(uv.y+.1)*roll*turn + breadth*volume*uv.y;
          vec3 p=position + vec3(0.,y,0.) + normal * curl;
          frame=projectionMatrix*modelViewMatrix*vec4(p,1.);
          gl_Position=frame;
        }`,
      fragmentShader: `
        uniform vec3 src,tip;
        uniform float phase,volume,weight,turn;
        varying vec2 coords;
        varying vec4 frame;
        ${mask}
        void main(){
          float x=coords.x,y=coords.y;
          float c = turn < 0. ? 1.-x : x;
          float spread = smoothstep(-.28,.25, 1.69*volume - c);
          float grain = .5 + .5*sin(83.*x + 9.8*y + sin(21.*x + 4.*y + phase)*.78 + .27*sin(291.*x));
          float ridge = .71 + .077*sin(36.*x + phase);
          float brow = exp(-74.*pow(y - ridge,2.));
          float falloff = smoothstep(.07,.23,y) * (1.-smoothstep(.44,1.,y));
          float sweep = pow(max(.0, sin(x*3.14159)),.59);
          float lightWind = spread*sweep*(.57+.43*grain) * (falloff + brow*.75);
          vec3 dye=mix(src, tip, min(.88, brow*.53 + grain*.18 + y*.13));
          gl_FragColor=vec4(dye,weight*lightWind*protection(frame));
          #include <colorspace_fragment>
        }`,
    })
    const mesh = new T.Mesh(geo, mat)
    this.install(name, 'veil', mesh)
    this.parts.push((t, calm) => {
      const k = unit((t - t0) / length)
      const light = intensity(k, 0.24, 0.55) * gain
      mesh.visible = !calm && light > 0.003
      if (!mesh.visible) return 0
      uniforms.weight.value = 0.56 * light
      uniforms.volume.value = ease(k) * 0.91 + 0.09
      return light * 0.37
    })
  }

  pulse(name: string, centre: Knot, clock: Clock, length: number, colors: [Tint, Tint], opts: PulseOpts) {
    const {
      rx,
      rz,
      plane = 'floor',
      sides = 56,
      spin = 0,
      open = 1,
      width = 0.112,
      scale = 1,
      bright = 1,
    } = opts
    const path: Knot[] = []
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * 2 * Math.PI * open + spin
      const x = rx * Math.cos(a),
        z = rz * Math.sin(a)
      path.push(plane === 'floor' ? [x, 0.01, z] : plane === 'upright' ? [x, z, 0] : [0, z, x])
    }
    const g = geometry(path, width, plane === 'floor', false)
    const mat = shell(colors, this.access)
    mat.uniforms.full.value = 1
    mat.uniforms.stretch.value = 1.35
    mat.uniforms.phase.value = this.random() * 7
    const mesh = new T.Mesh(g.geometry, mat)
    this.install(name, 'pulse', mesh)
    let t0 = this.time(clock)
    const point = v(centre)
    this.parts.push((t, calm) => {
      const k = unit((t - t0) / length)
      const e = 1 - (1 - k) ** 2.14
      const gain = intensity(k, 0.16, 0.45) * bright
      mesh.visible = gain > 0.003
      if (!mesh.visible) return 0
      mesh.position.copy(point)
      mesh.scale.setScalar(mix(0.25, scale, e))
      if (plane === 'floor') mesh.scale.y = 1
      else if (plane === 'upright') mesh.rotation.y = (1 - e) * 0.54
      else mesh.rotation.x = (1 - e) * 0.52
      mat.uniforms.u.value = e * 0.83
      mat.uniforms.alpha.value = gain * (calm ? 0.45 : 1)
      this.glow(point, mat.uniforms.dye.value, gain * 1.04)
      return gain * 0.36
    })
  }
  debris(name: string, centre: Knot, clock: Clock, length: number, colors: [Tint, Tint], opts: BurstOpts = {}) {
    const {
      count = 16,
      direction = 0,
      spread = Math.PI,
      speed = 0.89,
      height = 0.54,
      kind = 'ember',
      flick = 0.15,
      bright = 1,
    } = opts
    const t0 = this.time(clock)
    // Instanced attributes live on the geometry, rather than on an
    // InstancedMesh. The scene's ordinary geometry teardown thus frees
    // particle transforms and dyes together with the vertex buffer.
    const cell = fragment(kind)
    const quad = new T.InstancedBufferGeometry()
    quad.setAttribute('position', cell.getAttribute('position'))
    quad.setIndex(cell.getIndex())
    quad.instanceCount = count
    cell.dispose()
    const opacity = new T.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage)
    const poses = new T.InstancedBufferAttribute(new Float32Array(count * 16), 16).setUsage(T.DynamicDrawUsage)
    const pigment = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
    quad.setAttribute('strength', opacity)
    quad.setAttribute('pose', poses)
    quad.setAttribute('dye', pigment)
    const mat = new T.ShaderMaterial({
      uniforms: this.access,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute float strength;
        attribute vec3 dye;
        attribute mat4 pose;
        varying float lum;
        varying vec4 frame;
        varying vec3 pigment;
        void main(){
          lum=strength;
          pigment=dye;
          frame = projectionMatrix * modelViewMatrix * pose * vec4(position,1.);
          gl_Position=frame;
        }`,
      fragmentShader: `
        varying float lum;
        varying vec4 frame;
        varying vec3 pigment;
        ${mask}
        void main() {
          gl_FragColor=vec4(pigment,lum*protection(frame));
          #include <colorspace_fragment>
        }`,
    })
    const swarm = new T.Mesh(quad, mat)
    const clear = new T.Color(colors[0]),
      brightInk = new T.Color(colors[1])
    const bits = Array.from({ length: count }, (_, i) => {
      const f = this.random()
      const a = direction + (this.random() * 2 - 1) * spread
      const r = (0.22 + this.random() * 0.78) * speed
      const y = (this.random() * 0.84 + 0.16) * height
      const size = 0.016 + this.random() * (kind === 'petal' ? 0.067 : 0.039)
      const delay = this.random() * 0.21
      const rs = this.random()
      const c = clear.clone().lerp(brightInk, f * 0.87)
      pigment.setXYZ(i, c.r, c.g, c.b)
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, y, size, delay, rs }
    })
    this.install(name, 'debris', swarm)
    const transform = new T.Object3D()
    const [x, y, z] = centre
    this.parts.push((t, calm) => {
      const p = (t - t0) / length
      swarm.visible = !calm && p > 0 && p < 1
      if (!swarm.visible) return 0
      for (let i = 0; i < count; i++) {
        const bit = bits[i]
        const u = unit((p - bit.delay) / (1 - bit.delay))
        const move = 1 - (1 - u) ** 2
        const curl = Math.sin(0.73 + u * 3.4 + bit.rs * 6) * u
        transform.position.set(
          x + bit.x * move - bit.z * curl * flick,
          y + bit.y * (u * (2.5 - u * 2.7)) + bit.y * 0.2 * Math.sqrt(u),
          z + bit.z * move + bit.x * curl * flick
        )
        const size = bit.size * (0.45 + 0.55 * tail(u)) * (0.68 + 0.32 * Math.sin(u * 2.9 + bit.rs * 7) ** 2)
        transform.rotation.set(bit.rs * 7 + u * 3, bit.rs * 9 - u * 5, bit.rs * 5 + u * 4)
        transform.scale.set(
          size * (kind === 'shard' ? 1.24 : 1),
          size * (kind === 'rain' ? 4.6 : kind === 'ember' ? 2.2 : 1.24),
          size * 0.72
        )
        transform.updateMatrix()
        transform.matrix.toArray(poses.array, i * 16)
        opacity.setX(i, bright * intensity(u, 0.042, 0.25))
      }
      poses.needsUpdate = true
      opacity.needsUpdate = true
      return 0
    })
  }

  draw(t: number, camera: T.PerspectiveCamera, ratio: number, calm: boolean) {
    this.access.ratio.value = ratio
    const shields = this.access.guard.value
    for (let i = 0; i < this.shields.length; i++) {
      const { node, centre, side } = this.shields[i]
      const c = node.localToWorld(this.c.copy(centre)).project(camera)
      const edge = node.localToWorld(this.right.copy(side)).project(camera)
      const r = Math.hypot((c.x - edge.x) * ratio, c.y - edge.y)
      shields[i].set(c.x, c.y, Math.max(0.015, r), c.z + 0.0007)
    }
    this.strength = 0
    this.nextStrength = 0
    // A finale curtain can outlive the last ribbon. Do not inherit the last
    // light's colour/position when seeking directly to a curtain-only frame.
    this.lamp.position.copy(this.rest)
    this.secondary.position.copy(this.rest)
    this.lamp.color.copy(this.restColor)
    this.secondary.color.copy(this.restColor)
    let flux = 0
    for (const part of this.parts) flux += part(t, calm)
    this.lamp.intensity = Math.min(3.6, this.strength) * (calm ? 0.39 : 1)
    this.secondary.intensity = Math.min(1.55, this.nextStrength * 0.66) * (calm ? 0.39 : 1)
    const target = this.strength > 0 ? this.lamp.position : this.secondary.position
    this.target.copy(target).project(camera)
    this.spark.set(this.target.x, this.target.y, Math.min(2.3, flux) * (calm ? 0.49 : 1))
    return this.spark
  }
}
