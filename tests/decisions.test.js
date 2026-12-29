const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {
  draft,
  check,
  requirePass,
} = require('../plugins/appforge/lib/decisions')

function fixture(t) {
  const dir = fs.mkdtempSync(
    path.join(require('node:os').tmpdir(), 'decision-test-'),
  )
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const put = (name, data) =>
    fs.writeFileSync(
      path.join(dir, name),
      typeof data === 'string' ? data : JSON.stringify(data),
    )
  const source = {
    id: 'a',
    kind: 'web',
    url: 'https://example.org/catalog',
    title: 'Index',
    locator: 'first link',
    observation: 'ink #123 on hover',
  }
  put('sources.json', [source])
  const css =
    '/* @ref a | Printed ink */a{color:#123;color:var(--ink)}@media (width < 700px){/* @ref a | Underline the focused object */a:focus{text-decoration:underline}}'
  put('style.css', css)
  put(
    'index.html',
    '<style>/* @ref a | Print */body{margin:0}</style><a data-ref="@ref a | link" style="border:0">A</a>',
  )
  return { dir, put, css, source }
}
test('trace cascade including inline, nested responsive states and fallbacks, then catch a single changed underline', (t) => {
  const { dir, put, css, source } = fixture(t)
  const map = draft(dir, 'web')
  assert.equal(Object.keys(map.inventory).length, 5)
  put('references.json', map)
  assert(requirePass(dir, 'web', [source]).passed)
  assert(
    !check(dir, 'web', [{ ...source, url: 'https://example.org/other' }])
      .passed,
  )
  put('style.css', css.replace('underline', 'none'))
  assert.match(check(dir, 'web').issues.join(' '), /text-decoration/)
  put('style.css', css + 'a:hover{outline:2px solid purple}')
  put('references.json', draft(dir, 'web'))
  assert.match(check(dir, 'web').issues.join(' '), /outline/)
  put(
    'style.css',
    css + '/* @ref a | Same ink */a:hover{outline:2px solid #123}',
  )
  put('references.json', draft(dir, 'web'))
  assert(check(dir, 'web').passed)
  put(
    'style.css',
    css + '/* @ref a | Same ink */a:hover{outline:2px solid #5029ce}',
  )
  put('references.json', draft(dir, 'web'))
  assert.match(check(dir, 'web').issues.join(' '), /#5029ce/)
})
test('unmapped runtime changes, cross-branch references and game file drift block re-use', (t) => {
  const { dir, put, source } = fixture(t)
  put('dynamic.json', { inventory: { 'runtime/mark': '#abc' }, rules: [] })
  put('references.json', draft(dir, 'web'))
  assert(!check(dir, 'web').passed)
  const game = {
    kind: 'game',
    sources: [source],
    inventory: { swing: 'gravity' },
    rules: [
      { keys: ['swing'], values: ['gravity'], sources: ['a'], reason: 'arc' },
    ],
  }
  put('decisions.json', game)
  put('references.json', draft(dir, 'game'))
  assert(!check(dir, 'game').passed)
  game.sources[0].kind = 'game'
  put('decisions.json', game)
  put('main.gd', 'const g=10')
  put('references.json', draft(dir, 'game'))
  assert(check(dir, 'game').passed)
  put('main.gd', 'const g=100')
  assert.match(check(dir, 'game').issues.join(' '), /main.gd/)
})
