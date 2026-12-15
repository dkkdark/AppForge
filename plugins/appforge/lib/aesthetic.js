const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { assert, png, hash, write } = require('./files')
const { sample } = require('./atelier')
const { crop, measure } = require('./transfer')
const { signature, similarity } = require('./signals')
const fingerprint = (img) => hash(img.data)
function detail(img, region, dest, name) {
  const window = crop(img, region)
  const ink = measure(window, 'ink')
  const file = path.join(dest, name + '.png')
  fs.writeFileSync(file, PNG.sync.write(window))
  return { file, ink, digest: fingerprint(window) }
}
function checkInventory(inventory, entries) {
  const expected = Object.keys(inventory)
  assert(
    Object.keys(entries).length === expected.length &&
      expected.every((k) => Object.hasOwn(entries, k)),
    'Draw and account for every inventoried element',
  )
}
// A source is evidence of a relationship. Its appearance is never a target.
function draw(s, id, d, dest, archive) {
  const slot = id.replace('aesthetic-', 'author-')
  checkInventory(s.discovery.inventory, d.elements)
  assert(
    d.art.source !== d.web.source &&
      d.art.principle.trim() !== d.web.principle.trim(),
    'Combine independent art and interface observations',
  )
  const used = new Set(s.field.references.map((v) => fingerprint(png(v.image))))
  for (const other of Object.values(s.atlases))
    used.add(fingerprint(png(other.sheet)))
  const inputs = new Set()
  for (const key of ['art', 'web']) {
    const ref = d[key]
    ref.file = archive(ref.file, key + '.png', true)
    const img = png(ref.file)
    if (s.visual && key === 'art') require('./visual').artwork(s, ref, img)
    assert(!inputs.has(fingerprint(img)), 'Use two different visual references')
    inputs.add(fingerprint(img))
    used.add(fingerprint(img))
    ref.detail = detail(img, ref.region, dest, key + '-detail')
    ref.samples = sample(ref.file, ref.region).slice(0, 6)
  }
  d.sheet = archive(d.sheet, 'component-atlas.png', true)
  const img = png(d.sheet)
  assert(!used.has(fingerprint(img)), 'Draw a new component sheet')
  const seen = new Set()
  for (const [k, v] of Object.entries(d.elements)) {
    v.detail = detail(img, v.region, dest, 'element-' + k)
    assert(!seen.has(v.detail.digest), 'Provide separate drawings for ' + k)
    seen.add(v.detail.digest)
  }
  const t = d.transition
  assert(
    Object.hasOwn(d.elements, t.element),
    'Name a drawn control for the state change',
  )
  t.idle = detail(img, t.before, dest, 'before')
  t.changed = detail(img, t.after, dest, 'after')
  assert(t.idle.digest !== t.changed.digest, 'Show a visible change of state')
  d.samples = sample(d.sheet)
  d.diagnostics = diagnose(d, d.sheet)
  s.atlases[slot] = d
  write(path.join(dest, 'COMPONENT_AESTHETIC_BOARD.json'), d)
}
function diagnose(atlas, file) {
  const rendered = signature(file)
  return ['art', 'web'].map((kind) => {
    const ref = atlas[kind]
    const score = similarity(signature(ref.file), rendered)
    return { kind, ...score, checkPalette: score.colorOverlap > 0.6 }
  })
}
function trace(atlas, d, dest) {
  checkInventory(atlas.elements, d.applications)
  const views = new Map(),
    used = new Set()
  for (const [k, item] of Object.entries(d.applications)) {
    if (!views.has(item.view)) views.set(item.view, png(d[item.view]))
    item.detail = detail(
      views.get(item.view),
      item.region,
      dest,
      'application-' + k,
    )
    assert(!used.has(item.detail.digest), 'Repeated application for ' + k)
    used.add(item.detail.digest)
    item.drawing = atlas.elements[k].detail.file
  }
  assert(
    views.has('screen'),
    'Show at least one construction on the actual first view',
  )
  d.referenceDiagnostics = diagnose(atlas, d.screen)
  write(path.join(dest, 'COMPONENT_HANDOFF.json'), {
    applications: d.applications,
    diagnostics: d.referenceDiagnostics,
  })
}
function implementation(selected, rendered, captures, dest) {
  checkInventory(selected.applications, rendered)
  const seen = new Set()
  for (const [k, r] of Object.entries(rendered)) {
    assert(captures[r.capture], 'Choose a recorded runtime capture for ' + k)
    const result = detail(
      png(captures[r.capture]),
      r.region,
      dest,
      'runtime-' + k,
    )
    assert(!seen.has(result.digest), 'Locate distinct implemented elements')
    seen.add(result.digest)
    r.detail = result
    r.original = selected.applications[k].drawing
    r.design = selected.applications[k].detail.file
  }
  write(path.join(dest, 'RENDERED_COMPONENTS.json'), rendered)
}
function save(dest, atlas, selected) {
  fs.copyFileSync(
    atlas.sheet,
    path.join(dest, 'component-atlas.png'),
    fs.constants.COPYFILE_EXCL,
  )
  const elements = path.join(dest, 'elements')
  fs.mkdirSync(elements)
  const copy = (src, name) =>
    fs.copyFileSync(
      src,
      path.join(elements, name + '.png'),
      fs.constants.COPYFILE_EXCL,
    )
  for (const [id, part] of Object.entries(atlas.elements)) {
    copy(part.detail.file, id + '-drawing')
    copy(selected.applications[id].detail.file, id + '-application')
  }
  copy(atlas.transition.idle.file, 'state-before')
  copy(atlas.transition.changed.file, 'state-after')
  const portable = ({ file, detail, samples, ...v }) => v
  const strip = (items) =>
    Object.fromEntries(
      Object.entries(items).map(([k, { drawing, ...v }]) => [k, portable(v)]),
    )
  write(path.join(dest, 'lineage.json'), {
    art: portable(atlas.art),
    web: portable(atlas.web),
    subject: atlas.subject,
    operation: atlas.operation,
    transformation: atlas.transformation,
    limits: atlas.limits,
    medium: atlas.medium,
    colors: atlas.colors,
    transition: {
      element: atlas.transition.element,
      change: atlas.transition.change,
      before: atlas.transition.before,
      after: atlas.transition.after,
    },
    elements: strip(atlas.elements),
    applications: strip(selected.applications),
    diagnostics: selected.referenceDiagnostics,
  })
}
module.exports = { draw, trace, save, checkInventory, implementation }
