import * as T from 'three'
import type { Side } from '../../game/rules'
import type { FilmWindow, Passage } from './contract'
import { kinetic } from './kineticScore'

type Pose = readonly [x: number, z: number, yaw: number, lift: number, scale: number]
type Rail = {
  from: Pose
  through: Pose
  to: Pose
  key: number
  ink: string
}
const shot = (from: Pose, through: Pose, to: Pose, key: number, ink: string): Rail => ({
  from,
  through,
  to,
  key,
  ink,
})

// All coordinates are specified relative to the passage's optical centre.
// The lens follows the route of a particular tactical idea: e.g. across two
// ranks, down one long file, up and over the horse, or stilling above a trap.
// prettier-ignore
const rails: Record<string, Rail> = {
  twin:    shot([-.27, .03, -.21, -.12, .99], [ .10, .02, .09, .02, .94], [0, 0,  .03,  .08, 1.02], -.9, '#21474c'),
  gaze:    shot([   0, .29, .015, -.21, .94], [   0,-.14,   0, .01, .98], [0, 0, -.01,  .14, 1.04], .68, '#413653'),
  gate:    shot([ .24,-.12,  .14,  .11, 1.04],[-.12, .08,-.05,-.10, .94], [0, 0,    0,  .01, 1.01],-1.1, '#56382e'),
  lotus:   shot([-.13, .24, -.09, -.17, .95], [ .12, .07, .10, .05, .98], [0, 0,  .01,  .12, 1.03], .92, '#123e53'),
  echo:    shot([   0, .24, -.06, -.15, .92], [   0,-.09, .08, .06, 1.03],[0, 0,  .02,  .03, 1.00],-.67, '#343e58'),
  rider:   shot([ .23, .16,  .21, -.11, 1.02],[-.11, .03,-.07, .13, .96], [0, 0, -.03,  .05, 1.00], .87, '#284550'),
  thunder: shot([-.16, .18, -.18, -.12, 1.00],[ .11,-.11, .13, .03, .95], [0, 0,    0,  .14, 1.02],-1.0, '#33334c'),
  clamp:   shot([-.29,-.02, -.08,  .03, .96], [ .17, .02, .10, .12, 1.02],[0, 0, -.02, -.02,  .99], .82, '#563831'),
  chain:   shot([ .05, .05,  .23,  .17, 1.04],[ .01, .03, .06, .03, .97], [0, 0, -.04, -.07,  .94],-.73, '#384649'),
  cross:   shot([-.02, .25, -.17, -.10, .96], [ .22,-.04, .11, .08, .98], [0, 0,    0,  .18, 1.04], .60, '#423652'),
  tiger:   shot([ .26, .12,  .18, -.18, .97], [-.07, .12,-.12,-.02, .95], [0, 0, -.06,  .07, 1.02],-.72, '#414b39'),
  octagon: shot([-.14,-.13, -.26,  .04, 1.02],[ .15, .04,-.04, .10, .95], [0, 0,  .06,  .05, 1.01], .83, '#303957'),
  net:     shot([ .17,-.12,  .20,  .07, .97], [-.18, .06, .02,-.06, .98], [0, 0, -.09,  .10, 1.03],-1.1, '#194355'),
  cliff:   shot([-.26, .10, -.12, -.17, 1.01],[ .04,-.04, .11, .03, .96], [0, 0,    0,  .05,  .99], .69, '#533c3b'),
  blaze:   shot([ .04, .18,  .10,  .12, .99], [-.17,-.11,-.18,-.06, .94], [0, 0, -.03,  .09, 1.04],-.88, '#4d3036'),
  seal:    shot([-.08,-.14, -.16,  .16, 1.05],[ .06, .01, .08, .02, .97], [0, 0,  .02, -.02,  .95], .90, '#474035'),
  trigram: shot([ .06, .04,  .09, -.06, 1.03],[ .01, .01, .01, .05, 1.00],[0, 0,    0,  .09,  .98],-.74, '#214343'),
  generic: shot([-.15, .11, -.21, -.04, .97], [ .04,-.07, .07, .04, 1.00],[0, 0,    0,  .01, 1.04], .68, '#243f49'),
}

