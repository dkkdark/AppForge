// Optional local capture for trusted, author-drawn HTML. Submission only calls
// verify(), never the renderer. The receipt binds files, not authorship or taste.
const fs = require('node:fs')
const path = require('node:path')
const { assert, files, hash, inside, png, read, write } = require('./files')
const { launch, serveLocal } = require('./probe')

const viewport = { width: 1600, height: 1040 }
const crops = (d) => ({
  large: d.large,
  small: d.small,
  display: d.typeProof.display.rect,
  body: d.typeProof.body.rect,
  composition: d.decisions.composition.boardRect,
  imagery: d.decisions.imagery.boardRect,
  action: d.decisions.action.boardRect,
  before: d.interaction.beforeRect,
  after: d.interaction.afterRect,
  signature: d.specimens.signature,
  mono: d.specimens.mono,
  graphic: d.specimens.graphic,
})
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const digest = (manifest) => hash(JSON.stringify(manifest))

// Runs in Chromium after webfonts and local artwork have settled. Use the same
// pixel grid for the screenshot clip and the rectangles, including subpixel type.
function geometry() {
  const bounds = (boxes) => {
    const x = Math.floor(Math.min(...boxes.map((r) => r.left)) + scrollX)
    const y = Math.floor(Math.min(...boxes.map((r) => r.top)) + scrollY)
    const width = Math.ceil(Math.max(...boxes.map((r) => r.right)) + scrollX) - x
    const height = Math.ceil(Math.max(...boxes.map((r) => r.bottom)) + scrollY) - y
    return { x, y, width, height }
  }
  function visible(el, box, label) {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || !box.width || !box.height)
      throw Error('Hidden or empty ' + label)
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const style = getComputedStyle(p),
        clip = p.getBoundingClientRect()
      if (
        (style.overflowX !== 'visible' && (box.left < clip.left - 1 || box.right > clip.right + 1)) ||
        (style.overflowY !== 'visible' && (box.top < clip.top - 1 || box.bottom > clip.bottom + 1))
      )
        throw Error('Clipped ' + label)
    }
  }
  function frame(attr) {
    const els = document.querySelectorAll('[' + attr + ']')
    if (els.length !== 1) throw Error('Provide exactly one [' + attr + ']')
    const el = els[0],
      box = el.getBoundingClientRect()
    visible(el, box, attr)
    const clip = bounds([box])
    if (
      clip.x < 0 ||
      clip.y < 0 ||
      clip.width * clip.height > 25000000 ||
      (getComputedStyle(el).overflowX === 'visible' && el.scrollWidth > el.clientWidth + 1) ||
      (getComputedStyle(el).overflowY === 'visible' && el.scrollHeight > el.clientHeight + 1)
    )
      throw Error('Overflow or invalid size on ' + attr)
    return clip
  }
  const split = !!document.querySelector('[data-uses]')
  const frames = {
    board: frame('data-sheet'),
    trials: frame('data-trials'),
    ...(split ? { uses: frame('data-uses') } : {}),
  }
  const boxes = Object.values(frames)
  boxes.forEach((a, i) => {
    for (const b of boxes.slice(0, i))
      if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height)
        throw Error('Keep [data-sheet] and [data-trials] separate from one another and [data-uses]')
  })
  const groups = new Map(),
    type = {},
    panels = {}
  const selector = split
    ? ':is([data-sheet],[data-uses],[data-trials]) [data-proof]'
    : '[data-sheet] [data-proof]'
  for (const el of document.querySelectorAll(selector)) {
    for (const key of el.dataset.proof.split(/\s+/).filter(Boolean)) {
      const panel = el.closest('[data-sheet]') ? 'board' : el.closest('[data-uses]') ? 'uses' : 'trials'
      if (panels[key] && panels[key] !== panel) throw Error('Keep each proof on one surface: ' + key)
      panels[key] = panel
      let box = el.getBoundingClientRect()
      if (key === 'display' || key === 'body') {
        if (type[key]) throw Error('Mark one type line for ' + key)
        const svg = el instanceof SVGElement
        if (
          key === 'display' &&
          svg &&
          !el.querySelector('text') &&
          (el.matches('path') || el.querySelector('path,polygon,polyline,rect,circle,ellipse'))
        ) {
          type[key] = { outlined: true }
        } else {
          if (!el.textContent.trim()) throw Error('Use live text in ' + key)
          const range = document.createRange()
          range.selectNodeContents(el)
          const parts = [...range.getClientRects()].filter((r) => r.width > 0)
          if (
            parts.length > 1 &&
            Math.max(...parts.map((r) => r.top)) >= Math.min(...parts.map((r) => r.bottom))
          )
            throw Error('Mark one unwrapped type line for ' + key)
          box = range.getBoundingClientRect()
          const style = getComputedStyle(el)
          type[key] = {
            family: style.fontFamily
              .split(',')[0]
              .replace(/^["']|["']$/g, '')
              .trim(),
            weight: Number(style.fontWeight),
          }
        }
      }
      visible(el, box, key)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(box)
    }
  }
  const rects = Object.fromEntries(
    [...groups].map(([key, boxes]) => {
      const { x, y, width, height } = bounds(boxes)
      const board = frames[panels[key]]
      return [key, [x - board.x, y - board.y, width, height]]
    }),
  )
  return { ...frames, rects, type, ...(split ? { panels } : {}) }
}

const positions = {
  large: ['board'],
  composition: ['board'],
  imagery: ['board'],
  signature: ['board'],
  display: ['board', 'uses'],
  body: ['board', 'uses'],
  graphic: ['board', 'uses'],
  small: ['uses'],
  action: ['uses'],
  before: ['uses'],
  after: ['uses'],
  mono: ['trials', 'uses'],
}
const panelSchema = require('./commission').record(
  Object.fromEntries(Object.entries(positions).map(([k, choices]) => [k, { enum: choices }])),
)
function checkRects({ board, trials, rects, uses, panels }) {
  assert(
    Math.max(board.width, board.height) >= 1200 && Math.min(board.width, board.height) >= 800,
    'Sheet needs at least 1200 × 800 pixels in either orientation',
  )
  assert(Math.min(trials.width, trials.height) >= 160, 'Trials need at least 160 pixels per side')
  if (uses) assert(Math.min(uses.width, uses.height) >= 240, 'Keep the application readable at actual size')
  const keys = Object.keys(positions)
  const missing = keys.filter((k) => !rects[k])
  assert(!missing.length, 'Missing data-proof: ' + missing.join(', '))
  for (const key of keys) {
    if (uses)
      assert(positions[key].includes(panels?.[key]), 'Place ' + key + ' in ' + positions[key].join(' or '))
    const frame = uses ? { board, uses, trials }[panels[key]] : board
    const r = rects[key]
    assert(Array.isArray(r) && r.length === 4 && r.every(Number.isInteger), 'Invalid crop for ' + key)
    const [x, y, w, h] = r
    assert(
      x >= 0 &&
        y >= 0 &&
        w >= 16 &&
        h >= (['display', 'body'].includes(key) ? 8 : 16) &&
        x + w <= frame.width &&
        y + h <= frame.height,
      'Small or out-of-bounds data-proof: ' + key,
    )
  }
}

// A declared font-family and fonts.ready can both succeed on substituted glyphs.
async function providers(cdp, type, faces) {
  const root = (await cdp.send('DOM.getDocument')).root.nodeId
  for (const [key, role] of Object.entries(type)) {
    if (role.outlined) continue
    const el = ':is([data-sheet],[data-uses]) [data-proof~="' + key + '"]'
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', {
      nodeId: root,
      selector: el + ', ' + el + ' *',
    })
    role.glyphs = []
    for (const nodeId of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
      role.glyphs.push(...fonts.filter((f) => f.glyphCount > 0))
    }
    assert(
      local(role),
      'Missing bundled glyphs or system font fallback in ' +
        key +
        ': ' +
        role.glyphs.map((f) => f.familyName).join(', '),
    )
    const candidates = faces.filter((f) => f.family.toLowerCase() === role.family.toLowerCase())
    const exact = candidates.filter((f) => {
      const [min, max = min] = f.weight
        .replace('normal', '400')
        .replace('bold', '700')
        .split(/\s+/)
        .map(Number)
      return min <= role.weight && role.weight <= max
    })
    // Keep browser substitutions visible when a static face lacks the requested weight.
    role.files = (exact.length ? exact : candidates).map((f) => f.file)
    assert(role.files.length, 'Use a loaded local font URL for ' + key + ' (' + role.family + ')')
  }
  return type
}
const local = (role) =>
  Array.isArray(role.glyphs) &&
  role.glyphs.length &&
  role.glyphs.every((f) => f.isCustomFont === true && f.glyphCount > 0)

