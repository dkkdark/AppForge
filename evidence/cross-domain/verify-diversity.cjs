'use strict'

const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const probe = require('../../plugins/appforge/lib/probe')
const { inspectBoard, scanSource } = require('../../plugins/appforge/lib/inspect')
const signals = require('../../plugins/appforge/lib/signals')
const studio = require('../../plugins/appforge/lib/studio')

const sizes = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
}
const origin = 'https://product.invalid/'
const products = [
  { id: 'polyrhythm-atelier', name: 'Phase', exercise: exercisePhase },
  { id: 'terracotta-monolith', name: 'Monolith', exercise: exerciseMonolith },
  { id: 'pelagic-expedition', name: 'Pelagic', exercise: exercisePelagic },
]
const entry = id => path.join(__dirname, id, 'index.html')

async function openView(page, name) {
  const tab = page.locator(`[data-testid="view-tab"][data-view="${name}"]`)
  await tab.click()
  assert.equal(await tab.getAttribute('aria-pressed'), 'true', name)
  assert.equal(await page.locator(`[data-panel="${name}"]`).isVisible(), true, name)
  assert.equal(await page.locator('[data-panel]:visible').count(), 1, name)
}

async function exercisePhase(page, actions) {
  const tempo = page.getByTestId('tempo-input')
  const ratio = page.getByTestId('ratio-select')
  const pad = page.getByTestId('step-cell').nth(4)
  await openView(page, 'library')
  await page.getByTestId('preset-btn').nth(1).click()
  assert.equal(await ratio.inputValue(), '2:3')
  assert.equal(await tempo.inputValue(), '84')
  actions.push('Load reverse hemiola from the library')

  await tempo.fill('126')
  await tempo.press('Enter')
  await ratio.selectOption('5:4')
  assert.equal(await page.innerText('#outer'), '5')
  assert.equal(await page.innerText('#inner'), '4')
  assert.equal(await pad.getAttribute('aria-pressed'), 'false')
  await pad.click()
  assert.equal(await pad.getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('#accentCount').textContent(), '2 active')
  actions.push('Change tempo and ratio and activate the fifth accent')

  await page.click('#play')
  await page.waitForFunction(() => {
    const active = document.querySelector('[data-testid="step-cell"][aria-current="step"]')
    if (!active || !active.getClientRects().length) return false
    const style = getComputedStyle(active)
    if (style.outlineStyle === 'none' || parseFloat(style.outlineWidth) <= 0) return false
    window.observedAccentSteps ??= new Set()
    window.observedAccentSteps.add(active.textContent)
    return window.observedAccentSteps.size === 12
  }, undefined, { timeout: 12000 })
  await page.click('#play')
  assert.equal(await page.locator('[aria-current="step"]').count(), 0)
  assert.equal(await page.getAttribute('#play', 'aria-pressed'), 'false')
  actions.push('Observe all twelve highlighted steps and stop the visual timer')

  await page.fill('#name', 'Cross-domain study')
  await page.getByTestId('save-btn').click()
  assert.match(await page.innerText('#status'), /Saved Cross-domain study/)
  await page.reload()
  assert.equal(await tempo.inputValue(), '126')
  assert.equal(await ratio.inputValue(), '5:4')
  assert.equal(await pad.getAttribute('aria-pressed'), 'true')
  assert.equal(await page.getAttribute('#play', 'aria-pressed'), 'false')
  await openView(page, 'library')
  assert.match(await page.innerText('#saved'), /Cross-domain study/)
  actions.push('Restore the saved study and stopped timer after reload')
}

