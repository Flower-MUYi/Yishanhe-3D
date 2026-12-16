import { packet, restore } from './codec.ts'
import { tail, type Line } from './match.ts'
import type { Side } from './rules.ts'

// One private, local slot for an unfinished real game. Not a share URL: Jieqi
// requires the original shuffle and any captured, unrevealed identities.
type Snapshot = {
  board: ReturnType<typeof packet>
  human: Side
  opponent: 'ai' | 'pvp'
  level: number
  plies: number
}
const slot = 'ysh.resume.v1'
export type Checkpoint = Snapshot & { text: string }

export function readCheckpoint(): Checkpoint | undefined {
  try {
    const text = localStorage.getItem(slot)
    if (!text || text.length > 16000) return
    const s: Snapshot = JSON.parse(text)
    if (!s || !['ai', 'pvp'].includes(s.opponent) || !['r', 'b'].includes(s.human)) return
    if (!Number.isInteger(s.level) || s.level < 0 || s.level > 4) return
    if (!Number.isInteger(s.plies) || s.plies < 1 || s.plies > 2048) return
    if (!s.board || !['xiangqi', 'jieqi'].includes(s.board.variant) || s.board.gameOver !== false) return
    if (
      typeof s.board.isCustom !== 'boolean' ||
      typeof s.board.moves !== 'string' ||
      s.board.moves.length !== Math.ceil((s.plies * 8) / 3)
    )
      return
    return { ...s, text }
  } catch {
    // Private windows and browsers with storage disabled still support play.
  }
}

export function saveCheckpoint(
  list: Line,
  custom: boolean,
  human: Side,
  opponent: Snapshot['opponent'],
  level: number
): string {
  const snapshot: Snapshot = { board: packet(list, custom), human, opponent, level, plies: list.length - 1 }
  const text = JSON.stringify(snapshot)
  localStorage.setItem(slot, text)
  return text
}

export function restoreCheckpoint(s: Checkpoint) {
  // Replay through the ordinary rules before taking the live game off screen.
  const list = restore(s.board)
  if (list.length !== s.plies + 1 || tail(list).end) throw Error('续局校验失败')
  return list
}

export function clearCheckpoint(expected?: string) {
  // Undo/finish in a second tab must not clear a newer game's checkpoint.
  if (expected === undefined || localStorage.getItem(slot) === expected) localStorage.removeItem(slot)
}
