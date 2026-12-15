// Lightweight measurements on original, axis-aligned UI captures. No OCR.
// Broad solids are candidates for comparison, never a verdict on taste.
const { png, assert } = require('./files')

const round = (x) => +x.toFixed(3)
function measure({ data, width: w, height: h }) {
  const count = w * h,
    step = Math.max(2, Math.floor(Math.sqrt(count / 180000)))
  let total = 0,
    paper = 0,
    even = 0,
    pigment = 0
  const samples = new Map()
  for (let y = 2; y < h - 2; y += step)
    for (let x = 2; x < w - 2; x += step) {
      const i = 4 * (y * w + x)
      if (data[i + 3] < 250) continue
      total++
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2]
      const lo = Math.min(r, g, b),
        hi = Math.max(r, g, b)
      const flat = [-8, 8, 8 * w, -8 * w].every(
        (d) =>
          Math.abs(r - data[i + d]) +
            Math.abs(g - data[i + d + 1]) +
            Math.abs(b - data[i + d + 2]) <=
          8,
      )
      if (!flat) continue
      even++
      if (lo >= 199 && hi - lo < 48) paper++
      if (hi - lo >= 38 && lo < 188) {
        pigment++
        const bin = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4)
        samples.set(bin, (samples.get(bin) || 0) + 1)
      }
    }
  const lookup = (x, y) => data.readUInt32BE(4 * (y * w + x))
  // Find filled horizontal actions by testing both the top and bottom shoulder.
  // Ignore typography in the interior. Exclude rails and wide image fields.
  const shapes = []
  const minW = Math.max(75, Math.floor(w * 0.12))
  for (let y = 1; y < h - 18 && shapes.length < 10; y++) {
    for (let x = 1; x < w - minW; x++) {
      const c = lookup(x, y)
      if (
        (c & 255) < 250 ||
        (c >>> 24) * 0.22 +
          ((c >>> 16) & 255) * 0.7 +
          ((c >>> 8) & 255) * 0.08 >
          160
      )
        continue
      if (lookup(x - 1, y) === c || lookup(x, y - 1) === c) continue
      let r = x + 1
      while (r < w && lookup(r, y) === c) r++
      if (r - x < minW || r - x > w * 0.8 || r >= w - 2) continue
      const center = Math.floor((x + r) / 2)
      if (lookup(center, y - 1) === c) continue
      let b = y + 1
      while (b < h && b - y <= h * 0.145 && lookup(x, b) === c) b++
      const ht = b - y
      if (
        ht < 18 ||
        b >= h ||
        ht > h * 0.145 ||
        r - x < ht * 2.35 ||
        lookup(center, b - 1) !== c ||
        lookup(center, b) === c
      )
        continue
      let end = r
      while (end < w && lookup(end, b - 1) === c) end++
      const cut = end - r
      if (cut < ht * 0.11 || cut > ht * 0.64 || end >= w || end - x < 3 * ht)
        continue
      let edges = 0
      for (let j = 1; j < ht - 1; j++) {
        const right = Math.min(end - 1, r + j - 1)
        if (
          lookup(x, y + j) === c &&
          lookup(right - 2, y + j) === c &&
          lookup(right + 2, y + j) !== c
        )
          edges++
      }
      if (edges >= ht * 0.68)
        shapes.push({
          region: [x, y, end - x, ht],
          corner: 'upper-right',
          cut: round(cut / ht),
          aspect: round((end - x) / ht),
        })
    }
  }
  const n = Math.max(total, 1)
  const dominant =
    [...samples.values()]
      .sort((a, b) => b - a)
      .slice(0, 20)
      .reduce((a, b) => a + b, 0) / Math.max(1, pigment)
  return {
    even: round(even / n),
    lightGround: round(paper / n),
    solidColor: round(pigment / n),
    concentration: round(dominant),
    shapes,
    flatFields:
      even / n > 0.68 &&
      paper / n > 0.34 &&
      pigment / n > 0.085 &&
      dominant > 0.68,
  }
}
function compare(a, b) {
  const sharedFields = a.flatFields && b.flatFields
  const repeatedCut = a.shapes.some((x) =>
    b.shapes.some(
      (y) =>
        x.corner === y.corner &&
        Math.abs(x.cut - y.cut) <= 0.075 &&
        Math.abs(x.aspect - y.aspect) / Math.max(x.aspect, y.aspect) < 0.28,
    ),
  )
  return {
    sharedFields,
    repeatedCut,
    investigate: sharedFields || repeatedCut,
    clustered: sharedFields && repeatedCut,
  }
}
function pair(left, right) {
  const a = measure(png(left)),
    b = measure(png(right))
  return {
    a,
    b,
    ...compare(a, b),
    limits:
      'Checks broad flat fields and matching clipped controls. Verify lettering, medium and task from actual frames. A single shared trait does not establish a repeated design.',
  }
}

// Compare a photographed detail against its declared placement after resizing.
// Use a low-frequency intensity grid to tolerate encoding, global grading and type overlays.
function grid(file, box) {
  const { width, height, data } = png(file)
  const [x, y, w, h] = box
  assert(
    w >= 32 && h >= 32 && x >= 0 && y >= 0 && x + w <= width && y + h <= height,
    'Locate the visible photograph inside the source and page',
  )
  const values = []
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 12; i++) {
      let sum = 0
      for (let u = 0; u < 4; u++)
        for (let v = 0; v < 4; v++) {
          const col = x + Math.floor((w * (i + (u + 0.5) / 4)) / 12),
            row = y + Math.floor((h * (j + (v + 0.5) / 4)) / 12)
          const n = (row * width + col) * 4
          sum += 0.22 * data[n] + 0.71 * data[n + 1] + 0.07 * data[n + 2]
        }
      values.push(sum / 16)
    }
  const mean = values.reduce((a, b) => a + b) / values.length
  const norm = Math.hypot(...values.map((x) => x - mean))
  assert(norm > 24, 'Show a recognizable detail in the declared photo crop')
  return values.map((x) => (x - mean) / norm)
}
function photo(source, placement, desktop, mobile) {
  assert(placement, 'Show the studied photograph in both layouts with photoUse')
  return [desktop, mobile].map((image, i) => {
    const target = placement[i ? 'mobile' : 'desktop']
    const a = grid(source, target.source),
      b = grid(image, target.page)
    const correlation = a.reduce((s, x, j) => s + x * b[j], 0)
    assert(
      correlation >= 0.66,
      'The declared subject crop is absent or misregistered. Match the same visible area in the source and page.',
    )
    return round(correlation)
  })
}
module.exports = { measure, compare, pair, photo }
