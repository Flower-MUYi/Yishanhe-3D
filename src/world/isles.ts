import * as T from 'three'
import { rng, TAU, type SceneKey } from './art'
import { PI, group, box, turn, shaft, bake, mesh, glow, oval, type V } from './forms'

// An enclosing, continuous landscape for the lakeside camera. The islands,
// trees and buildings are genuine geometry. Their reflections are rendered
// using a second, mirrored camera in pavilion.ts.
const skies = {
  dawn: [
    '#8db3b3',
    '#ffedc4',
    '#ffdf91',
    '#fedc9b',
    '#78948b',
    '#385654',
    '#183e3b',
    '#536453',
    '#773c1d',
    '#274b4b',
    '#ffe89a',
  ],
  dusk: [
    '#432138',
    '#fba05a',
    '#ffeb8b',
    '#ffa048',
    '#b86742',
    '#733537',
    '#372032',
    '#301d28',
    '#5b2015',
    '#301938',
    '#ffd372',
  ],
  moon: [
    '#101635',
    '#62839e',
    '#fcffdf',
    '#96c9e7',
    '#4a6886',
    '#253e5a',
    '#14223d',
    '#13213c',
    '#2c3044',
    '#182e47',
    '#ffcf76',
  ],
}
type Palette = typeof skies.dawn
function atmosphere(root: T.Scene, colors: Palette, night: boolean) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      high: { value: new T.Color(colors[0]) },
      low: { value: new T.Color(colors[1]) },
      core: { value: new T.Color(colors[2]) },
      halo: { value: new T.Color(colors[3]) },
      night: { value: night ? 1 : 0 },
    },
    vertexShader: `
    varying vec3 world;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `
    varying vec3 world;
    uniform vec3 high,low,core,halo;
    uniform float night;
    float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.109);v+=dot(v,v.yzx+31.32);return fract((v.x+v.y)*v.z);}
    float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);}
    void main(){
      vec3 d=normalize(world);
      vec2 uv=vec2(d.x*4.5+d.z*3.7,d.y*25.+d.z*1.4);
      float mist=n(uv)*.56+n(uv*2.67)*.28+n(uv*4.71)*.11+n(uv*14.2)*.05;
      float h=smoothstep(-.03,.36,d.y+.13*(mist-.5));
      vec3 rgb=mix(low,high,h)+vec3(.23,.2,.13)*(mist-.47)*(1.-night*.87);
      vec2 st=uv*vec2(58.,9.);
      rgb+=vec3(night*step(.987,hash(floor(st)))*smoothstep(.98,1.,1.-.25*distance(fract(st),vec2(.5))));
      float r=length(d-normalize(vec3(-.152,.029,-1.)));
      rgb+=halo*(.26*exp(-r*6.)+.7*exp(-r*24.));
      rgb=mix(rgb,core*(1.1+.08*mist),1.-smoothstep(.034,.035,r));
      gl_FragColor=vec4(max(vec3(0.),rgb),1.);
      #include <colorspace_fragment>
    }`,
  })
  const dome = mesh(root, new T.SphereGeometry(72, 48, 22), mat)
  dome.castShadow = false
  dome.renderOrder = -10
}
// Pigment variation stays fixed in world space, including in the lake reflection.
function pigment(c: Palette, near: boolean) {
  return new T.ShaderMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    uniforms: { haze: { value: new T.Color(c[1]) }, local: { value: near ? 1 : 0 } },
    vertexShader: `varying vec3 tint; varying vec3 p;
      void main(){p=position;tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 tint;varying vec3 p; uniform vec3 haze;uniform float local;
      float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
      float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);}
      void main(){
        vec2 loc=vec2((p.x+p.z*.67)*2.16,p.y*.55+p.z*.33);
        float f=noise(loc)*.51+noise(loc*2.37)*.26+noise(loc*5.19)*.15+noise(loc*13.)*.08;
        float ink=hash(floor(loc*23.))*.13+.58+f*.64;
        float air=noise(vec2(p.z*.6+p.x*.2,p.y*1.6))*.72+noise(loc.yx*.73)*.28;
        float fog=exp(-abs(p.y+1.24-air*.97)*1.07)*(.26+air*.52);
        float wisps=exp(-abs(p.y-.67+sin(p.x*.46)*.33-air*.84)*2.)*(air*.59);
        vec3 rgb=mix(tint*ink,haze,(fog+wisps+.028)*(1.-.65*local));
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  })
}
function crags(root: T.Object3D, c: Palette) {
  const g = new T.BufferGeometry(),
    pos: number[] = [],
    colors: number[] = [],
    index: number[] = []
  const r = rng(617)
  const horizon = new T.Color(c[1])
  const near = new T.Color(c[5]),
    far = new T.Color(c[4])
  for (let n = 0; n < 4; n++) {
    const first = pos.length / 3,
      N = 700,
      M = 14
    const phase = n * 1.45
    for (let i = 0; i <= N; i++) {
      const a = (i * TAU) / N,
        sa = Math.sin(a),
        ca = Math.cos(a)
      const shoulder = 0.5 + 0.5 * Math.sin(a * 8 + phase),
        peak = 0.5 + 0.5 * Math.sin(a * 19 + 2.3 * phase)
      const rise =
        0.72 +
        shoulder * 2.8 +
        peak * 2.1 +
        Math.sin(a * 41 + 0.97 * phase) * 0.71 +
        Math.sin(a * 97) * 0.29 +
        Math.sin(a * 176 + 0.17 * phase) * 0.099
      const gap = 1 - 0.82 * Math.exp(-Math.pow((sa + 0.15) * 4.25, 2)) * Math.max(0, ca)
      const yTop = 0.15 + gap * (rise * (0.98 + n * 0.24) + 0.29 * r())
      const distance = 30 + n * 8 + 4.3 * Math.cos(phase + a * 4) + 0.47 * Math.sin(19 * a)
      const lean = 0.38 * Math.cos(a * 31) + 0.42 * Math.sin(a * 64 + 1.1)
      for (let j = 0; j <= M; j++) {
        const u = j / M
        const y = -1.57 + yTop * u
        const d =
          distance -
          Math.pow(1 - u, 3) * 3.1 +
          (lean + 0.28 * Math.sin(a * 44 + u * 2.3)) * (0.9 + u) +
          0.18 * r()
        pos.push(sa * d, y, -ca * d)
        const color = near
          .clone()
          .lerp(far, n / 3)
          .multiplyScalar(0.82 + 0.15 * r() + lean * 0.19 + 0.12 * Math.sin(a * 33))
        color.lerp(horizon, 0.07 * n + Math.pow(1 - u, 3) * 0.24)
        colors.push(color.r, color.g, color.b)
        if (i && j) {
          const k = first + i * (M + 1) + j
          index.push(k - 1, k, k - M - 1, k - M - 1, k - M - 2, k - 1)
        }
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(index)
  const m = mesh(root, g, pigment(c, false))
  m.castShadow = false
}
// A single landscape mesh for the low islands, ledges and gnarled pines.
function woodland(root: T.Object3D, c: Palette) {
  const pos: number[] = [],
    cols: number[] = []
  const r = rng(804)
  const base = new T.Color(c[6]),
    leaf = new T.Color(c[7]),
    bright = new T.Color(c[4])
  function triangle(a: V, b: V, d: V, color: T.Color) {
    pos.push(...a, ...b, ...d)
    for (let i = 0; i < 3; i++) cols.push(color.r, color.g, color.b)
  }
  function mound(x: number, y: number, z: number, sx: number, sy: number, sz: number, tone: T.Color, n = 8) {
    const points: V[] = []
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n
      const k = 0.72 + r() * 0.45
      points.push([x + sx * k * Math.cos(a), y + sy * (0.32 + r() * 0.32), z + sz * k * Math.sin(a)])
    }
    const top: V = [x + sx * (r() - 0.5) * 0.6, y + sy, z + sz * (r() - 0.5) * 0.64]
    for (let i = 0; i < n; i++) {
      const p = points[i],
        q = points[(i + 1) % n]
      const light = tone.clone().multiplyScalar(0.79 + r() * 0.39 + Math.sin((i * TAU) / n) * 0.22)
      triangle(p, q, top, light)
      triangle(p, q, [x, y, z], light.multiplyScalar(0.67))
    }
  }
  const timber = new T.Color(c[6]).multiplyScalar(0.63)
  function branch(a: V, b: V, width: number) {
    for (const sign of [-1, 1]) {
      const dx = sign * width,
        dz = width
      triangle(
        [a[0] + dx, a[1], a[2] + dz],
        [a[0] - dx, a[1], a[2] - dz],
        [b[0] - dx * 0.4, b[1], b[2] - dz * 0.4],
        timber
      )
      triangle(
        [b[0] - dx * 0.4, b[1], b[2] - dz * 0.4],
        [b[0] + dx * 0.4, b[1], b[2] + dz * 0.4],
        [a[0] + dx, a[1], a[2] + dz],
        timber
      )
    }
  }
  function pine(x: number, y: number, z: number, height: number) {
    const twist = (r() - 0.5) * height * 0.32,
      h = height
    const mid: V = [x + twist, y + h * 0.54, z]
    branch([x, y, z], mid, 0.045 * h)
    branch(mid, [x + 0.36 * twist, y + h, z], 0.03 * h)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.21 + h,
        s = (1 - i * 0.087) * h
      const u = 0.42 + i * 0.09
      const q: V = [x + twist + 0.35 * s * Math.sin(a), y + h * u, z + 0.27 * s * Math.cos(a)]
      branch([x + twist * (1.49 - u), y + h * (u - 0.14), z], q, 0.016 * h)
      const bough = leaf.clone().lerp(bright, r() * 0.205)
      mound(q[0], q[1] - 0.077 * h, q[2], s * 0.31, s * 0.166, s * 0.28, bough, 11)
      for (let j = 0; j < 9; j++) {
        const angle = j * 2.4
        const x = q[0] + s * 0.217 * Math.cos(angle),
          z = q[2] + s * 0.202 * Math.sin(angle)
        const h0 = q[1] + s * (r() - 0.67) * 0.09
        const tone = bough.clone().multiplyScalar(0.8 + 0.74 * r())
        mound(x, h0 - 0.02 * s, z, (0.085 + 0.075 * r()) * s, s * (0.05 + 0.09 * r()), 0.117 * s, tone, 7)
      }
    }
  }
  for (let i = 0; i < 21; i++) {
    const angle = (TAU * (i + 0.12)) / 21
    const d = 18 + r() * 11
    const x = Math.sin(angle) * d,
      z = -Math.cos(angle) * d
    if (Math.abs(x) < 5.8 && z < 0) continue
    const size = 1.1 + r() * 2.34
    for (let j = 0; j < 17; j++) {
      const dx = (r() - 0.5) * size * 3.3,
        dz = (r() - 0.5) * size * 1.84
      const h = (0.62 + r() * 0.87) * size * (1 - (0.37 * Math.abs(dx)) / size)
      const color = base.clone().lerp(bright, r() * 0.34)
      mound(x + dx, -2.03, z + dz, 1.2 + 1.07 * r(), h + 0.76, 1 + r(), color, 8)
      if (j % 4 === 0 && h > 0.96) pine(x + dx, -1.71 + h * 0.66, z + dz, 1.3 + r() * 2.43)
      if (j % 2 === 0) {
        for (let k = 0; k < 6; k++) {
          const a = r() * TAU,
            depth = 0.75 + r()
          mound(
            x + dx + Math.cos(a) * depth,
            -1.76,
            z + dz + Math.sin(a) * depth,
            0.38 + r() * 0.58,
            0.42 + r() * 0.72,
            0.37 + r() * 0.54,
            leaf.clone().multiplyScalar(0.98 + r() * 0.24),
            8
          )
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  mesh(root, g, pigment(c, true)).castShadow = false
}
function building(parent: T.Group, c: Palette) {
  const root = group(parent)
  const roof = glow(c[9]),
    frame = glow(c[8]),
    sill = glow(c[6]),
    light = glow(c[10])
  for (let layer = 0; layer < 4; layer++) {
    const floor = group(root, 0, layer * 0.84, 0),
      size = 1.05 - layer * 0.136
    turn(
      floor,
      frame,
      [
        [0, 0],
        [size * 0.78, 0],
        [size * 0.78, 0.73],
        [0, 0.76],
      ],
      6
    )
    for (let i = 0; i < 6; i++) {
      const bay = group(floor)
      bay.rotation.y = ((i + 0.5) * TAU) / 6
      const x = size * 0.405
      box(bay, light, [x * 1.42, 0.412, 0.015], [0, 0.398, size * 0.68])
      for (const d of [-0.35, 0, 0.35]) box(bay, frame, [0.035, 0.441, 0.016], [x * d, 0.39, size * 0.7])
      shaft(bay, sill, [x, 0, size * 0.684], [x, 0.72, size * 0.684], 0.041, 0.041, 6)
      box(bay, sill, [2 * x, 0.065, 0.07], [0, 0.143, size * 0.674])
    }
    const side = turn(
      floor,
      roof,
      [
        [0.031, 0.657],
        [size * 1.34, 0.66],
        [size * 1.344, 0.72],
        [size * 1.1, 0.74],
        [size * 0.84, 0.846],
        [size * 0.49, 1.106],
        [0, 1.117],
      ],
      24
    )
    const v = side.geometry.getAttribute('position')
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        z = v.getZ(i)
      v.setY(
        i,
        v.getY(i) +
          Math.pow(Math.cos(Math.atan2(x, z) * 3), 4) * 0.124 * Math.pow(Math.hypot(x, z) / (size * 1.344), 3)
      )
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6
      const x = Math.sin(a) * size,
        z = Math.cos(a) * size
      shaft(floor, roof, [0.96 * x, 0.76, 0.96 * z], [1.47 * x, 1.013, 1.47 * z], 0.081, 0.014, 6)
      oval(floor, light, [0.045, 0.064, 0.045], [x * 1.29, 0.73, z * 1.29], 6)
    }
  }
  shaft(root, sill, [0, 3.38, 0], [0, 4.47, 0], 0.11, 0.014, 10)
  oval(root, light, [0.082, 0.094, 0.082], [0, 4.17, 0], 6)
  turn(
    root,
    sill,
    [
      [0, -1],
      [2, -0.9],
      [1.52, -0.15],
      [1.57, 0],
      [0, 0],
    ],
    8
  )
  return bake(root)
}
function bridge(p: T.Group, c: Palette) {
  const span = group(p, 0, -1.47, -20.6)
  span.rotation.y = -0.17
  const stone = glow(c[6]),
    trim = glow(c[5]),
    lamps = glow(c[10])
  for (let i = -2; i <= 2; i++) {
    const arch = group(span, i * 4.58, 0, 0)
    const rise = 0.78 + 0.32 * (2 - Math.abs(i))
    for (let j = 0; j < 18; j++) {
      const x = 2.29 * Math.cos((PI * (j + 0.5)) / 18),
        y = rise * Math.sin((PI * (j + 0.5)) / 18)
      const top = 1.3 + 0.96 * Math.cos((x + i * 4.58) * 0.131),
        dx = Math.abs(2.29 * (Math.cos((PI * j) / 18) - Math.cos((PI * (j + 1)) / 18)))
      box(arch, stone, [dx + 0.07, top - y, 0.87], [x, (top + y) * 0.5, 0])
      box(arch, trim, [dx + 0.05, 0.083, 0.96], [x, top, 0.03])
      if (j % 3 === 0) {
        box(arch, stone, [0.065, 0.392, 0.06], [x, top + 0.19, 0.42])
        if (j === 6) box(arch, lamps, [0.1, 0.18, 0.1], [x, top + 0.446, 0.42])
      }
    }
  }
  bake(span)
}
function skiff(parent: T.Group, c: Palette) {
  const g = group(parent)
  const hull = glow(c[6]),
    wood = glow(c[8]),
    weave = glow(c[5]),
    light = glow(c[10])
  for (let j = -8; j <= 8; j++) {
    const q = j / 8
    const w = 0.77 - 0.63 * Math.pow(Math.abs(q), 3)
    const y = 0.14 + 0.195 * Math.pow(q, 4)
    box(g, hull, [0.18, y + 0.13, w], [j * 0.164, y * 0.5 - 0.065, 0])
    for (const k of [-1, 1]) box(g, wood, [0.178, 0.055, 0.059], [j * 0.164, y, (k * w) / 2])
  }
  const canopy = mesh(
    g,
    new T.CylinderGeometry(0.366, 0.366, 1.39, 22, 1, true, -PI / 2, PI),
    weave,
    0.05,
    0.211,
    0
  )
  canopy.quaternion.setFromAxisAngle(new T.Vector3(1, 1, 1).normalize(), -TAU / 3)
  for (let i = -3; i <= 3; i++) {
    const hoop = mesh(g, new T.TorusGeometry(0.377, 0.021, 5, 22, PI), hull, 0.05 + 0.22 * i, 0.211, 0)
    hoop.rotation.y = PI / 2
  }
  for (const k of [-1, 1]) box(g, wood, [1.43, 0.067, 0.069], [0.05, 0.206, k * 0.34])
  shaft(g, hull, [-1, 0.12, 0], [-1.091, 0.837, 0], 0.023, 0.016, 6)
  shaft(g, hull, [-1.29, 0.79, 0], [-0.93, 0.79, 0], 0.015, 0.013, 6)
  shaft(g, wood, [0.85, 0.31, 0.09], [1.79, 0.02, 0.558], 0.02, 0.03, 6)
  oval(g, light, [0.078, 0.107, 0.076], [-1.214, 0.69, 0], 8)
  bake(g)
  const sites = [
    [-14.45, -6.72, -0.23, 1.36],
    [6.83, -12, -0.21, 0.69],
    [16, 8.79, -1.46, 1.17],
    [-6.3, 13.75, 0.39, 1.24],
  ]
  sites.forEach(([x, z, yaw, s], i) => {
    const ship = i ? g.clone() : g
    ship.position.set(x, -1.512, z)
    ship.rotation.y = yaw
    ship.scale.setScalar(s)
    parent.add(ship)
  })
}
export function islands(key: SceneKey) {
  const scene = new T.Scene(),
    c = skies[key]
  atmosphere(scene, c, key === 'moon')
  crags(scene, c)
  woodland(scene, c)
  const cities = group(scene)
  const pagoda = building(cities, c)
  const sites = [
    [-11.9, -22.38, 1.41],
    [12.3, -18.65, 0.96],
    [21, 3, 1.12],
    [-16, 16, 1.59],
    [12.4, 22.5, 1.12],
  ]
  sites.forEach(([x, z, k], i) => {
    const temple = i ? pagoda.clone() : pagoda
    temple.position.set(x, -0.61, z)
    temple.scale.setScalar(k)
    cities.add(temple)
  })
  bridge(cities, c)
  skiff(cities, c)
  cities.traverse((o) => {
    o.castShadow = false
    o.receiveShadow = false
  })
  return scene
}
