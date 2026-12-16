import {
  C,
  N,
  P,
  R,
  attackers,
  col,
  face,
  fromUci,
  general,
  letters,
  make,
  other,
  row,
  targets,
  team,
  type Position,
} from './rules.ts'
import type { Frame } from './match.ts'
// Hand-authored one-move studies. Short ICCS diagrams keep the tactical point legible.
// Each theme also has a distinct spatial animation and a short original couplet.
export const studies = [
  [
    '双车错',
    '双车分守相邻两线，一车将军，一车截断退路。',
    '两道飞虹分远近，一横一纵锁重关。',
    'ke9 Kd0 Rh8 Rb4 Bc0 pg6',
    'b4b9',
    'twin',
  ],
  [
    '闷宫',
    '双士占住宫角，宫心又有己子。用马从侧面进击。',
    '深宫门闭无从退，忽听蹄声到座前。',
    'ke9 ad9 af9 ne8 Nb6 Kf0 Ba2',
    'b6c8',
    'seal',
  ],
  [
    '对面笑',
    '让本方帅占住将所在的直线，贴将的车便有了根。',
    '两岸相望河水静，一车渡尽万重山。',
    'kf9 ne9 nf8 Kf0 Rb8 Bc0',
    'b8f8',
    'gaze',
  ],
  [
    '重炮',
    '把双炮排到同一路，前炮为架，封堵也解不开将军。',
    '前声未歇云层动，又见长虹出九霄。',
    'ke9 ad9 af9 bc9 Ce5 Ch2 Kf0 Pb4',
    'h2e2',
    'echo',
  ],
  [
    '马后炮',
    '马封住两侧宫门，同时为身后的炮充当炮架。',
    '马踏中庭分两翼，一声惊破满天星。',
    'ke9 Ne7 Ch4 Kf0 Pa4 bg9',
    'h4e4',
    'rider',
  ],
  [
    '铁门栓',
    '中炮牵住宫心守子，车沉底线封住两边。',
    '中庭一线悬如发，横闩落处万门关。',
    'ke9 af9 ne8 pe6 Ce3 Ra3 Kd0 Bg0',
    'a3a9',
    'gate',
  ],
  [
    '侧面虎',
    '侧翼伏马护住底车，又能看住将的出口。',
    '谷口风低藏虎影，一声长啸动松涛。',
    'ke9 Nc7 Rb5 Kf0 pg6 Be2',
    'b5b9',
    'tiger',
  ],
  [
    '八角马',
    '马站九宫角，控制将前方的路，配合车收口。',
    '斜向九宫悬皓月，银光落尽满空寒。',
    'kf9 Nd7 Rh6 Ke0 Pa4',
    'h6h9',
    'octagon',
  ],
  [
    '钓鱼马',
    '高马从侧面钩住宫心，远车横控底线。',
    '一钩牵月浮江面，万顷澄波入网来。',
    'ke9 Ng7 Ra1 Kd0 Bg0 pi5',
    'a1a9',
    'net',
  ],
  [
    '列马车',
    '马给近身的车做根，贴住将门吃掉最后的屏障。',
    '骏足先临悬壁上，长车直抵落霞边。',
    'ke9 nf9 Ng7 Ri9 Kf0 Be2',
    'i9f9',
    'cliff',
  ],
  [
    '双将',
    '移马叫将的同时闪开炮路，两种攻击同时到达。',
    '一跃惊雷开两道，云深犹有鼓声回。',
    'ke9 ad9 af9 Ne7 pe6 Ce2 Kd0 Bc0',
    'e7g8',
    'thunder',
  ],
  [
    '夹车炮',
    '车控制将的前路，炮借底兵为架，从侧面封死底线。',
    '车停渡口无归棹，隔岸犹闻暮鼓催。',
    'kf9 Pc9 Ri8 Ca5 Ke0 Ba2',
    'a5a9',
    'clamp',
  ],
  [
    '卧槽马',
    '马进敌方底线前的三、七路，借车封住将的侧门。',
    '踏碎霜华星火起，飞蹄一点落宫墙。',
    'ke9 af9 ae8 Ne7 Rd4 Kf0 Bc0',
    'e7c8',
    'blaze',
  ],
  [
    '闷杀',
    '敌子把九宫塞满，又替对手架炮，移不开也走不脱。',
    '密锁层层门自闭，沉云一坠四山寂。',
    'ke9 ad9 rf9 ae8 nd7 nf7 Ch6 Kd0',
    'h6e6',
    'chain',
  ],
  [
    '天地炮',
    '中炮纵向牵制，底炮横向叫将，十字相交。',
    '纵贯长空横入海，两条金线合成雷。',
    'ke9 af9 ne8 pe6 Ch5 Ce2 Kd0 Ad2',
    'h5h9',
    'cross',
  ],
  [
    '困毙',
    '将虽未受攻，所有出路却都被控制，无子可动即负。',
    '不闻金鼓不扬尘，八面风停局已成。',
    'kf9 Pd8 Ke0 Bc0',
    'd8e8',
    'trigram',
  ],
  [
    '海底捞月',
    '底兵借车的保护横向逼宫，另一车封住对方的应着。',
    '一粒微光沉碧海，莲开万瓣捧明珠。',
    'ke9 re8 Re4 Rd5 Pc9 Kf0 Bg0',
    'c9d9',
    'lotus',
  ],
].map(([name, lesson, poem, diagram, move, id], index) => ({
  name,
  lesson,
  poem,
  diagram,
  move: fromUci(move),
  id,
  index,
}))
export type Study = (typeof studies)[number]
// An ordinary mate has its own staging. It isn't an eighteenth study and is
// never counted toward the seventeen training achievements.
export const genericFinish: Study = {
  id: 'generic',
  index: studies.length,
  name: '一着定局',
  diagram: 'ke9 Pd8 Pf8 Pe7 Kf0',
  move: fromUci('e7e8'),
  lesson: '致胜一着封住将帅所有退路，对方也无法通过垫子或吃子解围。',
  poem: '一子轻敲天地静，满江星月入棋枰。',
}
export const filmCatalogue = [...studies, genericFinish]
export function studyPosition(study: Study): Position {
  const board = Array(90).fill(0)
  for (const mark of study.diagram.split(' ')) {
    const t = mark[0],
      sq = mark.slice(1),
      i = fromUci(sq + sq).from
    if (board[i]) throw Error('演武棋子重叠')
    board[i] = make(t.toLowerCase() === t ? 'b' : 'r', letters.indexOf(t.toLowerCase()), i)
  }
  return { board, game: 'xiangqi', turn: 'r' }
}
export function classify(f: Frame): Study {
  const { pos: p } = f,
    b = p.board,
    s = p.turn,
    g = general(b, s),
    x = col(g),
    y = row(g)
  const focus = attackers(p, s)
  const of = (k: number) => b.flatMap((u, i) => (u && team(u) !== s && face(u) === k ? [i] : []))
  const hits = (k: number) => focus.filter((i) => face(b[i]) === k)
  const backing = (i: number, t: number) =>
    targets({ ...p, board: b.map((u, j) => (j === t ? make(s, P, j) : u)) }, i).includes(t)
  const back = (i: number) => (s === 'b' ? row(i) : 9 - row(i))
  const horse = of(N).filter((i) => back(i) <= 3),
    car = hits(R)[0],
    gun = hits(C)[0]
  const center = of(C).some((i) => col(i) === x)
  const blocked = [g - 1, g + 1, g + (s === 'b' ? 9 : -9)].filter((i) => b[i] && team(b[i]) === s).length
  if (!focus.length) return studies[15]
  if (focus.length > 1) return studies[10]
  if (hits(P).length && back(hits(P)[0]) === 0) return studies[16]
  if (gun != null) {
    const axis = (i: number) => (col(gun) === x ? col(i) === x : row(i) === y)
    const screen = b.findIndex((u, i) => u && axis(i) && i > Math.min(gun, g) && i < Math.max(gun, g))
    if (of(C).includes(screen)) return studies[3]
    if (of(N).includes(screen)) return studies[4]
    if (of(C).some((i) => i !== gun && !axis(i) && (col(i) === x || row(i) === y))) return studies[14]
    if (of(R).some((i) => back(i) < 3)) return studies[11]
    if (blocked >= 2) return studies[13]
    return studies[1]
  }
  if (car != null) {
    if (col(car) === x && col(general(b, other(s))) === x && Math.abs(row(car) - y) === 1) return studies[2]
    if (center && col(car) !== x) return studies[5]
    if (of(R).some((i) => i !== car && (Math.abs(row(i) - y) === 1 || Math.abs(col(i) - x) === 1)))
      return studies[0]
    if (horse.length) {
      if (horse.some((i) => back(i) === 2 && [3, 5].includes(col(i)))) return studies[7]
      if (horse.some((i) => backing(i, car)))
        return studies[Math.abs(col(car) - x) + Math.abs(row(car) - y) === 1 ? 9 : 6]
      if (horse.some((i) => [2, 6].includes(col(i)))) return studies[8]
      return studies[6]
    }
    if (of(C).length) return studies[11]
  }
  if (hits(N).length) {
    if (blocked >= 2 && !of(R).length) return studies[1]
    if (hits(N).some((i) => back(i) === 1 && [2, 6].includes(col(i)))) return studies[12]
    if (center) return studies[4]
    return studies[6]
  }
  if (blocked >= 2) return studies[13]
  return genericFinish
}
