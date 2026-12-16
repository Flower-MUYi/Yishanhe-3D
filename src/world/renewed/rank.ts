import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
} from 'three'
import type { Passage } from './contract'

/**
 * Four mechanical miniatures. Empty files can be foreshortened (especially
 * the run-up), but neighbours in the palace, screens and horse legs are
 * laid out separately. Vermilion = check, turquoise = control or restraint.
 * This is a local relief, not a second copy of the entire position.
 */
type Point = readonly [number, number]
type XYZ = readonly [number, number, number]
type Update = (t: number) => void
type Glyph = '車' | '将' | '帅' | '炮' | '马' | '兵' | '卒' | '士' | '仕'
const tau = Math.PI * 2
const ink = 0x14202a, night = 0x1c3036, jade = 0x246466, patina = 0x468481
const brass = 0xb27942, gilt = 0xe3b970, light = 0xffdfa0
const cinnabar = 0xbd3725, scarlet = 0xeb5133, sky = 0x6ce9cc, pearl = 0xfceac6
const mix = (a: number, b: number, k: number) => a + (b - a) * k
function cue(t: number, a: number, b: number) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
const bell = (k: number) => Math.sin(Math.PI * k)
const colors = new Map<number, Color>()
const circle = (x: number, z: number, r: number, a: number): Point =>
  [x + r * Math.cos(a), z + r * Math.sin(a)]

/** Batch a rigid assembly into one flat-shaded mesh. All detail, including
 * the calligraphy, is relief: no font, DOM, image or canvas dependencies. */
