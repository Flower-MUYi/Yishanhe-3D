import type { Group } from 'three'
import type { Passage } from './contract.ts'
import {
  at, atelier, bone, bump, ease, gold, ink, mix, polar,
  type Bench, type Knot, type Point,
} from './knightCraft.ts'

const PI = Math.PI
const O: Point = [0, 0]
function tablet(b: Bench, pts: Point[], color: string) {
  b.panel(b.root, pts, -.19, .123, ink, .018)
  b.panel(b.root, pts, -.071, .039, gold, .013)
  b.panel(b.root, pts, -.028, .066, color, .012)
}
function palace(b: Bench, x: number, z: number, step: number, color = '#987443', y = .056) {
  const backL: Point = [x, z], backR: Point = [x + 2 * step,z]
  const nearL: Point = [x,z + 2 * step], nearR: Point = [x + 2 * step,z + 2 * step]
  b.border(b.root, [backL, backR, nearR, nearL], y, .012, color)
  b.beam(b.root, backL, nearR, y, .019, .007, color)
  b.beam(b.root, nearL, backR, y, .019, .007, color)
  b.beam(b.root, [x + step,z], [x + step,z + 2 * step], y, .023, .007, color)
  b.beam(b.root, [x,z + step], [x + 2 * step,z + step], y, .023, .007, color)
}

// 闷宫 · a three-way mortise. The defender's horse is a *blocker*, not a
// second attacker. Three locks seat under fixed pieces before the check.
function mortise(b: Bench) {
  const { root, box, group, beam, disc, motions } = b
  const king: Point = [.50,-.84], side: Point = [-1.10,-.04], origin: Point = [-1.875,1.53]
  const wood = '#753b28', jade = '#1b4a49'
  const base: Point[] = [[-2.34,-.39],[-1.98,-.69],[-.97,-.69],[-.97,-1.55],
    [-.72,-1.79],[1.54,-1.79],[1.96,-1.35],[1.96,.90],[1.60,1.30],
    [-.67,1.30],[-1.31,1.93],[-1.97,1.93],[-2.34,1.49]]
  tablet(b, base, wood)
  b.border(root, base, .053, .015, gold)
  // Shadowed recess under each hardwood gate and a five-course rear wall.
  box(root,[.50,-1.43],.21,2.39,.27,.33,jade)
  for (const y of [.092,.31,.40]) box(root,[.50,-1.43],y,2.51,.33,.034,gold)
  for (let i = -2; i <= 2; i++) {
    const p: Point = [.50+i*.49,-1.43]
    box(root,p,.443,.35,.25,.078,ink)
    box(root,p,.492,.29,.19,.036,jade)
    box(root,p,.519,.063,.063,.018,gold).rotation.y = PI/4
  }
  palace(b,-.30,-.84,.8)
  for (const dir of [-1, 1, 0]) {
    const dest: Point = [king[0]+dir*.80,dir ? king[1] : -.04]
    const start: Point = [dest[0]+dir*.55,dest[1]+(dir ? 0 : .65)]
    const lane = group(root,dest)
    lane.rotation.y = dir * PI/2
    box(lane,[0,.34],.064,.727,1.30,.026,'#33211c')
    for (const x of [-.343,.343]) box(lane,[x,.35],.085,.035,1.34,.028,gold)
    for (const x of [-.25,.25]) box(lane,[x,.71],.079,.025,.499,.008,'#a5693f')
    const cart = group(root,dest)
    cart.rotation.y = lane.rotation.y
    box(cart,O,.059,.652,.647,.047,jade)
    box(cart,[0,.394],.179,.62,.15,.22,jade)
    box(cart,[0,.394],.303,.66,.18,.036,gold)
    for (const x of [-.233,0,.233]) box(cart,[x,.394],.344,.157,.15,.063,ink)
    const sq = dir < 0 ? 'd9' : dir > 0 ? 'f9' : 'e8'
    const friend = b.piece(dir ? 'adviser' : 'knight', sq,dest,.31,true)
    const t0 = dir < 0 ? .012 : dir > 0 ? .108 : .21
    motions.push(t => {
      const u = ease(t,t0,t0+.163)
      const x = mix(start[0],dest[0],u), z = mix(start[1],dest[1],u)
      cart.position.set(x,0,z)
      friend.position.y = .087 + .084 * (1-u)
    })
  }
  beam(root,origin,[origin[0],.76],.059,.036,.01,gold)
  beam(root,[origin[0],.76],side,.059,.036,.01,gold)
  for (const p of [origin,side] as const) b.rim(root,p,.062,.343,.018,gold)
  const striker = b.piece('knight','c8',side,.33)
  b.travel(striker,origin,side,.31,.591,.82,-.18)
  b.trace([at(side),at([-.30,-.04]),at(king)],.588,.747,.044)
  b.ring(side,.547,.705,.375)
  const k = b.piece('general','e9',king,.348)
  // The king recoils in the tiny clearance of the assembled lock.
  motions.push(t => {
    const left = bump(t,.65,.76), right = bump(t,.75,.83), front = bump(t,.81,.94)
    k.position.set(king[0]+.113*(right-left), .087 + .042*front, king[1]+.097*front)
    k.rotation.z = .119*(right-left)
  })
  // Three square bronze dowels drop flush over the mortise tails.
  for (const [x,z] of [[-.695,-.84],[1.695,-.84],[.50,.354]] as const) {
    const peg = group(root,[x,z])
    disc(peg,O,.34,.074,.103,gold,8)
    disc(peg,O,.401,.047,.021,'!' + bone,8)
    motions.push(t => {
      const u = ease(t,.756,.866)
      peg.visible = u > 0
      peg.position.y = .49 * (1-u)
    })
  }
  return b.finish({ focus: [.04,.22,-.02], girth: 5.43, rise: 1.038, roll: -.125,
    color: '#f1a254', beats: [.164,.366,.59,.86], score: [196,247,392,147] })
}