// Start an assignment from facts already measured by Chromium. Keep choices,
// credits and visual judgments with the designer. Never guess a font file.
function measuredFields(report, source, dest) {
  const base = path.dirname(dest)
  const output = (file) => path.join(path.basename(dest), file)
  const r = report.rects
  function face(key) {
    const { family, weight, files } = report.fonts[key]
    return { rect: r[key], family, weight, file: files?.length === 1 ? files[0] : undefined }
  }
  return {
    ...(source.startsWith(base + path.sep) ? { editable: path.relative(base, source) } : {}),
    board: output('board.png'),
    trials: output('trials.png'),
    ...(report.uses ? { uses: output('uses.png'), panels: report.panels } : {}),
    artwork: { entry: report.entry, receipt: output('receipt.json') },
    large: r.large,
    small: r.small,
    specimens: { signature: r.signature, mono: r.mono, graphic: r.graphic },
    textFamily: report.fonts.body.family,
    typeProof: { display: face('display'), body: face('body') },
    decisions: Object.fromEntries(
      ['composition', 'imagery', 'action'].map((key) => [key, { boardRect: r[key] }]),
    ),
    interaction: { beforeRect: r.before, afterRect: r.after },
  }
}

async function render(source, entry, out, { sample = false } = {}) {
  source = fs.realpathSync(source)
  const dest = path.join(fs.realpathSync(path.dirname(path.resolve(out))), path.basename(out))
  assert(!fs.existsSync(dest) && !dest.startsWith(source + path.sep), 'Use a new folder outside editable')
  const manifest = files(source)
  assert(Object.hasOwn(manifest, entry) && /\.html?$/i.test(entry), 'Use a relative local HTML entry')
  const browser = await launch()
  try {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      acceptDownloads: false,
    })
    const url = await serveLocal(
      context,
      source,
      entry.split('/').map(encodeURIComponent).join('/'),
      manifest,
    )
    const page = await context.newPage()
    const errors = [],
      faces = [],
      images = new Set()
    const cdp = await context.newCDPSession(page)
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    // Collect font-family aliases resolved to actual URLs, including subsets
    // loaded from nested stylesheets. A file used only on the trials is insufficient.
    cdp.on('CSS.fontsUpdated', ({ font }) => {
      if (!font?.src?.startsWith(new URL(url).origin + '/')) return
      const file = decodeURIComponent(new URL(font.src).pathname.slice(1))
      if (Object.hasOwn(manifest, file))
        faces.push({ family: font.fontFamily, file, weight: font.fontWeight })
    })
    page.setDefaultTimeout(15000)
    context.on('requestfailed', (req) => errors.push('Missing or external asset ' + req.url().slice(0, 200)))
    context.on('requestfinished', (req) => {
      if (req.resourceType() === 'image') images.add(req.url())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    await page.goto(url, { waitUntil: 'load' })
    await page.evaluate(async () => {
      await Promise.all(
        [...document.images].map(async (img) => {
          img.loading = 'eager'
          try {
            await img.decode()
          } catch {
            throw Error('Missing or invalid image ' + img.src.slice(0, 200))
          }
        }),
      )
      await document.fonts.ready
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    assert(!errors.length, errors.join('\n'))
    // CSS backgrounds, masks and SVG image references have no HTMLImageElement.
    await page.evaluate(
      async (urls) => {
        const decoded = new Set([...document.images].map((img) => img.currentSrc))
        await Promise.all(
          urls
            .filter((url) => !decoded.has(url))
            .map(async (url) => {
              const img = new Image()
              img.src = url
              try {
                await img.decode()
              } catch {
                throw Error('Invalid image ' + url.slice(0, 200))
              }
            }),
        )
      },
      [...images],
    )
    const layout = await page.evaluate(geometry)
    checkRects(layout)
    const fonts = await providers(cdp, structuredClone(layout.type), faces)
    const report = {
      version: layout.uses ? 2 : 1,
      ...(layout.uses
        ? {
            panels: layout.panels,
            reading: {},
            signature: await page.locator('[data-sheet] [data-proof~="signature"]').evaluateAll((nodes) =>
              nodes
                .map((el) => el.innerText ?? el.textContent)
                .join(' ')
                .trim()
                .slice(0, 320),
            ),
          }
        : {}),
      source: digest(manifest),
      entry,
      viewport,
      browser: browser.version(),
      rects: layout.rects,
      fonts,
      fontFiles: [...new Set(faces.map((f) => f.file))].sort(),
    }
    const data = {}
    for (const name of layout.uses ? ['board', 'uses', 'trials'] : ['board', 'trials']) {
      const clip = layout[name]
      const bytes = await require('./design-review').sheetPixels(page, clip)
      data[name] = bytes
      report[name] = { width: clip.width, height: clip.height, digest: hash(bytes) }
      if (layout.uses && name !== 'trials')
        report.reading[name] = await require('./design-review').capture(
          page,
          name === 'board' ? '[data-sheet]' : '[data-uses]',
          clip,
          bytes,
        )
      if (report.reading?.[name]) require('./design-review').inspectVectors(source, report.reading[name])
    }
    assert(!errors.length, errors.join('\n'))
    assert(same(await page.evaluate(geometry), layout), 'Layout shifted during capture. Use static studies.')
    // A JS-authored study can have an empty source root. Preserve the final
    // element tree for an offline, script-disabled transfer. Exclude programs
    // and in-page state. Width, origin and pixel checks still use the real sheet.
    if (layout.uses && (await page.locator('script').count())) {
      const frozen = await page.evaluate(() => {
        const copy = document.documentElement.cloneNode(true)
        for (const n of copy.querySelectorAll('script,template,noscript,base,iframe,object,embed')) n.remove()
        for (const n of copy.querySelectorAll('*'))
          for (const k of n.getAttributeNames()) if (/^on/i.test(k)) n.removeAttribute(k)
        return '<!doctype html>' + copy.outerHTML
      })
      if (Buffer.byteLength(frozen) <= 2_000_000) report.layers = frozen
    }
    const entries = {}
    if (sample) report.sample = await require('./entry-sample').capture(browser, source, manifest, entries)
    assert(digest(files(source)) === report.source, 'Editable files changed during capture')
    const board = path.join(dest, 'board.png'),
      trials = path.join(dest, 'trials.png')
    const receipt = path.join(dest, 'receipt.json')
    fs.mkdirSync(dest)
    try {
      fs.writeFileSync(board, data.board)
      fs.writeFileSync(trials, data.trials)
      png(board)
      png(trials)
      if (data.uses) {
        fs.writeFileSync(path.join(dest, 'uses.png'), data.uses)
        png(path.join(dest, 'uses.png'))
      }
      for (const [file, bytes] of Object.entries(entries)) fs.writeFileSync(path.join(dest, file), bytes)
      write(receipt, report)
      const measured = path.join(dest, 'measured.json')
      write(measured, measuredFields(report, source, dest))
      return {
        board,
        trials,
        receipt,
        measured,
        rects: report.rects,
        ...(sample ? { sample: Object.keys(entries).map((file) => path.join(dest, file)) } : {}),
        ...(data.uses
          ? { uses: path.join(dest, 'uses.png'), findings: require('./design-review').assess(report.reading) }
          : {}),
      }
    } catch (error) {
      fs.rmSync(dest, { recursive: true, force: true })
      throw error
    }
  } finally {
    await browser.close()
  }
}

function verify(source, receiptFile, boardFile, trialsFile, response) {
  const report = read(receiptFile)
  const manifest = files(source)
  assert(
    report.version === (response.uses ? 2 : 1) &&
      same(report.viewport, viewport) &&
      report.source === digest(manifest),
    'Stale or invalid sheet receipt. Render the current editable files.',
  )
  assert(
    report.entry === response.artwork.entry && Object.hasOwn(manifest, report.entry),
    'Sheet entry differs from artwork.entry',
  )
  for (const [key, file] of [
    ['board', boardFile],
    ['trials', trialsFile],
    ...(response.uses ? [['uses', path.join(path.dirname(boardFile), 'uses.png')]] : []),
  ]) {
    const bytes = fs.readFileSync(file),
      item = report[key]
    assert(
      hash(bytes) === item.digest &&
        bytes.readUInt32BE(16) === item.width &&
        bytes.readUInt32BE(20) === item.height,
      'Sheet receipt differs from ' + key + ' PNG',
    )
  }
  checkRects(report)
  if (response.uses)
    assert(
      Object.keys(positions).every((k) => response.panels[k] === report.panels[k]) &&
        report.reading?.board &&
        report.reading?.uses,
      'Use the same panels and visible copy as the captured sheet',
    )
  for (const [key, rect] of Object.entries(crops(response)))
    assert(same(rect, report.rects[key]), 'Use the measured rectangle for ' + key)
  for (const role of ['body', 'display']) {
    const actual = report.fonts[role],
      desired = response.typeProof[role]
    inside(source, desired.file)
    if (role === 'display' && actual.outlined === true) {
      assert(/\.svg$/i.test(desired.file), 'Include editable outlined display lettering')
    } else {
      assert(
        local(actual) &&
          actual.files.includes(desired.file) &&
          actual.family.toLowerCase() === desired.family.toLowerCase() &&
          actual.weight === desired.weight,
        'Match the rendered ' + role + ' file, family and weight',
      )
    }
  }
  return report
}

module.exports = { render, verify, panelSchema, checkRects, crops }
