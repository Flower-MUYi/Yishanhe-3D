import assert from 'node:assert/strict'
import test from 'node:test'
import { classify, filmCatalogue, genericFinish, studies, studyPosition } from '../src/game/studies.ts'
import { line, step, tail } from '../src/game/match.ts'
import { checked, fen, fromUci, type Position } from '../src/game/rules.ts'

test('全部十七式与通用终局：左右镜像、红黑换边，共 72 个合法实战触发点', () => {
  assert.equal(studies.length, 17)
  assert.equal(filmCatalogue.length, 18)
  assert.deepEqual(filmCatalogue.slice(0, -1), studies)
  assert.equal(filmCatalogue.at(-1), genericFinish)
  assert.equal(new Set(filmCatalogue.map((s) => s.id)).size, 18)
  assert.equal(new Set(filmCatalogue.map((s) => s.name)).size, 18)
  for (const [i, s] of filmCatalogue.entries()) {
    assert.equal(s.index, i)
    const p = studyPosition(s)
    for (const horizontal of [true, false]) {
      for (const swap of [true, false]) {
        const square = (a: number) => {
          const x = a % 9,
            y = Math.floor(a / 9)
          return (horizontal ? 8 - x : x) + 9 * (swap ? 9 - y : y)
        }
        const pos: Position = {
          board: Array(90).fill(0),
          turn: swap ? 'b' : 'r',
          game: 'xiangqi',
        }
        for (const [at, unit] of p.board.entries()) {
          if (unit) pos.board[square(at)] = swap ? unit ^ 128 : unit
        }
        assert(!checked(pos, swap ? 'r' : 'b'), s.name + ' exposes the wrong general')
        const win = tail(step(line(pos), { from: square(s.move.from), to: square(s.move.to) }))
        assert.equal(win.end?.winner, pos.turn, s.name)
        assert.equal(win.end?.kind, s.id === 'trigram' ? 'stale' : 'mate', s.name)
        assert.equal(classify(win).id, s.id, s.name)
      }
    }
  }
})

test('三兵逼宫使用通用终局，不借用海底捞月的底兵棋图', () => {
  const p = studyPosition(genericFinish)
  assert.equal(fen(p), '4k4/3P1P3/4P4/9/9/9/9/9/9/5K3 w')
  assert.deepEqual(genericFinish.move, fromUci('e7e8'))
  assert.equal(genericFinish.id, 'generic')
  assert.equal(genericFinish.name, '一着定局')
  assert(!studies.includes(genericFinish))
})