// Full vertical aperture in stage widths, and vertical lens shift in NDC.
// The support geometry ranges from a long narrow instrument to a wide loom.
// Each pair is fixed for the entire shot: the full action clears the player
// controls without causing a distracting reframe as a piece moves.
// prettier-ignore
const gates: Record<string, readonly [number, number]> = {
  twin:    [.95, -.23],   seal:   [1, -.28],       gaze:    [1.01, -.20],
  echo:    [1.10, -.34],  rider:  [1.25, -.21],   gate:    [1.03, -.11],
  tiger:   [1.07, -.25],  octagon:[1.15, -.19],   net:     [.96, -.26],
  cliff:   [.82, -.23],   thunder:[1.13, -.24],   clamp:   [.85, -.26],
  blaze:   [1.15, -.21],  chain:  [1.21, -.21],   cross:   [1.18, -.21],
  trigram: [.73, -.13],   lotus:  [.76, -.14],    generic: [.73, -.22],
}

const unit = (t: number) => T.MathUtils.clamp(t, 0, 1)
const blend = (n: number) => {
  const t = unit(n)
  return t * t * (3 - 2 * t)
}

/**
 * A diffuse, gently folded silk sweep, drawn behind every mesh. It uses
 * clip-space coordinates rather than the horizon, so portrait framing can
 * never expose an edge. Noise is spatially fixed, not per-frame dithering.
 */
function sweep(scene: T.Scene, rail: Rail, hue: T.Color) {
  const uniforms = {
    dye: { value: new T.Color(rail.ink) },
    hue: { value: hue },
    ratio: { value: 1 },
    source: { value: new T.Vector2() },
    pressure: { value: 0 },
    impulse: { value: new T.Vector3(0, 0, 0) },
    reflected: { value: hue.clone() },
  }
  const screen = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms,
      vertexShader: `
      varying vec2 st;
      void main(){
        st = position.xy;
        gl_Position = vec4(position.xy, 0.999, 1.0);
      }`,
      fragmentShader: `
      uniform vec3 dye, hue, impulse, reflected;
      uniform float ratio, pressure;
      uniform vec2 source;
      varying vec2 st;
      void main() {
        vec2 p = st * vec2(max(.72, min(ratio, 2.3)), 1.);
        vec2 q = p - source;
        float diffused = exp(-1.12 * dot(q, q));
        float ridge = p.x * .68 + p.y + .048 * sin(p.x * 3.1 - p.y * 1.3);
        float folds = .012 * sin(ridge * 29.) + .021 * sin(ridge * 11. + .2)
                     + .038 * cos(ridge * 6. - p.y);
        float vignette = max(0., 1. - .47 * dot(st, st));
        float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
        vec3 paper = vec3(.0025,.0036,.005) + dye * (.19 + .40 * diffused + folds);
        paper += (.007 + .018 * pressure) * diffused * hue;
        vec2 d = (st - impulse.xy) * vec2(max(.8, min(ratio,2.2)),1.);
        float cloud = exp(-5.1 * dot(d,d));
        float beam = exp(-10. * abs(d.y + .38*d.x)) * exp(-2.9 * dot(d,d));
        paper += reflected * impulse.z * (cloud * .025 + beam * .016);
        paper *= .48 + .52 * vignette;
        gl_FragColor = vec4(paper,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb += grain * .009;
      }`,
    })
  )
  screen.name = 'silk-sweep'
  screen.frustumCulled = false
  screen.renderOrder = -10000
  scene.add(screen)

  // Real perspective under the miniature: no shared platform geometry.
  const shade = new T.Mesh(
    new T.PlaneGeometry(8, 7),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 p;
      void main(){
        p = (uv - .5) * 2.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
      fragmentShader: `
      varying vec2 p;
      void main(){
        float d = dot(p,p);
        float a = (1. - smoothstep(.025, .85, d)) * exp(-2.6*d);
        gl_FragColor = vec4(.001,.002,.003,.62*a);
        #include <colorspace_fragment>
      }`,
    })
  )
  shade.name = 'contact'
  shade.renderOrder = -10
  shade.rotation.x = -Math.PI / 2
  shade.position.set(-rail.key * 0.14, -0.28, -0.05)
  scene.add(shade)
  return uniforms
}

function shadows(root: T.Group) {
  let optIn = false
  root.traverse((o) => {
    if (o.castShadow) optIn = true
  })
  if (optIn) return
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const m = o.material
    if (!Array.isArray(m) && !m.transparent && !m.isMeshBasicMaterial) o.castShadow = o.receiveShadow = true
  })
}

