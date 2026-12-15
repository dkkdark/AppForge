const fs = require('node:fs')
const path = require('node:path')
const { assert, hash, png, read, inside } = require('./files')
const { inspect } = require('./inspect')

// Compare the locations of boundaries, independent of the actual palette.
// This only rejects unchanged geometry under a one-to-one colour substitution.
function boundaries({ width, height, data }) {
  const edges = Buffer.alloc(width * height)
  for (let p = 0; p < edges.length; p++) {
    const i = p * 4,
      c = data.readUInt32BE(i)
    if (p % width && c !== data.readUInt32BE(i - 4)) edges[p] |= 1
    if (p >= width && c !== data.readUInt32BE(i - 4 * width)) edges[p] |= 2
  }
  return hash(edges)
}
function compareLayout(main, other, sameSize = true) {
  const a = png(main),
    b = png(other)
  assert(
    !sameSize || (a.width === b.width && a.height === b.height),
    'Compare the same viewport and scale',
  )
  assert(
    boundaries(a) !== boundaries(b),
    'Change the composition, not just its palette',
  )
}
function alternative(s, id, d, archive) {
  if (s.rework?.[id]?.structure)
    compareLayout(s.rework[id].structure, d.structure, false)
  const alt = d.alternative
  const desktop = d.trials[alt.trial].image
  const mobile = (alt.mobile = archive(
    alt.mobile,
    'alternate-mobile.png',
    true,
  ))
  compareLayout(d.screen, desktop)
  compareLayout(d.mobile, mobile)
  const used = [
    d.screen,
    d.mobile,
    d.secondary,
    d.structure,
    d.toolkit,
    ...d.trials.map((t) => t.image),
    ...s.field.references.map((v) => v.image),
    s.atlases[id].sheet,
    s.atlases[id].art.file,
    s.atlases[id].web.file,
  ]
  const key = hash(png(mobile).data)
  assert(
    !used.some((f) => hash(png(f).data) === key),
    'Draw a separate mobile alternative',
  )
}
function sourceKey(source) {
  if (!source || !source.startsWith('https://')) return source
  const url = new URL(source)
  url.hash = ''
  for (const key of [...url.searchParams.keys()])
    if (/^utm_/i.test(key)) url.searchParams.delete(key)
  url.searchParams.sort()
  return url.href.replace(/\/$/, '')
}
function artwork(s, art, img) {
  const others = Object.values(s.atlases).map((a) => a.art)
  const field = s.field.references.map((r) => ({
    source: r.source,
    file: r.image,
  }))
  const matches = (r) =>
    sourceKey(r.source) === sourceKey(art.source) ||
    hash(png(r.file).data) === hash(img.data)
  assert(
    !field.some(matches),
    'Bring an independent artwork beyond the field screenshots',
  )
  if (!art.source.startsWith('supplied:'))
    assert(
      !others.some(matches),
      'Study an independent artwork for each direction',
    )
}
// This packet deliberately contains no rationale, score, first jury or author names.
function firstLook(s, folder, existing) {
  const { PNG } = require('pngjs')
  return Object.fromEntries(
    Object.entries(s.ballot).map(([label, id]) => {
      const f = s.publicViews[label],
        atlas = s.atlases[id],
        alt = s.concepts[id].alternative
      const copy = (name, src) => {
        const key = existing && hash(fs.readFileSync(src))
        if (existing?.has(key)) return existing.get(key)
        const dest = path.join(folder, label + '-' + name + '.png')
        fs.writeFileSync(dest, PNG.sync.write(png(src)), { flag: 'wx' })
        existing?.set(key, dest)
        return dest
      }
      return [
        label,
        {
          screen: f[0],
          mobile: f[2],
          structure: f[3],
          secondary: f[4],
          ...(s.concepts[id].gameArt?.cleanPlay
            ? { cleanPlay: copy('clean', s.concepts[id].gameArt.cleanPlay) }
            : {}),
          ...(s.game?.ui ? require('./game-ui').blind(s, id, copy) : {}),
          ...(s.game?.mobile && !s.game.ui
            ? {
                touchScenes: Object.values(s.concepts[id].contentViews || {})
                  .filter(
                    (item) =>
                      hash(png(item.mobile).data) !== hash(png(f[2]).data),
                  )
                  .map((item, i) => copy('touch-' + i, item.mobile)),
              }
            : {}),
          alternative: f[6 + alt.trial],
          alternativeMobile: copy('alternate', alt.mobile),
          ...(atlas.photo
            ? { subject: copy('subject', atlas.photo.file) }
            : {}),
          artwork: copy('art', atlas.art.file),
          interface: copy('interface', atlas.web.file),
        },
      ]
    }),
  )
}
function check(v) {
  const defects = Object.entries(v.tests).filter(([, t]) => !t.passed)
  assert(
    v.decision !== 'pass' || !defects.length,
    'Unresolved visual objections require revision',
  )
  assert(
    v.decision !== 'revise' || defects.length,
    'Locate a failed visual test before returning work',
  )
}
function correction(v) {
  return [
    ...Object.entries(v.tests)
      .filter(([, t]) => !t.passed)
      .map(([k, t]) => k + ' — ' + t.region + ' — ' + t.evidence),
    v.action,
  ].join('\n')
}
// Compact structural observations. Ignore invisible, off-viewport and zero-area boxes.
// No DOM text, identifiers, form values or accessibility trees in the evidence.
function observations(view) {
  const boxes = (view.boxes || []).filter(
    ({ rect: [x, y, w, h], hidden }) =>
      !hidden &&
      w > 0 &&
      h > 0 &&
      x < view.width &&
      x + w > 0 &&
      y < (view.height || (view.width < 700 ? 844 : 900)) &&
      y + h > 0,
  )
  const controls = boxes.filter(
    (b) =>
      ['button', 'a'].includes(b.tag) ||
      ['tab', 'button', 'link'].includes(b.role),
  )
  const rounded = controls.filter(({ rect: [, , w, h], css }) => {
    const r = css.borderRadius || ''
    return /^\d+(\.\d+)?%$/.test(r)
      ? parseFloat(r) >= 50
      : /^\d+(\.\d+)?px$/.test(r) && parseFloat(r) >= Math.min(w, h) / 2 - 1
  })
  const flags = []
  function flag(name, rows, min = 1) {
    if (rows.length >= min)
      flags.push({
        name,
        count: rows.length,
        regions: rows.slice(0, 8).map((b) => b.rect),
      })
  }
  flag(
    'capsule-actions',
    rounded.filter((b) => b.rect[2] > b.rect[3] * 1.3),
    3,
  )
  flag(
    'round-actions',
    rounded.filter((b) => Math.abs(b.rect[2] - b.rect[3]) <= 2),
    3,
  )
  flag(
    'split-heading-ink',
    boxes.filter((b) => b.headingColors > 1),
  )
  flag(
    'tracked-uppercase',
    boxes.filter(
      (b) =>
        b.css.textTransform === 'uppercase' &&
        parseFloat(b.css.letterSpacing) >= parseFloat(b.css.fontSize) * 0.08,
    ),
  )
  flag(
    'display-italic',
    boxes.filter(
      (b) =>
        /^italic|^oblique/.test(b.css.fontStyle) &&
        parseFloat(b.css.fontSize) >= 36,
    ),
  )
  const groups = new Map()
  for (const b of boxes.filter(
    (b) =>
      ['img', 'article', 'button'].includes(b.tag) &&
      Math.min(...b.rect.slice(2)) >= 80,
  )) {
    const key = [b.tag, ...b.rect.slice(2).map((n) => Math.round(n / 4))].join(
      ':',
    )
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(b)
  }
  const largest =
    [...groups.values()].sort((a, b) => b.length - a.length)[0] || []
  flag('repeated-modules', largest, 3)
  return flags
}
function frames(folder, report = read(inside(folder, 'report.json'))) {
  const widths = new Map()
  for (const v of report.states) {
    const f = inside(folder, v.file)
    assert(hash(fs.readFileSync(f)) === v.digest, 'Capture changed')
    for (const name of ['structure', 'quiet'])
      if (v[name]) {
        const shot = inside(folder, v[name].file)
        assert(
          hash(fs.readFileSync(shot)) === v[name].digest,
          'Diagnostic view changed',
        )
      }
    if (!widths.has(v.width)) widths.set(v.width, [])
    const group = widths.get(v.width)
    if (
      group.length >= 4 ||
      group.some((x) => x.id === v.id || x.digest === v.digest)
    )
      continue
    const frame = {
      id: v.id,
      width: v.width,
      file: f,
      digest: v.digest,
      signals: observations(v),
    }
    for (const name of ['structure', 'quiet'])
      if (v[name]) frame[name] = inside(folder, v[name].file)
    if (!group.length) frame.pixels = inspect(f).findings
    group.push(frame)
  }
  return [...widths.values()].flat()
}

