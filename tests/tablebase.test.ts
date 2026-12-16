import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { groups, plan, positionAt, locate, slide, subgroups, type TableIndex } from '../src/game/endgames.ts'
import { exercisePosition, exercises } from '../src/game/exercises.ts'
import { solveEnding, type Tables } from '../src/game/library.ts'
import { choices, line, step, tail } from '../src/game/match.ts'
import { advance, legal, other, moves, parseFen, start, type Position } from '../src/game/rules.ts'
const directory = new URL('../public/tb/', import.meta.url)
const db: TableIndex = JSON.parse(readFileSync(new URL('manifest.json', directory), 'utf8'))
const tables: Tables = new Map(
  groups.map((name) => [
    name,
    gunzipSync(
      Buffer.from(JSON.parse(readFileSync(new URL(name + '.json', directory), 'utf8')).gzip, 'base64')
    ),
  ])
)
function value(p: Position) {
  const address = locate(p)!
  return tables.get(address.key)![address.index]
}
test('残局文件齐全，校验值、分类与统计一致', () => {
  assert.equal(db.schema, 1)
  assert.deepEqual(Object.keys(db.tables).sort(), groups.slice().sort())
  let count = 0
  for (const key of groups) {
    const file = tables.get(key)!,
      info = db.tables[key]
    assert.equal(createHash('sha256').update(file).digest('hex'), info.hash)
    assert.equal(plan(key).size, file.length)
    assert.equal(info.valid, info.wins + info.losses + info.unresolved)
    assert.equal(info.size, file.length)
    count += info.valid
  }
  assert.equal(count, db.positions)
  assert.equal(count, 25804808)
})
test('每类棋子的索引可逆，换色、走子、吃子后始终落在本表或子表内', () => {
  for (const key of groups) {
    const g = plan(key),
      keys = subgroups(key)
    assert(keys.has(key))
    for (const name of keys) assert(groups.includes(name))
    for (let i = 0; i < g.size; i += Math.max(1, Math.floor(g.size / 360))) {
      const p = positionAt(g, i)
      if (!p) continue
      assert.deepEqual(locate(p), { key, index: i })
      const reverse = {
        ...p,
        board: p.board
          .slice()
          .reverse()
          .map((u) => (u ? u ^ 128 : 0)),
        turn: other(p.turn),
      }
      assert.equal(locate(reverse)?.key, key)
      assert.equal(value(p), value(reverse))
      for (const m of moves(p)) {
        const next = locate(advance(p, m))
        assert(next && keys.has(next.key))
        if (!p.board[m.to]) assert.equal(next.index, slide(g, i, m))
      }
    }
  }
})
test('十二道残局红黑换边后双方最优棋路均逐着走至将死或困毙，逐层验证全部防守', () => {
  for (const exercise of exercises)
    for (const flip of [false, true]) {
      const pos = exercisePosition(exercise, flip)
      let path = line(pos)
      for (let n = exercise[3]; n > 0; n--) {
        const p = tail(path).pos
        const report = solveEnding(path, choices(path), tables, db.positions).result
        assert(report, exercise[0] + ' ' + n)
        const { info, move } = report
        assert(legal(p, move))
        assert.equal(info.exact?.plies, n)
        assert.equal(info.exact?.losing, !(n % 2))
        assert.equal(info.pv.length, Math.min(12, n))
        assert.equal(value(advance(p, move)), n)
        if (info.certificate) {
          const { tree, start } = info.certificate
          assert.equal(tree.plies, n % 2 ? n : n - 1)
          const defense = advance(start, tree.win)
          assert.deepEqual(
            tree.branches.map((pair) => pair.reply),
            moves(defense)
          )
          for (const { reply, proof } of tree.branches) {
            const response = advance(defense, reply)
            assert(legal(response, proof.win))
            assert(proof.plies < tree.plies)
            assert.equal(value(advance(response, proof.win)), proof.plies)
          }
        } else assert(n <= 2)
        path = step(path, move)
      }
      assert.equal(tail(path).end?.winner, pos.turn)
      assert.match(tail(path).end!.kind, /^(mate|stale)$/)
    }
})
test('揭棋、未定循环、已重复局面与非法点位不会冒充必胜', () => {
  assert(!locate(start('jieqi')))
  assert(!locate(start()))
  assert(!locate(parseFen('4k4/9/9/9/9/9/9/9/A8/3K5 w')))
  const k = line(parseFen('4k4/9/9/9/9/9/9/9/9/3K5 w'))
  assert.equal(value(k[0].pos), 0)
  const reading = solveEnding(k, choices(k), tables, db.positions)
  assert(!reading.result)
  assert(reading.roots.length > 0)
  const f = line(exercisePosition(exercises[0]))
  assert(!solveEnding([...f, ...f], choices(f), tables, db.positions).result)
  assert.throws(() => solveEnding(f, choices(f), new Map(), 0), /范围/)
})
