const path = require('node:path')
const fs = require('node:fs')
const { assert, png, hash, write } = require('./files')
const { colors } = require('./signals')
const { sample } = require('./atelier')

// A board proof measures ink actually drawn. It cannot certify browser behaviour.
function atlas(s) {
  const selected = s.selected,
    identity = s.identities[s.selectedId]
  const files = {
    screen: selected.screen,
    mobile: selected.mobile,
    secondary: selected.secondary,
    toolkit: selected.toolkit,
  }
  identity.studies.forEach((v, i) => (files['study' + i] = v.file))
  return files
}
function analyze(files, roles, pairs) {
  assert(
    Object.keys(roles).length >= 2 &&
      Object.values(roles).every((v) => /^#[0-9a-f]{6}$/i.test(v)),
    'Supply named solid sRGB colours',
  )
  const metrics = colors(roles),
    seen = new Set(),
    views = {}
  for (const [name, file] of Object.entries(files)) {
    const { width, height, data } = png(file)
    const lookup = new Map(
      Object.keys(roles).map((k) => [parseInt(roles[k].slice(1), 16), k]),
    )
    const counts = {}
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] !== 255) continue
      const rgb = (data[i] << 16) + (data[i + 1] << 8) + data[i + 2]
      const key = lookup.get(rgb)
      if (key) counts[key] = (counts[key] || 0) + 1
    }
    for (const [n, count] of Object.entries(counts))
      if (count >= 16) seen.add(roles[n].toLowerCase())
    views[name] = {
      width,
      height,
      sha256: hash(fs.readFileSync(file)),
      dominant: sample(file).slice(0, 6),
      coverage: Object.fromEntries(
        Object.entries(counts).map(([k, n]) => [k, n / (width * height)]),
      ),
    }
  }
  assert(
    Array.isArray(pairs) && pairs.length >= 2,
    'Compare at least two actual uses',
  )
  const comparisons = pairs.map(({ ink, ground, view, use, region }) => {
    assert(
      view in views &&
        views[view].coverage?.[ink] &&
        views[view].coverage?.[ground],
      'Verify that both colours occur in the named board',
    )
    assert(
      ['text', 'large', 'symbol'].includes(use) && region?.trim(),
      'Identify text, large or symbol and its visible region',
    )
    const ratio = metrics[ink].contrast[ground]
    return {
      ink,
      ground,
      view,
      use,
      region,
      ratio,
      passes: ratio >= (use === 'text' ? 4.5 : 3),
    }
  })
  return {
    views,
    roles,
    comparisons,
    absent: Object.keys(roles).filter((k) => !seen.has(roles[k].toLowerCase())),
    limits:
      'Coverage measures exact opaque pixels. A human or visual reviewer must check adjacency, legibility, focus intent and textured backgrounds.',
  }
}
function record(s, options, out) {
  assert(
    s.scope === 'design' && s.stage === 'craft',
    'Run after a design selection',
  )
  const report = analyze(atlas(s), options.roles, options.pairs)
  fs.mkdirSync(out)
  write(path.join(out, 'board-proof.json'), { ...report, pairs: options.pairs })
  return { comparisons: report.comparisons, absent: report.absent }
}
function verify(s, d, proof) {
  assert(
    s.scope === 'design' && d.winner === s.identities[s.selectedId].selected,
    'Use the selected study',
  )
  const fresh = analyze(atlas(s), d.colors, proof.pairs)
  assert(
    JSON.stringify(fresh) === JSON.stringify({ ...proof, pairs: undefined }),
    'Board or proof changed',
  )
  assert(
    !fresh.absent.length && fresh.comparisons.every((c) => c.passes),
    'Check role colours and contrast',
  )
  assert(
    new Set(fresh.comparisons.map((p) => p.view)).size >= 2,
    'Check multiple surfaces',
  )
}
module.exports = { record, verify, analyze }
