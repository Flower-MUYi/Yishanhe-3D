import { chromium } from 'playwright'
import fs from 'node:fs'
import * as T from 'three'
import { fromUci } from '../src/game/rules.ts'
export const base = process.env.XQ_URL || 'http://127.0.0.1:5188/'
export const output = '.test-output'
fs.mkdirSync(output, { recursive: true })
export function launch() {
  return chromium.launch({
    channel: process.env.BROWSER || 'chrome',
    headless: true,
    args: [
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  })
}
export async function desk(browser, width = 1440, height = 900, settings = {}, inject) {
  const p = await browser.newPage({ viewport: { width, height } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type()))
      console.log(
        'browser',
        m
          .text()
          .replace(/\?[^'\s]+/g, '')
          .slice(0, 185)
      )
  })
  p.setDefaultTimeout(13000)
  await p.addInitScript(
    (prefs) => localStorage.setItem('ysh.prefs', JSON.stringify({ audio: false, ...prefs })),
    settings
  )
  if (inject) await inject(p)
  const go = async (url = base) => {
    await p.goto(url, { waitUntil: 'domcontentloaded' })
    await p.locator('main[data-ready=true]').waitFor({ timeout: 30000 })
    await wait(470)
  }
  const wait = (n) => p.waitForTimeout(n)
  const loc = (s) => p.locator(s)
  const button = (name, scope = 'main') => loc(scope).getByRole('button', { name, exact: true })
  const click = (name, scope) => button(name, scope).click()
  const title = (t) =>
    loc('button[title="' + t + '"]:visible')
      .first()
      .click()
  const shot = async (name) => {
    await wait(170)
    await p.screenshot({ path: output + '/' + name + '.png' })
  }
  const ply = (n) => loc('main[data-ply="' + n + '"]').waitFor()
  // Independent projection of board intersections, for actual pointer input.
  async function square(i, flip = false) {
    const area = await p.locator('#field').boundingBox()
    const camera = new T.PerspectiveCamera(21, 1, 0.3, 100)
    const pitch = p.viewportSize().width < 700 ? 0.32 : 0.49
    camera.position.setFromSphericalCoords(33, pitch, flip ? Math.PI : 0)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const project = (q) => {
      q.applyMatrix4(camera.matrixWorldInverse)
      return q.multiplyScalar(-33 / q.z)
    }
    const corners = []
    for (const x of [-4.89, 4.89])
      for (const z of [-5.65, 5.65])
        for (const y of [-0.48, 0.15]) corners.push(project(new T.Vector3(x, y, z)))
    const { min, max } = new T.Box3().setFromPoints(corners)
    const scale = Math.min(area.width / (max.x - min.x), area.height / (max.y - min.y)) * 0.989
    const pt = project(new T.Vector3((i % 9) - 4, 0.14, Math.floor(i / 9) - 4.5))
    await p.mouse.click(
      area.x + area.width / 2 + (pt.x - (min.x + max.x) / 2) * scale,
      area.y + area.height / 2 - (pt.y - (min.y + max.y) / 2) * scale
    )
  }
  async function move(m, flip = false) {
    const v = typeof m === 'string' ? fromUci(m) : m
    await square(v.from, flip)
    await wait(110)
    await square(v.to, flip)
  }
  const close = async () => {
    await p.close()
    if (errors.length) throw Error(errors.join('\n'))
  }
  const dialog = (name) => click(name, '.dialog')
  const gotoModal = async (name) => {
    await click(name)
    await wait(220)
  }
  const confirm = async () => {
    await loc('.confirm .primary').click()
    await wait(330)
  }
  await go()
  return {
    p,
    errors,
    go,
    wait,
    loc,
    button,
    click,
    title,
    shot,
    ply,
    square,
    move,
    close,
    dialog,
    gotoModal,
    confirm,
  }
}
