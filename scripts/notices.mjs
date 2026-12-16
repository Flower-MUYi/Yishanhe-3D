import fs from 'node:fs'
import path from 'node:path'

const { packages } = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'))
const texts = []
for (const [folder, pkg] of Object.entries(packages)) {
  if (!folder || pkg.dev) continue
  if (!fs.existsSync(folder)) {
    if (pkg.optional) continue
    throw Error('Missing production package: ' + folder)
  }
  const files = fs.readdirSync(folder).filter((f) => /^licen[cs]e(?:-mit)?(?:\.[^.]+)?$/i.test(f))
  if (!files.length) throw Error('License missing ' + folder)
  const name = folder.split('node_modules/').at(-1)
  const contents = files.map((f) => fs.readFileSync(path.join(folder, f), 'utf8').trim())
  texts.push([name + ' ' + pkg.version + ' (' + pkg.license + ')', ...contents].join('\n\n'))
}
fs.mkdirSync('.local', { recursive: true })
fs.writeFileSync('.local/THIRD-PARTY.txt', texts.join('\n\n' + '-'.repeat(70) + '\n\n'))
console.log('Collected notices for', texts.length, 'packages')
