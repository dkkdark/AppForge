// Discover, download, verify and bundle open-source webfonts locally from:
//   1. Live Google Fonts catalogue with optional narrower discovery via --niche
//   2. Curated independent open-source foundries (Velvetyne, Fontshare, Uncut,
//      Collletttivo, Open Foundry, Paratype/Type.today open releases)
//   3. Direct HTTP(S) .woff2/.ttf URLs (`--url`) for any open foundry release
// Final builds remain 100% offline-reproducible with rendered Playwright specimens.
const fs = require('node:fs')
const path = require('node:path')
const { assert, write, hash } = require('./files')

const CHROME_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

// Legacy exclusion list retained for deliberate --niche searches only.
const CLICHE_FONTS = new Set([
  'inter',
  'roboto',
  'open sans',
  'lato',
  'montserrat',
  'poppins',
  'playfair display',
  'cormorant garamond',
  'lora',
  'ibm plex mono',
  'space grotesk',
  'dm sans',
  'plus jakarta sans',
  'onest',
  'wix madefor display',
  'golos text',
  'merriweather',
  'nunito',
  'raleway',
])

// Independent open-source foundries & non-mainstream open type directories
// (downloadable via `font-fetch --url <direct .woff2/.ttf>`).
const INDIE_FOUNDRIES = [
  { foundry: 'Velvetyne Type Foundry', url: 'https://velvetyne.fr/', license: 'OFL / Open', scripts: ['latin', 'cyrillic (select)'], note: 'Avant-garde French libre display & editorial faces (e.g. Karrik, Gulax, Le Murmure, Pilowlava)' },
  { foundry: 'Fontshare (Indian Type Foundry)', url: 'https://www.fontshare.com/', license: 'ITF Free Font License', scripts: ['latin', 'cyrillic (select)'], note: 'High-craft contemporary grotesques & editorial serifs (Satoshi, Cabinet Grotesk, General Sans, Boska, Zodiak, Clash Display)' },
  { foundry: 'Uncut.wtf', url: 'https://uncut.wtf/', license: 'OFL / MIT', scripts: ['latin', 'cyrillic (select)'], note: 'Curated contemporary open-source neo-grotesques, industrial monos & display cuts' },
  { foundry: 'Collletttivo', url: 'https://www.collletttivo.it/', license: 'OFL', scripts: ['latin', 'cyrillic (select)'], note: 'Italian independent open-source foundry (Ortica, Mazius, Ribes, Mattone)' },
  { foundry: 'Open Foundry', url: 'https://open-foundry.com/', license: 'OFL', scripts: ['latin', 'cyrillic (select)'], note: 'Hand-picked contemporary open-source display & text families' },
  { foundry: 'TypeType / Paratype Open (GitHub OFL)', url: 'https://github.com/google/fonts', license: 'OFL', scripts: ['cyrillic', 'latin'], note: 'Extended Cyrillic open families including lesser-known cuts (Golos UI, Commissioner, Podkova, Bellota Text, Cormorant Infant, Spectral, Rubik, Sofia Sans Condensed, Jura, Kelly Slab, Neucha, Arsenal, Ysabeau, Bad Script, Russo One, Cuprum, Jost, Bitter, Literata, Oranienbaum, Forum, Prata, El Messiri)' },
]

