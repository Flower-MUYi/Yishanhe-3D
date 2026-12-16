import { search, type Batch } from './search.ts'
import { prove, verify } from './proof.ts'
import { uci } from './rules.ts'
self.onmessage = ({ data }) => {
  if (data.kind === 'proof') {
    const tree = prove(data.pos, data.plies, performance.now() + data.ms, data.move, data.prior)
    self.postMessage({ tree: tree && verify(data.pos, tree, data.prior) ? tree : undefined, done: true })
    return
  }
  const batch = data as Batch
  // Strong browser play can independently certify short mates. Keep this
  // inside the same time budget, never infer one from an evaluation score.
  if (
    batch.pos.game === 'xiangqi' &&
    batch.level >= 3 &&
    batch.pos.board.filter(Boolean).length <= 16 &&
    (batch.prior?.length ?? 0) < 200
  ) {
    const now = performance.now()
    const tree = prove(batch.pos, 3, now + Math.min(batch.budget * 0.12, 350), undefined, batch.prior)
    if (tree && batch.roots.some((m) => uci(m) === uci(tree.win)) && verify(batch.pos, tree, batch.prior)) {
      self.postMessage({ tree, done: true })
      return
    }
    batch.budget = Math.max(1, batch.budget - (performance.now() - now))
  }
  const best = search(batch, (partial) => self.postMessage({ partial }))
  self.postMessage({ best, done: true })
}