// 侧面虎 · the horse is the rivet of a pleated fan. One rib folds out
// towards the rook b9, the other to e8. Neither is the checking line.
function fan(b: Bench) {
  const { root, group, beam, box, disc, motions } = b
  const n: Point = [-.42,.43], r: Point = [-1.22,-1.17], k: Point = [1.18,-1.17]
  const top: Point = [-1.22,2.03], door: Point = [1.18,-.37]
  const teak = '#632f20', leaf = '#347671'
  // Two independent feet let the fan unfold without moving the pieces.
  const carriage: Point[] = [[-1.64,-1.57],[-.86,-1.57],[-.86,2.10],[-1.22,2.46],[-1.64,2.03]]
  b.panel(root,carriage,-.183,.193,teak)
  for (const x of [-1.54,-.90]) beam(root,[x,-1.46],[x,2.03],.034,.041,.025,gold)
  for (let i = 0; i <= 4; i++) {
    const z = top[1] - .8*i
    beam(root,[-1.51,z],[-1.36,z],.035,.026,.015,gold)
    beam(root,[-1.08,z],[-.93,z],.035,.026,.015,gold)
  }
  for (const p of [n,k,r,door]) disc(root,p,-.09,.414,.197,ink)
  const folio = group(root,n,.025)
  const leaves = 16, start = -.083, arc = 2.313, step = arc / leaves
  for (let i = 0; i < leaves; i++) {
    const fold = group(folio)
    // The paper expands around its binding edge; its two faces catch the
    // light differently. The ribs continue through to the gold-banded hem.
    const paper = group(fold)
    const point = (r0: number, h: number): Point => [r0*Math.cos(h), -r0*Math.sin(h)]
    const panel = (a: number, c: number, color: string) =>
      b.panel(paper,[point(a,0),point(c,0),point(c,step),point(a,step)],.018,.021,color,0)
    panel(.55,2.32,i % 2 ? '#4a9186' : leaf)
    panel(2.32,2.37,gold)
    panel(2.37,2.583,i % 2 ? '#f9e2b3' : '#dcc08c')
    panel(2.583,2.624,teak)
    beam(fold,[.07,0],[2.626,0],.044,.023,.024,'#ac804c')
    box(paper,point(2.47,step/2),.048,.082,.082,.015,teak).rotation.y = PI/4
    if (i === leaves-1) beam(paper,point(.2,step),point(2.62,step),.045,.067,.041,gold)
    motions.push(t => {
      const u = ease(t,.014,.319)
      fold.rotation.y = start + (1-u)*arc*.55 + u*step*i
      paper.scale.z = Math.max(.002,u)
      fold.position.y = i*.001 * (1-u)
    })
  }
  // Two visible ends of the hinge on the lower side of the fan.
  for (const a of [start+arc,start]) {
    const p = polar(n,-.712,a)
    beam(root,n,p,.03,.112,.062,teak)
    disc(root,p,.033,.056,.054,gold,14)
  }
  disc(root,n,.055,.416,.046,gold)
  b.piece('knight','c7',n,.34)
  const rook = b.piece('rook','b9',r,.313)
  const king = b.piece('general','e9',k,.343)
  b.travel(rook,top,r,.225,.532)
  const rib = root.userData.defeated === 'r' ? '!' + b.flare : b.lead
  b.trace([at(n),at([-.42,-.37]),at(r)],.296,.53,.04,rib)
  b.trace([at(n),at([.38,.43]),at(door)],.322,.565,.04,rib)
  b.ring(r,.492,.62,.353)
  b.ring(door,.54,.68,.205)
  b.trace([at(r,.117),at(k,.117)],.52,.707,.041,'!' + bone)
  b.refuse(king,k,[0,1],.65,.873)
  // The end of the e8 rib spreads into a wedge: an empty but denied square.
  const wedge = group(root,door,.136)
  for (const sign of [-1,1]) beam(wedge,[-.088,sign*.088],[.088,-sign*.088],0,.047,.024,ink)
  motions.push(t => wedge.scale.setScalar(Math.max(.002,ease(t,.602,.73))))
  return b.finish({ focus: [-.11,.19,-.06], girth: 5.42, rise: 1.15, roll: .117,
    color: '#63d4bd', beats: [.143,.316,.532,.762], score: [247,370,494,330] })
}

