import { advance, moves, notation, equal, type Position, type Move } from './rules.ts'
import { INVALID, locate, plan, subgroups, type TableIndex, type TableMeta } from './endgames.ts'
import type { Proof } from './proof.ts'
import type { Analysis } from './think.ts'
import { tail, type Line } from './match.ts'
import { publicAsset } from './runtime.ts'

const loaded = new Map<string, Promise<Uint8Array>>()
let directory: Promise<TableIndex> | undefined
async function catalogue() {
  const response = await fetch(publicAsset('tb/manifest.json'), { signal: AbortSignal.timeout(2400) })
  if (!response.ok) throw Error('残局库索引不可用')
  const meta = (await response.json()) as TableIndex
  if (meta.schema !== 1) throw Error('残局库版本不匹配')
  return meta
}
async function fetchTable(meta: TableMeta) {
  const file = await fetch(publicAsset('tb/' + meta.key + '.json'), { signal: AbortSignal.timeout(3200) })
  if (!file.ok || !file.body) throw Error('残局库文件不可用')
  const { gzip } = await file.json()
  const packed = Uint8Array.from(atob(gzip), (s) => s.charCodeAt(0))
  const body = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const buffer = await new Response(body).arrayBuffer()
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)), (v) =>
    v.toString(16).padStart(2, '0')
  ).join('')
  if (hash !== meta.hash || buffer.byteLength !== plan(meta.key).size) throw Error('残局库校验失败')
  return new Uint8Array(buffer)
}

export type Tables = Map<string, Uint8Array>
export interface Reading {
  roots: Move[]
  result?: { move: Move; info: Analysis }
}

// Tables are finite directed graphs. A winning proof always moves to a lower
// rank. Opponents may select *any* legal move and the rank still decreases.
// Display subtrees on demand, keeping long or highly branching lines cheap.
export function solveEnding(history: Line, roots: Move[], tables: Tables, records: number): Reading {
  const { pos, cycle, key } = tail(history)
  // A history-dependent outcome may intervene in a repeated position.
  if (cycle || history.slice(0, -1).some((f) => f.key === key)) return { roots }
  const score = (p: Position) => {
    const address = locate(p)
    const v = address && tables.get(address.key)?.[address.index]
    if (v === undefined || v === INVALID) throw Error('局面不在可验证范围')
    return v
  }
  const rank = score(pos)
  const candidates = roots.map((m) => ({ move: m, child: score(advance(pos, m)) }))
  if (!rank) {
    // Keep the native evaluator for cyclic games. Prevent it choosing a line
    // which is demonstrably lost, without labelling a possible cycle a draw.
    const safe = candidates.filter((x) => !x.child).map((x) => x.move)
    return { roots: safe.length ? safe : roots }
  }
  const move = candidates.find((x) => x.child === rank - 1)?.move
  if (!move || rank === 1) return { roots }
  const chosen = (p: Position) => {
    const v = score(p)
    const m = moves(p).find((m) => score(advance(p, m)) === v - 1)
    if (!m) throw Error('残局库缺少最优应手')
    return m
  }
  function proof(p: Position, win = chosen(p)): Proof {
    const plies = score(p) - 1,
      next = advance(p, win)
    if (plies % 2 !== 1 || score(next) !== plies) throw Error('残局库行棋方异常')
    let cache: Proof['branches'] | undefined
    return {
      win,
      plies,
      get branches() {
        if (!cache)
          cache = moves(next).map((reply) => {
            const q = advance(next, reply),
              value = score(q)
            if (value < 2 || value % 2 || value >= plies) throw Error('此应手未满足必胜条件')
            return { reply, proof: proof(q) }
          })
        return cache
      },
    }
  }
  const path = [move],
    pv = [notation(pos, move)],
    first = advance(pos, move)
  for (let p = first; path.length < rank - 1;) {
    const best = chosen(p)
    path.push(best)
    if (pv.length < 12) pv.push(notation(p, best))
    p = advance(p, best)
  }
  const losing = !!(rank & 1)
  const tree = losing ? proof(first) : proof(pos, move)
  if (!losing && !equal(tree.win, move)) throw Error('残局库首着不符')
  // Force evaluation of every immediate defensive reply before displaying.
  if (tree.plies > 1 && !tree.branches.length) throw Error('残局库缺少应手')
  const info: Analysis = {
    source: '本地残局库',
    depth: rank - 1,
    nodes: records,
    score: 0,
    pv,
    proof: losing ? undefined : rank - 1,
    exact: { losing, plies: rank - 1 },
    path,
    certificate: tree.plies > 1 ? { start: losing ? first : pos, tree } : undefined,
  }
  return { roots, result: { move, info } }
}

export async function lookup(history: Line, roots: Move[], signal: AbortSignal): Promise<Reading> {
  const { pos, cycle } = tail(history)
  const address = locate(pos)
  if (!address || cycle) return { roots }
  const catalog = await (directory ??= catalogue().catch((e) => {
    directory = undefined
    throw e
  }))
  const name = address.key
  if (!catalog.tables[name]) return { roots }
  const needs = subgroups(name)
  const tables: Tables = new Map()
  await Promise.all(
    Array.from(needs, async (key) => {
      signal.throwIfAborted()
      const entry = catalog.tables[key]
      if (!entry) throw Error('缺少残局子表')
      if (!loaded.has(key))
        loaded.set(
          key,
          fetchTable(entry).catch((e) => {
            loaded.delete(key)
            throw e
          })
        )
      const data = loaded.get(key)!
      loaded.delete(key)
      loaded.set(key, data)
      tables.set(key, await data)
      // Retain only a few recent material classes. Active proof viewers keep
      // their own strong references to the exact set they need.
      if (loaded.size > 24) loaded.delete(loaded.keys().next().value!)
    })
  )
  signal.throwIfAborted()
  return solveEnding(history, roots, tables, catalog.tables[name].valid)
}
