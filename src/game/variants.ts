import type { Move, Position } from './rules.ts'

export const START = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w'

// Add an entry to register a ruleset. UI cards, setup, local replay links and
// bookmarks derive their keys from this object. The original wire protocol is
// intentionally offered only for its two supported variants.
export interface Variant {
  title: string
  short: string
  desc: string
  opening: string
  covered: boolean
  freeGuards: boolean
  // Hook for new, local modes which restrict standard legal moves.
  accept?: (position: Position, move: Move) => boolean
}
function define<V extends Record<string, Variant>>(v: V): { [K in keyof V]: Variant } {
  return v
}
export const variants = define({
  xiangqi: {
    title: '中国象棋',
    short: '象棋',
    desc: '楚河汉界，三十二子明阵交锋。',
    opening: START,
    covered: false,
    freeGuards: false,
  },
  jieqi: {
    title: '揭棋',
    short: '揭棋',
    desc: '暗子按所在位置走第一步，翻明后依真身走。明仕、明相可过河。',
    opening: START,
    covered: true,
    freeGuards: true,
  },
})
export type Game = keyof typeof variants
export const sharedWithOriginal = (game: Game) => game === 'xiangqi' || game === 'jieqi'
