// Gate the deploy artifact itself, not the source tree. This runs offline after Vite.
import assert from 'node:assert/strict'
import { copyFileSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, relative } from 'node:path'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import './notices.mjs'

const root = resolve(process.argv[2] || 'dist-pages')
assert.match(relative(process.cwd(), root).replaceAll('\\', '/'), /^(?:dist-pages|\.release-check\/[\w-]+)$/)
const bytes = (file) => readFileSync(join(root, file))
const json = (file) => JSON.parse(bytes(file))
const sha256 = (data) => createHash('sha256').update(data).digest('hex')
const files = []
let size = 0
function visit(path) {
  for (const f of readdirSync(join(root, path), { withFileTypes: true })) {
    const file = path + f.name
    assert(!f.isSymbolicLink(), 'Refusing symlink in public build: ' + file)
    if (f.isDirectory()) {
      assert(/^(?:assets|tb)$/.test(file), 'Unexpected public directory: ' + file)
      visit(file + '/')
      continue
    }
    assert(f.isFile(), 'Unexpected public entry: ' + file)
    assert(
      /^(?:index\.html|seal\.svg|(?:dawn|dusk|moon)\.png|(?:kai|brush)\.otf|openings\.json|(?:KAI-)?OFL\.txt|THIRD-PARTY\.txt|\.nojekyll|tb\/[a-z]+\.json|assets\/[\w.-]+\.(?:js|css))$/.test(
        file
      ),
      'Not on public allowlist: ' + file
    )
    const length = statSync(join(root, file)).size
    assert(length > 0 || file === '.nojekyll', 'Empty file: ' + file)
    assert(length < 4 * 1024 * 1024, 'Unexpectedly large asset: ' + file)
    files.push(file)
    size += length
  }
}
const page = bytes('index.html').toString()
assert(page.includes('<script type="module"') && page.includes('id="app"'))
for (const [, link] of page.matchAll(/(?:src|href)="([^"]+)"/g)) {
  assert(link.startsWith('./') && !link.includes('..'), 'Non-portable URL: ' + link)
  assert(bytes(link).length > 0)
}
for (const name of [
  'dawn.png',
  'dusk.png',
  'moon.png',
  'kai.otf',
  'brush.otf',
  'seal.svg',
  'OFL.txt',
  'KAI-OFL.txt',
])
  assert(bytes(name).length > 0, 'Missing required game asset: ' + name)
const book = json('openings.json')
assert.equal(book.schema, 1)
assert(Object.keys(book.positions).length > 900, 'Incomplete opening book')
const db = json('tb/manifest.json')
assert.equal(db.schema, 1)
let positions = 0,
  solved = 0
for (const [key, m] of Object.entries(db.tables)) {
  assert.match(key, /^[a-z]+$/)
  assert.equal(key, m.key)
  const blob = gunzipSync(Buffer.from(json('tb/' + key + '.json').gzip, 'base64'), {
    maxOutputLength: 128 * 1024 * 1024,
  })
  assert.equal(sha256(blob), m.hash, 'Table hash: ' + key)
  assert.equal(blob.length, m.size, 'Table bytes: ' + key)
  assert.equal(m.wins + m.losses + m.unresolved, m.valid)
  positions += m.valid
  solved += m.wins + m.losses
}
assert.equal(positions, db.positions)
assert(Object.keys(db.tables).length >= 76 && positions >= 25804808, 'Incomplete tablebase')
copyFileSync('.local/THIRD-PARTY.txt', join(root, 'THIRD-PARTY.txt'))
writeFileSync(join(root, '.nojekyll'), '')
visit('')
assert(
  files.some((f) => f.startsWith('assets/think.worker-')),
  'Missing browser chess worker'
)
for (const f of files.filter((f) => f.endsWith('.js'))) {
  const script = bytes(f).toString()
  assert(!/\/api\/(?:analysis|health)/.test(script), 'Static build must not call the local engine: ' + f)
}
assert(size < 20 * 1024 * 1024, 'Check unexpected payload growth before publishing')
console.log('Static build OK:', {
  files: files.length,
  bytes: size,
  openings: Object.keys(book.positions).length,
  tables: Object.keys(db.tables).length,
  positions,
  solved,
})
