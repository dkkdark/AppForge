const fs = require('node:fs'),
  path = require('node:path')
const { PNG } = require('pngjs')
const { assert, evidencePng: png, diagnosticPng, hash, write, withImages } = require('./files')
const { signature, similarity, compare } = require('./signals')
const { computeVisualRichness, detectLayoutSkeleton } = require('./inspect')
const { sample } = require('./atelier')
const { layers } = require('./contracts')
const fingerprint = (image) => hash(png(image).data)
const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, '')
function identity(s, id, d, dest, archive) {
  const slot = id.replace('identity-', 'author-')
  const assigned = s.field.investigations[+id.split('-')[1] - 1]?.sourceIds
  const regions = new Set(),
    sources = new Map(),
    used = new Set()
  const sheets = d.studies
  assert(
    sheets[d.selected] &&
      new Set(sheets.map((v) => norm(v.principle))).size >= 2,
    'Compare two constructions and select one',
  )
  for (const [key, entry] of Object.entries(d.decisions)) {
    const ref = s.field.references.find((r) => r.id === entry.sourceId)
    assert(
      ref && (!assigned || assigned.includes(ref.id)),
      'Use assigned works',
    )
    const [x, y, w, h] = entry.region
    if (!sources.has(ref.id)) sources.set(ref.id, png(ref.image))
    const src = sources.get(ref.id)
    assert(
      w >= 16 && h >= 16 && x + w <= src.width && y + h <= src.height,
      'Region outside source or too small',
    )
    regions.add(JSON.stringify([ref.id, x, y, w, h]))
    const crop = new PNG({ width: w, height: h })
    PNG.bitblt(src, crop, x, y, w, h, 0, 0)
    entry.crop = path.join(dest, key + '.png')
    fs.writeFileSync(entry.crop, PNG.sync.write(crop))
    entry.swatches = sample(ref.image, entry.region).slice(0, 4)
  }
  assert(
    sources.size >= 2 &&
      regions.size >= 3 &&
      (!assigned || assigned.slice(0, 2).every((r) => sources.has(r))),
    'Use both starting works and three specific regions',
  )
  for (const ref of s.field.references) used.add(fingerprint(ref.image))
  for (const item of Object.values(s.identities))
    for (const sheet of item.studies) used.add(fingerprint(sheet.file))
  for (const [i, sheet] of sheets.entries()) {
    sheet.file = archive(sheet.file, 'study-' + i + '.png', true)
    const sig = fingerprint(sheet.file)
    assert(!used.has(sig), 'Draw original, separate studies')
    used.add(sig)
  }
  const src = png(sheets[d.selected].file)
  const [x, y, w, h] = d.markRegion
  assert(
    w >= 16 && h >= 16 && x + w <= src.width && y + h <= src.height,
    'Locate the mark on the selected sheet',
  )
  const crop = new PNG({ width: w, height: h })
  PNG.bitblt(src, crop, x, y, w, h, 0, 0)
  d.imprint = imprint(crop)
  if (!s.fixedMark && !s.atlases) {
    for (const old of Object.values(s.identities))
      assert(
        overlap(old.imprint, d.imprint) < 0.91,
        'The chosen sign repeats an existing silhouette. Try the other construction or redraw it.',
      )
  }
  d.markFile = path.join(dest, 'imprint.png')
  fs.writeFileSync(d.markFile, PNG.sync.write(crop))
  s.identities[slot] = d
  write(path.join(dest, 'IDENTITY.json'), d)
}
function boards(s, id, d, archive) {
  const seen = new Set(
    [
      ...s.field.references.map((v) => v.image),
      ...s.identities[id].studies.map((v) => v.file),
      ...(s.atlases
        ? [s.atlases[id].sheet, s.atlases[id].art.file, s.atlases[id].web.file]
        : []),
    ].map(fingerprint),
  )
  for (const key of ['mobile', 'structure', 'secondary'])
    d[key] = archive(d[key], key + '.png', true)
  for (const file of [
    d.screen,
    d.toolkit,
    d.mobile,
    d.structure,
    d.secondary,
    ...d.trials.map((t) => t.image),
  ]) {
    const key = fingerprint(file)
    assert(
      !seen.has(key),
      'Draw distinct studies, identity, toolkit, screen, small screen, structure and secondary state',
    )
    seen.add(key)
  }
  const a = png(d.screen),
    b = png(d.structure),
    m = png(d.mobile)
  assert(
    a.width === b.width && a.height === b.height,
    'Show the same canvas without media',
  )
  assert(m.width < m.height, 'Supply a narrow portrait composition')
  const allowed = s.field.investigations[+id.split('-')[1] - 1]?.sourceIds
  if (allowed)
    assert(
      Object.keys(d.references).every((k) => allowed.includes(k)),
      'Cite only the assigned packet',
    )
}
// Compare the distribution of edges on a stripped layout. A reversed ground
// or a flat palette change should not conceal an otherwise identical hierarchy.
function edges(file, noiseFloor = 0, allowEmpty = false) {
  const { width: w, height: h, data } = allowEmpty ? diagnosticPng(file) : png(file)
  const bins = Array(12 * 12).fill(0)
  const gray = (i) =>
    ((data[i] * 0.213 + data[i + 1] * 0.715 + data[i + 2] * 0.072) *
      data[i + 3]) /
      255 +
    255 -
    data[i + 3]
  for (let y = 1; y < h; y++)
    for (let x = 1; x < w; x++) {
      const i = 4 * (y * w + x),
        v = gray(i)
      const gradient = Math.abs(v - gray(i - 4)) + Math.abs(v - gray(i - 4 * w))
      bins[Math.floor((y * 12) / h) * 12 + Math.floor((x * 12) / w)] +=
        Math.max(0, Math.min(96, gradient) - noiseFloor)
    }
  const total = bins.reduce((a, b) => a + b, 0)
  if (!total && noiseFloor) return edges(file, 0, allowEmpty)
  // An edge-free preview still has measurable ground and color evidence.
  if (!total && allowEmpty) return bins
  assert(total > 0, 'Missing structure')
  return bins.map((n) => n / total)
}
// Paired ink masks are independent of scale, background polarity and hue.
function imprint({ width: w, height: h, data }) {
  const field = Array(72 * 24).fill(0),
    counts = field.slice()
  const low = [255, 255, 255],
    high = [0, 0, 0]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x)
      for (let k = 0; k < 3; k++) {
        const v = (data[i + k] * data[i + 3]) / 255 + 255 - data[i + 3]
        low[k] = Math.min(low[k], v)
        high[k] = Math.max(high[k], v)
      }
    }
  const range = high.map((v, k) => v - low[k]),
    peak = Math.max(...range),
    channel = range.indexOf(peak)
  assert(peak > 4, 'Mark region is empty')
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x),
        cell = Math.floor((y * 24) / h) * 72 + Math.floor((x * 72) / w)
      field[cell] +=
        ((data[i + channel] * data[i + 3]) / 255 +
          255 -
          data[i + 3] -
          low[channel]) /
        peak
      counts[cell]++
    }
  return field.map((v, i) => Math.round((v * 255) / (counts[i] || 1)))
}
function overlap(a, b) {
  assert(a.length === b.length, 'Incompatible imprint')
  const distance = (flip) =>
    a.reduce(
      (total, x, i) => total + Math.abs(x - (flip ? 255 - b[i] : b[i])),
      0,
    ) /
    (255 * a.length)
  return +(1 - Math.min(distance(false), distance(true))).toFixed(3)
}
function cosine(a, b) {
  let dot = 0,
    na = 0,
    nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na && nb ? +(dot / Math.sqrt(na * nb)).toFixed(3) : 0
}
function rowProfile(bins) {
  const rows = Array(12).fill(0)
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) rows[y] += bins[y * 12 + x]
  return rows
}
function colProfile(bins) {
  const cols = Array(12).fill(0)
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) cols[x] += bins[y * 12 + x]
  return cols
}
// Pair diagnostics need only the bitmap measurements. Use the same analysis
// functions as inspectBoard without requiring separate evidence admission.
function boardProfile(file) {
  const image = diagnosticPng(file)
  return {
    width: image.width,
    height: image.height,
    visualRichness: computeVisualRichness(image),
    layoutSkeleton: detectLayoutSkeleton(image),
  }
}

