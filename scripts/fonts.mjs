// Build small local web subsets from the OFL fonts listed in CREDITS.md.
import fs from 'node:fs'
import { studies } from '../src/game/studies.ts'
import ot from 'opentype.js'
import path from 'node:path'
import os from 'node:os'
const text =
  '中国象棋山河弈楚汉漢界红黑开局新方行对战先后步手绝杀演武工坊谱复盘揭联机将军胜负和重来再一我落子当前提将帅仕相马车炮兵士象卒帥俥傌將車馬砲吃困毙解胜平局终破着打杀双错闷宫面笑铁门栓侧虎八角钓鱼列夹卧槽天地海底捞月底听竹翠鸣沙关明霞夜观潮云阙星桂金乌赤壁幽篁日照松风龙堂水阔浮灯满千里秋江渔火晓雾行舟飞花逐浪清茶小斋观澜鹤墨白玉玄石零一二三四五六七八九十百千第回合暗翻长捉闲禁变招试提示妙妙策输赢残弃言摘擒封'
const inscription =
  studies.map((s) => s.name + s.poem).join('') +
  '十七式绝杀中国象棋山河入局听竹山房赤壁烽烟云阙月华听风静心落子'
for (const name of ['kai', 'brush']) {
  const file = path.join(os.tmpdir(), 'xq-' + name + '.ttf')
  if (!fs.existsSync(file)) {
    const url =
      name === 'kai'
        ? 'https://raw.githubusercontent.com/lxgw/LxgwWenKai/main/fonts/TTF/LXGWWenKai-Medium.ttf'
        : 'https://raw.githubusercontent.com/google/fonts/main/ofl/mashanzheng/MaShanZheng-Regular.ttf'
    const res = await fetch(url)
    if (!res.ok) throw Error('下载字体失败')
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()))
  }
  const font = ot.parse(fs.readFileSync(file).buffer)
  const glyphs = [new ot.Glyph({ name: '.notdef', advanceWidth: font.unitsPerEm, path: new ot.Path() })]
  const paths = {}
  for (const c of new Set(text + inscription)) {
    const g = font.charToGlyph(c)
    if (!g.index) continue
    glyphs.push(
      new ot.Glyph({
        name: 'uni' + c.charCodeAt(0).toString(16),
        unicode: c.charCodeAt(0),
        advanceWidth: g.advanceWidth,
        path: g.path,
      })
    )
    if (name === 'kai' && '帥俥傌相仕炮兵將車馬象士砲卒'.includes(c))
      paths[c] = g.getPath(0, 0, 1000).toPathData(1)
  }
  if (name === 'kai') fs.writeFileSync('src/world/glyphs.json', JSON.stringify(paths))
  const subset = new ot.Font({
    familyName: 'River ' + name,
    styleName: 'Regular',
    unitsPerEm: font.unitsPerEm,
    ascender: font.ascender,
    descender: font.descender,
    glyphs,
  })
  fs.writeFileSync('public/' + name + '.otf', Buffer.from(subset.toArrayBuffer()))
}
