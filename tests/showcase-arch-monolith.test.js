const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { launch } = require('../plugins/appforge/lib/probe')
const { scanSource } = require('../plugins/appforge/lib/inspect')

const dir = path.resolve(__dirname, '../evidence/cross-domain/terracotta-monolith')
const entry = path.join(dir, 'index.html')
const url = 'https://product.invalid/index.html'
const selector = id => `[data-testid="${id}"]`
const visible = (page, id) => page.locator(selector(id) + ':visible')
const tabs = page => page.locator('[data-testid="view-tab"][data-view]:visible')
const glazes = ['celadon', 'terracotta', 'basalt', 'shino']

function number(text) {
  const match = text.replace(/[,，\s\u00a0]/g, '').match(/-?\d+(?:\.\d+)?/)
  assert.ok(match, `Expected a numeric output, received ${text}`)
  return Number(match[0])
}

async function output(page, id) {
  const el = visible(page, id).first()
  await el.waitFor({ state: 'visible' })
  return el.evaluate(e => e instanceof HTMLInputElement ? e.value : e.innerText.trim())
}

async function eventually(read, expected, message) {
  const deadline = Date.now() + 4000
  let actual
  do {
    actual = await read()
    if (actual === expected) return
    await new Promise(resolve => setTimeout(resolve, 50))
  } while (Date.now() < deadline)
  assert.equal(actual, expected, message)
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
}