// Flag only genuine visual/layout convergence (near-identical clones).
// Never penalize calm neutral grounds, minimal layouts, or valid style choices.
function diversityReasons(left, right, metrics) {
  const reasons = []
  if (metrics.colorOverlap >= 0.85 && metrics.coarseLayout >= 0.92)
    reasons.push('high-color-and-layout-convergence')
  return reasons
}

// Evaluate one viewport at a time. Never include private paths or pixel profiles in the result.
function evaluateVariantDiversity(variants) {
  assert(Array.isArray(variants), 'Supply an array of variants')
  return withImages(() => evaluateViewport(variants))
}

function evaluateViewport(variants) {
  const ids = new Set()
  const boards = variants.map(({ id, image }) => {
    assert(typeof id === 'string' && id.trim() && !ids.has(id), 'Supply unique nonempty variant IDs')
    ids.add(id)
    assert(typeof image === 'string' && path.isAbsolute(image) && image.endsWith('.png'),
      'Supply an absolute PNG path for each variant')
    return boardProfile(image)
  })
  const pairs = []
  for (let i = 0; i < variants.length; i++) {
    for (let j = i + 1; j < variants.length; j++) {
      const a = variants[i]
      const b = variants[j]
      const metrics = compare(a.image, b.image)
      const reasons = diversityReasons(boards[i], boards[j], metrics,
        a.compositionArchetype, b.compositionArchetype)
      pairs.push({
        a: a.id, b: b.id,
        colorOverlap: metrics.colorOverlap,
        coarseLayout: metrics.coarseLayout,
        investigate: reasons.length > 0,
        reasons,
      })
    }
  }
  return {
    investigate: pairs.some((pair) => pair.investigate),
    pairs,
    variants: boards.map(({ visualRichness, layoutSkeleton }, i) => ({
      id: variants[i].id, visualRichness, layoutSkeleton,
    })),
  }
}

