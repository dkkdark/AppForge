const { assert, png, hash, inside, read } = require('./files')

// A gameplay claim has to point to a real, asserted frame in the same engine run.
// The independent reviewers still have to reproduce it from input and inspect the rule.
const moments = [
  'menu',
  'early',
  'counter',
  'adapted',
  'setback',
  'retry',
  'mastery',
  'return',
]
const normalize = (v) => {
  assert(
    typeof v === 'string' && v.trim() && v.length <= 160,
    'Use concise, observed play state identifiers',
  )
  return v.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ')
}
function verify(report, folder) {
  assert(
    report.kind === 'engine' && report.progression,
    'Supply the engine progression trace. A completed tutorial or a filled album alone cannot demonstrate progression.',
  )
  const selected = {},
    used = new Set(),
    visuals = new Set()
  for (const name of moments) {
    const id = report.progression[name]
    const rows = report.states.filter((s) => s.id === id)
    assert(
      typeof id === 'string' && id.trim() && rows.length === 1 && !used.has(id),
      'Map ' + name + ' to a unique engine state id',
    )
    used.add(id)
    const row = rows[0]
    assert(
      Array.isArray(row.assertions) &&
        row.assertions.some((x) => typeof x === 'string' && x.trim()) &&
        typeof row.input === 'string' &&
        row.input.trim(),
      'Test the input and consequence at ' + name,
    )
    const file = inside(folder, row.file),
      image = png(file)
    assert(
      row.width === image.width && row.height === image.height,
      'Record the actual frame size for ' + name,
    )
    assert(
      hash(require('node:fs').readFileSync(file)) === row.digest,
      'Changed progression frame ' + name,
    )
    const fingerprint = hash(image.data)
    assert(
      !visuals.has(fingerprint),
      'Reused progression frame at ' + name + '. Show the actual state change.',
    )
    visuals.add(fingerprint)
    selected[name] = row
  }
  const [a, b, c] = ['early', 'counter', 'adapted'].map((name) => {
    const v = selected[name].play
    assert(v, 'Record rule, tactic, objective and result at ' + name)
    return Object.fromEntries(
      ['rule', 'tactic', 'objective', 'result'].map((k) => [
        k,
        normalize(v[k]),
      ]),
    )
  })
  assert(
    a.objective === b.objective && b.objective === c.objective,
    'Compare tactics against one objective',
  )
  assert(
    a.tactic === b.tactic && a.rule !== b.rule && a.result !== b.result,
    'Replay the original tactic under a changed rule that makes it less effective',
  )
  assert(
    c.rule === b.rule && c.tactic !== b.tactic && c.result !== b.result,
    'Recover under that same later rule with a different tactic and outcome',
  )
  return report.progression
}
function audit(folder) {
  const report = read(inside(folder, 'report.json'))
  assert(
    report.passed === true &&
      Array.isArray(report.errors) &&
      !report.errors.length &&
      report.engine?.trim(),
    'Use a successful, identified engine report',
  )
  require('./games').proof({ engine: report.engine }, report, folder)
  return {
    progression: verify(report, folder),
    limits:
      'Frame integrity and reported relationships only. Require independent input replay to judge the gameplay.',
  }
}
const blocks = ['learn', 'develop', 'combine', 'master']
function plan(field, v) {
  const refs = new Map(
    field.products.flatMap((p) =>
      [p.entry, p.inside].map((id) => [id, p.name]),
    ),
  )
  const products = new Set(v.examples.map((id) => refs.get(id)))
  assert(
    !products.has(undefined) && products.size >= 2,
    'Justify release size using observations from two products',
  )
  const rows = blocks.map((k) => v.blocks[k])
  for (const key of ['difference', 'completion'])
    assert(
      new Set(rows.map((r) => norm(r[key]))).size === blocks.length,
      'Distinguish four playable stages and their outcomes',
    )
  assert(
    new Set(v.techniques.map(norm)).size === v.techniques.length,
    'Distinct player techniques required',
  )
  if (v.scope === 'series')
    assert(
      rows.slice(1).every((b) => b.count >= 2),
      'A repeatable series needs multiple distinct situations per post-tutorial block. An introductory sequence is not a full release.',
    )
}
function range(v, report) {
  const ids = new Set()
  for (const key of blocks) {
    const row = report.coverage?.[key]
    assert(
      row &&
        Number.isInteger(row.completed) &&
        row.completed >= v.blocks[key].count,
      'Exercise the planned content range in ' + key,
    )
    const state = report.states.find((s) => s.id === row.state)
    assert(
      state?.input &&
        state.assertions?.some((x) => typeof x === 'string' && x.trim()) &&
        !ids.has(row.state),
      'Show a different tested engine state for ' + key,
    )
    ids.add(row.state)
  }
  return report.coverage
}
const guidance = '\nRead skills/game-studio/progression.md for this role. '
function guide(role) {
  const text = {
    discover:
      'Plan journeys for front door and return, play, a changed challenge and mastery with recovery. Infer a complete experience from a short brief.',
    editor:
      'Define gameArc AND releasePlan from the product evidence. A repeatable collection or campaign uses series. Size a finished release beyond its teaching sequence. Explain the first counterexample, how the player can predict it, a later combination and why a second session changes what they do. Preserve genre and explicit limits.',
    author:
      'Use data.gameArc. Show entry and return controls in setup or toolkit and the action that teaches the new rule. No extra preliminary renders.',
    jury: 'Assess menu access, equipment and the decision that changes later. Require revision for a loop that offers only a counter or new skins. Judge the static evidence only.',
    maker:
      'Try the original tactic at a boundary where it stops working. Compare the recovery. Preserve the observed counterexample for production.',
    plan: 'Make the early tactic, counterexample, adaptation and return measurable. Include cancellation, independent replay and preservation on failure.',
    build:
      'Supply report.coverage for every data.releasePlan block and report.progression on a single engine proof. Use the eight moment keys in data.progressionKeys. Include play identifiers on early, counter and adapted. See the worked example before recording.',
    technical:
      'Reproduce the three observed play states and test a different input sequence. Reject changed labels, scripted results or a save that loses earlier work.',
    experience:
      'Try the opening strategy on a later challenge without the intended solution. Require an actual decision, readable consequence, recovery and a meaningful second session.',
  }[role]
  return text ? guidance + text + '\n' : ''
}
function replay(checks) {
  assert(
    Object.values(checks).every((c) => c.passed),
    'Request revision for failed independent play checks',
  )
  assert(
    norm(checks.oldTactic.input) !== norm(checks.changedTactic.input) &&
      norm(checks.oldTactic.observed) !== norm(checks.changedTactic.observed),
    'Record the different input and consequence in independent play',
  )
}
const norm = (value) => value.trim().toLowerCase().replace(/\s+/g, ' ')
module.exports = { moments, verify, guide, audit, replay, plan, range, blocks }
