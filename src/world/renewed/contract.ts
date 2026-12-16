/** A miniature faces +Z. seek() is a pure pose lookup, including after a backwards seek. */
export type Passage = {
  seek(t: number): void
  /** Optical centre in world units. */
  focus: readonly [number, number, number]
  /** Full stage width in world units. */
  girth: number
  /** Camera elevation above horizontal and the signed offset from the front view, in radians. */
  rise: number
  roll: number
  /** Reflected accent light and matching colour in the cyclorama. */
  color: string
  /** Two cues on either side of .4. The last must occur before .95. */
  beats: readonly [number, number, number, number]
  /** Pitched resonances, in Hz, one per cue. */
  score: readonly [number, number, number, number]
}

export type Family = 'rank' | 'cannon' | 'knight' | 'still'

export type PassageSound = (phase: number, score: Passage['score'], family: Family) => void

/** The usable interval between the live caption and controls, in canvas coordinates. */
export type FilmWindow = { top: number; bottom: number }
