const path = require('node:path')
const { assert, inside } = require('./files')
const { compare } = require('./signals')
const { edges } = require('./studio')

// Work on the caller's explicit comparison set only. No project history is searched.
function examine(file, manifest) {
  const root = path.dirname(file)
  const { candidate, comparisons } = manifest
  assert(
    candidate?.image && Array.isArray(comparisons) && comparisons.length,
    'Supply a candidate and independent comparisons',
  )
  const rows = [candidate, ...comparisons]
  assert(
    rows.every((v) => v.label && v.domain && v.kind && v.image) &&
      new Set(rows.map((r) => r.label)).size === rows.length,
    'Name the origin and domain of each unique example',
  )
  const resolve = (row) => inside(root, row.image)
  const base = resolve(candidate)
  const source = candidate.structure
    ? edges(inside(root, candidate.structure))
    : null
  const score = (a, b) =>
    a && b ? +a.reduce((n, x, i) => n + Math.min(x, b[i]), 0).toFixed(3) : null
  return {
    candidate: candidate.label,
    comparisons: comparisons.map((row) => {
      const ref = resolve(row)
      const { colorOverlap, coarseLayout, sameSequence, a, b } = compare(
        base,
        ref,
      )
      const other = row.structure ? edges(inside(root, row.structure)) : null
      return {
        label: row.label,
        kind: row.kind,
        domain: row.domain,
        sameDomain: row.domain === candidate.domain,
        sameModel:
          row.model && candidate.model ? row.model === candidate.model : null,
        colorOverlap,
        coarseLayout,
        structureOverlap: score(source, other),
        sameSequence: sameSequence ?? null,
        sameTypeSet:
          a.typography && b.typography
            ? JSON.stringify([...a.typography].sort()) ===
              JSON.stringify([...b.typography].sort())
            : null,
        sameGeometry:
          a.geometry && b.geometry
            ? JSON.stringify(a.geometry) === JSON.stringify(b.geometry)
            : null,
      }
    }),
    limits:
      'Inspect differences at comparable sizes. Structure requires separate stripped boards. Repeated conventions can be appropriate. No automatic ranking, attribution or preference inference.',
  }
}
module.exports = { examine }
