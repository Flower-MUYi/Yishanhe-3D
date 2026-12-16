import { advance, fen, fromUci, legal, start, uci, type Move, type Position } from './rules.ts'
import { line, step, type Line } from './match.ts'

// Demonstration lines are teaching positions. Engine recommendations at those
// positions are generated independently by scripts/openings.mjs.
export const openingGroups = ['当头炮', '马相先行', '兵与侧炮']
export const openings = [
  [
    '中炮对屏风马',
    '红炮居中，黑方双马护住中卒。直车出动后，看两翼兵卒如何为马腾出落点。',
    'h2e2 h9g7 h0g2 b9c7 i0h0 i9h9 c3c4 g6g5',
  ],
  [
    '中炮对反宫马',
    '黑方先把右炮平到士角，再起马。留意双马之间这门炮控制的线路。',
    'h2e2 h9g7 h0g2 b7d7 i0h0 b9c7',
  ],
  ['顺炮', '双方同一路炮占中。对比红方直车和黑方横车各自的出动路线。', 'h2e2 h7e7 h0g2 h9g7 i0h0 i9i8'],
  ['列炮', '两门中炮来自不同侧。左右两车沿不同的直线出动，双方都要照应中兵。', 'h2e2 b7e7 h0g2 b9c7 i0h0 a9b9'],
  [
    '起马对挺卒',
    '先起右马，黑方挺卒限制马的去路。红方挺另一翼的兵，准备从双翼出子。',
    'h0g2 g6g5 c3c4 b9c7 i0h0 a9b9',
  ],
  ['起马对中炮', '黑炮先占中，红方出直车。观察挺三兵后，右马多了哪一个落点。', 'h0g2 h7e7 i0h0 h9g7 g3g4 i9h9'],
  [
    '飞相对中炮',
    '红方飞相照应中路，黑架中炮。右马往宫角走，给右炮留出横移空间。',
    'g0e2 h7e7 h0f1 h9g7 c3c4 b9c7',
  ],
  [
    '飞相对飞象',
    '双方都先巩固中路，随后出马挺兵。试着从另一侧调动还未出动的车。',
    'g0e2 c9e7 h0g2 b9c7 c3c4 g6g5',
  ],
  [
    '仙人指路',
    '红方挺七兵，黑炮平到三路瞄住兵线。红方架起中炮，黑方飞象应对。',
    'c3c4 b7c7 h2e2 c9e7 h0g2 b9d8',
  ],
  ['对兵局', '两边各挺一兵出马。观察马前的兵对攻守范围和过河路线的影响。', 'c3c4 g6g5 b0c2 h9g7 h0g2 b9c7'],
  ['过宫炮', '右炮越过中路，和左炮集中在同一翼。出子时留意两炮之间的空间。', 'h2d2 h9g7 h0g2 i9h9 g3g4 b9c7'],
  ['仕角炮', '右炮先平至仕角，右马从旁出动。尝试用车或兵打开下一条通路。', 'h2f2 h7e7 h0g2 h9g7 i0h0 i9h9'],
] as const
export type Opening = (typeof openings)[number]
export function openingLine(o: Opening): Line {
  return o[2].split(' ').reduce((history, t) => step(history, fromUci(t)), line(start()))
}

export interface BookRow {
  depth: number
  nodes: number
  score: number
  pv: string[]
}
export type OpeningBook = { schema: 1; engine: string; positions: Record<string, BookRow> }
const reflect = (i: number) => i + 8 - 2 * (i % 9)
export function mirrorMove(m: Move): Move {
  return { from: reflect(m.from), to: reflect(m.to) }
}
export function addressOf(p: Position) {
  const key = fen(p)
  const other = fen({ ...p, board: p.board.map((_, i) => p.board[reflect(i)]) })
  return key <= other ? { key, mirror: false } : { key: other, mirror: true }
}
// Never play data on trust. Every move, including each displayed variation,
// must pass through the current ruleset in the requested orientation.
export function readOpening(pos: Position, book: OpeningBook) {
  if (pos.game !== 'xiangqi' || book.schema !== 1) return
  const address = addressOf(pos)
  const row = book.positions[address.key]
  if (!row || row.depth < 1 || row.nodes < 1 || !Number.isFinite(row.score) || !row.pv.length) return
  const path: Move[] = []
  let p = pos
  for (const text of row.pv) {
    const m = fromUci(text)
    const move = address.mirror ? mirrorMove(m) : m
    if (!legal(p, move)) return
    path.push(move)
    p = advance(p, move)
  }
  return { ...row, path, move: path[0], uci: uci(path[0]) }
}
