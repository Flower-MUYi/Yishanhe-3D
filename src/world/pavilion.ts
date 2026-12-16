import * as T from 'three'
import { PI, box, group, mesh, glow, bake, shaft, coat, ring, turn, flat, shade, oval } from './forms'
import { TAU, mapOf, paper, rng, softSpot, type SceneKey } from './art'
import { islands } from './isles'

const waterline = -1.54
function planks(key: SceneKey) {
  const c = paper(1536),
    r = rng(233)
  const [bright, mid, deep] =
    key === 'moon'
      ? ['#546573', '#3b464e', '#202f40']
      : key === 'dusk'
        ? ['#995131', '#672f1e', '#451915']
        : ['#b98550', '#8e603c', '#543725']
  const body = c.createLinearGradient(213, 0, 1284, 1536)
  body.addColorStop(0, bright)
  body.addColorStop(0.5, mid)
  body.addColorStop(1, deep)
  c.fillStyle = body
  c.fillRect(0, 0, 1536, 1536)
  for (let y = 0; y < 1536; y += 96) {
    c.fillStyle = 'rgba(255,244,193,' + (0.02 + r() * 0.067) + ')'
    c.fillRect(0, y, 1536, 94)
    c.fillStyle = 'rgba(26,7,5,.32)'
    c.fillRect(0, y + 93, 1536, 3)
    for (let i = 0; i < 110; i++) {
      const a = y + 93 * r(),
        x = -68 + 1200 * r(),
        dx = 119 + 544 * r()
      c.beginPath()
      c.moveTo(x, a)
      c.bezierCurveTo(x + 70, a + (r() - 0.5) * 6, x + dx * 0.7, a - 1, x + dx, a + r() - 0.5)
      c.lineWidth = r() + 0.2
      c.strokeStyle = i % 3 ? 'rgba(27,12,3,.089)' : 'rgba(255,221,149,.163)'
      c.stroke()
    }
  }
  c.translate(768, 768)
  c.lineWidth = 4
  c.strokeStyle = '#d19b5e'
  for (const radius of [709, 718, 756, 763]) {
    c.beginPath()
    c.arc(0, 0, radius, 0, TAU)
    c.stroke()
  }
  c.lineWidth = 3
  c.strokeStyle = '#f9d58fbc'
  for (let i = 0; i < 96; i++) {
    c.rotate(TAU / 96)
    c.beginPath()
    c.moveTo(-25, 727)
    c.lineTo(21, 727)
    c.lineTo(21, 748)
    c.lineTo(-15, 748)
    c.lineTo(-15, 735)
    c.lineTo(10, 735)
    c.stroke()
  }
  return mapOf(c, 6)
}
function terrace(root: T.Object3D, key: SceneKey) {
  const table = group(root)
  const brass = coat('#b17b36', 0.64, 0.29),
    timber = coat(key === 'moon' ? '#232c3d' : '#4b1f19', 0.11, 0.42)
  const parquet = planks(key)
  const floor = mesh(
    table,
    new T.CircleGeometry(8.39, 144),
    coat('#ffffff', 0.07, 0.5, { map: parquet, bumpMap: parquet, bumpScale: 0.017 }),
    0,
    -0.542,
    0
  )
  floor.rotation.x = -PI / 2
  floor.castShadow = false
  turn(
    table,
    timber,
    [
      [0, -1.56],
      [7.96, -1.56],
      [7.96, -1.12],
      [8.32, -0.949],
      [8.39, -0.765],
      [8.39, -0.548],
      [0, -0.548],
    ],
    144
  )
  ring(table, brass, 8.4, 0.031, -0.576, 144)
  const stone = coat(key === 'moon' ? '#30414e' : key === 'dawn' ? '#bca27c' : '#744738', 0.09, 0.64)
  const shadeColor = coat(key === 'dawn' ? '#e3c997' : '#685044')
  const panels = glow(key === 'moon' ? '#ffe496' : '#ffc970')
  const fittings = group(table)
  const objects = group(root)
  const radiance = new T.MeshBasicMaterial({
    color: '#ff9136',
    map: softSpot('rgba(255,158,63,', 0.35),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const lit = new T.SpriteMaterial({
    map: softSpot('rgba(255,215,149,', 0.52),
    color: '#ffad50',
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  for (let j = 0; j < 24; j++) {
    const a = (j * TAU) / 24
    const post = group(fittings, 8.11 * Math.sin(a), -0.54, 8.11 * Math.cos(a))
    post.rotation.y = a
    const extra = group(objects, post.position.x, -0.54, post.position.z)
    const tall = j % 3 === 1
    const h = tall ? 0.67 : 0.48
    box(post, stone, [0.224, h, 0.218], [0, h / 2, 0], 0.02)
    for (const y of [0.054, h - 0.037]) box(post, shadeColor, [0.286, 0.087, 0.283], [0, y, 0], 0.018)
    const rail = group(fittings)
    rail.rotation.y = a + PI / 24
    for (const y of [-0.43, -0.205]) box(rail, stone, [2.12, 0.094, 0.149], [0, y, 8.04], 0.023)
    for (const x of [-0.73, -0.365, 0, 0.365, 0.73]) box(rail, stone, [0.092, 0.21, 0.088], [x, -0.313, 8.04])
    if (!tall) {
      oval(post, shadeColor, [0.094, 0.109, 0.094], [0, h + 0.082, 0], 9)
      continue
    }
    const housing = group(post, 0, h, 0)
    box(housing, timber, [0.428, 0.091, 0.426], [0, 0.046, 0], 0.023)
    box(housing, brass, [0.389, 0.07, 0.389], [0, 0.108, 0], 0.01)
    box(housing, panels, [0.328, 0.493, 0.328], [0, 0.36, 0])
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        shaft(housing, timber, [x * 0.156, 0.12, z * 0.156], [x * 0.156, 0.617, z * 0.156], 0.027, 0.027, 6)
    for (const y of [0.204, 0.533]) box(housing, brass, [0.347, 0.022, 0.345], [0, y, 0])
    const roof = turn(
      housing,
      timber,
      [
        [0, 0.58],
        [0.393, 0.605],
        [0.388, 0.663],
        [0.24, 0.706],
        [0.105, 0.795],
        [0.02, 0.848],
      ],
      4
    )
    roof.rotation.y = PI / 4
    oval(housing, brass, [0.051, 0.069, 0.051], [0, 0.854, 0], 10)
    const glowOrb = new T.Sprite(lit)
    glowOrb.scale.set(1.51, 1.51, 1)
    glowOrb.position.y = h + 0.4
    extra.add(glowOrb)
    flat(extra, radiance, 2.4, 2.4, 0.011)
    shade(extra, 0.77, 0.006, 0.48)
  }
  bake(fittings)
}
function riverlights(parent: T.Group, key: SceneKey) {
  const random = rng(8812)
  const flare = new T.SpriteMaterial({
    map: softSpot('rgba(255,208,139,', 0.76),
    color: '#ffba5d',
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const petals = coat(key === 'moon' ? '#a3e6ef' : '#ffb9b2', 0.09, 0.4, {
    side: T.DoubleSide,
    emissive: key === 'moon' ? '#327991' : '#753c40',
    emissiveIntensity: 0.32,
  })
  const green = coat(key === 'moon' ? '#476c74' : '#52744a', 0.18, 0.49, { side: T.DoubleSide })
  const pale = coat(key === 'moon' ? '#485d84' : '#96a963', 0.12, 0.49, { side: T.DoubleSide })
  const wick = glow('#ffdd84'),
    shade = glow('#602c1d')
  const sets: T.Group[] = []
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.19) * TAU) / 12,
      d = 10.71 + random() * 2.99
    const garden = group(parent, d * Math.cos(a), waterline + 0.016, d * Math.sin(a))
    const details = group(garden)
    if (key === 'dusk' || (i % 3 === 2 && key !== 'dawn')) {
      for (let j = 0; j < 3; j++) {
        const s = 0.26 + random() * 0.25
        const fire = group(details, 1.73 * Math.sin(j * 2), 0, 1.66 * Math.cos(j * 2))
        fire.rotation.y = i + j
        box(fire, shade, [s, 0.078, s], [0, 0, 0])
        box(fire, wick, [s * 0.79, s * 0.76, s * 0.79], [0, s * 0.412, 0])
        const halo = new T.Sprite(flare)
        halo.position.copy(fire.position)
        halo.position.y = s * 0.43
        halo.scale.setScalar(s * 3.83)
        garden.add(halo)
      }
    } else {
      for (let j = 0; j < 13; j++) {
        const angle = j * 2.4,
          x = 0.42 * Math.sqrt(j) * Math.cos(angle),
          z = 0.51 * Math.sqrt(j) * Math.sin(angle)
        const r = 0.19 + 0.32 * random()
        const pad = mesh(
          details,
          new T.CircleGeometry(r, 22, 0.12, TAU - 0.24),
          j % 3 ? green : pale,
          x,
          0.012 * random(),
          z
        )
        pad.rotation.set(-PI / 2, 0, angle)
        const vertices = pad.geometry.getAttribute('position')
        for (let k = 1; k < vertices.count; k++) vertices.setZ(k, 0.022 + 0.032 * Math.sin(k * 0.57))
        pad.geometry.computeVertexNormals()
        if (j !== 2 && j !== 4 && j !== 9) continue
        const flower = group(details, x, 0.057, z)
        for (let k = 0; k < 15; k++) {
          const u = k * 2.4,
            size = k < 8 ? 0.134 : 0.093
          const leaf = oval(
            flower,
            petals,
            [size * 0.54, size, size * 0.244],
            [size * Math.sin(u), k < 8 ? 0.078 : 0.115, size * Math.cos(u)],
            7
          )
          leaf.rotation.set(k < 8 ? 0.88 : 0.39, u, 0, 'YXZ')
        }
        oval(flower, wick, [0.047, 0.079, 0.047], [0, 0.149, 0], 8)
      }
    }
    bake(details)
    details.traverse((o) => {
      o.castShadow = false
      o.receiveShadow = false
    })
    sets.push(garden)
  }
  return (seconds: number) =>
    sets.forEach((g, i) => {
      g.position.y = waterline + 0.021 + 0.007 * Math.sin(seconds * 1.39 + i)
      g.rotation.y = 0.031 * Math.sin(i + seconds * 0.53)
      g.rotation.x = 0.004 * Math.cos(i * 0.77 + seconds * 1.65)
    })
}
function lake(parent: T.Group, reflection: T.Texture, key: SceneKey) {
  const color = key === 'dawn' ? '#69a29a' : key === 'dusk' ? '#8b4533' : '#2a485d'
  const sheen = key === 'dawn' ? '#ffe4ad' : key === 'dusk' ? '#ff9f37' : '#a0d4eb'
  const material = new T.ShaderMaterial({
    uniforms: {
      mirror: { value: reflection },
      base: { value: new T.Color(color) },
      sun: { value: new T.Color(sheen) },
      timer: { value: 0 },
    },
    vertexShader: `
      varying vec4 clip;
      varying vec3 point;
      void main(){
        vec4 q=modelMatrix*vec4(position,1.);
        point=q.xyz;
        clip=projectionMatrix*viewMatrix*q;
        gl_Position=clip;
      }`,
    fragmentShader: `
      varying vec4 clip;
      varying vec3 point;
      uniform sampler2D mirror;
      uniform vec3 base,sun;
      uniform float timer;
      float hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
      float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);}
      void main(){
        vec3 eye=normalize(cameraPosition-point);
        vec2 uv=clip.xy/clip.w*.5+.5;
        uv.y=1.-uv.y;
        vec2 surface=point.xz;
        float t=timer*.67;
        float m=n(surface*vec2(.52,2.96)-vec2(t,t*.5));
        float k=n(surface*vec2(1.5,7.63)+vec2(-t*.51,t));
        float fine=n(surface*vec2(3.2,16.93)+vec2(t,-t*1.25));
        float ring=sin(length(surface)*7.-t*2.13)*.111;
        float dx=.56*m+.29*k+.15*fine-.5;
        float dy=.41*k+.25*fine+.34*m-.5+ring;
        vec2 tilt=vec2(dx*.033,dy*.051)*clamp(16./clip.w,.32,1.58);
        vec3 reflected=texture2D(mirror,clamp(uv+tilt,.001,.999)).rgb;
        float fr=pow(1.-max(eye.y,0.),2.);
        float b=sin(2.4*surface.x+timer)*.02+.01;
        vec3 rgb=mix(base*(.95+dy*.38+b),reflected,.43+.52*fr);
        vec3 normal=normalize(vec3(dx*.51,1.,dy*.56));
        vec3 light=normalize(vec3(-.152,.15,-1.));
        float spot=max(dot(reflect(-eye,normal),light),0.);
        rgb+=sun*(.29*pow(spot,56.)+2.05*pow(spot,560.));
        rgb*=.48+.52*smoothstep(8.16,9.8,length(surface));
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  })
  const plane = flat(parent, material, 122, 122, waterline)
  plane.receiveShadow = false
  return (time: number) => (material.uniforms.timer.value = time * 0.001)
}
export function pavilion(parent: T.Group, key: SceneKey) {
  const root = group(parent)
  const horizon = islands(key)
  root.add(horizon)
  terrace(root, key)
  const float = riverlights(root, key)
  const camera = new T.PerspectiveCamera()
  camera.matrixAutoUpdate = false
  const reflect = new T.Matrix4().makeScale(1, -1, 1).setPosition(0, waterline * 2, 0)
  const upright = new T.Matrix4().makeScale(1, -1, 1)
  const rt = new T.WebGLRenderTarget(640, 384)
  const water = lake(root, rt.texture, key)
  const last = new T.Matrix4(),
    projection = new T.Matrix4()
  const differs = (a: T.Matrix4, b: T.Matrix4) =>
    a.elements.some((v, i) => Math.abs(v - b.elements[i]) > 0.00025)
  function draw(t: number, r: T.WebGLRenderer, live: T.PerspectiveCamera, power: boolean) {
    water(t)
    float(t * 0.001)
    const height = power ? 254 : 549
    const width = Math.min(Math.round(height * live.aspect), power ? 520 : 1152)
    if (
      rt.width === width &&
      rt.height === height &&
      !differs(last, live.matrixWorld) &&
      !differs(projection, live.projectionMatrix)
    )
      return
    last.copy(live.matrixWorld)
    projection.copy(live.projectionMatrix)
    rt.setSize(Math.max(1, width), height)
    camera.matrix.copy(live.matrixWorld).premultiply(reflect).multiply(upright)
    camera.updateMatrixWorld(true)
    camera.projectionMatrix.copy(live.projectionMatrix)
    camera.projectionMatrix.elements[9] *= -1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    const prev = r.getRenderTarget()
    try {
      r.setRenderTarget(rt)
      r.render(horizon, camera)
    } finally {
      r.setRenderTarget(prev)
    }
  }
  return { root, draw, dispose: () => rt.dispose() }
}
