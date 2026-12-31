// Automated Engineering, Accessibility, Typography & Pixel-True Contrast Gate
// for Studio v2 and Studio v3 (staged) prototypes, Craft Kit canvases, and
// production builds. Runs offline in Playwright.
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { files, inside, read, hash } = require('./files')
const { launch } = require('./probe')
const { renderChecks } = require('./render-checks')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.wasm': 'application/wasm',
}

const AI_TELL_FLAGS = new Set([
  'inspect-hero-clutter',
  'inspect-uppercase-kicker',
  'inspect-button-arrows',
  'inspect-nav-sublabels',
  'inspect-beige-serif-slop',
  'inspect-dual-cta-cliche',
  'inspect-heading-prefix',
])

const BLOCKING_RENDER_FLAGS = new Set([
  'missing-image',
  'check-native-control-leak',
  'clipped-navigation',
  'inspect-underlined-chrome',
])

const SYSTEM_FONTS = new Set([
  'arial',
  'helvetica',
  'helvetica neue',
  'times',
  'times new roman',
  'courier',
  'courier new',
  'georgia',
  'verdana',
  'tahoma',
  'trebuchet ms',
  'sans-serif',
  'serif',
  'monospace',
  'system-ui',
  '-apple-system',
  'blinkmacsystemfont',
  'segoe ui',
  'ui-sans-serif',
  'ui-serif',
  'ui-monospace',
])

// An @starting-style transition can leave the entire main view transparent
// at fonts.ready. Let short entrances finish, without waiting on ambient loops.
async function settleOpening() {
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
  await document.fonts.ready
  await frame()
  await frame()
  const entering = document
    .getAnimations()
    .filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
  if (!entering.length) return true
  const settled = await Promise.race([
    Promise.allSettled(entering.map((a) => a.finished)).then(() => true),
    new Promise((resolve) => setTimeout(() => resolve(false), 1500)),
  ])
  await frame()
  await document.fonts.ready
  return settled
}

