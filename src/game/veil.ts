import { P, advance, down, mobile, moves, shuffle, team, type Move, type Position, type Side } from './rules.ts'
import { keyOf } from './match.ts'
export type Pool = Record<Side, number[]>

// Random rotations are without replacement in each deal. A complete block
// gives every square exactly the residual frequency of each possible face.
// The two players have independent, randomly permuted rotation orders.
export function deals(pos: Position, pool: Pool, random = Math.random) {
  function deck(list: number[]) {
    let bag: number[] = [],
      offsets: number[] = []
    return () => {
      if (!offsets.length) {
        bag = shuffle(list.slice(), random)
        offsets = shuffle(
          list.map((_, i) => i),
          random
        )
      }
      const offset = offsets.pop() || 0
      return bag.slice(offset).concat(bag.slice(0, offset))
    }
  }
  const red = deck(pool.r),
    black = deck(pool.b)
  return () => {
    const hands = { r: red(), b: black() }
    return { ...pos, board: pos.board.map((u) => (down(u) ? (u & ~7) | (hands[team(u)].pop() ?? P) : u)) }
  }
}

// An unopened man can move only as the face printed on its starting square.
// Only the moving man is revealed. An unknown captured man stays in the pool,
// so the proof considers every identity that a player could still believe.
function everyOutcome(p: Position, m: Move, pool: Pool, check: (next: Position, rest: Pool) => boolean) {
  const q = advance(p, m)
  if (!down(p.board[m.from])) return check(q, pool)
  const side = p.turn,
    remaining = pool[side]
  if (!remaining.length) return false
  for (const rank of new Set(remaining)) {
    const rest = remaining.slice()
    rest.splice(rest.indexOf(rank), 1)
    const next = { ...q, board: q.board.slice() }
    next.board[m.to] = (next.board[m.to] & ~7) | rank
    if (!check(next, { ...pool, [side]: rest })) return false
  }
  return true
}
export type VeilProof = { move: Move; plies: 1 | 3; checks: number; defenses: number }
export function forceVeil(
  p: Position,
  roots: Move[],
  pool: Pool,
  prior: string[],
  deadline: number,
  limit: 1 | 3
): VeilProof | undefined {
  if (p.game !== 'jieqi') return
  for (const side of ['r', 'b'] as const) {
    if (p.board.filter((u) => down(u) && team(u) === side).length > pool[side].length) return
  }
  let checks = 0
  const visited = new Set(prior)
  const expired = () => performance.now() > deadline
  const finish = (pos: Position, m: Move, bag: Pool) =>
    everyOutcome(pos, m, bag, (q) => {
      checks++
      return !expired() && !mobile(q)
    })
  for (const move of roots) {
    if (expired()) return
    if (finish(p, move, pool)) return { move, plies: 1, checks, defenses: 0 }
  }
  if (limit === 1) return
  for (const move of roots) {
    if (expired()) return
    let defenses = 0
    const win = everyOutcome(p, move, pool, (q, bag) => {
      checks++
      if (expired() || visited.has(keyOf(q))) return false
      return moves(q).every((reply) =>
        everyOutcome(q, reply, bag, (r, rest) => {
          checks++
          defenses++
          if (expired() || visited.has(keyOf(r))) return false
          // A different finishing move may be selected after observing a reveal.
          // That finish must win regardless of what it reveals itself.
          return moves(r).some((last) => finish(r, last, rest))
        })
      )
    })
    if (win && !expired()) return { move, plies: 3, checks, defenses }
  }
}
