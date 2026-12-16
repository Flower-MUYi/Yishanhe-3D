import * as T from 'three'
import { at, down, general, type Position } from '../game/rules'
import type { Frame } from '../game/match'
import { BoardKinetics, type Markup } from './boardKinetics'
import { KineticWeather } from './kineticWeather'
import { makeFilm } from './film'
import type { FilmWindow, PassageSound } from './renewed/contract'
import type { Study } from '../game/studies'
import { decor } from './props'
import { pavilion } from './pavilion'
import { place, Stones, table } from './board'
import { PI, group, release, vec } from './forms'
import { scenes, studio, TAU, type SceneKey } from './art'
export type View = 'front' | 'top' | 'orbit' | 'immersive'
export type { Markup } from './boardKinetics'
const clamp = (t: number, a = 0, b = 1) => Math.min(b, Math.max(a, t))
const ease = (t: number) => t * t * (3 - 2 * t)
export class Stage {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(21, 1, 0.3, 100)
  lamp = new T.DirectionalLight(0xfff6e1, 1.6)
  sky = new T.HemisphereLight(0xfff6ee, 0xb79678, 1.48)
  fill = new T.DirectionalLight('#dcf4ff', 0.55)
  field: HTMLElement
  sets = new Map<
    SceneKey,
    { deck: ReturnType<typeof table>; stones: Stones; drift: ReturnType<typeof decor> }
  >()
  private courtyards = new Map<SceneKey, ReturnType<typeof pavilion>>()
  active!: ReturnType<typeof table>
  stones!: Stones
  pieces = group(this.scene)
  marks = group(this.scene)
  bySquare = new Map<number, T.Group>()
  key: SceneKey = 'dawn'
  frame?: Frame
  selected = -1
  flip = false
  preset: View = 'front'
  power = false
  paused = false
  activeUntil = 0
  private w = 0
  private h = 0
  private rect!: DOMRect
  private yaw = 0
  private pitch = 0.5
  private zoom = 1
  private goal = { yaw: 0, pitch: 0.5, zoom: 1 }
  private clock = 0
  private last = 0
  private raf = 0
  private ro: ResizeObserver
  private events = new AbortController()
  private ticks = new Set<(t: number) => void>()
  private interrupt?: () => void
  private kinetics = new BoardKinetics(this.marks)
  private weather = new KineticWeather(this.scene)
  private motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  private get reducedMotion() {
    return this.motionPreference.matches
  }
  private locked = false
  private movie?: ReturnType<typeof makeFilm>
  private movieWindow?: FilmWindow
  private film?: { progress: number; paused: boolean; dirty: boolean; scrubbed: boolean }
  get filmProgress() {
    return this.film?.progress ?? 0
  }
  setFilmPaused(paused: boolean) {
    if (!this.film) return
    this.film.paused = paused
    this.film.dirty = true
    this.wake()
  }
  seekFilm(norm: number) {
    if (!this.film || !Number.isFinite(norm)) return
    this.film.progress = clamp(norm)
    this.film.dirty = this.film.scrubbed = true
    this.wake()
  }

