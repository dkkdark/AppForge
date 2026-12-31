// Measure before drawing. New commissions can use separate sources for colour
// and type. Saved single-source journals keep their original tolerances.
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { PNG } = require('pngjs')
const { assert, inside, evidencePng: png, hash, write } = require('./files')
const text = { type: 'string', pattern: '\\S', maxLength: 600 }
const rect = { type: 'array', minItems: 4, maxItems: 4, items: { type: 'integer', minimum: 0 } }
const obj = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const face = obj({ rect, sourceName: text, traits: text, match: { enum: ['exact', 'optical'] } })
// On a poster the type baseline can be oblique. Sample the line around the
// center of the unrotated rect. Preserve original pixels for visual comparison.
face.properties.inkRole = text
face.properties.angle = { type: 'number', minimum: -180, maximum: 180 }
const proof = obj({
  rect,
  family: text,
  weight: { type: 'integer', minimum: 1, maximum: 1000 },
  file: text,
  reason: text,
})
const typeProof = obj({ display: proof, body: proof })
const schema = obj({
  source: text,
  field: rect,
  colors: {
    type: 'array',
    minItems: 2,
    maxItems: 10,
    items: obj({
      role: text,
      rect,
      printed: { type: 'string', pattern: '^(#[a-fA-F0-9]{6})?$' },
    }),
  },
  display: face,
  body: face,
})

// decode user JPEG/WebP locally. Scouted frames and archived evidence are always PNG.
function decode(file) {
  if (/\.png$/i.test(file)) return png(file)
  assert(
    /\.(jpe?g|webp)$/i.test(file) && fs.statSync(file).size <= 32000000,
    'Expected a local reference image up to 32 MB',
  )
  return PNG.sync.read(
    execFileSync(process.execPath, [__filename, file], { timeout: 45000, maxBuffer: 105000000 }),
  )
}
if (require.main === module)
  (async () => {
    const browser = await require('./probe').launch()
    try {
      const page = await browser.newPage()
      const file = process.argv[2]
      const b64 = await page.evaluate(
        async (data) => {
          const img = new Image()
          img.src = data
          await img.decode()
          if (img.width * img.height > 25000000) throw Error('Reference too large')
          const canvas = document.createElement('canvas')
          canvas.width = img.width
          canvas.height = img.height
          canvas.getContext('2d').drawImage(img, 0, 0)
          return canvas.toDataURL().split(',')[1]
        },
        'data:image/' +
          (/webp$/i.test(file) ? 'webp' : 'jpeg') +
          ';base64,' +
          fs.readFileSync(file).toString('base64'),
      )
      process.stdout.write(Buffer.from(b64, 'base64'))
    } finally {
      await browser.close()
    }
  })().catch((err) => {
    console.error(err.message)
    process.exitCode = 1
  })

