import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mask, search, unseen } from '../src/game/search.ts'
import { line, keyOf, step, tail } from '../src/game/match.ts'
import { deals, forceVeil } from '../src/game/veil.ts'
import {
  make,
  advance,
  down,
  team,
  real,
  moves,
  fromUci,
  uci,
  N,
  C,
  R,
  start,
  parseFen,
  type Position,
} from '../src/game/rules.ts'
import { exercisePosition, exercises } from '../src/game/exercises.ts'
const rng = () => {
  let seed = 781
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
test('暗子均衡抽样，每种可能真身按剩余数量出现，任何一副牌均不重复用子', () => {
  const p = start('jieqi', rng())
  const q = mask(p),
    pool = unseen(p, [])
  const deal = deals(q, pool, rng())
  const block = Array.from({ length: 15 }, deal)
  for (const copy of block) {
    assert.deepEqual(mask(copy), q)
    for (const side of ['r', 'b'] as const)
      assert.deepEqual(
        copy.board
          .filter((u) => down(u) && team(u) === side)
          .map(real)
          .sort(),
        pool[side].slice().sort()
      )
  }
  q.board.forEach((u, i) => {
    if (!down(u)) return
    assert.deepEqual(block.map((b) => real(b.board[i])).sort(), pool[team(u)].slice().sort())
  })
  const l = step(line(p), fromUci('b2b9')),
    after = tail(l)
  const rest = unseen(after.pos, [after.captured!])
  assert.equal(rest.r.length, 14)
  assert.equal(rest.b.length, 15)
  assert.deepEqual(rest, unseen(mask(after.pos), [make('b', N, 1, C)]))
})
test('暗车翻出其他真身可能解围时拒绝误报必杀，核验不受预洗真身干扰', () => {
  const p: Position = { ...parseFen('5k3/8R/9/9/9/9/9/9/9/3K5 w'), game: 'jieqi' }
  const move = fromUci('i8e8')
  p.board[move.from] = make('r', R, move.from, R)
  const searchOne = (list: number[]) =>
    forceVeil(mask(p), [move], { r: list, b: [] }, [], performance.now() + 100, 1)
  assert.equal(searchOne([R])?.plies, 1)
  assert(!searchOne([R, N]))
  p.board[move.from] = make('r', N, move.from, R)
  assert(!searchOne([R, N]))
  assert(!searchOne([]))
})
test('短杀逐一枚举合法防守，应手重访历史或超时后取消验证', () => {
  const p: Position = { ...exercisePosition(exercises[0]), game: 'jieqi' }
  const roots = moves(p)
  const pool = { r: [], b: [] }
  const proof = forceVeil(p, roots, pool, [], performance.now() + 800, 3)!
  assert.equal(proof.plies, 3)
  const next = advance(p, proof.move)
  assert.equal(proof.defenses, moves(next).length)
  assert(!forceVeil(p, [proof.move], pool, [keyOf(next)], performance.now() + 500, 3))
  assert(!forceVeil(p, roots, pool, [], 0, 3))
  const report = search({ pos: p, roots, pool, level: 4, budget: 600 })
  assert.equal(uci(report.move), uci(proof.move))
  assert(report.proof)
})
test('静态搜索的吃子生成与正常走法中全部吃子一致', () => {
  for (const game of ['xiangqi', 'jieqi'] as const) {
    const random = rng()
    let p = start(game, random)
    for (let i = 0; i < 180; i++) {
      const all = moves(p)
      assert.deepEqual(
        all.filter((m) => p.board[m.to]),
        moves(p, -1, false, true)
      )
      if (!all.length) break
      p = advance(p, all[Math.floor(random() * all.length)])
    }
  }
})
