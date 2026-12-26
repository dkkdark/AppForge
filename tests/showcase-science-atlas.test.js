const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const { launch } = require('../plugins/appforge/lib/probe')
const { scanSource } = require('../plugins/appforge/lib/inspect')

const dir = path.resolve(__dirname, '../evidence/cross-domain/pelagic-expedition')
const entry = path.join(dir, 'index.html')
const url = 'https://product.invalid/index.html'
const selector = id => `[data-testid="${id}"]:visible`
const control = (page, id) => page.locator(selector(id))
const tabs = page => page.locator('[data-testid="view-tab"][data-view]:visible')
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

async function eventually(read, accepts, message) {
  const deadline = Date.now() + 4000
  let value
  do {
    value = await read()
    if (accepts(value)) return value
    await pause(60)
  } while (Date.now() < deadline)
  assert.fail(message + ' (last observation ' + JSON.stringify(value)?.slice(0, 300) + ')')
}

async function openAtlas(browser, viewport, reducedMotion) {
  const phone = viewport.width === 390
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1,
    hasTouch: phone, isMobile: phone, reducedMotion, serviceWorkers: 'block', acceptDownloads: false })
  const errors = []
  const requests = []
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)))
  await context.routeWebSocket('**/*', socket => {
    requests.push(socket.url())
    socket.close()
  })
  await context.route('**/*', route => {
    const request = route.request()
    if (request.url() === url && request.isNavigationRequest() && request.resourceType() === 'document' && request.method() === 'GET') {
      return route.fulfill({ path: entry, contentType: 'text/html; charset=utf-8' })
    }
    requests.push(request.url())
    return route.abort()
  })
  const page = await context.newPage()
  page.setDefaultTimeout(4500)
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  } catch (error) {
    await context.close()
    throw error
  }
  return { page, context, errors, requests, activate: locator => phone ? locator.tap() : locator.click() }
}

async function checkPage(session) {
  const { page, errors, requests } = session
  const state = await page.evaluate(() => ({
    width: innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    italic: [...document.querySelectorAll('h1,h2,h1 *,h2 *,[role=heading],.display,.masthead,.headline,svg text')]
      .filter(el => el.getClientRects().length && el.textContent.trim() &&
        (el.localName !== 'text' || parseFloat(getComputedStyle(el).fontSize) >= 32) &&
        /italic|oblique/.test(getComputedStyle(el).fontStyle)).map(el => el.textContent.trim()),
    text: document.body.innerText,
  }))
  assert.equal(state.width, page.viewportSize().width, 'responsive viewport must match device width')
  assert.ok(state.scrollWidth <= state.width, `horizontal overflow ${state.scrollWidth} > ${state.width}`)
  assert.deepEqual(state.italic, [])
  assert.doesNotMatch(state.text, /\b(?:demo only|concept (?:only|app|site)|for demonstration|prototype only|mock data|placeholder content|coming soon|lorem ipsum)\b/i)
  assert.deepEqual(errors, [], 'uncaught browser errors')
  assert.deepEqual(requests, [], 'atlas must work without external or sibling resources')
}

