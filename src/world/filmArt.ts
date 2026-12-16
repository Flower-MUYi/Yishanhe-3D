/**
 * 弈山河 · 山色入帘
 * A small, fully procedural theatre. The ink ridges are layered curved meshes,
 * not a backdrop image. All shader clocks are advanced explicitly by the cut.
 */
import * as T from 'three'
import { rng, TAU } from './art'
import { PI, bake, box, coat, glow, group, mesh, oval, ring, strip, turn, type V } from './forms'
import { smooth, part } from './choreography'

export interface Wash {
  ink: string
  mist: string
  light: string
  cold: boolean
  lake: boolean
  sun: number
  seed: number
}
const field = `
float grain(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1093,.1077,.1217));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noiseInk(vec2 p){
  vec2 q=floor(p), x=fract(p); x=x*x*(3.-2.*x);
  return mix(mix(grain(q),grain(q+vec2(1.,0.)),x.x),
             mix(grain(q+vec2(0.,1.)),grain(q+1.),x.x),x.y);
}
`

// Continuous ridges around the back and both wings. The front of the stage
// remains open even when the camera pulls out to fit a portrait display.
function fold(root: T.Group, w: Wash, layer: number, time: T.IUniform<number>) {
  const verts: number[] = [],
    uv: number[] = [],
    idx: number[] = []
  const n = 512,
    rows = 8,
    radius = 7.3 + layer * 4.1
  const phase = w.seed * 0.416 + layer * 3.24,
    rand = rng(w.seed * 53 + layer)
  let jitter = 0
  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * 3.75
    jitter = jitter * 0.61 + (rand() - 0.5) * 0.14
    const n1 =
      0.6 * Math.sin(a * 7 + phase) +
      0.36 * Math.cos(13 * a + phase * 1.53) +
      0.3 * Math.sin(25 * a - phase * 0.47)
    const n2 = 0.14 * Math.cos(44 * a + phase * 1.71) + 0.077 * Math.cos(91 * a + phase * 3.76) + jitter
    const crest = 0.52 + layer * 0.593 + (n1 + n2) * (0.68 + layer * 0.17) + Math.min(1.3, Math.abs(a) * 1.5)
    for (let j = 0; j <= rows; j++) {
      const v = j / rows,
        v2 = 1 - (1 - v) ** 2
      const radial = radius - (1 - v2) * (2.41 + 0.57 * n1) + 0.17 * Math.cos(a * 29 + 2 * v)
      const z = -radial * Math.cos(a)
      verts.push(Math.sin(a) * radial, -6 + (6 + crest) * v2, z)
      uv.push(a, v2)
      if (i && j) {
        const k = i * (rows + 1) + j
        idx.push(k - rows - 2, k - 1, k, k - rows - 2, k, k - rows - 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  const ink = new T.Color(w.ink),
    mist = new T.Color(w.mist),
    brass = new T.Color(w.light)
  const top = ink.clone().lerp(mist, 0.054 + 0.21 * layer)
  const foot = mist.clone().lerp(brass, 0.034 + layer * 0.028)
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      top: { value: top },
      foot: { value: foot },
      gold: { value: brass },
      clock: time,
      phase: { value: phase },
    },
    vertexShader: `
      varying vec3 vFold;
      void main(){
        vFold=vec3(uv.x,position.y,uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 vFold;uniform vec3 top,foot,gold;uniform float clock,phase;
      ${field}
      void main(){
        vec2 p=vFold.xy+vec2(phase,.0);
        float mist=noiseInk(p*vec2(4.,1.9)+vec2(clock*.48,phase));
        float crag=noiseInk(p*vec2(29.,.74)+mist*.69);
        float ridge=noiseInk(p*vec2(118.,3.)+crag*1.72);
        float haze=1.-smoothstep(-1.4,1.95,p.y+mist*.6);
        float wash=1.-smoothstep(.01,.38,1.-vFold.z);
        float smoke=.034+.19*mist+.082*crag+.051*ridge;
        vec3 shade=mix(top,foot,clamp(haze*.75+(1.-wash)*smoke,0.,1.));
        float edge=1.-smoothstep(.0,max(.0018,1.13*fwidth(vFold.z)),1.-vFold.z);
        shade+=gold*(.007+.078*smoothstep(.38,.91,crag))*edge;
        gl_FragColor=vec4(shade,1.);
        #include <colorspace_fragment>
      }`,
  })
  const slope = mesh(root, geo, mat)
  slope.castShadow = slope.receiveShadow = false
  slope.name = '青绿远岫 · ' + (layer + 1)
}

