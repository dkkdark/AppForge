const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { files, write, read } = require('../plugins/appforge/lib/files')
const { download, shape } = require('../plugins/appforge/lib/icon-fetch')
const { validateInputs } = require('../plugins/appforge/lib/artwork')
const { credits } = require('../plugins/appforge/lib/gallery-review')
const type = require('../plugins/appforge/lib/type-study')
const polish = require('../plugins/appforge/lib/polish')
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'af-craft-'))
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }))
  return dir
}
const icon =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="10" cy="10" r="7"/><path d="M16 16L21 21"/></svg>'
test('icon downloads are opt-in, from pinned releases and include portable credit', async (t) => {
  const dir = setup(t)
  const root = path.join(dir, 'icons')
  const urls = []
  const notice = fs.readFileSync(path.join(__dirname, 'fixtures/tabler-MIT.txt'), 'utf8')
  const fetcher = async (url) => {
    urls.push(url)
    return { ok: true, text: async () => (url.endsWith('LICENSE') ? notice : icon) }
  }
  const result = await download('tabler', 'search', root, 'outline', fetcher)
  assert.deepEqual(urls, [
    'https://cdn.jsdelivr.net/npm/@tabler/icons@3.64.0/LICENSE',
    'https://cdn.jsdelivr.net/npm/@tabler/icons@3.64.0/icons/outline/search.svg',
  ])
  const record = validateInputs(root, files(root), result.inputs)
  const rows = credits({ artwork: result }, String, false)
  assert.match(rows, /editable\/LICENSE\.txt/)
  assert.match(rows, /Paweł Kuna/)
  assert.equal(fs.readFileSync(path.join(root, 'LICENSE.txt'), 'utf8'), notice.replaceAll('\r\n', '\n'))
  assert.throws(() => validateInputs(root, files(root), [{ ...result.inputs[0], creator: null }]), /creator/)
  await assert.rejects(download('tabler', 'search', root, 'outline', fetcher), /fresh/)
  fs.unlinkSync(path.join(root, 'LICENSE.txt'))
  assert.throws(() => validateInputs(root, files(root), [], record), /Carry the icon licence/)
  assert.throws(
    () =>
      validateInputs(
        root,
        files(root),
        [{ file: 'search.svg', source: 'supplied', kind: 'user', rights: 'ours' }],
        record,
      ),
    /original icon credit/,
  )
})
test('icon importer rejects unexpected content, changes to licence and non-family requests', async (t) => {
  const dest = path.join(setup(t), 'wrong')
  const network = async () => ({ ok: true, text: async () => 'other terms' })
  for (const [family, items, weight, why] of [
    ['tabler', '../x', 'outline', /names/],
    ['tabler', 'x,x', 'outline', /names/],
    ['phosphor', 'x', 'bold', /licence/],
    ['https://example.test/', 'x', 'bold', /icon-fetch/],
    ['tabler', 'x', 'script', /cuts/],
  ]) {
    await assert.rejects(download(family, items, dest, weight, network), why)
  }
  assert.equal(fs.existsSync(dest), false)
  assert.doesNotThrow(() => shape(icon))
  for (const tag of [
    '<script/>',
    '<style/>',
    '<foreignObject/>',
    '<image href="https://invalid"/>',
    '<path onclick="foo"/>',
    '<g transform="url(example)"/>',
  ]) {
    assert.throws(() => shape(icon.replace('<path', tag + '<path')), /Icon|icon/)
  }
})
test('visual comparison locates a real change without requiring a decorative adjustment', () => {
  const make = () => ({ data: Buffer.alloc(24), width: 3, height: 2 })
  const a = make(),
    b = make()
  assert.equal(polish.extent(a, b), null)
  b.data[4] = 126
  b.data[23] = 255
  assert.deepEqual(polish.extent(a, b), [1, 0, 2, 2])
  assert.throws(() => polish.extent(a, { ...b, height: 1 }), /identical/)
})
test('two actual type samples use the intended glyph providers at desktop and phone sizes', async (t) => {
  const pair = [
    ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'],
    [
      '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
      '/usr/share/fonts/truetype/liberation2/LiberationSerif-Regular.ttf',
    ],
    ['/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Supplemental/Georgia.ttf'],
    ['C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/georgia.ttf'],
  ].find((items) => items.every((f) => fs.existsSync(f)))
  if (!pair) return t.skip('Requires two local test faces')
  const root = setup(t)
  // Only temporary local probes. No system font is shipped with these tests.
  fs.writeFileSync(
    path.join(root, 'notice.txt'),
    'Temporary local browser test. No distribution or public embedding.',
  )
  const fonts = pair.map((asset, i) => {
    const file = i + '.ttf'
    fs.copyFileSync(asset, path.join(root, file))
    return { family: path.basename(asset, '.ttf'), file, license: 'notice.txt', weight: 400 }
  })
  const trial = { fonts, title: 'Architecture & design', body: 'Studio <week> 12', lang: 'en' }
  const file = path.join(root, 'study.json')
  write(file, trial)
  const dest = path.join(root, 'report')
  const result = await type.run(file, dest)
  assert.deepEqual(result.unsupported, [])
  assert.match(fs.readFileSync(result.index, 'utf8'), /&?#60;week&#62;/)
  const data = read(path.join(dest, 'report.json'))
  assert.deepEqual(
    data.views.map((v) => v.width),
    [1200, 375],
  )
  assert.ok(data.faces.every((f) => f.glyphs.length && f.supported))
  write(file, { ...trial, body: '東京の講義' })
  const fallback = await type.run(file, path.join(root, 'other'))
  assert.equal(fallback.passed, false)
  assert.equal(fallback.unsupported.length, 2)
  write(file, { ...trial, fonts: [fonts[0], fonts[0]] })
  assert.throws(() => type.prepare(file, path.join(root, 'repeated')), /distinct/)
})
test('the comparison folder must stay outside the delivered web source', async (t) => {
  const root = setup(t)
  fs.writeFileSync(path.join(root, 'page.html'), '<html lang="en">')
  await assert.rejects(polish.capture(root, 'page.html', path.join(root, 'evidence')), /outside/)
})