  // Read the UI once per film or resize, not on every frame; this respects
  // safe-area insets and the compact player on landscape phones.
  private measureMovieWindow() {
    const canvas = this.renderer.domElement
    const overlay = canvas.parentElement?.querySelector('.film-overlay')
    const header = overlay?.querySelector('.caption')?.getBoundingClientRect()
    const tools = overlay?.querySelector('.film-tools')?.getBoundingClientRect()
    const area = canvas.getBoundingClientRect()
    this.movieWindow = undefined
    if (!header || !tools || !area.height) return
    const margin = Math.max(4, 0.012 * area.height)
    const top = clamp((header.bottom - area.top + margin) / area.height)
    const bottom = clamp((tools.top - area.top - margin) / area.height)
    if (bottom > top) this.movieWindow = { top, bottom }
  }
  private dropFilm() {
    if (this.movie) {
      this.movie.scene.traverse((o) => {
        if (o instanceof T.DirectionalLight) o.shadow.dispose()
      })
      release(this.movie.scene)
      this.movie = undefined
      this.movieWindow = undefined
    }
    this.renderer.domElement.style.removeProperty('filter')
  }
  async finale(study: Study, sound: PassageSound) {
    if (!this.frame) return
    this.cancel()
    this.locked = true
    // Object identity isolates a pending film from an immediately selected successor.
    const film = { progress: 0, paused: false, dirty: true, scrubbed: false }
    this.film = film
    const pos = this.frame.pos,
      king = general(pos.board, pos.turn)
    const focus = place(king)
    const surface = this.renderer.domElement
    const intro = await this.animate(510, (t) => {
      const a = ease(t)
      const at = focus.clone().multiplyScalar(a)
      if (!this.reducedMotion)
        this.lens(
          at,
          30,
          this.yaw,
          this.pitch + 0.28 * a,
          10.7 - 6.57 * a,
          10.7 - 6.57 * a,
          this.w / 2,
          this.h / 2
        )
      surface.style.filter = 'brightness(' + (1 - ease(clamp((t - 0.62) / 0.38))) + ')'
    })
    if (!intro || this.film !== film) return
    try {
      // Use the authored pitches from the same miniature as the image. Only
      // the transport owns a mixer; a silent render never creates audio nodes.
      const movie: ReturnType<typeof makeFilm> = makeFilm(study, pos.board[king], null, (phase) =>
        sound(phase, movie.score, movie.family)
      )
      this.movie = movie
      this.measureMovieWindow()
      const complete = await new Promise<boolean>((resolve) => {
        let last = this.clock
        const tick = (time: number) => {
          if (!film.paused && !film.scrubbed) film.progress = clamp(film.progress + (time - last) / 4450)
          last = time
          const t = film.progress
          // A paused end frame is still a viewable illustration, not black.
          movie.draw(
            t,
            this.w / this.h,
            !film.paused && !film.scrubbed,
            this.movieWindow,
            this.power || this.reducedMotion
          )
          const gain = film.paused ? 1 : ease(clamp(t * 13)) * (1 - ease(clamp((t - 0.92) / 0.08)))
          if (gain < 1) surface.style.filter = 'brightness(' + gain + ')'
          else surface.style.removeProperty('filter')
          film.dirty = film.scrubbed = false
          if (t === 1 && !film.paused) {
            this.ticks.delete(tick)
            this.interrupt = undefined
            resolve(true)
          }
        }
        this.interrupt = () => resolve(false)
        this.ticks.add(tick)
        this.wake(4450)
      })
      if (!complete || this.film !== film) return
      this.dropFilm()
      this.locked = false
      this.fit()
      await this.animate(305, (t) => (surface.style.filter = 'brightness(' + ease(t) + ')'))
    } finally {
      if (this.film === film) {
        this.film = undefined
        this.locked = false
        this.dropFilm()
        this.fit()
      }
    }
  }
  private callbacks: { hit: (sq: number) => void; view: () => void }
  constructor(
    canvas: HTMLCanvasElement,
    field: HTMLElement,
    callbacks: Stage['callbacks'],
    power: boolean,
    key: SceneKey
  ) {
    this.callbacks = callbacks
    this.field = field
    this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.scene.environment = studio()
    this.scene.environmentIntensity = 0.48
    this.lamp.position.set(-5.8, 11, -4.4)
    this.lamp.castShadow = true
    const sh = this.lamp.shadow
    sh.mapSize.set(2048, 2048)
    sh.bias = -0.00016
    sh.normalBias = 0.013
    sh.radius = 4
    Object.assign(sh.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 30 })
    sh.camera.updateProjectionMatrix()
    this.fill.position.set(5, 6, 8)
    this.scene.add(this.sky, this.lamp, this.fill)
    this.setPower(power)
    this.switchScene(key)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.ro.observe(field)
    this.resize()
    this.setView('front', false, true)
    this.eventsOn(canvas)
    this.motionPreference.addEventListener(
      'change',
      () => {
        this.kinetics.quality(this.power, this.reducedMotion)
        if (this.film) this.film.dirty = true
        this.wake()
      },
      { signal: this.events.signal }
    )
    document.addEventListener(
      'visibilitychange',
      () => {
        this.last = 0
        this.wake()
      },
      { signal: this.events.signal }
    )
    this.raf = requestAnimationFrame(this.loop)
  }
  setPower(v: boolean) {
    this.power = v
    this.kinetics.quality(v, this.reducedMotion)
    for (const set of this.sets.values()) set.stones.power = v
    if (this.frame && !this.locked) this.show(this.frame)
    this.renderer.shadowMap.enabled = true
    this.renderer.setPixelRatio(
      v ? Math.min(1, devicePixelRatio) : Math.min(2, Math.max(1.25, devicePixelRatio))
    )
    const size = v ? 1024 : 2048
    const sh = this.lamp.shadow
    if (sh.mapSize.x !== size) {
      sh.map?.dispose()
      sh.map = null
      sh.mapSize.set(size, size)
      sh.radius = v ? 2 : 4
    }
    this.resize()
  }
  switchScene(k: SceneKey) {
    this.kinetics.change(k, this.clock, !!this.active && k !== this.key)
    this.weather.change(k, this.clock)
    this.key = k
    const s = scenes[k]
    if (this.active) this.active.root.visible = false
    if (!this.sets.has(k)) {
      const deck = table(k)
      this.scene.add(deck.root)
      this.sets.set(k, { deck, stones: new Stones(k), drift: decor(group(deck.root), k) })
    }
    const { deck, stones } = this.sets.get(k)!
    this.active = deck
    this.stones = stones
    this.surround()
    deck.root.visible = true
    stones.power = this.power
    this.sky.color.set(s.shade)
    this.lamp.color.set(s.light)
    this.sky.groundColor.set(k === 'moon' ? '#5379a1' : '#b9936f')
    this.sky.intensity = k === 'dawn' ? 1.31 : 1.21
    this.active.surface.rotation.z = this.flip ? PI : 0
    this.active.numbers.forEach((o, i) => (o.visible = i === Number(this.flip)))
    if (this.frame && !this.locked) this.show(this.frame)
    this.wake(1300)
  }
  private surround() {
    const immersive = this.preset === 'immersive'
    this.active.shadow.visible = !immersive
    if (immersive && !this.courtyards.has(this.key))
      this.courtyards.set(this.key, pavilion(this.active.root, this.key))
    const valley = this.courtyards.get(this.key)
    if (valley) valley.root.visible = immersive
  }
  resize() {
    const c = this.renderer.domElement
    const small = this.w < 700
    this.w = c.clientWidth || 1
    if (this.preset === 'front' && small !== this.w < 700 && this.goal.pitch === (small ? 0.32 : 0.49))
      this.pitch = this.goal.pitch = this.w < 700 ? 0.32 : 0.49
    this.h = c.clientHeight || 1
    this.rect = this.field.getBoundingClientRect()
    if (this.film) this.film.dirty = true
    this.renderer.setSize(this.w, this.h, false)
    if (this.movie) this.measureMovieWindow()
    this.fit()
    this.wake()
  }
  wake(ms = 500) {
    this.activeUntil = Math.max(this.activeUntil, this.clock + ms)
  }
  rememberView(custom: boolean) {
    const goal = { ...this.goal },
      flip = this.flip,
      view = this.preset
    return () => {
      this.setView(view, flip, true)
      if (custom) {
        this.goal = goal
        this.yaw = goal.yaw
        this.pitch = goal.pitch
        this.zoom = goal.zoom
        this.fit()
      }
    }
  }
  setView(v: View, flip = this.flip, instant = false) {
    this.kinetics.point(-1)
    this.flip = flip
    this.preset = v
    this.surround()
    const targetYaw = (flip ? PI : 0) + (v === 'orbit' ? 0.61 : v === 'immersive' ? 0.19 : 0)
    const delta = targetYaw - this.yaw
    this.goal = {
      pitch:
        v === 'front'
          ? this.w < 700
            ? 0.32
            : 0.49
          : v === 'top'
            ? 0.005
            : v === 'immersive'
              ? this.w < 700
                ? 0.82
                : 1.105
              : 0.83,
      yaw: this.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)),
      zoom: 1,
    }
    if (instant || this.reducedMotion) {
      this.yaw = this.goal.yaw
      this.pitch = this.goal.pitch
      this.zoom = 1
      this.fit()
    }
    this.active.surface.rotation.z = flip ? PI : 0
    this.active.numbers.forEach((o, i) => (o.visible = i === Number(flip)))
    for (const obj of this.bySquare.values()) obj.rotation.y = flip ? PI : 0
    this.wake(1100)
  }
  private lens(
    target: T.Vector3,
    dist: number,
    yaw: number,
    pitch: number,
    width: number,
    height: number,
    centerX = this.rect.left + this.rect.width / 2,
    centerY = this.rect.top + this.rect.height / 2
  ) {
    const camera = this.camera
    camera.position.copy(target).add(new T.Vector3().setFromSphericalCoords(dist, pitch, yaw))
    camera.lookAt(target)
    camera.updateMatrixWorld()
    camera.aspect = this.w / this.h
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.max(height, width / camera.aspect) / (2 * dist)))
    camera.updateProjectionMatrix()
    const elements = camera.projectionMatrix.elements
    elements[8] = 1 - (centerX * 2) / this.w
    elements[9] = (centerY * 2) / this.h - 1
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  private fit() {
    if (!this.rect) return
    const immersive = this.preset === 'immersive'
    const dist = immersive ? 15.95 : 33,
      r = this.rect
    this.lens(vec(0, 0, 0), dist, this.yaw, this.pitch, 10, 10)
    const corners = []
    for (const x of [-4.89, 4.89])
      for (const z of [-5.65, 5.65])
        for (const y of [-0.48, 0.15]) {
          const q = vec(x, y, z).applyMatrix4(this.camera.matrixWorldInverse)
          corners.push(q.multiplyScalar(-dist / q.z))
        }
    const { min, max } = new T.Box3().setFromPoints(corners)
    const scale = Math.min(r.width / (max.x - min.x), r.height / (max.y - min.y)) * 0.989 * this.zoom
    this.lens(
      vec(0, 0, 0),
      dist,
      this.yaw,
      this.pitch,
      this.w / scale,
      this.h / scale,
      r.left + r.width / 2 - ((max.x + min.x) * scale) / 2,
      r.top +
        r.height / 2 +
        ((max.y + min.y) * scale) / 2 +
        (immersive
          ? Math.max(
              0,
              Math.min(r.height * (this.w < 700 ? 0.093 : 0.165), (r.height - (max.y - min.y) * scale) * 0.43)
            )
          : 0)
    )
  }
  // Draw a small independent study with the real meshes in the same WebGL
  // context. No mutation of live pieces, active camera or board selection.
  preview(position: Position, flip = position.turn === 'b') {
    const w = 484,
      h = 534
    const target = new T.WebGLRenderTarget(w, h, { samples: this.power ? 0 : 2, colorSpace: T.SRGBColorSpace })
    const temp = new T.Scene()
    const camera = new T.OrthographicCamera(-5.22, 5.22, 5.76, -5.76, 0.1, 50)
    camera.position.set(0, 22, flip ? -5.6 : 5.6)
    camera.lookAt(0, 0, 0)
    temp.environment = this.scene.environment
    temp.environmentIntensity = this.scene.environmentIntensity
    const surface = this.active.surface.clone()
    surface.rotation.z = flip ? PI : 0
    const scale = this.active.numbers[Number(flip)].clone()
    scale.visible = true
    const lamp = this.lamp.clone()
    lamp.castShadow = false
    temp.add(this.active.frame.clone(), surface, scale, lamp, this.sky.clone(), this.fill.clone())
    for (const [index, u] of position.board.entries())
      if (u) {
        const obj = this.stones.create(u)
        obj.position.copy(place(index, 0.037))
        obj.rotation.y = flip ? PI : 0
        temp.add(obj)
      }
    const r = this.renderer,
      prev = r.getRenderTarget()
    try {
      r.setRenderTarget(target)
      r.render(temp, camera)
      const pixels = new Uint8Array(w * h * 4)
      r.readRenderTargetPixels(target, 0, 0, w, h, pixels)
      const surface = document.createElement('canvas')
      surface.width = w
      surface.height = h
      const ctx = surface.getContext('2d')!,
        data = ctx.createImageData(w, h)
      for (let row = 0; row < h; row++) {
        const start = (h - row - 1) * w * 4
        data.data.set(pixels.subarray(start, start + w * 4), row * w * 4)
      }
      ctx.putImageData(data, 0, 0)
      return surface.toDataURL('image/png')
    } finally {
      r.setRenderTarget(prev)
      target.dispose()
      lamp.shadow.dispose()
      temp.clear()
    }
  }
  project(i: number, y = 0.21) {
    const p = place(i, y).project(this.camera)
    return [((p.x + 1) * this.w) / 2, ((1 - p.y) * this.h) / 2]
  }
  private square(x: number, y: number) {
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2((2 * x) / this.w - 1, 1 - (2 * y) / this.h), this.camera)
    const point = (h: number) => ray.ray.intersectPlane(new T.Plane(vec(0, 1, 0), -h), vec(0, 0, 0))
    // At shallow camera angles a coin can project over a neighbouring empty
    // intersection. Compare distances on all three physical picking planes.
    const slot = (v: T.Vector3) => at(Math.round(v.x + 4), Math.round(v.z + 4.5))
    const base = point(0.048)
    let best = base ? slot(base) : -1
    let miss =
      base && best >= 0 && !this.bySquare.has(best) ? base.distanceTo(place(best, 0.048)) + 0.024 : Infinity
    const lift = this.bySquare.get(this.selected)?.children[0].position.y || 0
    const top = point(0.266)
    if (top) {
      const i = slot(top)
      if (i >= 0 && this.bySquare.has(i) && (!lift || i !== this.selected)) {
        const d = top.distanceTo(place(i, 0.266))
        if (d < 0.477 && d < miss) {
          best = i
          miss = d
        }
      }
    }
    if (lift) {
      const raised = point(0.266 + lift)
      if (raised) {
        const d = raised.distanceTo(place(this.selected, 0.266 + lift))
        if (d < 0.477 && d < miss) best = this.selected
      }
    }
    return best
  }
  private eventsOn(c: HTMLCanvasElement) {
    const opt = { signal: this.events.signal }
    const points = new Map<number, [number, number]>()
    let startX = 0,
      startY = 0,
      dist = 0,
      moved = false
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) {
          points.clear()
          moved = true
          dist = 0
          c.style.cursor = 'grab'
        }
      },
      opt
    )
    const clearHover = () => {
      if (this.kinetics.point(-1)) this.wake(120)
    }
    c.addEventListener('pointerleave', clearHover, opt)
    const length = () => {
      const [a, b] = Array.from(points.values())
      return Math.hypot(a[0] - b[0], a[1] - b[1])
    }
    c.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || this.locked) return
        clearHover()
        c.setPointerCapture(e.pointerId)
        points.set(e.pointerId, [e.clientX, e.clientY])
        if (points.size === 1) {
          moved = false
          startX = e.clientX
          startY = e.clientY
        } else {
          moved = true
          dist = length()
        }
      },
      opt
    )
    c.addEventListener(
      'pointermove',
      (e) => {
        if (this.locked) return
        const last = points.get(e.pointerId)
        if (!last) {
          if (e.pointerType === 'mouse') {
            const i = this.square(e.clientX, e.clientY)
            c.style.cursor = i >= 0 ? 'pointer' : 'grab'
            if (this.kinetics.point(i)) this.wake(120)
          }
          return
        }
        points.set(e.pointerId, [e.clientX, e.clientY])
        if (points.size > 1) {
          const d = length()
          this.goal.zoom = clamp((this.goal.zoom * d) / Math.max(1, dist), 0.68, 2.3)
          dist = d
        } else {
          if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 6) return
          moved = true
          c.style.cursor = 'grabbing'
          this.goal.yaw -= (e.clientX - last[0]) * 0.006
          this.goal.pitch = clamp(this.goal.pitch - (e.clientY - last[1]) * 0.005, 0.005, 1.19)
        }
        this.wake(900)
        this.callbacks.view()
      },
      opt
    )
    c.addEventListener(
      'pointerup',
      (e) => {
        if (!points.has(e.pointerId)) return
        points.delete(e.pointerId)
        c.style.cursor = 'grab'
        if (!moved && !this.locked) this.callbacks.hit(this.square(e.clientX, e.clientY))
      },
      opt
    )
    c.addEventListener('lostpointercapture', (e) => points.delete(e.pointerId), opt)
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        if (this.locked) return
        clearHover()
        this.goal.zoom = clamp(this.goal.zoom * Math.exp(-e.deltaY * 0.001), 0.68, 2.3)
        this.wake(800)
        this.callbacks.view()
      },
      { ...opt, passive: false }
    )
  }
  show(frame: Frame) {
    this.kinetics.show(frame, this.clock)
    this.frame = frame
    this.pieces.clear()
    this.bySquare.clear()
    frame.pos.board.forEach((p, i) => {
      if (!p) return
      const obj = this.stones.create(p)
      obj.position.copy(place(i, 0.037))
      obj.rotation.y = this.flip ? PI : 0
      this.pieces.add(obj)
      this.bySquare.set(i, obj)
    })
    this.mark({ selected: -1, safe: [], danger: [], showMoves: true })
  }
  mark(marks: Markup) {
    if (!this.frame) return
    this.selected = marks.selected
    this.kinetics.mark(marks, this.clock)
    this.wake(marks.hint && !this.reducedMotion ? 850 : 500)
  }
  cancel() {
    this.film = undefined
    this.interrupt?.()
    this.interrupt = undefined
    this.dropFilm()
    this.kinetics.cancel()
    this.activeUntil = this.clock
    this.locked = false
    this.ticks.clear()
    this.fit()
    this.wake()
  }
  private animate(ms: number, update: (t: number) => void) {
    return new Promise<boolean>((resolve) => {
      const start = this.clock
      const tick = (time: number) => {
        const t = clamp((time - start) / ms)
        update(t)
        if (t === 1) {
          this.ticks.delete(tick)
          this.interrupt = undefined
          resolve(true)
        }
      }
      this.interrupt = () => resolve(false)
      this.ticks.add(tick)
      this.wake(ms)
    })
  }
  async travel(from: Frame, to: Frame, land: () => void, fast = false) {
    if (!to.last) return
    this.show(from)
    const { from: i, to: j } = to.last
    const obj = this.bySquare.get(i)!,
      victim = this.bySquare.get(j),
      flips = down(from.pos.board[i])
    const coin = obj.children[0],
      a = place(i, 0.037),
      b = place(j, 0.037),
      distance = a.distanceTo(b)
    let landed = false
    const calm = this.reducedMotion
    const maxH = 0.32 + Math.min(3, distance) * 0.075 + (flips ? 0.24 : 0)
    this.kinetics.launch(from, to, maxH)
    const next = flips ? this.stones.create(to.pos.board[j]).children[0] : null
    if (next) {
      next.visible = false
      obj.add(next)
    }
    this.locked = true
    const ok = await this.animate(
      calm ? 125 : fast ? 245 : flips ? 575 : 320 + Math.sqrt(distance) * 48,
      (t) => {
        const k = calm ? Number(t >= 0.72) : ease(clamp(t / 0.91)),
          h = maxH * 4 * k * (1 - k)
        obj.position.lerpVectors(a, b, k)
        this.kinetics.track(k, obj.position)
        coin.position.y = h
        coin.rotation.z = flips ? -PI * k : 0.065 * Math.sin(k * TAU)
        if (next) {
          next.position.y = h
          next.rotation.z = PI * (1 - k)
          coin.visible = k < 0.5
          next.visible = !coin.visible
        }
        if (victim) {
          const v = calm ? k : ease(clamp((t - 0.73) / 0.13))
          victim.scale.setScalar(Math.max(0.001, 1 - v))
          victim.position.y = 0.037 + v * 0.15
          victim.rotation.y = (this.flip ? PI : 0) + v * 0.31
        }
        if (!landed && t >= (calm ? 0.72 : 0.843)) {
          landed = true
          land()
          this.kinetics.land(to, this.clock)
        }
      }
    )
    if (ok) {
      this.locked = false
      this.kinetics.arrived(from, to)
      this.show(to)
    }
    return ok
  }
  private loop = (time: number) => {
    this.raf = requestAnimationFrame(this.loop)
    if (document.hidden) return
    // While inspecting a frozen pose do not burn GPU time behind the controls.
    // The stage clock remains still, so resuming cannot skip the action.
    if (this.movie && this.film?.paused && !this.film.dirty) {
      this.last = time
      return
    }
    const dt = this.last ? Math.min(65, time - this.last) : 16
    const moving = this.ticks.size || this.kinetics.active || this.clock < this.activeUntil
    if (this.last && time - this.last < (moving ? (this.power ? 29 : 6) : this.power ? 95 : 49)) return
    this.last = time
    this.clock += dt
    if (!this.locked) {
      const a = 1 - Math.exp(-dt * 0.013)
      this.pitch += (this.goal.pitch - this.pitch) * a
      this.yaw += (this.goal.yaw - this.yaw) * a
      this.zoom += (this.goal.zoom - this.zoom) * a
      this.fit()
    }
    const floating = this.selected >= 0 && !this.power && !this.reducedMotion
    for (const [i, o] of this.bySquare) {
      if (!this.locked)
        o.children[0].position.y =
          i === this.selected ? 0.125 + (floating ? 0.024 * Math.sin(this.clock * 0.005) : 0) : 0
    }
    const immersive = this.preset === 'immersive'
    const hasScenery =
      immersive ||
      (this.w / this.h > 1.24 && this.preset !== 'orbit' && Math.cos(this.yaw + (this.flip ? PI : 0)) > 0.934)
    // A settled mobile / reduced-motion board does not need a background
    // render loop. Keep the scenery itself, frozen at its rest pose.
    if (!moving && (!hasScenery || this.reducedMotion) && !floating) return
    const weatherClock = this.reducedMotion ? 0 : this.clock
    this.renderer.shadowMap.autoUpdate = !!moving || !!this.movie
    this.sets.get(this.key)!.drift(weatherClock, this.flip, hasScenery)
    this.ticks.forEach((f) => f(this.clock))
    if (this.movie) this.renderer.render(this.movie.scene, this.movie.camera)
    else {
      if (immersive) this.courtyards.get(this.key)?.draw(weatherClock, this.renderer, this.camera, this.power)
      this.kinetics.draw(this.clock)
      this.weather.draw(
        this.clock,
        this.camera,
        this.flip,
        hasScenery,
        this.power,
        immersive,
        this.reducedMotion
      )
      this.renderer.render(this.scene, this.camera)
    }
  }
  dispose() {
    this.cancel()
    cancelAnimationFrame(this.raf)
    this.events.abort()
    this.ro.disconnect()
    for (const { stones } of this.sets.values()) for (const base of stones.bank.values()) release(base)
    this.sets.clear()
    for (const surround of this.courtyards.values()) surround.dispose()
    this.courtyards.clear()
    this.scene.environment?.dispose()
    this.kinetics.dispose()
    this.weather.dispose()
    release(this.scene)
    this.renderer.dispose()
  }
}