function sky(root: T.Group, w: Wash, time: T.IUniform<number>, stress: T.IUniform<number>) {
  const skyMaterial = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      dark: { value: new T.Color(w.ink) },
      haze: { value: new T.Color(w.mist) },
      gold: { value: new T.Color(w.light) },
      clock: time,
      contact: stress,
      phase: { value: w.seed * 0.73 },
    },
    vertexShader: `
      varying vec3 direction;
      void main(){direction=position-cameraPosition;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 direction; uniform vec3 dark,haze,gold; uniform float clock,phase,contact;
      ${field}
      void main(){
        vec3 d=normalize(direction);
        vec2 p=vec2(atan(d.x,-d.z)*2.7+phase+clock*.12,d.y*9.);
        float cloud=noiseInk(p)*.63+noiseInk(p*2.18)*.23+noiseInk(p*6.73)*.14;
        float band=(d.y+.104+.064*(cloud-.5));
        float fringe=exp(-band*band*32.);
        vec3 col=mix(dark*.66,haze,fringe*(.29+.57*cloud));
        col+=gold*fringe*(.023+.098*cloud*cloud+.042*contact);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  const sky = mesh(root, new T.SphereGeometry(34, 48, 24), skyMaterial)
  sky.name = '缂丝天光'
  sky.castShadow = sky.receiveShadow = false
  sky.renderOrder = -20
  for (let i = 0; i < 3; i++) fold(root, w, i, time)
  if (w.sun === 0) return
  // Carved sun/moon floats in front of the far ridge and behind the pass.
  const moon = group(root, 1.126 * w.sun, 1.644 + (w.seed % 3) * 0.111, -7.34)
  moon.name = w.cold ? '玉魄' : '金乌'
  const rad = 0.596 + (w.seed % 4) * 0.063
  const pearl = new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(w.cold ? '#fff2cd' : '#ffcc83') }, clock: time },
    vertexShader: `
      varying vec3 p;
      void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `
      varying vec3 p;uniform vec3 tint;uniform float clock;
      ${field}
      void main(){
        float fleck=noiseInk(p.xy*9.)*.16+noiseInk(p.xy*3.)*.56;
        float veil=noiseInk(p.xy*vec2(1.,10.)+vec2(clock*.2,0.));
        vec3 col=tint*(.80+.17*fleck+.14*veil+.19*p.y);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  const sun = mesh(moon, new T.SphereGeometry(rad, 56, 24), pearl)
  sun.castShadow = sun.receiveShadow = false
  const bloom = mesh(
    moon,
    new T.SphereGeometry(rad * 2.94, 44, 22),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      blending: T.AdditiveBlending,
      uniforms: { colour: { value: new T.Color(w.light) } },
      vertexShader: `
      varying vec3 n,v;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;v=mv.xyz;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `
      varying vec3 n,v;uniform vec3 colour;
      void main(){float a=pow(max(.0,dot(normalize(n),normalize(v))),6.);
        gl_FragColor=vec4(colour,min(.57,a*.54));
        #include <colorspace_fragment>
      }`,
    })
  )
  bloom.castShadow = bloom.receiveShadow = false
  // A pair of windswept filaments interrupts the circular silhouette.
  const wire = glow(w.light, 0.32)
  wire.fog = false
  for (const s of [-1, 1]) {
    const path: V[] = []
    for (let i = 0; i < 20; i++) {
      const u = i / 19
      path.push([
        s * (0.17 + 1.38 * u),
        (-0.48 + 0.077 * Math.sin(u * 6.4 + 0.4)) * rad + 0.083 * s,
        rad + 0.02,
      ])
    }
    strip(moon, wire, path, 0.0095).castShadow = false
  }
}