async function mapFrame(page) {
  return page.evaluate(() => {
    const canvases = [...document.querySelectorAll('canvas')].filter(el => {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      return r.width && r.height && s.visibility === 'visible' && Number(s.opacity) > 0
    }).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)
    const canvas = canvases[0]
    if (!canvas) return null
    const r = canvas.getBoundingClientRect()
    const ctx = canvas.getContext('2d')
    if (!ctx || !canvas.width || !canvas.height) return null
    const { width, height } = canvas
    const pixels = ctx.getImageData(0, 0, width, height).data
    const colors = new Set(), tiles = new Set(), edges = new Set()
    let opaque = 0, water = 0, samples = 0, hash = 2166136261
    let glacier = 0, deepWater = 0
    const marineTiles = new Set()
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const i = (y * width + x) * 4
        const [red, green, blue, alpha] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]]
        samples++
        hash = Math.imul(hash ^ ((red << 24) | (green << 16) | (blue << 8) | alpha), 16777619)
        if (alpha < 16) continue
        opaque++
        const tile = Math.floor(x * 6 / width) + 6 * Math.floor(y * 6 / height)
        tiles.add(tile)
        colors.add((red << 16) | (green << 8) | blue)
        if (alpha >= 240 && green > red + 6 && blue > red + 3 && Math.abs(green - blue) <= 55 && green >= 65) {
          water++
          marineTiles.add(tile)
          if (red >= 175 && green >= 200 && blue >= 195) glacier++
          if (red < 155 && blue >= 125 && green >= 100) deepWater++
        }
        if (x >= 2 && Math.abs(red - pixels[i - 8]) + Math.abs(green - pixels[i - 7]) + Math.abs(blue - pixels[i - 6]) + Math.abs(alpha - pixels[i - 5]) > 12) edges.add(tile)
      }
    }
    return { width: r.width, height: r.height, x: r.x, y: r.y, colors: colors.size,
      coverage: tiles.size, edges: edges.size, water: water / samples, painted: opaque / samples, hash,
      glacier: glacier / samples, deepWater: deepWater / samples, marineTiles: marineTiles.size }
  })
}

function checkMap(frame, viewport) {
  assert.ok(frame, 'a visible Canvas 2D map must be painted on opening')
  assert.ok(frame.x <= 1 && frame.x + frame.width >= viewport.width - 1, 'map must reach both horizontal edges')
  assert.ok(frame.y < viewport.height * 0.3 && frame.height >= viewport.height * 0.5, 'map must dominate the opening viewport')
  assert.ok(frame.colors >= 16 && frame.coverage >= 24 && frame.edges >= 12, 'distributed contour detail must be present')
  assert.ok(frame.painted >= 0.95 && frame.water >= 0.75, `marine colors must dominate the painted map ${JSON.stringify(frame)}`)
  assert.ok(frame.glacier >= 0.1 && frame.deepWater >= 0.05 && frame.marineTiles >= 32,
    `map must distribute glacier shallows and deeper water across the chart ${JSON.stringify(frame)}`)
}

async function frameChanges(page) {
  return page.evaluate(async () => {
    const canvases = [...document.querySelectorAll('canvas')].filter(c => c.getClientRects().length && c.getContext('2d'))
    const capture = () => canvases.map(c => c.getContext('2d').getImageData(0, 0, c.width, c.height))
    let previous = capture()
    const changes = []
    for (let sample = 0; sample < 4; sample++) {
      await new Promise(resolve => setTimeout(resolve, 120))
      const next = capture(), moved = new Set()
      let changed = 0
      next.forEach(({ data, width, height }, index) => {
        const old = previous[index].data
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] === old[i] && data[i + 1] === old[i + 1] && data[i + 2] === old[i + 2] && data[i + 3] === old[i + 3]) continue
          changed++
          const p = i / 4
          moved.add(Math.floor((p % width) * 6 / width) + 6 * Math.floor(Math.floor(p / width) * 6 / height))
        }
      })
      changes.push({ changed, regions: moved.size })
      previous = next
    }
    return changes
  })
}

async function discover(session) {
  const { page, activate } = session
  const names = await tabs(page).evaluateAll(nodes => nodes.map(n => n.dataset.view))
  assert.ok(names.length >= 4 && names.every(Boolean) && new Set(names).size === names.length, 'four distinct named views required')
  const views = []
  for (let i = 0; i < names.length; i++) {
    await activate(tabs(page).nth(i))
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    await checkPage(session)
    const visible = await page.evaluate(() => {
      const shown = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'
      const controls = [...document.querySelectorAll('[data-testid]')].filter(shown)
      const ids = controls.map(e => e.dataset.testid).filter(id => id !== 'view-tab')
      const body = document.body.cloneNode(true)
      const text = [...document.querySelectorAll('body *')].filter(e => shown(e) && !e.closest('[data-testid=view-tab]') && !e.children.length && !e.matches('script,style')).map(e => e.textContent.trim()).filter(Boolean)
      return { ids, signature: JSON.stringify([ids, text]), stations: ids.filter(id => id === 'station-item').length }
    })
    views.push({ index: i, name: names[i], ...visible })
  }
  assert.ok(new Set(views.map(v => v.signature)).size >= 4, 'tabs must expose distinct working content')
  const find = (...ids) => {
    const view = views.filter(v => ids.every(id => v.ids.includes(id))).sort((a, b) => b.stations - a.stations)[0]
    assert.ok(view, `missing accessible view for ${ids.join(', ')}`)
    return view
  }
  const go = async view => {
    await activate(tabs(page).nth(view.index))
    await checkPage(session)
  }
  return { find, go, views }
}

