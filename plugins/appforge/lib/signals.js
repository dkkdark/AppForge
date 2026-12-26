const { diagnosticPng, evidencePng, assert, read, inside, hash } = require('./files')
const path = require('node:path'),
  fs = require('node:fs')
function signature(file) {
  const { width: w, height: h, data } = diagnosticPng(file)
  const bins = {},
    cells = Array(36).fill(0),
    counts = Array(36).fill(0)
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2) {
      const n = 4 * (y * w + x),
        index = Math.floor((6 * y) / h) * 6 + Math.floor((6 * x) / w)
      const [r, g, b] = [0, 1, 2].map((i) =>
        Math.round(255 - data[n + 3] + (data[n + i] * data[n + 3]) / 255),
      )
      const key = [r, g, b].map((x) => Math.floor(x / 32)).join('')
      bins[key] = (bins[key] || 0) + 1
      cells[index] += (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
      counts[index]++
    }
  const total = counts.reduce((a, b) => a + b)
  for (const key in bins) bins[key] /= total
  return { bins, cells: cells.map((v, i) => v / counts[i]) }
}
function similarity(a, b) {
  const overlap = Object.keys(a.bins).reduce(
    (s, k) => s + Math.min(a.bins[k], b.bins[k] || 0),
    0,
  )
  const layout =
    1 -
    a.cells.reduce((s, x, i) => s + Math.abs(x - b.cells[i]), 0) /
      a.cells.length
  const invertedLayout =
    1 -
    a.cells.reduce((s, x, i) => s + Math.abs(x - (1 - b.cells[i])), 0) /
      a.cells.length
  return {
    colorOverlap: +overlap.toFixed(3),
    coarseLayout: +layout.toFixed(3),
    polarityInvariantLayout: +Math.max(layout, invertedLayout).toFixed(3),
    investigate: overlap > 0.62 && layout > 0.78,
  }
}
function colors(roles) {
  const rows = {}
  for (const [role, hex] of Object.entries(roles)) {
    if (!/^#[\da-f]{6}$/i.test(hex)) continue
    const [r, g, b] = hex
      .slice(1)
      .match(/../g)
      .map((s) => parseInt(s, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
      m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
      s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      b2 = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    rows[role] = {
      hex,
      luminance: 0.2126 * r + 0.7152 * g + 0.0722 * b,
      oklch: [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        Math.hypot(a, b2),
        ((Math.atan2(b2, a) * 180) / Math.PI + 360) % 360,
      ],
    }
  }
  for (const r of Object.values(rows))
    r.contrast = Object.fromEntries(
      Object.entries(rows).map(([k, v]) => [
        k,
        +(
          (Math.max(r.luminance, v.luminance) + 0.05) /
          (Math.min(r.luminance, v.luminance) + 0.05)
        ).toFixed(2),
      ]),
    )
  return rows
}
function compare(left, right) {
  function profile(file) {
    if (file.endsWith('.png')) return { pixels: signature(file) }
    const report = read(file),
      state = report.states[0],
      image = inside(path.dirname(file), state.file)
    assert(hash(fs.readFileSync(image)) === state.digest, 'Evidence changed')
    evidencePng(image)
    return {
      pixels: signature(image),
      tags: state.boxes.map((b) => b.tag),
      typography: [
        ...new Set(
          state.boxes.map((b) => b.css.fontFamily + ' ' + b.css.fontSize),
        ),
      ],
      geometry: state.boxes.map((b) => b.rect),
      journey: report.states.map((r) => r.id),
    }
  }
  const a = profile(left),
    b = profile(right)
  return {
    ...similarity(a.pixels, b.pixels),
    sameSequence: a.tags && a.tags.join() === b.tags.join(),
    a,
    b,
  }
}
module.exports = { signature, similarity, colors, compare }
