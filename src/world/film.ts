import * as T from 'three'
import type { Study } from '../game/studies'
import { team } from '../game/rules'
import type { Family, FilmWindow, Passage } from './renewed/contract'
import { direct } from './renewed/director'
import { rank } from './renewed/rank'
import { cannon } from './renewed/cannon'
import { knight } from './renewed/knight'
import { still } from './renewed/still'

const builders: readonly (readonly [Family, (root: T.Group, id: string) => Passage | undefined])[] = [
  ['rank', rank],
  ['cannon', cannon],
  ['knight', knight],
  ['still', still],
]

function cast(root: T.Group, id: string) {
  for (const [family, build] of builders) {
    const passage = build(root, id)
    if (passage) return { id, family, passage }
  }
  // An unknown classification must not depict a fictitious tactical line.
  return { id: 'generic', family: 'still' as const, passage: still(root, 'generic')! }
}

/**
 * A self-contained miniature for the tactical family, not a replay of a FEN.
 * The outcome selects which side holds the palace. No board objects, lights,
 * textures, environment probes or sound contexts are borrowed.
 */
export function makeFilm(
  study: Study,
  piece: number,
  _env: T.Texture | null | undefined,
  play: (phase: number) => void
) {
  const scene = new T.Scene()
  const root = new T.Group()
  const defeated = piece ? team(piece) : 'b'
  root.name = 'miniature'
  root.userData.defeated = defeated
  scene.add(root)
  const { id, family, passage } = cast(root, study.id)
  const { beats, score, focus, girth, rise, roll, color } = passage
  scene.name = 'endgame/' + id
  scene.userData = { id, family, defeated, beats, score, focus, girth, rise, roll, color }
  const { camera, view } = direct(scene, root, passage, id, defeated)

  // This cursor advances even while scrubbing. A backwards seek positions the
  // camera and all moving parts exactly, without generating a second strike.
  // Replay constructs a fresh scene and thus a fresh cursor.
  let cursor = 0
  function draw(norm: number, aspect: number, sound = true, window?: FilmWindow, reduced = false) {
    const t = Number.isFinite(norm) ? T.MathUtils.clamp(norm, 0, 1) : 0
    const ratio = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
    passage.seek(t)
    view(t, ratio, window, reduced)
    while (cursor < beats.length && beats[cursor] <= t) {
      const phase = cursor++
      if (sound) play(phase)
    }
  }
  return { scene, camera, draw, score, family }
}