// Offline search hints. Confirm actual scripts and weights on the supplied or fetched files.
const CATALOG = [
  { family: 'Ysabeau', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '200..900', vibe: 'garamond-inspired humanist sans crisp architectural' },
  { family: 'Commissioner', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '200..900', vibe: 'variable humanist grotesque clean swiss neutral' },
  { family: 'Arsenal', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '400;700', vibe: 'sharp refined ukrainian/cyrillic humanist editorial' },
  { family: 'Spectral', category: 'serif', scripts: ['latin', 'cyrillic'], weights: '300;400;500;600;700', vibe: 'production-type french editorial screen serif crisp' },
  { family: 'Oranienbaum', category: 'serif', scripts: ['latin', 'cyrillic'], weights: '400', vibe: 'sharp modern antiqua architectural gallery' },
  { family: 'Podkova', category: 'serif', scripts: ['latin', 'cyrillic'], weights: '400..800', vibe: 'warm slab technical editorial tactile' },
  { family: 'Forum', category: 'serif', scripts: ['latin', 'cyrillic'], weights: '400', vibe: 'classical roman architectural quiet' },
  { family: 'Prata', category: 'serif', scripts: ['latin', 'cyrillic'], weights: '400', vibe: 'sharp didone display minimal' },
  { family: 'Literata', category: 'serif', scripts: ['latin', 'cyrillic'], weights: '300..800', vibe: 'optical reading editorial contemporary' },
  { family: 'Bitter', category: 'serif', scripts: ['latin', 'cyrillic'], weights: '300..800', vibe: 'contemporary slab utilitarian craft' },
  { family: 'Tenor Sans', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '400', vibe: 'quiet minimalist architectural sans' },
  { family: 'Sofia Sans', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '200..900', vibe: 'european technical grotesque clean' },
  { family: 'Sofia Sans Condensed', category: 'display', scripts: ['latin', 'cyrillic'], weights: '300..800', vibe: 'condensed industrial poster swiss' },
  { family: 'Cuprum', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '400..700', vibe: 'narrow modernist technical grotesque' },
  { family: 'Jura', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '300..700', vibe: 'precision industrial technical instrument' },
  { family: 'Jost', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '200..900', vibe: 'bauhaus geometric swiss utilitarian' },
  { family: 'Geologica', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '200..900', vibe: 'clean geometric studio sans' },
  { family: 'Manrope', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '200..800', vibe: 'precision geometric modern ui' },
  { family: 'Inter Tight', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '300..900', vibe: 'tight swiss display neo-grotesque' },
  { family: 'Unbounded', category: 'display', scripts: ['latin', 'cyrillic'], weights: '200..900', vibe: 'wide geometric expressive modern' },
  { family: 'Tektur', category: 'display', scripts: ['latin', 'cyrillic'], weights: '400..900', vibe: 'angular industrial hardware kinetic' },
  { family: 'Alumni Sans', category: 'display', scripts: ['latin', 'cyrillic'], weights: '200..900', vibe: 'tall condensed poster editorial' },
  { family: 'Dela Gothic One', category: 'display', scripts: ['latin', 'cyrillic'], weights: '400', vibe: 'heavy brutalist poster' },
  { family: 'Yeseva One', category: 'display', scripts: ['latin', 'cyrillic'], weights: '400', vibe: 'sculptural serif characterful' },
  { family: 'Poiret One', category: 'display', scripts: ['latin', 'cyrillic'], weights: '400', vibe: 'slender geometric art-deco' },
  { family: 'Azeret Mono', category: 'mono', scripts: ['latin', 'cyrillic'], weights: '300..700', vibe: 'contemporary neo-grotesque monospace swiss' },
  { family: 'Martian Mono', category: 'mono', scripts: ['latin', 'cyrillic'], weights: '300..800', vibe: 'expressive russian-designed crisp monospace' },
  { family: 'Spline Sans Mono', category: 'mono', scripts: ['latin'], weights: '300..700', vibe: 'modern industrial hardware monospace' },
  { family: 'JetBrains Mono', category: 'mono', scripts: ['latin', 'cyrillic'], weights: '300..800', vibe: 'clean developer tabular monospace' },
  { family: 'PT Mono', category: 'mono', scripts: ['latin', 'cyrillic'], weights: '400', vibe: 'archival specimen monospace' },
  { family: 'Instrument Serif', category: 'serif', scripts: ['latin'], weights: '400', vibe: 'condensed contemporary editorial' },
  { family: 'Fraunces', category: 'serif', scripts: ['latin'], weights: '300..900', vibe: 'soft optical expressive' },
  { family: 'Syne', category: 'display', scripts: ['latin'], weights: '400..800', vibe: 'avant-garde art studio wide' },
  { family: 'Bricolage Grotesque', category: 'display', scripts: ['latin'], weights: '300..800', vibe: 'expressive neo-grotesque studio' },
  { family: 'Newsreader', category: 'serif', scripts: ['latin'], weights: '300..800', vibe: 'optical journalism refined' },
  // https://github.com/google/fonts/tree/main/ofl — each family's METADATA.pb
  { family: 'Inter', category: 'sans', scripts: ['latin', 'cyrillic', 'greek'], weights: '100..900', vibe: 'interface ui optical' },
  { family: 'Golos Text', category: 'sans', scripts: ['latin', 'cyrillic'], weights: '400..900', vibe: 'reading interface ui' },
  { family: 'Cormorant Garamond', category: 'serif', scripts: ['latin', 'cyrillic', 'vietnamese'], weights: '300..700', vibe: 'editorial display' },
  { family: 'DM Sans', category: 'sans', scripts: ['latin'], weights: '100..1000', vibe: 'optical interface ui' },
  { family: 'Source Serif 4', category: 'serif', scripts: ['latin', 'cyrillic', 'greek', 'vietnamese'], weights: '200..900', vibe: 'optical editorial reading' },
  { family: 'Barlow Semi Condensed', category: 'sans', scripts: ['latin', 'vietnamese'], weights: '100;200;300;400;500;600;700;800;900', vibe: 'condensed compact' },
]

