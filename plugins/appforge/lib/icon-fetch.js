// Fetch the few approved glyphs, never a library script. Packages and notices
// are pinned together. An asset receipt is separate from the public directory.
const fs = require('node:fs')
const path = require('node:path')
const { assert, hash } = require('./files')
const libraries = {
  tabler: {
    release: '@tabler/icons@3.64.0',
    creator: 'Paweł Kuna',
    notice: 'b740a1d46122672da62833e97f7e7c8a13fa85cbc7445b584b297cc00dde93db',
    weights: ['outline', 'filled'],
    location: (name, style) => 'icons/' + style + '/' + name + '.svg',
  },
  phosphor: {
    release: '@phosphor-icons/core@2.1.1',
    creator: 'Phosphor Icons',
    notice: 'b5b1f1da112d18ea2147decfd48ddc1bf2b5aeb6c265381579340e95b15a2bb2',
    weights: ['regular', 'light', 'bold', 'thin', 'fill', 'duotone'],
    location: (name, style) =>
      'assets/' + style + '/' + name + (style === 'regular' ? '' : '-' + style) + '.svg',
  },
}
function shape(svg) {
  assert(
    svg.length < 100000 &&
      /^<svg\b[\s\S]*<\/svg>\s*$/.test(svg.trim()) &&
      /\bviewBox="0 0 \d+ \d+"/.test(svg),
    'Expected an SVG with a viewBox',
  )
  // Intentionally accept only the static subset these two families use.
  const doc = require('parse5').parseFragment(svg)
  const walk = (n, root = false) => {
    if (n.nodeName === '#text' && !n.value.trim()) return
    assert(
      n.namespaceURI === 'http://www.w3.org/2000/svg' &&
        (root ? n.tagName === 'svg' : /^(path|circle|rect|line|polyline|ellipse|polygon|g)$/.test(n.tagName)),
      'Icon contains non-geometric content',
    )
    for (const a of n.attrs) {
      assert(
        !a.prefix &&
          /^(class|width|height|xmlns|viewBox|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|fill-rule|clip-rule|d|opacity|fill-opacity|stroke-opacity|transform|cx|cy|r|x|x1|x2|y|y1|y2|rx|ry|points)$/.test(
            a.name,
          ) &&
          !/url\s*\(|[\\;<>]/i.test(a.value),
        'Unexpected icon attribute ' + a.name,
      )
      if (a.name === 'fill' || a.name === 'stroke')
        assert(/^(currentColor|none|black|white|#[0-9a-f]{3,8})$/i.test(a.value), 'Unexpected icon paint')
    }
    for (const c of n.childNodes) walk(c)
  }
  assert(doc.childNodes.length === 1, 'Expected a single icon')
  walk(doc.childNodes[0], true)
  assert(/<(?:path|circle|rect|line|polyline|ellipse|polygon)\b/.test(svg), 'Empty icon')
}
async function download(family, requested, directory, style, fetcher = globalThis.fetch) {
  assert(
    Object.hasOwn(libraries, family) && directory && requested,
    'Use icon-fetch tabler|phosphor name[,name] NEW_DIR [weight]',
  )
  const lib = libraries[family]
  style = style || lib.weights[0]
  assert(lib.weights.includes(style), 'Available cuts: ' + lib.weights.join(', '))
  const names = requested.split(',')
  assert(
    names.length <= 16 &&
      new Set(names).size === names.length &&
      names.every((s) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 64),
    'Request 1–16 distinct icon names',
  )
  const dest = path.resolve(directory)
  assert(!fs.existsSync(dest), 'Use a fresh icon directory')
  const base = 'https://cdn.jsdelivr.net/npm/' + lib.release + '/'
  async function get(name) {
    const res = await fetcher(base + name, { signal: AbortSignal.timeout(15000), redirect: 'error' })
    assert(res.ok, 'Cannot retrieve ' + name + ' from ' + lib.release + ' (' + res.status + ')')
    const text = await res.text()
    assert(text.length > 0 && text.length <= 100000, 'Unexpected size for ' + name)
    return text
  }
  const licence = (await get('LICENSE')).replaceAll('\r\n', '\n')
  assert(hash(licence) === lib.notice, 'Verify the changed licence for ' + lib.release)
  const assets = await Promise.all(
    names.map(async (name) => {
      const url = lib.location(name, style)
      const svg = await get(url)
      shape(svg)
      return { svg, file: name + '.svg', source: base + url }
    }),
  )
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.mkdirSync(dest)
  fs.writeFileSync(path.join(dest, 'LICENSE.txt'), licence, { flag: 'wx' })
  const inputs = assets.map(({ svg, file, source }) => {
    fs.writeFileSync(path.join(dest, file), svg, { flag: 'wx' })
    return {
      kind: 'icon',
      file,
      source,
      creator: lib.creator,
      license: 'LICENSE.txt',
      rights: 'MIT, ' + lib.release + ' ' + style + '. Retain the accompanying copyright and licence.',
    }
  })
  return { directory: dest, inputs }
}
module.exports = { download, shape, libraries }
