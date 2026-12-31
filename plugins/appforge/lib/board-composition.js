// Stage 1. Compare the spatial relationships of the actual application,
// lettering and action crops, regardless of board resolution or color.
const { assert } = require('./files')
const { normalize } = require('./reference-style')

function checkStudies(s) {
  const starts = new Set(),
    actions = new Set(),
    origins = new Set()
  for (const { study, leadIds } of s.field.directions) {
    assert(leadIds.includes(study.sourceId), 'Observe a spatial relationship in an assigned work')
    assert(s.discovery.coreFlows[study.flowIndex], 'Choose an existing coreFlows index for this study')
    const key = normalize(study.structure),
      action = normalize(study.decision)
    if (!(s.artDirection >= 3)) assert(!starts.has(key), 'Find a different reading order for each direction')
    if (s.artDirection >= 2) {
      if (s.discovery.visualEvidence === 'documentary')
        assert(
          study.medium === 'photo',
          'Use documentary photography of the promised work or process. Source a permitted study if originals are missing',
        )
    } else assert(!actions.has(action), 'Investigate different decisions or ways to manipulate the subject')
    if (s.distinctMotifs) {
      const origin = normalize(study.origin)
      assert(
        origin && (s.artDirection >= 3 || !origins.has(origin)),
        'Start each study from a different observed detail of the subject',
      )
      origins.add(origin)
    }
    starts.add(key)
    actions.add(action)
  }
}
function geometry(sheet, d, frames = {}) {
  const box = ([x, y, w, h], { width, height } = sheet) =>
    [x / width, y / height, w / width, h / height].map((n) => Number(n.toFixed(5)))
  return {
    application: box(d.large),
    lettering: box(d.panels ? d.specimens.signature : d.typeProof.display.rect),
    action: box(d.decisions.action.boardRect, frames.action),
    ...(d.panels ? { subject: box(d.decisions.imagery.boardRect) } : {}),
  }
}
function overlap(a, b) {
  const [x, y, w, h] = a,
    [u, v, r, t] = b
  const area =
    Math.max(0, Math.min(x + w, u + r) - Math.max(x, u)) *
    Math.max(0, Math.min(y + h, v + t) - Math.max(y, v))
  return area / (w * h + r * t - area)
}
function centerDelta(a, b) {
  return Math.hypot(a[0] + a[2] / 2 - b[0] - b[2] / 2, a[1] + a[3] / 2 - b[1] - b[3] / 2)
}
function repeated(a, b) {
  // A full-bleed application says little about hierarchy. Look at the other
  // two anchors in that case. Small changes of margins do not count as a redraw.
  const full = [a, b].every((g) => g.application[2] * g.application[3] > 0.78)
  // A tall and a short title aligned to the same upper edge can frame
  // the same left-hand picture even when their vertical centers differ.
  const [x, y, w] = a.lettering,
    [u, v, r] = b.lettering
  const topAligned = Math.max(y, v) < 0.2 && Math.abs(y - v) < 0.1 && Math.abs(x + w / 2 - (u + r / 2)) < 0.13
  const sameTitle = topAligned || centerDelta(a.lettering, b.lettering) < 0.16
  const sameTask = overlap(a.action, b.action) > 0.44
  const sameImage = overlap(a.application, b.application) > 0.52
  const similarFocus =
    a.subject &&
    b.subject &&
    sameTitle &&
    (overlap(a.subject, b.subject) > 0.48 || centerDelta(a.subject, b.subject) < 0.12)
  return Boolean(similarFocus || (full ? sameTitle && sameTask : sameImage && (sameTitle || sameTask)))
}
function collisions(s) {
  const matches = []
  const rows = Object.entries(s.brands).sort(([a], [b]) => a.localeCompare(b))
  for (let i = 1; i < rows.length; i++)
    for (const [id, b] of rows.slice(0, i)) {
      const [other, c] = rows[i]
      if (repeated(b.geometry, c.geometry)) matches.push([id, other])
    }
  return matches
}
function pairs(s) {
  const slots = Object.keys(s.brands).sort()
  return slots.flatMap((b, i) => slots.slice(0, i).map((a) => [a, b]))
}
// Evidence for an editor. Shared facts can help comparison. Repeated invented
// names, prices, signatures or distinctive wording can reveal the same fallback.
function sharedCopy(a, b, brief = '') {
  const normalize = (s) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
  const given = normalize(brief)
  function collect(text) {
    const hits = new Map()
    const add = (phrase, weight) => {
      const key = normalize(phrase)
      if (key.length >= 4 && !given.includes(key) && (!hits.has(key) || hits.get(key).weight < weight))
        hits.set(key, { phrase, weight })
    }
    for (const [phrase] of text.matchAll(
      /\b\d{1,2}:\d\d\b|\d[\d ]{0,8}\s*[₽€£$]|\b\d\d?\s+\p{L}{3,12}\s+\d{4}\b/gu,
    ))
      add(phrase, 4)
    for (const [phrase] of text.matchAll(/\p{Lu}\p{Ll}{2,}\s+\p{Lu}\p{Ll}{2,}/gu)) add(phrase, 3)
    const words = text.match(/\p{L}[\p{L}-]+/gu) || []
    for (let i = 0; i < words.length; i++) {
      if (/^\p{Lu}\p{Ll}{3,}$/u.test(words[i])) add(words[i], 1)
      if (
        i + 1 < words.length &&
        words[i].length > 2 &&
        words[i + 1].length > 2 &&
        (i === 0 || !/^\p{Lu}/u.test(words[i - 1])) &&
        !/^\p{Lu}/u.test(words[i + 1])
      )
        add(words.slice(i, i + 2).join(' '), 2)
    }
    return hits
  }
  const second = collect(b)
  const found = [...collect(a)].filter(([k]) => second.has(k)).sort(([, x], [, y]) => y.weight - x.weight)
  const out = []
  for (const [key, { phrase }] of found) {
    if (!out.some((item) => normalize(item).includes(key))) out.push(phrase)
    if (out.length >= 6) break
  }
  return out
}
function echoes(s) {
  const fs = require('node:fs'),
    path = require('node:path')
  const contents = {}
  for (const [id, b] of Object.entries(s.brands)) {
    const file = path.join(path.dirname(b.board), 'receipt.json')
    const native = b.artwork?.native
    const reading = native || (fs.existsSync(file) && require('./files').read(file).reading)
    contents[id] = ['board', 'uses'].map((key) => native?.[key] || reading?.[key]?.text || '').join(' ')
  }
  return pairs(s).flatMap(([a, b]) => {
    const phrases = sharedCopy(contents[a], contents[b], s.brief)
    return phrases.length ? [{ slots: [a, b], phrases }] : []
  })
}
function compareMotifs(s, d) {
  for (const pair of pairs(s)) {
    const report = d.motifs[pair.join('/')]
    if (s.artDirection >= 2 && report.encounter === 'reskin')
      assert(
        d.revisions.some((r) => pair.includes(r.slot)),
        'The same encounter in two skins needs an actual structural revision',
      )
    if (
      s.artDirection === 1 &&
      normalize(d.fidelity[pair[0]].subject) === normalize(d.fidelity[pair[1]].subject)
    )
      assert(
        report.verdict === 'prescribed' || d.revisions.some((r) => pair.includes(r.slot)),
        'The same main subject appears in both directions. Revisit one assigned observation',
      )
    if (s.artDirection >= 3 && (report.verdict === 'convention' || report.encounter === 'shared'))
      assert(
        report.constraint.trim() && normalize(report.constraint) !== normalize(report.consequence),
        'Name the useful shared convention and its distinct user consequence',
      )
    if (report.verdict === 'prescribed') {
      const quote = report.constraint.trim()
      assert(
        (quote && s.brief.includes(quote)) ||
          (s.referenceMode === 'identity' && s.brandReferences?.length && quote),
        'Identify the prescribed motif in the brief or required identity reference',
      )
    } else if (report.verdict === 'same') {
      assert(
        d.revisions.some((r) => pair.includes(r.slot)),
        'Repeated visual idea for ' +
          pair.join(' / ') +
          '. Rebuild one sign and its related action from a different detail',
      )
    }
  }
}
function review(s, d) {
  if (s.artDirection >= 3) require('./task-comparison').check('curator', s.field.peerTests, d)
  if (s.artDirection >= 2)
    for (const [slot, f] of Object.entries(d.fidelity))
      assert(
        !f.unresolved.length || d.revisions.some((r) => r.slot === slot),
        'Return unresolved defects for repair: ' + slot,
      )
  if (s.distinctMotifs) compareMotifs(s, d)
  const quote = d.layoutConstraint.trim()
  if (quote)
    assert(s.brief.includes(quote), 'Quote only an explicit shared layout constraint from the original brief')
  if (s.artDirection >= 2) return
  for (const pair of collisions(s)) {
    assert(
      quote || d.revisions.some((r) => pair.includes(r.slot)),
      'Repeated board composition for ' +
        pair.join(' / ') +
        '. Return one direction for a structural revision',
    )
  }
}
module.exports = {
  geometry,
  collisions,
  checkStudies,
  review,
  repeated,
  pairs,
  sharedCopy,
  echoes,
}
