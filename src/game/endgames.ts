import {
  K,
  A,
  B,
  R,
  C,
  N,
  P,
  checked,
  down,
  make,
  real,
  team,
  other,
  type Position,
  type Move,
  type Side,
} from './rules.ts'

// Canonical material. The extra army is red after a 180° colour rotation.
// A sole extra uses e.g. "r". "srn" means rook and horse on one side.
// "drn" means rook against horse. Distinct names also on case-insensitive disks.
const pieces = 'krnbacp'
const all = Array.from({ length: 90 }, (_, i) => i)
const king = [66, 67, 68, 75, 76, 77, 84, 85, 86]
const pool = [
  king,
  all,
  all,
  [83, 87, 63, 67, 71, 47, 51],
  [84, 86, 76, 66, 68],
  all,
  all.filter((i) => i < 45 || (i < 63 && (i % 9) % 2 === 0)),
]
export const groups = ['k', ...pieces.slice(1)]
for (let a = 1; a <= 6; a++)
  for (let b = a; b <= 6; b++) for (const shape of ['s', 'd']) groups.push(shape + pieces[a] + pieces[b])
export const INVALID = 255
// For larger endings a lone attacking piece is matched against a palace
// defended by zero, one or two of each guard. Include defender-only classes
// so capturing the last attacking piece is still a closed transition.
function fortress(attack: number, a: number, b: number) {
  const units = [...Array<number>(a).fill(A), ...Array<number>(b).fill(B)]
  if (attack) units.push(attack)
  if (units.length > 2) return 'x' + pieces[attack] + 'a'.repeat(a) + 'b'.repeat(b)
  if (units.length === 2) {
    units.sort((x, y) => x - y)
    return (attack ? 'd' : 's') + pieces[units[0]] + pieces[units[1]]
  }
  return pieces[units[0] ?? 0]
}
for (let n = 3; n <= 5; n++)
  for (const attack of [0, R, N, C, P]) {
    for (let a = 0; a <= 2; a++)
      for (let b = 0; b <= 2; b++) {
        if (a + b + Number(!!attack) === n) groups.push(fortress(attack, a, b))
      }
  }
export function subgroups(key: string) {
  if (key[0] !== 'x') return new Set(['k', key, ...key.slice(1)])
  const attack = pieces.indexOf(key[1]),
    guards = key.slice(2)
  const a = guards.split('a').length - 1,
    b = guards.length - a
  const needs = new Set<string>()
  for (let i = 0; i <= a; i++)
    for (let j = 0; j <= b; j++) {
      needs.add(fortress(attack, i, j))
      needs.add(fortress(0, i, j))
    }
  return needs
}
export interface Address {
  key: string
  index: number
}
export interface TableMeta {
  key: string
  size: number
  valid: number
  wins: number
  losses: number
  unresolved: number
  longest: number
  hash: string
}
export type TableIndex = { schema: number; positions: number; tables: Record<string, TableMeta> }

interface Slot {
  unit: number
  team: Side
  stride: number
  squares: number[]
  place: Int16Array
  pairs?: [number, number][]
  pairIndex?: Int16Array
}
export interface Layout {
  key: string
  slots: Slot[]
  size: number
  twins: boolean
}
const plans = new Map<string, Layout>()
export function plan(key: string): Layout {
  const existing = plans.get(key)
  if (existing) return existing
  if (!groups.includes(key)) throw Error('Unknown ending ' + key)
  let size = 2
  const slots: Slot[] = []
  function add(unit: number, team: Side, count = 1) {
    if (count === 0) return
    const squares = pool[unit].map((i) => (team === 'r' ? i : 89 - i))
    const place = new Int16Array(90).fill(-1)
    squares.forEach((sq, i) => (place[sq] = i))
    const slot: Slot = { unit, team, stride: size, squares, place }
    if (count === 2) {
      const pairs: [number, number][] = [],
        pairIndex = new Int16Array(8100).fill(-1)
      for (const x of squares)
        for (const y of squares)
          if (x < y) {
            pairIndex[x * 90 + y] = pairIndex[y * 90 + x] = pairs.length
            pairs.push([x, y])
          }
      slot.pairs = pairs
      slot.pairIndex = pairIndex
    }
    slots.push(slot)
    size *= slot.pairs?.length ?? squares.length
  }
  add(K, 'r')
  add(K, 'b')
  if (key[0] === 'x') {
    const attacker = pieces.indexOf(key[1]),
      guards = key.slice(2)
    if (attacker) add(attacker, 'r')
    const a = guards.split('a').length - 1
    add(A, attacker ? 'b' : 'r', a)
    add(B, attacker ? 'b' : 'r', guards.length - a)
  } else if (key !== 'k') {
    if (key.length === 1) add(pieces.indexOf(key), 'r')
    else {
      add(pieces.indexOf(key[1]), 'r')
      add(pieces.indexOf(key[2]), key[0] === 's' ? 'r' : 'b')
    }
  }
  const layout = { slots, size, key, twins: key.length === 3 && key[0] === 's' && key[1] === key[2] }
  plans.set(key, layout)
  return layout
}

