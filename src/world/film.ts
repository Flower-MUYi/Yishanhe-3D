import * as T from 'three'
import { choreograph, part, smooth, sat } from './choreography'
import { PI, group, shade, vec } from './forms'
import { finishes } from './relics'
import { Stones } from './board'
import { silkTheatre, inkAway, lastWord, type Wash } from './filmArt'
import { martialMotif } from './motifMartial'
import { mysticMotif } from './motifMystic'
import type { Study } from '../game/studies'

/**
 * Each entry is a separate miniature: palette, moon placement and framing are
 * composed around the lead motion, never chosen by the puzzle's list position.
 * Screen-space fit uses both horizontal and vertical spans, including on resize.
 */
type Cut = Wash & {
  frame: [number, number, number] // horizontal span, vertical span, focus height
  orbit: [number, number, number] // first azimuth, last azimuth, polar angle on contact
  stroke: [number, number, number] // impact on the real clock, cut axis, signed impulse
}
function cut(
  seed: number,
  hues: [string, string, string],
  sun: number,
  frame: Cut['frame'],
  orbit: Cut['orbit'],
  stroke: Cut['stroke'],
  cold = false,
  lake = false
): Cut {
  return { seed, ink: hues[0], mist: hues[1], light: hues[2], cold, lake, sun, frame, orbit, stroke }
}
const book: Record<string, Cut> = {
  twin: cut(
    11,
    ['#180f20', '#76464c', '#ffc27f'],
    3.74,
    [7.11, 4.69, 1.19],
    [0.48, -0.327, 1.28],
    [0.622, 0.28, -0.18]
  ),
  seal: cut(
    29,
    ['#041d26', '#31726a', '#aaebba'],
    -4.24,
    [6.29, 5.29, 1.54],
    [-0.26, 0.167, 1.206],
    [0.658, 1.56, 0.014],
    true
  ),
  gaze: cut(
    42,
    ['#0c1b31', '#3a6574', '#c5e4ee'],
    3.95,
    [6.28, 4.05, 1.18],
    [0.316, -0.239, 1.327],
    [0.682, -0.14, -0.077],
    true,
    true
  ),
  echo: cut(
    56,
    ['#15112a', '#695061', '#ffb64e'],
    -3.98,
    [7.16, 4.89, 1.32],
    [-0.378, 0.325, 1.245],
    [0.633, 2.897, 0.232]
  ),
  rider: cut(
    77,
    ['#220e21', '#784548', '#ffcf8a'],
    3.57,
    [7.33, 4.87, 1.41],
    [0.382, -0.239, 1.288],
    [0.65, 0.435, 0.235]
  ),
  gate: cut(
    89,
    ['#230d19', '#712633', '#ffc369'],
    0,
    [6.61, 5.53, 1.43],
    [-0.238, 0.138, 1.389],
    [0.651, 1.37, -0.026]
  ),
  tiger: cut(
    98,
    ['#061c1d', '#35513d', '#ffcd77'],
    3.99,
    [7.38, 4.94, 1.3],
    [-0.392, 0.237, 1.353],
    [0.585, 0.72, 0.247]
  ),
  octagon: cut(
    136,
    ['#0b1631', '#375478', '#97dfff'],
    -3.83,
    [6.386, 5.113, 1.48],
    [0.332, -0.214, 1.273],
    [0.669, -0.81, 0.113],
    true
  ),
  net: cut(
    142,
    ['#041932', '#226070', '#98f5df'],
    0,
    [6.21, 4.61, 1.156],
    [-0.428, 0.301, 1.048],
    [0.646, -1.25, -0.059],
    true,
    true
  ),
  cliff: cut(
    163,
    ['#211322', '#7c4149', '#fdb279'],
    4.095,
    [7.166, 5.095, 1.488],
    [0.384, -0.306, 1.352],
    [0.643, 0.971, 0.253]
  ),
  thunder: cut(
    179,
    ['#0d0f29', '#45386b', '#b7b5ff'],
    0,
    [6.61, 5.413, 1.446],
    [0.247, -0.147, 1.298],
    [0.637, -0.448, -0.154],
    true
  ),
  clamp: cut(
    201,
    ['#22131b', '#715033', '#ffcc77'],
    -4.293,
    [7.04, 4.84, 1.32],
    [0.407, -0.201, 1.238],
    [0.66, 2.4, -0.105]
  ),
  blaze: cut(
    211,
    ['#2b0a17', '#883531', '#ff965b'],
    3.16,
    [7.713, 4.892, 1.371],
    [-0.433, 0.328, 1.347],
    [0.602, 0.226, 0.293]
  ),
  chain: cut(
    235,
    ['#121422', '#5f4459', '#ffac80'],
    -3.539,
    [6.52, 5.167, 1.405],
    [0.276, -0.182, 1.305],
    [0.662, 1.813, 0.022]
  ),
  cross: cut(
    247,
    ['#051b21', '#2b5659', '#ffd681'],
    0,
    [7.02, 5.451, 1.493],
    [-0.346, 0.331, 1.244],
    [0.625, 0.096, -0.068]
  ),
  trigram: cut(
    257,
    ['#121128', '#49476d', '#dfd2a3'],
    0,
    [5.87, 5.48, 0.578],
    [-0.263, 0.345, 0.42],
    [0.706, 1.86, 0],
    true
  ),
  lotus: cut(
    281,
    ['#041728', '#195765', '#91e3de'],
    0,
    [5.63, 4.714, 0.802],
    [0.324, -0.26, 0.652],
    [0.713, -1.19, 0.027],
    true,
    true
  ),
  generic: cut(
    307,
    ['#101825', '#365268', '#fbd897'],
    0,
    [6.258, 4.717, 1.187],
    [-0.28, 0.25, 1.069],
    [0.671, 0.133, 0.106],
    true
  ),
}

