const fs = require('node:fs')
const path = require('node:path')
const { png } = require('./files')

// Walk editable/ or product/ source files passively (no code execution).
function collectSourceFiles(dir, out = []) {
  if (!dir || !fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) collectSourceFiles(full, out)
    else if (/\.(html?|css|svg|m?js|jsx|tsx?)$/i.test(entry.name))
      out.push(full)
  }
  return out
}

// Deterministic static scan for display italics, demo/concept disclaimers, brand icon-stamping, split-hero boilerplate, and production stubs.
function scanSource(
  dir,
  brief = '',
  { production = false, archetype = '', brandMarkStyle = '', fixedMark = false } = {},
) {
  const files = collectSourceFiles(dir)
  const displayItalics = []
  const demoCopy = []
  const stubs = []
  const brandIconStamps = []
  const headingDots = []
  const decorativeArrows = []
  const splitHeroViolations = []
  const allowDemo =
    /\b(demo|prototype|concept|illustrative|mock|wireframe)\b|демо|прототип|концепт/i.test(
      brief || '',
    )
  const allowItalic = /\bitalic\b|курсив/i.test(brief || '')
  const checkBrand = !fixedMark && Boolean(brandMarkStyle)
  const forbidSplitHero = [
    'monumental-poster',
    'centered-stage',
    'direct-catalog-shelf',
    'full-bleed-immersion',
  ].includes(archetype)
  const demoPattern =
    /\b(concept\s+(?:shop|store|site|app|only)|illustrative\s+(?:assortment|prices|example|catalog|only)|(?:assortments?\s+and\s+)?prices\s+are\s+illustrative|for\s+demonstration|demo\s+only|prototype\s+only|lorem\s+ipsum|coming\s+soon|placeholder\s+(?:text|data|content)|mock\s+data|sample\s+only|not\s+a\s+real\s+(?:shop|store|product))\b/gi
  for (const file of files) {
    const rel = path.relative(dir, file)
    const raw = fs.readFileSync(file, 'utf8')
    const ext = path.extname(file).toLowerCase()
    if (!allowItalic) {
      if (ext === '.html' || ext === '.htm' || ext === '.jsx' || ext === '.tsx') {
        for (const [, , body] of raw.matchAll(/<(h[12])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
          const styled = body.match(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/i)
          const label = styled?.[2].replace(/<[^>]+>/g, '').trim()
          if (label) displayItalics.push(rel + ': italic inside heading "' + label.slice(0, 40) + '"')
        }
        for (const m of raw.matchAll(
          /<h[12]\b[^>]*style=["'][^"']*font-style\s*:\s*(?:italic|oblique)[^"']*["'][^>]*>/gi,
        ))
          displayItalics.push(rel + ': inline italic heading')
      }
      if (ext === '.css' || ext === '.html' || ext === '.htm') {
        for (const m of raw.matchAll(
          /(?:^|[},;\s])((?:h1|h2|\.(?:hero|display|headline|title|masthead)[^{}]*))\s*\{([^}]*)\}/gi,
        )) {
          if (/font-style\s*:\s*(?:italic|oblique)/i.test(m[2]))
            displayItalics.push(
              rel + ': CSS italic on ' + m[1].trim().slice(0, 40),
            )
        }
      }
      if (ext === '.svg') {
        for (const m of raw.matchAll(/<(?:text|tspan)\b([^>]*)>([^<]*)/gi)) {
          const attrs = m[1]
          const sizeM = /font-size\s*(?:=|:)\s*["']?(\d+(?:\.\d+)?)/i.exec(
            attrs,
          )
          const size = sizeM ? Number(sizeM[1]) : 0
          if (
            size >= 32 &&
            /font-style\s*(?:=|:)\s*["']?(?:italic|oblique)/i.test(attrs)
          )
            displayItalics.push(
              rel + ': SVG display italic "' + m[2].trim().slice(0, 40) + '"',
            )
        }
      }
    }
    if (/^\.(?:html?|jsx|tsx)$/i.test(ext)) {
      const markup = raw.replace(/<!--[\s\S]*?-->/g, '')
      // Only inspect identity containers. A navigation icon elsewhere is independent.
      if (checkBrand) {
        const brands = /<(a|div|span|h1|strong)\b[^>]*\b(?:class|className|id)=["'][^"']*\b(?:brand|logo|wordmark)\b[^"']*["'][^>]*>([\s\S]{1,3000}?)<\/\1>/gi
        const firstLink = /<header\b[^>]*>\s*<(a|span|strong)\b[^>]*>([\s\S]{1,1000}?)<\/\1>/gi
        for (const [, , body] of [...markup.matchAll(brands), ...markup.matchAll(firstLink)]) {
          const label = body.replace(/<svg\b[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim()
          if (label && /<(?:svg|img|picture|canvas)\b|<(?:i|span)\b[^>]*(?:icon|mark|symbol)/i.test(body))
            brandIconStamps.push(rel + ': separate icon beside brand name')
        }
      }
      for (const [, , body] of markup.matchAll(/<(h[12])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
        const label = body.replace(/<[^>]+>/g, '').trim()
        if (/(?:<[^>]+>\s*[.●•]\s*<\/[^>]+>|[.●•])\s*$/u.test(body) &&
            !/(?:\.\.\.|(?:\p{Lu}\.){2,}|\b(?:Inc|Ltd|Co|Dr|Mr|Jr)\.)$/u.test(label))
          headingDots.push(rel + ': remove decorative heading stop in ' + label.slice(0, 60))
      }
      const controls = /<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi
      for (const [, tag, attrs, body] of markup.matchAll(controls)) {
        if (tag.toLowerCase() === 'a' && !/\b(?:btn|button|cta|primary)\b/i.test(attrs)) continue
        if (/\b(?:next|prev|back|carousel|pagination|external)\b/i.test(attrs)) continue
        const caption = body.replace(/<[^>]+>/g, '').trim()
        if (!/[\p{L}\d]/u.test(caption)) continue
        if (/(?:[→↗➜➝⟶➞➔]|&(?:rarr|nearr|#8594|#8599|#x219[27]);)\s*$/iu.test(caption) ||
            /<(?:use|svg|img|i|span|ArrowRight|ArrowUpRight)\b[^>]*arrow|<Arrow(?:Right|UpRight)\b/i.test(body))
          decorativeArrows.push(rel + ': redundant action arrow on ' + caption.slice(0, 60))
      }
    }
    if (/\.(?:css|html?)$/.test(ext)) {
      for (const [, selector, content] of raw.matchAll(/(?:^|[}>])\s*([^{}<>]{1,240})::?after\s*\{[^{}]*?\bcontent\s*:\s*["']([^"']+)["']/gi)) {
        if (/\b(?:button|btn|primary|cta)\b/i.test(selector) && /^(?:[→↗➜⟶]|\\219[27])$/u.test(content.trim()))
          decorativeArrows.push(rel + ': CSS action arrow')
        if (/\b(?:h1|h2|headline)\b/i.test(selector) && /^[.●•]$/u.test(content.trim()))
          headingDots.push(rel + ': CSS heading stop')
      }
    }
    if (forbidSplitHero && (ext === '.css' || ext === '.html' || ext === '.htm')) {
      for (const m of raw.matchAll(
        /(?:^|[}>,;\s])(\.(?:hero|hero-grid|hero-inner|hero-wrap|hero-section|stage-hero)\s*)\s*\{([^}]*)\}/gi,
      )) {
        const decl = m[2]
        if (
          /grid-template-columns\s*:\s*[^;]*(?:(?:0?\.\d+|1(?:\.\d+)?)\s*fr\s+(?:0?\.\d+|1(?:\.\d+)?)\s*fr|minmax\([^)]+\)\s+minmax\([^)]+\)|\d+%\s+\d+%)/i.test(
            decl,
          )
        )
          splitHeroViolations.push(
            rel + ': 2-column split hero (' + m[1].trim() + ') contradicts assigned archetype ' + archetype,
          )
      }
    }
    if (!allowDemo) {
      for (const m of raw.matchAll(demoPattern))
        demoCopy.push(rel + ': "' + m[0] + '"')
    }
    if (production && /\.(html?|m?js|jsx|tsx?)$/i.test(file)) {
      if (/\b(?:window\.)?alert\s*\(/i.test(raw))
        stubs.push(rel + ': uses alert() instead of real UI feedback')
      if (/\/\/\s*(?:TODO|FIXME)\b/i.test(raw))
        stubs.push(rel + ': unresolved TODO/FIXME stub')
      if (/onclick\s*=\s*["']\s*["']/i.test(raw))
        stubs.push(rel + ': empty onclick handler')
    }
  }
  return {
    displayItalics: [...new Set(displayItalics)].slice(0, 8),
    demoCopy: [...new Set(demoCopy)].slice(0, 8),
    stubs: [...new Set(stubs)].slice(0, 8),
    headingDots: [...new Set(headingDots)].slice(0, 6),
    decorativeArrows: [...new Set(decorativeArrows)].slice(0, 6),
    brandIconStamps: [...new Set(brandIconStamps)].slice(0, 6),
    splitHeroViolations: [...new Set(splitHeroViolations)].slice(0, 6),
  }
}

// An advisory read of a static drawing. No SVG execution or external loads.
function inspect(file, source) {
  const { width, height, data } = png(file)
  let warm = 0,
    beige = 0,
    darkSlate = 0,
    purpleGlow = 0,
    cobaltBlue = 0,
    royalBlue = 0,
    acidLime = 0,
    lightCanvas = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 250) continue
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    const lum = r * 0.21 + g * 0.72 + b * 0.07
    if (lum >= 215) lightCanvas++
    if (lum < 48 && b >= r && b >= g - 4) darkSlate++
    if (b >= 110 && b > r * 1.65 && b > g * 1.25 && r < 95) cobaltBlue++
    if (b >= 145 && r < 65 && g < 95 && b > g * 2) royalBlue++
    if (g >= 185 && r >= 135 && b <= 135 && g > b + 70) acidLime++
    if (
      b >= 120 &&
      r >= 85 &&
      b > g + 28 &&
      r > g + 16 &&
      Math.max(r, g, b) - Math.min(r, g, b) >= 42
    )
      purpleGlow++
    if (
      data[i + 3] === 255 &&
      r >= 225 &&
      g >= 208 &&
      r >= g &&
      g > b &&
      r - b >= 10 &&
      r - b <= 47
    )
      warm++
    if (
      data[i + 3] === 255 &&
      r >= 230 &&
      r <= 250 &&
      g >= 220 &&
      g <= 248 &&
      b >= 210 &&
      b <= 245 &&
      r >= g &&
      g >= b &&
      r - b >= 3 &&
      r - b <= 38
    )
      beige++
  }
  const pixels = Math.max(1, width * height)
  const findings = []
  const report = (pattern, evidence) =>
    findings.push({
      pattern,
      evidence,
      guide: 'https://impeccable.style/slop/' + pattern + '/',
    })
  const warmFrac = warm / pixels
  const beigeFrac = beige / pixels
  const darkSlateFrac = darkSlate / pixels
  const purpleFrac = purpleGlow / pixels
  const cobaltFrac = cobaltBlue / pixels
  const limeFrac = acidLime / pixels
  const lightFrac = lightCanvas / pixels
  if (warmFrac > 0.28)
    report('cream-palette', { fraction: +warmFrac.toFixed(3) })
  else if (beigeFrac > 0.45)
    report('warm-beige-ground', { fraction: +beigeFrac.toFixed(3) })
  if (darkSlateFrac > 0.35 && purpleFrac > 0.04)
    report('purple-glow-slop', {
      darkSlate: +darkSlateFrac.toFixed(3),
      purpleGlow: +purpleFrac.toFixed(3),
    })
  if (cobaltFrac > 0.32 && limeFrac > 0.008)
    report('cobalt-lime-cliche', {
      cobaltBlue: +cobaltFrac.toFixed(3),
      acidLime: +limeFrac.toFixed(3),
    })
  // Single-hue accents also deserve a review, even on opposite grounds.
  if (darkSlateFrac > 0.55 && limeFrac > 0.004)
    findings.push({ pattern: 'dark-lime-accent', evidence: { darkSlateFrac, limeFrac } })
  const royalFrac = royalBlue / pixels
  if (lightFrac > 0.55 && royalFrac > 0.012)
    findings.push({ pattern: 'light-cobalt-accent', evidence: { lightFrac, royalFrac } })
  const rows = []
  if (source) {
    const svg = fs.readFileSync(source, 'utf8')
    // A non-executing reader for the presentation attributes used by drawing tools.
    const stack = [{}]
    const length = (value) => Number(String(value || '').replace(/px$/i, ''))
    for (const [, close, element, raw, text] of svg.matchAll(
      /<(\/?)(svg|g|text|tspan)\b([^>]*)>([^<]*)/gi,
    )) {
      if (close) {
        if (stack.length > 1) stack.pop()
        continue
      }
      const attrs = Object.fromEntries(
        Array.from(raw.matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/gs), (m) => [
          m[1],
          m[3],
        ]),
      )
      const a = { ...stack.at(-1) }
      for (const field of [
        'font-size',
        'font-style',
        'font-family',
        'letter-spacing',
      ])
        if (attrs[field]) a[field] = attrs[field]
      for (const decl of (attrs.style || '').split(';')) {
        const [key, value] = decl.split(':').map((x) => x.trim())
        if (
          value &&
          ['font-size', 'font-style', 'font-family', 'letter-spacing'].includes(
            key,
          )
        )
          a[key] = value
      }
      if (!raw.trimEnd().endsWith('/')) stack.push(a)
      const size = length(a['font-size'])
      if (!size || !text.trim() || !/^(text|tspan)$/i.test(element)) continue
      const serif =
        /(Georgia|Times|Garamond|Baskerville|Bodoni|Didot|Caslon|Playfair|Palatino|Spectral|(?:^|[\s,])serif\b)/i.test(
          a['font-family'] || '',
        )
      rows.push({
        label: text.trim().slice(0, 55),
        size,
        serif,
        tracking: length(a['letter-spacing']) / size,
        italic: /^(italic|oblique)/i.test(a['font-style'] || '') && serif,
      })
    }
    const flag = (key, fn, min = 1) => {
      const matches = rows.filter(fn)
      if (matches.length >= min) report(key, matches.slice(0, 6))
    }
    flag('italic-serif-display', (r) => r.size >= 48 && r.italic)
    flag('extreme-negative-tracking', (r) => r.tracking <= -0.045)
    flag(
      'numbered-section-labels',
      (r) => /^(?:0\d|I{1,3}|IV|VI{0,3})$/.test(r.label),
      2,
    )
    flag('tiny-text', (r) => r.size < 13)
  }
  // A dominant near-uniform warm or light paper color plus a persistent dark rail
  // and a low-detail canvas is more diagnostic than any one swatch.
  const background = warmFrac
  const defaultSerif = rows.some((r) => r.serif && r.size >= 36)
  let rail = 0,
    flat = 0,
    total = 0
  if ((background > 0.28 || lightFrac > 0.35) && width >= 320 && width > height) {
    const dark = (i) =>
      data[i + 3] === 255 &&
      data[i] * 0.21 + data[i + 1] * 0.72 + data[i + 2] * 0.07 < 95
    for (let x = Math.round(width * 0.08); x < width * 0.34; x++) {
      let split = 0
      for (let y = 0; y < height; y += 4) {
        const i = (y * width + x) * 4
        if (dark(i - 4) && !dark(i) && dark(y * width * 4 + 8)) split++
      }
      if (split >= Math.ceil(height / 4) * 0.72) {
        rail = x
        break
      }
    }
    for (let y = 1; y < height; y += 3) {
      for (let x = rail + 1; x < width; x += 3) {
        const i = (y * width + x) * 4
        const color = data.readUInt32BE(i)
        if (
          color === data.readUInt32BE(i - 4) &&
          color === data.readUInt32BE(i - 4 * width)
        )
          flat++
        total++
      }
    }
  }
  const flatFrac = total ? flat / total : 0
  const surface = require('./surface').measure({ width, height, data })
  const defaultCombination = Boolean(
    background > 0.28 &&
      rail &&
      flatFrac > 0.84 &&
      (defaultSerif || flatFrac > 0.91),
  )
  if (rail && !defaultCombination && flatFrac > 0.78)
    report('dark-sidebar-shell', {
      darkRailPixels: rail,
      flatNeighborFraction: +flatFrac.toFixed(3),
    })
  if (background > 0.28 && defaultSerif && !defaultCombination)
    report('serif-on-cream-stack', {
      warmFraction: +background.toFixed(3),
      displaySerif: true,
    })
  if (surface.flatFields && surface.even > 0.8)
    report('flat-clipart-dominance', {
      even: surface.even,
      solidColor: surface.solidColor,
      concentration: surface.concentration,
    })
  const slopSignals = [
    ...(defaultCombination ? ['cream-dark-rail-shell'] : []),
    ...findings.map((f) => f.pattern),
  ]
  const slopScore = {
    level:
      defaultCombination || slopSignals.length >= 2
        ? 'high-risk'
        : slopSignals.length === 1
          ? 'watch'
          : 'clean',
    signals: slopSignals,
  }
  return {
    ...(defaultCombination
      ? {
          defaultCombination: {
            darkRailPixels: rail,
            flatNeighborFraction: +flatFrac.toFixed(3),
            displaySerif: defaultSerif ? 'observed' : 'unknown',
            action:
              'Recompose around the actual object. Test a real subject crop, a different type scale and direct action without the rail. Inspect the result in both sizes.',
          },
        }
      : {}),
    width,
    height,
    surface,
    explicitTextRows: rows.length,
    findings,
    slopScore,
    limits:
      'Advisory only. PNG warm pixels include photographs. Optional SVG checks include inherited presentation attributes and inline styles in drawing units. Verify transforms, CSS, roles, outlines, layout, states and interaction independently.',
  }
}
module.exports = { inspect, scanSource }
