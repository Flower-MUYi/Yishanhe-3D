import {
  START,
  birth,
  col,
  down,
  face,
  fen,
  kingsOk,
  letters,
  parseFen,
  real,
  row,
  valid,
  type Board,
  type Game,
  type Move,
  type Position,
  type Side,
} from './rules.ts'
import { variants, sharedWithOriginal } from './variants.ts'
import { finish, line, step, tail, type Line, type Outcome } from './match.ts'

export const publicClient = 'https://flowermuyi.me/ChineseChess/ChineseChess.html'
function expect(ok: unknown): asserts ok {
  if (!ok) throw Error('棋谱数据无效或版本不兼容')
}
function encode(bytes: number[]) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}
function decode(s: string) {
  expect(typeof s === 'string' && s.length <= 24000 && /^[\w-]*$/.test(s))
  const bytes = Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (i) => i.charCodeAt(0))
  expect(encode(bytes) === s)
  return bytes
}
// Peer protocol v2 uses three octets per occupied square. This is also the
// starting-board payload of a v3j URL, so the shuffle can be replayed offline.
export const packBoard = (b: Board) => encode(b.flatMap((p, i) => (p ? [i, p & 255, birth(p)] : [])))
export function unpackBoard(s: string, game: Game) {
  expect(typeof s === 'string' && s.length % 4 === 0 && s.length <= 360)
  const bytes = decode(s),
    board = Array(90).fill(0)
  for (let i = 0; i < bytes.length; i += 3) {
    const sq = bytes[i],
      flag = bytes[i + 1],
      origin = bytes[i + 2]
    expect(valid(sq) && valid(origin) && !board[sq] && real(flag) < 7 && ((flag >> 3) & 7) < 7)
    if (down(flag)) expect(variants[game].covered && real(flag) !== 0 && face(flag) !== 0)
    board[sq] = ((origin + 1) << 8) | flag
  }
  expect(kingsOk(board))
  return board
}
const packMoves = (list: Line) => encode(list.slice(1).flatMap((f) => [f.last!.from, f.last!.to]))
function play(pos: Position, s: string) {
  const bytes = decode(s)
  expect(bytes.length % 2 === 0)
  let out = line(pos)
  for (let i = 0; i < bytes.length; i += 2) out = step(out, { from: bytes[i], to: bytes[i + 1] })
  return out
}
const code = (w?: Outcome['winner']) => (w === 'draw' ? 'd' : (w ?? 'n'))
function result(l: Line, w: string, title?: string) {
  expect(['d', 'r', 'b', 'n'].includes(w))
  if (w === 'n' || tail(l).end) return l
  return finish(l, {
    winner: w === 'd' ? 'draw' : (w as Side),
    kind: 'record',
    title: title?.slice(0, 60) || (w === 'd' ? '和棋' : '棋谱终局'),
  })
}
export function packet(list: Line, isCustom: boolean) {
  const first = list[0].pos,
    { pos, end } = tail(list)
  return {
    variant: pos.game,
    initialBoard: packBoard(first.board),
    initialTurn: first.turn,
    currentBoard: packBoard(pos.board),
    turn: pos.turn,
    moves: packMoves(list),
    isCustom,
    gameOver: !!end,
    outcome: end ? { winnerColor: end.winner, title: end.title } : null,
    endgameReason: end?.title ?? null,
  }
}
const sideOk = (s: string) => s === 'r' || s === 'b'
export function restore(state: ReturnType<typeof packet>) {
  expect(
    state && ['xiangqi', 'jieqi'].includes(state.variant) && sideOk(state.initialTurn) && sideOk(state.turn)
  )
  const l = play(
    { board: unpackBoard(state.initialBoard, state.variant), turn: state.initialTurn, game: state.variant },
    state.moves
  )
  const p = tail(l).pos
  expect(packBoard(p.board) === state.currentBoard && p.turn === state.turn)
  return state.gameOver && state.outcome ? result(l, code(state.outcome.winnerColor), state.outcome.title) : l
}
export function outgoing(p: Position, m: Move) {
  const u = p.board[m.from]
  return {
    type: 'move',
    move: { fr: row(m.from), fc: col(m.from), tr: row(m.to), tc: col(m.to) },
    revealedType: down(u) ? letters[real(u)] : null,
  }
}
export function incoming(p: Position, wire: ReturnType<typeof outgoing>) {
  const { fr, fc, tr, tc } = wire.move
  expect(
    [fr, tr].every((i) => Number.isInteger(i) && i >= 0 && i <= 9) &&
      [fc, tc].every((i) => Number.isInteger(i) && i >= 0 && i <= 8)
  )
  const m = { from: fr * 9 + fc, to: tr * 9 + tc }
  expect(outgoing(p, m).revealedType === (wire.revealedType ?? null))
  return m
}
export function shareURL(list: Line, replay: boolean, mode: string, base = publicClient) {
  const url = new URL(base),
    first = list[0].pos,
    { pos, end } = tail(list)
  url.search = ''
  url.hash = ''
  const w = code(end?.winner)
  if (!sharedWithOriginal(first.game)) {
    url.searchParams.set(
      'replay',
      [
        'v4',
        first.game,
        replay && list.length > 1 ? 'r' : 'p',
        w,
        first.turn,
        packBoard(first.board),
        packMoves(list),
      ].join('.')
    )
  } else if (first.game === 'jieqi') {
    url.searchParams.set(
      'replay',
      [
        'v3j',
        replay && list.length > 1 ? 'r' : 'p',
        w,
        first.turn,
        packBoard(first.board),
        packMoves(list),
      ].join('.')
    )
  } else if (replay && list.length > 1) {
    const fields = fen(first) === START ? ['v2', w] : ['v2e', w, encodeURIComponent(fen(first))]
    url.searchParams.set('replay', [...fields, packMoves(list)].join('.'))
  } else {
    url.searchParams.set('fen', fen(pos))
    url.searchParams.set('mode', mode)
  }
  return url.href
}
export type Invitation = { room: string } | { list: Line; replay: boolean; mode: string }
export function readInvite(raw: string): Invitation {
  const value = raw.trim()
  expect(value.length <= 32000)
  if (/^[a-z0-9]{6}$/i.test(value)) return { room: value.toUpperCase() }
  const url = value.match(/https?:\/\/[^\s，。】]+/)?.[0]
  if (!url && !value.startsWith('?')) return { list: line(parseFen(value)), mode: 'pvp', replay: false }
  const args = new URL(url ?? value, publicClient).searchParams
  const room = args.get('room')
  if (room) {
    expect(/^[a-z0-9]{6}$/i.test(room))
    return { room: room.toUpperCase() }
  }
  const payload = args.get('replay')
  if (!payload) {
    const text = args.get('fen')
    expect(text)
    return { list: line(parseFen(text)), replay: false, mode: args.get('mode') ?? 'pvp' }
  }
  const [kind, a, b, c, d, e, ...extra] = payload.split('.')
  let list: Line,
    replay = true
  if (kind === 'v4') {
    expect(Object.hasOwn(variants, a) && sideOk(d) && ['p', 'r'].includes(b) && extra.length === 1)
    const game = a as Game
    list = result(play({ board: unpackBoard(e, game), game, turn: d as Side }, extra[0]), c)
    replay = b === 'r'
  } else if (kind === 'v3j') {
    expect(sideOk(c) && (a === 'r' || a === 'p') && !extra.length)
    list = result(play({ board: unpackBoard(d, 'jieqi'), game: 'jieqi', turn: c as Side }, e), b)
    replay = a === 'r'
  } else if (kind === 'v2' || kind === 'v2e') {
    expect(payload.split('.').length === (kind === 'v2' ? 3 : 4))
    list = result(play(parseFen(kind === 'v2' ? START : decodeURIComponent(b)), kind === 'v2' ? b : c), a)
  } else {
    const obj = JSON.parse(decodeURIComponent(atob(payload)))
    expect(typeof obj.m === 'string' && /^(?:\d[0-8])+$/.test(obj.m) && obj.m.length % 4 === 0)
    const coords = obj.m.match(/../g).map((i: string) => Number(i[0]) * 9 + Number(i[1]))
    list = result(
      play(parseFen(obj.i && obj.i !== 'start' ? obj.i : START), encode(coords)),
      code(obj.w),
      obj.t
    )
  }
  expect(!replay || list.length > 1)
  return { list, replay, mode: 'pvp' }
}