async function checkView(page, label) {
  await settle(page)
  const result = await page.evaluate(() => {
    const root = document.documentElement
    const italic = [...document.querySelectorAll('body *')].filter(e => {
      const s = getComputedStyle(e)
      return e.getClientRects().length && s.visibility === 'visible' &&
        (e.closest('h1,h2,[role="heading"]') || parseFloat(s.fontSize) >= 32) &&
        /italic|oblique/.test(s.fontStyle) &&
        [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
    }).map(e => e.textContent.trim().slice(0, 80))
    return { width: innerWidth, scroll: Math.max(root.scrollWidth, document.body.scrollWidth), italic, text: document.body.innerText }
  })
  assert.ok(result.scroll <= result.width, `${label} overflows horizontally by ${result.scroll - result.width}px`)
  assert.deepEqual(result.italic, [], `${label} has italic display text`)
  assert.doesNotMatch(result.text, /\b(?:demo only|concept (?:shop|store|only|site|app)|prototype only|for demonstration|illustrative prices|prices are illustrative|mock data|lorem ipsum|coming soon|not a real (?:store|shop|product))\b/i)
}

async function openView(page, key) {
  const index = await tabs(page).evaluateAll((els, key) => els.findIndex(e => e.dataset.view === key), key)
  assert.ok(index >= 0, `Missing view ${key}`)
  await tabs(page).nth(index).click()
  await settle(page)
}

async function discover(page) {
  const keys = await tabs(page).evaluateAll(els => els.map(e => e.dataset.view.trim()))
  assert.ok(keys.every(Boolean), 'View identifiers must be populated')
  assert.ok(new Set(keys).size >= 4, 'Expected at least four distinct views')
  const views = []
  for (const key of new Set(keys)) {
    await openView(page, key)
    await checkView(page, key)
    const state = await page.evaluate(() => {
      const shown = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'
      const ids = [...document.querySelectorAll('[data-testid]')].filter(shown).map(e => e.dataset.testid)
      const text = document.body.innerText.split('\n').map(s => s.trim()).filter(Boolean).join('\n')
      return { ids, text }
    })
    views.push({ key, ...state })
  }
  assert.ok(new Set(views.map(v => v.text)).size >= 4, 'Tabs must reveal distinct visible content')
  const find = (...ids) => {
    const match = views.find(v => ids.every(id => v.ids.includes(id)))
    assert.ok(match, `No functional view exposes ${ids.join(', ')}`)
    return match.key
  }
  const catalogue = find('ceramic-item', 'filter-chip')
  const studio = find('light-slider', 'glaze-select')
  const estimator = find('area-input', 'box-count', 'estimate-total')
  assert.equal(new Set([catalogue, studio, estimator]).size, 3, 'Catalogue, lighting and estimator must be distinct views')
  const others = views.filter(v => ![catalogue, studio, estimator].includes(v.key))
  assert.ok(others.length, 'Missing sample tray view')
  const sample = find('sample-toggle')
  const count = find('sample-count')
  return { catalogue, studio, estimator, others, sample, count }
}

function pixels(bytes) {
  const { width, height, data } = PNG.sync.read(bytes)
  assert.ok(width > 1 && height > 1, 'Expected a rendered graphic')
  return { width, height, data }
}

function difference(a, b) {
  assert.equal(a.width, b.width, 'Graphic width changed during comparison')
  assert.equal(a.height, b.height, 'Graphic height changed during comparison')
  let changed = 0
  for (let i = 0; i < a.data.length; i += 4) {
    if (Math.max(...[0, 1, 2].map(c => Math.abs(a.data[i + c] - b.data[i + c]))) > 5) changed++
  }
  return changed / (a.width * a.height)
}

async function frame(canvas) {
  return pixels(await canvas.screenshot({ animations: 'disabled' }))
}

async function checkLighting(page, views) {
  await openView(page, views.studio)
  const slider = visible(page, 'light-slider').first()
  const glaze = visible(page, 'glaze-select').first()
  const canvases = page.locator('canvas:visible')
  const sizes = await canvases.evaluateAll(els => els.map(e => e.clientWidth * e.clientHeight))
  assert.ok(sizes.length, 'Lighting studio must render a canvas')
  const canvas = canvases.nth(sizes.indexOf(Math.max(...sizes)))
  assert.ok(await canvas.evaluate(e => e.width > 1 && e.height > 1))
  const options = await glaze.locator('option').evaluateAll(els => els.map(e => e.value))
  for (const value of glazes) assert.ok(options.includes(value), `Missing glaze ${value}`)
  await glaze.selectOption('terracotta')
  const controls = [
    ['Sun azimuth', -48, 'degrees', '#azValue', '°'],
    ['Elevation', 32, 'degrees', '#elValue', '°'],
    ['Surface roughness', 48, 'percent', '#roughValue', '%']
  ]
  const namedSlider = name => page.getByRole('slider', { name, exact: true })
  async function checkReading(name, value, unit, reading, suffix) {
    const control = namedSlider(name)
    assert.equal(await control.count(), 1, `Expected one slider named ${name}`)
    assert.ok(await control.isVisible())
    assert.equal(await control.inputValue(), String(value), name)
    assert.equal(await control.getAttribute('aria-valuetext'), `${value} ${unit}`, `${name} accessible reading`)
    assert.equal((await page.locator(reading + ':visible').innerText()).replace('−', '-'), `${value}${suffix}`, `${name} visible reading`)
  }
  for (const [name, value, unit, reading, suffix] of controls) {
    await checkReading(name, value, unit, reading, suffix)
    await namedSlider(name).press('ArrowRight')
    await settle(page)
    await checkReading(name, value + 1, unit, reading, suffix)
  }
  await page.getByRole('button', { name: 'Reset light', exact: true }).click()
  await settle(page)
  for (const control of controls) await checkReading(...control)
  await slider.press('Home')
  await settle(page)
  const low = await slider.inputValue()
  const before = await frame(canvas)
  const tones = new Set()
  for (let i = 0; i < before.data.length; i += 4) tones.add(before.data.readUInt32BE(i))
  assert.ok(tones.size >= 8, 'Relief canvas must contain tonal variation')
  const idle = difference(before, await frame(canvas))
  await slider.press('End')
  await settle(page)
  assert.notEqual(await slider.inputValue(), low, 'Sun angle must be adjustable')
  const high = await frame(canvas)
  assert.ok(difference(before, high) > Math.max(0.005, idle * 1.5), 'Sun angle must visibly change relief pixels beyond idle motion')
  await slider.press('Home')
  await settle(page)
  const restored = await frame(canvas)
  assert.ok(difference(before, restored) < difference(before, high), 'Restoring the angle must restore the lighting')
  const scene = () => page.evaluate(() => [...document.querySelectorAll('[data-glaze], [class]')].filter(e => e.getClientRects().length && !e.matches('select,option')).map(e => [e.getAttribute('data-glaze'), e.getAttribute('class')]))
  const initialScene = await scene()
  const prices = new Set()
  for (const value of glazes) {
    await openView(page, views.studio)
    await glaze.selectOption(value)
    await settle(page)
    assert.equal(await glaze.inputValue(), value)
    if (value !== 'terracotta') {
      assert.notDeepEqual(await scene(), initialScene, `${value} must update preview styling`)
      const changed = await frame(canvas)
      assert.ok(difference(restored, changed) > Math.max(0.005, idle * 1.5), `${value} must change rendered glaze pixels`)
    }
    await openView(page, views.estimator)
    await visible(page, 'area-input').first().fill('14')
    await settle(page)
    const boxes = number(await output(page, 'box-count'))
    const total = number(await output(page, 'estimate-total'))
    assert.equal(boxes, Math.ceil(14 * 1.15 / 0.81))
    assert.ok(total > 0 && Number.isInteger(total / boxes), 'Glaze must have a positive whole-yen box price')
    prices.add(total / boxes)
  }
  assert.ok(prices.size > 1, 'Glaze selection must affect the estimator box price')
}

async function checkPlates(page, views) {
  let turbulence = false
  let matrix = false
  let rendered = false
  for (const key of [views.catalogue, views.studio, views.estimator, ...views.others.map(v => v.key)]) {
    await openView(page, key)
    const graphics = page.locator('svg:visible')
    for (let i = 0; i < await graphics.count(); i++) {
      const svg = graphics.nth(i)
      const used = await svg.evaluate(root => {
        const result = new Set()
        for (const e of [root, ...root.querySelectorAll('*')]) {
          if (e.closest('defs,filter') || !e.getClientRects().length) continue
          const filter = getComputedStyle(e).filter
          for (const match of filter.matchAll(/url\(["']?[^)]*?#([^"')]+)["']?\)/g)) {
            const f = document.getElementById(match[1])
            if (!f || f.localName !== 'filter') continue
            for (const n of f.querySelectorAll('*')) result.add(n.localName.toLowerCase())
          }
        }
        return [...result]
      })
      if (!used.includes('feturbulence') && !used.includes('fecolormatrix')) continue
      const normal = pixels(await svg.screenshot({ animations: 'disabled' }))
      const plain = pixels(await svg.screenshot({ animations: 'disabled', style: 'svg,svg * { filter:none !important }' }))
      if (difference(normal, plain) > 0) {
        rendered = true
        turbulence ||= used.includes('feturbulence')
        matrix ||= used.includes('fecolormatrix')
      }
      if (turbulence && matrix) return
    }
  }
  assert.ok(rendered && turbulence && matrix, 'Visible SVG plates must use rendered turbulence and color-matrix filters')
}

async function checkCatalogue(page, views) {
  await openView(page, views.catalogue)
  const cards = visible(page, 'ceramic-item')
  const records = await cards.evaluateAll(els => els.map(e => ({ sku: e.dataset.sku, dimensions: e.dataset.dimensions, price: e.dataset.price, text: e.innerText.trim() })))
  assert.ok(records.length >= 8, 'Catalogue requires at least eight ceramic systems')
  const skus = new Set(records.map(r => r.sku))
  assert.equal(skus.size, records.length, 'Each system requires a unique SKU')
  for (const record of records) {
    assert.ok(record.sku?.trim(), 'Missing product identity')
    assert.ok(record.dimensions?.trim(), `Missing dimensions for ${record.sku}`)
    const dimensions = record.dimensions.match(/\d+(?:\.\d+)?/g) || []
    assert.ok(dimensions.length >= 2 && dimensions.every(n => Number(n) > 0), `Invalid dimensions for ${record.sku}`)
    const price = number(record.price || '')
    assert.ok(Number.isInteger(price) && price > 0, `Invalid price for ${record.sku}`)
    const clean = record.text.replace(/[,，\s]/g, '')
    assert.ok(clean.includes(String(price)), `Price is not visible for ${record.sku}`)
    for (const n of dimensions) assert.ok(clean.includes(n), `Dimensions are not visible for ${record.sku}`)
    assert.match(record.text.replace(record.sku, '').replace(record.dimensions, '').replace(/\b(?:mm|cm|m|JPY|yen|box)\b/gi, ''), /\p{L}{2}/u, `Missing visible product name for ${record.sku}`)
  }
  const chips = visible(page, 'filter-chip')
  assert.ok(await chips.count() >= 2, 'Expected usable catalogue filters')
  let filtered = false
  let recovered = false
  const ids = () => cards.evaluateAll(els => els.map(e => e.dataset.sku))
  for (let i = 0; i < await chips.count(); i++) {
    await chips.nth(i).click()
    await settle(page)
    const current = await ids()
    assert.ok(current.every(id => skus.has(id)), 'Filtering introduced an unknown system')
    if (current.length > 0 && current.length < records.length) {
      filtered = true
      for (let j = 0; j < await chips.count(); j++) {
        await chips.nth(j).click()
        await settle(page)
        const restored = await ids()
        if (restored.length === records.length && new Set(restored).size === skus.size && restored.every(id => skus.has(id))) {
          recovered = true
          break
        }
      }
      break
    }
  }
  assert.ok(filtered, 'A filter must narrow the visible product set')
  assert.ok(recovered, 'Filters must allow the full catalogue to be restored')
  await checkView(page, 'filtered catalogue')
}

async function checkEstimator(page, views) {
  await openView(page, views.estimator)
  const area = visible(page, 'area-input').first()
  for (const value of [14, 1, 0.7, 0.71, 8.1, 27.5, 14]) {
    await area.fill(String(value))
    const boxes = Math.ceil(value * 1.15 / 0.81)
    await eventually(async () => number(await output(page, 'box-count')), boxes, `Wrong box rounding for ${value} m²`)
    await eventually(async () => number(await output(page, 'estimate-total')), boxes * 23000, `Wrong total for ${value} m²`)
    assert.match(await output(page, 'estimate-total'), /[¥￥]/, 'Estimator must display yen')
  }
  const mortar = page.locator('#mortar:visible')
  const bags = page.locator('#bags:visible')
  for (const rate of [3.5, 4.5, 6]) {
    await mortar.selectOption(String(rate))
    assert.match(await mortar.locator('option:checked').innerText(), new RegExp(String(rate).replace('.', '\\.') + '\\s*kg/m²'))
    for (const value of [0.01, 4, 10, 14, 20, 20.01, 37.25]) {
      await area.fill(String(value))
      await eventually(async () => number(await bags.innerText()), Math.ceil(value * rate / 20), `Wrong 20 kg mortar bag count for ${value} m² at ${rate} kg/m²`)
      const boxes = Math.ceil(value * 1.15 / 0.81)
      assert.equal(number(await output(page, 'box-count')), boxes)
      assert.equal(number(await output(page, 'estimate-total')), boxes * 23000, 'Mortar must not change the ceramic subtotal')
    }
  }
  await area.fill('14')
  for (const rate of [3.5, 6, 4.5]) {
    await mortar.selectOption(String(rate))
    await eventually(async () => number(await bags.innerText()), Math.ceil(14 * rate / 20), 'Changing coverage must immediately recalculate mortar')
  }
  for (const invalid of ['', '-1', '0', '0.001', '1000001']) {
    await area.fill(invalid)
    await settle(page)
    assert.equal(await area.getAttribute('aria-invalid'), 'true')
    assert.ok(await page.locator('#areaError').isVisible(), 'Invalid area requires visible feedback')
    assert.doesNotMatch(await bags.innerText(), /\d|NaN|Infinity/, 'Invalid area must clear mortar quantities')
    for (const id of ['box-count', 'estimate-total']) {
      const text = await output(page, id)
      assert.doesNotMatch(text, /NaN|Infinity|\d/i, `Invalid area must clear ${id}`)
    }
  }
  await area.fill('14')
  await eventually(async () => number(await output(page, 'estimate-total')), 460000, 'Estimator must recover after invalid input')
  assert.equal(await area.getAttribute('aria-invalid'), 'false')
  assert.equal(await page.locator('#areaError').isVisible(), false)
  assert.equal(number(await bags.innerText()), Math.ceil(14 * 4.5 / 20))
  await checkView(page, 'estimator')
}

async function checkSamples(page, views) {
  const count = async () => {
    if (!await visible(page, 'sample-count').count()) await openView(page, views.count)
    return number(await output(page, 'sample-count'))
  }
  const storage = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])))
  const initial = await count()
  assert.ok(Number.isInteger(initial) && initial >= 0)
  assert.equal(initial, 0, 'A fresh browser context must have an empty board')
  const samples = views.others.find(v => v.key === 'samples')
  assert.ok(samples, 'Missing dedicated sample board')
  const tray = page.locator('#tray:visible')
  const trayText = async () => {
    await openView(page, samples.key)
    await tray.waitFor({ state: 'visible' })
    return (await tray.innerText()).replace(/\s+/g, ' ').trim()
  }
  const empty = await trayText()
  assert.match(empty, /empty/i)
  assert.ok(await page.locator('#saveRequest').isDisabled(), 'Empty boards cannot be submitted')
  await openView(page, views.catalogue)
  const card = visible(page, 'ceramic-item').first()
  const sku = await card.getAttribute('data-sku')
  const dimensions = await card.getAttribute('data-dimensions')
  const name = (await card.locator('h3').innerText()).trim()
  const price = Number(await card.getAttribute('data-price'))
  const toggle = card.locator(selector('sample-toggle'))
  const sampleKey = await toggle.getAttribute('data-sample')
  assert.ok(sampleKey.startsWith(sku + ':'))
  const glaze = sampleKey.slice(sku.length + 1)
  assert.ok(glazes.includes(glaze))
  const before = await storage()
  await toggle.click()
  await settle(page)
  await eventually(count, initial + 1, 'Adding a sample must increment the tray count')
  const filled = await trayText()
  assert.notDeepEqual(filled, empty, 'Sample tray must expose changed content beyond the count badge')
  assert.equal(await tray.locator('.sample-row:visible').count(), 1)
  for (const field of [sku, name, dimensions, glaze, '¥' + price.toLocaleString('en-US')]) {
    assert.ok(filled.toLowerCase().includes(field.toLowerCase()), `Visible tray must identify the selected sample by ${field}`)
  }
  assert.ok(await page.locator('#saveRequest').isEnabled())
  await checkView(page, 'populated sample tray')
  const saved = await storage()
  assert.notDeepEqual(saved, before, 'Sample selection must update localStorage')
  await page.reload()
  await settle(page)
  await eventually(count, initial + 1, 'Sample count must survive reload')
  assert.deepEqual(await trayText(), filled, 'Persisted tray content must survive reload')
  const project = 'Courtyard North 27'
  const email = 'architect@example.invalid'
  const address = '27 Kiln Street, Kyoto'
  const form = page.locator('#request:visible')
  const submit = form.locator('#saveRequest')
  const receipt = form.locator('#receipt')
  assert.equal(await receipt.isVisible(), false)
  await form.locator('[name=project]').fill(project)
  await form.locator('[name=email]').fill('invalid-email')
  await form.locator('[name=address]').fill(address)
  await submit.click()
  assert.equal(await receipt.isVisible(), false, 'Invalid email must prevent checkout')
  assert.deepEqual(await storage(), saved, 'Invalid email must not persist a request')
  await form.locator('[name=email]').fill(email)
  await form.locator('[name=address]').fill('        ')
  await submit.click()
  assert.equal(await receipt.isVisible(), false, 'Whitespace address must prevent checkout')
  assert.deepEqual(await storage(), saved, 'Invalid address must not persist a request')
  await form.locator('[name=address]').fill(address)
  await submit.click()
  await receipt.waitFor({ state: 'visible' })
  const receiptText = page.locator('#receiptText:visible')
  const confirmation = await receiptText.innerText()
  assert.match(confirmation, /saved request/i)
  for (const field of [project, email, address, sku, name, dimensions, glaze, '¥' + price.toLocaleString('en-US')]) {
    assert.ok(confirmation.toLowerCase().includes(field.toLowerCase()), `Missing checkout detail ${field}`)
  }
  assert.notDeepEqual(await storage(), saved, 'Checkout must persist separately from the sample selection')
  assert.ok(await page.locator('#download').isVisible())
  await checkView(page, 'saved request')
  await page.reload()
  assert.equal(await trayText(), filled)
  assert.equal(await receiptText.innerText(), confirmation, 'Saved request must survive reload with the original project and specification')
  await openView(page, views.catalogue)
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  await toggle.click()
  await settle(page)
  await eventually(count, initial, 'Toggling the same sample must remove it')
  await page.reload()
  await settle(page)
  await eventually(count, initial, 'Removed samples must stay removed after reload')
  assert.deepEqual(await trayText(), empty, 'Removing a sample must restore the original tray')
  assert.ok(await submit.isDisabled())
  assert.equal(await receiptText.innerText(), confirmation, 'Removing a sample must not rewrite a saved request')
  await page.locator('#deleteRequest').click()
  assert.equal(await receipt.isVisible(), false)
  await page.reload()
  assert.equal(await trayText(), empty)
  assert.equal(await receipt.isVisible(), false, 'Deleted requests must remain deleted after reload')
  assert.ok(!Object.values(await storage()).some(value => value.includes(email)), 'Deleting a request must remove stored contact details')
  await checkView(page, 'sample tray')
}

