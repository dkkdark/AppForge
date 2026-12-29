const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const { assert, hash, write, png, inside } = require('./files')
const { crop } = require('./transfer')
const { inspect } = require('./inspect')
const active = (s) =>
  (s.editor?.needs || []).filter((n) => n.decision === 'include')
const spec = (s) =>
  s.preview === 'fast'
    ? {
        preview: 'fast',
        scouting:s.scouting, trace:s.trace, expand:s.expand,
        craft: s.craftLoop,
        preflight: s.preflight,
        benchmark: !!s.benchmark,
        editablePreviews: s.editablePreviews,
        game: s.game,
        labels: Object.keys(s.ballot || {}),
      }
    : s.editorial
      ? {
          scouting:s.scouting, trace:s.trace, expand:s.expand,
          standard: s.standard,
          preview: s.preview,
          editablePreviews: s.editablePreviews,
          visual: s.visual,
          game: s.game,
          items: active(s).map((n) => n.id),
          labels: Object.keys(s.ballot || {}),
        }
      : undefined
const sequence = (s) =>
  active(s).flatMap((n) => [n.id + ' desktop', n.id + ' mobile'])
const images = (s, c) =>
  active(s).flatMap((n) => [
    c.contentViews[n.id].desktop,
    c.contentViews[n.id].mobile,
  ])
const publicBrief = (s) =>
  s.editor?.needs.map(({ file, rights, source, ...item }) => item)

function plan(s, d, dest, archive) {
  const ids = new Set(),
    covered = new Set(),
    journeys = s.discovery.journeys.map((j) => j.id)
  const research = new Set(
    s.field.references.map((ref) => hash(png(ref.image).data)),
  )
  for (const n of d.needs) {
    assert(
      !ids.has(n.id) && !Object.hasOwn(Object.prototype, n.id),
      'Unique editorial IDs required',
    )
    ids.add(n.id)
    for (const j of n.journeys) {
      assert(journeys.includes(j), 'Unknown editorial journey')
      covered.add(j)
    }
    assert(
      (n.decision === 'include') === (n.evidence !== 'none'),
      'Included answers need an evidence type',
    )
    if (n.evidence === 'verified') {
      assert(
        n.file && n.rights && /^(https:\/\/|supplied:)\S+/.test(n.source),
        'Verified claims require permission, source and original PNG',
      )
      n.file = archive(n.file, 'source-' + n.id + '.png', true)
      assert(
        !research.has(hash(png(n.file).data)),
        'Research references cannot authenticate customer claims',
      )
    } else
      assert(
        !n.file && !n.rights,
        'Separate unverified content from real sources',
      )
  }
  assert(
    journeys.every((id) => covered.has(id)),
    'Account for every journey in editorial review',
  )
  s.editor = d
  write(path.join(dest, 'CONTENT_PLAN.json'), d)
}

function region(image, box) {
  const part = crop(image, box)
  let first
  for (let i = 0; i < part.data.length; i += 4) {
    if (part.data[i + 3] === 0) continue
    const color = part.data.readUIntBE(i, 3)
    if (first === undefined) first = color
    if (first !== color) return part
  }
  throw Error('Empty editorial region')
}
function views(s, id, d, source, dest, archive) {
  const forbidden = new Set(
    s.field.references.map((r) => hash(png(r.image).data)),
  )
  const svg = d.screenSvg && inside(source, d.screenSvg)
  if (svg) assert(fs.statSync(svg).size < 32 * 1024 * 1024, 'SVG too large')
  d.inspection = inspect(d.screen, svg)
  delete d.screenSvg
  if (s.preview && s.atlases) require('./direction').verify(s, id, d)
  const used = new Set()
  for (const n of active(s)) {
    const item = d.contentViews[n.id]
    assert(
      n.evidence !== 'sample' || item.disclosure.trim().length > 2,
      'Show an explicit illustrative disclosure',
    )
    const pair = []
    for (const size of ['desktop', 'mobile']) {
      const name = 'content-' + n.id + '-' + size
      const board = (item[size] = archive(item[size], name + '.png', true))
      const image = png(board)
      pair.push(image.width)
      assert(
        !forbidden.has(hash(image.data)),
        'Do not submit research screenshots as product evidence',
      )
      const part = region(image, item[size + 'Region'])
      const fingerprint = size + hash(part.data)
      assert(
        !used.has(fingerprint),
        'Locate a distinct answer for each question',
      )
      used.add(fingerprint)
      fs.writeFileSync(
        path.join(dest, name + '-detail.png'),
        PNG.sync.write(part),
      )
    }
    assert(pair[1] < pair[0], 'Show the answer at a narrower width too')
  }
  const previous = s.rework?.[id]
  if (previous)
    assert(
      proposalDigest(d) !== previous.digest,
      'Revise the rejected proposal before resubmitting',
    )
  write(path.join(dest, 'DOMAIN_FIT.json'), {
    fit: d.fit,
    inspection: d.inspection,
    contentViews: d.contentViews,
  })
}

