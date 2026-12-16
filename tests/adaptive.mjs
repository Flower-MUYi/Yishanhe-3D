import { strict as assert } from 'node:assert'
import { desk, launch } from './ui-driver.mjs'
const browser = await launch()
const sizes = [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 720],
  [1200, 670],
  [1024, 768],
  [900, 720],
  [900, 580],
  [860, 580],
  [768, 1024],
  [768, 960],
  [600, 800],
  [440, 920],
  [390, 844],
  [375, 667],
  [360, 740],
  [320, 568],
  [915, 412],
  [844, 390],
  [740, 360],
  [667, 375],
  [568, 320],
]
const issues = []
try {
  const { p, click, wait, shot, close, move, dialog, title } = await desk(browser, 1200, 820, {
    power: true,
    films: false,
  })
  async function check(name, subset) {
    for (const [width, height] of subset) {
      await p.setViewportSize({ width, height })
      await wait(225)
      const faults = await p.evaluate(() => {
        const problems = []
        const controls = Array.from(document.querySelectorAll('.interface button')).filter(
          (b) => b.getBoundingClientRect().width && getComputedStyle(b).visibility !== 'hidden'
        )
        const name = (b) => b.title || b.innerText.slice(0, 6) || b.className
        const field = document.getElementById('field').getBoundingClientRect()
        if (Math.min(field.width, field.height) < 165)
          problems.push('small board ' + field.width + 'x' + field.height)
        for (const [i, a] of controls.entries()) {
          const r = a.getBoundingClientRect()
          if (Math.min(r.left, r.top, innerWidth - r.right, innerHeight - r.bottom) < -1)
            problems.push('offscreen ' + name(a))
          if (a.closest('nav')) {
            const range = document.createRange()
            range.selectNodeContents(a)
            const text = range.getBoundingClientRect()
            if (text.left < r.left - 1 || text.right > r.right + 1) problems.push('nav text ' + name(a))
          } else if (a.scrollWidth > a.clientWidth + 4 && !a.closest('.ledger'))
            problems.push('overflow ' + name(a))
          for (const b of controls.slice(i + 1)) {
            if (a.contains(b) || b.contains(a)) continue
            const s = b.getBoundingClientRect()
            const x = Math.min(r.right, s.right) - Math.max(r.left, s.left)
            const y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top)
            if (x > 4 && y > 4) problems.push('overlap ' + name(a) + ' ' + name(b))
          }
        }
        return problems
      })
      if (faults.length) {
        console.log(name, width, height, faults)
        issues.push([name, width, height, faults])
        await shot('layout-' + name + '-' + width + '-' + height)
      }
    }
  }
  await check('table', sizes)
  await p.setViewportSize({ width: 1200, height: 820 })
  await wait(400)
  await click('新对局')
  await dialog('同屏双人')
  await dialog('开始新局')
  await wait(560)
  await move('b2e2')
  await wait(810)
  await click('棋谱', 'nav')
  await wait(370)
  await check(
    'review',
    sizes.filter(([w]) => w < 1250)
  )
  await title('返回实战')
  await click('残局工坊', 'nav')
  await wait(350)
  await check(
    'editor',
    sizes.filter(([w]) => w < 1250)
  )
  await close()
  assert.equal(issues.length, 0)
  console.log('OK adaptive controls', sizes.length + sizes.filter(([w]) => w < 1250).length * 2)
} finally {
  await browser.close()
}