async function checkStorageFailure(page, views) {
  await openView(page, views.catalogue)
  const card = visible(page, 'ceramic-item').first()
  const sku = await card.getAttribute('data-sku')
  const toggle = card.locator(selector('sample-toggle'))
  const status = page.locator('#storageStatus:visible')
  // Exercise actual browser quota enforcement for initial writes and replacements.
  const exhaustQuota = () => page.evaluate(() => {
    let size = 1024 * 1024
    let index = 0
    while (size >= 1 && index < 128) {
      try {
        localStorage.setItem('qa-quota-' + index, 'x'.repeat(size))
        index++
      } catch (error) {
        if (error.name !== 'QuotaExceededError') throw error
        if (size === 1) return true
        size = Math.floor(size / 2)
      }
    }
    return false
  })
  const freeQuota = () => page.evaluate(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('qa-quota-')) localStorage.removeItem(key)
  })
  const saturated = await exhaustQuota()
  assert.ok(saturated, 'Expected a finite browser localStorage quota')
  await toggle.click()
  assert.equal(number(await output(page, 'sample-count')), 1, 'Storage failure must preserve in-tab selection')
  assert.match(await status.innerText(), /unavailable|failed|not saved/i)
  await openView(page, 'samples')
  assert.ok((await page.locator('#tray:visible').innerText()).includes(sku))
  const form = page.locator('#request:visible')
  await form.locator('[name=project]').fill('Quota recovery')
  await form.locator('[name=email]').fill('quota@example.invalid')
  await form.locator('[name=address]').fill('19 Ceramic Road, Kyoto')
  await form.locator('#saveRequest').click()
  const message = await page.locator('#receiptText:visible').innerText()
  assert.match(message, /tab only|not saved|unable to save/i)
  assert.doesNotMatch(message, /saved request/i)
  assert.ok(message.includes(sku))
  assert.ok(await page.locator('#download').isVisible(), 'Unsaved specification must remain available')
  assert.match(await status.innerText(), /unavailable|failed|not saved/i)
  await checkView(page, 'storage failure')
  await freeQuota()
  await page.reload()
  await openView(page, 'samples')
  assert.equal(number(await output(page, 'sample-count')), 0, 'Failed writes must not appear persisted')
  assert.equal(await page.locator('#receipt').isVisible(), false)
  await openView(page, views.catalogue)
  await toggle.click()
  assert.doesNotMatch(await status.innerText(), /unavailable|failed|not saved/i)
  await page.reload()
  await openView(page, 'samples')
  assert.equal(number(await output(page, 'sample-count')), 1, 'Persistence must recover once storage is available')
  assert.ok((await page.locator('#tray:visible').innerText()).includes(sku))
  await page.locator('#tray .sample-row button').click()
  await page.reload()
  assert.equal(number(await output(page, 'sample-count')), 0)

  const requestKey = 'monolith.request.v1'
  const storedRequest = () => page.evaluate(key => localStorage.getItem(key), requestKey)
  const receipt = page.locator('#receipt')
  const receiptText = page.locator('#receiptText:visible')
  const retry = page.getByRole('button', { name: 'Retry save', exact: true })
  const discard = page.getByRole('button', { name: 'Discard unsaved request', exact: true })
  const remove = page.getByRole('button', { name: 'Delete saved request', exact: true })
  const previous = { project: 'East Court', email: 'east@example.invalid', address: '12 East Road' }
  // The replacement must exceed the old record size even after reclaiming its bytes.
  const replacement = {
    project: 'West Courtyard Architectural Restoration',
    email: 'west-restoration@example.invalid',
    address: 'Building 27, West Courtyard, Architectural Ceramics Receiving Department, Kyoto, Japan'
  }
  async function submitRequest(details) {
    for (const [name, value] of Object.entries(details)) await form.locator(`[name=${name}]`).fill(value)
    await form.locator('#saveRequest').click()
  }
  async function reloadSamples() {
    await page.reload()
    await openView(page, 'samples')
  }
  async function startSavedRequest() {
    assert.equal(await storedRequest(), null)
    await openView(page, views.catalogue)
    if (await toggle.getAttribute('aria-pressed') !== 'true') await toggle.click()
    await openView(page, 'samples')
    await submitRequest(previous)
    const raw = await storedRequest()
    assert.ok(raw, 'Initial request must be saved before inducing a failure')
    const confirmation = await receiptText.innerText()
    assert.match(confirmation, /^Saved request/i)
    for (const value of [...Object.values(previous), sku]) assert.ok(confirmation.includes(value))
    assert.ok(await remove.isVisible())
    return { raw, confirmation }
  }
  async function checkPending(original, expected) {
    assert.equal(await storedRequest(), original.raw, 'Failed replacement must leave the previous stored request byte-for-byte intact')
    const text = await receiptText.innerText()
    assert.match(text, /not saved/i)
    assert.match(text, /previous request remains/i)
    assert.match(await status.innerText(), /not saved|failed/i)
    for (const value of [...Object.values(replacement), sku]) assert.ok(text.includes(value), `Missing pending detail ${value}`)
    assert.ok(await retry.isVisible())
    assert.ok(await discard.isVisible())
    assert.ok(await page.locator('#download').isVisible())
    assert.equal(await remove.isVisible(), false)
    if (expected !== undefined) assert.equal(text, expected, 'Retry must preserve the entire pending specification')
    return text
  }
  async function checkSaved(raw, confirmation) {
    assert.equal(await storedRequest(), raw)
    assert.equal(await receiptText.innerText(), confirmation)
    assert.equal(await retry.isVisible(), false)
    assert.equal(await discard.isVisible(), false)
    assert.ok(await remove.isVisible())
    assert.doesNotMatch(await status.innerText(), /failed|not saved|unavailable/i)
  }
  async function clearSavedRequest() {
    await remove.click()
    assert.equal(await storedRequest(), null)
    assert.equal(await receipt.isVisible(), false)
    await reloadSamples()
    assert.equal(await storedRequest(), null)
    assert.equal(await receipt.isVisible(), false)
  }

  // A failed replacement is tab-local. Reload must restore the previous request.
  {
    const original = await startSavedRequest()
    assert.ok(await exhaustQuota())
    try {
      await submitRequest(replacement)
      await checkPending(original)
      await checkView(page, 'failed replacement')
    } finally {
      await freeQuota()
    }
    await reloadSamples()
    await checkSaved(original.raw, original.confirmation)
    await clearSavedRequest()
  }

  // Repeated failures must retain the snapshot, even if the form and tray change.
  {
    const original = await startSavedRequest()
    assert.ok(await exhaustQuota())
    let pending
    try {
      await submitRequest(replacement)
      pending = await checkPending(original)
      await form.locator('[name=project]').fill('Later unsaved edit')
      await form.locator('[name=email]').fill('later@example.invalid')
      await form.locator('[name=address]').fill('99 Later Street, Kyoto')
      for (let attempt = 0; attempt < 2; attempt++) {
        await retry.click()
        await checkPending(original, pending)
      }
    } finally {
      await freeQuota()
    }
    await page.locator('#tray .sample-row button').click()
    assert.equal(number(await output(page, 'sample-count')), 0)
    assert.equal(await storedRequest(), original.raw)
    const marker = 'MONOLITH / SAMPLE REQUEST'
    assert.ok(pending.includes(marker))
    const specification = pending.slice(pending.indexOf(marker))
    await retry.click()
    const raw = await storedRequest()
    assert.ok(raw)
    assert.notEqual(raw, original.raw)
    const savedReplacement = JSON.parse(raw)
    for (const [key, value] of Object.entries(replacement)) assert.equal(savedReplacement[key], value)
    assert.equal(savedReplacement.text, specification, 'Successful retry must preserve original timestamp, contact details and sample lines')
    const confirmation = await receiptText.innerText()
    assert.match(confirmation, /^Saved request/i)
    assert.ok(confirmation.endsWith(specification))
    assert.doesNotMatch(confirmation, /Later unsaved edit|later@example.invalid|99 Later Street/)
    await checkSaved(raw, confirmation)
    await reloadSamples()
    await checkSaved(raw, confirmation)
    assert.equal(number(await output(page, 'sample-count')), 0)
    await clearSavedRequest()
  }

  // Discard must restore the prior receipt without writing the pending request.
  {
    const original = await startSavedRequest()
    assert.ok(await exhaustQuota())
    try {
      await submitRequest(replacement)
      await checkPending(original)
      await discard.click()
      await checkSaved(original.raw, original.confirmation)
      for (const name of Object.keys(replacement)) assert.equal(await form.locator(`[name=${name}]`).inputValue(), '')
    } finally {
      await freeQuota()
    }
    await reloadSamples()
    await checkSaved(original.raw, original.confirmation)
    await clearSavedRequest()
  }

  // Fail only the browser storage boundary, leaving application deletion logic intact.
  {
    const original = await startSavedRequest()
    await page.evaluate(key => {
      const nativeRemove = Storage.prototype.removeItem
      Storage.prototype.removeItem = function (name) {
        if (this === localStorage && name === key) {
          Storage.prototype.removeItem = nativeRemove
          throw new DOMException('Storage deletion denied', 'SecurityError')
        }
        return nativeRemove.call(this, name)
      }
    }, requestKey)
    await remove.click()
    const error = page.locator('#requestError')
    assert.ok(await error.isVisible(), 'Deletion failure must be visible beside the receipt')
    assert.match(await error.innerText(), /deletion failed/i)
    assert.match(await error.innerText(), /contact details remain stored/i)
    assert.match(await status.innerText(), /deletion failed/i)
    assert.equal(await storedRequest(), original.raw)
    assert.equal(await receiptText.innerText(), original.confirmation)
    for (const value of Object.values(previous)) assert.ok((await receiptText.innerText()).includes(value))
    assert.ok(await remove.isVisible())
    await checkView(page, 'failed request deletion')
    await remove.click()
    assert.equal(await error.isVisible(), false)
    assert.equal(await receipt.isVisible(), false)
    assert.equal(await storedRequest(), null)
    assert.doesNotMatch(await status.innerText(), /deletion failed/i)
    await reloadSamples()
    assert.equal(await storedRequest(), null)
    assert.equal(await receipt.isVisible(), false)
    assert.equal(await error.isVisible(), false)
    const remaining = await page.evaluate(() => Object.values(localStorage))
    for (const value of Object.values(previous)) {
      assert.ok(!remaining.some(item => item.includes(value)), `Deleted contact detail remains stored: ${value}`)
      assert.ok(!(await page.locator('body').innerText()).includes(value))
    }
    await page.locator('#tray .sample-row button').click()
    await page.reload()
    assert.equal(number(await output(page, 'sample-count')), 0)
  }
}

