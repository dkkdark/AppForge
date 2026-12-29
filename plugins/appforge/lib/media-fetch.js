// Search and locally bundle real open-licensed photography (Openverse editorial
// photography + Wikimedia Commons) and check color-temperature cohesion across
// image sets so physical-world sites use unified studio light instead of
// clashing stock photos or AI image-gen.
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { assert, write, hash } = require('./files')

const UA = 'AppForgeStudio/3.0 (https://github.com/dkkdark/AppForge; open-media-client)'

function parseFlags(args) {
  const positional = []
  const flags = {}
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = args[i + 1]
      if (!next || next.startsWith('--')) {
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

function detectImage(buf) {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: '.jpg', mime: 'image/jpeg' }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: '.png', mime: 'image/png' }
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP')
    return { ext: '.webp', mime: 'image/webp' }
  return null
}

function matchesOrientation(w, h, orientation) {
  if (!orientation || orientation === 'any') return true
  if (orientation === 'landscape') return w >= h * 1.15
  if (orientation === 'portrait') return h >= w * 1.15
  if (orientation === 'square') return Math.max(w / h, h / w) <= 1.2
  return true
}

async function searchOpenverse(query, { limit = 10, minWidth = 900, orientation = 'any', fetcher = globalThis.fetch } = {}) {
  assert(query && String(query).trim(), 'Provide a search query for media-search')
  const aspectParam =
    orientation === 'landscape'
      ? '&aspect_ratio=wide'
      : orientation === 'portrait'
        ? '&aspect_ratio=tall'
        : orientation === 'square'
          ? '&aspect_ratio=square'
          : ''
  const url =
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}` +
    `&page_size=${Math.min(30, Number(limit) * 2 || 20)}&license_type=commercial,modification${aspectParam}`
  const res = await fetcher(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
  assert(res.ok, `Openverse search failed (${res.status})`)
  const data = await res.json()
  const results = []
  for (const item of data?.results || []) {
    const w = Number(item.width) || 0
    const h = Number(item.height) || 0
    if (w < minWidth || h < 500) continue
    if (!matchesOrientation(w, h, orientation)) continue
    if (!item.url || !/^https?:\/\//i.test(item.url)) continue
    results.push({
      source: 'openverse',
      title: String(item.title || item.id || 'Openverse photo').trim(),
      url: item.url,
      originalUrl: item.url,
      width: w,
      height: h,
      mime: item.filetype ? `image/${item.filetype === 'jpg' ? 'jpeg' : item.filetype}` : 'image/jpeg',
      license: [item.license, item.license_version].filter(Boolean).join(' ').toUpperCase() || 'CC',
      author: String(item.creator || 'Openverse contributor').trim(),
      descriptionUrl: item.foreign_landing_url || item.url,
    })
    if (results.length >= (Number(limit) || 10)) break
  }
  return { query, source: 'openverse', count: results.length, images: results }
}

async function searchWikimedia(query, { limit = 10, minWidth = 900, orientation = 'any', fetcher = globalThis.fetch } = {}) {
  assert(query && String(query).trim(), 'Provide a search query for media-search')
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6' +
    `&gsrsearch=${encodeURIComponent(query)}&gsrlimit=${Math.min(30, Number(limit) * 2 || 20)}` +
    '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1600'
  const res = await fetcher(url, { headers: { 'User-Agent': UA } })
  assert(res.ok, `Wikimedia Commons search failed (${res.status})`)
  const data = await res.json()
  const pages = Object.values(data?.query?.pages || {})
  const results = []
  for (const p of pages) {
    const info = p.imageinfo?.[0]
    if (!info) continue
    if (!/^image\/(jpeg|png|webp)$/i.test(info.mime || '')) continue
    if ((info.width || 0) < minWidth || (info.height || 0) < 500) continue
    if (!matchesOrientation(info.width, info.height, orientation)) continue
    const meta = info.extmetadata || {}
    const strip = (v) => String(v?.value || '').replace(/<[^>]+>/g, '').trim()
    results.push({
      source: 'wikimedia',
      title: p.title.replace(/^File:/, ''),
      url: info.thumburl || info.url,
      originalUrl: info.url,
      width: info.width,
      height: info.height,
      mime: info.mime,
      license: strip(meta.LicenseShortName) || 'Wikimedia Commons',
      author: strip(meta.Artist) || 'Wikimedia contributor',
      descriptionUrl: info.descriptionurl,
    })
    if (results.length >= (Number(limit) || 10)) break
  }
  return { query, source: 'wikimedia', count: results.length, images: results }
}

async function searchMedia(query, { source = 'all', limit = 10, minWidth = 900, orientation = 'any', fetcher = globalThis.fetch } = {}) {
  if (source === 'wikimedia') return searchWikimedia(query, { limit, minWidth, orientation, fetcher })
  if (source === 'openverse') return searchOpenverse(query, { limit, minWidth, orientation, fetcher })
  const combined = []
  const errors = []
  try {
    const ov = await searchOpenverse(query, { limit: Math.ceil(limit * 0.7), minWidth, orientation, fetcher })
    combined.push(...ov.images)
  } catch (e) {
    errors.push(e.message)
  }
  if (combined.length < limit) {
    try {
      const wm = await searchWikimedia(query, { limit: limit - combined.length, minWidth, orientation, fetcher })
      combined.push(...wm.images)
    } catch (e) {
      errors.push(e.message)
    }
  }
  assert(combined.length > 0 || errors.length === 0, errors.join('; '))
  return { query, source: 'all', count: combined.length, images: combined.slice(0, Number(limit) || 10) }
}

async function fetchMedia(url, outFile, { credit = '', license = '', sourcePage = '', fetcher = globalThis.fetch } = {}) {
  assert(url && /^https?:\/\//i.test(url), 'Provide an HTTP(S) image URL')
  assert(outFile && String(outFile).trim(), 'Provide an output file path')
  const res = await fetcher(url, { headers: { 'User-Agent': UA } })
  assert(res.ok, `Media download failed (${res.status}) for ${url}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const kind = detectImage(buf)
  assert(kind, 'Downloaded file is not a valid JPEG, PNG, or WebP photograph')
  assert(buf.length >= 4096, 'Downloaded image is suspiciously small (< 4 KB)')
  const absOut = path.resolve(outFile)
  fs.mkdirSync(path.dirname(absOut), { recursive: true })
  fs.writeFileSync(absOut, buf)

  const manifestPath = path.join(path.dirname(absOut), 'MEDIA_MANIFEST.json')
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : { media: [] }
  const name = path.basename(absOut)
  manifest.media = (manifest.media || []).filter((m) => m.file !== name)
  manifest.media.push({
    file: name,
    mime: kind.mime,
    bytes: buf.length,
    sha256: hash(buf),
    url,
    credit: credit || 'Authorized source',
    license: license || 'See source page',
    sourcePage: sourcePage || url,
    downloadedAt: new Date().toISOString(),
  })
  write(manifestPath, manifest)
  return { file: absOut, mime: kind.mime, bytes: buf.length, manifestFile: manifestPath }
}