async function exerciseMonolith(page, actions) {
  const cards = page.locator('[data-testid="ceramic-item"]:visible')
  assert.equal(await cards.count(), 8)
  await page.locator('[data-filter="Gloss"]').click()
  assert.deepEqual(await cards.evaluateAll(items => items.map(item => item.dataset.finish)), ['Gloss', 'Gloss'])
  actions.push('Filter the catalogue to two gloss finishes')

  await openView(page, 'estimator')
  const area = page.getByTestId('area-input')
  const total = page.getByTestId('estimate-total')
  await area.fill('0')
  assert.equal(await area.getAttribute('aria-invalid'), 'true')
  assert.equal(await total.innerText(), '—')
  await area.fill('14')
  const boxes = Math.ceil(14 * 1.15 / 0.81)
  assert.equal(await page.getByTestId('box-count').innerText(), String(boxes))
  const yen = amount => '¥' + amount.toLocaleString('en-US')
  assert.equal(await total.innerText(), yen(boxes * 23000))
  actions.push('Reject zero area and calculate full boxes with cutting allowance')

  await openView(page, 'studio')
  await page.getByTestId('glaze-select').selectOption('celadon')
  assert.equal(await page.getAttribute('#preview', 'data-glaze'), 'celadon')
  const light = page.getByTestId('light-slider')
  const relief = page.locator('#relief')
  const sampleLight = () => relief.evaluate(async canvas => {
    await new Promise(requestAnimationFrame)
    return Array.from(canvas.getContext('2d').getImageData(100, 100, 80, 1).data)
  })
  const before = await sampleLight()
  await light.press('End')
  assert.equal(await light.inputValue(), '80')
  assert.notDeepEqual(await sampleLight(), before)
  await openView(page, 'estimator')
  assert.equal(await total.innerText(), yen(boxes * 26500))
  actions.push('Relight the celadon relief and verify the updated estimate')

  await page.locator('#estimator [data-testid="sample-toggle"]').click()
  const count = page.getByTestId('sample-count')
  assert.equal(await count.innerText(), '1')
  await page.reload()
  assert.equal(await count.innerText(), '1')
  await openView(page, 'samples')
  const tray = await page.innerText('#tray')
  assert.match(tray, /Celadon/)
  assert.match(tray, /MR-45/)
  actions.push('Restore the selected profile and glaze on the sample board')
}

async function exercisePelagic(page, actions) {
  const markers = page.locator('#markers [data-testid="station-item"]')
  assert.equal(await markers.count(), 8)
  const overlap = await markers.evaluateAll(items => {
    const nav = document.querySelector('nav').getBoundingClientRect()
    return items.some(item => {
      const r = item.getBoundingClientRect()
      return r.left < nav.right && r.right > nav.left && r.top < nav.bottom && r.bottom > nav.top
    })
  })
  assert.equal(overlap, false, 'Navigation obscures a research buoy')
  await markers.first().click()
  assert.match(await page.innerText('#stationName'), /Skerry/)
  await page.getByTestId('depth-slider').press('End')
  assert.match(await page.getByTestId('depth-profile').getAttribute('aria-label'), /4200 metres/)
  await openView(page, 'lab')
  assert.match(await page.innerText('#sensors'), /Below seabed/)
  actions.push('Inspect the Skerry cast below the local seabed')

  await openView(page, 'compare')
  await page.getByTestId('filter-chip').filter({ hasText: 'Basin' }).click()
  const stations = page.locator('#collection [data-testid="station-item"]')
  assert.equal(await stations.count(), 2)
  await page.getByTestId('compare-toggle').click()
  await stations.nth(1).click()
  assert.equal(await page.locator('#pair article').count(), 2)
  assert.match(await page.innerText('#difference'), /Difference from Drift/)
  actions.push('Filter basin stations and compare Drift with Rift')

  await openView(page, 'route')
  const add = page.getByTestId('waypoint-add')
  const calls = page.getByTestId('waypoint-list').locator('strong')
  for (const id of ['0', '1']) {
    await page.selectOption('#routeStation', id)
    await add.click()
    assert.equal(await add.isDisabled(), true)
  }
  await page.selectOption('#speed', '12')
  assert.deepEqual(await calls.allTextContents(), ['Skerry', 'Fjord'])
  const distance = parseFloat(await page.locator('#totals strong').first().innerText())
  assert.ok(distance > 0, 'Expected a nonzero sailing distance')
  actions.push('Plan two calls and prevent consecutive duplicate waypoints')
  await page.reload()
  await openView(page, 'route')
  assert.deepEqual(await calls.allTextContents(), ['Skerry', 'Fjord'])
  assert.equal(await page.inputValue('#speed'), '12')
  assert.equal(parseFloat(await page.locator('#totals strong').first().innerText()), distance)
  actions.push('Restore route order, sailing distance and vessel speed')
}

