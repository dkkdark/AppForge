// Inspect a live reference URL (or local file URL) in Playwright to extract
// both objective DOM facts AND deep Craft DNA (spatial layering, typographic
// scale ratios, surface/border/shadow/blur recipes, and live hover deltas) so
// designers transfer real craft mechanics instead of guessing clichés.
const { launch } = require('./probe')
const { assert } = require('./files')

async function captureHoverDelta(page, selectorList) {
  for (const sel of selectorList) {
    const handle = await page.evaluateHandle((s) => {
      const els = [...document.querySelectorAll(s)]
      return (
        els.find((el) => {
          try {
            if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
          } catch {
            return false
          }
          const r = el.getBoundingClientRect()
          return r.width >= 32 && r.height >= 20 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth
        }) || null
      )
    }, sel)
    const el = handle.asElement()
    if (!el) continue
    try {
      const readStyle = (node) => {
        const s = getComputedStyle(node)
        return {
          backgroundColor: s.backgroundColor,
          color: s.color,
          borderColor: s.borderTopColor,
          boxShadow: s.boxShadow,
          transform: s.transform,
          opacity: s.opacity,
          textDecorationLine: s.textDecorationLine,
          transitionDuration: s.transitionDuration,
          transitionTimingFunction: s.transitionTimingFunction,
        }
      }
      const before = await el.evaluate(readStyle)
      const box = await el.boundingBox()
      if (!box) continue
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.waitForTimeout(220)
      const after = await el.evaluate(readStyle)
      await page.mouse.move(2, 2)
      const changed = {}
      for (const k of ['backgroundColor', 'color', 'borderColor', 'boxShadow', 'transform', 'opacity', 'textDecorationLine']) {
        if (before[k] !== after[k]) changed[k] = { from: before[k], to: after[k] }
      }
      return {
        selector: sel,
        transitionDuration: before.transitionDuration,
        transitionTimingFunction: before.transitionTimingFunction,
        changedProps: Object.keys(changed),
        delta: changed,
      }
    } catch {
      // ignore detached / obscured hover targets
    } finally {
      await handle.dispose().catch(() => {})
    }
  }
  return null
}