// On narrow devices the camera sees below the rim of the vessel. Let it sit
// in a mist-fed pool instead of exposing the lower boundary of the ridge meshes.
// The water and its reflection are world-anchored, not a viewport gradient.
function pool(root: T.Group, w: Wash, time: T.IUniform<number>, stress: T.IUniform<number>) {
  const mat = new T.ShaderMaterial({
    uniforms: {
      dark: { value: new T.Color(w.ink) },
      mist: { value: new T.Color(w.mist) },
      gilt: { value: new T.Color(w.light) },
      clock: time,
      contact: stress,
      phase: { value: w.seed * 0.34 },
      sun: { value: w.sun },
    },
    vertexShader: `
      varying vec2 surface;
      void main(){
        surface=position.xy*vec2(1.,-1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 surface;
      uniform vec3 dark,mist,gilt;
      uniform float clock,contact,phase,sun;
      ${field}
      void main(){
        vec2 p=surface;
        float d=length(p);
        float haze=1.-smoothstep(-6.93,6.5,p.y);
        float body=noiseInk(p*vec2(1.,4.)+vec2(phase+clock*.34,clock*.72));
        vec2 wave=p*vec2(1.6,17.)+vec2(phase-clock*.64,clock*1.32);
        float ripple=noiseInk(wave+2.12*body);
        float wind=noiseInk(wave*2.13+vec2(1.53*clock,-.45*clock)+ripple);
        float edge=1.-smoothstep(.04,.55,abs(d-4.17+body*.15));
        float shadow=1.-smoothstep(3.98,4.97,d);
        float path=exp(-.42*abs(p.x-sun*.51+(body-.5)*1.65));
        float blades=smoothstep(.66,.94,ripple*.67+wind*.33);
        float spec=path*blades*(.137+.054*contact);
        vec3 col=mix(dark*.77,mist,(.058+.12*body+.071*ripple+.514*haze)*(1.-shadow));
        col+=gilt*(edge*(.015+.05*body)+spec*(1.-shadow)+.018*path*wind);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  const water = mesh(root, new T.CircleGeometry(29, 96), mat, 0, -0.664, 0)
  water.rotation.x = -PI / 2
  water.castShadow = water.receiveShadow = false
  water.name = '山映平湖'
}

// A carved vessel with a thin brass foot; the visible top is either sprinkled
// lacquer or a moving cove. Its surface receives real actor shadows.
function altar(root: T.Group, w: Wash, time: T.IUniform<number>, stress: T.IUniform<number>) {
  const floor = group(root),
    trim = coat('#b88c50', 0.68, 0.34),
    base = coat(w.ink, 0.38, 0.39)
  floor.name = w.lake ? '碧波潭' : '螺钿承盘'
  turn(
    floor,
    base,
    [
      [0, -0.75],
      [3.788, -0.75],
      [3.86, -0.536],
      [4.182, -0.29],
      [4.221, -0.19],
      [4.207, -0.075],
      [4.148, -0.037],
      [0, -0.04],
    ],
    120
  )
  for (const [r, h] of [
    [4.187, -0.094],
    [4.212, -0.215],
    [3.887, -0.493],
  ])
    ring(floor, trim, r, 0.016, h, 126)
  const rim = group(floor)
  for (const r of [3.392, 3.49, 3.962, 4.09]) ring(rim, trim, r, 0.009, -0.004, 120)
  for (let i = 0; i < 16; i++) {
    const socket = group(rim)
    socket.rotation.y = (TAU * i) / 16
    box(socket, trim, [0.091, 0.013, 0.091], [0, -0.009, 3.723]).rotation.y = PI / 4
    for (const s of [-1, 1]) {
      const wave: V[] = []
      for (let j = 0; j < 13; j++) {
        const u = j / 12
        wave.push([s * (0.061 + 0.618 * u), -0.005, 3.723 + 0.073 * Math.sin(TAU * u) - 0.064 * u])
      }
      strip(socket, trim, wave, 0.009)
    }
  }
  bake(rim)
  for (const c of rim.children) c.castShadow = false
  const disk = coat(w.ink, w.lake ? 0.18 : 0.331, w.lake ? 0.328 : 0.42)
  disk.onBeforeCompile = (shader) => {
    shader.uniforms.cutTime = time
    shader.uniforms.contact = stress
    shader.uniforms.tint = { value: new T.Color(w.light) }
    shader.uniforms.mist = { value: new T.Color(w.mist) }
    shader.vertexShader =
      'varying vec2 planar;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nplanar=position.xy;')
    shader.fragmentShader =
      'varying vec2 planar;uniform float cutTime,contact;uniform vec3 tint,mist;\n' +
      field +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 pos=planar;
      float d=length(pos),a=atan(pos.y,pos.x);
      float fiber=noiseInk(vec2(d*74.,.8*sin(24.*a)));
      float wash=noiseInk(pos*vec2(2.2,3.)+.3*fiber);
      float gold=pow(max(0.,sin(a*8.+.35*sin(d*5.))),4.);
      float spiral=abs(d-(2.86+gold*.286));
      float edge=1.-smoothstep(.0,max(.011,fwidth(spiral)*1.42),spiral);
      float rim=1.-smoothstep(.0,max(.009,fwidth(d)*1.33),abs(d-3.267));
      float reflectance=.19*(1.-smoothstep(.15,3.2,d))+.059*wash;
      ${
        w.lake
          ? `
        vec2 q=vec2(pos.x*3.1+cutTime*1.46,pos.y*11.4);
        float current=noiseInk(q)+.45*noiseInk(q*2.31+vec2(0.,cutTime*1.92));
        float rain=.5+.5*sin(20.*d-24.*cutTime+current*1.55);
        float gleam=pow(rain,6.)*pow(max(.0,1.-abs(current-.61)),3.);
        float swirl=.113+.28*current+.096*rain;
        diffuseColor.rgb=mix(diffuseColor.rgb,mist,swirl)+tint*(.034+.067*gleam+.029*contact*rain);
      `
          : `
        diffuseColor.rgb=mix(diffuseColor.rgb,mist,reflectance+.028*fiber);
        diffuseColor.rgb+=tint*(.002+.029*wash*wash)*(.14+.5*fiber);
      `
      }
      diffuseColor.rgb+=vec3(.62,.37,.129)*(.44*edge+.39*rim);
      diffuseColor.rgb+=tint*contact*.131*exp(-pow(max(.0,d-1.7),2.)*1.3);
    `
      )
  }
  disk.customProgramCacheKey = () => (w.lake ? 'film-cove-3' : 'film-lacquer-3')
  const skin = mesh(floor, new T.CircleGeometry(4.136, 144), disk, 0, -0.018, 0)
  skin.rotation.x = -PI / 2
  skin.castShadow = false
  return floor
}

