const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { launch } = require('../plugins/appforge/lib/probe')
const { scanSource } = require('../plugins/appforge/lib/inspect')

const dir = path.resolve(__dirname, '../evidence/cross-domain/polyrhythm-atelier')
const entry = path.join(dir, 'index.html')
const url = 'https://product.invalid/index.html'
const forbidden = /\b(?:concept|demo|lorem|todo)\b/i

 test('atelier source meets production and motion requirements', () => {
  const html = fs.readFileSync(entry, 'utf8')
  const report = scanSource(dir, '', { production: true })
  for (const key of ['displayItalics', 'demoCopy', 'stubs']) {
    assert.deepEqual(report[key], [], key)
  }
  assert.equal(report.productDepth.shallowLandingWarning, null)
  assert.match(html, /@media[^{}]*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i)
  assert.match(html, /@keyframes\s+/i)
  assert.match(html, /\btransition(?:-property)?\s*:/i)
  assert.match(html, /\brequestAnimationFrame\s*\(/)
  assert.match(html, /\btabular-nums\b/i)
  assert.doesNotMatch(html, /\b(?:(?:webkit)?(?:Offline)?AudioContext|AudioWorkletNode|OscillatorNode|AudioBufferSourceNode|AudioBuffer|HTMLAudioElement|createOscillator|createBufferSource|createMediaElementSource|createGain|decodeAudioData|speechSynthesis|SpeechSynthesisUtterance)\b|\bnew\s+(?:window\.)?Audio\s*\(|<\s*(?:audio|video)\b|\.play\s*\(|data:audio\//i, 'The visualizer must contain no audio synthesis or playback APIs')
  const copy = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ')
  assert.doesNotMatch(copy, /\b(?:metronome clicks?|hear the|listen to|enable audio|enable sound|play sound|audio playback|sound synthesis)\b/i)
  for (const color of ['0D2228', '163840', 'F25C2A', 'F4C95D']) {
    assert.match(html, new RegExp('#' + color + '\\b', 'i'))
  }
})

async function checkView(page) {
  const result = await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const visible = el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible'
    const italic = [...document.querySelectorAll('body *')].filter(el => {
      if (!visible(el)) return false
      const style = getComputedStyle(el)
      return (el.closest('h1,h2,h3,[role=heading],.display,.masthead,.headline,.title') || parseFloat(style.fontSize) >= 32) &&
        /italic|oblique/.test(style.fontStyle) && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
    }).map(el => el.textContent.trim().slice(0, 80))
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const content = []
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement
      if (!el || el.closest('script,style,[data-testid=view-tab]') || !visible(el)) continue
      const text = walker.currentNode.textContent.trim()
      if (text) content.push(text)
    }
    const controls = [...document.querySelectorAll('button,input,select,textarea,canvas,svg,[role=slider]')]
      .filter(el => visible(el) && !el.closest('[data-testid=view-tab]'))
      .map(el => [el.localName, el.dataset.testid, el.getAttribute('aria-label'), el.type])
    return { width: document.documentElement.scrollWidth, viewport: innerWidth,
      text: document.body.innerText, italic, content, controls }
  })
  assert.ok(result.width <= result.viewport, `Horizontal overflow ${result.width} > ${result.viewport}`)
  assert.doesNotMatch(result.text, forbidden)
  assert.deepEqual(result.italic, [])
  assert.ok(result.controls.length, 'View must expose interactive controls or graphics')
  return JSON.stringify([result.content, result.controls])
}

async function stepState(cell) {
  return cell.evaluate(el => {
    const state = ['aria-pressed', 'aria-checked', 'aria-selected', 'data-accent', 'data-active', 'data-state']
      .filter(key => el.hasAttribute(key)).map(key => [key, el.getAttribute(key)])
    if (el.matches('input[type=checkbox],input[type=radio]')) state.push(['checked', el.checked])
    if (state.length) return JSON.stringify(state)
    const css = getComputedStyle(el)
    return JSON.stringify([el.innerText, el.getAttribute('aria-label'), css.backgroundColor, css.color, css.borderColor, css.boxShadow])
  })
}

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`offline atelier interactions and restoration at ${width}x${height}`, { timeout: 90000 }, async t => {
    const browser = await launch()
    t.after(() => browser.close())
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1,
      isMobile: width < 700, hasTouch: width < 700, serviceWorkers: 'block', acceptDownloads: false })
    const errors = []
    const requests = []
    await context.routeWebSocket('**/*', socket => {
      requests.push(socket.url())
      return socket.close()
    })
    await context.route('**/*', route => {
      const request = route.request()
      if (request.url() === url && request.method() === 'GET' && request.isNavigationRequest() && request.frame().parentFrame() === null) {
        return route.fulfill({ path: entry, contentType: 'text/html; charset=utf-8' })
      }
      requests.push(request.url())
      return route.abort()
    })
    const audioAttempts = []
    await context.exposeBinding('__reportAudioAttempt', (_, name) => audioAttempts.push(name))
    await context.addInitScript(() => {
      const report = name => {
        window.__reportAudioAttempt(name)
        throw new Error('Forbidden audio operation: ' + name)
      }
      for (const name of ['AudioContext', 'webkitAudioContext', 'OfflineAudioContext', 'webkitOfflineAudioContext', 'Audio', 'AudioWorkletNode', 'OscillatorNode', 'AudioBufferSourceNode', 'SpeechSynthesisUtterance']) {
        const original = window[name]
        if (typeof original !== 'function') continue
        window[name] = new Proxy(original, {
          construct() { return report(name) },
          apply() { return report(name) },
        })
      }
      HTMLMediaElement.prototype.play = function () { return report('HTMLMediaElement.play') }
      if (window.speechSynthesis) window.speechSynthesis.speak = () => report('speechSynthesis.speak')
      document.addEventListener('playing', () => window.__reportAudioAttempt('media playing'), true)
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', error => errors.push(error.message))
    const visible = id => page.locator(`[data-testid="${id}"]:visible`)
    const tabs = page.locator('[data-testid="view-tab"][data-view]:visible')
    const activate = locator => width < 700 ? locator.tap() : locator.click()
    await page.goto(url)
    await tabs.first().waitFor()
    assert.equal(await page.evaluate(() => innerWidth), width)
    await checkView(page)
    // Inspect the untouched opening frame before navigation can trigger a repaint.
    const opening = await page.evaluate(() => {
      const canvas = document.querySelector('#scope')
      const visible = el => {
        if (!el || !el.getClientRects().length) return false
        for (let node = el; node; node = node.parentElement) {
          const css = getComputedStyle(node)
          if (css.visibility !== 'visible' || Number(css.opacity) === 0 || css.display === 'none') return false
        }
        const box = el.getBoundingClientRect()
        return box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight
      }
      if (!visible(canvas)) throw new Error('Opening waveform must be visible')
      const ctx = canvas.getContext('2d')
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      let opaque = 0
      let cool = 0
      let warm = 0
      const colors = new Set()
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] !== 255) continue
        opaque++
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2]
        colors.add((r >> 3) * 1024 + (g >> 3) * 32 + (b >> 3))
        if (g > r + 15 && b > r + 15) cool++
        if (r > b + 35 && r > g + 5) warm++
      }
      const circles = [...document.querySelectorAll('#rings circle')].filter(visible)
      const lanes = circles.filter(el => {
        const css = getComputedStyle(el)
        return el.r.baseVal.value > 100 && css.stroke !== 'none' && parseFloat(css.strokeWidth) > 0 && Number(css.strokeOpacity) > 0
      })
      return { opaque, cool, warm, colors: colors.size, primitives: circles.length,
        radii: [...new Set(lanes.map(el => el.r.baseVal.value))] }
    })
    assert.ok(opening.opaque > 1000, 'Initial waveform must contain substantial opaque pixels')
    assert.ok(opening.colors >= 8, 'Initial Canvas must contain multiple distinct opaque color buckets')
    assert.ok(opening.cool > 100 && opening.warm > 100, 'Initial Canvas needs both cool field and warm waveform hues')
    assert.ok(opening.radii.length >= 2 && opening.primitives >= 6, 'Initial stage must show two distinct SVG beat rings and their markers')
    const views = await tabs.evaluateAll(nodes => nodes.map(n => n.dataset.view))
    assert.ok(views.length >= 4)
    assert.ok(views.every(v => v.trim()))
    assert.equal(new Set(views).size, views.length)
    const locations = new Map()
    const signatures = new Set()
    const ids = ['tempo-input', 'ratio-select', 'step-cell', 'preset-btn', 'save-btn']
    async function openView(view) {
      const index = await tabs.evaluateAll((nodes, name) => nodes.findIndex(n => n.dataset.view === name), view)
      assert.ok(index >= 0, `Missing view ${view}`)
      await activate(tabs.nth(index))
      return checkView(page)
    }
    let stage
    let rings = false
    for (const view of views) {
      signatures.add(await openView(view))
      for (const id of ids) {
        const count = await visible(id).count()
        if (count > (locations.get(id)?.count || 0)) locations.set(id, { view, count })
      }
      if (await page.locator('canvas:visible').count()) stage ??= view
      rings ||= await page.locator('svg:visible').evaluateAll(nodes => nodes.some(svg => {
        const shapes = [...svg.querySelectorAll('circle,ellipse,path,line,polyline,polygon,use')]
          .filter(el => !el.closest('defs,clipPath,mask,symbol') && el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
        return shapes.length >= 3 && shapes.filter(el => el.matches('circle,ellipse,path,use')).length >= 2
      }))
    }
    assert.ok(signatures.size >= 4, 'Four distinct view contents are required')
    assert.ok(rings, 'Expected visible multi-primitive SVG beat rings')
    assert.ok(stage, 'Missing visible canvas stage')
    for (const id of ids) assert.ok(locations.has(id), `Missing visible ${id}`)
    async function control(id) {
      await openView(locations.get(id).view)
      return visible(id).first()
    }
    await openView(stage)
    await page.waitForFunction(() => [...document.querySelectorAll('canvas')].some(canvas => {
      if (!canvas.getClientRects().length || !canvas.width || !canvas.height) return false
      const ctx = canvas.getContext('2d')
      if (!ctx) return false
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      const colors = new Set()
      let painted = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3]) painted++
        colors.add(pixels[i + 3] ? ((pixels[i] << 24) | (pixels[i + 1] << 16) | (pixels[i + 2] << 8) | pixels[i + 3]) : 0)
        if (painted > 100 && colors.size > 1) return true
      }
      return false
    }))
    const bank = locations.get('preset-btn')
    assert.ok(bank.count >= 8, 'Expected at least eight available etudes')
    await openView(bank.view)
    const labels = await visible('preset-btn').evaluateAll(nodes => nodes.map(n => (n.innerText || n.getAttribute('aria-label') || n.title || '').trim()))
    assert.ok(new Set(labels.filter(label => /\p{L}|\d+\s*[:/×]\s*\d+/u.test(label) && !/^(?:preset|etude|study)\s*#?\d+$/i.test(label))).size >= 8, 'Expected eight distinct descriptive etude labels')
    async function readEdits() {
      const tempo = await (await control('tempo-input')).inputValue()
      const ratio = await (await control('ratio-select')).inputValue()
      await control('step-cell')
      const cells = await visible('step-cell').all()
      assert.ok(cells.length >= 2, 'Expected a step deck')
      const steps = await Promise.all(cells.map(stepState))
      return { tempo, ratio, steps }
    }
    const patterns = new Set()
    for (let i = 0; i < 8; i++) {
      await openView(bank.view)
      await activate(visible('preset-btn').nth(i))
      patterns.add(JSON.stringify(await readEdits()))
    }
    assert.ok(patterns.size > 1, 'Selecting different etudes must change the musical controls')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const storage = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)])))
    const before = await storage()
    const ratio = await control('ratio-select')
    const initialRatio = await ratio.inputValue()
    const nextRatio = await ratio.evaluate(el => [...el.options].find(o => !o.disabled && o.value && o.value !== el.value)?.value)
    assert.ok(nextRatio, 'Ratio builder needs another selectable ratio')
    await ratio.selectOption(nextRatio)
    assert.notEqual(await ratio.inputValue(), initialRatio)
    const tempo = await control('tempo-input')
    const initialTempo = await tempo.inputValue()
    const nextTempo = await tempo.evaluate(el => {
      const min = el.min === '' ? 1 : Number(el.min)
      const max = el.max === '' ? 300 : Number(el.max)
      const step = Number(el.step) || 1
      const current = Number(el.value)
      return String([current + 3 * step, current - 3 * step, current + step, current - step].find(n => n >= min && n <= max))
    })
    assert.notEqual(nextTempo, 'undefined')
    await tempo.fill(nextTempo)
    await tempo.blur()
    assert.notEqual(await tempo.inputValue(), initialTempo)
    const cell = await control('step-cell')
    await page.mouse.move(0, 0)
    const originalStep = await stepState(cell)
    await activate(cell)
    await page.mouse.move(0, 0)
    await cell.blur()
    await checkView(page)
    const changedStep = await stepState(cell)
    assert.notEqual(changedStep, originalStep, 'Step activation must change its observable accent state')
    const edited = await readEdits()
    assert.equal(edited.tempo, nextTempo)
    assert.equal(edited.ratio, nextRatio)
    assert.equal(edited.steps[0], changedStep)
    await activate(await control('save-btn'))
    await page.waitForFunction(previous => {
      const current = Object.fromEntries(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)]))
      return Object.keys(current).length > 0 && JSON.stringify(current) !== JSON.stringify(previous)
    }, before)
    for (const view of views) await openView(view)
    assert.deepEqual(await readEdits(), edited, 'Edits lost while switching panels')
    await page.reload()
    await tabs.first().waitFor()
    assert.deepEqual(await readEdits(), edited, 'Saved musical settings lost on reload')
    assert.ok(Object.keys(await storage()).length > 0)
    await checkView(page)
    assert.deepEqual(audioAttempts, [], 'Audio attempted during initialization, editing or restoration')

    await openView('generator')
    const hits = page.locator('#hits')
    await hits.press('Home')
    for (let i = 0; i < 4; i++) await hits.press('ArrowRight')
    assert.equal(await hits.inputValue(), '5')
    const pattern = () => page.locator('#pattern > *').evaluateAll(nodes => nodes.map(n => getComputedStyle(n).height))
    const generated = await pattern()
    assert.equal(generated.length, 12)
    assert.equal(new Set(generated).size, 2)
    await activate(page.locator('#rotate'))
    assert.notDeepEqual(await pattern(), generated, 'Rotation must move the generated accents')
    await activate(page.locator('#apply'))
    const pads = visible('step-cell')
    assert.equal(await pads.count(), 12)
    const accentFlags = () => pads.evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-pressed')))
    const accents = await accentFlags()
    assert.equal(accents.filter(v => v === 'true').length, 5)
    assert.equal(accents.filter(v => v === 'false').length, 7)
    assert.deepEqual(accents.map(v => v === 'true'), (await pattern()).map(h => parseFloat(h) === Math.max(...generated.map(parseFloat))))

    await openView('timbre')
    const sliders = page.locator('#timbre input[type=range]:visible')
    assert.ok(await sliders.count() >= 4, 'Expected four independent visual mixer controls')
    const spectrum = page.locator('#spectrum')
    assert.ok(await spectrum.isVisible())
    const mixerDefaults = await sliders.evaluateAll(nodes => nodes.map(n => n.value))
    for (const slider of await sliders.all()) {
      const name = await slider.getAttribute('aria-label')
      assert.ok(name && name.trim(), 'Mixer sliders need accessible labels')
      const beforeImage = await spectrum.screenshot()
      const previous = await slider.inputValue()
      await slider.press(previous === await slider.getAttribute('max') ? 'Home' : 'End')
      assert.notEqual(await slider.inputValue(), previous, name)
      await slider.blur()
      assert.ok(!beforeImage.equals(await spectrum.screenshot()), name + ' must change the rendered spectrum, not only its numeric output')
    }
    await activate(page.locator('#resetMix'))
    assert.deepEqual(await sliders.evaluateAll(nodes => nodes.map(n => n.value)), mixerDefaults)
    await openView(stage)
    await checkView(page)
    assert.deepEqual(await accentFlags(), accents)
    const play = page.locator('#play')
    assert.equal(await play.getAttribute('aria-pressed'), 'false')
    assert.ok(await pads.evaluateAll(nodes => nodes.every(n => {
      const r = n.getBoundingClientRect()
      return r.width >= 44 && r.height >= 44 && n.getAttribute('aria-label') && n.tabIndex >= 0
    })), 'Every accent must be named, keyboard accessible and at least 44px square')
    // Exercise the real restoration and save paths before installing the virtual clock.
    const storageKey = 'phase-atelier-v1'
    const seed = async raw => {
      await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: storageKey, raw })
      await page.reload()
      await tabs.first().waitFor()
      await checkView(page)
    }
    const status = page.locator('#status')
    const savedRows = page.locator('#saved .saved')
    const readMix = () => page.locator('#timbre input[type=range]').evaluateAll(nodes =>
      Object.fromEntries(nodes.map(el => [el.id, Number(el.value)])))
    const readStudy = async () => ({
      tempo: Number(await visible('tempo-input').inputValue()),
      ratio: await visible('ratio-select').inputValue(),
      steps: (await accentFlags()).map(value => value === 'true'),
      mix: await readMix(),
    })
    const defaults = {
      tempo: 90, ratio: '3:2',
      steps: Array.from({ length: 12 }, (_, i) => i === 0),
      mix: { a: 75, b: 60, bright: 35, decay: 55 },
    }
    const validCurrent = { name: 'Previous settings', ...defaults, tempo: 118, ratio: '4:3' }
    const fixtures = [
      ['malformed JSON', '{"current":'],
      ['invalid tempo', JSON.stringify({ current: { ...validCurrent, tempo: 241 }, saved: [] })],
      ['invalid ratio', JSON.stringify({ current: { ...validCurrent, ratio: '7:0' }, saved: [] })],
      ['invalid accent type', JSON.stringify({ current: { ...validCurrent, steps: [1, ...defaults.steps.slice(1)] }, saved: [] })],
      ['invalid mixer', JSON.stringify({ current: { ...validCurrent, mix: { ...defaults.mix, decay: 161 } }, saved: [] })],
    ]
    for (const [label, raw] of fixtures) {
      await seed(raw)
      assert.ok(await status.isVisible(), label + ' must produce visible recovery feedback')
      assert.match(await status.innerText(), /could not restore|unable to restore|invalid|corrupt|failed to restore/i, label)
      assert.deepEqual(await readStudy(), defaults, label + ' must recover usable defaults')
      assert.equal(await pads.count(), 12)
      await activate(pads.nth(4))
      assert.equal((await accentFlags())[4], 'true', label + ' left the deck unusable')
      await visible('ratio-select').selectOption('5:4')
      assert.equal(await page.locator('#outer').innerText(), '5')
      assert.equal(await page.locator('#inner').innerText(), '4')
      await openView('library')
      assert.equal(await savedRows.count(), 0, label + ' created a phantom study')
      assert.ok(await visible('preset-btn').count() >= 8)
    }
    // A corrupt current record must leave every independently valid study usable.
    const recovered = [
      { name: 'Copper orbit', tempo: 103, ratio: '5:3',
        steps: Array.from({ length: 12 }, (_, i) => [1, 4, 8].includes(i)),
        mix: { a: 42, b: 81, bright: 16, decay: 97 } },
      { name: 'Brass crossing', tempo: 154, ratio: '7:4',
        steps: Array.from({ length: 12 }, (_, i) => [0, 3, 5, 11].includes(i)),
        mix: { a: 93, b: 32, bright: 76, decay: 28 } },
    ]
    const settingsOf = ({ name, ...settings }) => settings
    const assertBank = async studies => {
      await openView('library')
      assert.equal(await savedRows.count(), studies.length, 'Unexpected number of recovered studies')
      for (const study of studies) {
        const row = savedRows.filter({ hasText: study.name })
        assert.equal(await row.count(), 1, 'Expected exactly one saved copy of ' + study.name)
        assert.ok(await row.isVisible(), 'Missing visible study ' + study.name)
        await activate(row.locator('button').first())
        assert.deepEqual(await readStudy(), settingsOf(study), 'Incorrect restored snapshot for ' + study.name)
        await openView('library')
      }
    }
    await seed(JSON.stringify({
      current: { ...validCurrent, tempo: 241 },
      saved: [null, recovered[0], { ...validCurrent, tempo: 29 }, recovered[1],
        { ...validCurrent, steps: [true] }],
    }))
    assert.deepEqual(await readStudy(), defaults, 'Invalid current settings must fall back to defaults')
    assert.ok(await status.isVisible())
    const recoveryMessage = await status.innerText()
    assert.match(recoveryMessage, /invalid|corrupt|could not restore|failed/i)
    assert.match(recoveryMessage, /default|reset/i, 'Explain the fallback for current settings')
    assert.match(recoveryMessage, /recover|retained|kept|restored/i, 'Explain that saved studies survived')
    assert.match(recoveryMessage, /skipped|discarded|ignored|invalid stud/i, 'Disclose invalid saved records')
    await assertBank(recovered)
    const additional = { ...recovered[1], name: 'After recovery', tempo: 126 }
    await visible('tempo-input').fill(String(additional.tempo))
    await visible('tempo-input').blur()
    await page.locator('#name').fill(additional.name)
    await activate(visible('save-btn'))
    assert.match(await status.innerText(), /saved/i)
    const afterRecovery = JSON.parse((await storage())[storageKey])
    assert.deepEqual(afterRecovery.current, additional)
    assert.equal(afterRecovery.saved.length, 3)
    for (const study of [...recovered, additional]) {
      assert.deepEqual(afterRecovery.saved.find(item => item.name === study.name), study)
    }
    await page.reload()
    await tabs.first().waitFor()
    await checkView(page)
    assert.deepEqual(await readStudy(), settingsOf(additional))
    await assertBank([...recovered, additional])

    // A malformed collection must not invalidate an independent current snapshot.
    const independentCurrent = { ...recovered[0], name: 'Independent current' }
    await seed(JSON.stringify({ current: independentCurrent, saved: {} }))
    assert.ok(await status.isVisible(), 'Corrupt collection must produce visible feedback')
    assert.match(await status.innerText(), /could not restore|unable to restore|invalid|corrupt|failed to restore|malformed/i)
    assert.deepEqual(await readStudy(), settingsOf(independentCurrent), 'Invalid collection discarded valid current settings')
    assert.equal(await pads.count(), 12)
    await openView('library')
    assert.equal(await savedRows.count(), 0, 'Invalid collection created phantom studies')
    assert.ok(await page.locator('#empty').isVisible())
    assert.ok(await visible('preset-btn').count() >= 8)
    await openView(stage)
    const previousAccent = (await accentFlags())[4]
    await activate(pads.nth(4))
    assert.notEqual((await accentFlags())[4], previousAccent, 'Recovered deck must remain editable')
    await visible('ratio-select').selectOption('5:4')
    assert.equal(await page.locator('#outer').innerText(), '5')
    assert.equal(await page.locator('#inner').innerText(), '4')
    await seed(JSON.stringify({ current: validCurrent, saved: [] }))
    const baseline = await storage()
    assert.deepEqual(await readStudy(), { ...defaults, tempo: 118, ratio: '4:3' })
    const studyName = 'Storage retry study'
    await visible('tempo-input').fill('137')
    await visible('tempo-input').blur()
    await visible('ratio-select').selectOption('7:5')
    for (const index of [0, 2, 6, 9]) await activate(pads.nth(index))
    await openView('timbre')
    for (const [id, key] of [['a', 'ArrowLeft'], ['b', 'ArrowRight'], ['bright', 'ArrowLeft'], ['decay', 'ArrowRight']]) {
      await page.locator('#' + id).press(key)
    }
    const expectedStudy = {
      tempo: 137, ratio: '7:5',
      steps: Array.from({ length: 12 }, (_, i) => [2, 6, 9].includes(i)),
      mix: { a: 74, b: 61, bright: 34, decay: 56 },
    }
    assert.deepEqual(await readStudy(), expectedStudy)
    await openView('library')
    assert.equal(await savedRows.count(), 0)
    await page.locator('#name').fill(studyName)
    // Inject only the browser storage failure. The actual Save handler and UI remain intact.
    await page.evaluate(key => {
      const original = Storage.prototype.setItem
      window.__quotaAttempts = 0
      window.__restoreStorageWrites = () => {
        Storage.prototype.setItem = original
        delete window.__restoreStorageWrites
      }
      Storage.prototype.setItem = function (name, value) {
        if (this === localStorage && name === key) {
          window.__quotaAttempts++
          throw new DOMException('Storage quota exhausted', 'QuotaExceededError')
        }
        return original.call(this, name, value)
      }
    }, storageKey)
    try {
      await activate(visible('save-btn'))
      assert.ok(await page.evaluate(() => window.__quotaAttempts > 0), 'Save must attempt the real storage boundary')
      assert.ok(await status.isVisible())
      assert.match(await status.innerText(), /storage unavailable|quota|could not save|unable to save|save failed/i)
      assert.match(await status.innerText(), /retry|try again/i)
      assert.deepEqual(await storage(), baseline, 'Failed Save changed existing storage')
      assert.deepEqual(await readStudy(), expectedStudy, 'Failed Save discarded edits')
      assert.equal(await page.locator('#name').inputValue(), studyName)
      assert.equal(await savedRows.count(), 0, 'Failed Save displayed a phantom study')
      await openView('stage')
      await openView('library')
      assert.equal(await savedRows.count(), 0, 'Failed Save inserted a phantom study into the collection')
      assert.ok(await page.locator('#empty').isVisible())
      assert.deepEqual(await readStudy(), expectedStudy)
      assert.deepEqual(await storage(), baseline)
    } finally {
      await page.evaluate(() => window.__restoreStorageWrites())
    }
    await activate(visible('save-btn'))
    assert.match(await status.innerText(), /saved/i)
    assert.equal(await savedRows.count(), 1, 'Retry must create exactly one study')
    assert.ok((await savedRows.first().innerText()).includes(studyName))
    const persisted = JSON.parse((await storage())[storageKey])
    assert.deepEqual(persisted.current, { name: studyName, ...expectedStudy })
    assert.deepEqual(persisted.saved, [{ name: studyName, ...expectedStudy }])
    await page.reload()
    await tabs.first().waitFor()
    await checkView(page)
    assert.deepEqual(await readStudy(), expectedStudy, 'Retry did not restore all current settings')
    await openView('library')
    assert.equal(await savedRows.count(), 1, 'Reload duplicated or lost the retried study')
    assert.ok((await savedRows.first().innerText()).includes(studyName))
    // A different preset ensures the saved row independently restores its snapshot.
    await activate(visible('preset-btn').first())
    assert.notDeepEqual(await readStudy(), expectedStudy)
    await openView('library')
    await activate(savedRows.first().locator('button').first())
    assert.deepEqual(await readStudy(), expectedStudy, 'Saved study lost tempo, ratio, accents or mixer settings')
    await openView('timbre')
    assert.deepEqual(await readMix(), expectedStudy.mix)
    await openView(stage)
    assert.deepEqual(audioAttempts, [], 'Storage recovery or retry attempted audio')
    assert.deepEqual(errors, [], 'Storage recovery or retry caused browser errors')
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T00:00:02Z'))
    // Reload under the controlled browser clock so application timers and animation frames share one timeline.
    await page.reload()
    await page.clock.runFor(500)
    const clockClick = locator => locator.evaluate(el => el.click())
    const snapshot = () => page.evaluate(() => {
      const cells = [...document.querySelectorAll('[data-testid=step-cell]')]
      const canvas = document.querySelector('#scope')
      const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      let digest = 2166136261
      for (let i = 0; i < data.length; i += 16) digest = Math.imul(digest ^ (data[i] | data[i+1] << 8 | data[i+2] << 16 | data[i+3] << 24), 16777619)
      return {
        digest,
        needle: getComputedStyle(document.querySelector('#needle')).transform,
        cells: cells.map(el => {
          const css = getComputedStyle(el)
          const lamp = getComputedStyle(el, '::before')
          return {
            pressed: el.getAttribute('aria-pressed'),
            visible: el.getClientRects().length > 0 && css.visibility === 'visible' && Number(css.opacity) > 0,
            appearance: [css.backgroundImage, css.backgroundColor, css.color, css.borderColor, css.outline, css.boxShadow, lamp.backgroundColor, lamp.boxShadow],
            animation: css.animationName,
            lampAnimation: lamp.animationName,
            transition: css.transitionDuration,
          }
        }),
      }
    })
    const setTiming = async (ratioValue, bpm) => {
      await visible('ratio-select').selectOption(ratioValue)
      await visible('tempo-input').fill(String(bpm))
      await visible('tempo-input').blur()
      await page.clock.runFor(500)
      assert.equal(await visible('tempo-input').inputValue(), String(bpm))
      assert.equal(await visible('ratio-select').inputValue(), ratioValue)
      assert.equal(await page.locator('#outer').innerText(), ratioValue.split(':')[0])
      assert.equal(await page.locator('#inner').innerText(), ratioValue.split(':')[1])
    }
    // Use a nontrivial, asymmetric accent pattern so positions outside either pulse lane are covered.
    const desired = Array.from({ length: 12 }, (_, i) => [0, 2, 5, 7, 11].includes(i))
    for (let i = 0; i < 12; i++) {
      const pad = pads.nth(i)
      if ((await pad.getAttribute('aria-pressed') === 'true') !== desired[i]) await clockClick(pad)
    }
    await page.clock.runFor(500)
    const runCycle = async (ratioValue, bpm, reduced) => {
      await setTiming(ratioValue, bpm)
      const idle = await snapshot()
      assert.equal(idle.cells.length, 12)
      assert.deepEqual(idle.cells.map(c => c.pressed), desired.map(String))
      assert.notDeepEqual(idle.cells[0].appearance, idle.cells[1].appearance, 'Accents must be visually distinguishable at rest')
      const stepMs = Number(ratioValue.split(':')[1]) * 60000 / bpm / 12
      assert.ok(Number.isInteger(stepMs))
      await clockClick(play)
      assert.equal(await play.getAttribute('aria-pressed'), 'true')
      const frames = []
      // Sample well inside each interval, allowing the existing short transport lead-in.
      await page.clock.runFor(Math.round(stepMs * 0.75))
      for (let i = 0; i <= 12; i++) {
        if (i) await page.clock.runFor(stepMs)
        const frame = await snapshot()
        const position = i % 12
        const cell = frame.cells[position]
        assert.ok(cell.visible, `Invisible step ${position + 1}`)
        assert.deepEqual(frame.cells.map(c => c.pressed), desired.map(String), 'Clock changed the stored accent pattern')
        assert.notDeepEqual(cell.appearance, idle.cells[position].appearance, `No visible feedback at ${ratioValue}, ${bpm} BPM, step ${position + 1}`)
        const peer = frame.cells.findIndex((c, j) => desired[j] === desired[position] && j !== position && j !== (position + 11) % 12)
        assert.notDeepEqual(cell.appearance, frame.cells[peer].appearance, 'The active position must stand out from an equivalent idle pad')
        if (reduced) {
          assert.equal(frame.digest, idle.digest, 'Reduced motion must suppress continuous waveform animation')
          assert.equal(cell.animation, 'none')
          assert.equal(cell.lampAnimation, 'none')
          assert.ok(cell.transition.split(',').every(t => parseFloat(t) === 0))
        }
        frames.push(frame)
      }
      assert.notDeepEqual(frames[0].cells[0].appearance, frames[1].cells[1].appearance, 'Active accented and unaccented positions must remain visually distinct')
      assert.ok(new Set(frames.slice(0, 12).map(f => f.needle)).size >= 10, 'The radial position must follow the visual clock')
      if (!reduced) assert.ok(new Set(frames.map(f => f.digest)).size >= 8, 'The running Canvas waveform must evolve')
      if (reduced) {
        assert.deepEqual(frames[0].cells, frames[12].cells, 'Reduced motion must repeat the same visual state each cycle')
        assert.equal(frames[0].needle, frames[12].needle)
      }
      await clockClick(play)
      assert.equal(await play.getAttribute('aria-pressed'), 'false')
      await page.clock.runFor(500)
      const stopped = await snapshot()
      await page.clock.runFor(stepMs * 3)
      const later = await snapshot()
      assert.deepEqual(later.cells, stopped.cells, 'Step feedback continued after pause')
      assert.equal(later.needle, stopped.needle, 'Needle advanced after pause')
      assert.equal(later.digest, stopped.digest, `Stopped Canvas continued animating at ${ratioValue}, ${bpm} BPM, reduced motion=${reduced}`)
      assert.deepEqual(await accentFlags(), desired.map(String))
      assert.deepEqual(audioAttempts, [], 'Starting, stopping or changing timing attempted audio')
    }
    await runCycle('3:2', 50, false)
    await runCycle('3:2', 100, false)
    await runCycle('5:4', 100, false)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.runFor(500)
    const quiet = await snapshot()
    await page.clock.runFor(700)
    assert.deepEqual(await snapshot(), quiet, 'Reduced-motion idle rendering must be stable')
    await runCycle('3:2', 50, true)
    await runCycle('5:4', 100, true)

    // Freeze playback inside step three, then reach each pad through native Tab navigation.
    // Reduced motion removes decorative transitions without stopping the visual clock.
    await setTiming('3:2', 50)
    await play.focus()
    await page.keyboard.press('Enter')
    await page.clock.runFor(500)
    assert.equal(await play.getAttribute('aria-pressed'), 'true')
    const focusStates = () => pads.evaluateAll(nodes => nodes.map(el => {
      const css = getComputedStyle(el)
      const after = getComputedStyle(el, '::after')
      const lamp = getComputedStyle(el, '::before')
      const rect = el.getBoundingClientRect()
      const visibleColor = color => color !== 'transparent' && !/rgba\([^)]*,\s*0\s*\)$/.test(color)
      return {
        focused: el === document.activeElement && el.matches(':focus-visible'),
        current: el.getAttribute('aria-current') === 'step',
        pressed: el.getAttribute('aria-pressed'),
        visible: rect.width > 0 && rect.height > 0 && css.visibility === 'visible' && Number(css.opacity) > 0,
        outline: [css.outlineStyle, css.outlineWidth, css.outlineColor, css.outlineOffset],
        lamp: lamp.backgroundColor,
        ring: [after.content, after.borderStyle, after.borderWidth, after.borderColor, after.boxShadow],
        ringVisible: !['none', 'normal'].includes(after.content) && after.display !== 'none' &&
          after.visibility === 'visible' && Number(after.opacity) > 0 &&
          !['none', 'hidden'].includes(after.borderTopStyle) && parseFloat(after.borderTopWidth) >= 2 &&
          visibleColor(after.borderTopColor) && parseFloat(after.width) > 0 && parseFloat(after.height) > 0,
        ringColor: after.borderTopColor,
      }
    }))
    const unfocused = await focusStates()
    assert.deepEqual(unfocused.map((s, i) => s.current ? i : -1).filter(i => i >= 0), [2])
    assert.notDeepEqual(unfocused[2].outline, unfocused[0].outline, 'Playback must visibly distinguish the current accented pad')
    assert.ok(parseFloat(unfocused[2].outline[1]) >= 2)
    assert.notEqual(unfocused[2].outline[0], 'none')
    for (const [index, kind] of [[0, 'accented'], [1, 'unaccented'], [2, 'current'], [3, 'following']]) {
      await page.keyboard.press('Tab')
      const states = await focusStates()
      const focused = states[index]
      assert.deepEqual(states.map((s, i) => s.focused ? i : -1).filter(i => i >= 0), [index], 'Tab must reach the ' + kind + ' pad')
      assert.ok(focused.visible && focused.ringVisible, 'Missing visible keyboard focus ring on ' + kind + ' pad')
      assert.notDeepEqual(focused.ring, unfocused[index].ring, 'Focus must visibly change the ' + kind + ' pad')
      assert.notEqual(focused.ringColor, unfocused[2].outline[2], 'Keyboard focus must remain distinct from the playback indicator')
      assert.deepEqual(states.map(s => s.pressed), desired.map(String), 'Tab changed the accent pattern')
      assert.deepEqual(states.map((s, i) => s.current ? i : -1).filter(i => i >= 0), [2], 'Focus displaced the playback position')
      assert.deepEqual(states[2].outline, unfocused[2].outline, 'Focus obscured the current playback outline')
      assert.equal(states[2].lamp, unfocused[2].lamp, 'Focus obscured the current playback lamp')
      if (index > 0) assert.deepEqual(states[index - 1].ring, unfocused[index - 1].ring, 'Focus ring remained on the previous pad')
    }
    await page.clock.runFor(200)
    const advanced = await focusStates()
    assert.ok(advanced[3].focused && advanced[3].ringVisible && advanced[3].current, 'Playback advancing onto keyboard focus must preserve both indicators')
    assert.deepEqual(advanced[3].outline, unfocused[2].outline)
    assert.equal(advanced[2].current, false)
    await clockClick(play)
    assert.equal(await play.getAttribute('aria-pressed'), 'false')
    assert.ok((await focusStates()).every(s => !s.current), 'Stopping must clear the playback indicator')
    assert.equal(await page.locator('audio,video').count(), 0)
    assert.doesNotMatch(await page.locator('body').innerText(), /\b(?:audio unavailable|audio interrupted|metronome clicks?|enable sound|listen to)\b/i)
    assert.deepEqual(audioAttempts, [], 'The silent visualizer attempted to construct or play audio')
    assert.deepEqual(requests, [], 'The self-contained document attempted external resource requests')
    assert.deepEqual(errors, [], 'Uncaught browser errors')
  })
}