export function direct(scene: T.Scene, root: T.Group, passage: Passage, id: string, defeated: Side) {
  const rail = Object.hasOwn(rails, id) ? rails[id] : rails.generic
  const [vertical, shift] = Object.hasOwn(gates, id) ? gates[id] : gates.generic
  const { focus, girth, rise, roll, color, beats } = passage
  const camera = new T.PerspectiveCamera(28, 1, 0.12, 60)
  const centre = new T.Vector3(...focus)
  const aim = new T.Vector3()
  const hue = new T.Color(color)
  const background = sweep(scene, rail, hue)
  shadows(root)
  const effects = kinetic(scene, root, passage, id)

  const wash = new T.HemisphereLight('#f4f9ff', '#ad8779', 1.31)
  const key = new T.DirectionalLight('#fff1dc', 2.14)
  const rim = new T.DirectionalLight('#c4e8ff', 1.46)
  const echo = new T.DirectionalLight(hue, 0.33)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.bias = -0.00024
  key.shadow.normalBias = 0.009
  key.shadow.radius = 2.1
  Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, bottom: -3.6, top: 3.6, near: 0.4, far: 21 })
  key.shadow.camera.updateProjectionMatrix()
  rim.position.set(-5.7 * rail.key, 3.6, -5.5)
  rim.color.lerp(hue, 0.16)
  echo.position.set(-3.6 * rail.key, 1.4, 4.4)
  echo.color.lerp(new T.Color(defeated === 'b' ? '#d7edf6' : '#ff937e'), 0.35)
  scene.add(key, wash, rim, echo)

  function view(t: number, ratio: number, window?: FilmWindow, reduced = false) {
    const a = blend(t / (beats[2] + 0.055))
    const b = blend((t - beats[1]) / (0.98 - beats[1]))
    // The radius of a strike is a function of the score, not of elapsed
    // wall time; scrubbing through the same pose recreates identical light.
    let strike = 0
    for (let k = 0; k < 4; k++) {
      if (!passage.score[k]) continue
      const dt = t - beats[k]
      const wave = blend(1 + dt / 0.055) * (1 - blend(dt / 0.145))
      strike += wave * (0.63 + k * 0.12)
    }
    const coord = (i: number) =>
      T.MathUtils.lerp(T.MathUtils.lerp(rail.from[i], rail.through[i], a), rail.to[i], b)
    const movement = reduced ? 0.26 : 1
    const azimuth = roll + movement * coord(2)
    const elevation = T.MathUtils.clamp(rise + movement * coord(3), 0.19, 1.48)
    const ratioFit = unit((ratio - 0.54) / 0.61)
    const travel = (0.57 + 0.43 * ratioFit) * movement
    aim.set(centre.x + travel * coord(0), centre.y, centre.z + travel * coord(1))

    // A long lens keeps near and far piece markings legible. Width and
    // height are separate constraints: on a phone we preserve the flanks.
    const distance = 11.6 + rail.key * 0.9 + 0.5 * (b - a) * movement + 1.4 * (1 - ratioFit)
    const plan = Math.max(vertical, (1.075 + 0.08 * Math.abs(azimuth)) / ratio)
    const fraction = T.MathUtils.lerp(1, coord(4), (0.54 + 0.46 * ratioFit) * movement)
    // Bounds of the designed action are .441 ± .39 of the full frame in
    // landscape. In the player, remap the entire interval between the actual
    // caption and controls. A portrait view is limited by width instead.
    const fit = vertical / plan
    const zoom = window ? Math.min(1, (window.bottom - window.top) / (0.79 * fit)) : 1
    const height = (girth * plan * fraction) / zoom
    camera.position.setFromSphericalCoords(distance, Math.PI / 2 - elevation, azimuth).add(aim)
    camera.lookAt(aim)
    camera.aspect = ratio
    camera.fov = 2 * T.MathUtils.radToDeg(Math.atan(height / (2 * distance)))
    camera.updateProjectionMatrix()
    // Keep the scenery above the transport without displacing the miniature
    // sideways when a player moves between landscape and portrait.
    const offset = T.MathUtils.lerp(-0.024, shift, ratioFit * fit)
    camera.projectionMatrix.elements[9] = window
      ? (offset + 0.118 * fit) * zoom + window.top + window.bottom - 1
      : offset
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()

    const impulse = effects.draw(t, camera, ratio, reduced)
    background.impulse.value.copy(impulse)
    background.reflected.value.copy(effects.lamp.color)
    strike *= reduced ? 0.44 : 1
    key.position.set(5.7 * rail.key + 0.55 * (a - b), 8.1, 4.4 - 0.75 * b)
    key.intensity = 2.11 + 0.1 * strike
    rim.intensity = 1.31 + 0.18 * a + 0.31 * strike + 0.12 * impulse.z
    echo.intensity = 0.28 + 0.19 * strike
    background.ratio.value = ratio
    background.source.value.set(rail.key * 0.61 + coord(0) * 0.52, 0.39 + coord(1) * 0.28)
    background.pressure.value = strike
  }
  return { camera, view }
}
