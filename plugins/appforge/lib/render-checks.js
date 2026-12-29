// Runs inside a browser. Return geometry and CSS observations only, never
// strings from user content. The reviewer resolves exceptions and occlusion.
function renderChecks() {
  const report = {
    textRuns: 0,
    solidPairs: 0,
    unresolved: 0,
    belowFoldIssues: 0,
    issues: [],
  }
  const findings = new Map()
  function flag(name, rect, detail) {
    const belowFold = rect.top >= innerHeight
    if (belowFold) report.belowFoldIssues++
    if (!findings.has(name))
      findings.set(name, {
        name,
        count: 0,
        belowFoldCount: 0,
        regions: [],
        examples: [],
      })
    const row = findings.get(name)
    row.count++
    if (belowFold) row.belowFoldCount++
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
  // Review the identity and first heading together. Keep the actual words
  // inside the page, including when a repeated term is found.
  if (!modal) {
    const live = 'button,select,input,time,[role="button"],[role="status"],[aria-live],[aria-haspopup]'
    function shown(el) {
      if (!el?.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
      const r = el.getBoundingClientRect()
      return r.width > 1 && r.height > 1 && r.bottom > 0 && r.right > 0 &&
        r.left < innerWidth && r.top < innerHeight
    }
    const words = el => el.innerText.toLowerCase().match(/\p{L}{4,}/gu) || []
    const descriptors = new Set()
    for (const header of document.querySelectorAll('header,[role=banner]')) {
      if (!shown(header) || header.closest('main,article,section,aside')) continue
      for (const mark of header.querySelectorAll('img,svg')) {
        if (!shown(mark) || mark.closest(live)) continue
        const rect = mark.getBoundingClientRect()
        if (rect.width > 64 || rect.height > 64) continue
        const group = mark.closest('a') || mark.parentElement
        if (!header.contains(group) || !group.innerText) continue
        for (const tag of group.children) {
          if (!shown(tag) || tag.contains(mark) || tag.matches('a,nav,' + live) ||
              tag.querySelector('a,' + live) || !tag.innerText?.trim()) continue
          const style = getComputedStyle(tag)
          const r = tag.getBoundingClientRect()
          if (parseFloat(style.fontSize) > 15 || tag.innerText.length > 60 ||
              r.top >= rect.bottom || r.bottom <= rect.top ||
              !(parseFloat(style.borderInlineStartWidth) || /[·|•]/.test(tag.innerText)) ||
              !group.innerText.replace(tag.innerText, '').trim() || descriptors.has(tag)) continue
          descriptors.add(tag)
          flag('inspect-brand-descriptor', r, 'mark, name and separated static text')
        }
      }
    }
    const terms = new Set([...descriptors].flatMap(words))
    function dot(style) {
      const size = parseFloat(style.width)
      return size >= 3 && size <= 12 && Math.abs(size - parseFloat(style.height)) < 1 &&
        /^(?:50%|[\d.]+px)/.test(style.borderRadius) && parseFloat(style.borderRadius) >= size / 2 &&
        style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.opacity !== '0' &&
        style.display !== 'none' && style.visibility === 'visible'
    }
    for (const title of document.querySelectorAll('h1,[role=heading][aria-level="1"]')) {
      if (!shown(title)) continue
      let label = title.previousElementSibling
      while (label && !shown(label)) label = label.previousElementSibling
      const exclude = 'nav,a,' + live
      if (!label || label.closest(exclude) || label.querySelector(exclude)) continue
      const value = label.innerText?.trim()
      const style = getComputedStyle(label)
      const r = label.getBoundingClientRect()
      if (!value || value.length > 60 || parseFloat(style.fontSize) > 15 ||
          Math.abs(title.getBoundingClientRect().top - r.bottom) > 48) continue
      const caps = value === value.toUpperCase() && value !== value.toLowerCase()
      const pseudo = getComputedStyle(label, '::before')
      if (caps && (parseFloat(style.letterSpacing) >= 0.4 || /mono/i.test(style.fontFamily)) &&
          (/^[•●]/.test(value) || (pseudo.content !== 'none' && dot(pseudo)) ||
            [...label.children].some(el => shown(el) && dot(getComputedStyle(el))))) {
        flag('inspect-heading-prefix', r, 'small capitals with a static indicator')
      }
      if (words(label).some(word => terms.has(word))) {
        flag('inspect-repeated-identity', r, 'shared term with masthead descriptor')
      }
    }
    const bareUnderline = (st) =>
      /\bunderline\b/i.test(st.textDecorationLine || st.textDecoration || '') &&
      st.backgroundColor === 'rgba(0, 0, 0, 0)' &&
      parseFloat(st.borderTopWidth) === 0 &&
      parseFloat(st.borderRightWidth) === 0 &&
      parseFloat(st.borderBottomWidth) === 0 &&
      parseFloat(st.borderLeftWidth) === 0
    for (const nav of document.querySelectorAll('header nav,header,[role=banner] nav,[role=navigation]')) {
      if (!shown(nav) || nav.closest('main,article,section,aside,footer')) continue
      if (nav.matches('header') && nav.querySelector('nav,[role=navigation]')) continue
      const links = [...nav.querySelectorAll('a[href]')].filter(shown)
      if (links.length >= 2 && links.every(a => bareUnderline(getComputedStyle(a)))) {
        flag('inspect-underlined-chrome', nav.getBoundingClientRect(), 'bare underlined navigation links')
      }
    }
    for (const btn of document.querySelectorAll('button')) {
      if (!shown(btn) || btn.closest('p')) continue
      if (bareUnderline(getComputedStyle(btn))) {
        flag('inspect-underlined-chrome', btn.getBoundingClientRect(), 'bare underlined button control')
      }
    }
    // Detect above-the-fold AI-dashboard / bento-box / badge-spam clutter on desktop
    if (innerWidth >= 1024) {
      const bodyBg = getComputedStyle(document.body).backgroundColor
      let boxedCards = 0
      let microBadges = 0
      for (const el of document.querySelectorAll('section,article,aside,div,li,label,span,a,button')) {
        if (!shown(el) || el.closest('svg')) continue
        const r = el.getBoundingClientRect()
        if (r.top >= innerHeight * 0.96 || r.height < 14 || r.width < 24) continue
        const st = getComputedStyle(el)
        const hasBorder =
          parseFloat(st.borderTopWidth) > 0 &&
          parseFloat(st.borderBottomWidth) > 0 &&
          st.borderTopColor !== 'rgba(0, 0, 0, 0)'
        const hasFill =
          st.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
          st.backgroundColor !== bodyBg
        const radius = parseFloat(st.borderRadius) || 0
        if (
          !el.matches('span') &&
          r.width >= 110 &&
          r.height >= 44 &&
          r.width < innerWidth * 0.9 &&
          (hasBorder || hasFill)
        ) {
          boxedCards++
        }
        const txt = (el.innerText || '').trim()
        if (
          txt.length > 0 &&
          txt.length <= 38 &&
          r.height <= 36 &&
          parseFloat(st.fontSize) <= 14 &&
          radius >= 6 &&
          (hasBorder || hasFill) &&
          !el.matches('nav a, header a')
        ) {
          microBadges++
        }
      }
      if (boxedCards >= 10 || microBadges >= 5) {
        flag('inspect-hero-clutter', { x: 0, y: 0, width: innerWidth, height: innerHeight }, {
          boxedCards,
          microBadges,
        })
      }
      // 1. Uppercase / wide-tracked kickers directly above h1/h2 (even without status dot)
      for (const h of document.querySelectorAll('h1,h2')) {
        if (!shown(h)) continue
        let prev = h.previousElementSibling
        while (prev && !shown(prev)) prev = prev.previousElementSibling
        if (!prev || prev.closest('nav,a,button') || prev.querySelector('a,button,input')) continue
        const txt = (prev.innerText || '').trim()
        if (!txt || txt.length > 64) continue
        const ps = getComputedStyle(prev)
        const pr = prev.getBoundingClientRect()
        if (parseFloat(ps.fontSize) > 14.5 || Math.abs(h.getBoundingClientRect().top - pr.bottom) > 48) continue
        const isCaps = ps.textTransform === 'uppercase' || (txt === txt.toUpperCase() && txt !== txt.toLowerCase())
        const wideTrack = parseFloat(ps.letterSpacing) >= 0.8
        if (isCaps || wideTrack) {
          flag('inspect-uppercase-kicker', pr, 'uppercase or tracked kicker above heading')
        }
      }
      // 2. Decorative arrows inside buttons or boxed CTAs
      for (const el of document.querySelectorAll('button,a[href]')) {
        if (!shown(el) || el.closest('nav')) continue
        const txt = (el.innerText || '').trim()
        if (!/[→↗➜➔»⟶]/.test(txt)) continue
        const st = getComputedStyle(el)
        const isBoxed =
          el.matches('button') ||
          st.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
          parseFloat(st.borderTopWidth) > 0
        if (isBoxed && txt.length <= 60) {
          flag('inspect-button-arrows', el.getBoundingClientRect(), 'decorative arrow glyph in CTA button')
        }
      }
      // 3. Multi-line subtitle-padded navigation links in header/nav
      for (const navLink of document.querySelectorAll('header nav a, header nav button, [role=banner] nav a')) {
        if (!shown(navLink)) continue
        // innerText inserts line breaks between side-by-side flex children.
        // Check the rendered text lines and skip chapter numbers or counts.
        if (navLink.getBoundingClientRect().width >= 260) continue
        const walker = document.createTreeWalker(navLink, NodeFilter.SHOW_TEXT)
        const runs = []
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!/\p{L}/u.test(node.data) || !shown(node.parentElement)) continue
          const range = document.createRange()
          range.selectNodeContents(node)
          const rect = range.getBoundingClientRect()
          if (rect.height && rect.width) runs.push(rect)
        }
        if (runs.some(a => runs.some(b => b.top >= a.bottom - 1))) {
          flag('inspect-nav-sublabels', navLink.getBoundingClientRect(), 'multi-line explanatory sublabel in nav item')
        }
      }
      // 4. Warm beige ground + serif headline reflex (2025 AI luxury cliché check)
      const bgMatch = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(bodyBg)
      const h1 = [...document.querySelectorAll('h1')].find(shown)
      if (bgMatch && h1) {
        const [r, g, b] = bgMatch.slice(1).map(Number)
        const warmBeige = r >= 225 && g >= 218 && b >= 200 && r > g && g > b && (r - b) >= 6
        const h1Font = getComputedStyle(h1).fontFamily || ''
        const isSerif = /\bserif\b|garamond|playfair|lora|prata|forum|spectral|bitter|literata|cormorant|newsreader|fraunces|georgia/i.test(h1Font) && !/sans-serif/i.test(h1Font.split(',')[0])
        if (warmBeige && isSerif) {
          flag('inspect-beige-serif-slop', h1.getBoundingClientRect(), 'warm beige ground paired with serif headline')
        }
      }
      // 5. Classic hero dual-CTA pair ([Solid primary button] + [Hollow/bordered secondary button])
      const heroCtas = [...document.querySelectorAll('main button, main a[href]')].filter((el) => {
        if (!shown(el)) return false
        const r = el.getBoundingClientRect()
        if (r.top >= innerHeight * 0.92 || r.height < 32 || r.width < 90 || r.width > 420) return false
        const st = getComputedStyle(el)
        return (
          st.backgroundColor !== 'rgba(0, 0, 0, 0)' ||
          parseFloat(st.borderTopWidth) > 0 ||
          parseFloat(st.borderBottomWidth) > 0
        )
      })
      let dualFound = false
      for (let i = 0; i < heroCtas.length && !dualFound; i++) {
        const a = heroCtas[i], ra = a.getBoundingClientRect(), sa = getComputedStyle(a)
        const aSolid = sa.backgroundColor !== 'rgba(0, 0, 0, 0)' && sa.backgroundColor !== bodyBg
        if (!aSolid) continue
        for (let j = 0; j < heroCtas.length; j++) {
          if (i === j) continue
          const b = heroCtas[j], rb = b.getBoundingClientRect(), sb = getComputedStyle(b)
          const bGhost = sb.backgroundColor === 'rgba(0, 0, 0, 0)' || sb.backgroundColor === bodyBg
          const sameRow = Math.abs(ra.top - rb.top) < 24 && Math.abs(rb.left - ra.right) < 64
          const outlined = ['Top', 'Right', 'Bottom', 'Left'].every(side =>
            parseFloat(sb['border' + side + 'Width']) > 0 &&
            sb['border' + side + 'Color'] !== 'rgba(0, 0, 0, 0)')
          if (bGhost && outlined && sameRow) {
            flag('inspect-dual-cta-cliche', { x: ra.left, y: ra.top, width: rb.right - ra.left, height: Math.max(ra.height, rb.height) }, 'solid primary CTA paired beside ghost secondary CTA')
            dualFound = true
            break
          }
        }
      }
    }
  }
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
    if (r.width <= 0 || r.height <= 0 || r.bottom <= 0) continue
    const s = getComputedStyle(el)
    if (r.right > innerWidth + 2 || r.left < -2) {
      // A cropped decorative element can be intentional. A navigation
      // control hidden by overflow:hidden has no touch scroll recovery.
      const navControl =
        el.matches('button,a[href],input,select,[role=button]') &&
        el.closest('header,nav,[role=navigation]') &&
        !el.closest('[inert],[aria-hidden=true]') &&
        r.width >= 24 &&
        r.height >= 24
      let clippedByScroll = false
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ps = getComputedStyle(p)
        if (
          navControl
            ? /^(auto|scroll)$/.test(ps.overflowX) &&
              p.scrollWidth > p.clientWidth &&
              p.getBoundingClientRect().right <= innerWidth + 2 &&
              p.getBoundingClientRect().left >= -2
            : /(?:auto|scroll|hidden|clip)/.test(ps.overflowX)
        ) {
          clippedByScroll = true
          break
        }
      }
      if (!clippedByScroll)
        flag(navControl ? 'clipped-navigation' : 'check-horizontal-clip', r, {
          tag: el.localName,
          left: Math.round(r.left),
          right: Math.round(r.right),
          viewport: innerWidth,
        })
    }
    if (
      el.matches(
        'button,a[href],input,select,textarea,[role=button],[role=tab]',
      ) &&
      !el.matches(':disabled')
    ) {
      if (Math.min(r.width, r.height) < 24)
        flag('check-target-spacing', r, el.localName)
      if (
        el.matches('select,input[type=range]') &&
        s.appearance !== 'none' &&
        s.webkitAppearance !== 'none'
      )
        flag('check-native-control-leak', r, {
          tag: el.localName,
          type: el.getAttribute('type') || '',
          appearance: s.appearance || s.webkitAppearance,
          borderRadius: s.borderRadius,
        })
      if (
        el.matches('button,a[href],[role=button],[role=tab]') &&
        !(el.innerText || '').trim() &&
        !(el.getAttribute('aria-label') || '').trim() &&
        !(el.getAttribute('title') || '').trim()
      )
        flag('check-unlabelled-control', r, el.localName)
    }
    if (el.matches('article')) {
      const cardControls = Array.from(
        el.querySelectorAll('button,a[href],select,input'),
      ).filter((c) =>
        c.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      )
      if (cardControls.length >= 5)
        flag('check-card-control-bloat', r, {
          controls: cardControls.length,
        })
    }
    const hasFourSideBorder = (st) =>
      parseFloat(st.borderTopWidth) > 0 &&
      parseFloat(st.borderRightWidth) > 0 &&
      parseFloat(st.borderBottomWidth) > 0 &&
      parseFloat(st.borderLeftWidth) > 0 &&
      st.borderTopStyle !== 'none' &&
      st.borderTopColor !== 'rgba(0, 0, 0, 0)'
    if (
      !el.matches('button,a,input,select,textarea,td,th,table') &&
      hasFourSideBorder(s)
    ) {
      let borderedAncestors = 0
      for (
        let p = el.parentElement;
        p && p !== document.body;
        p = p.parentElement
      ) {
        if (hasFourSideBorder(getComputedStyle(p))) borderedAncestors++
      }
      if (borderedAncestors >= 2)
        flag('check-border-box-clutter', r, {
          tag: el.localName,
          depth: borderedAncestors + 1,
        })
    }
    if (el.matches('img') && el.complete) {
      if (!el.naturalWidth) flag('missing-image', r, 'img')
      else if (s.objectFit === 'fill') {
        const nat = el.naturalWidth / el.naturalHeight
        const ren = r.width / r.height
        if (Math.max(nat / ren, ren / nat) > 1.15)
          flag('check-image-aspect', r, {
            natural: +nat.toFixed(2),
            rendered: +ren.toFixed(2),
          })
      }
    }
    if (
      !Array.from(el.childNodes).some(
        (t) => t.nodeType === 3 && t.textContent.trim(),
      )
    )
      continue
    // A clipped screen-reader label has no painted glyphs. Keep focus and
    // target checks above, and still measure visible text on its parent.
    if (r.width <= 1 && r.height <= 1 && s.overflow === 'hidden' &&
        s.clipPath === 'inset(50%)') continue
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
        !s.renderChecks.issues.some((f) =>
          [
            'missing-image',
            'check-native-control-leak',
            'clipped-navigation',
          ].includes(f.name),
        ),
    ),
  }
}
module.exports = { renderChecks, web }
