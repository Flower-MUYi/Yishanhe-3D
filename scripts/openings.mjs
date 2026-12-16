// Offline opening analysis. Use the installed standalone UCI engine and let
// the local rules enumerate positions. No stored moves from another client.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { once } from 'node:events'
import { setPriority, constants } from 'node:os'
import { start, advance, moves, parseFen, fen } from '../src/game/rules.ts'
import { addressOf, openings, openingLine, readOpening } from '../src/game/openings.ts'
const fast = process.argv.includes('--fast')
const work = path.resolve('.local/openings.json')
const dest = path.resolve('public/openings.json')
const engine = 'Pikafish 2026-09-06'
fs.mkdirSync(path.dirname(work), { recursive: true })
const existing = fs.existsSync(work) ? work : dest
const book =
  fs.existsSync(existing) && !process.argv.includes('--new')
    ? JSON.parse(fs.readFileSync(existing, 'utf8'))
    : { schema: 1, engine, positions: {} }
if (book.schema !== 1 || book.engine !== engine) throw Error('Book format or version mismatch')
const budget = new Map()
function add(p, n) {
  const k = addressOf(p).key
  budget.set(k, Math.max(n, budget.get(k) || 0))
}
add(start(), 48000000)
const positions = moves(start()).map((m) => advance(start(), m))
for (const p of positions) add(p, 26000000)
for (const o of openings) {
  const line = openingLine(o)
  for (let i = 2; i < line.length; i++) add(line[i].pos, i <= 4 ? 24000000 : 12000000)
}
const curated = budget.size
for (const p of positions) for (const m of moves(p)) add(advance(p, m), fast ? 90000 : 1200000)
let nodes = 0
for (const count of budget.values()) nodes += count
console.log('Opening plan', curated, budget.size, 'canonical positions, target', nodes, 'nodes')
for (const [key, data] of Object.entries(book.positions)) {
  if (!readOpening(parseFen(key), book) || !data.pv?.length) throw Error('Unplayable search record ' + key)
}
const save = (file) => {
  fs.writeFileSync(file + '.tmp', JSON.stringify(book) + '\n')
  fs.renameSync(file + '.tmp', file)
}
if (process.argv.includes('--publish')) {
  save(dest)
  process.exit(0)
}
if (process.argv.includes('--inspect')) {
  console.log('Ready', Object.keys(book.positions).length)
  process.exit(0)
}
const cwd = path.resolve('engine'),
  exe = path.join(cwd, 'Pikafish-Windows-x86-64-universal.exe')
const ai = spawn(exe, [], { cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'] })
const ended = once(ai, 'exit')
try {
  setPriority(ai.pid, constants.priority.PRIORITY_BELOW_NORMAL)
} catch {}
const send = (s) => ai.stdin.write(s + '\n')
const lines = createInterface({ input: ai.stdout })[Symbol.asyncIterator]()
const until = async (condition, onLine = () => {}) => {
  for (;;) {
    const { done, value: s } = await lines.next()
    if (done) throw Error('The engine exited early')
    onLine(s)
    if (s.startsWith(condition)) return s
  }
}
async function search(key, n) {
  send('ucinewgame')
  send('isready')
  await until('readyok')
  send('position fen ' + key + ' - - 0 1')
  send('go nodes ' + n)
  const reports = []
  const best = await until('bestmove ', (s) => {
    if (!s.startsWith('info depth ') || !s.includes(' pv ') || !s.includes(' score cp ')) return
    const w = s.split(/\s+/)
    const get = (tag) => +w[w.indexOf(tag) + 1]
    reports.push({
      depth: get('depth'),
      nodes: get('nodes'),
      score: get('cp'),
      pv: w
        .slice(w.indexOf('pv') + 1)
        .filter(Boolean)
        .slice(0, 14),
    })
  })
  const row = reports.findLast((r) => r.pv[0] === best.split(' ')[1])
  if (!row) throw Error('No principal variation for ' + key + ' ' + best)
  book.positions[key] = row
  if (!readOpening(parseFen(key), book)) throw Error('Illegal variation for ' + key)
  return row
}
try {
  send('uci')
  await until('uciok', (s) => {
    if (s.startsWith('id name ') && !s.includes(engine)) throw Error('Engine version')
  })
  send('setoption name Threads value ' + (fast ? 6 : 3))
  send('setoption name Hash value ' + (fast ? 32 : 128))
  const t = Date.now()
  let index = 0,
    total = 0
  async function run(key, n) {
    index++
    let row = book.positions[key]
    if (!row || row.nodes < n * 0.97) {
      row = await search(key, n)
      total += row.nodes
      save(work)
      if (index <= curated || index % 20 === 0)
        console.log(
          index,
          Math.round((Date.now() - t) * 0.001) + 's',
          row.depth,
          row.nodes,
          row.pv[0],
          Math.round((total * 1000) / (Date.now() - t)) + ' nps'
        )
    }
    return row
  }
  for (const [key, n] of budget) {
    if (process.argv.includes('--core') && index >= curated) break
    await run(key, n)
  }
  if (!process.argv.includes('--core')) {
    for (const line of openings.map((o) => openingLine(o))) {
      let p = line.at(-1).pos
      for (let j = 0; j < 6; j++) {
        const result = readOpening(p, book)
        if (!result) throw Error('Missing parent ' + fen(p))
        p = advance(p, result.move)
        if (!moves(p).length) break
        await run(addressOf(p).key, fast ? 220000 : 7000000)
      }
    }
  }
  const list = Object.values(book.positions)
  console.log(
    'Final',
    list.length,
    'canonical entries',
    list.reduce((n, v) => n + v.nodes, 0),
    'nodes'
  )
  save(dest)
} finally {
  send('quit')
  await ended
}
