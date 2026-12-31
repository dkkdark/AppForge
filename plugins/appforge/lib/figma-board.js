// Produce a single local document for the optional html_to_figma connector.
// This does not execute the author's code, contact Figma or grant upload rights.
const fs = require('node:fs')
const path = require('node:path')
const { parse, serialize } = require('parse5')
const postcss = require('postcss')
const { assert, inside, read, png, files } = require('./files')
const { PNG } = require('pngjs')
const types = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.otf': 'font/otf',
  '.ttf': 'font/ttf',
}
function prepare(s, label, out, surface = 'board', fresh) {
  const key = String(label).toUpperCase()
  const slot = s.brandComparison?.map[key]
  assert(
    s.artDirection &&
      slot &&
      (s.stage === 'choice-kit' || (s.selectedBrand && s.selectedBrand.digest === s.brands[slot].digest)),
    'Choose a reviewed sheet or the approved identity',
  )
  const board = s.brands[slot]
  assert(
    surface === 'board' || (surface === 'uses' && board.uses),
    'Choose board or its separate uses surface',
  )
  const attribute = surface === 'uses' ? 'data-uses' : 'data-sheet'
  const root = board.editable
  const entry = board.artwork.entry
  assert(/\.html?$/i.test(entry), 'For native or vector work, use the editable source directly')
  const file = path.join(fs.realpathSync(path.dirname(path.resolve(out))), path.basename(out))
  assert(
    /\.html?$/i.test(file) &&
      !fs.existsSync(file) &&
      !file.startsWith(path.resolve(path.dirname(s.brandComparison.index), '..') + path.sep),
    'Write to a fresh HTML file outside the run',
  )
  const original = read(inside(path.dirname(board.board), board.artwork.receipt))
  const receipt = fresh ? read(fresh) : original
  if (fresh) {
    const { hash } = require('./files')
    const message = 'Use a fresh sheet-render receipt for the same source and original pixels'
    assert(receipt.source === original.source && receipt.entry === original.entry && receipt.layers, message)
    const capture = inside(path.dirname(fresh), surface + '.png')
    assert(hash(fs.readFileSync(capture)) === receipt[surface]?.digest, message)
    if (receipt[surface].digest !== original[surface].digest) {
      // A repeated capture may round a decoded photograph differently.
      // Compare all channels at the existing transfer threshold. Neither
      // receipt nor the approved original is altered by a new capture.
      const first = png(board[surface]),
        next = png(capture)
      assert(first.width === next.width && first.height === next.height, message)
      for (let i = 0; i < first.data.length; i++)
        if (Math.abs(first.data[i] - next.data[i]) > 12) throw Error(message)
    }
  }
  const doc = parse(receipt.layers || fs.readFileSync(inside(root, entry), 'utf8'))
  let count = 0
  const assets = new Set()
  const locate = (url, base) => {
    assert(!/^(?:\w+:|\/|\\)/.test(url), 'Inline only local assets: ' + url.slice(0, 80))
    return inside(root, path.join(path.dirname(base), decodeURIComponent(url.split(/[?#]/)[0])))
  }
  function data(url, base) {
    if (url.startsWith('#')) return url
    const location = locate(url, base)
    const type = types[path.extname(location).toLowerCase()]
    assert(type, 'Unsupported embedded resource: ' + url)
    const bytes = fs.readFileSync(location)
    if (type === 'image/svg+xml')
      assert(
        !/<(?:script|foreignObject)|\bon\w+\s*=|(?:href|src)\s*=\s*['"](?!#)/i.test(bytes.toString()),
        'Use a standalone static SVG',
      )
    assets.add(path.relative(root, location))
    return 'data:' + type + ';base64,' + bytes.toString('base64')
  }
  function inline(css, base) {
    const tree = postcss.parse(css)
    tree.walkAtRules('import', () => {
      throw Error('Consolidate @import before preparing a sheet')
    })
    tree.walkDecls((decl) => {
      decl.value = decl.value.replace(
        /url\(\s*(["']?)(.*?)\1\s*\)/gi,
        (_, q, url) => 'url("' + data(url, base) + '")',
      )
    })
    return tree.toString()
  }
  function visit(parent) {
    if (!parent.childNodes) return
    parent.childNodes = parent.childNodes.filter((node) => {
      const attrs = node.attrs || []
      const get = (k) => attrs.find((a) => a.name === k)?.value
      if (
        get('data-trials') !== undefined ||
        get(surface === 'uses' ? 'data-sheet' : 'data-uses') !== undefined ||
        ['script', 'template', 'noscript', 'base', 'iframe', 'object', 'embed'].includes(node.tagName)
      )
        return false
      if (node.tagName === 'meta' && get('http-equiv') !== undefined) return false
      if (get(attribute) !== undefined) count++
      assert(
        !['video', 'audio', 'canvas', 'picture', 'source'].includes(node.tagName),
        'Use a static HTML sheet or import the native source in Figma',
      )
      if (node.tagName === 'link') {
        if (get('rel') !== 'stylesheet') return false
        const src = locate(get('href'), entry)
        node.tagName = node.nodeName = 'style'
        node.attrs = []
        node.childNodes = [
          {
            nodeName: '#text',
            value: inline(fs.readFileSync(src, 'utf8'), path.relative(root, src)),
            parentNode: node,
          },
        ]
      } else if (node.tagName === 'style') {
        for (const child of node.childNodes) child.value = inline(child.value, entry)
      } else if (node.attrs) {
        node.attrs = attrs.filter((attr) => {
          if (/^on|^(?:srcset|nonce|integrity|ping|action|formaction|poster)$/i.test(attr.name)) return false
          if (attr.name === 'style') attr.value = inline(attr.value, entry)
          if (['src', 'href'].includes(attr.name)) {
            if (node.tagName === 'a') return false
            attr.value = data(attr.value, entry)
          }
          return true
        })
      }
      visit(node)
      return true
    })
  }
  visit(doc)
  assert(count === 1, 'Select a single [' + attribute + '] in the original document')
  if (!receipt.layers && /<script[\s>]/i.test(fs.readFileSync(inside(root, entry), 'utf8')))
    assert(
      serialize(doc).includes('data-proof='),
      'Dynamic study needs a new sheet-render capture. Use the matching receipt as the final figma-board argument.',
    )
  const html = serialize(doc)
  const bytes = Buffer.byteLength(html)
  assert(bytes <= 50000000, 'Use the native Figma workflow for a sheet above 50 MB')
  fs.writeFileSync(file, html, { flag: 'wx' })
  return { file, bytes, assets: [...assets], selector: '[' + attribute + ']', uploaded: false }
}
// Extracting the second sheet can shift it by a fraction of a CSS pixel.
// Preserve the original pixel alignment without stretching the sheet or
// retaining the private panels. Older receipts did not record this offset.
async function sourceOrigin(browser, viewport, item, selector) {
  const ctx = await browser.newContext({
    viewport,
    javaScriptEnabled: false,
    serviceWorkers: 'block',
    reducedMotion: 'reduce',
  })
  try {
    const url = await require('./probe').serveLocal(
      ctx,
      item.editable,
      item.artwork.entry,
      files(item.editable),
    )
    const page = await ctx.newPage()
    await page.goto(url)
    await page.evaluate(() => document.fonts.ready)
    const { x, y } = await page.locator(selector).boundingBox()
    return [x, y]
  } finally {
    await ctx.close()
  }
}
// Render the static transfer with scripting and external requests disabled.
// Compare the entire artboard, including portions outside the initial viewport.
// This validates the local file only. The destination still needs inspection.
async function assemble(s, label, out, surface = 'board', fresh) {
  const result = prepare(s, label, out, surface, fresh)
  const item = s.brands[s.brandComparison.map[String(label).toUpperCase()]]
  const receipt = read(inside(path.dirname(item.board), item.artwork.receipt))
  const browser = await require('./probe').launch()
  try {
    const ctx = await browser.newContext({
      viewport: receipt.viewport,
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
      javaScriptEnabled: false,
      acceptDownloads: false,
    })
    const url = 'https://transfer.invalid/sheet'
    const requests = []
    await ctx.route('**/*', (route) => {
      if (route.request().url() === url)
        return route.fulfill({
          path: result.file,
          contentType: 'text/html; charset=utf-8',
        })
      requests.push(route.request().url().slice(0, 100))
      return route.abort()
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(15000)
    await page.goto(url)
    await page.evaluate(async () => {
      await Promise.all([...document.images].map((img) => img.decode()))
      await document.fonts.ready
    })
    let box = await page.locator(result.selector).boundingBox()
    assert(box && box.width && box.height, 'Missing visible artboard in the static transfer')
    const origin =
      receipt.reading?.[surface]?.origin ||
      (surface === 'uses' ? await sourceOrigin(browser, receipt.viewport, item, result.selector) : null)
    if (origin) {
      const frac = (n) => n - Math.floor(n)
      const dx = frac(origin[0]) - frac(box.x),
        dy = frac(origin[1]) - frac(box.y)
      if (dx || dy) {
        assert(Number.isFinite(dx) && Number.isFinite(dy), 'Invalid original sheet alignment')
        const offset = '<style>html{position:relative;left:' + dx + 'px;top:' + dy + 'px}</style>'
        const html = fs.readFileSync(result.file, 'utf8').replace('</head>', offset + '</head>')
        fs.writeFileSync(result.file, html)
        result.bytes = Buffer.byteLength(html)
        await page.reload()
        await page.evaluate(async () => {
          await Promise.all([...document.images].map((img) => img.decode()))
          await document.fonts.ready
        })
        box = await page.locator(result.selector).boundingBox()
      }
    }
    const clip = {
      x: Math.floor(box.x),
      y: Math.floor(box.y),
      width: Math.ceil(box.x + box.width) - Math.floor(box.x),
      height: Math.ceil(box.y + box.height) - Math.floor(box.y),
    }
    assert(
      clip.x >= 0 &&
        clip.y >= 0 &&
        clip.width === receipt[surface].width &&
        clip.height === receipt[surface].height,
      'Static transfer changed the sheet dimensions. Restore the original geometry before import',
    )
    const image = PNG.sync.read(await require('./design-review').sheetPixels(page, clip))
    const original = png(item[surface])
    assert(!requests.length, 'Remove external dependencies before transfer: ' + requests.join(', '))
    assert(image.width === original.width && image.height === original.height, 'Static transfer is clipped')
    let changed = 0,
      large = 0
    for (let i = 0; i < image.data.length; i += 4) {
      if (image.data.readUInt32BE(i) === original.data.readUInt32BE(i)) continue
      changed++
      for (let j = 0; j < 4; j++)
        if (Math.abs(image.data[i + j] - original.data[i + j]) > 12) {
          large++
          break
        }
    }
    return {
      ...result,
      localRender: {
        width: image.width,
        height: image.height,
        changedPixels: changed,
        pixelsOver12: large,
        externalRequests: requests.length,
      },
      destinationVerified: false,
    }
  } finally {
    await browser.close()
  }
}
module.exports = { prepare, assemble }