// 八角马 · d7 is the near corner of the enemy palace. The eight facets
// are a seal on f8 only; the rook occupies h9 and crosses the back rank.
function facets(b: Bench) {
  const { root, group, beam, disc, motions } = b
  const n: Point = [-1.52,.76], r: Point = [1.52,-.76]
  const start: Point = [1.52,1.52], k: Point = [0,-.76]
  const jade = '#9bb7a6', dark = '#173d43'
  const oct = (radius: number) => Array.from({length:8}, (_,i) => polar(O,radius,PI*(i+.5)/4))
  const octagon = oct(2.633)
  tablet(b,octagon,dark)
  b.panel(root,oct(2.317),.034,.024,jade,.006)
  b.border(root,oct(2.56),.059,.021,gold)
  b.border(root,oct(2.34),.057,.022,gold)
  for (let i = 0; i < 8; i++) {
    const edge = group(root)
    edge.rotation.y = PI * i / 4
    for (const s of [-1,1]) {
      const z = s * .414
      beam(edge,[2.262,z],[2.262,s*.78],.057,.031,.021,gold)
      b.box(edge,[2.262,s*.303],.061,.064,.064,.021,bone).rotation.y = PI/4
    }
    b.box(edge,[2.262,0],.061,.119,.119,.025,gold).rotation.y = PI/4
    b.box(edge,[2.262,0],.077,.063,.063,.016,ink).rotation.y = PI/4
  }
  palace(b,-1.52,-.76,.76,dark,.073)
  // Lines of the inset are inked a hair above the glazed surface.
  for (const x of [-1.52,-.76,0,.76,1.52]) {
    beam(root,[x,-1.25],[x,1.27],.067,.014,.006,'#597a71')
  }
  for (const z of [-.76,0,.76]) beam(root,[-1.9,z],[1.91,z],.067,.014,.006,'#597a71')
  for (const p of [n,k,r]) b.rim(root,p,.08,.349,.014,dark,8)
  const corner = group(root,n)
  beam(corner,[0,-.52],[0,0],.082,.072,.019,b.lead)
  beam(corner,[.52,0],[0,0],.082,.072,.019,b.lead)
  b.piece('knight','d7',n,.326)
  const rook = b.piece('rook','h9',r,.314)
  const king = b.piece('general','f9',k,.335)
  b.travel(rook,start,r,.246,.525)
  b.trace([at(n),at([-.76,.76]),at(O)],.085,.333,.038)
  b.trace([at(r),at(k)],.525,.678,.042)
  // An eight-section collar assembles, lifts and seats on the blocked square.
  const tool = group(root)
  const faces: Group[] = []
  for (let i = 0; i < 8; i++) {
    const turn = group(tool)
    turn.rotation.y = i * PI/4
    const facet = group(turn)
    const shape: Point[] = [[.157,-.052],[.157,.052],[.308,.113],[.308,-.113]]
    b.panel(facet,shape,0,.091,i%2 ? gold : '#b98944',.007)
    b.box(facet,[.236,0],.102,.061,.061,.023,dark).rotation.y = PI/4
    faces.push(facet)
  }
  const stamp = group(tool)
  disc(stamp,O,.09,.163,.16,b.lead,8).rotation.y = PI/8
  b.box(stamp,O,.182,.19,.044,.024,bone).rotation.y = PI/4
  b.box(stamp,O,.182,.044,.19,.024,bone).rotation.y = PI/4
  motions.push(t => {
    const u = ease(t,.269,.434), fall = ease(t,.538,.719)
    const rebound = bump(t,.719,.815)
    tool.visible = u > 0
    tool.position.y = .086 + .528*u*(1-fall) + .107*rebound
    tool.rotation.y = (u + fall)*PI*.5
    tool.scale.setScalar(Math.max(.001,u))
    for (const face of faces) face.position.x = .163 * (1-fall)
  })
  b.ring(O,.708,.862,.355)
  b.refuse(king,k,[0,1],.674,.887,.103)
  return b.finish({ focus: [0,.11,0], girth: 5.83, rise: 1.17, roll: -.165,
    color: '#92d4c4', beats: [.127,.325,.519,.719], score: [220,330,440,165] })
}

