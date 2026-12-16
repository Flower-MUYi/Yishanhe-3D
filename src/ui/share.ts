import QRCode from 'qrcode'
import { chars, down, real, sideName, team, type Position } from '../game/rules'
import { paper } from '../world/art'
export async function copy(t: string) {
  if (navigator.clipboard?.writeText)
    try {
      await navigator.clipboard.writeText(t)
      return
    } catch {}
  const el = document.createElement('textarea')
  el.value = t
  el.style.position = 'fixed'
  el.style.opacity = '0'
  document.body.append(el)
  el.select()
  const success = document.execCommand('copy')
  el.remove()
  if (!success) throw Error('请手动复制')
}
export async function poster(pos: Position, link: string, heading: string, sub: string, ghost: boolean) {
  const c = paper(1080, 1500)
  const g = c.createLinearGradient(0, 0, 1080, 1500)
  g.addColorStop(0, '#fdf6dc')
  g.addColorStop(1, '#e9d6a8')
  c.fillStyle = g
  c.fillRect(0, 0, 1080, 1500)
  c.strokeStyle = '#986e3e'
  c.lineWidth = 3
  c.strokeRect(22, 22, 1036, 1456)
  c.lineWidth = 1
  c.strokeRect(31, 31, 1018, 1438)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.fillStyle = '#183e36'
  c.font = '86px Brush, KaiTi, serif'
  c.fillText(heading, 540, 107)
  c.fillStyle = '#784028'
  c.font = '29px KaiTi,serif'
  c.fillText(sub, 540, 183)
  c.save()
  c.translate(132, 281)
  c.strokeStyle = '#754221'
  c.lineWidth = 2.7
  const d = 102
  const seg = (x: number, y: number, u: number, v: number) => {
    c.beginPath()
    c.moveTo(x * d, y * d)
    c.lineTo(u * d, v * d)
    c.stroke()
  }
  c.strokeRect(-10, -10, d * 8 + 20, d * 9 + 20)
  for (let i = 0; i < 10; i++) seg(0, i, 8, i)
  for (let i = 0; i < 9; i++) {
    seg(i, 0, i, 4)
    seg(i, 5, i, 9)
  }
  for (const i of [0, 8]) seg(i, 4, i, 5)
  for (const j of [0, 7]) {
    seg(3, j, 5, j + 2)
    seg(5, j, 3, j + 2)
  }
  c.font = '62px Brush,KaiTi,serif'
  c.fillText('楚 河', d * 2, 4.5 * d)
  c.fillText('汉 界', d * 6, 4.5 * d)
  pos.board.forEach((u, i) => {
    if (!u) return
    c.save()
    c.translate((i % 9) * d, Math.floor(i / 9) * d)
    const red = team(u) === 'r',
      ink = red ? '#ac2b17' : '#ffe7ad'
    c.fillStyle = red ? '#fff4d5' : '#203b38'
    c.shadowColor = '#3a1d0777'
    c.shadowBlur = 7
    c.shadowOffsetY = 5
    c.beginPath()
    c.arc(0, 0, 46, 0, Math.PI * 2)
    c.fill()
    c.shadowColor = 'transparent'
    c.strokeStyle = ink
    c.lineWidth = 2.6
    c.beginPath()
    c.arc(0, 0, 40, 0, Math.PI * 2)
    c.stroke()
    c.font = '65px Kai,KaiTi,serif'
    c.fillStyle = ink
    if (down(u) && ghost) c.globalAlpha = 0.32
    c.fillText(down(u) && !ghost ? '暗' : chars[team(u)][real(u)], 0, 4)
    c.restore()
  })
  c.restore()
  c.textAlign = 'left'
  c.fillStyle = '#173e32'
  c.font = '59px Brush,KaiTi,serif'
  c.fillText('弈山河', 90, 1329)
  c.font = '29px KaiTi,serif'
  c.fillText('中国象棋   /   ' + sideName(pos.turn) + '行棋', 90, 1401)
  let qr = true
  try {
    const q = await QRCode.toCanvas(link, {
      width: 210,
      margin: 3,
      errorCorrectionLevel: 'L',
      color: { dark: '#152c25' },
    })
    c.drawImage(q, 788, 1255)
    c.font = '25px KaiTi,serif'
    c.fillText('扫码识局', 648, 1360)
  } catch {
    qr = false
    c.fillText('请使用棋谱链接', 691, 1361)
  }
  return { src: c.canvas.toDataURL('image/png'), qr }
}