function frameStructure(first, second) {
  // Film grain and fabric texture otherwise fill every bin equally and
  // produce high correlations even for disjoint page layouts.
  const noiseFloor = 16
  const left = edges(first, noiseFloor, true)
  const right = edges(second, noiseFloor, true)
  const edgeOverlap = left.reduce((v, n, i) => v + Math.min(n, right[i]), 0)
  const edgeCosine = cosine(left, right)
  // Two rich images distribute edges almost everywhere. Subtract the uniform
  // component to measure whether the peaks actually line up across cells.
  const centered = bins => bins.map(v => v - 1 / bins.length)
  const edgeAlignment = cosine(centered(left), centered(right))
  const rowCorr = cosine(rowProfile(left), rowProfile(right))
  const colCorr = cosine(colProfile(left), colProfile(right))
  const structureOverlap = 0.5 * edgeCosine + 0.3 * rowCorr + 0.2 * colCorr
  return {
    ...similarity(signature(first), signature(second)),
    edgeOverlap: +edgeOverlap.toFixed(3),
    edgeCosine,
    edgeAlignment,
    structureOverlap: +structureOverlap.toFixed(3),
  }
}

// A uniform background alone can look very similar. Require edge evidence too.
function sameWireframe(row) {
  // Retain direct edge matches and corroborated inverse layouts. If both
  // density maps are effectively uncorrelated, leave coarse similarity for
  // the jury to resolve. Legacy reports have no alignment measurement.
  if (row.narrow?.edgeOverlap >= 0.8 && row.narrow?.edgeAlignment >= 0.8)
    return true
  if (row.edgeAlignment < 0.2 && row.narrow?.edgeAlignment < 0.2 &&
      row.edgeOverlap < 0.8 && row.narrow.edgeOverlap < 0.8 &&
      !row.surface?.clustered && row.polarityInvariantLayout < 0.88)
    return false
  return (
    row.surface?.clustered ||
    row.edgeOverlap >= 0.8 ||
    row.structureOverlap >= 0.84 ||
    (row.structureOverlap >= 0.75 &&
      ((row.coarseLayout >= 0.88 && row.colorOverlap >= 0.72) ||
        (row.coarseLayout >= 0.91 && row.narrow?.coarseLayout >= 0.9))) ||
    (row.polarityInvariantLayout >= 0.88 && row.edgeOverlap >= 0.62) ||
    (row.structureOverlap >= 0.78 && row.narrow?.structureOverlap >= 0.84)
  )
}

function frameDiagnostics(first, second, metrics, left, right, firstType, secondType) {
  const reasons = diversityReasons(
    left || boardProfile(first), right || boardProfile(second), metrics, firstType, secondType,
  )
  return { ...metrics, reasons, investigate: metrics.investigate || reasons.length > 0 }
}

