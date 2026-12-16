// Exhaustive retrograde solver for the local Xiangqi rules. Zero rows stay
// unresolved if no finite forcing line exists. We never infer a draw just from a loop.
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { advance, moves } from '../src/game/rules.ts'
import { groups, plan, positionAt, slide, locate, INVALID } from '../src/game/endgames.ts'

const dir = path.resolve('public', 'tb')
fs.mkdirSync(dir, { recursive: true })
const file = (key) => path.join(dir, key + '.json')
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const captureTables = new Map()
const unpack = (key) => gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(file(key), 'utf8')).gzip, 'base64'))
const manifestPath = path.join(dir, 'manifest.json')
const checking = process.argv.includes('--verify')
const resume = process.argv.includes('--resume')
const fast = process.argv.includes('--small')
const index =
  (checking || resume) && fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : { schema: 1, positions: 0, tables: {} }

function captured(pos, move) {
  const address = locate(advance(pos, move))
  if (!address) throw Error('Capture outside domain')
  if (!captureTables.has(address.key)) captureTables.set(address.key, unpack(address.key))
  const v = captureTables.get(address.key)[address.index]
  if (v === undefined || v === INVALID) throw Error('Illegal descendant in ' + address.key)
  return v
}

// Out-degree and reverse edges for the current material only. Build the edge
// arrays in fixed-size pages, avoiding millions of small JS arrays.
function solve(key) {
  const layout = plan(key),
    n = layout.size
  const scores = new Uint8Array(n).fill(INVALID)
  const left = new Uint8Array(n),
    longest = new Uint8Array(n),
    head = new Int32Array(n)
  const buckets = Array.from({ length: 255 }, () => [])
  const parents = [],
    links = [],
    shift = 18,
    pageSize = 1 << shift,
    mask = pageSize - 1
  let edges = 0
  function edge(child, parent) {
    const id = ++edges,
      k = id >>> shift,
      i = id & mask
    if (!parents[k]) {
      parents[k] = new Int32Array(pageSize)
      links[k] = new Int32Array(pageSize)
    }
    parents[k][i] = parent
    links[k][i] = head[child]
    head[child] = id
  }
  function mark(i, s) {
    if (s <= 0 || s >= INVALID) throw Error('Mate distance exceeds table format')
    scores[i] = s
    buckets[s].push(i)
  }
  for (let i = 0; i < n; i++) {
    const p = positionAt(layout, i)
    if (!p) continue
    scores[i] = 0
    const children = moves(p)
    left[i] = children.length
    let best = INVALID
    for (const m of children) {
      if (!p.board[m.to]) {
        edge(slide(layout, i, m), i)
        continue
      }
      const v = captured(p, m)
      if (v & 1) best = Math.min(best, v + 1)
      else if (v) {
        left[i]--
        longest[i] = Math.max(longest[i], v)
      }
    }
    if (best !== INVALID) mark(i, best)
    else if (!left[i]) mark(i, longest[i] + 1)
  }
  // A loss at ply zero is stored as 1. An odd child is lost for the child,
  // so a single such edge proves the parent wins. A parent loses only once
  // every edge leads to a winning child. Smaller capture tables may supply
  // tentative wins which are shortened as the bucket queue advances.
  for (let value = 1; value < INVALID; value++) {
    for (const child of buckets[value]) {
      if (scores[child] !== value) continue
      for (let id = head[child]; id;) {
        const k = id >>> shift,
          j = id & mask
        const parent = parents[k][j]
        id = links[k][j]
        if (value & 1) {
          if (!scores[parent] || scores[parent] > value + 1) mark(parent, value + 1)
        } else if (!scores[parent]) {
          longest[parent] = Math.max(longest[parent], value)
          if (!--left[parent]) mark(parent, longest[parent] + 1)
        }
      }
    }
    buckets[value] = null
  }
  for (let i = 0; i < n; i++) if (scores[i] === INVALID && head[i]) throw Error('Illegal quiet child')
  return scores
}

// Verify by traversing the *forward* graph, re-encoding every child from its
// position. This deliberately uses neither the solver's slide() nor its queues.
function audit(key, scores) {
  const layout = plan(key)
  let edges = 0
  if (scores.length !== layout.size) throw Error('Size ' + key)
  for (let i = 0; i < scores.length; i++) {
    const p = positionAt(layout, i)
    if (!p) {
      if (scores[i] !== INVALID) throw Error('Impossible square assignment ' + key + ' ' + i)
      continue
    }
    const self = locate(p)
    if (!self || self.key !== key || self.index !== i) throw Error('Round trip ' + key + ' ' + i)
    let min = INVALID,
      max = 0,
      unresolved = false
    for (const m of moves(p)) {
      edges++
      const child = locate(advance(p, m))
      if (!child) throw Error('Out of range child')
      const v = child.key === key ? scores[child.index] : captured(p, m)
      if (v == null || v === INVALID) throw Error('Invalid child ' + key + ' ' + i)
      if (!v) unresolved = true
      else if (v & 1) min = Math.min(min, v)
      else max = Math.max(max, v)
    }
    const score = min !== INVALID ? min + 1 : unresolved ? 0 : max + 1
    if (score !== scores[i]) throw Error('Result mismatch ' + key + ' ' + i + ': ' + score + ' vs ' + scores[i])
  }
  return edges
}

let visited = 0,
  states = 0
for (const key of groups) {
  if (process.argv.includes('--fortress') && key[0] !== 'x') continue
  if (fast && key.length === 3) break
  if (resume && index.tables[key] && fs.existsSync(file(key)) && index.tables[key].hash === hash(unpack(key)))
    continue
  const start = performance.now()
  const scores = checking ? unpack(key) : solve(key)
  if (checking) {
    if (hash(scores) !== index.tables[key]?.hash) throw Error('Hash mismatch for ' + key)
    visited += audit(key, scores)
  }
  let valid = 0,
    wins = 0,
    losses = 0,
    longest = 0
  for (const v of scores)
    if (v !== INVALID) {
      valid++
      if (v & 1) losses++
      else if (v) wins++
      longest = Math.max(longest, v - 1)
    }
  states += valid
  const meta = {
    key,
    size: scores.length,
    valid,
    wins,
    losses,
    unresolved: valid - wins - losses,
    longest,
    hash: hash(scores),
  }
  if (!checking) {
    fs.writeFileSync(
      file(key),
      JSON.stringify({ gzip: gzipSync(scores, { level: 8 }).toString('base64') }) + '\n'
    )
    index.tables[key] = meta
    index.positions = Object.values(index.tables).reduce((n, e) => n + e.valid, 0)
    fs.writeFileSync(manifestPath, JSON.stringify(index, null, 2) + '\n')
  }
  console.log(
    checking ? 'checked' : 'built',
    key,
    valid,
    'positions',
    longest,
    'plies',
    Math.round(performance.now() - start) + 'ms'
  )
}
console.log({
  positions: states,
  verifiedEdges: visited,
  total: index.positions,
  groups: Object.keys(index.tables).length,
})
