import { advance, checked, legal, mobile, moves, uci, type Move, type Position } from './rules.ts'
import { keyOf } from './match.ts'
// An AND / OR certificate: for our side it is enough to find a winning move.
// Every legal reply must then have a winning continuation. Repeats and budget
// exhaustion give "unknown", never a claimed win. Only for open-information play.
export interface Proof {
  win: Move
  plies: number
  branches: { reply: Move; proof: Proof }[]
}
export function prove(
  p: Position,
  plies: number,
  deadline: number,
  preferred?: Move,
  prior: string[] = []
): Proof | undefined {
  if (p.game !== 'xiangqi' || plies < 1 || performance.now() > deadline) return
  const seen = new Set(prior)
  seen.add(keyOf(p))
  const search = (pos: Position, remaining: number, root?: Move): Proof | undefined => {
    if (performance.now() > deadline) return
    const options = root ? (legal(pos, root) ? [root] : []) : moves(pos)
    const branches = options
      .map((win) => {
        const next = advance(pos, win)
        return { win, next, check: checked(next), key: keyOf(next) }
      })
      .filter((b) => !seen.has(b.key))
    branches.sort((a, b) => Number(b.check) - Number(a.check))
    for (const { win, next } of branches) {
      if (!mobile(next)) return { win, plies: 1, branches: [] }
    }
    if (remaining < 3) return
    for (const { win, next, key } of branches) {
      if (performance.now() > deadline) return
      seen.add(key)
      const tree: Proof['branches'] = []
      let ok = true,
        longest = 0
      for (const reply of moves(next)) {
        const position = advance(next, reply),
          after = keyOf(position)
        if (seen.has(after)) {
          ok = false
          break
        }
        seen.add(after)
        const sub = search(position, remaining - 2)
        seen.delete(after)
        if (!sub) {
          ok = false
          break
        }
        tree.push({ reply, proof: sub })
        longest = Math.max(longest, sub.plies)
      }
      seen.delete(key)
      if (ok) return { win, plies: longest + 2, branches: tree }
    }
  }
  return search(p, plies, preferred)
}
// Independently rebuild the legal reply sets. Reject even a second occurrence
// of an earlier position, so a proof cannot depend on a repetition ruling.
export function verify(pos: Position, tree: Proof, prior: string[] = []): boolean {
  function visit(p: Position, t: Proof, path: Set<string>): boolean {
    if (p.game !== 'xiangqi' || !legal(p, t.win)) return false
    const q = advance(p, t.win),
      key = keyOf(q)
    if (path.has(key)) return false
    const all = moves(q)
    if (!all.length) return !t.branches.length && t.plies === 1
    if (t.branches.length !== all.length || t.plies < 3) return false
    const responses = new Map(t.branches.map((b) => [uci(b.reply), b.proof]))
    let longest = 0
    for (const reply of all) {
      const defense = advance(q, reply),
        k = keyOf(defense),
        next = responses.get(uci(reply))
      if (!next || path.has(k) || next.plies > t.plies - 2) return false
      if (!visit(defense, next, new Set([...path, key, k]))) return false
      longest = Math.max(longest, next.plies)
    }
    return longest + 2 === t.plies
  }
  return visit(pos, tree, new Set([...prior, keyOf(pos)]))
}