class Relief {
  private readonly pos: number[] = []
  private readonly tint: number[] = []
  tri(a: XYZ, b: XYZ, c: XYZ, hue: number) {
    let co = colors.get(hue)
    if (!co) { co = new Color(hue); colors.set(hue, co) }
    this.pos.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) this.tint.push(co.r, co.g, co.b)
  }
  // Convex outline in positive XZ winding. The top may draw in or flare.
  prism(outline: Point[], y: number, height: number, hue: number, ratio = 1) {
    const n = outline.length
    const cx = outline.reduce((s, p) => s + p[0] / n, 0)
    const cz = outline.reduce((s, p) => s + p[1] / n, 0)
    const lo: XYZ[] = outline.map(([x, z]) => [x, y, z])
    const hi: XYZ[] = outline.map(([x, z]) => [mix(cx, x, ratio), y + height, mix(cz, z, ratio)])
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      this.tri(lo[i]!, hi[i]!, hi[j]!, hue)
      this.tri(lo[i]!, hi[j]!, lo[j]!, hue)
      if (i && j) {
        this.tri(hi[0]!, hi[j]!, hi[i]!, hue)
        this.tri(lo[0]!, lo[i]!, lo[j]!, hue)
      }
    }
  }
  block(x: number, z: number, y: number, w: number, d: number, h: number, hue: number, ratio = 1) {
    const l = w / 2, k = d / 2
    this.prism([[x-l,z-k],[x+l,z-k],[x+l,z+k],[x-l,z+k]], y, h, hue, ratio)
  }
  round(x: number, z: number, y: number, r: number, h: number, hue: number, n = 32, ratio = 1) {
    this.prism(Array.from({ length: n }, (_, i) => circle(x, z, r, tau * i / n)), y, h, hue, ratio)
  }
  line([x, z]: Point, [u, v]: Point, y: number, width: number, h: number, hue: number) {
    const k = width / (2 * Math.hypot(u - x, v - z))
    const a = (v-z)*k, b = (x-u)*k
    this.prism([[x+a,z+b],[u+a,v+b],[u-a,v-b],[x-a,z-b]], y, h, hue)
  }
  ring(x: number, z: number, y: number, r: number, w: number, hue: number, a = 0, b = tau) {
    const n = Math.ceil((b - a) * (r > .5 ? 12 : 6))
    const pt = (i: number, radius: number): XYZ => {
      const [u, v] = circle(x, z, radius, mix(a, b, i/n))
      return [u, y, v]
    }
    for (let i = 0; i < n; i++) {
      const p = pt(i, r), q = pt(i+1, r), s = pt(i, r-w), t = pt(i+1, r-w)
      this.tri(p, s, q, hue)
      this.tri(q, s, t, hue)
    }
  }
  // The departing piece uncovers a brass chevron in its original seat.
  origin([x,z]: Point, y: number, left = false) {
    this.ring(x,z,y,.179,.012,brass)
    const a: Point = left ? [x-.085,z] : [x,z-.085]
    for(const d of [-1,1]) {
      const c: Point = left ? [x+.055,z+d*.094] : [x+d*.094,z+.055]
      this.line(a,c,y,.036,.002,gilt)
    }
  }
  mesh() {
    const geom = new BufferGeometry()
    geom.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    geom.setAttribute('color', new Float32BufferAttribute(this.tint, 3))
    geom.computeVertexNormals()
    const mesh = new Mesh(geom, new MeshStandardMaterial({
      vertexColors: true, metalness: .19, roughness: .48,
    }))
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

// Seal cuts on a nominal 10×10 field. Intentional angular ends read even
// when the outside diameter of a counter is only ~35 screen pixels.
const cuts: Record<Glyph, string> = {
  車: '1191 2373772723 2575 0999 5059',
  将: '2029 0113 0615 5143 51815434 4253 3595 737969 4657',
  帅: '0206 202619 4393 4347 9397 6069',
  炮: '202509 0104 4224 2648 6043 51919787 53737555 5358699988',
  马: '117175 2225958969 0767',
  兵: '8122 2226 2393 6366 0696 3719 6789',
  卒: '4041 0292 2305 2345 7355 7395 0696 5559',
  士: '0292 5058 1888',
  仕: '3004 2229 4393 6069 4989',
}
function carve(b: Relief, glyph: Glyph, r: number, hue: number) {
  const s = r * .115
  for (const path of cuts[glyph].split(' ')) {
    const p = (i: number): Point => [(Number(path[i])-4.5)*s, (Number(path[i+1])-4.5)*s]
    for (let i = 2; i < path.length; i += 2) {
      const [x,z]=p(i-2), [u,v]=p(i)
      const dx=u-x, dz=v-z, unit=s/Math.hypot(dx,dz)
      const a=(i===2 ? .036 : .42)*unit
      const c=(i+2===path.length ? .036 : .42)*unit
      b.line([x-a*dx,z-a*dz], [u+c*dx,v+c*dz], .186, .94*s, .012, hue)
    }
  }
}

class Theatre {
  private readonly updates: Update[] = []
  private readonly root: Group
  constructor(root: Group) { this.root = root }
  build(name: string, draw: (b: Relief) => void) {
    const b = new Relief()
    draw(b)
    const g = new Group()
    g.name = name
    g.add(b.mesh())
    this.root.add(g)
    return g
  }
  at(update: Update) { this.updates.push(update) }
  finish(details: Omit<Passage, 'seek'>): Passage {
    const seek = (t: number) => { for (const update of this.updates) update(t) }
    seek(0)
    return { ...details, seek }
  }
  piece(square: string, glyph: Glyph, [x,z]: Point, y: number, r: number, enemy = false) {
    const inverted = this.root.userData['defeated'] === 'r'
    const red = enemy === inverted
    const flip: Partial<Record<Glyph, Glyph>> = { 将: '帅', 兵: '卒', 卒: '兵', 士: '仕' }
    const mark = inverted ? (flip[glyph] ?? glyph) : glyph
    const king = glyph === '将'
    const g = this.build(glyph + ':' + square, b => {
      b.round(0, 0, 0, r*.84, .057, ink, 32, 1.18)
      b.round(0, 0, .057, r, .022, gilt)
      b.round(0, 0, .079, r, .070, red ? cinnabar : night)
      b.round(0, 0, .149, r, .028, king ? light : brass, 32, .95)
      b.round(0, 0, .177, r*.91, .009, red ? pearl : ink)
      b.ring(0, 0, .188, r*.85, .012, red ? cinnabar : gilt)
      carve(b, mark, r, red ? 0x8b180e : pearl)
      if (king) for (let i=0;i<8;i++) {
        const p = circle(0,0,r*.959,i*tau/8)
        b.round(p[0],p[1],.171,.017,.017,light,6)
      }
    })
    g.position.set(x,y,z)
    if (square) g.userData['square'] = square
    else g.userData['captured'] = true
    return g
  }
  // Extend an enamelled rail from its source. Its arrowheads are forged
  // into it, not particles whose positions depend on the playback speed.
  rail(a: Point, b: Point, y: number, t0: number, t1: number, hue: number, w=.106) {
    const len = Math.hypot(b[0]-a[0],b[1]-a[1])
    const g = this.build('inlaid rail', m => {
      m.block(len/2,0,0,len,w*1.38,.032,brass)
      m.block(len/2,0,.032,len,w,.021,hue)
      for (let i=.36; i<len-.1; i+=.49) {
        m.prism([[i,-w*.63],[i+w*.87,0],[i,w*.63]], .053,.008,light)
      }
    })
    g.position.set(a[0],y,a[1])
    g.rotation.y = -Math.atan2(b[1]-a[1],b[0]-a[0])
    this.at(t => { const k = cue(t,t0,t1); g.visible = k>0; g.scale.x = Math.max(.001,k) })
  }
  stop([x,z]: Point, y: number, t0: number, hue: number, r=.172) {
    const g = this.build('sealed exit', m => {
      m.round(0,0,0,r,.037,ink,12,.91)
      m.ring(0,0,.039,r*.91,.016,gilt)
      const s = r*.48
      for (const a of [-1,1]) m.line([-s,-s*a],[s,s*a],.04,r*.32,.026,hue)
    })
    g.position.set(x,y,z)
    this.at(t => {
      const k = cue(t,t0,t0+.076)
      g.visible = k>0
      g.rotation.y = (1-k)*1.14
      g.scale.setScalar(Math.max(.001,k+.21*bell(k)))
    })
  }
  run(g: Group, a: Point, b: Point, t0: number, t1: number, lift: number) {
    const y = g.position.y
    this.at(t => {
      const k = cue(t,t0,t1)
      g.position.set(mix(a[0],b[0],k), y+lift*bell(k), mix(a[1],b[1],k))
      g.rotation.z = -.13*bell(k*2)
    })
  }
  strike(king: Group, t0: number) {
    const { x,y,z } = king.position
    const crest = this.build('quatrefoil', b => {
      for (let j=0;j<4;j++) {
        const a = j*tau/4
        b.ring(0,0,.024,.425,.036,scarlet,a+.13,a+1.42)
        b.ring(0,0,.026,.466,.012,gilt,a+.30,a+1.25)
      }
    })
    crest.position.set(x,y,z)
    this.at(t => {
      const hit = cue(t,t0,t0+.16)
      king.rotation.z = -.24*bell(hit)
      king.position.y = y+.072*bell(hit)
      crest.visible = hit>0
      crest.scale.setScalar(1+.27*(1-hit))
      crest.rotation.y = (1-hit)*1.37
    })
  }
}

// A short sliding bed with a double-bevel brass edge.
function bed(b: Relief, a: Point, z: Point, y: number, w: number, hue = night) {
  b.line(a,z,y-.147,w,.066,ink)
  b.line(a,z,y-.081,w*.994,.03,brass)
  b.line(a,z,y-.051,w*.946,.051,hue)
}

/** 双车错 · 错金双梭
 * Two shuttles throw in opposite directions on adjacent ranks. The h8
 * chariot never moves; only b4 goes to b9. The reeds change sheds between. */
function twin(s: Theatre) {
  const home: Point = [-1.87, 1.52], b9: Point = [-1.87,-.96]
  const h8: Point = [1.87,.25], e9: Point = [0,-.96]
  s.build('lacquer loom', b => {
    bed(b,[-2.28,-.96],[2.28,-.96],.27,.77)
    bed(b,[-2.28,.25],[2.28,.25],.27,.77)
    bed(b,home,b9,.193,.59,jade)
    b.round(...home,.025,.385,.174,jade,16,.95)
    b.ring(...home,.200,.325,.022,gilt)
    b.round(...home,.199,.266,.142,night,16,.86)
    b.origin(home,.342)
    for(const p of [b9,h8,e9]) b.round(...p,.27,.285,.073,ink,20,.94)
    for (const x of [-2.24,2.24]) {
      b.block(x,-.06,.004,.21,2.8,.29,ink)
      b.block(x,-.06,.294,.212,2.8,.044,brass)
      b.block(x,-.06,.338,.164,2.7,.062,cinnabar)
      for(const z of [-1.34,1.22]) {
        b.round(x,z,.38,.146,.11,brass,8,.72)
        b.round(x,z,.49,.083,.068,gilt,8,.76)
      }
    }
    // The cloth beam and the woven gold picked out on the hanging border.
    b.block(.26,1.19,.01,3.66,.29,.175,ink)
    b.block(.26,1.19,.185,3.66,.196,.048,brass)
    for(let i=-6;i<=8;i++) {
      const x = i*.222
      const long = .12*(1+Math.cos(i*2.1))
      b.block(x,1.10,.111,.216,.86,.049,i%2 ? jade : patina)
      for(const a of [-1,1]) {
        b.line([x,.96],[x+.105*a,.835],.162,.035,.013,gilt)
        b.line([x,1.31],[x+.105*a,1.43],.162,.022,.013,light)
        b.block(x+a*.042,1.54+long/2,.072,.042,.18+long,.032,brass)
      }
    }
    for(const z of [-.96,.25]) for(const d of [-1,1]) {
      b.block(0,z+.288*d,.271,4.29,.012,.009,gilt)
      for(let i=-2;i<3;i++) b.block(i*.622,z+.283*d,.273,.018,.102,.009,brass)
    }
  })
  for (const odd of [0,1]) {
    const warp = s.build('warp', b => {
      for (let i=0; i<18; i++) {
        const x = -1.44+i*.18+odd*.09
        b.block(x,-.35,0,.04,.69,.032,odd ? brass : jade)
        b.block(x,-.35,.032,.012,.69,.007,odd ? light : sky)
      }
    })
    s.at(t => {
      const k = cue(t,.15,.32) - cue(t,.5,.69)
      warp.position.y = .155 + (odd ? k : 1-k)*.08
    })
  }
  const reed = s.build('reed', b => {
    b.block(.18,0,0,3.25,.092,.127,brass)
    b.block(.18,0,.127,3.25,.039,.017,gilt)
    for(let i=-7;i<10;i++) b.block(.176*i,0,.134,.04,.086,.016,jade)
  })
  s.at(t => { reed.position.set(0,.222,-.36+.123*bell(cue(t,.08,.33))-.123*bell(cue(t,.50,.73))) })
  function shuttle(z: number, from: number, to: number, hue: number, t0: number, t1: number) {
    const body = s.build('shuttle', b => {
      b.prism([[-.38,0],[-.13,-.128],[.13,-.128],[.38,0],[.13,.128],[-.13,.128]],0,.079,gilt,.84)
      b.block(0,0,.079,.284,.141,.059,hue,.77)
      b.block(0,0,.138,.124,.048,.024,light)
    })
    s.at(t => {
      const k=cue(t,t0,t1)
      body.position.set(mix(from,to,k),.338,z)
      body.scale.setScalar(Math.max(.001,bell(k)))
      body.visible = k>0 && k<1
    })
    s.rail([from,z],[to,z],.277,t0,t1,hue,.124)
  }
  s.piece('h8','車',h8,.345,.327)
  const king = s.piece('e9','将',e9,.345,.354,true)
  const rook = s.piece('b9','車',home,.345,.327)
  s.rail(home,b9,.21,.233,.475,scarlet,.063)
  s.run(rook,home,b9,.215,.49,.197)
  shuttle(.25,1.87,-2.08,sky,.052,.309)
  s.stop([0,.25],.34,.186,sky,.203)
  shuttle(-.96,-1.87,2.08,scarlet,.482,.745)
  s.stop([-.636,-.96],.34,.572,scarlet)
  s.stop([.636,-.96],.34,.658,scarlet)
  s.strike(king,.611)
  return s.finish({
    focus:[0,.35,.03], girth:5.52, rise:1.02, roll:-.18, color:'#325e66',
    beats:[.083,.271,.488,.651], score:[330,494,392,196],
  })
}

/** 铁门栓 · 玉关落闩
 * The e3 cannon has TWO obstructions (e6, e8), not a check. The catches
 * fasten to both. Moving the horse away would leave a single screen, so
 * it cannot safely interpose. f9 is already filled by the king's own guard. */
function gate(s: Theatre) {
  const x=.52, z=-1.25
  const a3: Point = [-1.78,1.53], a9: Point = [-1.78,z], e9: Point = [x,z]
  s.build('pass walls', b => {
    bed(b,[-2.15,z],[2.15,z],.267,.85,0x63372b)
    bed(b,[x,1.90],[x,-.79],.241,.945)
    bed(b,a3,a9,.222,.526,jade)
    for (const sign of [-1,1]) {
      b.block(x+sign*.436,.57,.242,.032,2.63,.044,gilt)
      b.block(-1.78+sign*.23,.31,.223,.027,2.49,.028,brass)
      for(let i=0;i<8;i++) b.block(-1.78+sign*.17,-.69+i*.284,.223,.109,.013,.029,brass)
    }
    b.round(...a3,.003,.398,.237,ink,12,.978)
    b.ring(...a3,.245,.316,.025,gilt)
    b.round(...a3,.24,.249,.102,night,16)
    b.origin(a3,.3425)
    for(const v of [.615,-.314]) b.round(x,v,.241,.232,.068,ink,16)
    for (const a of [-1,1]) for (const bushing of [-1,1]) {
      const u=-.71+a*.36, v=z+bushing*.297
      b.round(u,v,.267,.046,.492,brass,8)
      b.round(u,v,.76,.061,.042,light,8,.68)
    }
    b.round(x,1.56,.24,.517,.062,brass,12,.966)
    b.round(x,1.56,.302,.461,.035,jade,12)
    // Masonry parapets at the end of the lane. Empty merlons between
    // the watchtowers give a clear view of the pieces and sliding latch.
    b.block(0,-1.686,0,4,.193,.369,ink)
    b.block(0,-1.686,.369,4,.194,.04,brass)
    for(let i=-6;i<=6;i++) {
      b.block(i*.235,-1.686,.409,.151,.202,.132,jade)
      b.block(i*.235,-1.686,.541,.156,.206,.022,patina)
    }
    // The short broken connection beyond e8 is deliberately NOT an attack rail.
    for(const u of [-.79,-.715]) b.block(x,u,.272,.039,.046,.016,brass)
    for(const c of [-1.78,x,1.34]) b.round(c,z,.269,.367,.058,night,16)
  })
  for(const side of [-1,1]) {
    const tower = s.build('watchtower', b => {
      b.block(0,0,0,.5,.42,.65,night,.84)
      b.block(0,0,.65,.486,.435,.044,gilt)
      for (const i of [-1,1]) {
        b.block(i*.16,.13,.694,.064,.065,.25,cinnabar)
        b.block(i*.16,-.13,.694,.064,.065,.25,cinnabar)
      }
      b.block(0,0,.944,.56,.453,.058,brass)
      b.block(0,0,1.002,.744,.556,.182,jade,.355)
      b.block(0,0,1.184,.46,.066,.074,gilt)
      for (const i of [-1,1]) for(const j of [-1,1]) {
        b.block(i*.324,j*.227,1.002,.128,.117,.051,patina)
        b.round(i*.369,j*.26,1.053,.05,.089,brass,6,.19)
      }
    })
    tower.scale.set(.747,.933,.735)
    s.at(t => { tower.position.set(side*1.676,.016+.046*bell(cue(t,.642,.78)),-1.725) })
    const jaw = s.build('latch keeper', b => {
      b.block(0,0,0,.16,.628,.112,brass)
      b.block(0,0,.112,.085,.543,.033,gilt)
      for(const j of [-1,1]) b.round(0,j*.207,.145,.055,.02,jade,8)
    })
    s.at(t => {
      const k=cue(t,.57,.727)
      jaw.position.set(-.71+.36*side,.362+.31*(1-k)+.047*bell(cue(t,.727,.8)),z)
    })
  }
  s.piece('e3','炮',[x,1.56],.347,.327)
  const king = s.piece('e9','将',e9,.345,.358,true)
  s.piece('f9','士',[1.34,z],.345,.28,true)
  const screens = [[.615,'卒','e6',.11],[-.314,'马','e8',.234]] as const
  for (const [v,mark,sq,start] of screens) {
    s.piece(sq,mark,[x,v],.312,.282,true)
    s.rail([x,v+.935],[x,v],.249,start-.082,start+.047,sky,.085)
    for(const side of [-1,1]) {
      const lock=s.build('screen catch', b => {
        const a=side===1 ? -1.24 : Math.PI-1.24
        b.ring(0,0,.073,.383,.075,gilt,a,a+2.48)
        b.ring(0,0,.075,.369,.041,sky,a+.046,a+2.434)
        b.block(.388*side,0,0,.142,.139,.076,brass,.79)
        b.round(.39*side,0,.076,.045,.033,sky,8)
      })
      s.at(t => {
        const k=cue(t,start,start+.101)
        lock.visible = k>0
        lock.position.set(x+side*(1-k)*.374,.294-.117*(1-k),v)
      })
    }
  }
  const rook = s.piece('a9','車',a3,.345,.317)
  s.run(rook,a3,a9,.249,.472,.175)
  s.rail(a3,a9,.229,.257,.47,scarlet,.064)
  const bolt = s.build('vermilion bolt', b => {
    b.block(1.781,0,0,3.562,.271,.055,cinnabar)
    b.block(1.781,0,.055,3.562,.134,.012,scarlet)
    for(const side of [-1,1]) b.block(1.781,side*.118,.056,3.562,.025,.018,gilt)
    b.prism([[3.42,-.168],[3.68,0],[3.42,.168]],.039,.038,gilt)
  })
  s.at(t => {
    const k=cue(t,.461,.68)
    bolt.visible = k>0
    bolt.position.set(-1.84,.271,z)
    bolt.scale.x = Math.max(.001,k)
  })
  s.stop([-.145,z],.349,.55,scarlet,.154)
  s.strike(king,.592)
  return s.finish({
    focus:[-.05,.41,-.025], girth:5.58, rise:1.074, roll:.141, color:'#714633',
    beats:[.132,.289,.469,.703], score:[247,330,196,123],
  })
}

/** 夹车炮 · 过桥连璧
 * A pearl carries the check over the c9 soldier. The curved route is
 * physically elevated; the c9 counter remains in plain sight below it.
 * Across the water, i8's straight rail denies the eastern king f8. */
function clamp(s: Theatre) {
  const a5: Point = [-2.01,1.24], a9: Point = [-2.01,-.865]
  const f9: Point = [.73,-.865], i8: Point = [2.07,.31]
  const c9: Point = [-.914,-.865]
  s.build('jade pool', b => {
    bed(b,a5,a9,.222,.523,jade)
    bed(b,[-2.075,-.865],[.73,-.865],.249,.52)
    bed(b,[-.665,.31],[2.09,.31],.25,.523,jade)
    // A rippled pool recessed under the two causeways.
    b.round(.07,.01,-.085,1.83,.141,ink,56,.981)
    b.ring(.07,.01,.059,1.788,.048,gilt)
    b.ring(.07,.01,.06,1.722,.021,jade)
    for (let i=0;i<8;i++) {
      const r=.45+i*.145
      b.ring(.16,.05,.061,r,.014,i%3 ? patina : brass,.32+i*.076,2.95-i*.054)
      b.ring(.16,.05,.061,r,.014,patina,3.16+i*.03,6.15-i*.09)
    }
    for (const p of [a5,a9,c9,f9,i8]) {
      b.round(...p,.022,.426,.207,night,20,.895)
      b.round(...p,.229,.405,.032,brass)
      b.round(...p,.261,.384,.037,jade)
      b.ring(...p,.301,.36,.022,gilt)
      b.round(...p,.298,.227,.031,ink,20)
    }
    b.origin(a5,.3295)
    // Tiny, low bridge piers frame the screen rather than hiding it.
    for (const p of [a9,c9,f9]) for(const j of [-1,1]) {
      b.round(p[0],p[1]+j*.406,.098,.086,.219,brass,8,.742)
      b.round(p[0],p[1]+j*.406,.317,.067,.048,gilt,8)
    }
  })
  for(const side of [-1,1]) {
    const crescent = s.build('paired jade',b => {
      const a=side===1 ? -.20 : Math.PI-.20
      for (let i=0;i<24;i++) {
        const u=a+i*.115, v=u+.114
        const inner=.848+.071*Math.cos(i*.274)
        b.prism([circle(0,0,1,u),circle(0,0,1,v),circle(0,0,inner,v),circle(0,0,inner,u)],.015,.077,jade)
        b.ring(0,0,.094,.98,.014,gilt,u,v)
        b.ring(0,0,.095,inner+.028,.013,patina,u,v)
      }
      for(const u of [a+.03,a+2.724]) {
        const p=circle(0,0,.96,u)
        b.round(...p,.01,.13,.097,brass,20)
        b.round(...p,.107,.089,.029,sky,16,.64)
      }
    })
    s.at(t => {
      const k = cue(t,.55,.791)
      crescent.position.set(.056,.064,.006)
      crescent.scale.set(1.524,.96,1.524)
      crescent.rotation.y = -.31+side*(1-k)*.721
    })
  }
  const king = s.piece('f9','将',f9,.331,.342,true)
  s.piece('c9','兵',c9,.331,.279)
  s.piece('i8','車',i8,.331,.31)
  const cannon = s.piece('a9','炮',a5,.331,.324)
  s.rail(i8,[-.64,.31],.26,.049,.281,sky,.121)
  s.stop([.73,.31],.321,.155,sky,.19)
  s.run(cannon,a5,a9,.219,.441,.227)
  s.rail(a5,a9,.223,.226,.446,scarlet,.058)
  const arc = (u: number): XYZ => [mix(a9[0]+.298,f9[0]-.318,u),.483+1.135*bell(u),a9[1]]
  const sections=56
  const arch=s.build('flying bridge', b => {
    for(let i=0;i<sections;i++) {
      const [x,y,z]=arc(i/sections), [u,v]=arc((i+1)/sections)
      // A pair of thin brass edges and a fluted red spine, top and sides.
      for(let j=-1;j<=1;j++) {
        const k = j*.061
        const w = j===0 ? .052 : .011
        const p: XYZ=[x,y,z+k-w], q: XYZ=[x,y,z+k+w]
        const r: XYZ=[u,v,z+k-w], l: XYZ=[u,v,z+k+w]
        const hue = j===0 ? scarlet : light
        b.tri(p,q,l,hue); b.tri(p,l,r,hue)
        b.tri(p,r,[u,v-.064,z+k-w],brass); b.tri(p,[u,v-.064,z+k-w],[x,y-.064,z+k-w],brass)
        b.tri(q,[x,y-.064,z+k+w],l,cinnabar); b.tri(l,[x,y-.064,z+k+w],[u,v-.064,z+k+w],cinnabar)
      }
    }
  })
  const bridge = (arch.children[0] as Mesh).geometry
  const perSection=bridge.getAttribute('position').count/sections
  const bead=s.build('flying pearl',b => {
    b.round(0,0,-.103,.021,.09,brass,18,5)
    b.round(0,0,-.013,.105,.056,gilt,18,.91)
    b.round(0,0,.043,.096,.052,light,18,.43)
    b.round(0,0,.095,.041,.012,pearl,18,.51)
  })
  s.at(t=>{
    const k=cue(t,.443,.745)
    bead.visible=k>0 && k<1
    bead.position.set(...arc(k))
    bead.scale.setScalar(.52+.68*bell(k))
    bridge.setDrawRange(0,Math.round(sections*k)*perSection)
    arch.visible=k>0
  })
  s.stop([.102,-.865],.318,.61,scarlet,.164)
  s.strike(king,.729)
  return s.finish({
    focus:[-.02,.402,-.055],girth:5.526,rise:.964,roll:-.111,color:'#26696c',
    beats:[.068,.226,.548,.744],score:[294,440,659,330],
  })
}

/** 列马车 · 悬阁换柱
 * The two bent cantilevers show the *different legs* of g7's moves:
 * f7 to e8 denies retreat, g8 to f9 protects the checking rook. The old
 * black horse at f9 is taken into its socket before i9 takes its place.
 */
function cliff(s: Theatre) {
  const e9: Point=[-1.29,-.818], f9: Point=[-.458,-.818], i9: Point=[1.986,-.818]
  const g7: Point=[.358,1.258], f7: Point=[-.458,1.258]
  const e8: Point=[-1.29,.22], g8: Point=[.358,.22]
  s.build('hanging gallery', b => {
    const stacks = [[e9,.508],[g7,.49],[i9,.461],[e8,.376]] as const
    for (const [p,r] of stacks) {
      const [x,z]=p
      b.round(x,z,-.072,r*.53,.511,night,7,1.7)
      for (let j=0;j<7;j++) {
        const a=(j+.27)*tau/7
        const q=circle(x,z,r*.79,a)
        const h=.298+.167*Math.sin(j*2.79+1.64)
        b.round(...q,-.034,r*.262,h,j%2 ? jade : ink,5,1.435)
        b.round(...q,h-.034,r*.376,.033,j%2 ? patina : brass,5,.694)
      }
      b.round(x,z,.438,r,.082,brass,8,1.03)
      b.round(x,z,.52,r*1.048,.064,night,8)
      b.ring(x,z,.585,r*.891,.019,gilt)
    }
    bed(b,[-2.289,-.818],[1.985,-.818],.573,.47)
    for(const side of [-1,1]) {
      b.block(.803,-.818+side*.303,.466,2.265,.086,.123,brass)
      for(let j=0;j<9;j++) b.block(-.266+j*.266,-.818+side*.31,.585,.067,.067,.098,jade)
    }
    for(let i=0;i<15;i++) b.block(-.286+i*.135,-.818,.576,.11,.478,.014,brass)
    b.round(...f9,.021,.176,.441,ink,8,1.85)
    b.round(...f9,.462,.4,.115,cinnabar,12,1.05)
    b.round(...f9,.577,.387,.019,ink,24)
    b.ring(...f9,.598,.38,.027,gilt)
    for(const p of [e9,f9,i9,g7]) b.round(...p,.584,.277,.072,ink,20,.91)
    b.origin(i9,.6565,true)
    // Cloud fretwork under the gallery.
    for (let i=0;i<4;i++) {
      const x=.801+i*.248,z=.399+Math.sin(i*1.43)*.169
      b.ring(x,z,.185+i*.011,.239,.042,patina,-1.37,3.78)
      b.ring(x,z,.186+i*.011,.162,.018,gilt,-1.37,2.08)
      b.round(x,z,.116,.061,.073,brass,8)
    }
    for (const [a,p] of [[g7,f7],[f7,e8],[g7,g8],[g8,f9]] as const) bed(b,a,p,.518,.204,jade)
    for (const p of [f7,g8]) b.round(...p,.416,.129,.141,brass,8,1.14)
  })
  const king=s.piece('e9','将',e9,.657,.347,true)
  s.piece('g7','马',g7,.657,.352)
  const taken=s.piece('','马',f9,.657,.306,true)
  const rook=s.piece('f9','車',i9,.657,.322)
  s.at(t => {
    const k=cue(t,.389,.532)
    taken.visible=k<1
    taken.position.y=.657+.06*bell(k)-k*.377
    taken.rotation.y=1.06*k
    taken.scale.setScalar(1-.715*k)
  })
  s.run(rook,i9,f9,.289,.553,.269)
  s.rail(i9,f9,.597,.307,.556,scarlet,.056)
  for(const [p,q,t0,t1,t2] of [[f7,e8,.039,.123,.257],[g8,f9,.39,.505,.627]] as const) {
    s.rail(g7,p,.584,t0,t1,sky,.128)
    s.rail(p,q,.584,t1,t2,sky,.128)
    const pivot=s.build('gilt knee', b => {
      b.round(0,0,0,.117,.031,gilt,8,.93)
      b.round(0,0,.031,.076,.029,jade,8)
      b.round(0,0,.06,.042,.014,sky,8)
    })
    s.at(t => {
      const k=cue(t,t1-.03,t1+.027)
      pivot.visible=k>0
      pivot.position.set(p[0],.611+.13*(1-k),p[1])
      pivot.rotation.y=(1-k)*1.89
    })
  }
  s.stop(e8,.649,.217,sky,.187)
  const support=s.build('protecting bracket', b => {
    b.ring(0,0,.018,.423,.048,sky,-.774,1.58)
    b.ring(0,0,.018,.466,.022,gilt,-.527,1.351)
  })
  s.at(t => {
    const k=cue(t,.567,.685)
    support.visible=k>0
    support.position.set(f9[0],.64,f9[1])
    support.rotation.y=(1-k)*1.02
    support.scale.setScalar(1+.65*(1-k))
  })
  s.rail(f9,[-2.237,-.818],.594,.566,.724,scarlet,.121)
  s.stop([-2.072,-.818],.65,.671,scarlet,.182)
  s.strike(king,.633)
  return s.finish({
    focus:[0,.48,-.008],girth:5.467,rise:.939,roll:.208,color:'#31505b',
    beats:[.122,.304,.516,.654],score:[262,392,523,196],
  })
}

export function rank(root: Group, id: string): Passage | undefined {
  switch (id) {
    case 'twin': return twin(new Theatre(root))
    case 'gate': return gate(new Theatre(root))
    case 'clamp': return clamp(new Theatre(root))
    case 'cliff': return cliff(new Theatre(root))
    default: return undefined
  }
}
