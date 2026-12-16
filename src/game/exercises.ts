import { parseFen, make, other, team, real } from './rules.ts'

// Curated from the verified tablebase. Plies include both sides. A fresh
// game and its colour-rotated counterpart have the same distance to mate.
export const chapters = ['基础收官', '子力对抗', '破士象']
export const exercises = [
  ['单车封宫', '用帅控制将的去路，车从侧面收口。', '4k4/9/9/9/9/9/9/9/8R/3K5 w', 3],
  ['单马擒王', '从边路调马，借将帅不能照面的限制缩小九宫。', '4k4/9/9/9/9/9/9/9/9/N4K3 w', 9],
  ['边兵入宫', '过河兵可横移，每前进一步都要留意将的退路。', '3k5/9/9/9/P8/9/9/9/9/5K3 w', 11],
  ['双炮同归', '两炮纵向接应。试着调整前炮与将的距离。', '4Ck3/9/9/9/9/9/9/9/3KC4/9 w', 13],

  ['仕作炮架', '用仕和帅在九宫里的位置，给远炮寻找炮架。', '3Ck4/9/9/9/9/9/9/9/9/3A1K3 w', 17],
  ['马炮争先', '留意炮的垫子和抽身线路，先抢占马的要点。', '9/1c7/3k5/9/9/6N2/9/9/9/5K3 w', 17],
  ['单马破士', '马绕开宫内的士，帅要配合管住关键一路。', '3ak4/9/9/9/9/9/9/9/9/N4K3 w', 37],
  ['马卒竞渡', '远马需要兼顾中卒的进路和将的活动范围。', '9/9/5k3/4p4/9/9/9/3K5/1N7/9 w', 41],

  ['车破双士', '双士守住宫心时，寻找可以等一着的车位。', '4k4/4aR3/5a3/9/9/9/9/9/9/5K3 w', 19],
  ['车破双象', '用长车切断两象的联络，逐步占领底线。', '2b3b2/4k4/9/9/9/9/9/9/9/R4K3 w', 23],
  ['马破士象', '用马限制将的落点，等待士象分离的时机。', '3ak4/7N1/9/9/6b2/9/9/9/9/5K3 w', 43],
  ['车破士象全', '单车面对完整防线。利用士象位置不稳，先控制将门。', '3a1k3/9/b2a5/9/2b6/9/9/9/9/1R1K5 w', 63],
] as const
export type Exercise = (typeof exercises)[number]
export function exercisePosition(ex: Exercise, reverse = false) {
  const p = parseFen(ex[2])
  if (!reverse) return p
  const board = p.board
    .slice()
    .reverse()
    .map((u, i) => (u ? make(other(team(u)), real(u), i) : 0))
  return { ...p, board, turn: other(p.turn) }
}
