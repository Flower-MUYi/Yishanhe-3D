import { strict as assert } from 'node:assert'
import test from 'node:test'
import { advance, attackers, fromUci, general, glyph, legal, moves, targets, uci } from '../src/game/rules.ts'
import { classify, filmCatalogue, studyPosition } from '../src/game/studies.ts'
import { line, step, tail } from '../src/game/match.ts'

// Independent expectations, not copied from any scene. “exit:cover” gives one
// sufficient line of control per available general move, not all attackers.
const plans = {
  twin: ['b4b9', 'b9', 'd9:b9 e8:h8 f9:b9'],
  seal: ['b6c8', 'c8', ''],
  gaze: ['b8f8', 'f8', 'f8:f0'],
  echo: ['h2e2', 'e2', 'e8:e2'],
  rider: ['h4e4', 'e4', 'd9:e7 e8:e4 f9:e7'],
  gate: ['a3a9', 'a9', 'd9:a9'],
  tiger: ['b5b9', 'b9', 'd9:b9 e8:c7 f9:b9'],
  octagon: ['h6h9', 'h9', 'e9:d7 f8:d7'],
  net: ['a1a9', 'a9', 'd9:a9 e8:g7 f9:g7'],
  cliff: ['i9f9', 'f9', 'd9:f9 e8:g7 f9:g7'],
  thunder: ['e7g8', 'e2 g8', 'e8:e2'],
  clamp: ['a5a9', 'a9', 'e9:a9 f8:i8'],
  blaze: ['e7c8', 'c8', 'd9:d4'],
  chain: ['h6e6', 'e6', ''],
  cross: ['h5h9', 'h9', 'd9:h9'],
  trigram: ['d8e8', '', 'e9:e8 f8:e8'],
  lotus: ['c9d9', 'd9', 'd9:d5 f9:f0'],
  generic: ['e7e8', 'e8', 'd9:d8 e8:d8 f9:f8'],
}
const screens: Record<string, [string, string][]> = {
  echo: [['e2', '炮e5']],
  rider: [['e4', '傌e7']],
  gate: [['e3', '卒e6 馬e8']],
  thunder: [['e2', '卒e6']],
  clamp: [['a9', '兵c9']],
  chain: [['e6', '士e8']],
  cross: [
    ['h9', '士f9'],
    ['e2', '卒e6 馬e8'],
  ],
}
const name = (i: number) => uci({ from: i, to: i }).slice(0, 2)
const at = (s: string) => fromUci(s + s).from

test('重制 · 十七式和通用棋例：致胜着、实际将军子、九宫每个出口与炮架顺序', () => {
  assert.deepEqual(
    filmCatalogue.map((s) => s.id),
    Object.keys(plans)
  )
  for (const s of filmCatalogue) {
    const [last, attacks, covered] = plans[s.id as keyof typeof plans]
    const start = studyPosition(s)
    assert.equal(uci(s.move), last, s.name)
    assert(legal(start, s.move), s.name)
    const frame = tail(step(line(start), s.move))
    const { pos } = frame
    const g = general(pos.board, 'b')
    assert.equal(classify(frame).id, s.id)
    assert.equal(frame.end?.winner, 'r')
    assert.equal(frame.end?.kind, attacks ? 'mate' : 'stale')
    assert.deepEqual(moves(pos), [], s.name)
    assert.equal(attackers(pos, 'b').map(name).sort().join(' '), attacks, s.name)
    const exits = covered
      .split(' ')
      .filter(Boolean)
      .map((pair) => pair.split(':'))
    assert.deepEqual(
      targets(pos, g).map(name).sort(),
      exits.map(([sq]) => sq),
      s.name
    )
    for (const [sq, source] of exits) {
      const after = advance(pos, { from: g, to: at(sq) })
      assert(attackers(after, 'b').includes(at(source)), s.name + ' ' + source + ' → ' + sq)
    }
    for (const [cannon, expected] of screens[s.id] ?? []) {
      const i = at(cannon)
      assert.equal(glyph(pos.board[i]), '炮')
      assert(i % 9 === g % 9 || Math.floor(i / 9) === Math.floor(g / 9))
      const stride = Math.sign(g - i) * (i % 9 === g % 9 ? 9 : 1)
      const between = []
      for (let j = i + stride; j !== g; j += stride) {
        if (pos.board[j]) between.push(glyph(pos.board[j]) + name(j))
      }
      assert.equal(between.join(' '), expected, s.name)
      assert.equal(attackers(pos, 'b').includes(i), between.length === 1, s.name + ' 牵制不是将军')
    }
  }
})
