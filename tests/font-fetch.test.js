const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const fontFetch = require('../plugins/appforge/lib/font-fetch')

// Minimal valid wOF2 magic header buffer for offline mock download tests
const FAKE_WOFF2 = Buffer.concat([Buffer.from('wOF2', 'ascii'), Buffer.alloc(64, 0x42)])

test('font-search filters non-cliche open-source fonts by script, category, and indie foundries', async () => {
  const cyrDisplay = await fontFetch.search({ script: 'cyrillic', category: 'display', offline: true })
  assert.ok(cyrDisplay.count >= 4, 'Expected multiple Cyrillic display fonts')
  assert.ok(cyrDisplay.fonts.every((f) => f.scripts.includes('cyrillic') && f.category === 'display'))
  assert.ok(cyrDisplay.fonts.some((f) => f.family === 'Unbounded'))

  const editorial = await fontFetch.search({ query: 'editorial', script: 'cyrillic', offline: true })
  assert.ok(editorial.count >= 3)
  assert.ok(editorial.fonts.some((f) => f.family === 'Spectral'))
  assert.equal(editorial.fonts.some((f) => f.family === 'Cormorant Garamond'), false, 'Overused AI default should be filtered unless explicitly queried')

  const foundries = await fontFetch.search({ foundries: true })
  assert.equal(foundries.mode, 'indie-foundries')
  assert.ok(foundries.count >= 5)
})

test('font-fetch downloads CSS2 woff2 subsets locally, rewrites fonts.css, and enforces required script', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-font-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))

  const mockCss = `/* cyrillic */
@font-face {
  font-family: 'Unbounded';
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url(https://fonts.gstatic.test/unbounded-cyr.woff2) format('woff2');
  unicode-range: U+0301, U+0400-045F;
}
/* latin */
@font-face {
  font-family: 'Unbounded';
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url(https://fonts.gstatic.test/unbounded-lat.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}`

  const latinOnlyCss = `/* latin */
@font-face {
  font-family: 'Syne';
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(https://fonts.gstatic.test/syne-lat.woff2) format('woff2');
}`

  const mockFetcher = async (url) => {
    if (url.includes('family=Unbounded')) {
      return { ok: true, status: 200, text: async () => mockCss }
    }
    if (url.includes('family=Syne')) {
      return { ok: true, status: 200, text: async () => latinOnlyCss }
    }
    if (url.endsWith('.woff2')) {
      return { ok: true, status: 200, arrayBuffer: async () => FAKE_WOFF2 }
    }
    return { ok: false, status: 404 }
  }

  const out = path.join(dir, 'fonts')
  const res = await fontFetch.fetchFont('Unbounded', out, {
    weights: '600',
    script: 'cyrillic',
    noSpecimen: true,
    fetcher: mockFetcher,
  })
  assert.equal(res.family, 'Unbounded')
  assert.equal(res.filesCount, 2)
  assert.deepEqual(res.scripts.sort(), ['cyrillic', 'latin'])
  assert.ok(fs.existsSync(res.cssFile))
  assert.ok(fs.existsSync(res.manifestFile))
  const css = fs.readFileSync(res.cssFile, 'utf8')
  assert.match(css, /url\(\.\/unbounded-1-cyrillic\.woff2\)/)
  assert.match(css, /url\(\.\/unbounded-2-latin\.woff2\)/)
  assert.doesNotMatch(css, /fonts\.gstatic\.test/)

  const manifest = JSON.parse(fs.readFileSync(res.manifestFile, 'utf8'))
  assert.equal(manifest.fonts.length, 1)
  assert.equal(manifest.fonts[0].files.length, 2)

  // Latin-only font MUST fail loudly when cyrillic script is required
  await assert.rejects(
    () =>
      fontFetch.fetchFont('Syne', out, {
        weights: '700',
        script: 'cyrillic',
        noSpecimen: true,
        fetcher: mockFetcher,
      }),
    /does not provide required script "cyrillic"/,
  )

  // Direct URL mode for indie foundries
  const direct = await fontFetch.fetchFont('IndieSans', out, {
    url: 'https://foundry.test/indiesans.woff2',
    weights: '500',
    noSpecimen: true,
    fetcher: mockFetcher,
  })
  assert.equal(direct.filesCount, 1)
  const mergedCss = fs.readFileSync(direct.cssFile, 'utf8')
  assert.match(mergedCss, /font-family: 'IndieSans'/)
  assert.match(mergedCss, /font-family: 'Unbounded'/)
})
