const { assert, diagnosticPng } = require('./files')
const { colors } = require('./signals')

function axes(game) {
  return [
    'references',
    'composition',
    'palette',
    'typography',
    'material',
    'content',
    'interaction',
    'mobile',
    'originality',
    ...(game ? ['playRead', 'consequence'] : ['journey']),
  ]
}

function prompt(role, game) {
  const guide = '\nRead skills/aesthetic-studio/foundations/craft-loop.md. '
  if (role === 'discover')
    return (
      guide +
      'Differentiate by decision, viewpoint, visual medium and phone sequence. Name the artifact that makes each route impossible to relabel. For web set format to workspace for task tools, publication for content-led pages.\n'
    )
  if (role === 'research')
    return (
      guide +
      'Check source pixels, capture a counterexample and derive relationships. Separate observations from inventions. Use PNG for sampled sources. For each investigation assign a distinct leadSourceId from the portfolio, a distinct verified displayFamily with localized glyphs, and colorRelationship describing ground, ink and competing accents by area and purpose.\n'
    )
  if (role === 'author')
    return (
      guide +
      (game
        ? ''
        : 'On reviewed local sources also run forge.js craft-web editable and resolve its risks. ') +
      'Use the displayFamily in data.inquiry and study its leadSourceId and colorRelationship. Run the preflight on the rendered images. Include contrastPairs for screen and mobile: in EACH view locate both ordinary text (kind text) and a different essential control or state (kind text for its label, graphic for a necessary shape). Use foreground and background keys of colors, and tight region [x,y,width,height] in actual PNG pixels containing both colors. Use solid interiors away from antialiasing. Report genuine roles only. For a deliberately wordless view measure two essential graphics and explain it in intentionalDefault. Check with forge.js craft-check response.json. Repair before submission.\n'
    )
  if (role === 'jury' || role === 'art')
    return (
      guide +
      'Inspect every view at native scale before reading diagnostics. Fill craftReview for ' +
      axes(game).join(', ') +
      '. Give specific location, visible evidence and effect per axis. In references cite two distinct portfolio IDs and what changed. Mark repair with a concrete retest for every consequential defect. Compare the nearest lookalikes without color. Recheck previous defects and collateral regressions.\n'
    )
  return (
    guide +
    (game
      ? ''
      : 'Check trusted local HTML with forge.js craft-web DIR [entry] at four widths. Inspect unresolved regions manually. ') +
    'Retest the selected design in real states including interruption, failure and recovery.\n'
  )
}

// Compare declared inks only where the author says they meet. Comparing
// every palette permutation would reject legitimate neighboring surfaces.
function coverage(image, region, hex, nearest) {
  const [x, y, w, h] = region
  const rgb = Buffer.from(hex.slice(1), 'hex')
  let hits = 0
  for (let row = y; row < y + h; row++) {
    for (
      let i = (row * image.width + x) * 4, end = i + 4 * w;
      i < end;
      i += 4
    ) {
      if (
        image.data[i + 3] === 255 &&
        Math.abs(image.data[i] - rgb[0]) <= 8 &&
        Math.abs(image.data[i + 1] - rgb[1]) <= 8 &&
        Math.abs(image.data[i + 2] - rgb[2]) <= 8
      ) {
        hits++
        if (nearest && nearest.distance !== 0) {
          const distance =
            Math.abs(image.data[i] - rgb[0]) +
            Math.abs(image.data[i + 1] - rgb[1]) +
            Math.abs(image.data[i + 2] - rgb[2])
          if (distance < nearest.distance) {
            nearest.distance = distance
            nearest.hex = '#' + image.data.subarray(i, i + 3).toString('hex')
          }
        }
      }
    }
  }
  return hits
}