function inspectSource(id) {
  const source = scanSource(path.dirname(entry(id)), '', { production: true })
  const { mediaSignals, motionSignals, visualRichness, productDepth } = source
  assert.equal(visualRichness.sterilePlainSource, false, id)
  assert.ok(mediaSignals.count >= 2 && mediaSignals.hasCanvas, `${id} media coverage`)
  assert.ok(motionSignals.count >= 2 && motionSignals.hasReducedMotion, `${id} motion coverage`)
  assert.equal(productDepth.shallowLandingWarning, null, id)
  assert.ok(productDepth.interactiveControls >= 6 && productDepth.viewsOrPanels >= 2, `${id} product depth`)
  assert.deepEqual(source.stubs, [], id)
  if (id === 'pelagic-expedition') assert.equal(mediaSignals.hasRichSvg, true, id)
  if (id === 'polyrhythm-atelier') {
    assert.equal(motionSignals.hasFrameLoop, true, id)
    assert.doesNotMatch(fs.readFileSync(entry(id), 'utf8'), /\b(?:webkitAudioContext|AudioContext|OfflineAudioContext|AudioWorklet|createOscillator)\b|<audio\b/i)
  }
  return source
}

function inspectCapture(image, size) {
  const board = inspectBoard(image)
  assert.equal(board.width, size.width, image)
  assert.equal(board.height, size.height, image)
  assert.deepEqual(board.findings, [], image)
  assert.equal(board.slopScore.level, 'clean', image)
  assert.equal(board.visualRichness.sterilePlainCanvas, false, image)
  assert.ok(board.visualRichness.score >= 0.35, `${image} richness ${board.visualRichness.score}`)
  assert.equal(board.layoutSkeleton.isTopbarTableInspector, false, image)
  return board
}

