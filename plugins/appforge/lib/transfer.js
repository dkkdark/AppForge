// Measurements test individual claims, never aesthetic quality or authorship.
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { assert, png, hash } = require('./files')
const { layers } = require('./contracts')
const keys = [...layers, 'composition']

function crop(img, [x, y, width, height]) {
  assert(
    width >= 16 &&
      height >= 16 &&
      x + width <= img.width &&
      y + height <= img.height,
    'Region outside image or smaller than 16px',
  )
  const result = new PNG({ width, height })
  PNG.bitblt(img, result, x, y, width, height, 0, 0)
  return result
}
function measure({ data, width, height }, metric) {
  const count = width * height
  const bins = new Map()
  const rgb = (i) =>
    [0, 1, 2].map((j) => 255 - ((255 - data[i + j]) * data[i + 3]) / 255)
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = rgb(i).map((v) => Math.floor(v / 8))
    const key = (r * 32 + g) * 32 + b
    bins.set(key, (bins.get(key) || 0) + 1)
  }
  let best = 0,
    mode
  for (const [k, v] of bins)
    if (v > best) {
      mode = k
      best = v
    }
  const ground = [1024, 32, 1].map((f) => (Math.floor(mode / f) % 32) * 8 + 4)
  let marks = 0
  for (let i = 0; i < data.length; i += 4)
    if (rgb(i).some((n, j) => Math.abs(n - ground[j]) >= 42)) marks++
  assert(marks >= 8 && marks < count - 8, 'Empty or featureless example')
  if (metric === 'ground') {
    assert(best / count >= 0.35, 'Ground must be a substantial field')
    return ground
  }
  return +(metric === 'ink' ? marks / count : width / height).toFixed(4)
}
function matches(metric, a, b) {
  if (metric === 'ground') return a.every((v, i) => Math.abs(v - b[i]) <= 16)
  return (
    Math.abs(a - b) <= (metric === 'ink' ? Math.max(0.035, a * 0.45) : a * 0.18)
  )
}
function bind(s, id, d, dest) {
  const index = +id.split('-')[1] - 1
  const allowed = s.field.investigations[index]?.sourceIds
  const refs = new Map(),
    used = new Set()
  for (const [name, r] of Object.entries(d.rules)) {
    const ref = s.field.references.find((v) => v.id === r.sourceId)
    assert(
      ref && (!allowed || allowed.includes(ref.id)),
      'Use the assigned sources',
    )
    if (!refs.has(ref.id)) refs.set(ref.id, png(ref.image))
    used.add(JSON.stringify([ref.id, r.region]))
    const img = crop(refs.get(ref.id), r.region)
    r.expected = measure(img, r.metric)
    r.crop = path.join(dest, name + '.png')
    fs.writeFileSync(r.crop, PNG.sync.write(img))
    r.source = ref.source
  }
  assert(
    refs.size >= 2 &&
      used.size >= 3 &&
      (!allowed || allowed.slice(0, 2).every((k) => refs.has(k))),
    'Use both lead examples and at least three source regions',
  )
  assert(
    new Set(Object.values(d.rules).map((r) => r.metric)).size >= 2,
    'Use complementary measures',
  )
  s.bindings ??= {}
  s.bindings['author-' + (index + 1)] = d.rules
}
function lock(rules, decisions) {
  for (const k of layers) {
    const a = rules[k],
      b = decisions[k]
    assert(
      a.sourceId === b.sourceId && a.region.every((n, i) => n === b.region[i]),
      'Region or source changed after binding: ' + k,
    )
  }
}
function verify(rules, d, dest) {
  const screen = png(d.screen),
    mobile = png(d.mobile)
  const taken = new Set()
  const report = {}
  for (const k of keys) {
    const r = rules[k],
      t = d.targets[k]
    const img = crop(screen, t.screen),
      small = crop(mobile, t.mobile)
    const actual = measure(img, r.metric)
    assert(
      matches(r.metric, r.expected, actual),
      k +
        ' diverged from ' +
        r.sourceId +
        ' (' +
        r.metric +
        '): ' +
        JSON.stringify(actual) +
        ' vs ' +
        JSON.stringify(r.expected),
    )
    // Responsive reflow may change geometry. Save both crops for independent review.
    const narrow = measure(small, r.metric)
    if (r.metric === 'ground')
      assert(
        matches(r.metric, r.expected, narrow),
        k + ' mobile ground changed',
      )
    const pair = { ...r, actual, narrow, ...t }
    for (const [view, c] of Object.entries({ screen: img, mobile: small })) {
      const digest = view + '-' + hash(c.data)
      assert(!taken.has(digest), 'Repeated target for ' + k + ' in ' + view)
      taken.add(digest)
      pair[view + 'File'] = path.join(dest, k + '-' + view + '.png')
      fs.writeFileSync(pair[view + 'File'], PNG.sync.write(c))
    }
    report[k] = pair
  }
  d.transfer = report
}
module.exports = { crop, bind, lock, verify, measure, matches }
