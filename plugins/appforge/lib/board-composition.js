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
    assert(!starts.has(key), 'Find a different reading order for each direction')
    assert(!actions.has(action), 'Investigate different decisions or ways to manipulate the subject')
    if (s.distinctMotifs) {
      const origin = normalize(study.origin)
      assert(
        origin && !origins.has(origin),
        'Start each study from a different observed detail of the subject',
      )
      origins.add(origin)
    }
    starts.add(key)
    actions.add(action)
  }
}
function geometry({ width, height }, d) {
  const box = ([x, y, w, h]) =>
    [x / width, y / height, w / width, h / height].map((n) => Number(n.toFixed(5)))
  return {
    application: box(d.large),
    lettering: box(d.typeProof.display.rect),
    action: box(d.decisions.action.boardRect),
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
  return full ? sameTitle && sameTask : sameImage && (sameTitle || sameTask)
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
function compareMotifs(s, d) {
  for (const pair of pairs(s)) {
    const report = d.motifs[pair.join('/')]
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
  if (s.distinctMotifs) compareMotifs(s, d)
  const quote = d.layoutConstraint.trim()
  if (quote)
    assert(s.brief.includes(quote), 'Quote only an explicit shared layout constraint from the original brief')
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
}
