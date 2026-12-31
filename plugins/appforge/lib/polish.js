// Compare the same resting state twice, separately from behavioural evidence.
// Screenshots and review pages always live outside the deliverable.
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { assert, inside, read, hash, write, png } = require('./files')
const widths = [320, 375, 390, 430, 768, 1024, 1440, 1920]
const height = (w) => (w < 700 ? 844 : 900)
const before = (w) => 'before-' + w + '.png'
const frame = (w) => 'view-' + w + '.png'

function screen(dir, file, w, digest) {
  const filePath = inside(dir, file)
  const data = fs.readFileSync(filePath)
  assert(hash(data) === digest, 'Restore the captured file ' + file)
  const image = png(filePath)
  assert(image.width === w && image.height === height(w), 'Wrong viewport for ' + file)
  return { data, image }
}

// Location only. Pixel counts are sensitive to font rasterization, shot
// timing and the local browser. There is deliberately no quality score.
function extent(a, b) {
  let l = a.width,
    t = a.height,
    r = -1,
    bottom = -1
  assert(a.width === b.width && a.height === b.height, 'Compare identical viewport sizes')
  for (let y = 0; y < a.height; y++) {
    let start = y * a.width * 4
    for (let x = 0; x < a.width; x++, start += 4) {
      if (a.data.readUInt32LE(start) === b.data.readUInt32LE(start)) continue
      l = Math.min(l, x)
      r = Math.max(r, x)
      t = Math.min(t, y)
      bottom = y
    }
  }
  return r < 0 ? null : [l, t, r - l + 1, bottom - t + 1]
}
function index(dir, rows, ru, paired) {
  const t = (a, b) => (ru ? a : b)
  const title = paired ? t('До и после правок', 'Before and after') : t('Первый просмотр', 'First review')
  const images = rows
    .map(({ width: w, change }) => {
      const photo = (file, label) =>
        `<figure><figcaption>${label}</figcaption><a href="${file}"><img width="${w}" height="${height(w)}" src="${file}" alt="${label}, ${w} px" loading="lazy"></a></figure>`
      const status = !paired
        ? ''
        : change
          ? t('Область изменений', 'Changed bounds') +
            ' (' +
            change.slice(0, 2).join(', ') +
            ')&ensp;' +
            change.slice(2).join(' × ')
          : t('Снимки совпадают', 'Identical pixels')
      return `<section id="w${w}"><h2>${w} × ${height(w)}</h2><p>${status}</p><div>${paired ? photo(before(w), t('До', 'Before')) : ''}${photo(frame(w), paired ? t('После', 'After') : t('Исходный вид', 'Original'))}</div></section>`
    })
    .join('')
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><html lang="${ru ? 'ru' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
 *{box-sizing:border-box}body{max-width:1760px;margin:2.5rem auto;padding:0 4vw;font:16px/1.45 system-ui,sans-serif;color:#15232c}
 h1,h2{font-weight:550;letter-spacing:-.03em;line-height:1.15}h1{font-size:clamp(28px,4vw,48px)}
 nav,div{display:flex;gap:12px 24px}nav{flex-wrap:wrap}a{color:#145c85;text-decoration:none}a:focus-visible{outline:2px solid currentColor;outline-offset:3px}section{margin:3rem 0 5rem}
 figure{margin:0;min-width:0}figure a{display:block}figcaption,p{font-size:.92em;color:#484f53;margin:0 0 .75em}img{display:block;max-width:100%;height:auto}
 @media(max-width:680px){div{flex-direction:column;gap:2rem}}@media print{section{break-before:page}nav{display:none}}
 </style><h1>${title}</h1><nav>${widths.map((w) => '<a href="#w' + w + '">' + w + ' px</a>').join('')}</nav><main>${images}</main></html>`,
  )
}

function validate(report) {
  const p = report.polish
  assert(
    p?.id &&
      p.source === report.source &&
      p.entry === report.entry &&
      report.mode === 'v3' &&
      p.frames?.length === widths.length &&
      widths.every((w, i) => p.frames[i].width === w && report.states.some((r) => r.width === w)),
    'Capture every viewport with polish',
  )
  return p
}
async function capture(source, entry, output, previous) {
  assert(source && entry && output, 'Use polish SOURCE ENTRY NEW_DIR [PREVIOUS_DIR]')
  const root = fs.realpathSync(source)
  inside(root, entry)
  const requested = path.resolve(output)
  assert(!fs.existsSync(requested), 'Use a fresh private directory for each polish pass')
  fs.mkdirSync(path.dirname(requested), { recursive: true })
  const dest = path.join(fs.realpathSync(path.dirname(requested)), path.basename(requested))
  assert(dest !== root && !dest.startsWith(root + path.sep), 'Store polish outside the product')
  const prior = previous && validate(read(inside(previous, 'check.json')))
  assert(!prior || prior.entry === entry, 'Compare the same entry in both passes')
  fs.mkdirSync(dest)
  const frames = []
  const report = await require('./studio-check').run(root, entry, {
    mode: 'v3',
    widths,
    capture: async (page, state) => {
      const width = state.width
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.images]
            .filter((im) => im.getBoundingClientRect().top < innerHeight)
            .map((im) => im.decode().catch(() => {})),
        )
      })
      const buf = await page.screenshot({ path: path.join(dest, frame(width)), type: 'png', caret: 'hide' })
      const row = { width, digest: hash(buf) }
      if (prior) {
        row.before = prior.frames[frames.length].digest
        const original = screen(previous, frame(width), width, row.before)
        fs.writeFileSync(path.join(dest, before(width)), original.data)
        row.change = extent(original.image, png(path.join(dest, frame(width))))
      }
      frames.push(row)
    },
  })
  report.polish = {
    id: randomUUID(),
    source: report.source,
    entry,
    frames,
    ...(prior ? { previous: prior.id, previousSource: prior.source } : {}),
  }
  validate(report)
  write(path.join(dest, 'check.json'), report)
  index(dest, frames, /[а-яё]/i.test(fs.readFileSync(inside(root, entry), 'utf8')), !!prior)
  return {
    passed: report.passed,
    views: frames.length,
    comparison: !!prior,
    changed: prior ? frames.filter((f) => f.change).map((f) => f.width) : [],
    issues: report.blockingIssues,
    report: path.join(dest, 'check.json'),
    index: path.join(dest, 'index.html'),
  }
}

// Rebuild the private comparison using only checked images and fresh HTML.
// No author-supplied report markup goes into the portable review.
function admit(report, dir, dest, ru) {
  const p = validate(report)
  assert(
    p.previous && p.previous !== p.id && /^[a-f0-9]{64}$/.test(p.previousSource),
    'Inspect the first pass, then run polish with PREVIOUS_DIR',
  )
  const folder = path.join(dest, 'polish')
  fs.mkdirSync(folder)
  const rows = []
  for (const { width: w, digest, before: priorDigest } of p.frames) {
    const a = screen(dir, before(w), w, priorDigest)
    const b = screen(dir, frame(w), w, digest)
    fs.writeFileSync(path.join(folder, frame(w)), b.data)
    fs.writeFileSync(path.join(folder, before(w)), a.data)
    rows.push({ width: w, change: extent(a.image, b.image) })
  }
  index(folder, rows, ru, true)
  const link = path.join(folder, 'index.html')
  return { index: link, widths, changed: rows.filter((r) => r.change).map((r) => r.width) }
}
module.exports = { capture, admit, extent, widths }