function slugify(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'font'
}

function parseFlags(args) {
  const positional = []
  const flags = {}
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = args[i + 1]
      if (!next || next.startsWith('--') || ['niche','include-cliches','fresh','foundries','offline','no-specimen'].includes(key)) {
        flags[key] = true
      } else {
        flags[key] = next
        i++
      }
    } else {
      positional.push(a)
    }
  }
  return { positional, flags }
}

function mapCategory(gfCat) {
  const c = String(gfCat || '').toLowerCase()
  if (c.includes('monospace') || c === 'mono') return 'mono'
  if (c.includes('sans')) return 'sans'
  if (c.includes('serif')) return 'serif'
  if (c.includes('display') || c.includes('handwriting')) return 'display'
  return c || 'sans'
}

async function fetchLiveGoogleMetadata(fetcher = globalThis.fetch) {
  const res = await fetcher('https://fonts.google.com/metadata/fonts', {
    headers: { 'User-Agent': CHROME_UA },
  })
  if (!res.ok) return null
  const raw = await res.text()
  const cleaned = raw.replace(/^\)\]\}'\s*/, '')
  const parsed = JSON.parse(cleaned)
  if (!Array.isArray(parsed?.familyMetadataList)) return null
  return parsed.familyMetadataList.map((f) => {
    const wghtAxis = (f.axes || []).find((a) => a.tag === 'wght')
    const weightKeys = Object.keys(f.fonts || {})
      .filter((k) => /^\d+$/.test(k))
      .sort((a, b) => Number(a) - Number(b))
    const weights = wghtAxis
      ? `${Math.round(wghtAxis.min)}..${Math.round(wghtAxis.max)}`
      : weightKeys.join(';') || '400'
    return {
      family: f.family,
      category: mapCategory(f.category),
      scripts: f.subsets || [],
      weights,
      designers: f.designers || [],
      dateAdded: f.dateAdded || '',
      popularity: f.popularity || 9999,
      variable: Boolean(wghtAxis),
      vibe: `${f.category || ''} ${(f.classifications || []).join(' ')} ${(f.designers || []).join(' ')}`.trim().toLowerCase(),
    }
  })
}