function statsFromRgba(data, width, height) {
  const step = Math.max(1, Math.floor((width * height) / 4000))
  let rSum = 0,
    gSum = 0,
    bSum = 0,
    satSum = 0,
    count = 0
  for (let p = 0; p < width * height; p += step) {
    const i = p * 4
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2]
    rSum += r
    gSum += g
    bSum += b
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b)
    satSum += max === 0 ? 0 : (max - min) / max
    count++
  }
  const rAvg = rSum / Math.max(1, count)
  const gAvg = gSum / Math.max(1, count)
  const bAvg = bSum / Math.max(1, count)
  const luminance = (0.2126 * rAvg + 0.7152 * gAvg + 0.0722 * bAvg) / 255
  return {
    width,
    height,
    warmth: Number((rAvg - bAvg).toFixed(1)),
    luminance: Number(luminance.toFixed(3)),
    saturation: Number((satSum / Math.max(1, count)).toFixed(3)),
  }
}

// Measure color-temperature & luminance cohesion across a media folder or list
// of image files. Flags clashing stock sets (e.g. cold fluorescent gym beside
// warm tungsten room) and proposes a unifying CSS filter recipe.
async function analyzeCohesion(target) {
  const paths = Array.isArray(target)
    ? target.map((p) => path.resolve(p))
    : fs.statSync(target).isDirectory()
      ? fs
          .readdirSync(target)
          .filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
          .map((f) => path.join(path.resolve(target), f))
      : [path.resolve(target)]
  assert(paths.length > 0, 'Provide at least one PNG, JPEG, or WebP file to analyze')

  const items = []
  const needBrowser = []
  for (const file of paths) {
    const buf = fs.readFileSync(file)
    const kind = detectImage(buf)
    if (!kind) continue
    if (kind.ext === '.png') {
      const img = PNG.sync.read(buf)
      items.push({ file: path.basename(file), ...statsFromRgba(img.data, img.width, img.height) })
    } else {
      needBrowser.push({ file, mime: kind.mime, base64: buf.toString('base64') })
    }
  }

  if (needBrowser.length) {
    const { launch } = require('./probe')
    const browser = await launch()
    try {
      const page = await browser.newPage()
      for (const entry of needBrowser) {
        const res = await page.evaluate(async ({ dataUrl }) => {
          const img = new Image()
          img.src = dataUrl
          await img.decode()
          const w = Math.min(240, img.naturalWidth)
          const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w))
          const c = document.createElement('canvas')
          c.width = w
          c.height = h
          const ctx = c.getContext('2d')
          ctx.drawImage(img, 0, 0, w, h)
          const d = ctx.getImageData(0, 0, w, h).data
          let r = 0,
            g = 0,
            b = 0,
            sat = 0
          const n = w * h
          for (let i = 0; i < d.length; i += 4) {
            r += d[i]
            g += d[i + 1]
            b += d[i + 2]
            const mx = Math.max(d[i], d[i + 1], d[i + 2])
            const mn = Math.min(d[i], d[i + 1], d[i + 2])
            sat += mx ? (mx - mn) / mx : 0
          }
          const ra = r / n,
            ga = g / n,
            ba = b / n
          return {
            width: img.naturalWidth,
            height: img.naturalHeight,
            warmth: Number((ra - ba).toFixed(1)),
            luminance: Number(((0.2126 * ra + 0.7152 * ga + 0.0722 * ba) / 255).toFixed(3)),
            saturation: Number((sat / n).toFixed(3)),
          }
        }, { dataUrl: `data:${entry.mime};base64,${entry.base64}` })
        items.push({ file: path.basename(entry.file), ...res })
      }
    } finally {
      await browser.close()
    }
  }

  const warmths = items.map((i) => i.warmth)
  const lums = items.map((i) => i.luminance)
  const warmthSpread = items.length > 1 ? Number((Math.max(...warmths) - Math.min(...warmths)).toFixed(1)) : 0
  const luminanceSpread = items.length > 1 ? Number((Math.max(...lums) - Math.min(...lums)).toFixed(3)) : 0
  const cohesive = warmthSpread <= 22 && luminanceSpread <= 0.30
  const avgWarmth = warmths.reduce((a, b) => a + b, 0) / Math.max(1, warmths.length)
  const suggestedGrade = cohesive
    ? 'contrast(1.02) saturate(0.96)'
    : avgWarmth > 8
      ? 'contrast(1.04) saturate(0.86) sepia(0.08)'
      : 'contrast(1.04) saturate(0.84) hue-rotate(-4deg)'

  return {
    count: items.length,
    cohesive,
    warmthSpread,
    luminanceSpread,
    suggestedGrade,
    note: cohesive
      ? 'Media set shares coherent color temperature and exposure.'
      : 'Color temperature or exposure clashes across images — apply a unified CSS/Canvas grade or replace mismatched frames.',
    items,
  }
}

async function cli(cmd, args) {
  const { positional, flags } = parseFlags(args)
  if (cmd === 'media-search') {
    return searchMedia(positional.join(' '), {
      source: flags.source || 'all',
      limit: flags.limit || 10,
      minWidth: Number(flags['min-width']) || 900,
      orientation: flags.orientation || 'any',
    })
  }
  if (cmd === 'media-fetch') {
    const [url, outFile] = positional
    return fetchMedia(url, outFile || flags.out, {
      credit: flags.credit || '',
      license: flags.license || '',
      sourcePage: flags.source || '',
    })
  }
  if (cmd === 'media-grade') {
    return analyzeCohesion(positional.length > 1 ? positional : positional[0])
  }
  throw Error('Unknown media command: ' + cmd)
}

module.exports = { searchWikimedia, searchOpenverse, searchMedia, fetchMedia, analyzeCohesion, detectImage, cli }
