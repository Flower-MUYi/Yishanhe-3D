// Local-only HTTP / UCI bridge. The browser sends game data, never raw commands.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { resolve, sep, extname } from 'node:path'
import {
  parseFen,
  fen,
  advance,
  fromUci,
  legal,
  uci,
  moves,
  checked,
  other,
  general,
  col,
  row,
  palace,
  team,
  real,
} from '../src/game/rules.ts'
const base = fileURLToPath(new URL('../', import.meta.url))
const root = resolve(base, 'dist'),
  cwd = resolve(base, 'engine')
const exe = resolve(cwd, 'Pikafish-Windows-x86-64-universal.exe')
const autoOpen = process.argv.includes('--open')
const family = 'Yishanhe-3D'
let port = Number(process.env.PORT || (autoOpen ? 5288 : 5188))
if (!Number.isInteger(port) || port < 1024 || port > 65515)
  throw Error('Use a local port between 1024 and 65515.')
const children = new Set()
const dev = process.argv.includes('--dev')
const local = dev
  ? await (
      await import('vite')
    ).createServer({ root: base, server: { middlewareMode: true, ws: { port: port + 1 } } })
  : null
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.otf': 'font/otf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
}
function checkPosition(p) {
  const counts = [1, 2, 2, 2, 2, 2, 5]
  for (const side of ['r', 'b']) {
    const k = general(p.board, side)
    if (!palace(side, col(k), row(k))) return false
    const limit = counts.slice()
    for (const unit of p.board) if (unit && team(unit) === side && --limit[real(unit)] < 0) return false
  }
  return !checked(p, other(p.turn))
}
function validate(obj) {
  if (
    typeof obj.start !== 'string' ||
    obj.start.length > 160 ||
    !Array.isArray(obj.path) ||
    obj.path.length > 1024
  )
    throw Error()
  let pos = parseFen(obj.start)
  if (!checkPosition(pos)) throw Error()
  const initial = fen(pos)
  const path = obj.path.map((t) => {
    const m = fromUci(t)
    if (!legal(pos, m)) throw Error()
    pos = advance(pos, m)
    return uci(m)
  })
  const allowed = moves(pos)
    .map(uci)
    .filter((t) => !obj.skip?.includes(t))
  if (!allowed.length) throw Error()
  const ms = Math.min(60000, Math.max(100, Math.trunc(Number(obj.ms)) || 2000))
  const depth = Math.max(0, Math.min(60, Math.trunc(Number(obj.depth)) || 0))
  return {
    position: 'position fen ' + initial + ' - - 0 1' + (path.length ? ' moves ' + path.join(' ') : ''),
    search:
      'go movetime ' +
      ms +
      (depth ? ' depth ' + depth : '') +
      (obj.skip?.length ? ' searchmoves ' + allowed.join(' ') : ''),
    ms,
    allowed,
  }
}
function analyze(req, res, task) {
  if (!existsSync(exe) || !existsSync(resolve(cwd, 'pikafish.nnue'))) return res.writeHead(503).end()
  if (children.size >= 3) return res.writeHead(429).end()
  const child = spawn(exe, [], { cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
  children.add(child)
  const timeout = setTimeout(() => stop(), task.ms + 9000)
  let completed = false
  function stop() {
    if (completed) return
    completed = true
    clearTimeout(timeout)
    if (!res.writableEnded) res.end()
    if (child.exitCode === null) child.kill()
    children.delete(child)
  }
  child.on('error', stop)
  child.on('exit', stop)
  child.stdin.on('error', stop)
  res.on('close', stop)
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' })
  const send = (s) => {
    if (!completed) child.stdin.write(s + '\n')
  }
  const post = (data) => {
    if (!completed) res.write(JSON.stringify(data) + '\n')
  }
  createInterface({ input: child.stdout }).on('line', (s) => {
    if (s === 'uciok') {
      const threads = Math.max(1, Math.min(task.ms >= 4000 ? 8 : 4, Math.floor(availableParallelism() / 2)))
      send('setoption name Threads value ' + threads)
      send('setoption name Hash value ' + (task.ms >= 4000 ? 192 : 64))
      send('isready')
    } else if (s === 'readyok') {
      send(task.position)
      send(task.search)
    } else if (s.startsWith('info depth ') && s.includes(' pv ')) {
      const words = s.split(' '),
        read = (k) => Number(words[words.indexOf(k) + 1]) || 0
      post({
        depth: read('depth'),
        nodes: read('nodes'),
        ms: read('time'),
        score: read('cp'),
        mate: read('mate'),
        pv: words
          .slice(words.indexOf('pv') + 1)
          .filter(Boolean)
          .slice(0, 14),
      })
    } else if (s.startsWith('bestmove ')) {
      const best = s.split(' ')[1]
      if (task.allowed.includes(best)) post({ best })
      stop()
    }
  })
  send('uci')
}
const server = createServer(async (req, res) => {
  try {
    const host = req.headers.host
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(host)) return res.writeHead(403).end()
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (pathname === '/api/analysis') {
      if (
        req.method !== 'POST' ||
        (req.headers.origin && req.headers.origin !== 'http://' + host) ||
        req.headers['content-type'] !== 'application/json'
      )
        return res.writeHead(403).end()
      let text = ''
      for await (const data of req) {
        text += data
        if (text.length > 16384) return res.writeHead(413).end()
      }
      return analyze(req, res, validate(JSON.parse(text)))
    }
    if (pathname === '/api/health')
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
          game: 'yishanhe',
          family,
          native: existsSync(exe) && existsSync(resolve(cwd, 'pikafish.nnue')),
          active: children.size,
        })
      )
    if (local) return local.middlewares(req, res)
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : decodeURIComponent(pathname)))
    if (
      !file.startsWith(root + sep) ||
      !types[extname(file)] ||
      !existsSync(file) ||
      !(await stat(file)).isFile()
    )
      return res.writeHead(404).end()
    res.setHeader('Content-Type', types[extname(file)])
    res.end(await readFile(file))
  } catch {
    if (!res.headersSent) res.writeHead(400)
    res.end()
  }
})
function openTab() {
  // Invoked only by the desktop launcher. The URL is built from a numeric port.
  if (process.platform === 'win32')
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', 'http://127.0.0.1:' + port + '/'], {
      stdio: 'ignore',
      windowsHide: true,
      detached: true,
    }).unref()
}
async function reuse() {
  try {
    const s = await fetch('http://127.0.0.1:' + port + '/api/health', {
      signal: AbortSignal.timeout(700),
      redirect: 'error',
    })
    const health = await s.json()
    return health.game === 'yishanhe' && health.family === family
  } catch {
    return false
  }
}
if (autoOpen && (await reuse())) {
  openTab()
  process.exit(0)
}
if (autoOpen) {
  const initial = port
  server.on('error', async (err) => {
    if (err.code !== 'EADDRINUSE' || port >= initial + 20) throw err
    port++
    if (await reuse()) {
      openTab()
      process.exit(0)
    }
    server.listen(port, '127.0.0.1')
  })
}
if (!local && !existsSync(resolve(root, 'index.html')))
  throw Error('Run npm run build before starting the production server.')
server.on('listening', () => {
  console.log('弈山河   http://127.0.0.1:' + port + '/   ·   按 Ctrl+C 关闭本地服务')
  if (autoOpen) openTab()
})
server.listen(port, '127.0.0.1')
function close() {
  for (const c of children) c.kill()
  process.exit()
}
process.on('SIGINT', close)
process.on('SIGTERM', close)
