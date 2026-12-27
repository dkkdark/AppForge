// Runs inside a browser. Return geometry and CSS observations only, never
// strings from user content. The reviewer resolves exceptions and occlusion.
function renderChecks() {
  const report = { textRuns: 0, solidPairs: 0, unresolved: 0, issues: [] }
  const findings = new Map()
  function flag(name, rect, detail) {
    if (!findings.has(name))
      findings.set(name, { name, count: 0, regions: [], examples: [] })
    const row = findings.get(name)
    row.count++
    if (row.regions.length < 5) {
      row.regions.push(
        [rect.x, rect.y, rect.width, rect.height].map(Math.round),
      )
      row.examples.push(detail)
    }
  }
  function luminance(value) {
    const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value)
    if (!match) return null
    const [r, g, b] = match
      .slice(1)
      .map((x) => Number(x) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const modal = document.querySelector('dialog:modal')
  // A sibling image can sit between an ancestor's solid paint and the
  // glyphs. Hit testing misses non-interactive and negative-z artwork.
  const media = Array.from(
    (modal || document.body).querySelectorAll('img,canvas,video,svg'),
  )
    .filter((node) =>
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    )
    .map((node) => ({ node, rect: node.getBoundingClientRect() }))
  const range = document.createRange()
  function crossesMedia(el, ground) {
    if (!ground || el === ground || !media.length) return false
    for (const text of el.childNodes) {
      if (text.nodeType !== 3 || !text.textContent.trim()) continue
      range.selectNodeContents(text)
      for (const line of range.getClientRects()) {
        if (
          media.some(
            ({ node, rect }) =>
              line.left < rect.right &&
              line.right > rect.left &&
              line.top < rect.bottom &&
              line.bottom > rect.top &&
              ground.contains(node) &&
              !node.contains(el),
          )
        )
          return true
      }
    }
    return false
  }
  for (const el of (modal || document.body).querySelectorAll('*')) {
    if (
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      continue
    const r = el.getBoundingClientRect()
    if (
      r.width <= 0 ||
      r.height <= 0 ||
      r.right <= 0 ||
      r.left >= innerWidth ||
      r.bottom <= 0 ||
      r.top >= innerHeight
    )
      continue
    const s = getComputedStyle(el)
    if (
      el.matches(
        'button,a[href],input,select,textarea,[role=button],[role=tab]',
      ) &&
      !el.matches(':disabled') &&
      Math.min(r.width, r.height) < 24
    )
      flag('check-target-spacing', r, el.localName)
    if (el.matches('img') && el.complete && !el.naturalWidth)
      flag('missing-image', r, 'img')
    if (
      !Array.from(el.childNodes).some(
        (t) => t.nodeType === 3 && t.textContent.trim(),
      )
    )
      continue
    report.textRuns++
    const size = parseFloat(s.fontSize)
    if (size < 12) flag('check-small-type', r, size)
    let back = null,
      ground = null,
      uncertain = false
    for (let node = el; node; node = node.parentElement) {
      const current = getComputedStyle(node)
      if (
        current.opacity !== '1' ||
        current.mixBlendMode !== 'normal' ||
        current.filter !== 'none'
      ) {
        uncertain = true
        break
      }
      if (back === null) {
        if (current.backgroundImage !== 'none') {
          uncertain = true
          break
        }
        if (current.backgroundColor !== 'rgba(0, 0, 0, 0)') {
          ground = node
          back = luminance(current.backgroundColor)
          if (back === null) {
            uncertain = true
            break
          }
        }
      }
    }
    const ink = luminance(s.color)
    if (
      uncertain ||
      ink === null ||
      back === null ||
      crossesMedia(el, ground) ||
      s.textShadow !== 'none' ||
      s.webkitTextFillColor !== s.color ||
      el instanceof SVGElement
    ) {
      report.unresolved++
      flag('inspect-composited-text', r, el.localName)
      continue
    }
    report.solidPairs++
    const ratio = (Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05)
    const minimum =
      size >= 24 || (size >= 56 / 3 && Number(s.fontWeight) >= 700) ? 3 : 4.5
    if (ratio < minimum)
      flag('check-text-contrast', r, { ratio: +ratio.toFixed(3), minimum })
  }
  report.issues = [...findings.values()]
  return report
}

// Isolate advisory design work from the immutable, versioned trial verifier.
// Never open unknown author HTML on submission. Only run this command on
// reviewed local sources, with all requests served from the input manifest.
async function web(source, entry = 'index.html') {
  const { files, inside } = require('./files')
  const manifest = files(source)
  inside(source, entry)
  const origin = 'https://product.invalid/'
  const browser = await require('./probe').launch()
  const states = []
  try {
    for (const width of [320, 390, 768, 1440]) {
      const context = await browser.newContext({
        viewport: { width, height: width < 700 ? 844 : 900 },
        hasTouch: width < 700,
        serviceWorkers: 'block',
        acceptDownloads: false,
      })
      try {
        await context.routeWebSocket('**/*', (ws) => ws.close())
        await context.route('**/*', (route) => {
          try {
            const url = new URL(route.request().url())
            const rel = decodeURIComponent(url.pathname.slice(1))
            if (url.origin + '/' === origin && Object.hasOwn(manifest, rel))
              return route.fulfill({ path: inside(source, rel) })
          } catch {}
          return route.abort()
        })
        const page = await context.newPage()
        const state = { width, errors: 0 }
        page.on('pageerror', () => state.errors++)
        await page.goto(origin + entry, { timeout: 15000 })
        await page.evaluate(() => document.fonts.ready)
        state.overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        )
        state.fontFailures = await page.evaluate(
          () => [...document.fonts].filter((f) => f.status === 'error').length,
        )
        state.renderChecks = await page.evaluate(renderChecks)
        states.push(state)
      } finally {
        await context.close()
      }
    }
  } finally {
    await browser.close()
  }
  return {
    states,
    reviewRequired: true,
    passed: states.every(
      (s) =>
        !s.overflow &&
        !s.errors &&
        !s.fontFailures &&
        !s.renderChecks.issues.some((f) => f.name === 'missing-image'),
    ),
  }
}
module.exports = { renderChecks, web }