function cut(im, [x, y, width, height], file) {
  assert(
    width >= 4 && height >= 4 && x >= 0 && y >= 0 && x + width <= im.width && y + height <= im.height,
    'Reference crop outside the image or too small: ' + [x, y, width, height],
  )
  const part = new PNG({ width, height })
  PNG.bitblt(im, part, x, y, width, height, 0, 0)
  if (file) fs.writeFileSync(file, PNG.sync.write(part))
  return part
}
const hex = (rgb) =>
  '#' +
  rgb
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
const rgb = (h) =>
  h
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16))
const linear = Array.from({ length: 256 }, (_, i) =>
  i <= 10 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4,
)
function lab([r, g, b]) {
  r = linear[r]
  g = linear[g]
  b = linear[b]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
function samples(im) {
  const values = []
  const stride = Math.max(1, Math.ceil(Math.sqrt((im.width * im.height) / 60000)))
  for (let y = 0; y < im.height; y += stride)
    for (let x = 0; x < im.width; x += stride) {
      const i = 4 * (y * im.width + x)
      if (im.data[i + 3] >= 230) values.push([im.data[i], im.data[i + 1], im.data[i + 2]])
    }
  assert(values.length >= 10, 'Select visible pixels')
  return values
}
function chip(im, c) {
  const px = samples(cut(im, c.rect))
  const med = [0, 1, 2].map((j) => px.map((p) => p[j]).sort((a, b) => a - b)[Math.floor(px.length / 2)])
  const measured = hex(med),
    value = c.printed.toUpperCase() || measured
  assert(
    dist(lab(med), lab(rgb(value))) <= 0.095,
    'Printed HEX conflicts with sample for ' + c.role + ' (' + measured + ')',
  )
  return { ...c, measured, value }
}
function proportions(im, colors) {
  const points = colors.map((c) => lab(rgb(c.value)))
  const counts = points.map(() => 0)
  const px = samples(im)
  for (const p of px) {
    const point = lab(p)
    let best = 0.085,
      which = -1
    for (let i = 0; i < points.length; i++) {
      const delta = dist(point, points[i])
      if (delta < best) {
        best = delta
        which = i
      }
    }
    if (which >= 0) counts[which]++
  }
  return counts.map((n) => Math.round((n / px.length) * 1000) / 10)
}
// Estimate ink density from a single clean line. Trim blank margins, handle
// reversed lettering and normalize contrast. Different scripts still need review.
function ink(im, foreground) {
  const color = foreground && lab(rgb(foreground))
  const { data, width, height } = im
  assert(width >= 16 && height >= 8 && width * height <= 2500000, 'Select one readable type line')
  const hist = new Uint32Array(256)
  const pixels = new Uint8Array(width * height)
  for (let i = 0; i < pixels.length; i++) {
    const j = i * 4
    pixels[i] = Math.round(
      ((0.213 * data[j] + 0.715 * data[j + 1] + 0.072 * data[j + 2]) * data[j + 3]) / 255 + 255 - data[j + 3],
    )
    hist[pixels[i]]++
  }
  const q = (f) => {
    let n = pixels.length * f
    for (let i = 0; i < 256; i++) if ((n -= hist[i]) <= 0) return i
  }
  const mid = q(0.5),
    low = q(0.01),
    high = q(0.99)
  const end = mid - low >= high - mid ? low : high
  assert(color || Math.abs(end - mid) >= 26, 'Type crop needs legible contrast on a plain background')
  let x0 = width,
    y0 = height,
    x1 = -1,
    y1 = -1,
    count = 0
  for (let i = 0; i < pixels.length; i++) {
    if (color) {
      const j = i * 4
      if (data[j + 3] < 230 || dist(lab([data[j], data[j + 1], data[j + 2]]), color) > 0.12) continue
    } else if ((pixels[i] - mid) / (end - mid) < 0.46) continue
    const x = i % width,
      y = Math.floor(i / width)
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
    count++
  }
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1
  assert(w > h && h >= 6 && count >= 20, 'Crop one complete horizontal text line')
  return { height: h, width: w, density: Math.round((1000 * count) / (w * h)) / 10 }
}
function lineSample(im, spec, file) {
  if (!spec.angle) return cut(im, spec.rect, file)
  const [x, y, width, height] = spec.rect
  assert(width * height <= 2500000 && height >= 8 && width >= 16, 'Select a readable type sample')
  const theta = (spec.angle * Math.PI) / 180
  const a = Math.cos(theta),
    b = Math.sin(theta)
  const result = new PNG({ width, height })
  for (let i = 0; i < height; i++)
    for (let j = 0; j < width; j++) {
      const u = j + 0.5 - width / 2,
        v = i + 0.5 - height / 2
      const px = Math.floor(x + width / 2 + a * u - b * v),
        py = Math.floor(y + height / 2 + b * u + a * v)
      assert(px >= 0 && py >= 0 && px < im.width && py < im.height, 'Rotated text outside reference')
      const pos = (px + py * im.width) * 4
      im.data.copy(result.data, 4 * (j + i * width), pos, pos + 4)
    }
  fs.writeFileSync(file, PNG.sync.write(result))
  return result
}
function measure(file, spec, dir, typeFile = file) {
  const im = decode(file)
  const typeImage = file === typeFile ? im : decode(typeFile)
  fs.mkdirSync(dir, { recursive: true })
  const colors = spec.colors.map((c) => chip(im, c))
  assert(new Set(colors.map((c) => c.value)).size === colors.length, 'Sample distinct colors')
  const fieldFile = path.join(dir, 'field.png')
  const target = {
    fieldFile,
    source: spec.source,
    colors,
    field: spec.field,
    shares: proportions(cut(im, spec.field, fieldFile), colors),
  }
  if (spec.typeSource) {
    const [x, y, w, h] = spec.field
    target.typeSource = spec.typeSource
    target.rationale = spec.rationale
    target.colors = colors.map((c) => {
      const [u, v, a, b] = c.rect
      assert(
        u >= x && v >= y && u + a <= x + w && v + b <= y + h,
        'Sample inside the assigned colour field: ' + c.role,
      )
      const value = (c.applied || c.value).toUpperCase()
      assert(
        dist(lab(rgb(value)), lab(rgb(c.value))) <= 0.15,
        'Use a related adjustment or find a closer sample for ' + c.role,
      )
      return { ...c, sampled: c.value, value }
    })
    assert(
      new Set(target.colors.map((c) => c.value)).size === colors.length,
      'Preserve distinct production colours',
    )
    assert(new Set(colors.map((c) => normalize(c.role))).size === colors.length, 'Use distinct colour roles')
  }
  for (const role of ['display', 'body']) {
    const crop = path.join(dir, role + '-source.png')
    const fg = spec[role].inkRole
    const paint = fg && colors.find((c) => c.role === fg)?.value
    assert(!fg || paint, 'Use an existing palette role for type ink')
    target[role] = { ...spec[role], ...ink(lineSample(typeImage, spec[role], crop), paint), crop }
  }
  target.reference = path.join(dir, 'reference.png')
  fs.writeFileSync(target.reference, PNG.sync.write(im))
  if (spec.typeSource) {
    target.typeReference = typeFile === file ? target.reference : path.join(dir, 'type-reference.png')
    if (typeFile !== file) fs.writeFileSync(target.typeReference, PNG.sync.write(typeImage))
  }
  write(path.join(dir, 'target.json'), target)
  return target
}
function prepare(s, dir, index, dest) {
  const spec = dir.style
  function resolve(id) {
    if (!/^user:/.test(id)) {
      assert(dir.leadIds.includes(id), 'Anchor style to an assigned lead: ' + id)
      return s.field.scouting.find((r) => r.id === id).image
    }
    assert(s.referenceMode !== 'structure', 'Select an assigned work when references specify format only')
    const n = s.brandReferences.length
    const match = /^user:([1-9]\d*)$/.exec(id)
    assert(match && Number(match[1]) <= n, 'Use a supplied visual anchor, e.g. user:1')
    return s.brandReferences[Number(match[1]) - 1]
  }
  if (s.artDirection) {
    if (s.referenceMode === 'identity')
      assert(!spec.colors.some((c) => c.applied), 'Preserve prescribed identity colours')
    else if (s.artDirection < 2)
      assert(spec.typeSource !== spec.source, 'Study colour and type in separate compatible works')
  }
  return measure(
    resolve(spec.source),
    spec,
    path.join(dest, 'style-' + (index + 1)),
    resolve(spec.typeSource || spec.source),
  )
}
const normalize = (name) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[-_ .]/g, '')
// Exclude cosmetic variants with renamed or reordered swatches. Keep a
// monochrome inversion distinct when the light/dark balance actually reverses.
function similarColors(a, b) {
  function covered(source, other) {
    return source.colors.every((c, i) =>
      other.colors.some(
        (d, j) =>
          dist(lab(rgb(c.value)), lab(rgb(d.value))) < 0.058 &&
          Math.abs(source.shares[i] - other.shares[j]) < 18,
      ),
    )
  }
  return covered(a, b) && covered(b, a)
}
function validateSet(s) {
  const targets = s.styleTargets
  const supplied = new Set(
    targets.flatMap((t) => [t.source, t.typeSource]).filter((id) => id?.startsWith('user:')),
  )
  const n = s.brandReferences.length
  if (s.referenceMode === 'identity') {
    assert(
      targets.every((t) => t.source === targets[0].source && t.typeSource === targets[0].typeSource) &&
        (!n || (s.artDirection ? supplied.size > 0 : supplied.size === 1)),
      'Use one specified identity across directions',
    )
    if (s.artDirection) {
      const fixed = (t) =>
        JSON.stringify([
          t.colors.map((c) => c.value).sort(),
          ...['display', 'body'].map((k) => [t[k].match, normalize(t[k].sourceName)]),
        ])
      assert(
        targets.every((t) => fixed(t) === fixed(targets[0])),
        'Keep the same prescribed palette and type across applications',
      )
    }
    return
  }
  if (s.artDirection >= 4 && require('./commission').publicPage(s.discovery?.baseline?.arrival)) return
  if (s.referenceMode !== 'structure')
    assert(
      supplied.size >= Math.min(n, targets.length),
      'Use distinct supplied references before adding other leads',
    )
  // A shared face, ink or ground can be right for the job. Inspect the
  // first reading and use, rather than demanding cosmetic variation.
  if (s.artDirection >= 2) return
  for (let i = 1; i < targets.length; i++)
    for (const other of targets.slice(0, i)) {
      const t = targets[i]
      assert(t.source !== other.source, 'Select a different style source per direction')
      if (s.artDirection)
        assert(t.typeSource !== other.typeSource, 'Study a different lettering source for each direction')
      assert(!similarColors(t, other), 'Color roles and coverage too similar. Find another visual source')
      assert(
        t.display.match !== 'exact' ||
          other.display.match !== 'exact' ||
          normalize(t.display.sourceName) !== normalize(other.display.sourceName),
        'Choose a different display construction in research',
      )
    }
}
// A palette observed in a poster need not include a readable text colour.
// Allow one low-chroma utility ink with sufficient contrast against an actual
// working colour. Runtime tests still check every painted pair.
function relatedPalette(palette, colors, allowInk = false, allowAccent = false) {
  const tones = palette.map((c) => lab(rgb(c)))
  const unrelated = tones
    .map((tone, i) => ({ tone, i }))
    // An applied contrast adjustment must not buy another full adjustment.
    .filter(
      ({ tone }) =>
        !colors.some(
          (sample) =>
            dist(tone, lab(rgb(sample.value))) <= 0.15 &&
            (!sample.sampled || dist(tone, lab(rgb(sample.sampled))) <= 0.15),
        ),
    )
  if (!unrelated.length) return true
  if (!allowInk || unrelated.length !== 1) return false
  const {
    tone: [, a, b],
    i,
  } = unrelated[0]
  // A new accent may accompany a recognisable ground and ink. A tinted
  // duplicate of the ground is not a second anchor.
  if (allowAccent && tones.some((x, j) => j !== i && tones.some((y, k) => k !== i && dist(x, y) > 0.3)))
    return true
  if (Math.hypot(a, b) > 0.06) return false
  const values = palette.map((hex) => {
    const [r, g, b] = rgb(hex)
    return 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b] + 0.05
  })
  return values.some((v) => Math.max(v, values[i]) / Math.min(v, values[i]) >= 4.5)
}
function inspect(
  target,
  d,
  sheet,
  editable,
  dest,
  interpret = false,
  frames = {},
  flexible = false,
  byRole = false,
  allowAccent = false,
) {
  const palette = d.palette.map((c) => c.toUpperCase())
  if (flexible) {
    assert(
      new Set(palette).size === palette.length && relatedPalette(palette, target.colors, byRole, allowAccent),
      'Derive the working inks from the chosen material or research. Treat image colours separately',
    )
  } else
    assert(
      palette.length === target.colors.length && target.colors.every((c) => palette.includes(c.value)),
      'Use the measured anchor palette. Check target.colors[].value',
    )
  fs.copyFileSync(target.fieldFile, path.join(dest, 'field.png'))
  const shares = proportions(sheet, target.colors)
  const errors = []
  let drift = 0
  target.shares.forEach((v, i) => {
    drift += Math.max(0, v - shares[i])
    // Keep recorded proportions for comparison. A printed reference or
    // cover does not prescribe the amount of ink in an application.
    if (byRole) return
    if (v >= 2 && shares[i] < v * 0.15) errors.push('Missing visible area for ' + target.colors[i].role)
    if (shares[i] > v + 18) errors.push('Overused ' + target.colors[i].role)
  })
  if (!byRole && drift > 25)
    errors.push('Color coverage deviates by ' + Math.round(drift) + ' percentage points')
  const info = { shares, drift: Math.round(drift * 10) / 10 }
  for (const role of ['display', 'body']) {
    const chosen = d.typeProof[role],
      source = target[role]
    const { family, file } = chosen
    const f = inside(editable, file)
    const bytes = fs.readFileSync(f)
    const vector =
      role === 'display' && /\.svg$/i.test(file) && /<svg\b/i.test(bytes.toString('utf8', 0, 1024))
    assert(
      vector ||
        (/\.(woff2?|otf|ttf)$/i.test(file) &&
          bytes.length > 256 &&
          [0x10000, 0x4f54544f, 0x774f4646, 0x774f4632, 0x74746366].includes(bytes.readUInt32BE(0))),
      'Provide the actual font or custom display artwork in editable',
    )
    if (role === 'body') assert(family === d.textFamily, 'Reading face must match typeProof')
    if (source.match === 'exact')
      assert(
        !vector && family.toLowerCase() === source.sourceName.toLowerCase(),
        'Restore the named ' + role + ' face ' + source.sourceName,
      )
    const metric = ink(cut(frames[role] || sheet, chosen.rect, path.join(dest, role + '-result.png')))
    const delta = metric.density - source.density
    if (!byRole && Math.abs(delta) > Math.max(10, source.density * 0.45))
      errors.push(role + ' ink density ' + metric.density + '% vs ' + source.density + '%')
    info[role] = { ...metric, assetHash: hash(bytes), vector }
    fs.copyFileSync(source.crop, path.join(dest, role + '-source.png'))
  }
  if (interpret) {
    if (!flexible) assert(shares.filter((v) => v > 0).length >= 2, 'Use the studied colours in the artwork')
    info.review = errors
  } else assert(!errors.length, 'Compare rendered pixels with the reference: ' + errors.join(', '))
  write(path.join(dest, 'comparison.json'), info)
  return info
}
function verifyKit(b, tokens, manifest) {
  if (!b.styleComparison) return
  for (const role of ['display', 'body']) {
    const { family, weight } = b.typeProof[role]
    const { vector, assetHash } = b.styleComparison[role]
    assert(Object.values(manifest).includes(assetHash), 'Carry original ' + role + ' asset into the kit')
    if (!vector)
      assert(
        Object.values(tokens.typography).some((t) => t.family === family && Number(t.weight) === weight),
        'Use approved ' + role + ' family and weight',
      )
  }
}
module.exports = {
  relatedPalette,
  validateSet,
  normalize,
  schema,
  typeProof,
  prepare,
  measure,
  inspect,
  verifyKit,
  ink,
  proportions,
}