// Actor time is continuous at both cuts and deliberately lingers around the
// crest. Manual seeking uses the same pure mapping as normal playback.
function localTime(t: number, beat: number) {
  const x = t <= beat ? (0.66 * t) / beat : 0.66 + (0.34 * (t - beat)) / (1 - beat)
  const dt = x - 0.66
  return x - 0.316 * dt * Math.exp((-dt * dt) / 0.012)
}

function optics(camera: T.PerspectiveCamera, w: Cut, id: string) {
  const focus = vec(0, 0, 0),
    arm = vec(0, 0, 0)
  const [width, height, target] = w.frame
  const [first, last, peak] = w.orbit
  const aerial = id === 'trigram' || id === 'lotus'
  const runner = ['tiger', 'blaze', 'cliff', 'rider', 'octagon'].includes(id)
  const heavy = ['gate', 'seal', 'chain', 'thunder'].includes(id)
  return (t: number, ratio: number, contact: number) => {
    const establish = smooth(t, 0.025, 0.411),
      answer = smooth(t, 0.687, 0.965)
    const arc = smooth(t, 0.04, 0.953)
    const drift = (runner ? 0.27 : heavy ? 0.115 : 0.072) * Math.sin(arc * PI)
    const lead = runner ? -0.51 * (1 - smooth(t, 0.198, 0.635)) + 0.462 * answer : 0
    const pitch = aerial
      ? peak + (id === 'lotus' ? 0.487 : 0.444) * (1 - establish) + answer * (id === 'lotus' ? 0.457 : 0.273)
      : peak - (heavy ? 0.14 : 0.336) * (1 - establish) - (runner ? 0.119 : 0.271) * answer
    const phi = first + (last - first) * arc + (runner ? 0.146 : -0.059) * Math.sin(t * 2 * PI)
    const shoulder = heavy ? 0.152 : runner ? 0.038 : 0.068
    const impact = Math.exp(-(((t - 0.675) / 0.032) ** 2)) * (id === 'trigram' ? 0 : 1)
    const settle = heavy ? 0.335 : 0.155
    focus.set(
      lead + 0.063 * Math.sin(t * PI * 2) + w.stroke[2] * impact * 0.213,
      target + drift + shoulder * (1 - establish) - settle * answer - 0.038 * impact,
      id === 'gate' ? 0.718 * establish : 0
    )
    const distance = 10.71 + 0.72 * (1 - establish) - 0.637 * contact + 0.572 * answer
    const aspect = Number.isFinite(ratio) && ratio > 0 ? ratio : 1
    const safeRatio = Math.max(0.28, aspect)
    const shift = (aerial ? 0.091 : 0.125) * (1 - establish) + 0.083 * answer - 0.039 * contact
    const span = Math.max(height, width / safeRatio) * (1 + shift)
    camera.aspect = aspect
    camera.fov = (2 * Math.atan(span / (2 * distance)) * 180) / PI
    camera.position.copy(focus).add(arm.setFromSphericalCoords(distance, pitch, phi))
    camera.lookAt(focus)
    camera.updateProjectionMatrix()
  }
}

