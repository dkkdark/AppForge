const fs = require('node:fs'),
  path = require('node:path')
const { assert, inside, read, write, png, hash } = require('./files')
const { colors, signature, similarity } = require('./signals')
const { launch } = require('./probe')

// Sample in sRGB by frequency, preserving actual relationships and area, not just swatches.
function sample(file, region) {
  const { width, height, data } = png(file)
  const [x, y, w, h] = region || [0, 0, width, height]
  assert(
    [x, y, w, h].every(Number.isInteger) &&
      x >= 0 &&
      y >= 0 &&
      w > 0 &&
      h > 0 &&
      x + w <= width &&
      y + h <= height,
    'Invalid image region',
  )
  const bins = new Map(),
    stride = Math.max(1, Math.floor(Math.sqrt((w * h) / 150000)))
  let total = 0
  for (let j = y; j < y + h; j += stride)
    for (let i = x; i < x + w; i += stride) {
      const n = 4 * (width * j + i)
      if (data[n + 3] < 255) continue
      total++
      const key =
        (data[n] >> 4) * 256 + (data[n + 1] >> 4) * 16 + (data[n + 2] >> 4)
      if (!bins.has(key)) bins.set(key, { count: 0, sum: [0, 0, 0] })
      const b = bins.get(key)
      b.count++
      for (let k = 0; k < 3; k++) b.sum[k] += data[n + k]
    }
  assert(total, 'Region contains no opaque pixels')
  // The bin centroid may be absent from the source. Pick the closest
  // observed pixel so the palette can be reproduced and verified exactly.
  const top = new Map([...bins.entries()]
    .sort((a, b) => b[1].count - a[1].count).slice(0, 12))
  for (let j = y; j < y + h; j += stride)
    for (let i = x; i < x + w; i += stride) {
      const n = 4 * (width * j + i)
      if (data[n + 3] < 255) continue
      const bin = top.get((data[n] >> 4) * 256 +
        (data[n + 1] >> 4) * 16 + (data[n + 2] >> 4))
      if (!bin || bin.distance === 0) continue
      let distance = 0
      for (let k = 0; k < 3; k++)
        distance += (data[n + k] - bin.sum[k] / bin.count) ** 2
      if (distance < (bin.distance ?? Infinity)) {
        bin.distance = distance
        bin.n = n
      }
    }
  return [...top.values()].map(({ n, count }) => {
    const hex = '#' + data.subarray(n, n + 3).toString('hex')
    const { oklch } = colors({ sample: hex }).sample
    return { hex, area: count / total, oklch }
  })
}
function measure(el) {
  const s = getComputedStyle(el),
    b = el.getBoundingClientRect(),
    r = document.createRange()
  r.selectNodeContents(el)
  const text = r.getBoundingClientRect(),
    icon = el.querySelector('svg,img')?.getBoundingClientRect()
  const css = Object.fromEntries(
    'color backgroundColor backgroundImage fontSize fontWeight fontFamily letterSpacing lineHeight border borderRadius padding gap outline outlineOffset boxShadow transform transition opacity cursor'
      .split(' ')
      .map((k) => [k, s[k]]),
  )
  let composite = false,
    bg = null
  for (let n = el; n; n = n.parentElement) {
    const style = getComputedStyle(n)
    if (
      style.opacity !== '1' ||
      style.filter !== 'none' ||
      style.mixBlendMode !== 'normal'
    )
      composite = true
    if (bg === null && style.backgroundImage !== 'none') composite = true
    if (bg === null && style.backgroundColor !== 'rgba(0, 0, 0, 0)')
      bg = style.backgroundColor
  }
  const x = b.x + b.width / 2,
    y = b.y + b.height / 2
  return {
    css,
    bg,
    composite,
    box: [b.x, b.y, b.width, b.height],
    textOffset: [
      text.left - b.left,
      text.top - b.top,
      b.right - text.right,
      b.bottom - text.bottom,
    ],
    icon: icon && [icon.width, icon.height],
    label: el.getAttribute('aria-label') || el.innerText || el.value || '',
    centerHit: el.contains(document.elementFromPoint(x, y)),
    pressed: el.getAttribute('aria-pressed'),
    disabled: el.matches(':disabled,[aria-disabled=true]'),
    overflow: el.scrollWidth > el.clientWidth + 1,
    visibleFocus: el.matches(':focus-visible'),
  }
}
function hex(rgb) {
  const match = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(rgb)
  return match
    ? '#' +
        match
          .slice(1)
          .map((n) => Number(n).toString(16).padStart(2, '0'))
          .join('')
    : null
}
async function study(file, plan, out) {
  const body = fs.readFileSync(file, 'utf8')
  assert(
    plan.variants?.length >= 2 &&
      plan.variants.length <= 6 &&
      plan.controls?.length,
    'Compare 2–6 original directions with controls',
  )
  fs.mkdirSync(out)
  const browser = await launch(),
    report = {
      source: hash(body),
      version: 1,
      plan,
      variants: [],
      errors: [],
      warnings: [],
    }
  try {
    for (const tokens of plan.variants) {
      const i = report.variants.length
      assert(
        Object.keys(tokens).length &&
          Object.entries(tokens).every(
            ([k, v]) =>
              /^--[a-z][a-z0-9-]*$/.test(k) &&
              typeof v === 'string' &&
              !/url\(/i.test(v),
          ),
        'Supply CSS variables',
      )
      const result = { tokens, views: [], controls: [] }
      report.variants.push(result)
      for (const width of [390, 1280]) {
        const page = await browser.newPage({
          viewport: { width, height: 844 },
          serviceWorkers: 'block',
        })
        page.setDefaultTimeout(3000)
        await page.route('**/*', (r) => r.abort())
        await page.routeWebSocket('**/*', (w) => w.close())
        page.on('pageerror', (e) => report.errors.push(e.message))
        await page.setContent(body)
        await page.evaluate(
          (tokens) =>
            Object.entries(tokens).forEach(([k, v]) =>
              document.documentElement.style.setProperty(k, v),
            ),
          tokens,
        )
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(300)
        const take = async (name, el = page) => {
          const filename = i + '-' + width + '-' + name + '.png',
            bytes = await el.screenshot({
              path: path.join(out, filename),
              animations: 'disabled',
            })
          return { file: filename, sha256: hash(bytes) }
        }
        const screen = await take('composition')
        const shot = path.join(out, screen.file)
        result.views.push({
          ...screen,
          width,
          palette: sample(shot),
          layout: signature(shot),
        })
        if (
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth + 1,
          )
        )
          report.errors.push('Overflow ' + screen.file)
        if (width === 390) {
          const cdp = await page.context().newCDPSession(page)
          for (const type of [
            'deuteranopia',
            'protanopia',
            'tritanopia',
            'achromatopsia',
          ]) {
            await cdp.send('Emulation.setEmulatedVisionDeficiency', { type })
            await take(type)
          }
          await cdp.send('Emulation.setEmulatedVisionDeficiency', {
            type: 'none',
          })
        }
        for (const selector of plan.controls) {
          const el = page.locator(selector)
          await el.scrollIntoViewIfNeeded()
          const control = { selector, width, states: [] }
          result.controls.push(control)
          const capture = async (state) => {
            await page.waitForTimeout(180)
            const metrics = await el.evaluate(measure),
              label = selector + ' ' + width + ' ' + state
            const { css, box } = metrics
            const pairs = colors({
              ink: hex(css.color) || '',
              paper: hex(metrics.bg) || '',
            })
            if (!metrics.composite && pairs.ink && pairs.paper) {
              metrics.textContrast = pairs.ink.contrast.paper
              if (
                !metrics.disabled &&
                metrics.textContrast <
                  (parseFloat(css.fontSize) >= 24 ||
                  (parseFloat(css.fontSize) >= 18.67 && +css.fontWeight >= 700)
                    ? 3
                    : 4.5)
              )
                report.errors.push('Low text contrast ' + label)
            } else
              report.warnings.push('Check composite contrast visually ' + label)
            if (!metrics.label.trim())
              report.warnings.push('Verify accessible name ' + label)
            if (Math.min(box[2], box[3]) < 24)
              report.warnings.push(
                'Check target spacing and exceptions ' + label,
              )
            if (metrics.overflow || (!metrics.centerHit && !metrics.disabled))
              report.errors.push('Check hit area or clipping ' + label)
            control.states.push({
              state,
              ...metrics,
              ...(await take(result.controls.length + '-' + state)),
            })
          }
          await page.mouse.move(0, 0)
          await page.evaluate(() => document.activeElement?.blur())
          await capture('rest')
          if (control.states[0].disabled) continue
          for (
            let n = 0;
            n < 80 && !(await el.evaluate((e) => document.activeElement === e));
            n++
          )
            await page.keyboard.press('Tab')
          if (!(await el.evaluate((e) => e === document.activeElement)))
            report.errors.push('Unreachable ' + selector)
          await capture('focus')
          await el.evaluate((e) => e.blur())
          await el.hover()
          await capture('hover')
          await page.mouse.down()
          try {
            await capture('down')
          } finally {
            await page.mouse.move(0, 0)
            await page.mouse.up()
          }
        }
        await page.close()
      }
    }
  } finally {
    await browser.close()
  }
  const signatures = report.variants.map((v) =>
    v.views.map((x) => x.sha256).join(),
  )
  if (new Set(signatures).size !== signatures.length)
    report.errors.push('Repeated trial render')
  report.comparisons = report.variants
    .slice(1)
    .map((v) =>
      similarity(v.views[0].layout, report.variants[0].views[0].layout),
    )
  report.passed = !report.errors.length
  write(path.join(out, 'study.json'), report)
  return {
    passed: report.passed,
    errors: report.errors,
    warnings: report.warnings,
  }
}
module.exports = { sample, study }
