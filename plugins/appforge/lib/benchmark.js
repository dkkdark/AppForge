// Compare roles independently. The code checks the provenance of the ballot,
// not the artistic judgement. A weak axis cannot be averaged away.
const { assert } = require('./files')
const Ajv = require('ajv')
const text = { type: 'string', pattern: '\\S', maxLength: 6000 }
const record = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const row = record({
  axis: text,
  source: text,
  region: text,
  standard: text,
  observed: text,
  verdict: { enum: ['meets', 'stronger', 'weaker', 'unknown'] },
  repair: { type: 'string', maxLength: 6000 },
})
const form = record({
  rows: { type: 'array', minItems: 1, items: row },
  summary: text,
  verdict: { enum: ['accept', 'revise'] },
})
const check = new Ajv().compile(form)
function schema(phase, kind) {
  assert(
    ['inspect', 'compare'].includes(phase) && ['web', 'game'].includes(kind),
    'Unknown review',
  )
  return form
}
const norm = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase()
function validate(phase, kind, report, order, sources, baseline) {
  schema(phase, kind)
  assert(
    check(report),
    'Invalid benchmark review ' + JSON.stringify(check.errors),
  )
  if(kind==='web') require('./scouting').benchmark(order,report)
  const prior = new Map()
  if (phase === 'compare') {
    assert(
      baseline && validate('inspect', kind, baseline, order, sources),
      'Missing accepted inspection',
    )
    for (const row of baseline.rows) prior.set(row.axis, row)
  }
  const axes = new Map(order.components.map((c) => [c.id, c]))
  const ids = new Set(sources.map((s) => s.id))
  const standards = new Set(),
    observations = new Set()
  let failed = false
  for (const entry of report.rows) {
    const c = axes.get(entry.axis)
    assert(c, 'Unknown or repeated review axis ' + entry.axis)
    axes.delete(entry.axis)
    assert(
      ids.has(entry.source) && c.sources.includes(entry.source),
      'Compare against an assigned reference for ' + entry.axis,
    )
    const expected = norm(entry.standard),
      observed = norm(entry.observed)
    if (prior.has(entry.axis)) {
      const first = prior.get(entry.axis)
      assert(
        first.source === entry.source && first.standard === entry.standard,
        'Use the original reference and standard for ' + entry.axis,
      )
      assert(
        norm(first.observed) !== observed,
        'Inspect the actual render for ' + entry.axis,
      )
    }
    assert(
      !observations.has(observed) && !standards.has(expected),
      'Repeated comparison',
    )
    assert(
      ![expected, c.observed, c.apply, c.check].map(norm).includes(observed),
      'Give an independent observation for ' + entry.axis,
    )
    standards.add(expected)
    observations.add(observed)
    if (['weaker', 'unknown'].includes(entry.verdict)) {
      assert(entry.repair.trim(), 'Name the required repair for ' + entry.axis)
      failed = true
    }
  }
  assert(!axes.size, 'Missing comparison for ' + [...axes].join(', '))
  assert(
    !failed || report.verdict === 'revise',
    'Cannot accept a weaker or unknown result',
  )
  if (order.transfers && report.verdict === 'accept') {
    for (const { component, source } of order.transfers) {
      const row = report.rows.find((r) => r.axis === component)
      assert(
        row.observed.includes('[' + source + ']'),
        'Inspect every contribution on ' +
          component +
          ' including [' +
          source +
          ']',
      )
    }
  }
  return report.verdict === 'accept'
}
module.exports = { schema, validate }
