import {
  advance,
  checked,
  col,
  down,
  moves,
  real,
  row,
  mobile,
  team,
  K,
  R,
  C,
  N,
  B,
  A,
  P,
  type Move,
  type Position,
  type Side,
} from './rules.ts'
import { values } from './match.ts'
import { deals, forceVeil, type VeilProof } from './veil.ts'

export interface Report {
  move: Move
  depth: number
  nodes: number
  score: number
  samples: number
  pv: Move[]
  proof?: VeilProof
}
export type Batch = {
  pos: Position
  roots: Move[]
  budget: number
  level: number
  prior?: string[]
  pool: Record<Side, number[]>
}
const army = [R, R, N, N, C, C, A, A, B, B, P, P, P, P, P]
export function unseen(pos: Position, openCaptures: number[]) {
  const pool = { r: army.slice(), b: army.slice() }
  for (const u of [...pos.board, ...openCaptures]) {
    if (!u || down(u) || real(u) === K) continue
    const a = pool[team(u)],
      idx = a.indexOf(real(u))
    if (idx !== -1) a.splice(idx, 1)
  }
  return pool
}
// Forget every hidden identity before leaving the main thread.
export function mask(pos: Position): Position {
  return { ...pos, board: pos.board.map((p) => (down(p) ? (p & ~7) | P : p)) }
}
function weight(p: number, i: number) {
  if (down(p)) return 320
  const k = real(p),
    s = team(p),
    center = 4 - Math.abs(4 - col(i)),
    rank = s === 'r' ? 9 - row(i) : row(i)
  const bonus =
    k === P
      ? (rank >= 5 ? 88 + center * 10 : 0) + rank * 5
      : k === N
        ? center * 10 - Math.abs(rank - 5) * 5
        : k === R
          ? 6 * center + 5 * rank
          : k === C
            ? 4 * center
            : k === K
              ? -rank * 15
              : 0
  return values[k] + bonus
}
function evaluate(pos: Position) {
  let sum = 0
  for (let i = 0; i < 90; i++) {
    const u = pos.board[i]
    if (u) sum += (team(u) === pos.turn ? 1 : -1) * weight(u, i)
  }
  return sum
}
const INF = 1e7
export function search(batch: Batch, progress?: (rep: Report) => void) {
  const end = performance.now() + batch.budget
  const hidden = batch.pos.board.some(down)
  const deal = deals(batch.pos, batch.pool)
  if (batch.level >= 1 && batch.pos.game === 'jieqi') {
    const proof = forceVeil(
      batch.pos,
      batch.roots,
      batch.pool,
      batch.prior ?? [],
      performance.now() + Math.min(batch.budget * 0.16, 480),
      batch.level >= 3 ? 3 : 1
    )
    if (proof)
      return {
        move: proof.move,
        depth: proof.plies,
        nodes: proof.checks,
        score: 500000 - proof.plies,
        samples: 0,
        pv: [proof.move],
        proof,
      } as Report
  }
  let nodes = 0
  const timeout = Symbol()
  function negamax(
    p: Position,
    d: number,
    alpha: number,
    beta: number,
    ply: number,
    principal: Move[]
  ): number {
    if ((++nodes & 127) === 0 && performance.now() > end) throw timeout
    let best = -INF
    const quiet = d <= 0 && !checked(p)
    // A leaf with no tactical moves is not necessarily stalemated. Check
    // mobility independently so a quiet position keeps its standing score.
    if (d <= 0 && (batch.level < 2 || d <= -3)) return mobile(p) ? evaluate(p) : -500000 + ply
    if (quiet) {
      best = evaluate(p)
      if (best >= beta) return mobile(p) ? best : -500000 + ply
      alpha = Math.max(alpha, best)
    }
    const candidates = moves(p, -1, false, quiet)
    if (!candidates.length) return quiet && mobile(p) ? best : -500000 + ply
    const priority = (m: Move) =>
      p.board[m.to] ? weight(p.board[m.to], m.to) * 10 - weight(p.board[m.from], m.from) : 0
    candidates.sort((a, b) => priority(b) - priority(a))
    for (const m of candidates) {
      const child: Move[] = []
      const score = -negamax(advance(p, m), d - 1, -beta, -alpha, ply + 1, child)
      if (score > best) {
        best = score
        principal.splice(0, principal.length, m, ...child)
      }
      alpha = Math.max(alpha, score)
      if (alpha >= beta) break
    }
    return best
  }
  let order = batch.roots.slice(),
    rounds = 0,
    depth = 1
  const totals = new Map<Move, number>()
  let report: Report = { move: order[0], score: 0, depth: 0, nodes: 0, samples: 0, pv: [] }
  try {
    while (performance.now() < end) {
      const pos = hidden ? deal() : batch.pos
      const data: { move: Move; score: number; pv: Move[] }[] = []
      let alpha = -INF
      for (const m of order) {
        const pv: Move[] = []
        const val = -negamax(advance(pos, m), depth - 1, -INF, hidden ? INF : -alpha, 1, pv)
        alpha = Math.max(alpha, val)
        const prior = totals.get(m) ?? 0
        const score = hidden ? (prior + val) / (rounds + 1) : val
        data.push({
          move: m,
          score: score + (batch.level === 0 ? Math.random() * 360 : batch.level === 1 ? Math.random() * 40 : 0),
          pv: [m, ...pv],
        })
      }
      rounds++
      if (hidden) for (const v of data) totals.set(v.move, v.score * rounds)
      data.sort((a, b) => b.score - a.score)
      report = { ...data[0], depth, nodes, samples: hidden ? rounds : 0 }
      if (rounds < 6 || rounds % 4 === 0) progress?.(report)
      if (!hidden) {
        if (batch.level === 0 || depth >= [1, 2, 4, 6, 12][batch.level] || data[0].score > 490000) break
        order = data.map((v) => v.move)
        depth++
      } else {
        if (batch.level === 0 || rounds >= (batch.level === 1 ? 5 : batch.level === 2 ? 30 : 800)) break
        depth =
          rounds < (batch.level >= 3 ? 3 : 2)
            ? 1
            : batch.level === 4 && rounds > 12 && pos.board.filter(Boolean).length <= 16
              ? 3
              : 2
      }
    }
  } catch (e) {
    if (e !== timeout) throw e
  }
  return report
}