async function checkRenderedPalette(page, views) {
  await openView(page, views.catalogue)
  const image = pixels(await page.screenshot({ fullPage: true, animations: 'disabled' }))
  const colors = new Map([[0xc84b31, 0], [0x1d3557, 0], [0xe9d8a6, 0], [0x2b2118, 0]])
  for (let i = 0; i < image.data.length; i += 4) {
    const rgb = image.data.readUInt32BE(i) >>> 8
    if (colors.has(rgb)) colors.set(rgb, colors.get(rgb) + 1)
  }
  for (const [rgb, count] of colors) {
    const minimum = rgb === 0x2b2118 ? 0.002 : 0.01
    assert.ok(count / (image.width * image.height) >= minimum, `Insufficient rendered coverage for #${rgb.toString(16).padStart(6, '0')}: ${count} pixels`)
  }
  const opening = pixels(await page.screenshot({ animations: 'disabled' }))
  for (const rgb of [0xc84b31, 0x1d3557]) {
    let count = 0
    for (let i = 0; i < opening.data.length; i += 4) {
      if ((opening.data.readUInt32BE(i) >>> 8) === rgb) count++
    }
    assert.ok(count > opening.width * opening.height * 0.03, `Opening viewport must feature a substantial #${rgb.toString(16)} block`)
  }
}