function proposalDigest(d) {
  const boards = [
    d.screen,
    d.mobile,
    d.secondary,
    d.toolkit,
    ...Object.keys(d.contentViews || {})
      .sort()
      .flatMap((k) => [d.contentViews[k].desktop, d.contentViews[k].mobile]),
  ]
  return hash(
    boards
      .filter(Boolean)
      .map((f) => hash(png(f).data))
      .join(''),
  )
}

// Only a field of individually admissible directions can advance, even in manual mode.
// Keep the original inquiry and its evidence. Never pass another author's work to a repair.
function retry(s, d, next) {
  const failed = Object.entries(d.admission).filter(
    ([, assessment]) => assessment.decision === 'revise',
  )
  if (d.choice === 'reject') {
    assert(
      failed.length === Object.keys(s.ballot).length,
      'Reject all only when every direction needs revision',
    )
    if (s.preview !== 'quick' || !s.visual) return false
  }
  if (!failed.length) return false
  if (s.round >= s.rounds) {
    s.blockers = failed.map(([label, r]) => label + ': ' + r.action)
    next(s, 'blocked', [])
    return true
  }
  s.round++
  // Resume at the earliest invalidated dependency across returned slots.
  const stages = failed.map(([, r]) => r.repairStage)
  const focus =
    (s.game?.playtest || s.preview === 'quick') &&
    s.atlases &&
    stages.every((x) => ['author', 'maker'].includes(x))
      ? stages.includes('maker')
        ? s.scope === 'product'
          ? 'maker'
          : undefined
        : 'author'
      : undefined
  reopen(
    s,
    failed.map(([label, r]) => [s.ballot[label], r]),
    next,
    focus,
  )
  return true
}
// User feedback is a new instruction, separate from automatic retries.
function reopen(s, failed, next, focus) {
  if ((s.game?.previewFirst || s.preview === 'quick') && focus === 'maker')
    focus = 'author'
  const role = focus || (s.atlases ? 'aesthetic' : 'identity')
  s.rework = {}
  const tasks = failed.map(([id, r]) => {
    s.rework[id] = {
      correction: r.action,
      ...(r.structure ? { structure: s.concepts[id].structure } : {}),
      previous: s.concepts[id].screen,
      ...(s.concepts[id].sceneProof
        ? {
            sceneProof: s.concepts[id].sceneProof,
            overlays: s.concepts[id].overlays,
          }
        : {}),
      ...(s.concepts[id].editable ? { editable: s.concepts[id].editable } : {}),
      digest: proposalDigest(s.concepts[id]),
    }
    delete s.concepts[id]
    if (role !== 'author') delete s.makers[id]
    if (!focus) {
      delete s.identities[id]
      if (s.atlases) delete s.atlases[id]
    } else s.rework[id].focus = focus
    return id.replace('author-', role + '-')
  })
  delete s.selected
  delete s.selectedId
  delete s.inquiry
  delete s.explicitChoice
  next(s, role, tasks)
}
function verifyBuild(s, d, captures, dest) {
  for (const n of active(s)) {
    const r = d.contentCaptures[n.id]
    assert(captures[r.capture], 'Choose a recorded content capture for ' + n.id)
    const part = region(png(captures[r.capture]), r.region)
    r.file = path.join(dest, 'content-' + n.id + '.png')
    fs.writeFileSync(r.file, PNG.sync.write(part))
  }
}
function verifyReview(s, d) {
  for (const n of active(s)) {
    const v = d.contentReview[n.id]
    assert(
      v.visible && v.credible,
      'Resolve missing or misleading content: ' + n.id,
    )
  }
}
function save(s, dest, copy) {
  const items = active(s).map((n) => {
    const item = { ...s.selected.contentViews[n.id] }
    for (const k of ['desktop', 'mobile']) {
      const name = 'content-' + n.id + '-' + k + '.png'
      copy(item[k], name)
      item[k] = name
    }
    return { id: n.id, ...item }
  })
  write(path.join(dest, 'content.json'), {
    plan: publicBrief(s),
    items,
    fit: s.selected.fit,
  })
}
module.exports = {
  spec,
  sequence,
  images,
  publicBrief,
  plan,
  views,
  retry,
  reopen,
  verifyBuild,
  verifyReview,
  save,
}