async function capture(browser, product, viewport, outDir) {
  const { id, exercise } = product
  const size = sizes[viewport]
  const mobile = viewport === 'mobile'
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile,
    serviceWorkers: 'block', acceptDownloads: false, offline: true,
  })
  const externalRequests = []
  const errors = []
  const interactions = []
  try {
    await context.routeWebSocket('**/*', socket => {
      externalRequests.push(socket.url())
      return socket.close()
    })
    await context.route('**/*', route => {
      const request = route.request()
      if (request.url() === origin && request.method() === 'GET' && request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        return route.fulfill({ path: entry(id), contentType: 'text/html; charset=utf-8' })
      }
      externalRequests.push(request.url())
      return route.abort()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(origin)
    const opening = await page.evaluate(async () => {
      await document.fonts.ready
      const finite = document.getAnimations().filter(animation => Number.isFinite(animation.effect.getTiming().iterations))
      await Promise.all(finite.map(animation => animation.finished))
      await new Promise(requestAnimationFrame)
      return { width: innerWidth, height: innerHeight, scale: devicePixelRatio, scrollWidth: document.documentElement.scrollWidth }
    })
    assert.deepEqual(opening, { ...size, scale: 1, scrollWidth: size.width })
    const file = `${id}-${viewport}.png`
    const image = path.join(outDir, file)
    const bytes = await page.screenshot({ type: 'png', fullPage: false })
    fs.writeFileSync(image, bytes, { flag: 'wx' })
    const board = inspectCapture(image, size)
    await exercise(page, interactions)
    assert.deepEqual(errors, [], 'Uncaught browser errors')
    assert.deepEqual(externalRequests, [], 'Unexpected network requests')
    return { file, board, scale: opening.scale, interactions, persisted: true, externalRequests }
  } catch (error) {
    const details = [...errors, ...externalRequests].join(', ')
    throw new Error(`${id} ${viewport}: ${error.message}${details ? ' — ' + details : ''}`, { cause: error })
  } finally {
    await context.close()
  }
}

function compareViewport(report, viewport, outDir) {
  const variants = report.products.map(product => ({
    id: product.id, image: path.join(outDir, product[viewport].file),
  }))
  const gate = studio.evaluateVariantDiversity(variants)
  report.diversity[viewport] = gate
  assert.equal(gate.investigate, false, `${viewport} ${JSON.stringify(gate.pairs)}`)
  assert.equal(gate.pairs.length, 3)
  for (let i = 0; i < variants.length; i++) {
    for (const right of variants.slice(i + 1)) {
      const left = variants[i]
      const a = left.id, b = right.id
      const label = `${viewport} ${a} / ${b}`
      const { colorOverlap, coarseLayout, investigate } = signals.compare(left.image, right.image)
      assert.ok(Number.isFinite(colorOverlap) && colorOverlap >= 0 && colorOverlap < 0.55, `${label} overlap ${colorOverlap}`)
      assert.ok(Number.isFinite(coarseLayout), label)
      assert.equal(investigate, false, label)
      const pair = gate.pairs.find(row => row.a === a && row.b === b)
      assert.ok(pair, label)
      assert.equal(pair.colorOverlap, colorOverlap, label)
      assert.equal(pair.coarseLayout, coarseLayout, label)
      assert.equal(pair.investigate, investigate, label)
      assert.deepEqual(pair.reasons, [], label)
      report.pairs.push({ viewport, a, b, colorOverlap, coarseLayout, investigate, reasons: pair.reasons })
    }
  }
}

function gallery(report) {
  const names = new Map(report.products.map(product => [product.id, product.name]))
  const panels = Object.entries(sizes).map(([viewport, size]) => {
    const cards = report.products.map(product => {
      const { file, board, interactions } = product[viewport]
      const url = pathToFileURL(entry(product.id)).href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
      return `<article>
        <h2><a href="${url}">${product.name}</a></h2>
        <a href="${file}" aria-label="Open ${product.name} ${viewport} capture"><img src="${file}" width="${size.width}" height="${size.height}" alt="${product.name} ${viewport} opening screen"></a>
        <p>Richness <b>${board.visualRichness.score.toFixed(3)}</b> · Media <b>${product.source.mediaSignals.count}</b> · Motion <b>${product.source.motionSignals.count}</b></p>
        <details><summary>${interactions.length} verified interactions</summary><ol>${interactions.map(action => `<li>${action}</li>`).join('')}</ol></details>
      </article>`
    }).join('\n')
    const comparisons = report.pairs.filter(pair => pair.viewport === viewport).map(pair =>
      `<li>${names.get(pair.a)} / ${names.get(pair.b)} <b>${pair.colorOverlap.toFixed(3)}</b></li>`).join('')
    return `<section id="${viewport}" ${viewport === 'mobile' ? 'hidden' : ''}>
      <p>${size.width} × ${size.height} px · Scale 1 · Three clean boards</p>
      <div class="grid">${cards}</div>
      <h2>Pairwise color overlap</h2><ul>${comparisons}</ul>
    </section>`
  }).join('\n')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AppForge · Cross-domain evidence</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f0f3f0;color:#142d30;font:16px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}main{max-width:1700px;margin:auto;padding:clamp(16px,4vw,64px)}header,nav,ul{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{justify-content:space-between;border-bottom:2px solid;padding-bottom:20px}h1,h2{line-height:1.1;letter-spacing:-.04em}h1{font-size:clamp(32px,5vw,68px);margin:0}h2{font-size:26px}a{color:inherit;text-underline-offset:5px}button,summary{cursor:pointer;min-height:44px;font:inherit;font-weight:650}button{border:1px solid #142d30;border-radius:6px;padding:9px 18px;background:transparent;color:inherit}button[aria-pressed=true]{background:#142d30;color:white}button:hover,a:hover,summary:hover{color:#a03920}button[aria-pressed=true]:hover{color:#ffdc95}:focus-visible{outline:3px solid #bb451d;outline-offset:4px}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(16px,2vw,32px)}article{min-width:0;border-top:1px solid #849d96}img{display:block;width:100%;height:auto}#mobile img{max-width:390px;margin:auto}article p,li{font-size:14px}ul{list-style:none;padding:0;gap:12px 32px}li b{margin-left:8px}ol{padding-left:22px}ol li{margin-bottom:8px}summary{padding:10px 0}footer{border-top:1px solid #849d96;margin-top:32px;padding-top:16px}@media(max-width:850px){.grid{grid-template-columns:1fr}article{padding-bottom:10px}}
</style></head><body><main>
<header><h1>Cross-domain evidence</h1><nav aria-label="Capture size"><button aria-controls="desktop" aria-pressed="true">Desktop</button><button aria-controls="mobile" aria-pressed="false">Mobile</button></nav></header>
${panels}
<footer><a href="report.json">Full JSON report</a> · Select a product name to open its local application or an image to inspect the original PNG.</footer>
</main><script>
const buttons = [...document.querySelectorAll('nav button')]
for (const button of buttons) button.addEventListener('click', () => {
  for (const item of buttons) {
    item.setAttribute('aria-pressed', String(item === button))
    document.getElementById(item.getAttribute('aria-controls')).hidden = item !== button
  }
})
</script></body></html>\n`
}

const root = fs.realpathSync(path.resolve(__dirname, '../..'))

function assertExternalDestination(destination) {
  const relative = path.relative(root, destination)
  assert.ok(
    relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative),
    'Keep verification output outside the repository',
  )
}

function prepareOutputDirectory(requested) {
  const temporary = requested === undefined
  const target = path.resolve(temporary ? os.tmpdir() : requested)
  let ancestor = target
  // Stop at the first existing entry, including dangling symlinks. Resolving
  // that entry must succeed before any missing directories can be created.
  while (!fs.lstatSync(ancestor, { throwIfNoEntry: false })) {
    const parent = path.dirname(ancestor)
    assert.notEqual(parent, ancestor, 'Cannot resolve output directory ancestor')
    ancestor = parent
  }
  const canonicalAncestor = fs.realpathSync(ancestor)
  assert.ok(fs.statSync(canonicalAncestor).isDirectory(), 'Output ancestor must be a directory')
  const planned = path.resolve(canonicalAncestor, path.relative(ancestor, target))
  assertExternalDestination(planned)
  let output = planned
  if (temporary) {
    output = fs.mkdtempSync(path.join(planned, 'appforge-cross-domain-'))
  } else {
    fs.mkdirSync(planned, { recursive: true })
  }
  const destination = fs.realpathSync(output)
  assertExternalDestination(destination)
  return destination
}

function verifyDoctor() {
  // execFileSync throws on nonzero exit, timeout or launch failure.
  const stdout = execFileSync(process.execPath, ['plugins/appforge/forge.js', 'doctor'], {
    cwd: root, encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'],
  })
  const diagnostics = JSON.parse(stdout)
  assert.ok(Array.isArray(diagnostics?.techniques), 'Invalid forge doctor diagnostics')
  for (const id of ['column-proof', 'damped-position', 'interval-marks', 'light-field', 'phase-lens']) {
    assert.equal(diagnostics.techniques.filter(value => value === id).length, 1,
      `Expected exactly one validated ${id} technique in forge doctor`)
  }
  return { version: diagnostics.version, techniques: diagnostics.techniques }
}

async function runCrossDomainVerification(options = {}) {
  const destination = prepareOutputDirectory(options.outDir)
  const outputs = ['index.html', 'report.json', ...products.flatMap(({ id }) => Object.keys(sizes).map(view => `${id}-${view}.png`))]
  for (const file of outputs) {
    assert.ok(!fs.existsSync(path.join(destination, file)), `Output already exists: ${file}`)
  }
  const report = {
    outDir: destination,
    doctor: verifyDoctor(),
    products: products.map(({ id, name }) => ({ id, name, source: inspectSource(id) })),
    pairs: [], diversity: {},
  }
  const browser = await probe.launch()
  try {
    report.browser = browser.version()
    for (const viewport of Object.keys(sizes)) {
      for (const [index, product] of products.entries()) {
        report.products[index][viewport] = await capture(browser, product, viewport, destination)
      }
      compareViewport(report, viewport, destination)
    }
  } finally {
    await browser.close()
  }
  report.passed = true
  fs.writeFileSync(path.join(destination, 'index.html'), gallery(report), { flag: 'wx' })
  fs.writeFileSync(path.join(destination, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  return report
}

module.exports = { runCrossDomainVerification }

if (require.main === module) {
  runCrossDomainVerification({ outDir: process.argv[2] })
    .then(report => console.log(JSON.stringify(report, null, 2)))
    .catch(error => {
      console.error(error.stack || error.message)
      process.exitCode = 1
    })
}