async function search({
  query = '',
  script = '',
  category = '',
  limit = 16,
  includeCliches = true,
  fresh = false,
  offline = false,
  foundries = false,
  fetcher = globalThis.fetch,
} = {}) {
  if (foundries) {
    return {
      mode: 'indie-foundries',
      count: INDIE_FOUNDRIES.length,
      foundries: INDIE_FOUNDRIES,
      note: 'Bundle any direct open-licensed .woff2/.ttf URL via `forge.js font-fetch --url <URL> --family <Name> <outDir>`.',
    }
  }
  const q = String(query || '').trim().toLowerCase()
  const sc = String(script || '').trim().toLowerCase()
  const cat = String(category || '').trim().toLowerCase()
  const tokens = q ? q.split(/\s+/).filter(Boolean) : []

  let pool = null
  let sourceMode = 'offline-curated'
  if (!offline && typeof fetcher === 'function') {
    try {
      pool = await fetchLiveGoogleMetadata(fetcher)
      if (pool?.length) sourceMode = 'live-google-fonts-catalog'
      else pool = null
    } catch {
      pool = null
    }
  }
  if (!pool) pool = CATALOG

  const explicitNameMatch = (fam) => q && fam.toLowerCase().includes(q)
  let matches = pool.filter((f) => {
    if (sc && !f.scripts.includes(sc)) return false
    if (cat && f.category !== cat) return false
    if (!includeCliches && !explicitNameMatch(f.family) && CLICHE_FONTS.has(f.family.toLowerCase())) {
      return false
    }
    if (!tokens.length) return true
    const hay = `${f.family} ${f.category} ${f.vibe || ''} ${f.scripts.join(' ')}`.toLowerCase()
    return tokens.every((t) => hay.includes(t))
  })

  // Exact family before similar names or keywords. Popularity is not a fit metric.
  const fit = (f) => !q ? 0 : f.family.toLowerCase() === q ? 0 : explicitNameMatch(f.family) ? 1 : 2
  matches.sort((a, b) => {
    const order = fit(a) - fit(b)
    if (order || !fresh) return order
    return String(b.dateAdded || '').localeCompare(String(a.dateAdded || ''))
  })

  const sliced = matches.slice(0, Number(limit) || 16)
  return {
    source: sourceMode,
    totalMatching: matches.length,
    query: query || null,
    script: script || null,
    category: category || null,
    clichesFiltered: !includeCliches,
    count: sliced.length,
    fonts: sliced,
    indieFoundriesHint: 'Run `forge.js font-search --foundries` for independent open foundries (Velvetyne, Fontshare, Uncut, Collletttivo, Open Foundry).',
  }
}

function buildGoogleCssUrl(family, { weights = '400;500;600;700', italic = false, baseUrl = 'https://fonts.googleapis.com/css2' } = {}) {
  const cleanFamily = String(family || '').trim()
  assert(cleanFamily, 'Provide a font family name')
  const spec = String(weights || '400;500;600;700').trim()
  const isRange = /^\d+\.\.\d+$/.test(spec)
  let axis
  if (italic) {
    if (isRange) {
      axis = `ital,wght@0,${spec};1,${spec}`
    } else {
      const list = spec.split(/[;,]/).map((s) => s.trim()).filter(Boolean)
      axis = 'ital,wght@' + [...list.map((w) => `0,${w}`), ...list.map((w) => `1,${w}`)].join(';')
    }
  } else {
    axis = isRange
      ? `wght@${spec}`
      : `wght@${spec.split(/[;,]/).map((s) => s.trim()).filter(Boolean).join(';')}`
  }
  const encoded = encodeURIComponent(cleanFamily).replace(/%20/g, '+')
  return `${baseUrl}?family=${encoded}:${axis}&display=swap`
}