function locateFortress(p: Position): Address | undefined {
  let red = -1,
    black = -1,
    attacker = -1
  let defender: Side | undefined
  const a: number[] = [],
    b: number[] = []
  for (let i = 0; i < 90; i++) {
    const u = p.board[i]
    if (!u) continue
    if (down(u)) return
    const kind = real(u)
    if (kind === K) {
      if (team(u) === 'r') {
        if (red >= 0) return
        red = i
      } else {
        if (black >= 0) return
        black = i
      }
    } else if (kind === A || kind === B) {
      if (defender && team(u) !== defender) return
      defender = team(u)
      const list = kind === A ? a : b
      if (list.length > 1) return
      list.push(i)
    } else {
      if (attacker >= 0) return
      attacker = i
    }
  }
  if (red < 0 || black < 0 || !defender || (attacker >= 0 && team(p.board[attacker]) === defender)) return
  const rotate = attacker >= 0 ? defender === 'r' : defender === 'b'
  const key = fortress(attacker < 0 ? 0 : real(p.board[attacker]), a.length, b.length)
  const { slots } = plan(key)
  const transform = (i: number) => (rotate ? 89 - i : i)
  const r = slots[0].place[transform(rotate ? black : red)]
  const k = slots[1].place[transform(rotate ? red : black)]
  if (r < 0 || k < 0) return
  let index = Number((p.turn === 'b') !== rotate) + r * 2 + k * 18
  for (let n = 2; n < slots.length; n++) {
    const s = slots[n],
      list = s.unit === A ? a : s.unit === B ? b : undefined
    const first = transform(list ? list[0] : attacker)
    const offset = s.pairIndex ? s.pairIndex[first * 90 + transform(list![1])] : s.place[first]
    if (offset < 0) return
    index += offset * s.stride
  }
  return { key, index }
}

// The domain is closed under legal standard moves, including pawn advances
// and captures. Earlier history is considered separately by the search client.
export function locate(p: Position): Address | undefined {
  if (p.game !== 'xiangqi') return
  let red = -1,
    black = -1,
    x = -1,
    y = -1
  const board = p.board
  for (let i = 0; i < 90; i++) {
    const u = board[i]
    if (!u) continue
    if (down(u)) return
    if (real(u) === K) {
      if (team(u) === 'r') {
        if (red !== -1) return
        red = i
      } else {
        if (black !== -1) return
        black = i
      }
    } else if (x === -1) x = i
    else if (y === -1) y = i
    else return locateFortress(p)
  }
  if (red < 0 || black < 0) return
  let rotate = false,
    key = 'k'
  if (y !== -1) {
    const split = team(board[x]) !== team(board[y])
    if (
      real(board[x]) > real(board[y]) ||
      (real(board[x]) === real(board[y]) && split && team(board[x]) === 'b')
    ) {
      const t = x
      x = y
      y = t
    }
    rotate = team(board[x]) === 'b'
    key = (split ? 'd' : 's') + pieces[real(board[x])] + pieces[real(board[y])]
  } else if (x !== -1) {
    rotate = team(board[x]) === 'b'
    key = pieces[real(board[x])]
  }
  const { slots, twins } = plan(key)
  const r = slots[0].place[rotate ? 89 - black : red]
  const b = slots[1].place[rotate ? 89 - red : black]
  if (r < 0 || b < 0) return
  let index = Number((p.turn === 'b') !== rotate) + r * 2 + b * 18
  if (x !== -1) {
    let i = slots[2].place[rotate ? 89 - x : x]
    if (i < 0) return
    if (y !== -1) {
      let j = slots[3].place[rotate ? 89 - y : y]
      if (j < 0) return
      if (twins && j < i) {
        const t = i
        i = j
        j = t
      }
      index += slots[3].stride * j
    }
    index += slots[2].stride * i
  }
  return { key, index }
}

// Inverse used by the generator and by independent table audits.
export function positionAt(layout: Layout, index: number): Position | undefined {
  if (index < 0 || index >= layout.size) return
  const board = Array(90).fill(0)
  let first = -1
  for (let n = 0; n < layout.slots.length; n++) {
    const s = layout.slots[n]
    const offset = Math.floor(index / s.stride) % (s.pairs?.length ?? s.squares.length)
    if (s.pairs) {
      for (const sq of s.pairs[offset]) {
        if (board[sq]) return
        board[sq] = make(s.team, s.unit, sq)
      }
      continue
    }
    if (n === 2) first = offset
    if (layout.twins && n === 3 && first >= offset) return
    const sq = s.squares[offset]
    if (board[sq]) return
    board[sq] = make(s.team, s.unit, sq)
  }
  const p: Position = { turn: index % 2 ? 'b' : 'r', board, game: 'xiangqi' }
  if (checked(p, other(p.turn))) return
  return p
}

// This fast path handles non-captures within the same table. The tests
// cross-check it against locate(advance(...)), including identical pieces.
export function slide(layout: Layout, index: number, m: Move): number {
  const slots = layout.slots
  for (let n = 0; n < slots.length; n++) {
    const s = slots[n]
    const old = Math.floor(index / s.stride) % (s.pairs?.length ?? s.squares.length)
    if (s.pairs) {
      const [x, y] = s.pairs[old]
      if (m.from !== x && m.from !== y) continue
      const next = s.pairIndex![m.to * 90 + (m.from === x ? y : x)]
      if (next < 0) throw Error('Move exited the palace domain')
      return (index ^ 1) + (next - old) * s.stride
    }
    if (s.squares[old] !== m.from) continue
    const next = s.place[m.to]
    if (next < 0) throw Error('Move exited the endgame domain')
    let dest = (index ^ 1) + (next - old) * s.stride
    if (layout.twins && n >= 2) {
      const a = slots[2],
        b = slots[3]
      const x = Math.floor(dest / a.stride) % a.squares.length,
        y = Math.floor(dest / b.stride) % b.squares.length
      if (x > y) dest += (y - x) * (a.stride - b.stride)
    }
    return dest
  }
  throw Error('Piece missing in ending')
}