async function checkMobileHeader(page) {
  const geometry = await page.evaluate(() => {
    const header = document.querySelector('header')
    const brand = header.querySelector('.wordmark')
    const caption = brand.querySelector('small').getBoundingClientRect()
    const title = [...brand.childNodes].find(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
    const range = document.createRange()
    range.selectNodeContents(title)
    const word = range.getBoundingClientRect()
    const nav = header.querySelector('nav').getBoundingClientRect()
    const bounds = header.getBoundingClientRect()
    const css = getComputedStyle(header)
    const buttons = [...header.querySelectorAll('[data-testid="view-tab"]')].map(e => {
      const r = e.getBoundingClientRect()
      return { left: r.left, right: r.right, width: r.width, height: r.height, clipped: e.scrollWidth > e.clientWidth + 1 }
    })
    return {
      gap: Math.max(caption.left - word.right, word.left - caption.right, caption.top - word.bottom, word.top - caption.bottom),
      contentLeft: bounds.left + parseFloat(css.paddingLeft),
      contentRight: bounds.right - parseFloat(css.paddingRight),
      navLeft: nav.left, navRight: nav.right, buttons
    }
  })
  assert.ok(geometry.gap >= 8, `Wordmark and ceramics caption need visible separation, got ${geometry.gap}px`)
  assert.ok(Math.abs(geometry.navLeft - geometry.contentLeft) <= 2 && Math.abs(geometry.navRight - geometry.contentRight) <= 2, 'Mobile navigation must fill the header content width')
  assert.ok(Math.abs(Math.min(...geometry.buttons.map(b => b.left)) - geometry.contentLeft) <= 2)
  assert.ok(Math.abs(Math.max(...geometry.buttons.map(b => b.right)) - geometry.contentRight) <= 2)
  for (const button of geometry.buttons) {
    assert.ok(button.width >= 44 && button.height >= 44, 'Mobile navigation requires 44px touch targets')
    assert.equal(button.clipped, false, 'Mobile navigation text must fit')
  }
}

async function motionProfile(page) {
  return page.evaluate(() => {
    const ms = value => Math.max(...value.split(',').map(s => parseFloat(s) * (s.trim().endsWith('ms') ? 1 : 1000)))
    const durations = [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length).map(e => {
      const s = getComputedStyle(e)
      return Math.max(s.animationName === 'none' ? 0 : ms(s.animationDuration), s.transitionProperty === 'none' ? 0 : ms(s.transitionDuration))
    })
    return {
      reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
      moving: durations.filter(n => n > 1).length,
      longest: Math.max(0, ...durations),
      infinite: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).length
    }
  })
}

