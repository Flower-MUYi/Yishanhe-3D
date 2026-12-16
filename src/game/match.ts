import {
  K,
  P,
  advance,
  attackers,
  checked,
  down,
  face,
  glyph,
  legal,
  mobile,
  moves,
  notation,
  other,
  real,
  row,
  sideName,
  targets,
  team,
  type Move,
  type Position,
  type Side,
} from './rules.ts'

export interface Outcome {
  winner: Side | 'draw'
  title: string
  kind: 'mate' | 'stale' | 'cycle' | 'resign' | 'draw' | 'record'
}
export type Tag = '将' | '杀' | '捉' | '闲' | '兵捉' | '将捉'
export interface Cycle {
  remaining: number
  red: string
  black: string
  loser: Side | null
  next: Move
}
export interface Frame {
  pos: Position
  key: string
  check: boolean
  end?: Outcome
  cycle?: Cycle
  last?: Move
  word?: string
  captured?: number
  reveal?: string
  tag?: Tag
}
export type Line = Frame[]
export const tail = <T>(a: T[]) => a[a.length - 1]
export const values = [50000, 980, 445, 205, 210, 490, 100]
export const keyOf = (p: Position) =>
  p.turn + String.fromCharCode(...p.board.map((q) => (!q ? 0 : down(q) ? q & 255 : 1 + real(q) + (q & 128))))

// An attack only counts as a threat when the attacking move is legal.
// Post-capture recaptures are evaluated on the new board, including opened files.
export function threats(p: Position, side: Side, only = -1) {
  const a = { ...p, turn: side },
    results = new Map<number, number[]>()
  for (let i = 0; i < 90; i++) {
    if ((only !== -1 && i !== only) || !p.board[i] || team(p.board[i]) !== side) continue
    for (const j of targets(a, i)) {
      const v = p.board[j]
      if (!v || real(v) === K) continue
      const after = advance(a, { from: i, to: j })
      if (checked(after, side)) continue
      const guarded = after.board.some(
        (u, k) =>
          u &&
          team(u) !== side &&
          targets(after, k).includes(j) &&
          !checked(advance(after, { from: k, to: j }), other(side))
      )
      if (!guarded || values[face(v)] > values[face(p.board[i])] + 40) {
        results.set(j, [...(results.get(j) ?? []), i])
      }
    }
  }
  return results
}
export function mateOne(p: Position, candidates?: Move[]) {
  for (const m of candidates ?? moves(p)) {
    const q = advance(p, m)
    if (!mobile(q)) return m
  }
}
function action(before: Position, after: Position, m: Move): Tag {
  if (checked(after)) return '将'
  const s = before.turn
  // Only calculate a prospective mate on a new forcing move.
  const attack = { ...after, turn: s }
  for (const step of moves(attack)) {
    const reply = advance(attack, step)
    if (checked(reply) && !mobile(reply)) return '杀'
  }
  const old = threats(before, s)
  for (const [i, by] of threats(after, s)) {
    if (face(after.board[i]) === P && (team(after.board[i]) === 'r' ? row(i) > 4 : row(i) < 5)) continue
    for (const j of by) {
      if (old.get(i)?.includes(j) && j !== m.to) continue
      const k = face(after.board[j])
      if (k === K) return '将捉'
      if (k === P) return '兵捉'
      return '捉'
    }
  }
  return '闲'
}
function describe(tags: Tag[], mutual: boolean) {
  const ts = tags.map((t) => (t === '将捉' || (t === '兵捉' && !mutual) ? '闲' : t === '兵捉' ? '捉' : t))
  const set = [...new Set(ts)]
  const rank = ts.includes('闲') ? 0 : set.length === 1 && set[0] === '将' ? 2 : 1
  const label =
    set.length === 1
      ? rank
        ? '长' + set[0]
        : '闲着'
      : set.length === 2
        ? '一' + set.join('一')
        : rank
          ? '长打'
          : '有闲着'
  return { rank, label }
}
function repetition(list: Line): Cycle | undefined {
  const n = list.length - 1
  if (n < 4) return
  let bound = n
  while (bound > 0) {
    const f = list[bound],
      m = f.last!
    if (f.captured || f.reveal || (row(m.from) !== row(m.to) && face(f.pos.board[m.to]) === P)) break
    bound--
  }
  for (let span = 4; span <= n - bound; span += 2) {
    if (list[n].key !== list[n - span].key) continue
    let first = n
    while (first > bound + span && list[first - 1].key === list[first - 1 - span].key) first--
    const set = list.slice(n - span + 1)
    const mutual = set.every((f) => f.tag !== '闲' && f.tag !== '将捉')
    const desc = (s: Side) =>
      describe(
        set.filter((f) => f.pos.turn !== s).map((f) => f.tag!),
        mutual
      )
    const red = desc('r'),
      black = desc('b')
    return {
      remaining: Math.max(0, span - (n - first)),
      red: red.label,
      black: black.label,
      loser: red.rank === black.rank ? null : red.rank > black.rank ? 'r' : 'b',
      next: set[0].last!,
    }
  }
}
function frame(pos: Position): Frame {
  const check = attackers(pos, pos.turn).length > 0
  const f: Frame = { pos, key: keyOf(pos), check }
  if (!mobile(pos))
    f.end = { winner: other(pos.turn), kind: check ? 'mate' : 'stale', title: check ? '将死' : '困毙' }
  return f
}
export const line = (p: Position): Line => [frame(p)]
export function step(history: Line, m: Move): Line {
  const prev = tail(history),
    p = prev.pos
  if (prev.end || !legal(p, m)) throw Error('当前棋局不能走这一步')
  const f = frame(advance(p, m))
  f.last = m
  f.word = notation(p, m)
  f.captured = p.board[m.to] || undefined
  if (down(p.board[m.from])) f.reveal = glyph(f.pos.board[m.to])
  f.tag = action(p, f.pos, m)
  const list = [...history, f]
  if (!f.end) {
    f.cycle = repetition(list)
    if (f.cycle?.remaining === 0) {
      const bad = f.cycle.loser
      f.end = {
        kind: 'cycle',
        winner: bad ? other(bad) : 'draw',
        title: bad ? sideName(bad) + (bad === 'r' ? f.cycle.red : f.cycle.black) + '判负' : '循环和棋',
      }
    }
  }
  return list
}
export function finish(history: Line, end: Outcome): Line {
  return [...history.slice(0, -1), { ...tail(history), end }]
}
export function removed(history: Line, s: Side) {
  const taken = new Map<string, number>()
  for (const f of history)
    if (f.captured && team(f.captured) !== s) {
      const name = glyph(f.captured)
      taken.set(name, (taken.get(name) ?? 0) + 1)
    }
  return Array.from(taken)
}
// Restrict a move at the root only when it repeats a losing cycle and alternatives exist.
export function choices(history: Line) {
  const { pos, cycle } = tail(history),
    all = moves(pos)
  if (all.length > 1 && cycle?.loser === pos.turn)
    return all.filter((m) => m.from !== cycle.next.from || m.to !== cycle.next.to)
  return all
}
