import {
  A,
  B,
  advance,
  down,
  real,
  fen,
  fromUci,
  legal,
  moves,
  notation,
  uci,
  START,
  type Move,
  type Position,
} from './rules.ts'
import { readOpening, type OpeningBook } from './openings.ts'
import { lookup } from './library.ts'
import { choices, mateOne, tail, keyOf, type Line } from './match.ts'
import { mask, unseen, type Report } from './search.ts'
import type { Proof } from './proof.ts'
import { publicAsset, staticSite } from './runtime.ts'
export const levels = [
  { name: '入门', desc: '认识棋路，偶有疏漏', ms: 180, depth: 1 },
  { name: '进阶', desc: '留意攻守，预判应手', ms: 350, depth: 2 },
  { name: '高手', desc: '短算战术与局部得失', ms: 600, depth: 7 },
  { name: '大师', desc: '深入推演中局变化', ms: 1800, depth: 16 },
  { name: '宗师', desc: '本机全力搜索，与支招同档', ms: 6000, depth: 0 },
]
export interface Analysis {
  source: string
  side?: Position['turn']
  depth: number
  nodes: number
  score: number
  mate?: number
  proof?: number
  covered?: { defenses: number }
  exact?: { losing: boolean; plies: number }
  certificate?: { start: Position; tree: Proof }
  pv: string[]
  samples?: number
  path?: Move[]
  root?: Position
  book?: { suggestion: string; depth: number; nodes: number }
}
type Result = { move: Move; info: Analysis }
function words(p: Position, pv: Move[]) {
  const out = []
  for (const m of pv) {
    if (!legal(p, m)) break
    out.push(notation(p, m))
    p = advance(p, m)
  }
  return out
}
function principal(tree: Proof) {
  const path = [tree.win]
  let t = tree
  while (t.branches.length) {
    const best = t.branches.reduce((a, b) => (a.proof.plies >= b.proof.plies ? a : b))
    path.push(best.reply, best.proof.win)
    t = best.proof
  }
  return path
}
let book: Promise<OpeningBook> | undefined
async function opening(list: Line, allowed: Move[], signal: AbortSignal): Promise<Result | undefined> {
  const { pos, cycle, key } = tail(list)
  if (
    pos.game !== 'xiangqi' ||
    cycle ||
    list.length > 16 ||
    fen(list[0].pos) !== START ||
    list.slice(0, -1).some((f) => f.key === key)
  )
    return
  book ??= fetch(publicAsset('openings.json'), { signal: AbortSignal.timeout(2500) })
    .then(async (r) => {
      if (!r.ok) throw Error('开局库暂不可用')
      return (await r.json()) as OpeningBook
    })
    .catch((e) => {
      book = undefined
      throw e
    })
  const data = await book
  signal.throwIfAborted()
  const row = readOpening(pos, data)
  if (!row || !allowed.some((m) => uci(m) === row.uci)) return
  return {
    move: row.move,
    info: {
      source: 'Pikafish 开局库',
      nodes: row.nodes,
      depth: row.depth,
      score: row.score,
      pv: words(pos, row.path),
      path: row.path,
    },
  }
}
function job<T>(data: unknown, signal: AbortSignal, partial?: (v: Report) => void) {
  signal.throwIfAborted()
  return new Promise<T>((resolve, reject) => {
    const worker = new Worker(new URL('./think.worker.ts', import.meta.url), { type: 'module' })
    function cleanup() {
      worker.terminate()
      signal.removeEventListener('abort', cancel)
    }
    function cancel() {
      cleanup()
      reject(new DOMException('已停止', 'AbortError'))
    }
    signal.addEventListener('abort', cancel, { once: true })
    worker.onmessage = ({ data }) => {
      if (data.done) {
        cleanup()
        resolve(data)
      } else if (data.partial) partial?.(data.partial)
    }
    worker.onerror = (e) => {
      cleanup()
      reject(Error(e.message))
    }
    worker.postMessage(data)
  })
}
// Only the bundled local server can run UCI. A static preview or a fresh
// checkout without the optional binary should not repeatedly POST to a 503.
let nativeProbe: Promise<boolean> | undefined
function nativeAvailable() {
  if (staticSite || typeof window === 'undefined') return false
  return (nativeProbe ??= fetch('/api/health', {
    signal: AbortSignal.timeout(1400),
    cache: 'no-store',
    redirect: 'error',
  })
    .then(async (res) => {
      if (!res.ok) return false
      const info = await res.json()
      return info?.game === 'yishanhe' && info.native === true
    })
    .catch(() => false))
}
async function native(
  list: Line,
  allowed: Move[],
  level: number,
  ms: number,
  signal: AbortSignal,
  progress: (a: Analysis) => void
): Promise<Result> {
  const { pos, cycle } = tail(list)
  const start = fen(list[0].pos),
    path = list.slice(1).map((f) => uci(f.last!))
  const starts = new Set(allowed.map(uci))
  const skip = moves(pos)
    .map(uci)
    .filter((t) => !starts.has(t))
  const response = await fetch('/api/analysis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ start, path, skip, ms, depth: levels[level].depth }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(ms + 11500)]),
  })
  if (!response.ok || !response.body) throw Error('本局无法使用 Pikafish')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = '',
    best = '',
    info: Analysis | undefined
  for (;;) {
    const chunk = await reader.read()
    if (chunk.done) break
    buffer += chunk.value
    const rows = buffer.split('\n')
    buffer = rows.pop()!
    for (const row of rows) {
      if (!row) continue
      const data = JSON.parse(row)
      if (data.best) best = data.best
      else {
        info = {
          source: 'Pikafish',
          depth: data.depth,
          nodes: data.nodes,
          score: data.score,
          mate: data.mate,
          pv: words(pos, data.pv.map(fromUci)),
          path: data.pv.map(fromUci),
        }
        progress(info)
      }
    }
  }
  if (!best || !info) throw Error('引擎没有给出可用着法')
  const move = fromUci(best)
  if (!legal(pos, move) || !starts.has(best)) throw Error('引擎着法与规则冲突')
  if (info.mate && info.mate > 0 && info.mate <= 4 && list.length < 200 && !cycle) {
    const cert = await job<{ tree?: Proof }>(
      {
        kind: 'proof',
        pos,
        move,
        prior: list.map((f) => f.key),
        plies: Math.min(7, info.mate * 2 + 1),
        ms: 1200,
      },
      signal
    )
    if (cert.tree) {
      info.proof = cert.tree.plies
      info.path = principal(cert.tree)
      info.pv = words(pos, info.path)
      info.certificate = { start: pos, tree: cert.tree }
    }
  }
  return { move, info }
}
export async function think(
  list: Line,
  level: number,
  strongMs: number,
  signal: AbortSignal,
  progress: (a: Analysis) => void,
  preferred?: Move,
  useBook = true
): Promise<Result> {
  const { pos } = tail(list)
  // Once both armies consist only of exposed, ordinary attackers and kings,
  // the remaining Jieqi game has exactly the standard legal move graph.
  if (pos.game === 'jieqi' && level >= 2) {
    const same = (p: Position) => !p.board.some((u) => u && (down(u) || real(u) === A || real(u) === B))
    if (same(pos)) {
      let i = list.length - 1
      while (i > 0 && same(list[i - 1].pos)) i--
      const suffix: Line = list.slice(i).map((f) => ({ ...f, pos: { ...f.pos, game: 'xiangqi' } }))
      return think(suffix, level, strongMs, signal, progress, preferred, false)
    }
  }
  let roots = choices(list)
  if (preferred) roots.sort((a, b) => Number(uci(b) === uci(preferred)) - Number(uci(a) === uci(preferred)))
  if (!roots.length) throw Error('无可用着法')
  const ms = level === 4 ? strongMs : levels[level].ms
  if (level >= 1 && pos.game === 'xiangqi') {
    const win = mateOne(pos, roots)
    if (win)
      return {
        move: win,
        info: {
          source: '规则验证',
          proof: 1,
          nodes: roots.length,
          depth: 1,
          score: 0,
          pv: [notation(pos, win)],
          path: [win],
        },
      }
  }
  if (level === 4 && pos.game === 'xiangqi') {
    try {
      const result = await lookup(list, roots, signal)
      if (result.result) return result.result
      roots = result.roots
    } catch (e) {
      if (signal.aborted) throw e
      console.warn('残局库不可用，改用搜索', e)
    }
  }
  let prepared: Result | undefined
  if (useBook && level >= 3 && pos.game === 'xiangqi') {
    try {
      prepared = await opening(list, roots, signal)
      if (prepared) {
        const info = prepared.info
        // Never shorten an extended grandmaster search to a shallow book hit.
        if (staticSite || (level === 3 ? info.depth >= 16 : info.nodes >= ms * 3880)) return prepared
      }
    } catch (e) {
      if (signal.aborted) throw e
      console.warn('开局库不可用，改用搜索', e)
    }
  }
  const canRun = !staticSite && level >= 2 && pos.game === 'xiangqi' && (await nativeAvailable())
  signal.throwIfAborted()
  if (prepared && !canRun) return prepared
  if (!staticSite && canRun) {
    try {
      const result = await native(list, roots, level, ms, signal, progress)
      if (prepared)
        result.info.book = {
          suggestion: prepared.info.pv[0],
          depth: prepared.info.depth,
          nodes: prepared.info.nodes,
        }
      return result
    } catch (e) {
      if (signal.aborted) throw e
      if (prepared) return prepared
      console.warn('启动浏览器搜索', e)
    }
  }
  const masked = mask(pos)
  const transform = (v: Report): Analysis => ({
    source: v.proof
      ? '揭棋应手核验'
      : pos.game === 'jieqi'
        ? v.samples
          ? '揭棋采样'
          : '揭棋明子搜索'
        : level >= 2
          ? canRun
            ? '浏览器备用'
            : '浏览器搜索'
          : '本地搜索',
    proof: v.proof?.plies,
    covered: v.proof ? { defenses: v.proof.defenses } : undefined,
    depth: v.depth,
    nodes: v.nodes,
    score: v.score,
    pv: words(masked, v.samples ? v.pv.slice(0, 1) : v.pv),
    samples: v.samples,
    path: pos.board.some(down) || v.proof ? undefined : v.pv,
  })
  const { best, tree } = await job<{ best?: Report; tree?: Proof }>(
    {
      pos: masked,
      roots,
      budget: ms,
      level,
      prior: list.map((f) => (pos.game === 'jieqi' ? keyOf(mask(f.pos)) : f.key)),
      pool: unseen(
        pos,
        list.flatMap((f) => (f.captured ? [f.captured] : []))
      ),
    },
    signal,
    (v) => progress(transform(v))
  )
  if (tree && roots.some((m) => uci(m) === uci(tree.win))) {
    const path = principal(tree)
    return {
      move: tree.win,
      info: {
        source: '浏览器应手核验',
        proof: tree.plies,
        depth: tree.plies,
        certificate: { start: pos, tree },
        nodes: 1 + 2 * tree.branches.length,
        score: 0,
        path,
        pv: words(pos, path),
      },
    }
  }
  if (!best || !legal(pos, best.move)) throw Error('搜索结果已失效')
  return { move: best.move, info: transform(best) }
}