async function checkMotion(page, views) {
  let changed = false
  for (const key of [views.catalogue, views.studio, views.estimator, ...views.others.map(v => v.key)]) {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openView(page, key)
    const normal = await motionProfile(page)
    assert.equal(normal.reduce, false)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await settle(page)
    const reduced = await motionProfile(page)
    assert.equal(reduced.reduce, true)
    assert.equal(reduced.infinite, 0, `Continuous CSS motion remains in ${key} under reduced motion`)
    if (reduced.moving < normal.moving || reduced.longest < normal.longest || reduced.infinite < normal.infinite) changed = true
    await checkView(page, `${key} reduced motion`)
  }
  assert.ok(changed, 'Reduced motion must measurably suppress normal CSS motion')
}

test('architectural ceramics source is self-contained, upright and free of disclaimers', () => {
  assert.ok(fs.existsSync(entry), `Missing ${entry}`)
  const html = fs.readFileSync(entry, 'utf8')
  const scan = scanSource(dir, '', { production: true })
  assert.deepEqual(scan.displayItalics, [])
  assert.deepEqual(scan.demoCopy, [])
  assert.deepEqual(scan.stubs, [])
  for (const color of ['#C84B31', '#1D3557', '#E9D8A6', '#2B2118']) assert.ok(html.toUpperCase().includes(color), `Missing material palette color ${color}`)
  assert.match(html, /prefers-reduced-motion\s*:\s*reduce/i)
  assert.match(html, /<feTurbulence\b/i)
  assert.match(html, /<feColorMatrix\b/i)
  assert.doesNotMatch(html, /<(?:script|img|iframe|source|video|audio)\b[^>]*\bsrc\s*=\s*["'](?:https?:)?\/\//i)
  assert.doesNotMatch(html, /@import\s+(?:url\()?\s*["']?(?:https?:)?\/\//i)
})

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`Terracotta Monolith acceptance at ${width}×${height}`, { timeout: 120000 }, async t => {
    const browser = await launch()
    t.after(() => browser.close())
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: 1,
      isMobile: width === 390, hasTouch: width === 390,
      serviceWorkers: 'block', acceptDownloads: false, reducedMotion: 'reduce'
    })
    const requests = []
    const errors = []
    await context.routeWebSocket('**/*', socket => {
      requests.push(socket.url())
      return socket.close()
    })
    await context.route('**/*', route => {
      const request = route.request()
      if (request.url() === url && request.isNavigationRequest() && request.resourceType() === 'document') {
        return route.fulfill({ path: entry, contentType: 'text/html; charset=utf-8' })
      }
      requests.push(request.url())
      return route.abort()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('dialog', async dialog => {
      errors.push(`Unexpected dialog: ${dialog.message()}`)
      await dialog.dismiss()
    })
    try {
      await page.goto(url, { waitUntil: 'load' })
      await checkView(page, 'opening view')
      assert.equal(await page.evaluate(() => innerWidth), width, 'Viewport must match the requested device width')
      const views = await discover(page)
      await checkCatalogue(page, views)
      await checkEstimator(page, views)
      await checkSamples(page, views)
      await checkPlates(page, views)
      await checkLighting(page, views)
      await checkMotion(page, views)
      await checkRenderedPalette(page, views)
      await checkStorageFailure(page, views)
      if (width === 390) await checkMobileHeader(page)
    } finally {
      await context.close()
      assert.deepEqual(errors, [], 'Uncaught browser errors or dialogs')
      assert.deepEqual(requests, [], 'Self-contained showcase attempted additional resource or network requests')
    }
  })
}