function parseFontFaceBlocks(cssText) {
  const blocks = []
  const re = /(?:\/\*\s*([^*]+?)\s*\*\/\s*)?@font-face\s*\{([\s\S]*?)\}/g
  let m
  while ((m = re.exec(cssText))) {
    const subset = (m[1] || 'default').trim().toLowerCase()
    const body = m[2]
    const urlMatch = body.match(/url\(([^)]+)\)/)
    const weightMatch = body.match(/font-weight:\s*([^;]+);/)
    const styleMatch = body.match(/font-style:\s*([^;]+);/)
    if (!urlMatch) continue
    const rawUrl = urlMatch[1].trim().replace(/^['"]|['"]$/g, '')
    blocks.push({
      subset,
      rawUrl,
      weight: weightMatch ? weightMatch[1].trim() : '400',
      style: styleMatch ? styleMatch[1].trim() : 'normal',
      fullMatch: m[0],
      body,
    })
  }
  return blocks
}

function detectFormat(buf, urlPath = '') {
  if (buf.length >= 4) {
    const sig = buf.subarray(0, 4).toString('ascii')
    if (sig === 'wOF2') return { ext: '.woff2', format: 'woff2' }
    if (sig === 'wOFF') return { ext: '.woff', format: 'woff' }
    if (sig === 'OTTO') return { ext: '.otf', format: 'opentype' }
    if (buf[0] === 0 && buf[1] === 1 && buf[2] === 0 && buf[3] === 0)
      return { ext: '.ttf', format: 'truetype' }
  }
  const ext = path.extname(urlPath).toLowerCase()
  if (ext === '.woff2') return { ext: '.woff2', format: 'woff2' }
  if (ext === '.woff') return { ext: '.woff', format: 'woff' }
  if (ext === '.otf') return { ext: '.otf', format: 'opentype' }
  if (ext === '.ttf') return { ext: '.ttf', format: 'truetype' }
  throw Error('Downloaded file is not a valid font binary (.woff2/.woff/.ttf/.otf)')
}

async function renderSpecimen(outDir, family, { sample, script, slug } = {}) {
  const { launch } = require('./probe')
  const { inside, files } = require('./files')
  const origin = 'https://fonts.invalid/'
  const sampleText =
    sample ||
    (String(script || '').toLowerCase() === 'cyrillic'
      ? 'Съешь же ещё этих мягких французских булок · 2 500 ₽ · 14:30'
      : 'The quick brown fox jumps over 12 lazy dogs · $2,500 · 14:30')
  const specimenHtml = `<!doctype html><html lang="${String(script || '').toLowerCase() === 'cyrillic' ? 'ru' : 'en'}"><meta charset="utf-8">
<link rel="stylesheet" href="fonts.css">
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 40px 48px; background: #ffffff; color: #161616; font-family: "${family}", serif; }
  .meta { font: 500 13px/1.4 ui-monospace, monospace; color: #5b5b5b; margin-bottom: 20px; }
  .display { font-size: 68px; line-height: 1.04; letter-spacing: -0.03em; margin: 0 0 20px; }
  .sub { font-size: 30px; line-height: 1.25; margin: 0 0 18px; }
  .body { font-size: 18px; line-height: 1.55; max-width: 68ch; margin: 0 0 16px; }
  .nums { font-size: 24px; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; margin: 0; }
</style>
<div class="meta">${family} · local bundled specimen</div>
<h1 class="display">${sampleText.split('·')[0].trim()}</h1>
<p class="sub">${sampleText}</p>
<p class="body">${sampleText}. Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Oo Pp Qq Rr Ss Tt Uu Vv Ww Xx Yy Zz · Аа Бб Вв Гг Дд Ее Ёё Жж Зз Ии Йй Кк Лл Мм Нн Оо Пп Рр Сс Тт Уу Фф Хх Цц Чч Шш Щщ Ъъ Ыы Ьь Ээ Юю Яя</p>
<p class="nums">0123456789 · 45 мин · 2 500 ₽ · €190 · $49.00</p>
</html>`
  const htmlName = `specimen-${slug}.html`
  const pngName = `specimen-${slug}.png`
  fs.writeFileSync(path.join(outDir, htmlName), specimenHtml)
  const manifest = files(outDir)
  const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' }
  const browser = await launch()
  try {
    const context = await browser.newContext({ viewport: { width: 1120, height: 640 }, serviceWorkers: 'block' })
    await context.route('**/*', (route) => {
      try {
        const u = new URL(route.request().url())
        const rel = decodeURIComponent(u.pathname.slice(1))
        if (u.origin + '/' === origin && Object.hasOwn(manifest, rel)) {
          return route.fulfill({ path: inside(outDir, rel), contentType: mime[path.extname(rel)] || 'application/octet-stream' })
        }
      } catch {}
      return route.abort()
    })
    const page = await context.newPage()
    await page.goto(origin + htmlName, { waitUntil: 'domcontentloaded', timeout: 15000 })
    await page.evaluate(() => document.fonts.ready)
    const fontStatus = await page.evaluate((fam) => {
      const faces = [...document.fonts].map((f) => ({ family: f.family.replace(/^["']|["']$/g, ''), weight: f.weight, style: f.style, status: f.status }))
      return {
        total: faces.length,
        loaded: faces.filter((f) => f.status === 'loaded').length,
        errors: faces.filter((f) => f.status === 'error').length,
        matchedLoaded: faces.filter((f) => f.family.toLowerCase() === fam.toLowerCase() && f.status === 'loaded').length,
      }
    }, family)
    const pngPath = path.join(outDir, pngName)
    await page.screenshot({ path: pngPath, fullPage: true })
    await context.close()
    fs.unlinkSync(path.join(outDir, htmlName))
    assert(fontStatus.errors === 0 && fontStatus.matchedLoaded > 0, `Downloaded font "${family}" failed to load in browser specimen (${JSON.stringify(fontStatus)})`)
    return { specimen: pngPath, fontStatus }
  } finally {
    await browser.close()
  }
}

async function fetchFont(family, outDir, options = {}) {
  const {
    weights = '400;500;600;700',
    italic = false,
    script = '',
    url = '',
    style = 'normal',
    sample = '',
    noSpecimen = false,
    baseUrl = 'https://fonts.googleapis.com/css2',
    fetcher = globalThis.fetch,
  } = options
  assert(typeof fetcher === 'function', 'Fetch API unavailable in this Node runtime')
  assert(outDir && String(outDir).trim(), 'Provide an output directory for downloaded fonts')
  const absOut = path.resolve(outDir)
  fs.mkdirSync(absOut, { recursive: true })
  const slug = slugify(family)
  const downloaded = []
  let cssBlocks = []
  let sourceUrl = ''
  let scriptsFound = new Set()

  if (url) {
    assert(family && String(family).trim(), 'Provide --family when fetching from --url')
    assert(/^https?:\/\//i.test(url), 'Use an HTTP(S) font URL')
    sourceUrl = url
    const res = await fetcher(url, { headers: { 'User-Agent': CHROME_UA } })
    assert(res.ok, `Font download failed (${res.status}) for ${url}`)
    const buf = Buffer.from(await res.arrayBuffer())
    const { ext, format } = detectFormat(buf, new URL(url).pathname)
    const file = `${slug}-${String(weights).replace(/[^0-9a-z]+/gi, '_')}-${style}${ext}`
    fs.writeFileSync(path.join(absOut, file), buf)
    downloaded.push({ file, subset: script || 'direct', weight: String(weights), style, bytes: buf.length, sha256: hash(buf) })
    if (script) scriptsFound.add(script.toLowerCase())
    cssBlocks.push(
      `/* ${family} (${script || 'direct'}) */\n@font-face {\n  font-family: '${family}';\n  font-style: ${style};\n  font-weight: ${weights};\n  font-display: swap;\n  src: url('./${file}') format('${format}');\n}`,
    )
  } else {
    assert(family && String(family).trim(), 'Provide a font family name')
    sourceUrl = buildGoogleCssUrl(family, { weights, italic, baseUrl })
    const cssRes = await fetcher(sourceUrl, { headers: { 'User-Agent': CHROME_UA } })
    assert(cssRes.ok, `Google Fonts lookup failed (${cssRes.status}) for "${family}". Check exact family spelling or use \`forge.js font-search\`.`)
    const cssText = await cssRes.text()
    const blocks = parseFontFaceBlocks(cssText)
    assert(blocks.length > 0, `No @font-face rules returned for "${family}"`)
    for (const b of blocks) scriptsFound.add(b.subset)
    if (script) {
      const req = script.toLowerCase()
      const hasScript = blocks.some((b) => b.subset === req || b.subset.startsWith(req + '-'))
      assert(
        hasScript,
        `Font "${family}" does not provide required script "${script}" (available subsets: ${[...scriptsFound].join(', ')}). Pick a font supporting ${script} via \`forge.js font-search --script ${script}\`.`,
      )
    }
    const urlToLocal = new Map()
    let idx = 0
    for (const b of blocks) {
      let localFile = urlToLocal.get(b.rawUrl)
      if (!localFile) {
        const fontRes = await fetcher(b.rawUrl, { headers: { 'User-Agent': CHROME_UA } })
        assert(fontRes.ok, `Failed downloading font binary (${fontRes.status}): ${b.rawUrl}`)
        const buf = Buffer.from(await fontRes.arrayBuffer())
        const { ext } = detectFormat(buf, new URL(b.rawUrl).pathname)
        localFile = `${slug}-${++idx}-${b.subset.replace(/[^a-z0-9]+/g, '')}${ext}`
        fs.writeFileSync(path.join(absOut, localFile), buf)
        urlToLocal.set(b.rawUrl, localFile)
        downloaded.push({ file: localFile, subset: b.subset, weight: b.weight, style: b.style, bytes: buf.length, sha256: hash(buf) })
      }
      const rewritten = b.fullMatch.replace(b.rawUrl, `./${localFile}`)
      cssBlocks.push(rewritten)
    }
  }

  const cssPath = path.join(absOut, 'fonts.css')
  const markerStart = `/* === font-fetch:${slug} === */`
  const markerEnd = `/* === /font-fetch:${slug} === */`
  const blockText = `${markerStart}\n${cssBlocks.join('\n')}\n${markerEnd}\n`
  let existingCss = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : ''
  const replaceRe = new RegExp(`\\/\\* === font-fetch:${slug} === \\*\\/[\\s\\S]*?\\/\\* === \\/font-fetch:${slug} === \\*\\/\\n?`, 'g')
  existingCss = existingCss.replace(replaceRe, '')
  fs.writeFileSync(cssPath, existingCss + blockText)

  const manifestPath = path.join(absOut, 'FONT_MANIFEST.json')
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { fonts: [] }
  manifest.fonts = (manifest.fonts || []).filter((f) => f.slug !== slug)
  manifest.fonts.push({
    family,
    slug,
    source: url ? 'direct-url' : 'google-fonts',
    sourceUrl,
    weights: String(weights),
    italic: Boolean(italic),
    scripts: [...scriptsFound],
    files: downloaded,
    downloadedAt: new Date().toISOString(),
  })
  write(manifestPath, manifest)

  let specimenInfo = null
  if (!noSpecimen) {
    specimenInfo = await renderSpecimen(absOut, family, { sample, script, slug })
  }

  return {
    family,
    slug,
    outDir: absOut,
    cssFile: cssPath,
    manifestFile: manifestPath,
    scripts: [...scriptsFound],
    filesCount: downloaded.length,
    totalBytes: downloaded.reduce((a, b) => a + b.bytes, 0),
    ...(specimenInfo ? { specimen: specimenInfo.specimen, fontStatus: specimenInfo.fontStatus } : {}),
  }
}

async function cli(cmd, args) {
  const { positional, flags } = parseFlags(args)
  if (cmd === 'font-search') {
    return search({
      query: positional.join(' '),
      script: flags.script || '',
      category: flags.category || '',
      limit: flags.limit || 16,
      includeCliches: !flags.niche || Boolean(flags['include-cliches']),
      fresh: Boolean(flags.fresh),
      offline: Boolean(flags.offline),
      foundries: Boolean(flags.foundries),
    })
  }
  if (cmd === 'font-fetch') {
    if (flags.url) {
      const outDir = positional[0] || flags.out
      return fetchFont(flags.family, outDir, {
        url: flags.url,
        weights: flags.weights || flags.weight || '400',
        style: flags.style || 'normal',
        script: flags.script || '',
        sample: flags.sample || '',
        noSpecimen: Boolean(flags['no-specimen']),
      })
    }
    const [family, outDir] = positional
    return fetchFont(family, outDir || flags.out, {
      weights: flags.weights || '400;500;600;700',
      italic: Boolean(flags.italic),
      script: flags.script || '',
      sample: flags.sample || '',
      noSpecimen: Boolean(flags['no-specimen']),
    })
  }
  throw Error('Unknown font command: ' + cmd)
}

module.exports = { CATALOG, CLICHE_FONTS, INDIE_FOUNDRIES, search, buildGoogleCssUrl, parseFontFaceBlocks, fetchFont, cli }