async function profile(page) {
  return control(page, 'depth-profile').first().evaluate(root => {
    const svg = root.matches('svg') ? root : root.querySelector('svg')
    if (!svg || !svg.getBoundingClientRect().width || !svg.getBoundingClientRect().height) return ''
    const shapes = [...svg.querySelectorAll('path,polyline,polygon,line,circle,rect,ellipse,use')].filter(n => !n.closest('defs') && getComputedStyle(n).visibility !== 'hidden')
    if (!shapes.length) return ''
    return JSON.stringify(shapes.map(n => [n.localName, ...['d','points','x','y','x1','x2','y1','y2','cx','cy','r','height','width','transform','href'].map(k => n.getAttribute(k)), n.getCTM()?.toString()]))
  })
}

const stationLabels = page => control(page, 'station-item').evaluateAll(nodes => nodes.map(n => (n.innerText || n.getAttribute('aria-label') || n.title || n.textContent).trim()))
const routeText = page => control(page, 'waypoint-list').first().evaluate(e => e.innerText.trim())
const storage = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])))

async function exercise(session) {
  const { page, activate } = session
  const { find, go } = await discover(session)
  const stations = find('station-item')
  const depth = find('depth-slider', 'depth-profile')
  const filters = find('filter-chip', 'station-item')
  const comparator = find('compare-toggle')
  const route = find('waypoint-add', 'waypoint-list')
  await go(stations)
  const labels = await stationLabels(page)
  assert.ok(new Set(labels.filter(Boolean)).size >= 8, 'eight distinct identifiable research stations required')
  await activate(control(page, 'station-item').first())
  await go(depth)
  const slider = control(page, 'depth-slider').first()
  const firstProfile = await profile(page)
  assert.ok(firstProfile, 'visible SVG transect geometry required')
  const value = () => slider.evaluate(e => e.value ?? e.getAttribute('aria-valuenow'))
  const original = await value()
  await slider.press('Home')
  if (await value() === original) await slider.press('End')
  assert.notEqual(await value(), original, 'depth must be adjustable')
  await eventually(() => profile(page), v => v && v !== firstProfile, 'depth changes must update SVG geometry')
  await slider.press('Home')
  const beforeStation = await profile(page)
  await go(stations)
  await activate(control(page, 'station-item').nth(1))
  await go(depth)
  await control(page, 'depth-slider').first().press('Home')
  await eventually(() => profile(page), v => v && v !== beforeStation, 'station selection must change the transect at equal depth')
  await checkPage(session)

  await go(filters)
  const all = await stationLabels(page)
  const chips = control(page, 'filter-chip')
  assert.ok(await chips.count() >= 2, 'filter choices required')
  let narrowed = false
  for (let i = 0; i < await chips.count(); i++) {
    await activate(chips.nth(i))
    await pause(150)
    const subset = await stationLabels(page)
    if (subset.length > 0 && subset.length < all.length && subset.every(label => all.includes(label))) {
      narrowed = true
      break
    }
  }
  assert.ok(narrowed, 'filter must narrow actual station results')
  let restored = false
  for (let i = 0; i < await chips.count(); i++) {
    await activate(chips.nth(i))
    await pause(150)
    const current = await stationLabels(page)
    if (current.length === all.length && all.every(label => current.includes(label))) { restored = true; break }
  }
  assert.ok(restored, 'full station collection must be recoverable')

  await go(comparator)
  const comparison = () => page.evaluate(() => {
    const ignored = '[data-testid=compare-toggle],[data-testid=view-tab],[data-testid=station-item],[data-testid=filter-chip]'
    return [...document.querySelectorAll('body *')].filter(e => !e.closest(ignored) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.matches('script,style')).map(e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ') + (e.matches('svg') ? e.innerHTML : '')).filter(Boolean).join('\n')
  })
  const initial = await comparison()
  const toggles = control(page, 'compare-toggle')
  await activate(toggles.first())
  if (await toggles.count() > 1) await activate(toggles.nth(1))
  else if (await control(page, 'station-item').count() > 2) await activate(control(page, 'station-item').nth(2))
  await eventually(comparison, v => v !== initial && /\d/.test(v), 'comparison must update visible data beyond the toggle itself')
  await checkPage(session)

  await go(route)
  const before = await routeText(page)
  const savedBefore = await storage(page)
  const add = async () => {
    const buttons = control(page, 'waypoint-add')
    for (let i = 0; i < await buttons.count(); i++) {
      if (await buttons.nth(i).isEnabled()) { await activate(buttons.nth(i)); return }
    }
    assert.fail('no available waypoint action')
  }
  await add()
  const first = await eventually(() => routeText(page), v => v && v !== before, 'adding a waypoint must change the route list')
  await go(stations)
  await activate(control(page, 'station-item').nth(4))
  await go(route)
  const actions = control(page, 'waypoint-add')
  if (await actions.count() > 1 && await actions.nth(1).isEnabled()) await activate(actions.nth(1))
  else await add()
  const second = await eventually(() => routeText(page), v => v && v !== first && v !== before, 'a second station must extend the route')
  const saved = await eventually(() => storage(page), v => Object.keys(v).length && JSON.stringify(v) !== JSON.stringify(savedBefore), 'route changes must reach localStorage')
  await checkPage(session)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await go(route)
  await eventually(() => routeText(page), v => v === second, 'ordered waypoint list must survive reload')
  const after = await storage(page)
  assert.ok(Object.keys(saved).some(k => saved[k] !== savedBefore[k] && saved[k] === after[k]), 'changed persistent state must survive reload')
  await checkPage(session)
}

async function verifyLinkedTransect(session) {
  const { page, activate } = session
  const slider = control(page, 'depth-slider')
  const markers = control(page, 'station-item')
  const sample = async () => ({
    hash: (await mapFrame(page)).hash,
    geometry: await profile(page),
    cast: await control(page, 'depth-profile').evaluate(svg => {
      const point = svg.querySelector('circle')
      const floor = svg.querySelector('polyline')
      return { x: point.cx.baseVal.value, y: point.cy.baseVal.value, floor: floor.getAttribute('points') }
    }),
    depth: Number(await slider.inputValue()),
  })
  const initial = await sample()
  await activate(markers.locator('xpath=self::*[@aria-pressed="false"]').first())
  const selected = await sample()
  assert.equal(selected.depth, initial.depth)
  assert.notEqual(selected.hash, initial.hash, 'station selection must redraw the stationary map')
  assert.notEqual(selected.geometry, initial.geometry)
  assert.notEqual(selected.cast.x, initial.cast.x, 'cast must move to the new station')
  assert.notEqual(selected.cast.floor, initial.cast.floor, 'station must change the seabed section')
  assert.equal(selected.cast.y, initial.cast.y)
  await slider.press(selected.depth === 0 ? 'End' : 'Home')
  const adjusted = await sample()
  assert.notEqual(adjusted.depth, selected.depth)
  assert.notEqual(adjusted.hash, selected.hash, 'depth changes must redraw Canvas even without animation')
  assert.notEqual(adjusted.geometry, selected.geometry)
  assert.notEqual(adjusted.cast.y, selected.cast.y, 'depth must move the cast vertically')
  assert.equal(adjusted.cast.x, selected.cast.x)
  assert.equal(adjusted.cast.floor, selected.cast.floor)
  assert.equal(Math.sign(adjusted.cast.y - selected.cast.y), Math.sign(adjusted.depth - selected.depth))
  assert.ok((await frameChanges(page)).every(c => c.changed === 0), 'manual changes must leave the reduced-motion map still')
  await checkPage(session)
}

const routeKey = 'pelagic.expedition.route.v1'
const mobile = { width: 390, height: 844 }
const routeNames = page => control(page, 'waypoint-list').locator('li strong').allInnerTexts()
const totals = page => page.locator('#totals strong').allInnerTexts()
const statusText = async page => {
  const status = page.locator('#saveState')
  assert.ok(await status.isVisible(), 'save status must be visible')
  return (await status.innerText()).trim()
}
const savedRoute = async page => JSON.parse((await storage(page))[routeKey] ?? 'null')
async function openRoute(session) {
  await session.activate(session.page.locator('[data-testid=view-tab][data-view=route]'))
  await checkPage(session)
}
async function addStation(session, id) {
  const { page, activate } = session
  await page.locator('#routeStation').selectOption(String(id))
  await activate(control(page, 'waypoint-add'))
  await checkPage(session)
}
async function assertRoute(page, names, speed) {
  assert.deepEqual(await routeNames(page), names)
  assert.equal(await page.locator('#speed').inputValue(), speed)
  const metrics = await totals(page)
  assert.equal(metrics[2], String(names.length))
  if (names.length < 2) assert.deepEqual(metrics.slice(0, 2), ['0.0 nmi', '0 h 0 min'])
  else {
    assert.ok(parseFloat(metrics[0]) > 0, 'distinct calls require positive distance')
    assert.notEqual(metrics[1], '0 h 0 min')
  }
}

async function checkToolbar(session) {
  const { page } = session
  const buttons = tabs(page)
  const views = ['atlas', 'lab', 'compare', 'route']
  const labels = ['Atlas', 'Depth lab', 'Compare', 'Route']
  const verifyFocus = async button => {
    assert.ok(await button.evaluate(el => {
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      return document.activeElement === el && el.matches(':focus-visible') &&
        style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 &&
        style.outlineColor !== 'transparent' && style.outlineColor !== 'rgba(0, 0, 0, 0)' &&
        rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight
    }), 'keyboard focus must remain visible on the activated toolbar button')
  }
  const verifyClearance = async () => {
    const collisions = await page.evaluate(() => {
      const toolbar = document.querySelector('nav').getBoundingClientRect()
      const targets = document.querySelectorAll('#markers button, #markers button span, .chartTitle, .compass, .legend, #motion, #readout')
      return [...targets].filter(el => {
        const r = el.getBoundingClientRect()
        return r.width && r.height && r.left < toolbar.right && r.right > toolbar.left && r.top < toolbar.bottom && r.bottom > toolbar.top
      }).map(el => el.getAttribute('aria-label') || el.innerText)
    })
    assert.deepEqual(collisions, [], 'toolbar must not cover station markers, labels or map data')
    const markers = control(page, 'station-item')
    assert.ok(await markers.count() >= 8)
    assert.ok(await markers.evaluateAll(nodes => nodes.every(el => {
      const r = el.getBoundingClientRect()
      return r.width >= 44 && r.height >= 44 && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })), 'every marker must be directly reachable on the map')
  }
  await verifyClearance()
  for (let i = 0; i < views.length; i++) {
    const button = buttons.nth(i)
    assert.equal(await button.getAttribute('data-view'), views[i])
    assert.equal((await button.innerText()).trim(), labels[i])
    assert.ok(await button.locator('svg').isVisible(), 'each map tool needs a visible pictogram')
    assert.ok(await button.evaluate(el => {
      const r = el.getBoundingClientRect()
      return el.localName === 'button' && r.width >= 44 && r.height >= 44 && el.scrollWidth <= el.clientWidth + 1
    }))
    await page.keyboard.press('Tab')
    await verifyFocus(button)
    await page.keyboard.press(i % 2 ? 'Space' : 'Enter')
    await verifyFocus(button)
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    assert.deepEqual(await page.locator('[data-panel]:visible').evaluateAll(nodes => nodes.map(n => n.dataset.panel)), [views[i]])
    await checkPage(session)
  }
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Space')
  await verifyFocus(buttons.first())
  assert.ok(await page.locator('#atlas').isVisible(), 'keyboard must reopen the atlas from another view')
  await verifyClearance()
}

test('mobile atlas toolbar and cruise planner recovery', { timeout: 120000 }, async t => {
  const browser = await launch()
  t.after(() => browser.close())
  const scenario = async (name, run) => t.test(name, async () => {
    const session = await openAtlas(browser, mobile, 'reduce')
    try {
      await run(session)
      await checkPage(session)
    } finally {
      await session.context.close()
      assert.deepEqual(session.errors, [], 'uncaught browser errors')
      assert.deepEqual(session.requests, [], 'unexpected resource requests')
    }
  })
  await scenario('keyboard operation, visible focus and map clearance', checkToolbar)
  for (const [name, raw] of [
    ['malformed JSON', '{"calls":'],
    ['unknown station ID 9', JSON.stringify({ calls: [1, 9], speed: '12' })],
    ['unsupported speed 100', JSON.stringify({ calls: [1, 2], speed: '100' })],
    ['storage access denied', null],
  ]) {
    await scenario(name, async session => {
      const { page } = session
      if (raw === null) {
        await page.addInitScript(() => {
          Object.defineProperty(window, 'localStorage', { configurable: true, get() {
            throw new DOMException('Storage access denied', 'SecurityError')
          } })
        })
      } else {
        await page.evaluate(([key, value]) => localStorage.setItem(key, value), [routeKey, raw])
      }
      await page.reload({ waitUntil: 'domcontentloaded' })
      await openRoute(session)
      await assertRoute(page, [], '10')
      assert.match(await statusText(page), raw === null ? /storage unavailable.*memory/i : /invalid saved route.*10 knots/i)
      await addStation(session, 1)
      await addStation(session, 2)
      await page.locator('#speed').selectOption('12')
      await assertRoute(page, ['Fjord', 'Brim'], '12')
      if (raw === null) {
        assert.match(await statusText(page), /(?:could not save|save failed).*(?:session only|memory)/i)
        assert.ok(await page.getByRole('button', { name: 'Retry save' }).isVisible())
      } else {
        assert.match(await statusText(page), /saved on this device/i)
        assert.deepEqual(await savedRoute(page), { calls: [1, 2], speed: '12' })
      }
    })
  }
  await scenario('quota failure, repeated failure, successful retry and reload', async session => {
    const { page, activate } = session
    await openRoute(session)
    await page.locator('#speed').selectOption('15')
    await addStation(session, 2)
    const previous = await savedRoute(page)
    assert.deepEqual(previous, { calls: [2], speed: '15' })
    await page.evaluate(key => {
      const original = Storage.prototype.setItem
      window.quotaAttempts = 0
      window.restoreWrites = () => { Storage.prototype.setItem = original }
      Storage.prototype.setItem = function (name, value) {
        if (this === localStorage && name === key) {
          window.quotaAttempts++
          throw new DOMException('Quota exceeded', 'QuotaExceededError')
        }
        return original.call(this, name, value)
      }
    }, routeKey)
    await addStation(session, 1)
    const retry = page.getByRole('button', { name: 'Retry save', exact: true })
    const names = ['Brim', 'Fjord']
    const expectedTotals = await totals(page)
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (attempt === 2) await activate(retry)
      assert.equal(await page.evaluate(() => window.quotaAttempts), attempt)
      assert.ok(await retry.isVisible() && await retry.isEnabled())
      const message = await statusText(page)
      assert.match(message, /(?:could not save|save failed).*(?:session only|memory)/i)
      assert.doesNotMatch(message, /saved on this device/i)
      assert.deepEqual(await savedRoute(page), previous, 'failed writes must preserve the previous saved route')
      await assertRoute(page, names, '15')
      assert.deepEqual(await totals(page), expectedTotals)
      await checkPage(session)
    }
    await page.evaluate(() => window.restoreWrites())
    await activate(retry)
    assert.ok(await retry.isHidden())
    assert.match(await statusText(page), /saved on this device/i)
    assert.deepEqual(await savedRoute(page), { calls: [2, 1], speed: '15' })
    await assertRoute(page, names, '15')
    assert.deepEqual(await totals(page), expectedTotals)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await openRoute(session)
    await assertRoute(page, names, '15')
    assert.deepEqual(await totals(page), expectedTotals)
    assert.match(await statusText(page), /restored from this device/i)
    assert.ok(await retry.isHidden())
  })
  await scenario('removing the middle return-trip waypoint merges adjacent duplicates and persists zero transit', async session => {
    const { page, activate } = session
    await openRoute(session)
    for (const id of [1, 2, 1]) await addStation(session, id)
    await assertRoute(page, ['Fjord', 'Brim', 'Fjord'], '10')
    assert.deepEqual(await savedRoute(page), { calls: [1, 2, 1], speed: '10' })
    await activate(page.getByRole('button', { name: 'Remove Brim call 2' }))
    await assertRoute(page, ['Fjord'], '10')
    assert.deepEqual(await savedRoute(page), { calls: [1], speed: '10' })
    assert.equal(await page.locator('#routeChart polyline').evaluate(el => el.points.numberOfItems), 1)
    assert.match(await statusText(page), /saved.*duplicate merged/i)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await openRoute(session)
    await assertRoute(page, ['Fjord'], '10')
    assert.deepEqual(await savedRoute(page), { calls: [1], speed: '10' })
    assert.equal(await page.locator('#routeChart polyline').evaluate(el => el.points.numberOfItems), 1)
  })
})