/** Hand-folded leaf geometry packed into one draw. A few follow the night wind
 * at the edges; the rest trace the king's brush-off in a separate short wave. */
function petals(root: T.Group, w: Wash, time: T.IUniform<number>, still: boolean) {
  const vertices: number[] = [],
    attrs: number[] = [],
    indices: number[] = []
  const source = rng(w.seed * 269 + 1169)
  for (let i = 0; i < (still ? 32 : 96); i++) {
    const a = source() * TAU,
      k = source(),
      seed = source(),
      side = i < 32 ? 1 : 0
    const start = vertices.length / 3
    for (let j = 0; j <= 6; j++) {
      const v = j / 6,
        bell = Math.sin(PI * v) ** 0.72
      for (const u of [-1, 0, 1]) {
        vertices.push((v - 0.42) * 0.152, 0.024 * bell * Math.abs(u) - 0.024 * v * v, 0.046 * u * bell)
        attrs.push(a, k, seed, side)
        if (j > 0 && u !== -1) {
          const b = start + j * 3 + u + 1
          indices.push(b - 4, b - 3, b, b - 4, b, b - 1)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('seed', new T.Float32BufferAttribute(attrs, 4))
  geo.setIndex(indices)
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      clock: time,
      tint: { value: new T.Color(w.light) },
      wind: { value: w.sun < 0 ? -1 : 1 },
    },
    vertexShader: `
      attribute vec4 seed;
      uniform float clock,wind;
      varying vec2 ink;
      mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        float a=seed.x,k=seed.y,q=seed.z,drift=seed.w;
        float t=clamp((clock-.584-.081*q)/(.253+.185*k),0.,1.);
        float rise=1.-pow(1.-t,2.);
        float turn=wind*rise*(.62+q*1.35);
        float rad=.17+k*.34+rise*(.98+q*1.92);
        vec3 place=vec3(cos(a+turn)*rad,.39+rise*(.18+1.98*k)-t*t*.4,sin(a+turn)*rad);
        float scale=(.21+.48*k)*sin(3.14159265*t);
        if(drift>.5){
          float windAngle=a+wind*clock*.40;
          place=vec3(sin(windAngle)*(2.58+2.*q),.15+3.*k+.4*cos(a+clock*4.),cos(windAngle)*1.97-1.22);
          scale=(.13+.59*q)*(.63+.32*sin(a+clock*7.));
        }
        vec3 leaf=position*max(0.,scale);
        leaf.yz=spin(11.*clock+a)*leaf.yz;
        leaf.xy=spin(q*5.+clock*6.+k)*leaf.xy;
        leaf.xz=spin(turn+a)*leaf.xz;
        ink=vec2(k,.52+.36*sin(11.*clock+a+position.y*7.)+.12*position.x*9.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(place+leaf,1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;varying vec2 ink;
      void main(){
        vec3 color=mix(tint,vec3(1.,.738,.321),smoothstep(.34,.70,ink.x));
        gl_FragColor=vec4(color*(.55+.46*ink.y),1.);
        #include <colorspace_fragment>
      }`,
  })
  const foil = mesh(root, geo, mat)
  foil.name = '一痕飞金'
  foil.frustumCulled = foil.castShadow = foil.receiveShadow = false
}

export function silkTheatre(root: T.Group, w: Wash, still: boolean) {
  const time = { value: 0 },
    stress = { value: 0 }
  sky(root, w, time, stress)
  pool(root, w, time, stress)
  const floor = altar(root, w, time, stress)
  petals(root, w, time, still)
  return (t: number, contact: number) => {
    time.value = t
    stress.value = contact
    floor.rotation.y = (w.sun >= 0 ? 0.15 : -0.15) * smooth(t, 0.01, 0.89)
  }
}

// The king's marble is the same asset as the live board. Paper-thin gradients
// advance across its own local coordinates (including the extruded glyph), so
// reverse scrubbing reconstructs the lost edge exactly. No stencil pass.
export function inkAway(king: T.Group, w: Wash, axis: number) {
  const threshold = { value: -1 }
  const dir = { value: new T.Vector2(Math.cos(axis), Math.sin(axis)) }
  const edge = { value: new T.Color(w.light).lerp(new T.Color('#ffe6a4'), 0.43) }
  const pieces: T.Mesh[] = []
  king.getObjectByName('coin')?.traverse((o) => {
    if (o instanceof T.Mesh) pieces.push(o)
    if (!(o instanceof T.Mesh)) return
    const m = o.material as T.MeshStandardMaterial
    m.customProgramCacheKey = () => 'yishanhe-ink-cut'
    m.onBeforeCompile = (shader) => {
      shader.uniforms.thresh = threshold
      shader.uniforms.dirInk = dir
      shader.uniforms.fleck = edge
      shader.vertexShader =
        'varying vec3 pLocal;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npLocal=position;')
      shader.fragmentShader =
        'varying vec3 pLocal;uniform float thresh;uniform vec2 dirInk;uniform vec3 fleck;\n' +
        field +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float scroll=dot(dirInk,pLocal.xz)
          +.074*noiseInk(vec2(dot(pLocal.xz,dirInk)*11.,dot(pLocal.xz,vec2(-dirInk.y,dirInk.x))*36.))
          +.024*noiseInk(pLocal.xz*64.+pLocal.y*1.9);
        if(scroll<thresh)discard;
        outgoingLight=mix(outgoingLight,fleck*1.27,1.-smoothstep(.008,.052,scroll-thresh));
        #include <opaque_fragment>
      `
        )
    }
  })
  const shade = king.getObjectByName('shade')
  if (shade) shade.visible = false
  // A separate flat contact shadow is parented to the stage, not the coin.
  return (amount: number) => {
    threshold.value = -0.51 + 1.13 * amount
    king.visible = amount < 1
    for (const mesh of pieces) mesh.castShadow = amount < 0.32
  }
}

// 一着定局: the moon writes a single stroke across the board. A gilded stone
// comes to rest on the winning point, with eight opposing jade leaves.
export function lastWord(root: T.Group, w: Wash) {
  const ringwork = group(root),
    golden = coat('#efcb83', 0.61, 0.31),
    jade = coat('#1f7a78', 0.35, 0.29)
  const pearl = group(root)
  const bead = oval(
    pearl,
    coat('#ffeab0', 0.19, 0.22, { emissive: '#e9bb71', emissiveIntensity: 0.25 }),
    [0.46, 0.46, 0.46],
    [0, 0, 0],
    32
  )
  const lacquer = glow(w.light, 0.76)
  for (let i = 0; i < 3; i++) {
    const arc = ring(pearl, i ? golden : lacquer, 0.54 + i * 0.094, 0.016, 0, 72)
    arc.rotation.x = 1.34 + 0.136 * i
    arc.rotation.z = i * 0.546
  }
  const arms = Array.from({ length: 8 }, (_, i) => {
    const o = group(ringwork)
    o.rotation.y = (i * PI) / 4
    const twig = group(o)
    for (const sign of [-1, 1]) {
      const path: V[] = []
      for (let j = 0; j <= 19; j++) {
        const u = j / 19
        path.push([
          sign * 0.301 * Math.sin(PI * u),
          0.137 + 0.321 * u * u + 0.093 * Math.sin(PI * u),
          0.237 + u * 1.832,
        ])
      }
      strip(twig, golden, path, 0.018)
      const leaf = oval(twig, jade, [0.136, 0.032, 0.442], [sign * 0.192, 0.275, 1.046], 20)
      leaf.rotation.x = -0.18
      leaf.rotation.y = -sign * 0.27
    }
    oval(twig, lacquer, [0.064, 0.097, 0.072], [0, 0.455, 2.076], 12)
    return bake(twig)
  })
  const font = group(root)
  const path: V[] = [
    [-2.97, 0.52, -0.08],
    [-2.11, 0.83, 0.03],
    [-0.95, 0.71, 0.32],
    [0.051, 0.548, 0.06],
    [1.61, 0.75, -0.161],
    [2.721, 0.966, 0.21],
  ]
  const stroke = strip(font, golden, path, 0.037)
  return (t: number, contact: number) => {
    const entry = smooth(t, 0.067, 0.34),
      fall = smooth(t, 0.369, 0.66),
      settle = smooth(t, 0.651, 0.885)
    ringwork.rotation.y = 0.734 * entry + settle * 0.47
    pearl.position.set(-1.75 * (1 - entry), 1.92 + 0.388 * entry - 1.86 * fall + 0.356 * settle, 0)
    pearl.rotation.set(0.12 + entry * 0.139, t * 1.63, entry * 0.34)
    bead.rotation.y = -t * 2.47
    pearl.scale.setScalar(0.05 + 0.84 * entry + 0.33 * settle)
    for (let i = 0; i < arms.length; i++) {
      const a = arms[i]
      const progress = part(t, 0.487 + i * 0.016, 0.747 + i * 0.019)
      a.scale.setScalar(0.01 + 0.994 * smooth(progress))
      a.rotation.x = 0.56 * (1 - progress)
    }
    font.scale.setScalar(0.05 + entry * 0.914)
    font.position.y = 0.17 + 0.21 * contact
    const count = stroke.geometry.index!.count / 42
    const head = Math.round(count * smooth(t, 0.19, 0.643))
    const tail = Math.round(count * smooth(t, 0.58, 0.849))
    stroke.geometry.setDrawRange(tail * 42, Math.max(0, head - tail) * 42)
    stroke.visible = head > tail
  }
}
