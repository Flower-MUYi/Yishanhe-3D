// Squares run from a9 (0) to i0 (89). Zero is empty. A piece retains its birthplace
// across immutable positions, including after a hidden face is turned over.
export const K = 0,
  R = 1,
  N = 2,
  B = 3,
  A = 4,
  C = 5,
  P = 6
export const letters = 'krnbacp'
export const sides = ['r', 'b'] as const
export type Side = (typeof sides)[number]
import { variants, type Game } from './variants.ts'
export { variants, START, type Game } from './variants.ts'
export type Board = number[]
export interface Position {
  board: Board
  turn: Side
  game: Game
}
export interface Move {
  from: number
  to: number
}
export const chars = { r: '帥俥傌相仕炮兵', b: '將車馬象士砲卒' }
export const sideName = (s: Side) => (s === 'r' ? '红方' : '黑方')
export const other = (s: Side): Side => (s === 'r' ? 'b' : 'r')
export const col = (i: number) => i % 9
export const row = (i: number) => Math.floor(i / 9)
export const at = (x: number, y: number) => (x >= 0 && x < 9 && y >= 0 && y < 10 ? y * 9 + x || 0 : -1)
export const valid = (i: number) => Number.isInteger(i) && i >= 0 && i < 90
export const team = (p: number): Side => (p & 128 ? 'b' : 'r')
export const down = (p: number) => !!(p & 64)
export const real = (p: number) => p & 7
export const face = (p: number) => (down(p) ? (p >> 3) & 7 : real(p))
export const birth = (p: number) => (p >> 8) - 1
export const glyph = (p: number) => (down(p) ? '暗' : chars[team(p)][real(p)])
export const make = (s: Side, k: number, i: number, cover?: number) =>
  ((i + 1) << 8) | (s === 'b' ? 128 : 0) | (cover === undefined ? k << 3 : 64 | (cover << 3)) | k