test('pelagic atlas source is self-contained and free of display italics and disclaimers', () => {
  assert.ok(fs.statSync(entry).isFile())
  const scan = scanSource(dir, '', { production: true })
  assert.deepEqual(scan.displayItalics, [])
  assert.deepEqual(scan.demoCopy, [])
  assert.deepEqual(scan.stubs, [])
  const html = fs.readFileSync(entry, 'utf8')
  assert.match(html, /prefers-reduced-motion\s*:\s*reduce/i)
  assert.match(html, /\blocalStorage\b/)
  assert.match(html, /<canvas\b/i)
  assert.match(html, /<svg\b|createElementNS\s*\(/i)
  assert.doesNotMatch(html, /<(?:script|img|iframe|video|audio|source)\b[^>]*\bsrc\s*=\s*['"](?!data:|blob:)[^'"]+['"]/i)
})

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`pelagic atlas ${viewport.width}x${viewport.height}`, { timeout: 120000 }, async t => {
    const browser = await launch()
    t.after(() => browser.close())
    for (const reducedMotion of ['no-preference', 'reduce']) {
      await t.test(reducedMotion, async () => {
        const session = await openAtlas(browser, viewport, reducedMotion)
        try {
          const { page } = session
          checkMap(await mapFrame(page), viewport)
          await checkPage(session)
          if (reducedMotion === 'reduce') {
            await pause(500)
            const changes = await frameChanges(page)
            assert.ok(changes.every(c => c.changed === 0), 'reduced motion must stop autonomous current animation')
            const looping = await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity && Number(a.effect.getTiming().duration) > 1).length)
            assert.equal(looping, 0, 'continuous CSS motion must stop')
            await verifyLinkedTransect(session)
          } else {
            const changes = await frameChanges(page)
            assert.ok(changes.filter(c => c.changed > 8 && c.regions >= 3).length >= 2, 'live current particles must move across multiple map regions')
          }
          await exercise(session)
        } finally {
          await session.context.close()
          assert.deepEqual(session.errors, [], 'uncaught browser errors')
          assert.deepEqual(session.requests, [], 'unexpected resource requests')
        }
      })
    }
  })
}
