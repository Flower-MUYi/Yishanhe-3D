import * as T from 'three'
import { TAU, paper, rng, mapOf } from './art'
import { bake, box, coat, glow, group, mesh, oval, shaft, strip, turn, PI } from './forms'
import { aura } from './choreography'

function mountain(root: T.Group, radius: number, top: number, phase: number, m: T.Material) {
  const vertices: number[] = [],
    indices: number[] = []
  const n = 256,
    rings = 12
  const random = rng(838 + phase)
  let jitter = 0
  for (let i = 0; i <= n; i++) {
    const a = (TAU * i) / n
    jitter = 0.59 * jitter + random() * 0.22
    const ridge =
      0.55 + 0.31 * Math.cos(7 * a + phase) + 0.09 * Math.sin(17 * a + phase) + 0.09 * Math.sin(41 * a) + jitter
    const height = top * ridge * (0.55 + 0.45 * Math.cos(a * 2 + 0.65 * phase))
    for (let j = 0; j <= rings; j++) {
      const v = j / rings
      const crag = 0.25 * Math.sin(a * 31 + 0.71 * Math.cos(a * 7 + v)) + 0.23 * Math.sin(65 * a + 1.6 * v)
      const d = radius - 1.29 + 1.31 * v + crag + 0.35 * Math.cos(5 * a)
      const y = -1.5 + v * (height + 1.32) + 0.226 * Math.sin(v * 2.2 * PI + a * 6) * v
      vertices.push(d * Math.cos(a), y, d * Math.sin(a))
      if (i > 0 && j > 0) {
        const slot = (rings + 1) * i + j
        indices.push(slot - rings - 2, slot - 1, slot, slot - rings - 2, slot, slot - rings - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const terrain = mesh(root, geo, m)
  terrain.castShadow = false
}
function temple(parent: T.Group, cold: boolean) {
  const base = group(parent),
    dark = coat(cold ? '#0f182c' : '#231519', 0.48, 0.56),
    gold = coat('#ae7435', 0.47, 0.3),
    light = glow(cold ? '#ecb55d' : '#ffc864')
  const eave = coat(cold ? '#163650' : '#421f18', 0.51, 0.25)
  for (let i = 0; i < 5; i++) {
    const floor = group(base, 0, i * 0.409, 0)
    const width = 0.419 - i * 0.04
    for (let j = 0; j < 6; j++) {
      const angle = (j * TAU) / 6
      const side = group(floor)
      side.rotation.y = angle
      const x = width * 0.5
      box(side, dark, [width + 0.01, 0.393, 0.086], [0, 0.196, width * 0.86], 0.012)
      box(side, light, [width * 0.58, 0.168, 0.013], [0, 0.192, width * 0.86 + 0.05])
      for (const f of [-1, 0, 1])
        box(side, dark, [0.013, 0.177, 0.018], [f * 0.101 * width, 0.192, width * 0.86 + 0.063])
      shaft(side, gold, [x, 0, width * 0.86], [x, 0.409, width * 0.86], 0.018, 0.017, 7)
      strip(
        side,
        gold,
        [
          [0, 0.408, width],
          [0, 0.312, width * 1.39],
          [0, 0.337, width * 1.628],
        ],
        0.021
      )
    }
    turn(
      floor,
      eave,
      [
        [0.06, 0.34],
        [width * 1.582, 0.339],
        [width * 1.507, 0.379],
        [width * 1.221, 0.398],
        [width * 0.862, 0.573],
        [0, 0.573],
      ],
      6
    )
  }
  shaft(base, gold, [0, 2.02, 0], [0, 2.522, 0], 0.089, 0.011)
  oval(base, gold, [0.081, 0.092, 0.081], [0, 2.334, 0])
  return bake(base)
}
// Cylindrical layers give the orbit parallax even on wide displays. Each
// mountain's height varies continuously around the camera.
export function range(root: T.Group, cold: boolean, ink: string, accent: string) {
  const dark = new T.Color(ink)
  for (let n = 0; n < 3; n++) {
    const mat = coat(dark.clone().multiplyScalar(1 + 0.39 * n), 0.054, 0.9, { side: T.DoubleSide })
    mountain(root, 6.02 + n * 2.22, 2.34 + n * 1.23, n + 2, mat)
  }
  const templeA = temple(root, cold)
  templeA.position.set(-4.95, -0.21, -4.02)
  templeA.scale.setScalar(1.32)
  const templeB = templeA.clone()
  templeB.position.set(4.89, 0.21, -4.96)
  templeB.scale.setScalar(0.86)
  root.add(templeB)
  for (const v of [-1, 1]) {
    const haze = aura(root, accent, 7.771, v * 3.97, 0.865, -5.13)
    haze.scale.y = 1.957
    haze.material.opacity = 0.16
  }
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      zenith: { value: new T.Color(ink) },
      horizon: { value: new T.Color(accent) },
      uTime: { value: 0 },
    },
    vertexShader: `
    varying vec3 v;
    void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `
    varying vec3 v;
    uniform vec3 zenith,horizon;
    uniform float uTime;
    float hash(vec2 uv){ vec3 p=fract(vec3(uv.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z); }
    float n(vec2 st){vec2 a=floor(st),b=fract(st);b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+vec2(1.,1.)),b.x),b.y);}
    void main(){
      vec3 dir=normalize(v);
      vec2 pos=vec2(atan(dir.x,dir.z)*3.3,dir.y*6.3);
      pos.x+=uTime*.18;
      float fog=.48*n(pos)+.31*n(pos*2.6)+.14*n(pos*5.5)+.07*n(pos*13.5);
      float band=(dir.y-.093+.107*fog)*4.1;
      float light=exp(-band*band);
      gl_FragColor=vec4(zenith*(.36+fog*1.6)+horizon*light*(.017+fog*fog*.316),1.);
      #include <colorspace_fragment>
    }`,
  })
  const dome = mesh(root, new T.SphereGeometry(32, 40, 18), material)
  dome.castShadow = false
  dome.renderOrder = -10
  return (t: number) => (material.uniforms.uTime.value = t)
}
export function pool(root: T.Group) {
  const geo = new T.CircleGeometry(6.33, 128, 0, TAU)
  const m = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 p;
      uniform float time;
      float swell(vec2 q){
        float t=time*4.1;
        return sin(27.*length(q)+1.1*sin(q.x*4.+t)-t*7.)*.19
          +sin(4.*q.x+t+cos(q.y*5.)*.7)*.25
          +sin(q.y*18.+cos(q.x*3.+t*.8)*1.83-t*2.1)*.16
          +sin(q.y*34.+cos(q.x*9.-t)*1.91+t*4.91)*.08;
      }
      void main(){
        float w=swell(p);
        vec2 ripple=vec2(w-swell(p+vec2(.03,0.)),w-swell(p+vec2(0.,.03)));
        float glints=max(dot(normalize(vec3(ripple,.18)),normalize(vec3(.24,.81,.6))),0.);
        float flash=pow(glints,13.);
        float bright=1.-smoothstep(0.,2.,abs(p.x-1.05+.33*w));
        vec3 tone=mix(vec3(.004,.023,.061),vec3(.019,.223,.282),.37+w*.72);
        tone+=flash*(.27+bright)*vec3(.38,.87,1.)+bright*bright*.049;
        gl_FragColor=vec4(tone,.894);
        #include <colorspace_fragment>
      }`,
  })
  const circle = mesh(root, geo, m, 0, 0.011, 0)
  circle.rotation.x = -PI / 2
  circle.renderOrder = -1
  const lily = coat('#14676e', 0.13, 0.33, { side: T.DoubleSide }),
    veins = coat('#47aca6', 0.34, 0.43)
  const lilypads = group(root),
    rand = rng(1223)
  for (let i = 0; i < 18; i++) {
    const a = rand() * TAU,
      r = 2.42 + rand() * 2.67
    const pad = group(lilypads, Math.sin(a) * r, 0.031 + i * 0.002, Math.cos(a) * r)
    pad.scale.setScalar(0.168 + rand() * 0.36)
    pad.rotation.y = a
    const disk = mesh(pad, new T.CircleGeometry(1, 39, 0.19, 5.877), lily)
    disk.rotation.x = -PI / 2
    for (let j = 0; j < 11; j++) {
      const b = j * 0.517 + 0.33
      shaft(pad, veins, [0, 0.012, 0], [Math.cos(b) * 0.88, 0.008, Math.sin(b) * 0.88], 0.012, 0.004, 5)
    }
  }
  bake(lilypads)
  return (t: number) => {
    m.uniforms.time.value = t
    lilypads.position.y = 0.011 * Math.sin(11 * t)
  }
}
export function lacquer(root: T.Group, night: string, accent: string) {
  const c = paper(1024),
    n = rng(765)
  const g = c.createRadialGradient(512, 512, 0, 512, 512, 512)
  g.addColorStop(0, night)
  g.addColorStop(0.57, '#20151c')
  g.addColorStop(1, night)
  c.fillStyle = g
  c.fillRect(0, 0, 1024, 1024)
  c.strokeStyle = accent
  c.translate(512, 512)
  for (let i = 0; i < 2300; i++) {
    c.lineWidth = n() * 0.72 + 0.2
    c.globalAlpha = 0.019 + n() * 0.075
    c.beginPath()
    const a = n() * TAU
    c.arc(0, 0, 490 * n(), a, a + n() * 0.6)
    c.stroke()
  }
  for (let i = 0; i < 48; i++) {
    c.rotate(TAU / 48)
    c.globalAlpha = 0.34
    c.lineWidth = 1.25
    c.strokeRect(-7.5, 396, 15, 16)
    c.beginPath()
    c.moveTo(0, 396)
    c.lineTo(-16, 354)
    c.lineTo(0, 337)
    c.lineTo(16, 354)
    c.closePath()
    c.stroke()
    c.beginPath()
    c.moveTo(0, 296)
    c.lineTo(0, 328)
    c.stroke()
  }
  const surface = mesh(
    root,
    new T.CircleGeometry(4.175, 128),
    coat('#ffffff', 0.255, 0.468, { map: mapOf(c), emissive: night, emissiveIntensity: 0.18 }),
    0,
    -0.016,
    0
  )
  surface.rotation.x = -PI / 2
  surface.castShadow = false
}
