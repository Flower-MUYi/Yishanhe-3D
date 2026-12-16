import assert from 'node:assert/strict'
import path from 'node:path'

const fen = '4k4/9/9/9/4p4/9/1r7/1R7/9/3K5 w'
const actions = [
  ['b2b3', 'capture', 490],
  ['e9f9', 'move', 205],
  ['b3b9', 'check', 535],
]
const weather = ['dawn', 'dusk', 'moon']

// Hook only a fresh test world's public Stage methods. No app code changes;
// the real pointer dispatcher and render loop supply frames.
async function attach(page) {
  await page.evaluate(async () => {
    const { Stage } = await import('/src/world/stage.ts')
    const walls = Object.fromEntries(
      await Promise.all(
        ['dawn', 'dusk', 'moon'].map(async (key) => {
          const image = new Image()
          image.src = key + '.png'
          await image.decode()
          return [key, image]
        })
      )
    )
    let stage, take, cast
    const shots = new Map(),
      travels = [],
      scenes = []
    const attempts = []
    function expose(s) {
      if (stage) return
      stage = s
      const render = s.renderer.render
      const liveNames = () => {
        const current = []
        s.scene.traverseVisible((o) => {
          if (o.name && /kinetic|weather/i.test(o.name)) current.push(o)
        })
        return current
      }
      s.renderer.render = function (scene, camera) {
        const value = render.apply(this, arguments)
        if (take && take.start !== undefined && scene === s.scene && s.clock - take.start >= take.delay) {
          const canvas = s.renderer.domElement
          const width = canvas.width
          const height = canvas.height
          const screen = document.createElement('canvas')
          screen.width = width
          screen.height = height
          const g = screen.getContext('2d', { willReadFrequently: true })
          g.drawImage(canvas, 0, 0)
          const small = document.createElement('canvas')
          small.width = 140
          small.height = 100
          const mini = small.getContext('2d', { willReadFrequently: true })
          mini.drawImage(screen, 0, 0, 140, 100)
          const a = mini.getImageData(0, 0, 140, 100).data
          const objects = liveNames().filter((o) => /kinetic|weather/i.test(o.name))
          const counts = objects.map((o) => {
            let meshes = 0,
              calls = 0
            o.traverseVisible((n) => {
              if (n.isMesh || n.isPoints || n.isLine) {
                meshes++
                calls += n.count ?? 1
              }
            })
            return { name: o.name, meshes, calls }
          })
          const use = objects.filter(
            (o) => o.name === (take.id.endsWith('-weather') ? 'kinetic-weather' : 'board-kinetics')
          )
          const flakes = s.scene.getObjectByName('kinetic-flakes')
          let changed = 0,
            delta = 0
          if (use.length && take.baseline) {
            const visible = use.map((o) => o.visible)
            for (const n of use) n.visible = false
            render.call(s.renderer, scene, camera)
            mini.clearRect(0, 0, 140, 100)
            mini.drawImage(canvas, 0, 0, 140, 100)
            const b = mini.getImageData(0, 0, 140, 100).data
            for (let k = 0; k < a.length; k += 4) {
              const d =
                Math.abs(a[k] - b[k]) +
                Math.abs(a[k + 1] - b[k + 1]) +
                Math.abs(a[k + 2] - b[k + 2]) +
                Math.abs(a[k + 3] - b[k + 3])
              if (d > 62) changed++
              delta += d
            }
            use.forEach((o, j) => (o.visible = visible[j]))
            render.call(s.renderer, scene, camera)
          }
          // Composite the same wall asset as the app behind the real
          // antialiased canvas, without a checkerboard of transparent pixels.
          const wall = walls[s.key]
          const scale = Math.max(width / wall.width, height / wall.height)
          const pw = wall.width * scale,
            ph = wall.height * scale
          g.globalCompositeOperation = 'destination-over'
          g.drawImage(wall, (width - pw) / 2, (height - ph) / 2, pw, ph)
          const bitmap = screen.toDataURL('image/png')
          shots.set(take.id, {
            bitmap,
            counts,
            delta,
            changed,
            power: s.power,
            elapsed: s.clock - take.start,
            scene: s.key,
            flakes: flakes?.visible ? flakes.count : 0,
            memory: { ...s.renderer.info.memory },
            render: { ...s.renderer.info.render },
            frame: s.frame?.key,
          })
          take = undefined
        }
        return value
      }
    }
    for (const key of ['show', 'mark', 'travel', 'switchScene', 'cancel', 'setPower', 'setView']) {
      const method = Stage.prototype[key]
      Stage.prototype[key] = function (...args) {
        expose(this)
        if (key === 'travel') {
          const [a, b] = args
          if (take) take.start = this.clock
          travels.push({
            from: b.last?.from,
            to: b.last?.to,
            capture: !!b.captured,
            check: b.check,
            end: !!b.end,
          })
          cast = { last: b.last, clock: this.clock }
        }
        if (key === 'switchScene') scenes.push({ key: args[0], time: this.clock })
        if (key === 'cancel') attempts.push(this.clock)
        return method.apply(this, args)
      }
    }
    window.kinBoard = {
      arm(id, delay, independent = false, baseline = true) {
        take = { id, delay, baseline, start: independent ? stage?.clock : undefined }
      },
      get: (id) => shots.get(id),
      clear: (id) => shots.delete(id),
      where: () => cast,
      state() {
        const f = stage?.frame,
          r = stage?.renderer
        const groups = []
        stage?.scene.traverse((o) => {
          if (o.name && /kinetic|weather/i.test(o.name)) groups.push([o.name, o.visible, o.children.length])
        })
        return {
          power: stage?.power,
          key: stage?.key,
          selected: stage?.selected,
          clock: stage?.clock,
          locked: stage?.locked,
          idle: !!stage && stage.clock >= stage.activeUntil && !stage.kinetics.active && stage.ticks.size === 0,
          board: f?.pos.board,
          check: f?.check,
          title: f?.end?.title,
          last: f?.last,
          travels,
          scenes,
          groups,
          attempts,
          memory: r && { ...r.info.memory },
          render: r && { ...r.info.render },
          lost: r?.getContext().isContextLost(),
          fx: stage?.kinetics && {
            active: stage.kinetics.active,
            power: stage.kinetics.power,
            reduced: stage.kinetics.reduced,
          },
          gl: r?.getContext().getError(),
        }
      },
    }
  })
}