function protagonist(root: T.Group, w: Cut, id: string, piece: number) {
  const king = new Stones(w.cold ? 'moon' : 'dusk').create(piece)
  king.name = '对局原子 · 将帅'
  root.add(king)
  const erase = inkAway(king, w, w.stroke[1])
  const shadow = shade(root, 2.09, 0.001, 0.74)
  const flat = id === 'trigram' || id === 'lotus',
    rising = id === 'net' || id === 'lotus'
  const compression = id === 'seal' || id === 'chain' || id === 'thunder' || id === 'gate'
  const glide = id === 'gaze' || id === 'trigram'
  const end = id === 'lotus' ? 0.606 : compression ? 0.673 : glide ? 0.738 : 0.709
  const size = flat ? 1.522 : 1.746
  return (t: number) => {
    const settle = smooth(t, 0.11, 0.493)
    const fall = smooth(t, 0.46, 0.658)
    const cut = smooth(t, end - (glide ? 0.154 : 0.109), end)
    const echo = id === 'echo' ? Math.sin(PI * part(t, 0.54, 0.621)) : 0
    const lift = rising ? (id === 'lotus' ? 0.389 : 0.123) * settle : 0
    const angle = flat ? 0.164 : compression ? 0.594 : 0.688
    const x = w.stroke[2] * (fall + 0.61 * cut) + 0.066 * echo
    const roll = w.stroke[2] * fall * (compression ? 0.12 : 1.377)
    const tilt = angle * (1 - 0.187 * settle) * (1 - fall * (rising ? 0.483 : 0.894))
    king.rotation.set(tilt, 0.197 * (1 - settle) - 0.073 * settle + roll * 0.63, roll + 0.049 * echo)
    const h = Math.hypot(Math.sin(tilt), Math.sin(roll))
    king.position.set(
      x,
      0.029 + 0.428 * size * h + lift + 0.052 * echo + (flat ? 0.081 : 0.019) * Math.sin(settle * PI),
      -0.032 * fall
    )
    king.scale.set(size, size * (1 - (compression ? 0.57 : 0.085) * cut), size)
    shadow.scale.setScalar(Math.max(0.001, 1 - cut))
    shadow.position.x = x
    shadow.material.opacity = (1 - cut) * (0.71 - 0.33 * lift)
    erase(cut)
  }
}

export function makeFilm(study: Study, piece: number, env: T.Texture | null, play: (phase: number) => void) {
  const id = Object.hasOwn(book, study.id) ? study.id : 'generic'
  const w = book[id],
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.09, 64)
  scene.name = '弈山河 · ' + study.name
  scene.environment = env
  scene.environmentIntensity = 0.605
  scene.background = new T.Color(w.ink)
  scene.fog = new T.Fog(w.mist, 13.1, 28)
  const sun = new T.DirectionalLight(w.cold ? '#ffecd5' : '#fff4e2', 2.08)
  const side = w.sun < 0 ? -1 : 1
  sun.position.set(-4.31 * side, 7.1, 4.68)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -4.84, right: 4.84, bottom: -4.64, top: 4.64, near: 0.23, far: 18 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.013
  sun.shadow.bias = -0.000163
  sun.shadow.radius = 2.7
  const rim = new T.DirectionalLight(w.light, 2.47)
  rim.position.set(side * 3.34, 3.44, -5.23)
  const glaze = new T.PointLight(w.light, 1, 6.78, 2)
  scene.add(new T.HemisphereLight('#c0e2ff', w.mist, 1.17), sun, rim, glaze)
  const root = group(scene)
  const set = silkTheatre(root, w, id === 'trigram')
  const p = finishes(w.cold)
  const actors = group(root)
  const martial = martialMotif(actors, id, p, w.light)
  const main = martial ? choreograph(actors, id, p) : undefined
  const motif = martial ?? mysticMotif(actors, id, p, w.light) ?? lastWord(actors, w)
  const king = protagonist(root, w, id, piece),
    cameraTrack = optics(camera, w, id)
  const beat = w.stroke[0],
    cues = [0, beat * 0.475, beat, beat + 0.504 * (1 - beat)]
  let cue = 0
  function draw(time: number, ratio: number, audible = true) {
    const t = Number.isFinite(time) ? sat(time) : 0
    while (cue < cues.length && t >= cues[cue]) {
      if (audible) play(cue)
      cue++
    }
    const u = localTime(t, beat)
    const contact = smooth(u, 0.55, 0.66) * (1 - smooth(u, 0.66, 0.816))
    const pulse = Math.exp(-(((u - 0.663) / 0.041) ** 2))
    set(u, contact)
    main?.(u)
    motif(u, contact)
    king(u)
    const silent = id === 'trigram'
    glaze.intensity = 1.14 + (silent ? 1.09 : 3.14) * contact + (silent ? 0 : 4.48) * pulse
    glaze.position.set(side * (0.499 * Math.sin(u * 7) + 0.19), 1.91 + 0.43 * contact, 1.72)
    rim.intensity = 2.26 + 0.689 * contact + 0.31 * Math.sin(u * PI)
    cameraTrack(u, ratio, contact)
  }
  return { scene, camera, draw }
}