// 钓鱼马 · g7 threatens e8 via f7. In particular there is no line from
// the knight to a9. A long straight inlay is the entirely separate rook.
function pool(b: Bench) {
  const { root, group, beam, disc, rim, motions } = b
  const pool = group(root,[0,.037])
  pool.scale.z = .90
  disc(pool,O,-.115,2.55,.162,ink,88)
  disc(pool,O,-.036,2.58,.037,gold,88)
  disc(pool,O,-.004,2.55,.046,'#163e50',88)
  rim(pool,O,.033,2.413,.029,gold,96)
  rim(pool,O,.035,2.306,.013,'#60a8b1',96)
  const n: Point = [1.956,.66], r: Point = [-1.946,-.64], k: Point = [.656,-.64]
  const top: Point = [-1.946,1.31], door: Point = [.656,.01], leg: Point = [1.306,.66]
  // Engraved river currents are interrupted by the raised quay, not by the
  // active line. The three buoyant rings at e8 are the only moving water.
  for (const side of [-1,1]) {
    for (let i=0;i<4;i++) {
      const h = side * (1.26+i*.132)
      const wave: Knot[] = [[-1.25,.027,h],[-.88,.027,h+.095],[-.29,.027,h-.10],
        [.26,.027,h+.033],[.90,.027,h+.119],[1.32,.027,h-.059]]
      b.track(root,wave,.01,i%2===0 ? '#437b87' : '#356473',true)
    }
  }
  const pier: Point[] = [[-2.264,-.86],[-2.076,-1.097],[-1.62,-1.097],
    [-1.62,1.68],[-1.96,1.68],[-2.264,1.274]]
  b.panel(root,pier,-.141,.19,'#533625')
  for (const x of [-2.224,-1.667]) beam(root,[x,-.783],[x,1.329],.058,.036,.019,gold)
  // Eight bays preserve the long a1–a9 journey on a foreshortened pier.
  for (let i=0; i<=8; i++) {
    const z = mix(top[1],r[1],i/8)
    beam(root,[-2.207,z],[-2.089,z],.068,.022,.014,gold)
    beam(root,[-1.803,z],[-1.685,z],.068,.022,.014,gold)
  }
  for (const p of [r,k,n]) {
    disc(root,p,.051,.381,.055,'#38777a')
    rim(root,p,.08,.372,.014,gold)
  }
  for (const p of [door,leg]) rim(root,p,.049,.092,.016,'#95d8c4')
  const knight = b.piece('knight','g7',n,.323)
  const rook = b.piece('rook','a9',r,.302)
  const king = b.piece('general','e9',k,.314)
  motions.push(t => knight.rotation.y = -.22 * bump(t,.031,.453))
  b.travel(rook,top,r,.291,.561)
  // The line lifts, passes through the horse's leg and curls around e8.
  const hook: Knot[] = [at(n,.136),[1.632,.397,.66],at(leg,.169),[.999,.21,.273]]
  for (let i=0;i<=12;i++) {
    const q = i/12, p = polar(door,.264-.104*q,-.678+q*PI*1.68)
    hook.push(at(p,.117+q*.028))
  }
  b.trace(hook,.07,.496,.034,'!' + b.flare,true)
  b.trace([at(r),at(k)],.537,.705,.044,root.userData.defeated === 'r' ? '!' + bone : b.lead)
  for (let i=0;i<3;i++) {
    const wake = rim(root,door,.051,.46,.015,i%2 ? gold : '#70cfc9')
    const begin = .426+i*.077
    motions.push(t => {
      const u = ease(t,begin,begin+.38)
      wake.visible = u>0 && u<1
      wake.scale.setScalar(.43+u*.69)
      wake.position.y = .046-.034*u
    })
  }
  b.refuse(king,k,[0,1],.655,.902,.168)
  const bead = disc(root,door,.074,.091,.101,gold,16)
  motions.push(t => {
    const u = ease(t,.473,.562)
    bead.visible = u > 0
    bead.position.y = .074 + .243 * bump(t,.462,.57) + .088*bump(t,.718,.849)
    bead.scale.setScalar(Math.max(.001,u))
  })
  return b.finish({ focus: [0,.116,0], girth: 5.80, rise: 1.00, roll: .109,
    color: '#77bacc', beats: [.104,.289,.551,.781], score: [262,392,523,294] })
}

