// Compare real type on the same strings. All files here must already be
// cleared for local web embedding and inclusion in this private review.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { hash, assert, read, write, inside } = require('./files')
const { launch } = require('./probe')
const escape = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')

function prepare(file, dest) {
  const root = path.dirname(fs.realpathSync(file))
  const { title, body, fonts, lang = 'en', label } = read(file)
  assert(
    /^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(lang) &&
      [title, body].every((t) => typeof t === 'string' && t.trim() && t.length <= 280),
    'Give lang and two real strings as title and body',
  )
  assert(Array.isArray(fonts) && fonts.length >= 2 && fonts.length <= 6, 'Use two to six licensed specimens')
  const seen = new Set()
  const faces = fonts.map(({ family, file, license, weight }) => {
    const ext = path.extname(file).toLowerCase()
    assert(
      typeof family === 'string' &&
        family.trim() &&
        family.length <= 100 &&
        Number.isInteger(weight) &&
        weight >= 1 &&
        weight <= 1000,
      'Give the actual family and numeric weight',
    )
    assert(
      /^\.(otf|ttf|woff2?)$/.test(ext) && /\.(md|txt)$/i.test(license),
      'Use a font file and a local text licence',
    )
    const font = fs.readFileSync(inside(root, file))
    const terms = fs.readFileSync(inside(root, license))
    const digest = hash(font)
    assert(
      terms.length >= 40 && !seen.has(digest + ':' + weight),
      'Supply distinct specimens with their licence notices',
    )
    seen.add(digest + ':' + weight)
    return { family, font, digest, weight, ext, terms }
  })
  assert(!fs.existsSync(dest), 'Use a fresh private output folder')
  fs.mkdirSync(dest, { recursive: true })
  const style = faces
    .map(({ font, weight, ext, terms }, i) => {
      fs.writeFileSync(path.join(dest, 'face-' + i + ext), font)
      fs.writeFileSync(path.join(dest, 'license-' + i + '.txt'), terms)
      return `@font-face{font-family:trial${i};src:url("./face-${i}${ext}");font-weight:${weight};font-display:swap}#sample${i}{font-family:trial${i};font-weight:${weight}}`
    })
    .join('\n')
  const ru = lang.startsWith('ru') || /[а-яё]/i.test(label || '')
  const header = escape(label || (ru ? 'Один текст в разных гарнитурах' : 'Type comparison'))
  const list = faces
    .map(
      ({ family, weight }, i) =>
        `<section><h2><a href="license-${i}.txt">${escape(family)}</a> <span>${weight}</span></h2><div lang="${lang}" id="sample${i}"><p>${escape(title)}</p><p>${escape(body)}</p></div></section>`,
    )
    .join('')
  const html = `<!doctype html><html lang="${ru ? 'ru' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${header}</title><style>
  ${style}
  body{color:#15252d;background:#fff;margin:auto;max-width:1120px;padding:2rem 5vw;font:16px/1.35 system-ui,sans-serif}
  h1{font-size:clamp(23px,3vw,34px);line-height:1.15;letter-spacing:-.025em;font-weight:550;margin:.45em 0 1.65em}
  section{display:grid;grid-template-columns:24% 1fr;gap:14px 28px;align-items:baseline;margin:0 0 2.8rem}
  h2{font-size:16px;font-weight:500;overflow-wrap:anywhere;margin:0}span{font-size:.875em;color:#526573}
  a{color:#134e70;text-decoration:none}a:focus-visible{outline:2px solid currentColor;outline-offset:4px}
  div{font-kerning:normal;font-synthesis:none;overflow-wrap:anywhere;min-width:0}p{margin:0;font-size:19px;line-height:1.4}p:first-child{font-size:clamp(32px,4.2vw,52px);line-height:1.11;margin:0 0 .24em}
  @media(max-width:720px){section{display:block}h2{margin-bottom:1.1em}}
  </style><main><h1>${header}</h1>${list}</main></html>`
  fs.writeFileSync(path.join(dest, 'index.html'), html)
  return faces.map(({ family, digest, weight }) => ({ family, digest, weight }))
}
async function run(file, directory) {
  assert(file && directory, 'Use type-study STUDY.json NEW_DIR')
  const dest = path.resolve(directory)
  const faces = prepare(file, dest)
  const index = path.join(dest, 'index.html')
  const browser = await launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 840 }, serviceWorkers: 'block' })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    await page.goto(pathToFileURL(index).href)
    await page.evaluate(() => document.fonts.ready)
    const root = (await cdp.send('DOM.getDocument')).root.nodeId
    for (const [i, face] of faces.entries()) {
      const sel = '#sample' + i + ' p'
      const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root, selector: sel })
      face.glyphs = []
      for (const nodeId of nodeIds) {
        const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
        face.glyphs.push(...fonts.filter((f) => f.glyphCount > 0))
      }
      face.supported =
        nodeIds.length === 2 && face.glyphs.length > 0 && face.glyphs.every((f) => f.isCustomFont)
    }
    const views = []
    for (const width of [1200, 375]) {
      await page.setViewportSize({ width, height: 840 })
      const lines = await page.evaluate(() =>
        Array.from(document.querySelectorAll('section div'), (el) =>
          [...el.querySelectorAll('p')].map((p) => {
            const s = getComputedStyle(p)
            const range = document.createRange()
            range.selectNodeContents(p)
            const rects = [...range.getClientRects()]
            return {
              size: parseFloat(s.fontSize),
              lines: new Set(rects.map((r) => Math.round(r.top))).size,
              widths: rects.map((r) => Math.round(r.width)),
            }
          }),
        ),
      )
      const file = 'type-' + width + '.png'
      await page.screenshot({ path: path.join(dest, file), fullPage: true })
      views.push({ width, file, lines })
    }
    const unsupported = faces.filter((f) => !f.supported).map((f) => f.family)
    write(path.join(dest, 'report.json'), { faces, views, unsupported })
    return { index, views: views.map((v) => v.file), unsupported, passed: !unsupported.length }
  } finally {
    await browser.close()
  }
}
module.exports = { prepare, run }