function relLuminance(r, g, b) {
  const lin = (c) => {
    const x = c / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function parseRgb(str) {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(str || '')
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

// Measure REAL visual contrast of composited text (text over images, gradients,
// backdrop-filter, opacity, etc.) by sampling the actual rendered PNG pixels
// around each text run's bounding box instead of blanket-banning compositing.
async function measureCompositedContrast(page) {
  const runs = await page.evaluate(() => {
    const out = []
    const media = [...document.querySelectorAll('img,canvas,video,svg')]
      .filter((n) => n.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
      .map((n) => ({ node: n, rect: n.getBoundingClientRect() }))
    const range = document.createRange()
    for (const el of document.querySelectorAll('*')) {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      if (el instanceof SVGElement) continue
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
      const r = el.getBoundingClientRect()
      if (r.width <= 2 || r.height <= 2 || r.bottom <= 0 || r.top >= innerHeight) continue
      const s = getComputedStyle(el)
      if (r.width <= 1 && r.height <= 1 && s.overflow === 'hidden') continue
      let composited = s.textShadow !== 'none' || s.webkitTextFillColor !== s.color
      let ground = null
      for (let node = el; node && !composited; node = node.parentElement) {
        const cs = getComputedStyle(node)
        if (cs.opacity !== '1' || cs.mixBlendMode !== 'normal' || cs.filter !== 'none' || cs.backdropFilter !== 'none') {
          composited = true
          break
        }
        if (cs.backgroundImage !== 'none') {
          composited = true
          break
        }
        if (!ground && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') {
          ground = node
          break
        }
      }
      if (!composited && ground) {
        for (const t of el.childNodes) {
          if (t.nodeType !== 3 || !t.textContent.trim()) continue
          range.selectNodeContents(t)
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
            ) {
              composited = true
              break
            }
          }
        }
      }
      if (!composited) continue
      out.push({
        tag: el.localName,
        x: Math.max(0, Math.round(r.left)),
        y: Math.max(0, Math.round(r.top)),
        w: Math.min(innerWidth - Math.max(0, Math.round(r.left)), Math.round(r.width)),
        h: Math.min(innerHeight - Math.max(0, Math.round(r.top)), Math.round(r.height)),
        color: s.color,
        fontSize: parseFloat(s.fontSize) || 16,
        fontWeight: Number(s.fontWeight) || 400,
      })
      if (out.length >= 25) break
    }
    return out
  })
  if (!runs.length) return { checked: 0, failures: [] }

  const shotBuf = await page.screenshot({ type: 'png' })
  const img = PNG.sync.read(shotBuf)
  const failures = []
  let checked = 0

  for (const run of runs) {
    const fg = parseRgb(run.color)
    if (!fg || run.w < 4 || run.h < 4) continue
    const fgLum = relLuminance(fg[0], fg[1], fg[2])
    // Sample pixels along the perimeter immediately inside/outside the text box
    // that are not the text glyph color itself, to measure the real backdrop luminance.
    const bgLums = []
    const x0 = Math.max(0, run.x - 2)
    const x1 = Math.min(img.width - 1, run.x + run.w + 2)
    const y0 = Math.max(0, run.y - 2)
    const y1 = Math.min(img.height - 1, run.y + run.h + 2)
    const samplePx = (px, py) => {
      const idx = (py * img.width + px) * 4
      const r = img.data[idx]
      const g = img.data[idx + 1]
      const b = img.data[idx + 2]
      const dist = Math.abs(r - fg[0]) + Math.abs(g - fg[1]) + Math.abs(b - fg[2])
      if (dist > 45) bgLums.push(relLuminance(r, g, b))
    }
    const stepX = Math.max(1, Math.floor((x1 - x0) / 16))
    const stepY = Math.max(1, Math.floor((y1 - y0) / 8))
    for (let px = x0; px <= x1; px += stepX) {
      samplePx(px, y0)
      samplePx(px, y1)
    }
    for (let py = y0; py <= y1; py += stepY) {
      samplePx(x0, py)
      samplePx(x1, py)
    }
    if (bgLums.length < 4) continue
    checked++
    bgLums.sort((a, b) => a - b)
    const medianBg = bgLums[Math.floor(bgLums.length / 2)]
    const ratio = (Math.max(fgLum, medianBg) + 0.05) / (Math.min(fgLum, medianBg) + 0.05)
    const large = run.fontSize >= 24 || (run.fontSize >= 18.66 && run.fontWeight >= 700)
    const minRatio = large ? 3.0 : 4.5
    if (ratio < minRatio) {
      failures.push({
        tag: run.tag,
        region: [run.x, run.y, run.w, run.h],
        ratio: Number(ratio.toFixed(2)),
        minimum: minRatio,
      })
    }
  }
  return { checked, failures }
}

async function attachOfflineRoute(context, origin, source, entry, manifest) {
  await context.routeWebSocket('**/*', (ws) => ws.close())
  await context.route('**/*', (route) => {
    try {
      const url = new URL(route.request().url())
      const rel = decodeURIComponent(url.pathname.slice(1)) || entry
      if (url.origin + '/' === origin && Object.hasOwn(manifest, rel)) {
        return route.fulfill({
          path: inside(source, rel),
          contentType: MIME[path.extname(rel).toLowerCase()] || 'application/octet-stream',
        })
      }
    } catch {}
    return route.abort()
  })
}

async function run(source, entry = 'index.html', options = {}) {
  const { requireWebfont = true, mode = 'v2', widths = [320, 390, 768, 1440] } = options
  const isV3 = mode === 'v3'
  const manifest = files(source)
  inside(source, entry)
  const origin = 'https://product.invalid/'
  const browser = await launch()
  const states = []
  let webfontCheck = null
  let keyboardCheck = null
  let motionCheck = null
  let surfaceCheck = null
  const compositedContrast = {}
  const blockingIssues = []
  const advisoryIssues = []

  try {
    for (const width of widths) {
      const context = await browser.newContext({
        viewport: { width, height: width < 700 ? 844 : 900 },
        hasTouch: width < 700,
        serviceWorkers: 'block',
        acceptDownloads: false,
      })
      try {
        await attachOfflineRoute(context, origin, source, entry, manifest)
        const page = await context.newPage()
        const state = { width, errors: 0, errorMessages: [] }
        page.on('pageerror', (err) => {
          state.errors++
          if (state.errorMessages.length < 5) state.errorMessages.push(err.message)
        })
        await page.goto(origin + entry, { waitUntil: 'domcontentloaded', timeout: 15000 })
        state.openingSettled = await page.evaluate(settleOpening)
        if (!state.openingSettled)
          advisoryIssues.push({
            width,
            code: 'inspect-unsettled-opening',
            detail: 'Check the settled frame manually. Motion continued beyond 1500 ms.',
          })
        state.overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
        state.fontFailures = await page.evaluate(
          () => [...document.fonts].filter((f) => f.status === 'error').length,
        )
        state.renderChecks = await page.evaluate(renderChecks)
        if (isV3) {
          state.presentation = await require('./design-review').product(page)
          for (const issue of state.presentation.issues)
            advisoryIssues.push({width,code:issue.code,detail:issue.evidence})
        }
        if (options.capture) await options.capture(page, state)
        states.push(state)

        if (state.overflow)
          blockingIssues.push({ width, code: 'horizontal-overflow', detail: `Horizontal overflow at ${width}px` })
        if (state.errors > 0)
          blockingIssues.push({ width, code: 'runtime-error', detail: state.errorMessages.join('; ') })
        if (state.fontFailures > 0)
          blockingIssues.push({
            width,
            code: 'font-load-error',
            detail: `${state.fontFailures} font face(s) failed to load`,
          })

        for (const issue of state.renderChecks.issues) {
          // A visibly deliberate native control or a link underline may be essential.
          // In the studio these are review prompts. Broken rendering still blocks delivery.
          const reviewStyle = isV3 && ['inspect-underlined-chrome','check-native-control-leak'].includes(issue.name)
          if (BLOCKING_RENDER_FLAGS.has(issue.name) && !reviewStyle) {
            blockingIssues.push({ width, code: issue.name, count: issue.count, examples: issue.examples })
          } else if (isV3 && (AI_TELL_FLAGS.has(issue.name) || issue.name === 'inspect-composited-text')) {
            // In v3, style bans are retired and composited text is verified by real pixel contrast below.
            continue
          } else {
            advisoryIssues.push({ width, code: issue.name, count: issue.count, examples: issue.examples })
          }
        }

        if (isV3 && (width === 1440 || width === 390)) {
          const pxCheck = await measureCompositedContrast(page)
          compositedContrast[width] = pxCheck
          if (pxCheck.failures.length > 0) {
            advisoryIssues.push({
              width,
              code: 'composited-low-contrast',
              count: pxCheck.failures.length,
              examples: pxCheck.failures.slice(0, 5),
            })
          }
        }

        if (width === 1440) {
          // 1. Webfont & typography check
          webfontCheck = await page.evaluate((sysList) => {
            const sys = new Set(sysList)
            const loadedFaces = [...document.fonts]
              .filter((f) => f.status === 'loaded')
              .map((f) => f.family.replace(/^["']|["']$/g, '').trim())
            const uniqueLoaded = [...new Set(loadedFaces)]
            const primaryFont = (el) => {
              if (!el) return ''
              const ff = getComputedStyle(el).fontFamily || ''
              return (ff.split(',')[0] || '').replace(/^["']|["']$/g, '').trim()
            }
            const h1 = document.querySelector('h1')
            const h1Font = primaryFont(h1)
            const bodyFont = primaryFont(document.body)
            return {
              loadedFamilies: uniqueLoaded,
              h1Font,
              bodyFont,
              h1UsesWebfont: Boolean(h1Font) && !sys.has(h1Font.toLowerCase()),
              bodyUsesWebfont: Boolean(bodyFont) && !sys.has(bodyFont.toLowerCase()),
            }
          }, [...SYSTEM_FONTS])

          if (requireWebfont && webfontCheck.loadedFamilies.length === 0) {
            blockingIssues.push({
              width: 1440,
              code: 'missing-webfont',
              detail:
                'No bundled webfont loaded (`document.fonts` has 0 loaded faces). Use `forge.js font-fetch` to bundle expressive local webfonts.',
            })
          }

          // 2. Keyboard & focus-visible check
          const interactiveCount = await page.evaluate(() =>
            [
              ...document.querySelectorAll(
                'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])',
              ),
            ].filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length,
          )
          let reachedCount = 0
          let visibleFocusCue = false
          for (let i = 0; i < Math.min(interactiveCount, 10); i++) {
            await page.keyboard.press('Tab')
            const info = await page.evaluate(() => {
              const el = document.activeElement
              if (!el || el === document.body) return null
              const s = getComputedStyle(el)
              const hasOutline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0
              const hasShadow = s.boxShadow && s.boxShadow !== 'none'
              return { tag: el.localName, hasCue: hasOutline || hasShadow }
            })
            if (info) {
              reachedCount++
              if (info.hasCue) visibleFocusCue = true
            }
          }
          keyboardCheck = { interactiveCount, reachedCount, visibleFocusCue }
          if (interactiveCount > 0 && reachedCount === 0) {
            blockingIssues.push({
              width: 1440,
              code: 'keyboard-unreachable',
              detail: 'Tab key did not reach any visible interactive control',
            })
          } else if (interactiveCount > 0 && !visibleFocusCue) {
            advisoryIssues.push({
              width: 1440,
              code: 'advisory-focus-cue',
              detail: 'Verify visible :focus-visible styling on interactive controls',
            })
          }

          // 3. Motion & tactility diagnostic
          motionCheck = await page.evaluate(() => {
            const controls = [...document.querySelectorAll('a[href],button,input,select,[role=button],[role=tab]')]
              .filter((el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
            const withMotion = controls.filter((el) => {
              const s = getComputedStyle(el)
              const dur = (v) =>
                String(v || '0s')
                  .split(',')
                  .some((t) => parseFloat(t) > 0)
              return dur(s.transitionDuration) || dur(s.animationDuration)
            })
            return {
              controlsTotal: controls.length,
              controlsWithMotion: withMotion.length,
              activeAnimations: document.getAnimations().length,
            }
          })
          if (motionCheck.controlsTotal > 0 && motionCheck.controlsWithMotion === 0) {
            advisoryIssues.push({
              width: 1440,
              code: 'advisory-static-controls',
              detail: 'Check whether the controls show the result of an action clearly. Motion is optional.',
            })
          }

          // 4. Visual depth & media diagnostic
          surfaceCheck = await page.evaluate(() => {
            const bgs = new Set()
            let hairlines = 0
            let shadows = 0
            let realMediaAboveFold = 0
            for (const m of document.querySelectorAll('img,video,canvas')) {
              if (!m.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
              const r = m.getBoundingClientRect()
              if (r.top < innerHeight && r.width >= 200 && r.height >= 160) realMediaAboveFold++
            }
            for (const el of document.querySelectorAll('body,header,nav,main,section,article,aside,footer,button,a[href]')) {
              if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
              const s = getComputedStyle(el)
              if (s.backgroundColor && s.backgroundColor !== 'rgba(0, 0, 0, 0)') bgs.add(s.backgroundColor)
              if (s.boxShadow && s.boxShadow !== 'none') shadows++
              if (
                parseFloat(s.borderTopWidth) > 0 ||
                parseFloat(s.borderBottomWidth) > 0 ||
                parseFloat(s.borderLeftWidth) > 0 ||
                parseFloat(s.borderRightWidth) > 0
              )
                hairlines++
            }
            return { distinctSurfaces: bgs.size, hairlines, shadows, realMediaAboveFold }
          })
        }
      } finally {
        await context.close()
      }
    }

    // 5. Reduced-motion check at 1440
    const rmContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      acceptDownloads: false,
    })
    try {
      await attachOfflineRoute(rmContext, origin, source, entry, manifest)
      const rmPage = await rmContext.newPage()
      let rmErrors = 0
      rmPage.on('pageerror', () => rmErrors++)
      await rmPage.goto(origin + entry, { waitUntil: 'domcontentloaded', timeout: 15000 })
      await rmPage.evaluate(settleOpening)
      const rmOverflow = await rmPage.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)
      if (motionCheck) {
        motionCheck.reducedMotionSafe = rmErrors === 0 && !rmOverflow
      }
      if (rmErrors > 0 || rmOverflow) {
        blockingIssues.push({
          width: 1440,
          code: 'reduced-motion-failure',
          detail: 'Page broke or overflowed under prefers-reduced-motion: reduce',
        })
      }
    } finally {
      await rmContext.close()
    }
  } finally {
    await browser.close()
  }

  const aiTells = isV3 ? [] : advisoryIssues.filter((i) => AI_TELL_FLAGS.has(i.code))

  return {
    mode,
    source: hash(JSON.stringify(manifest)),
    entry,
    passed: blockingIssues.length === 0,
    blockingCount: blockingIssues.length,
    advisoryCount: advisoryIssues.length,
    aiTellsCount: aiTells.length,
    blockingIssues,
    aiTells,
    advisoryIssues,
    webfontCheck,
    keyboardCheck,
    motionCheck,
    surfaceCheck,
    ...(isV3 ? { compositedContrast } : {}),
    states,
  }
}

// The journal checks the declared reading mode against the actual journeys.
async function checkKitCanvas(source, entry = 'index.html', options = {}) {
  const { requireWebfont = true, medium = 'web' } = options
  const reading = options.reading === true
  if (reading && medium !== 'web') throw Error('Use --reading only for a reading-only web kit')
  const res = await run(source, entry, {
    requireWebfont,
    mode: 'v3',
    widths: [390, 1440],
  })
  const kitBlocking = [...res.blockingIssues]
  const tokensJsonPath = path.join(source, 'tokens.json')
  const tokensCssPath = path.join(source, 'tokens.css')
  let tokenSummary = null

  if (!fs.existsSync(tokensJsonPath)) {
    kitBlocking.push({ width: 1440, code: 'missing-tokens-json', detail: 'Stage 1 Craft Kit must include tokens.json' })
  } else {
    try {
      const tok = read(tokensJsonPath)
      const colors = tok?.colors && typeof tok.colors === 'object' ? Object.keys(tok.colors).length : 0
      const type = tok?.typography && typeof tok.typography === 'object' ? Object.keys(tok.typography).length : 0
      if (colors < 2 || type < 2) {
        kitBlocking.push({
          width: 1440,
          code: 'incomplete-tokens-json',
          detail: 'tokens.json must define at least 2 color tokens and 2 typography roles',
        })
      }
      tokenSummary = { colors, typography: type, hasRadii: Boolean(tok?.radii), hasMotion: Boolean(tok?.motion) }
    } catch (e) {
      kitBlocking.push({ width: 1440, code: 'invalid-tokens-json', detail: e.message })
    }
  }
  if (medium === 'web' && !fs.existsSync(tokensCssPath)) {
    kitBlocking.push({ width: 1440, code: 'missing-tokens-css', detail: 'Web Stage 1 Craft Kit must include tokens.css' })
  }
  if (medium === 'web' && !reading && (res.keyboardCheck?.interactiveCount || 0) < 1) {
    kitBlocking.push({
      width: 1440,
      code: 'sparse-kit-controls',
      detail: 'Demonstrate the primary task with a live interactive control',
    })
  }
  return {
    ...res,
    kitCanvas: true,
    medium,
    ...(reading ? { reading: true } : {}),
    tokenSummary,
    passed: kitBlocking.length === 0,
    blockingCount: kitBlocking.length,
    blockingIssues: kitBlocking,
  }
}

module.exports = { run, checkKitCanvas, BLOCKING_RENDER_FLAGS }
