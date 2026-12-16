import { strict as assert } from 'node:assert'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

// Traverse only the new stage and sound design. Reject an out-of-scope dependency
// before opening it; Three and pure chess rules are the only shared foundations.
test('重制 · 画面和音色的实际导入树不得回到旧演出、纹理或模型', (t) => {
  const root = fileURLToPath(new URL('../src/', import.meta.url))
  const seen = new Set<string>()
  const visit = (file: string) => {
    if (seen.has(file)) return
    const name = file.slice(root.length).split(sep).join('/')
    assert(
      file.startsWith(root) && /^(?:world\/film\.ts|world\/renewed\/.+\.ts|game\/.+\.ts)$/.test(name),
      'unexpected source ' + file
    )
    seen.add(file)
    const content = readFileSync(file, 'utf8')
    const module = ts.createSourceFile(name, content, ts.ScriptTarget.Latest, true)
    const follow = (path: ts.Expression) => {
      assert(ts.isStringLiteralLike(path), 'unknown dynamic module in ' + name)
      const ref = path.text
      if (/^three(?:\/|$)/.test(ref)) return
      assert(ref.startsWith('.'), 'unexpected dependency: ' + name + ' → ' + ref)
      const base = resolve(dirname(file), ref)
      const next = [base + '.ts', base + '/index.ts', base].find((x) => x.endsWith('.ts') && existsSync(x))
      assert(next, 'unknown or non-code dependency: ' + name + ' → ' + ref)
      visit(resolve(next))
    }
    const inspect = (node: ts.Node) => {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (node.moduleSpecifier) follow(node.moduleSpecifier)
      }
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword)
        follow(node.arguments[0])
      ts.forEachChild(node, inspect)
    }
    inspect(module)
  }
  visit(resolve(root, 'world/film.ts'))
  const live = [...seen].filter((f) => f.includes(sep + 'renewed' + sep))
  assert(live.length > 1, 'film.ts did not load renewed scene modules')
  visit(resolve(root, 'world/renewed/directorSound.ts'))
  t.diagnostic(
    [...seen]
      .map((f) => f.slice(root.length).split(sep).join('/'))
      .sort()
      .join(', ')
  )
})