export async function boardTest(browser, { url, desk, dir, save, saveJSON, mode = 'normal' }) {
  const power = mode === 'power',
    reduced = mode === 'reduced'
  const d = await desk(
    browser,
    mode === 'normal' ? 1060 : 760,
    mode === 'normal' ? 725 : 562,
    {
      power,
      audio: false,
      films: false,
      autoHint: false,
    },
    async (p) => {
      if (reduced) await p.emulateMedia({ reducedMotion: 'reduce' })
      await p.route(url, (r) =>
        r.fulfill({ status: 302, headers: { location: url + '?fen=' + encodeURIComponent(fen) + '&mode=pvp' } })
      )
    }
  )
  const { p, loc, click, ply, wait, title, move } = d
  const rows = []
  const grab = async (id) => {
    await p.waitForFunction((id) => window.kinBoard.get(id) !== undefined, id, { timeout: 18000 })
    const shot = await p.evaluate((id) => {
      const x = window.kinBoard.get(id)
      window.kinBoard.clear(id)
      return x
    }, id)
    save(mode + '-' + id + '.png', Buffer.from(shot.bitmap.split(',')[1], 'base64'))
    const { bitmap, ...data } = shot
    rows.push({ id, ...data })
    return data
  }
  const state = () => p.evaluate(() => window.kinBoard.state())
  const arm = (id, delay, independent = false, baseline = true) =>
    p.evaluate(([a, b, c, d]) => window.kinBoard.arm(a, b, c, d), [id, delay, independent, baseline])
  const png = async (id) => p.screenshot({ path: path.join(dir, mode + '-' + id + '.png') })
  try {
    await attach(p)
    for (const [i, [m, id, delay]] of actions.entries()) {
      await arm(id, reduced ? (id === 'move' ? 145 : 200) : delay)
      await move(m)
      await ply(i + 1)
      const captured = await grab(id)
      console.log(mode, id, 'clock', captured.elapsed, 'pixels', captured.changed, 'flakes', captured.flakes)
      // The rule ledger changes at the point of impact, before the renderer
      // releases the move lock. In software WebGL, wall time may be much
      // longer than stage time: wait for the public move to actually finish.
      await p.waitForFunction(() => window.kinBoard.state().locked === false, null, { timeout: 20000 })
    }
    const summary = await state()
    assert.equal(summary.power, power)
    assert.equal(summary.travels.length, 3)
    assert.deepEqual(
      summary.travels.map((x) => [x.capture, x.check, x.end]),
      [
        [true, false, false],
        [false, false, false],
        [false, true, false],
      ]
    )
    assert.equal(summary.check, true)
    assert.equal(summary.lost, false)
    assert.equal(summary.gl, 0)
    await click('支招')
    await loc('.hintbox').waitFor()
    await arm('hint', 245, true)
    await grab('hint')
    if (mode === 'normal') await png('hint-ui')
    await ply(3)
    await click('悔棋')
    await ply(2)
    await p.waitForFunction(() => window.kinBoard.state().fx?.active === false, null, { timeout: 16000 })
    const undo = await state()
    assert.equal(undo.check, false)
    assert.equal(await loc('.hintbox').count(), 0)
    assert.equal(undo.travels.length, 3)
    if (mode === 'normal') {
      await click('棋谱', 'nav')
      await title('下步')
      await ply(1)
      await title('返回实战')
      await ply(2)
      const pick = async (key) => {
        const i = weather.indexOf(key)
        const regex = [/听竹山房/, /赤壁烽烟/, /云阙月华/][i]
        await click('场景')
        // First menu entry is dawn, but fall back to actual known titles.
        const matches = loc('.scenes button').filter({ hasText: regex })
        if ((await matches.count()) === 1) await matches.click()
        else
          await loc('.scenes button')
            .filter({ has: loc('img[src*="' + key + '"]') })
            .click()
        await p.waitForFunction((k) => window.kinBoard.state().key === k, key)
      }
      await p.setViewportSize({ width: 860, height: 560 })
      await wait(500)
      const series = []
      for (let pass = 0; pass < 2; pass++) {
        for (const key of weather) {
          await pick(key)
          if (pass === 0) {
            await arm(key + '-weather', 215, true)
            const shot = await grab(key + '-weather')
            console.log('weather', key, shot.changed, shot.counts)
          }
          await wait(1075)
          series.push(await state())
          if (pass === 0) await png(key + '-ui')
          await ply(2)
        }
      }
      const warm = series[2].memory,
        again = series[5].memory
      assert(again.geometries <= warm.geometries + 12, JSON.stringify({ warm, again }))
      assert(again.textures <= warm.textures + 3, JSON.stringify({ warm, again }))
      assert(series.every((x) => !x.lost && x.gl === 0))
      saveJSON('weather-reload.json', series)
      await p.setViewportSize({ width: 568, height: 320 })
      await wait(900)
      await ply(2)
      await png('568x320-ui')
    } else {
      await p.setViewportSize({ width: 390, height: 844 })
      await p.waitForFunction(() => window.kinBoard.state().idle, null, { timeout: 18000 })
      await wait(420)
      const start = await state()
      await wait(640)
      const end = await state()
      assert.equal(start.render.frame, end.render.frame, mode + ' idle did not stop rendering')
    }
    assert.deepEqual(d.errors, [])
    await d.close()
    const report = { mode, rows, summary, undo }
    saveJSON('board-' + mode + '.json', report)
    console.log(
      'OK board',
      mode,
      'real capture, move, check, hint, undo' + (mode === 'normal' ? ', replay + 6 scene choices' : ' & idle')
    )
    return report
  } catch (error) {
    try {
      await png('failure')
      console.log('board failure', mode, d.errors, (await loc('body').innerText()).slice(-360))
    } finally {
      await p.close()
    }
    throw error
  }
}
