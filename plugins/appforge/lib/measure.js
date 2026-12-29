// Fixed set of computed properties. No script or arbitrary value extraction from a plan.
const { assert } = require('./files')
const properties = {
  displayFontSize: 'fontSize',
  bodyFontSize: 'fontSize',
  buttonHeight: 'height',
  buttonPadding: 'padding',
  buttonRadius: 'borderRadius',
  sectionGap: 'rowGap',
}

async function measure(page, request) {
  assert(
    request &&
      typeof request === 'object' &&
      !Array.isArray(request) &&
      Object.keys(request).length,
    'Supply named measurements',
  )
  const rows = {}
  for (const [field, spec] of Object.entries(request)) {
    assert(Object.hasOwn(properties, field), 'Unknown measured field ' + field)
    const selector = typeof spec === 'string' ? spec : spec?.selector
    assert(
      typeof selector === 'string' && selector.trim(),
      'Missing selector for ' + field,
    )
    const target = page.locator(selector)
    await target.waitFor({ state: 'visible' })
    const property = spec.property ?? properties[field]
    assert(
      property === properties[field] ||
        (field === 'sectionGap' &&
          [
            'columnGap',
            'marginTop',
            'marginBottom',
            'paddingTop',
            'paddingBottom',
          ].includes(property)),
      'Unsupported measurement property for ' + field,
    )
    const value = await target.evaluate(async (el, key) => {
      await document.fonts.ready
      return getComputedStyle(el)[key]
    }, property)
    assert(
      /^\d+(?:\.\d+)?px(?: \d+(?:\.\d+)?px)*$/.test(value),
      field + ' needs a pixel measurement, got ' + value,
    )
    rows[field] = { selector, property, value }
    if (spec.equals !== undefined) {
      const expected = String(spec.equals).trim().split(/\s+/)
      const actual = value.split(/\s+/)
      assert(
        expected.length === actual.length &&
          actual.every(
            (v, i) =>
              /^(?:0|(?:\d+\.?\d*|\.\d+)px)$/.test(expected[i]) &&
              Math.abs(parseFloat(v) - parseFloat(expected[i])) < 0.02,
          ),
        field +
          ' on ' +
          selector +
          ' expected ' +
          spec.equals +
          ', got ' +
          value,
      )
    }
  }
  return rows
}

module.exports = { measure }

// Keep field measurements separate from the byte-verified trial engine.
async function capture(source, plan, out) {
  const fs = require('node:fs')
  const path = require('node:path')
  const { inside, files, write, hash } = require('./files')
  const remote = /^https:\/\//i.test(source)
  const origin = 'https://product.invalid/'
  const manifest = remote ? null : files(source)
  const url = remote
    ? new URL(source)
    : new URL(plan.entry || 'index.html', origin)
  if (!remote) inside(source, plan.entry || 'index.html')
  assert(!url.username && !url.password, 'Use a public URL without credentials')
  const widths = plan.widths ?? [1440, 390]
  assert(
    Array.isArray(widths) &&
      widths.length &&
      widths.every((w) => Number.isInteger(w) && w >= 240 && w <= 4096),
    'Invalid viewport',
  )
  assert(
    Array.isArray(plan.steps) && plan.steps.length && plan.steps.length <= 64,
    'Supply 1–64 measurement steps',
  )
  const report = {
    source: remote ? url.href : hash(JSON.stringify(manifest)),
    at: new Date().toISOString(),
    states: [],
  }
  fs.mkdirSync(out)
  const browser = await require('./probe').launch()
  try {
    report.browser = browser.version()
    for (const width of widths) {
      const height = width < 700 ? 844 : 900
      const context = await browser.newContext({
        viewport: { width, height },
        hasTouch: width < 700,
        serviceWorkers: 'block',
        acceptDownloads: false,
      })
      try {
        if (!remote) {
          await context.routeWebSocket('**/*', (ws) => ws.close())
          await context.route('**/*', (route) => {
            try {
              const u = new URL(route.request().url())
              const rel = decodeURIComponent(u.pathname.slice(1))
              if (u.origin + '/' === origin && Object.hasOwn(manifest, rel))
                return route.fulfill({ path: inside(source, rel) })
            } catch {}
            return route.abort()
          })
        }
        const page = await context.newPage()
        page.setDefaultTimeout(6000)
        const response = await page.goto(url.href, {
          waitUntil: 'domcontentloaded',
          timeout: 20000,
        })
        assert(response?.ok(), 'Page unavailable for measurement')
        for (const step of plan.steps) {
          if (step.action) {
            assert(
              ['click', 'hover', 'focus'].includes(step.action),
              'Unsupported measurement action',
            )
            await page.locator(step.selector)[step.action]()
          }
          const measurements = await measure(page, step.measure)
          const file = 'view-' + (report.states.length + 1) + '.png'
          const digest = hash(
            await page.screenshot({ path: path.join(out, file) }),
          )
          report.states.push({
            width,
            height,
            id: step.id,
            measurements,
            file,
            digest,
          })
        }
      } finally {
        await context.close()
      }
    }
  } finally {
    await browser.close()
  }
  write(path.join(out, 'report.json'), report)
  return {
    passed: true,
    states: report.states.length,
    report: path.resolve(out, 'report.json'),
  }
}
module.exports.capture = capture