async function inspectRef(url, { width = 1440, height = 900 } = {}) {
  assert(url && /^(https?|file):\/\//i.test(url), 'Provide an HTTP(S) or file:// reference URL')
  const browser = await launch()
  try {
    const context = await browser.newContext({
      viewport: { width, height },
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    })
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 })
    await page.waitForTimeout(1200)
    await page.evaluate(() => document.fonts.ready).catch(() => {})
    const report = await page.evaluate(() => {
      const shown = (el) => {
        if (!el) return false
        try {
          if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
        } catch {
          return false
        }
        const r = el.getBoundingClientRect()
        return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight
      }
      const rgbToHex = (rgb) => {
        const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(rgb || '')
        if (!m) return rgb || null
        if (m[4] !== undefined && Number(m[4]) === 0) return null
        if (m[4] !== undefined && Number(m[4]) < 0.99) return rgb
        return '#' + m.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()
      }
      const loadedFonts = [
        ...new Set(
          [...document.fonts]
            .filter((f) => f.status === 'loaded')
            .map((f) => f.family.replace(/^["']|["']$/g, '')),
        ),
      ]
      const bodyStyle = getComputedStyle(document.body)
      const htmlStyle = getComputedStyle(document.documentElement)
      const effectiveGround = rgbToHex(bodyStyle.backgroundColor) || rgbToHex(htmlStyle.backgroundColor) || '#FFFFFF'
      const h1 = [...document.querySelectorAll('h1')].find(shown)
      const h1Style = h1 ? getComputedStyle(h1) : null
      const header = document.querySelector('header,[role=banner]')
      const headerRect = header && shown(header) ? header.getBoundingClientRect() : null
      const headerStyle = header && shown(header) ? getComputedStyle(header) : null
      const navLinks = header ? [...header.querySelectorAll('a[href]')].filter(shown) : []
      const heroButtons = [...document.querySelectorAll('main button, main a[href]')].filter((el) => {
        if (!shown(el)) return false
        const r = el.getBoundingClientRect()
        if (r.top >= innerHeight * 0.95) return false
        const s = getComputedStyle(el)
        const hasBox = s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) > 0
        return hasBox || el.matches('button')
      })

      // Media coverage & spatial integration
      const mediaEls = [...document.querySelectorAll('img,video,canvas,svg')].filter((el) => {
        if (!shown(el)) return false
        const r = el.getBoundingClientRect()
        return r.width >= 200 && r.height >= 140
      })
      const mediaRects = mediaEls.map((el) => {
        const r = el.getBoundingClientRect()
        const left = Math.max(0, r.left)
        const right = Math.min(innerWidth, r.right)
        const top = Math.max(0, r.top)
        const bottom = Math.min(innerHeight, r.bottom)
        return {
          rect: r,
          area: Math.max(0, right - left) * Math.max(0, bottom - top),
          edgeToEdge: r.left <= 4 && r.right >= innerWidth - 4,
          fullViewport: r.width >= innerWidth * 0.85 && r.height >= innerHeight * 0.65,
        }
      })
      const viewportArea = innerWidth * innerHeight
      const primaryMediaViewportShare = Number(
        Math.min(1, mediaRects.reduce((acc, m) => acc + m.area, 0) / Math.max(1, viewportArea)).toFixed(2),
      )
      const edgeToEdgeMedia = mediaRects.some((m) => m.edgeToEdge)

      // Check how many headings/CTAs overlap media (spatial compositing)
      const overlapRect = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
      const focalTextEls = [...document.querySelectorAll('h1,h2,main button,main a[href]')].filter(shown)
      let textOverMediaCount = 0
      for (const el of focalTextEls) {
        const r = el.getBoundingClientRect()
        if (mediaRects.some((m) => overlapRect(r, m.rect))) textOverMediaCount++
      }

      // Header spatial style
      let headerStyleKind = 'minimal-top'
      if (headerRect && headerStyle) {
        const navRects = navLinks.map((a) => a.getBoundingClientRect())
        const verticalRail =
          navRects.length >= 3 &&
          navRects.every((r, i) => i === 0 || r.top > navRects[i - 1].top + 10) &&
          headerRect.width < innerWidth * 0.35
        if (verticalRail) headerStyleKind = 'edge-rail'
        else if (
          headerStyle.position === 'fixed' ||
          headerStyle.position === 'absolute' ||
          headerStyle.backgroundColor === 'rgba(0, 0, 0, 0)'
        ) {
          headerStyleKind = mediaRects.some((m) => overlapRect(headerRect, m.rect)) ? 'floating-overlay' : 'minimal-top'
        } else if (parseFloat(headerStyle.borderBottomWidth) > 0) {
          headerStyleKind = 'hairline-bar'
        }
      }

      let heroLayout = 'editorial-flow'
      if (mediaRects.some((m) => m.fullViewport) && textOverMediaCount > 0) heroLayout = 'full-bleed-integrated'
      else if (headerStyleKind === 'edge-rail') heroLayout = 'asymmetric-stage'
      else if (primaryMediaViewportShare >= 0.4 && edgeToEdgeMedia) heroLayout = 'framed-canvas'
      else if (primaryMediaViewportShare >= 0.25) heroLayout = 'split-planes'

      // Surface, border, radius, blur & shadow recipes
      const bgCounts = new Map()
      const borderSet = new Set()
      const radiiSet = new Set()
      const shadowSamples = []
      const transitionSet = new Set()
      let usesBackdropBlur = false
      let usesTabularNums = false
      let heroBoxedCards = 0

      for (const el of document.querySelectorAll('header,nav,main,section,article,aside,div,li,button,a[href],input,select')) {
        if (!shown(el) || el.closest('svg')) continue
        const r = el.getBoundingClientRect()
        if (r.top >= innerHeight * 1.1) continue
        const s = getComputedStyle(el)
        const hex = rgbToHex(s.backgroundColor)
        if (hex) bgCounts.set(hex, (bgCounts.get(hex) || 0) + 1)
        const bw = parseFloat(s.borderTopWidth)
        if (bw > 0 && s.borderTopStyle !== 'none' && s.borderTopColor !== 'rgba(0, 0, 0, 0)') {
          const bc = rgbToHex(s.borderTopColor) || s.borderTopColor
          if (borderSet.size < 8) borderSet.add(`${bw}px ${s.borderTopStyle} ${bc}`)
        }
        const rad = parseFloat(s.borderRadius)
        if (Number.isFinite(rad) && rad > 0) radiiSet.add(Math.round(rad))
        if (s.backdropFilter && s.backdropFilter !== 'none') usesBackdropBlur = true
        if (s.boxShadow && s.boxShadow !== 'none' && shadowSamples.length < 5 && !shadowSamples.includes(s.boxShadow)) {
          shadowSamples.push(s.boxShadow)
        }
        if (/tabular-nums/i.test(s.fontVariantNumeric || '')) usesTabularNums = true
        if (el.matches('a[href],button,input,select') && s.transitionDuration && s.transitionDuration !== '0s') {
          const firstDur = s.transitionDuration.split(',')[0].trim()
          const firstEase = s.transitionTimingFunction.split(/,(?![^(]*\))/)[0].trim()
          const t = `${firstDur} ${firstEase}`
          if (transitionSet.size < 6) transitionSet.add(t)
        }
        if (
          !el.closest('header,nav') &&
          r.top < innerHeight * 0.95 &&
          r.width >= 120 &&
          r.height >= 48 &&
          r.width < innerWidth * 0.9
        ) {
          const hasBorder =
            parseFloat(s.borderTopWidth) > 0 &&
            parseFloat(s.borderBottomWidth) > 0 &&
            s.borderTopColor !== 'rgba(0, 0, 0, 0)'
          const hasFill = s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== bodyStyle.backgroundColor
          if (hasBorder || hasFill) heroBoxedCards++
        }
      }

      const bodyPx = parseFloat(bodyStyle.fontSize) || 16
      const h1Px = h1Style ? parseFloat(h1Style.fontSize) || 0 : 0
      const h1Ls = h1Style && h1Style.letterSpacing !== 'normal' ? parseFloat(h1Style.letterSpacing) || 0 : 0
      const h1Lh = h1Style && h1Style.lineHeight !== 'normal' ? parseFloat(h1Style.lineHeight) || 0 : 0

      return {
        title: document.title,
        groundHex: effectiveGround,
        inkHex: rgbToHex(bodyStyle.color),
        loadedWebfonts: loadedFonts.slice(0, 12),
        bodyFont: bodyStyle.fontFamily,
        bodySize: bodyStyle.fontSize,
        h1Font: h1Style?.fontFamily || null,
        h1Size: h1Style?.fontSize || null,
        h1Weight: h1Style?.fontWeight || null,
        navLinkCount: navLinks.length,
        navHasPills: navLinks.some(
          (a) =>
            parseFloat(getComputedStyle(a).borderRadius) >= 12 &&
            getComputedStyle(a).backgroundColor !== 'rgba(0, 0, 0, 0)',
        ),
        navHasUnderlines:
          navLinks.length > 0 && navLinks.every((a) => /\bunderline\b/i.test(getComputedStyle(a).textDecorationLine)),
        heroCtaButtonCount: heroButtons.length,
        heroButtonsHaveArrows: heroButtons.some((b) => /[→↗➜➔»]/.test(b.innerText || '')),
        mediaAboveFold: mediaEls.length,
        heroBoxedCards,
        craftDna: {
          spatialModel: {
            heroLayout,
            primaryMediaViewportShare,
            textOverMediaCount,
            edgeToEdgeMedia,
            headerStyle: headerStyleKind,
            headerHeightPx: headerRect ? Math.round(headerRect.height) : 0,
          },
          typographyDna: {
            h1ToBodyRatio: h1Px ? Number((h1Px / bodyPx).toFixed(2)) : null,
            h1LetterSpacingEm: h1Px ? Number((h1Ls / h1Px).toFixed(3)) : null,
            h1LineHeightRatio: h1Px && h1Lh ? Number((h1Lh / h1Px).toFixed(2)) : null,
            displayWeight: h1Style?.fontWeight || null,
            usesTabularNums,
          },
          surfaceDna: {
            distinctBackgrounds: [...bgCounts.entries()]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 6)
              .map(([c]) => c),
            borderRecipes: [...borderSet],
            radiiScale: [...radiiSet].sort((a, b) => a - b).slice(0, 8),
            usesBackdropBlur,
            layeredShadowCount: shadowSamples.length,
            sampleShadows: shadowSamples.slice(0, 3),
          },
          interactionDna: {
            transitionTimings: [...transitionSet],
          },
        },
      }
    })

    const primaryCtaHoverDelta = await captureHoverDelta(page, ['main button', 'main a[href]'])
    const navLinkHoverDelta = await captureHoverDelta(page, ['header nav a[href]', 'header a[href]', 'nav a[href]'])
    report.craftDna.interactionDna.primaryCtaHoverDelta = primaryCtaHoverDelta
    report.craftDna.interactionDna.navLinkHoverDelta = navLinkHoverDelta

    await context.close()
    return { url, viewport: `${width}x${height}`, ...report }
  } finally {
    await browser.close()
  }
}

module.exports = { inspectRef }
