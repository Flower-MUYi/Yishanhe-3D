import test from 'node:test'
import assert from 'node:assert/strict'
import {
  A,
  B,
  P,
  C,
  at,
  checked,
  down,
  face,
  real,
  other,
  START,
  start,
  advance,
  fromUci,
  fen,
  legal,
  make,
  moves,
  notation,
  parseFen,
  uci,
  type Position,
} from '../src/game/rules.ts'
import { choices, line, step, tail, finish, removed, mateOne, keyOf } from '../src/game/match.ts'
import { variants, type Game, type Variant } from '../src/game/variants.ts'
import { classify, studies, studyPosition } from '../src/game/studies.ts'
import { incoming, outgoing, packet, restore, shareURL, readInvite, unpackBoard } from '../src/game/codec.ts'
import { prove, verify } from '../src/game/proof.ts'
import { mask, unseen, search } from '../src/game/search.ts'

function perft(p: Position, d: number): number {
  const ms = moves(p)
  return d === 1 ? ms.length : ms.reduce((n, m) => n + perft(advance(p, m), d - 1), 0)
}
const apply = (p: Position, actions: string) =>
  actions.split(' ').reduce((list, v) => step(list, fromUci(v)), line(p))
test('standard initial move tree counts at depths 1 through 4', () => {
  const p = start()
  assert.equal(fen(p), START)
  assert.equal(at(-0, -0), 0)
  assert.deepEqual(
    [1, 2, 3, 4].map((d) => perft(p, d)),
    [44, 1920, 79666, 3290240]
  )
  assert.equal(fen(p), START)
})
test('notation, sides, blocked horses, elephants and cannon screen', () => {
  const p = start()
  for (const [word, ok] of [
    ['b2e2', true],
    ['b0c2', true],
    ['b0d1', false],
    ['c0e2', true],
    ['b2b7', false],
    ['b2b9', true],
    ['a3b3', false],
    ['e0f1', false],
    ['d0e1', true],
  ] as const)
    assert.equal(legal(p, fromUci(word)), ok, word)
  assert.equal(notation(p, fromUci('b2e2')), '炮八平五')
  p.board[at(1, 8)] = make('r', P, 73)
  p.board[at(3, 8)] = make('r', P, 75)
  assert(!legal(p, fromUci('b0c2')) && !legal(p, fromUci('c0e2')))
})
test('moving a screen must not expose the generals', () => {
  const p = parseFen('4k4/9/9/9/4R4/9/9/9/9/4K4 w')
  assert(!legal(p, fromUci('e5a5')))
  assert(!checked(p))
  assert(checked(p, 'b'))
  assert(legal(p, fromUci('e5e6')))
  assert(!legal(p, { from: -1, to: 7 }))
})
test('FEN strict parser accepts both red codes and rejects corrupt boards', () => {
  assert.equal(fen(parseFen(START.slice(0, -1) + 'r')), START)
  assert.equal(parseFen(START.slice(0, -1) + 'b').turn, 'b')
  for (const invalid of [
    'kk7/9/9/9/9/9/9/9/9/4K4 w',
    START + 'rong',
    '9/9/9/9/9/9/9/9/9/9 b',
    START.replace('9', '81x'),
  ])
    assert.throws(() => parseFen(invalid))
})
test('the full 17-study catalogue is legal, wins in one and is classified without tags', () => {
  assert.equal(new Set(studies.map((s) => s.id)).size, 17)
  for (const s of studies) {
    const pos = studyPosition(s)
    assert(!checked(pos, 'b'), s.name)
    const won = tail(step(line(pos), s.move))
    assert.equal(won.end?.winner, 'r', s.name)
    assert.equal(won.end?.kind, s.index === 15 ? 'stale' : 'mate')
    assert.equal(classify(won).id, s.id)
    assert.equal(line(won.pos)[0].end?.winner, 'r')
    assert.throws(() => step([won], s.move))
    const b = pos.board
      .slice()
      .reverse()
      .map((u) => (u ? u ^ 128 : u))
    const mirror = tail(
      step(line({ board: b, turn: 'b', game: 'xiangqi' }), { from: 89 - s.move.from, to: 89 - s.move.to })
    )
    assert.equal(mirror.end?.winner, 'b', s.name)
    assert.equal(classify(mirror).id, s.id)
  }
})
test('a one-sided perpetual check has a countdown, forces AI variation, and loses', () => {
  const start = parseFen('4k4/9/3R5/9/9/9/9/9/9/5K3 w')
  const cycle = 'd7e7 e9d9 e7d7 d9e9'
  const first = apply(start, cycle)
  assert.equal(tail(first).cycle?.remaining, 4)
  assert(!choices(first).some((m) => uci(m) === 'd7e7'))
  assert.equal(tail(apply(start, cycle + ' ' + cycle)).end?.winner, 'b')
  const varied = step(first, fromUci('d7c7'))
  assert(!tail(varied).cycle)
})
test('neutral repetitions adjudicate a draw', () => {
  const c = 'b0c2 b9c7 c2b0 c7b9'
  const l = apply(start(), c + ' ' + c)
  assert.equal(tail(l).end?.winner, 'draw')
})
test('perpetual pursuit of an unprotected horse requires the rook to vary', () => {
  const p = parseFen('4k4/9/9/1n7/9/9/9/9/R8/3K5 w')
  const chase = 'a1b1 b6a4 b1a1 a4b6'
  const first = apply(p, chase)
  assert.equal(tail(first).cycle?.red, '长捉')
  assert.equal(tail(first).cycle?.loser, 'r')
  assert(!choices(first).some((m) => uci(m) === 'a1b1'))
  assert.equal(tail(apply(p, chase + ' ' + chase)).end?.winner, 'b')
})
test('short mate certificate checks every defense and rejects a truncated reply tree', () => {
  const p = parseFen('4k4/9/7R1/6p2/9/1R7/9/9/9/2BK5 w')
  assert(!mateOne(p))
  const tree = prove(p, 3, performance.now() + 2500)!
  assert.equal(tree.plies, 3)
  assert(verify(p, tree))
  assert(!verify(p, { ...tree, branches: [] }))
  assert(!verify(p, { ...tree, plies: tree.plies + 2 }))
  const next = advance(p, tree.win)
  const path = [keyOf(advance(next, tree.branches[0].reply))]
  assert(!verify(p, tree, path))
  assert(!prove(p, 3, performance.now() + 500, tree.win, path))
  assert(!prove(p, 3, 0))
  assert(!prove(start('jieqi'), 3, performance.now() + 100))
})
test('hidden identities are masked before analysis, a capture retains the original deal', () => {
  const p = start('jieqi', () => 0.3)
  assert.equal(p.board.filter(down).length, 30)
  const different = start('jieqi', () => 0.81)
  assert.notDeepEqual(p.board, different.board)
  assert.deepEqual(mask(p), mask(different))
  assert.deepEqual(unseen(p, []), unseen(different, []))
  const m = fromUci('b2b9'),
    before = p.board[m.from],
    l = step(line(p), m)
  assert.equal(face(before), C)
  assert(down(before))
  assert(!down(tail(l).pos.board[m.to]))
  assert.equal(real(before), face(tail(l).pos.board[m.to]))
  assert.equal(tail(l).captured, p.board[m.to])
  assert.equal(removed(l, 'r')[0][0], '暗')
  assert.equal(restore(packet(l, false))[0].pos.board[m.from], before)
  const sampled = search({ pos: mask(p), roots: moves(p), budget: 200, level: 2, pool: unseen(p, []) })
  assert(legal(p, sampled.move))
  assert(sampled.samples > 0)
})
test('revealed advisors and elephants can leave their home territory', () => {
  for (const [t, sq, m] of [
    [A, 49, 'e4f5'],
    [B, 49, 'e4c6'],
  ] as const) {
    const p = parseFen('4k4/9/9/9/9/9/9/9/9/3K5 w')
    p.board[sq] = make('r', t, sq)
    assert(!legal(p, fromUci(m)))
    p.game = 'jieqi'
    assert(legal(p, fromUci(m)))
    p.board[sq] = make('r', t, sq, t)
    assert(!legal(p, fromUci(m)))
  }
})
test('compatible FEN, v2, v2e, and v3j links round-trip with history, side and terminal result', () => {
  for (const l of [
    apply(start(), 'b2e2 b9c7'),
    apply(parseFen('4k4/9/7R1/6p2/9/1R7/9/9/9/2BK5 b'), 'e9f9'),
    apply(start('jieqi'), 'b2b9'),
  ]) {
    const completed = finish(l, { kind: 'draw', winner: 'draw', title: '和棋' })
    for (const replay of [false, true]) {
      const link = shareURL(completed, replay, 'pvp'),
        got = readInvite('【弈山河】' + link)
      assert('list' in got)
      assert.equal(got.replay, replay)
      const shown = tail(got.list)
      assert.equal(fen(shown.pos), fen(tail(l).pos))
      if (replay || l[0].pos.game === 'jieqi') {
        assert.deepEqual(shown.pos, tail(l).pos)
        assert.equal(shown.end?.winner, 'draw')
        assert.equal(got.list.length, l.length)
      }
    }
  }
  const fixed = readInvite('?replay=v2.n.QEM')
  assert('list' in fixed && tail(fixed.list).word === '炮八平五')
  assert.deepEqual(readInvite('?room=u9Bg02&fen=bogus'), { room: 'U9BG02' })
})
test('invalid or diverging room packets cannot touch the active line', () => {
  const l = apply(start('jieqi'), 'b2b9'),
    saved = JSON.stringify(l)
  const data = packet(l, false)
  assert.throws(() => restore({ ...data, turn: other(data.turn) }))
  assert.throws(() => restore({ ...data, moves: 'AA' }))
  assert.throws(() => restore({ ...data, currentBoard: data.initialBoard }))
  assert.throws(() => unpackBoard(data.initialBoard + data.initialBoard.slice(0, 4), 'jieqi'))
  assert.throws(() => readInvite('?replay=v2.n.AA'))
  assert.throws(() => readInvite('?replay=v3j.r.r.r.invalid.QEM'))
  assert.equal(saved, JSON.stringify(l))
  const m = fromUci('b2b9')
  const wire = outgoing(l[0].pos, m)
  assert.deepEqual(incoming(l[0].pos, wire), m)
  assert.throws(() => incoming(l[0].pos, { ...wire, revealedType: null }))
})
test('a locally registered variant controls its opening, moves and versioned links', () => {
  const registry: Record<string, Variant> = variants
  registry.review = { ...variants.xiangqi, opening: START.replace(' w', ' b'), accept: (_, m) => m.from === 19 }
  try {
    const p = start('review' as Game)
    assert.equal(p.turn, 'b')
    assert(moves(p).length > 1)
    assert(moves(p).every((m) => m.from === 19))
    const l = step(line(p), moves(p)[0])
    const link = shareURL(l, true, 'pvp', 'http://127.0.0.1:5188/')
    assert.match(link, /v4\.review\.r\./)
    const imported = readInvite(link)
    assert('list' in imported && imported.replay)
    assert.deepEqual(tail(imported.list).pos, tail(l).pos)
    assert.throws(() => readInvite(link.replace('.review.', '.missing.')))
  } finally {
    delete registry.review
  }
})