function contrastFast(a, b, left = {}, right = {}) {
  const desktop = frameDiagnostics(
    a[0], b[0], frameStructure(a[0], b[0]), left.screen, right.screen,
    left.compositionArchetype, right.compositionArchetype,
  )
  const narrow = frameDiagnostics(
    a[2], b[2], frameStructure(a[2], b[2]), left.mobile, right.mobile,
    left.compositionArchetype, right.compositionArchetype,
  )
  narrow.investigate ||= narrow.structureOverlap >= 0.84
  const pair = { ...desktop, narrow }
  pair.investigate = desktop.investigate || narrow.investigate ||
    sameWireframe(pair) || desktop.edgeOverlap >= 0.78
  return pair
}
function contrast(a, b) {
  const left = edges(a[3]),
    right = edges(b[3])
  const layout = +left
    .reduce((v, n, i) => v + Math.min(n, right[i]), 0)
    .toFixed(3)
  const desktop = frameDiagnostics(a[0], b[0], similarity(signature(a[0]), signature(b[0])))
  const small = frameDiagnostics(a[2], b[2], similarity(signature(a[2]), signature(b[2])))
  return {
    ...desktop,
    narrow: small,
    edgeOverlap: layout,
    investigate: desktop.investigate || small.investigate || layout >= 0.78,
  }
}
function challenge(s, d) {
  const tooClose = s.similarity.filter((v) => v.investigate)
  for (const v of tooClose)
    assert(
      Object.hasOwn(d.risks, v.a + '-' + v.b),
      'Explain each flagged pair by its exact label key',
    )
  const shared = layers.filter(
    (k) => !(s.fixedMark && k === 'mark') && !d.layers[k].distinct,
  )
  const sameComposition = !d.layers.composition.distinct
  const collision = s.similarity.find(
    (v) =>
      (!s.fixedMark && v.markOverlap >= 0.91) ||
      v.edgeOverlap >= 0.9 ||
      (v.investigate && v.edgeOverlap >= 0.78),
  )
  if (
    !d.distinctPremises ||
    sameComposition ||
    (collision && !s.atlases) ||
    shared.length >= 4
  ) {
    return (
      'Reconstruct the first view and task model. ' +
      (collision ? 'Redraw the repeated mark or image-free structure. ' : '') +
      'Reconsider ' +
      [...shared, 'reading order'].join(', ') +
      '. ' +
      d.layers.composition.evidence
    )
  }
}
function exportBoards(s, dest) {
  assert(
    s.stage === 'design-ready' && s.scope === 'design',
    'Only reviewed designs can be exported',
  )
  if (s.preview === 'staged') return require('./studio-v3').exportBoards(s, dest)
  if (s.preview === 'studio') return require('./studio-v2').exportBoards(s, dest)
  const selected = s.selected,
    identity = s.identities?.[s.selectedId]
  fs.mkdirSync(dest)
  const copy = (src, name) =>
    fs.copyFileSync(src, path.join(dest, name), fs.constants.COPYFILE_EXCL)
  if (s.preview === 'fast') {
    for (const key of ['screen', 'toolkit', 'mobile', 'secondary'])
      if (selected[key]) copy(selected[key], key + '.png')
    require('./sources').deliver(s, s.selectedId, dest, 'design')
    write(path.join(dest, 'system.json'), {
      name: selected.thesis,
      movement: selected.movement,
      designConcept: selected.designConcept || selected.signatureMotif,
      signatureInteraction: selected.signatureInteraction,
      roles: selected.colors,
      type: selected.typography,
      compositionProvenance: selected.compositionProvenance,
      elementProvenance: selected.elementProvenance,
      antiSlopCheck: selected.antiSlopCheck,
      refinements: s.refinements?.[s.selectedId] || [],
      inferredImprovement: s.field?.inferredImprovement,
      editorial: s.discovery?.editorial,
    })
    return { stage: s.stage, folder: path.resolve(dest), implementation: false }
  }
  for (const key of ['screen', 'toolkit', 'mobile', 'secondary', 'structure'])
    copy(selected[key], key + '.png')
  copy(identity.studies[identity.selected].file, 'identity.png')
  identity.studies.forEach((v, i) => copy(v.file, 'study-' + i + '.png'))
  const supplements = (s.craft.supplements || []).map(
    ({ name, purpose, file }) => {
      const target = 'extra-' + name + '.png'
      copy(file, target)
      return { file: target, purpose, sha256: hash(fs.readFileSync(file)) }
    },
  )
  if (s.game?.scenePreview)
    require('./blender').deliver(selected, dest, 'design')
  require('./sources').deliver(s, s.selectedId, dest, 'design')
  if (s.editorial) require('./editorial').save(s, dest, copy)
  const sourceProof = path.join(s.craft.study, 'board-proof.json')
  copy(sourceProof, 'board-proof.json')
  if (s.atlases)
    require('./aesthetic').save(dest, s.atlases[s.selectedId], selected)
  if (selected.transfer) {
    // Reference imagery stays private. Export reproducible coordinates and measurements.
    write(
      path.join(dest, 'transfer.json'),
      Object.fromEntries(
        Object.entries(selected.transfer).map(
          ([k, { crop, screenFile, mobileFile, ...details }]) => [k, details],
        ),
      ),
    )
  }
  write(path.join(dest, 'system.json'), {
    name: selected.thesis,
    roles: s.craft.colors,
    studies: identity.studies.map((v, i) => ({
      file: 'study-' + i + '.png',
      principle: v.principle,
      selected: i === identity.selected,
    })),
    studyDecision: identity.reason,
    type: selected.typography,
    applications: selected.layerTrace,
    boardRules: selected.boardRules,
    exceptions: selected.restraint,
    supplements,
    review: s.designReview,
  })
  return { stage: s.stage, folder: path.resolve(dest), implementation: false }
}
module.exports = {
  evaluateVariantDiversity,
  edges,
  imprint,
  overlap,
  identity,
  boards,
  contrast,
  contrastFast,
  sameWireframe,
  challenge,
  exportBoards,
}