function cluster(views) {
  return views.some((v) => {
    const keys = new Set(v.signals.map((f) => f.name))
    return (
      (keys.has('split-heading-ink') ||
        keys.has('tracked-uppercase') ||
        keys.has('display-italic')) &&
      (keys.has('capsule-actions') || keys.has('round-actions')) &&
      keys.size >= 3
    )
  })
}
// Broad colour breaks expose repeated masthead / feature / catalogue bands.
// Exclude dense texture, strokes and the outer boundary. No style is scored.
function bands(file) {
  const { width: w, height: h, data } = png(file)
  const rows = []
  for (let y = 1; y < h; y++) {
    let n = 0
    for (let x = 0; x < w; x++) {
      const a = 4 * (y * w + x),
        b = a - 4 * w
      if (
        Math.abs(data[a] - data[b]) +
          Math.abs(data[a + 1] - data[b + 1]) +
          Math.abs(data[a + 2] - data[b + 2]) >
        14
      )
        n++
    }
    if (n / w >= 0.9 && y / h > 0.04 && y / h < 0.96) rows.push(y)
  }
  return rows
    .filter(
      (y, i) =>
        y - (rows[i - 1] ?? -100) > 4 && (rows[i + 1] ?? h + 100) - y > 4,
    )
    .map((y) => +(y / h).toFixed(3))
}
function sameBands(a, b) {
  const shared = a.filter((y, i) => Math.abs(y - b[i]) <= 0.03)
  return (
    shared.length >= 2 &&
    shared.at(-1) - shared[0] >= 0.25 &&
    shared.length === a.length &&
    b.length === a.length
  )
}
// An editorial default for new work. Require editing only when emphasis
// accumulates in the same viewport and carries over to another breakpoint.
function competingEmphasis(views) {
  const starts = views.filter((v) => v.structure)
  return starts.some((view) => {
    const names = new Set(view.signals.map((s) => s.name))
    const typography = [
      'split-heading-ink',
      'tracked-uppercase',
      'display-italic',
    ].filter((k) => names.has(k))
    const chrome = ['capsule-actions', 'round-actions'].filter((k) =>
      names.has(k),
    )
    if (
      !typography.length ||
      !chrome.length ||
      typography.length + chrome.length < 4
    )
      return false
    return starts.some((other) => {
      if (view.width < 700 === other.width < 700) return false
      const repeats = other.signals.map((s) => s.name)
      return (
        typography.some((k) => repeats.includes(k)) &&
        chrome.some((k) => repeats.includes(k))
      )
    })
  })
}
function release(views, alternative, explicitChoice = false) {
  const comparisonRequired = cluster(views)
  const data = { views, alternative, comparisonRequired, explicitChoice }
  if (comparisonRequired && alternative) {
    const wide = views.find((v) => v.width >= 700 && v.structure)
    if (wide) {
      const current = bands(wide.file),
        other = bands(alternative.desktop)
      data.horizontalBreaks = {
        current,
        other,
        matched: sameBands(current, other),
      }
    }
  }
  return data
}
function checkFinish(v, data) {
  check(v)
  if (v.decision === 'pass')
    assert(
      v.comparison.outcome === 'retain',
      'Resolve the comparative review before release',
    )
  if (!data.comparisonRequired) return v
  let missing
  if (!data.alternative?.desktop || !data.alternative?.mobile)
    missing =
      'Supply a competing composition with the same content at both widths.'
  else if (
    ![false, true].every((narrow) =>
      data.views.some(
        (f) => f.width < 700 === narrow && f.quiet && f.structure,
      ),
    )
  )
    missing = 'Rerun the local probe with opening views at both widths.'
  else if (data.horizontalBreaks?.matched)
    missing =
      'The comparison repeats the wide horizontal divisions. Test a different hierarchy that changes the major bands, preserving the subject, content and actions. Recheck both widths.'
  if (!missing && !data.explicitChoice && competingEmphasis(data.views)) {
    const change =
      'Reduce competing emphasis on the actual opening screens. Give the primary action one clear contrast, simplify secondary controls or heading accents and retest both widths. Preserve usable target areas and selection cues.'
    return {
      ...v,
      decision: 'revise',
      reviewerDecision: v.decision,
      reason: 'competing-emphasis',
      action: change + (v.decision === 'revise' ? ' ' + v.action : ''),
    }
  }
  if (!missing) return v
  // An incomplete experiment is a revision request, never a manufactured agent verdict.
  return {
    ...v,
    decision: 'revise',
    reviewerDecision: v.decision,
    missing,
    action: v.decision === 'revise' ? missing + ' ' + v.action : missing,
  }
}
function audit(folder, brief, dir) {
  const base = path.resolve(__dirname, '..')
  assert(brief?.trim(), 'Supply the product brief')
  const report = read(inside(folder, 'report.json'))
  assert(
    report.kind === 'runtime' && report.passed && report.states.length,
    'Use a successful local probe',
  )
  const views = frames(folder, report)
  let alternative
  if (dir) {
    alternative = {}
    for (const name of ['desktop', 'mobile']) {
      const f = (alternative[name] = inside(dir, name + '.png'))
      const first = views.find((v) => v.width < 700 === (name === 'mobile'))
      assert(first, 'Missing viewport for ' + name)
      compareLayout(first.file, f)
    }
  }
  return {
    role: 'finish',
    instructions: fs.readFileSync(path.join(base, 'agents/finish.md'), 'utf8'),
    schema: require('./contracts').schemas.finish,
    tools: { directory: base },
    data: { brief, ...release(views, alternative), scope: 'product' },
  }
}
module.exports = {
  bands,
  sameBands,
  artwork,
  alternative,
  compareLayout,
  firstLook,
  check,
  correction,
  observations,
  frames,
  release,
  checkFinish,
  audit,
}
