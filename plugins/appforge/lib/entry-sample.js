// Opt-in inspection for a maker's local, interactive HTML. Never run submissions.
// The first viewport can differ from a static board at either breakpoint.
const { assert, files, hash } = require('./files')
const { serveLocal } = require('./probe')
const review = require('./design-review')
const screens = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
  { width: 1280, height: 720 },
]

async function capture(browser, source, manifest, pixels) {
  assert(Object.hasOwn(manifest, 'demo.html'), 'Include a working first visit at editable/demo.html')
  const rows = []
  for (const viewport of screens) {
    const touch = viewport.width < 600
    const context = await browser.newContext({
      viewport,
      hasTouch: touch,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      acceptDownloads: false,
    })
    try {
      const url = await serveLocal(context, source, 'demo.html', manifest)
      const page = await context.newPage()
      const errors = []
      const code = new Set(['demo.html'])
      page.on('response', (response) => {
        if (!['stylesheet', 'script'].includes(response.request().resourceType())) return
        const u = new URL(response.url())
        if (!u.href.startsWith(new URL(url).origin + '/')) return
        const name = decodeURIComponent(u.pathname.slice(1))
        if (Object.hasOwn(manifest, name)) code.add(name)
      })
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('requestfailed', (r) => errors.push('Missing local asset ' + r.url().slice(0, 200)))
      page.setDefaultTimeout(12000)
      await page.goto(url)
      const metrics = await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.images]
            .filter((el) => {
              const r = el.getBoundingClientRect()
              return r.width && r.height && r.top < innerHeight && r.bottom > 0
            })
            .map((el) => el.decode()),
        )
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          layout: innerWidth,
          content: document.body.innerText.trim().length,
          top: scrollY,
        }
      })
      const label = 'demo.html at ' + viewport.width + 'px'
      assert(metrics.layout === viewport.width && metrics.overflow <= 1, label + ' overflows horizontally')
      assert(
        metrics.content && metrics.top === 0,
        label + ' needs a readable start at normal scroll position',
      )
      const shot = await page.screenshot({ animations: 'disabled', caret: 'hide' })
      const row = await review.capture(page, 'html', { x: 0, y: 0, ...viewport }, shot)
      review.inspectVectors(source, row)
      const file = 'entry-' + viewport.width + '.png'
      pixels[file] = shot
      const hover = []
      if (viewport === screens[0]) {
        // Inspect one visible instance per control type. Never click, follow links
        // or infer that the full sequence works from a successful pointer move.
        const controls = page.locator('a[href],button,[role=button],[role=link]')
        const indexes = await controls.evaluateAll((els) => {
          const keys = new Set(),
            take = []
          els.forEach((el, i) => {
            const r = el.getBoundingClientRect(),
              key = [el.tagName, el.className, el.closest('nav,header,footer')?.tagName].join('/')
            if (
              !r.width ||
              !r.height ||
              r.top < 0 ||
              r.bottom > innerHeight ||
              !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
              keys.has(key) ||
              take.length >= 4
            )
              return
            keys.add(key)
            take.push(i)
          })
          return take
        })
        for (const i of indexes) {
          const box = await controls.nth(i).boundingBox()
          if (!box) continue
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
          await page.evaluate(
            () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
          )
          hover.push(await review.product(page))
        }
      }
      assert(!errors.length, label + ': ' + errors.join(', '))
      rows.push({ ...viewport, digest: hash(shot), reading: row, hover, code: [...code].sort() })
    } finally {
      await context.close()
    }
  }
  return rows
}

function check(rows, brief, documentary, photoVisible) {
  assert(
    rows?.length === screens.length,
    'Run sheet-render with --sample to inspect the working first visit on desktop, phone and short laptop',
  )
  for (const [i, { width, height }] of screens.entries()) {
    const item = rows[i]
    const where = 'demo.html at ' + width + 'px'
    assert(
      item?.width === width &&
        item.height === height &&
        item.digest &&
        item.reading?.text &&
        Array.isArray(item.hover),
      'Capture a readable ' + where,
    )
    const problems = review.assess({ product: item.reading }, brief).filter((f) => f.blocking)
    assert(
      !problems.length,
      where + ' needs editing: ' + problems.map((f) => f.code + ' ' + f.evidence).join(', '),
    )
    if (documentary)
      assert(
        photoVisible(item.reading.media, [0, 0, width, height], height),
        'Ensure the subject photograph is visible in the first viewport of ' + where,
      )
    for (const state of item.hover) review.enforce(state, brief, where + ' on hover')
  }
}
// Only the verified viewport captures travel to the comparison. A receipt
// may never select its own input or output pathname.
function archive(receipt, report, dest) {
  const fs = require('node:fs'),
    path = require('node:path')
  const { inside, png } = require('./files')
  for (const [i, { width, height }] of screens.entries()) {
    const name = 'entry-' + width + '.png'
    const file = inside(path.dirname(receipt), name)
    const bytes = fs.readFileSync(file)
    assert(hash(bytes) === report[i].digest, 'Use the same viewport image as the receipt: ' + name)
    const image = png(file)
    assert(
      image.width === width && image.height === height,
      'Use the same viewport image as the receipt: ' + name,
    )
    fs.writeFileSync(path.join(dest, name), bytes, { flag: 'wx' })
  }
}
// A keyboard or recovery fix need not change the resting image. Only code
// loaded by the actual sample counts. The curator still has to replay the fix.
function revised(previous, manifest, rows) {
  if (!previous || !manifest['demo.html'] || !rows?.length) return false
  const before = files(previous)
  return (
    !!before['demo.html'] &&
    rows.some((row) =>
      row.code?.some((name) => Object.hasOwn(manifest, name) && before[name] !== manifest[name]),
    )
  )
}
module.exports = { capture, check, archive, revised }
