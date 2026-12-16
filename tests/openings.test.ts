import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  readOpening,
  openings,
  openingLine,
  mirrorMove,
  addressOf,
  type OpeningBook,
} from '../src/game/openings.ts'
import { start, advance, moves, parseFen, legal, uci } from '../src/game/rules.ts'
import { tail } from '../src/game/match.ts'
const book: OpeningBook = JSON.parse(readFileSync(new URL('../public/openings.json', import.meta.url), 'utf8'))
test('十二条开局示范从标准初阵合法到达，均轮到红方', () => {
  assert.equal(new Set(openings.map((o) => o[0])).size, 12)
  for (const o of openings) {
    const history = openingLine(o)
    assert.equal(tail(history).pos.turn, 'r')
    assert(!tail(history).end)
    assert(history.length >= 7)
  }
})
test('库中每条主变化在原局、镜像局面中均逐着合法', () => {
  assert(readOpening(start(), book))
  for (const [fen, row] of Object.entries(book.positions)) {
    const p = parseFen(fen)
    assert.deepEqual(addressOf(p), { key: fen, mirror: false })
    const v = readOpening(p, book)!
    assert.equal(v.path.length, row.pv.length)
    assert(legal(p, v.move))
    assert.equal(uci(v.move), row.pv[0])
    const q = { ...p, board: p.board.map((_, i) => p.board[i + 8 - 2 * (i % 9)]) }
    const mirror = readOpening(q, book)!
    assert.equal(mirror.depth, row.depth)
    if (addressOf(q).mirror) assert.deepEqual(mirror.path, v.path.map(mirrorMove))
  }
  assert(!readOpening(start('jieqi'), book))
  assert(!readOpening(start(), { ...book, schema: 0 as 1 }))
})
test('初局、红方全部 44 种选择和黑方的每一种回复均覆盖', () => {
  let replies = 0
  for (const m of moves(start())) {
    const q = advance(start(), m)
    assert(readOpening(q, book), uci(m))
    for (const n of moves(q)) {
      const p = advance(q, n)
      assert(readOpening(p, book), uci(m) + ' ' + uci(n))
      replies++
    }
  }
  assert.equal(replies, 1920)
})