export const equal = (a: Move, b: Move) => a.from === b.from && a.to === b.to
export const home = (s: Side, y: number) => (s === 'r' ? y >= 5 : y <= 4)
export const palace = (s: Side, x: number, y: number) => x >= 3 && x <= 5 && (s === 'r' ? y >= 7 : y <= 2)
export function general(b: Board, s: Side) {
  return b.findIndex((p) => p && team(p) === s && real(p) === K)
}
export function kingsOk(b: Board) {
  return sides.every((s) => b.filter((p) => p && real(p) === K && team(p) === s).length === 1)
}
export function fen(p: Position) {
  const ranks = []
  for (let y = 0; y < 10; y++) {
    let rank = ''
    for (const u of p.board.slice(y * 9, y * 9 + 9)) {
      const l = letters[face(u)]
      rank += !u ? '_' : team(u) === 'r' ? l.toUpperCase() : l
    }
    ranks.push(rank.replace(/_+/g, (m) => String(m.length)))
  }
  return ranks.join('/') + (p.turn === 'r' ? ' w' : ' b')
}
export function parseFen(text: string): Position {
  const [map, t = 'w'] = text.trim().split(/\s+/)
  const ranks = map.split('/')
  if (ranks.length !== 10 || !['w', 'r', 'b'].includes(t)) throw Error('FEN 需要十行棋盘与 w、r 或 b 行棋方')
  const board: number[] = []
  for (const rank of ranks) {
    const before = board.length
    for (const c of rank) {
      if (/[1-9]/.test(c)) {
        board.push(...Array(+c).fill(0))
        continue
      }
      const k = letters.indexOf(c.toLowerCase().replace('h', 'n').replace('e', 'b'))
      if (k === -1) throw Error('FEN 中有未知棋子')
      board.push(make(c === c.toLowerCase() ? 'b' : 'r', k, board.length))
    }
    if (board.length - before !== 9) throw Error('每行应有九路')
  }
  if (!kingsOk(board)) throw Error('请保留且仅保留一帥一將')
  return { board, turn: t === 'b' ? 'b' : 'r', game: 'xiangqi' }
}
export function shuffle<T>(bag: T[], rng = Math.random) {
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag
}
export function start(game: Game = 'xiangqi', rng = Math.random): Position {
  const pos = parseFen(variants[game].opening)
  pos.game = game
  if (variants[game].covered)
    for (const s of sides) {
      const army = pos.board.filter((p) => p && team(p) === s && real(p) !== K)
      const bag = shuffle(army.map(real), rng)
      for (const p of army) pos.board[birth(p)] = make(s, bag.pop()!, birth(p), real(p))
    }
  return pos
}
const orth = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
]
const diag = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
]
const horse = [
  [1, 2],
  [1, -2],
  [-1, 2],
  [-1, -2],
  [2, 1],
  [2, -1],
  [-2, 1],
  [-2, -1],
]
export function targets(pos: Position, i: number): number[] {
  const b = pos.board,
    p = b[i]
  if (!p) return []
  const x = col(i),
    y = row(i),
    k = face(p),
    s = team(p),
    free = variants[pos.game].freeGuards && !down(p)
  const out: number[] = []
  const offer = (j: number) => {
    if (j >= 0 && (!b[j] || team(b[j]) !== s)) out.push(j)
  }
  if (k === R || k === C) {
    for (const [dx, dy] of orth) {
      let screen = false
      for (let step = 1; step <= 9; step++) {
        const j = at(x + dx * step, y + dy * step)
        if (j < 0) break
        if (!b[j]) {
          if (!screen) out.push(j)
          continue
        }
        if (k === C && !screen) {
          screen = true
          continue
        }
        offer(j)
        break
      }
    }
  } else if (k === K || k === A) {
    for (const [dx, dy] of k === K ? orth : diag) {
      if ((free && k === A) || palace(s, x + dx, y + dy)) offer(at(x + dx, y + dy))
    }
  } else if (k === B) {
    for (const [dx, dy] of diag) {
      if ((free || home(s, y + 2 * dy)) && !b[at(x + dx, y + dy)]) offer(at(x + dx * 2, y + dy * 2))
    }
  } else if (k === N) {
    for (const [dx, dy] of horse) {
      if (!b[at(x + Math.trunc(dx / 2), y + Math.trunc(dy / 2))]) offer(at(x + dx, y + dy))
    }
  } else {
    offer(at(x, y + (s === 'r' ? -1 : 1)))
    if (!home(s, y)) {
      offer(at(x - 1, y))
      offer(at(x + 1, y))
    }
  }
  return out
}
export function facing(b: Board) {
  const a = general(b, 'r'),
    c = general(b, 'b')
  if (a < 0 || c < 0 || col(a) !== col(c)) return false
  for (let i = Math.min(a, c) + 9; i < Math.max(a, c); i += 9) if (b[i]) return false
  return true
}
// Target-centric check detection avoids generating the full opponent move list.
export function attackers(pos: Position, s: Side, stop = false) {
  const b = pos.board,
    j = general(b, s),
    hits: number[] = []
  if (j < 0) return hits
  const x = col(j),
    y = row(j)
  for (const [dx, dy] of orth) {
    let screen = false
    for (let d = 1; d <= 9; d++) {
      const i = at(x + dx * d, y + dy * d)
      if (i < 0) break
      const p = b[i]
      if (!p) continue
      if (team(p) !== s) {
        const k = face(p)
        if (
          screen
            ? k === C
            : k === R ||
              (k === K && (!dx || d === 1)) ||
              (k === P && d === 1 && (dx ? !home(team(p), y) : dy === (s === 'b' ? 1 : -1)))
        ) {
          hits.push(i)
          if (stop) return hits
        }
      }
      if (screen) break
      screen = true
    }
  }
  for (const [dx, dy] of horse) {
    const i = at(x + dx, y + dy),
      p = b[i]
    if (p && team(p) !== s && face(p) === N && !b[at(x + Math.sign(dx), y + Math.sign(dy))]) {
      hits.push(i)
      if (stop) return hits
    }
  }
  for (const [dx, dy] of diag) {
    const a = at(x + dx, y + dy),
      z = at(x + dx * 2, y + dy * 2)
    if (
      b[a] &&
      team(b[a]) !== s &&
      face(b[a]) === A &&
      ((variants[pos.game].freeGuards && !down(b[a])) || palace(other(s), x, y))
    )
      hits.push(a)
    if (
      !b[a] &&
      b[z] &&
      team(b[z]) !== s &&
      face(b[z]) === B &&
      ((variants[pos.game].freeGuards && !down(b[z])) || home(other(s), y))
    )
      hits.push(z)
  }
  return hits
}
export const checked = (pos: Position, s = pos.turn) => attackers(pos, s, true).length > 0
export function advance(pos: Position, m: Move): Position {
  const board = pos.board.slice()
  board[m.to] = board[m.from] & ~64
  board[m.from] = 0
  return { board, game: pos.game, turn: other(pos.turn) }
}
export function moves(pos: Position, only = -1, first = false, capturesOnly = false) {
  const out: Move[] = [],
    b = pos.board
  for (let i = only < 0 ? 0 : only; i < (only < 0 ? 90 : only + 1); i++) {
    if (!b[i] || team(b[i]) !== pos.turn) continue
    for (const j of targets(pos, i)) {
      if ((capturesOnly && !b[j]) || (b[j] && real(b[j]) === K)) continue
      const m = { from: i, to: j }
      if (variants[pos.game].accept?.(pos, m) !== false && !checked(advance(pos, m), pos.turn)) {
        out.push(m)
        if (first) return out
      }
    }
  }
  return out
}
export const mobile = (p: Position) => !!moves(p, -1, true).length
export function legal(p: Position, m: Move) {
  return valid(m.from) && valid(m.to) && moves(p, m.from).some((k) => equal(k, m))
}
export function diagnose(p: Position, m: Move) {
  const a = p.board[m.from],
    k = face(a),
    t = p.board[m.to]
  if (!a || team(a) !== p.turn) return '现在轮到' + sideName(p.turn)
  if (t && team(t) === p.turn) return '此处已有己方棋子'
  if (targets(p, m.from).includes(m.to)) {
    if (variants[p.game].accept?.(p, m) === false) return '本棋制不允许此着'
    if (facing(advance(p, m).board)) return '将帅不能在同一路直接照面'
    if (t && real(t) === K) return '请检查将帅位置'
    return checked(p) ? '正在被将军，请先应将' : '这步会让己方将帅受攻'
  }
  const dx = Math.abs(col(m.to) - col(m.from)),
    dy = Math.abs(row(m.to) - row(m.from))
  switch (k) {
    case R:
      return dx && dy ? '车只能沿直线行走' : '车路被挡'
    case N:
      return dx * dy === 2 ? '蹩马腿，起步处有子' : '马走日字'
    case B:
      return dx !== 2 || dy !== 2
        ? '相走田字'
        : !home(p.turn, row(m.to)) && (!variants[p.game].freeGuards || down(a))
          ? '象不能过河'
          : '塞象眼，中心有子'
    case C:
      return dx && dy ? '炮走直线' : t ? '吃子时必须隔一个炮架' : '炮不吃子时不能越子'
    case A:
      return variants[p.game].freeGuards && !down(a) ? '明仕斜走一步' : '士在九宫内斜走一步'
    case K:
      return '将帅在九宫内直走一步'
    default:
      return home(p.turn, row(m.from)) ? '兵卒未过河只能前进一步' : '兵卒可以向前或横走一步'
  }
}
const nums = '一二三四五六七八九'
export function notation(pos: Position, { from, to }: Move) {
  const p = pos.board[from],
    s = team(p),
    k = face(p)
  const num = (x: number) => (s === 'r' ? nums[x - 1] : String(x))
  const file = (i: number) => num(s === 'r' ? 9 - col(i) : col(i) + 1)
  const allies = pos.board.flatMap((u, i) =>
    u && team(u) === s && face(u) === k && col(i) === col(from) ? [i] : []
  )
  if (s === 'b') allies.reverse()
  const index = allies.indexOf(from)
  const name = chars[s][k]
  const head =
    allies.length > 1
      ? (index === 0
          ? '前'
          : index === allies.length - 1
            ? '后'
            : allies.length === 3
              ? '中'
              : num(index + 1)) + name
      : name + file(from)
  const dy = (row(from) - row(to)) * (s === 'r' ? 1 : -1)
  return (
    (down(p) ? '暗' : '') +
    head +
    (dy === 0 ? '平' : dy > 0 ? '进' : '退') +
    (col(from) === col(to) ? num(Math.abs(dy)) : file(to))
  )
}
const iccs = (i: number) => 'abcdefghi'[col(i)] + (9 - row(i))
export const uci = (m: Move) => iccs(m.from) + iccs(m.to)
export function fromUci(t: string): Move {
  if (!/^[a-i][0-9][a-i][0-9]$/.test(t)) throw Error('无法识别着法')
  const sq = (i: number) => at(t.charCodeAt(i) - 97, 9 - Number(t[i + 1]))
  return { from: sq(0), to: sq(2) }
}