function check(d, resolve = (file) => file) {
  assert(
    Object.keys(d.colors).length <= 64,
    'Keep core palette roles focused (max 64)',
  )
  const roles = colors(d.colors)
  const images = new Map()
  assert(
    Array.isArray(d.contrastPairs) && d.contrastPairs.length <= 32,
    'Supply contrastPairs',
  )
  const results = d.contrastPairs.map(
    ({ view, label, region, foreground, background, kind }) => {
      assert(
        ['screen', 'mobile', 'secondary', 'setup', 'outcome'].includes(view) &&
          ['text', 'large', 'graphic'].includes(kind) &&
          label?.trim(),
        'Invalid contrast pair',
      )
      if (!images.has(view)) images.set(view, diagnosticPng(resolve(d[view])))
      const image = images.get(view)
      const name = view + ' / ' + label
      assert(
        Array.isArray(region) &&
          region.length === 4 &&
          region.every((v) => Number.isInteger(v) && v >= 0),
        name + ' needs a PNG region',
      )
      const [x, y, w, h] = region
      assert(
        w &&
          h &&
          x + w <= image.width &&
          y + h <= image.height &&
          w * h <= (image.width * image.height) / 4,
        name + ' needs a tight region within the PNG',
      )
      assert(
        Object.hasOwn(roles, foreground) && Object.hasOwn(roles, background),
        name + ' needs actual color role keys',
      )
      const a = roles[foreground],
        b = roles[background]
      const ratio =
        (Math.max(a.luminance, b.luminance) + 0.05) /
        (Math.min(a.luminance, b.luminance) + 0.05)
      const minimum = kind === 'text' ? 4.5 : 3
      const nearInk = { distance: Infinity },
        nearSurface = { distance: Infinity }
      const hits = [
        coverage(image, region, a.hex, nearInk),
        coverage(image, region, b.hex, nearSurface),
      ]
      const issues = []
      if (ratio < minimum) issues.push('contrast below ' + minimum)
      if (hits[0] < 3 || hits[1] < 3)
        issues.push('missing solid ink or surface in region')
      let renderedRatio = null
      if (nearInk.hex && nearSurface.hex) {
        const actual = colors({ ink: nearInk.hex, surface: nearSurface.hex })
        const [dark, light] = [
          actual.ink.luminance,
          actual.surface.luminance,
        ].sort((a, b) => a - b)
        renderedRatio = (light + 0.05) / (dark + 0.05)
        if (renderedRatio < minimum && ratio >= minimum)
          issues.push('nearest rendered colors below ' + minimum)
      }
      return {
        view,
        label,
        region,
        kind,
        renderedRatio,
        inks: [a.hex, b.hex],
        hits,
        ratio: +ratio.toFixed(5),
        minimum,
        issues,
      }
    },
  )
  for (const view of ['screen', 'mobile']) {
    const rows = results.filter((r) => r.view === view)
    const wordless =
      rows.every((r) => r.kind === 'graphic') &&
      d.intentionalDefault?.trim().length >= 25
    assert(
      (rows.some((r) => r.kind === 'text') || wordless) &&
        new Set(rows.map((r) => r.label.trim().toLowerCase())).size >= 2 &&
        new Set(rows.map((r) => r.region.join())).size >= 2,
      view +
        ' needs ordinary text and a second distinct control or state region',
    )
  }
  return { passed: results.every((r) => !r.issues.length), results }
}

function review(record, portfolio) {
  const entries = Object.entries(record.craftReview)
  const unique = new Set(
    entries.map(([, r]) => r.evidence.trim().toLowerCase()),
  )
  assert(unique.size === entries.length, 'Give distinct evidence for each axis')
  const cited = record.craftReview.references.evidence
  const contains = (id) =>
    cited
      .split(id)
      .some(
        (before, i, parts) =>
          i < parts.length - 1 &&
          !/[\p{L}\p{N}_-]$/u.test(before) &&
          !/^[\p{L}\p{N}_-]/u.test(parts[i + 1]),
      )
  assert(
    portfolio.inspirations.filter((i) => contains(i.id)).length >= 2,
    'Compare two distinct portfolio IDs in references evidence',
  )
  return entries
    .filter(([, r]) => r.status === 'repair')
    .map(([key, r]) => key + ' — ' + r.evidence)
}

// A citation must lead to the actual swatch, even when the file is a
// photograph. Sampled captures use PNG to avoid a second lossy conversion.
function verifySamples(portfolio) {
  const sources = new Map(
    portfolio.inspirations.map((i) => [i.id.trim(), i.image]),
  )
  const grouped = new Map()
  for (const { hex, sourceId } of portfolio.sampledColors) {
    if (!grouped.has(sourceId)) grouped.set(sourceId, new Set())
    grouped.get(sourceId).add(parseInt(hex.slice(1), 16))
  }
  for (const [id, pending] of grouped) {
    const file = sources.get(id)
    assert(
      file && /\.png$/i.test(file),
      'Use a PNG capture for sampled source ' + id,
    )
    const { data } = diagnosticPng(file)
    for (let i = 0; i < data.length && pending.size; i += 4)
      if (data[i + 3] === 255) pending.delete(data.readUInt32BE(i) >>> 8)
    assert(
      !pending.size,
      'Missing exact opaque sample in ' +
        id +
        ': ' +
        [...pending]
          .map((n) => '#' + n.toString(16).padStart(6, '0'))
          .join(', '),
    )
  }
}

function palette(imageFile, palette) {
  const image = diagnosticPng(imageFile)
  const area = [0, 0, image.width, image.height]
  return Object.fromEntries(
    [...new Set(Object.values(palette))].map((hex) => [
      hex,
      coverage(image, area, hex),
    ]),
  )
}
module.exports = { axes, prompt, check, review, verifySamples, palette }