// 卧槽马 · the rook on d4 never moves. Its file is the long, stationary
// groove. The knight vaults across it from e7 to c8, then checks via d8.
function groove(b: Bench) {
  const { root, group, box, beam, motions } = b
  const king: Point = [.40,-1.21], origin: Point = [.40,.39]
  const n: Point = [-1.20,-.41], mouth: Point = [-.40,-1.21], r: Point = [-.40,1.99]
  const sand = '#b65e39', redwood = '#782d1a'
  const stage: Point[] = [[-2.16,-1.04],[-1.47,-1.77],[-.94,-1.77],[-.67,-2.057],
    [1.11,-2.057],[1.66,-1.49],[1.66,.65],[.872,1.454],[.192,1.454],
    [.192,2.306],[-.907,2.306],[-.907,1.454],[-1.592,1.454],[-2.16,.891]]
  tablet(b,stage,sand)
  b.border(root,stage,.059,.011,gold)
  palace(b,-.4,-1.21,.8,'#5b2c20')
  for (let i=0;i<3;i++) {
    // Terraced wall behind the palace; two fixed dark pieces fill its gates.
    const x = -.40 + .80*i
    const ledge = group(root,[x,-1.775])
    box(ledge,O,.168,.758,.286,.204,redwood)
    box(ledge,O,.298,.781,.324,.054,gold)
    box(ledge,O,.392,.665,.224,.137,ink)
    for (const u of [-.24,0,.24]) box(ledge,[u,0],.503,.165,.192,.123,redwood)
  }
  const posts: Point[] = [[1.20,-1.21],[.4,-.41]]
  for (const p of posts) box(root,p,.068,.661,.661,.027,redwood)
  b.piece('adviser','f9',posts[0]!,.309)
  b.piece('adviser','e8',posts[1]!,.309)
  // d4 to d9: ten dovetail leaves zipper forwards. The two offset sets
  // deliberately meet at d8 underneath the knight's checking line.
  box(root,[-.4,.39],.059,.658,3.878,.017,'#4b241c')
  for (const x of [-.74,-.06]) beam(root,[x,-1.588],[x,2.269],.089,.054,.054,gold)
  for (let i=0; i<10; i++) {
    const z = 1.696 - .305*i
    const leaf = group(root,[-.40,z],.062)
    const sign = i%2 ? 1 : -1
    box(leaf,O,.013,.572,.247,.022,redwood)
    for (const s of [-1,1]) beam(leaf,[.198*s,.061],[0,-.072],.028,.033,.014,gold)
    motions.push(t => {
      const a = .04+i*.031
      const u = ease(t,a,a+.127)
      leaf.position.x = -.4 + (1-u)*.344*sign
      leaf.rotation.z = sign*(1-u)*.51
      leaf.visible = u>0
    })
  }
  b.trace([at(r,.117),at(mouth,.117)],.079,.445,.024,'!' + b.flare)
  b.ring(mouth,.396,.516,.224)
  const gate = group(root,mouth)
  for (const x of [-.121,0,.121]) box(gate,[x,0],.074,.054,.131,.129,b.lead)
  motions.push(t => {
    const u = ease(t,.391,.495)
    gate.visible = u > 0
    gate.scale.y = Math.max(.001,u) + .48*bump(t,.478,.576)
  })
  beam(root,origin,[-.064,.39],.066,.043,.018,'#ffe099')
  b.rim(root,origin,.068,.344,.017,'#ffe099')
  b.rim(root,n,.067,.361,.021,gold)
  // Recessed cloud scrolls kept outside the red file and the knight's leg.
  for (let i=0; i<3; i++) {
    const z = .291+i*.136
    b.track(root,[[-2.05,.06,z+.068],[-1.742,.06,z+.068],[-1.53,.06,z-.012],
      [-1.303,.06,z+.067],[-1.185,.06,z+.067]],.012,'#86422b',true)
  }
  const striker = b.piece('knight','c8',n,.329)
  const general = b.piece('general','e9',king,.341)
  b.piece('rook','d4',r,.325)
  b.travel(striker,origin,n,.284,.633,.923,-.354)
  b.trace([at(n,.154),at([-.4,-.41],.169),at(king,.154)],.618,.801,.046,b.lead)
  b.ring(n,.605,.74,.377)
  b.refuse(general,king,[-1,0],.752,.937,.185)
  return b.finish({ focus: [-.158,.246,.021], girth: 5.32, rise: 1.103, roll: -.16,
    color: '#ed8f54', beats: [.117,.305,.627,.808], score: [147,220,440,294] })
}

export function knight(root: Group, id: string): Passage | undefined {
  switch (id) {
    case 'seal': return mortise(atelier(root))
    case 'tiger': return fan(atelier(root))
    case 'octagon': return facets(atelier(root))
    case 'net': return pool(atelier(root))
    case 'blaze': return groove(atelier(root))
    default: return undefined
  }
}

