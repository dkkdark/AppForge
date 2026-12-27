const path = require('node:path')
const { assert, inside, read, hash, png } = require('./files')
const craft = require('./craft')

const key = (s) => s.trim().replace(/\s+/gu, ' ').toLowerCase()
function distinctText(values, what) {
  assert(
    values.every((v) => typeof v === 'string' && key(v)) &&
      new Set(values.map(key)).size === values.length,
    'Supply distinct ' + what,
  )
}

// Only the source register is shared with authors. No critique is shown to the jury.
function register(plan, resolve) {
  const { sources, defaultDesign, departure } = plan
  assert(
    Array.isArray(sources) && [2, 3].includes(sources.length),
    'Choose two or three structural sources',
  )
  distinctText(
    [
      defaultDesign,
      departure,
      ...sources.flatMap((s) => [s.decision, s.without]),
    ],
    'default, departure, decisions and removal effects',
  )
  distinctText(
    sources.map((s) => s.id),
    'source IDs',
  )
  const prints = sources.map((s) => {
    assert(
      /^[a-zA-Z0-9_-]+$/.test(s.id) &&
        s.title?.trim() &&
        /^https?:\/\//i.test(s.url),
      'Supply a source ID, title and URL',
    )
    const file = resolve(s.image || s.id + '.png')
    const image = png(file)
    return hash(image.data)
  })
  assert(new Set(prints).size === sources.length, 'Duplicate source pixels')
  return hash(JSON.stringify([plan, prints]))
}
function seal(file) {
  const plan = read(file)
  return {
    digest: register(plan, (name) => inside(path.dirname(file), name)),
    ids: plan.sources.map((s) => s.id),
  }
}
function trace(plan, rows) {
  assert(
    Array.isArray(rows) &&
      rows.length === plan.sources.length &&
      plan.sources.every((s) => rows.some((r) => r.sourceId === s.id)),
    'Show the effect of every planned source exactly once',
  )
  distinctText(
    [
      ...plan.sources.flatMap((s) => [s.decision, s.without]),
      ...rows.map((x) => x.appliedHere),
    ],
    'visible structural transfers, independent of planned descriptions',
  )
}
function axes(game) {
  return craft.axes(game).filter((a) => a !== 'references')
}
const areas = [
  'palette',
  'type',
  'composition',
  'drawing',
  'ornament',
  'interface',
]
function unresolved(visual) {
  const entries = areas.map((k) => [k, visual?.[k]])
  for (const [k, v] of entries)
    assert(
      typeof v?.unsupported === 'boolean',
      'Review styling independently for ' + k,
    )
  distinctText(
    entries.map(([, v]) => v.evidence),
    'style substitution evidence',
  )
  return entries
    .filter(([, v]) => v.unsupported)
    .map(([k, v]) => k + ' — ' + v.evidence)
}
function review(record, game) {
  const rows = axes(game).map((axis) => [axis, record.craftReview?.[axis]])
  const c = record.challenge
  assert(
    typeof c?.interchangeable === 'boolean' &&
      Array.isArray(c.signals) &&
      c.signals.length >= 2,
    'Independently predict the default and test at least two visible choices',
  )
  for (const [axis, r] of rows)
    assert(
      ['repair', 'keep'].includes(r?.status),
      'Missing assessment for ' + axis,
    )
  distinctText(
    [
      ...rows.map(([, r]) => r.evidence),
      c.prediction,
      c.difference,
      ...c.signals.flatMap((s) => [s.cue, s.effect]),
    ],
    'screen evidence, prediction, difference and signal effects',
  )
  const failures = rows
    .filter(([, r]) => r.status === 'repair')
    .map(([a, r]) => a + ' — ' + r.evidence)
  for (const s of c.signals)
    assert(
      typeof s.justified === 'boolean' && s.location?.trim(),
      'Locate each signal and give its task justification',
    )
  const concerns = unresolved(record.treatment)
  const cluster = c.signals.filter((s) => !s.justified)
  if (c.interchangeable || cluster.length >= 2 || concerns.length >= 2) {
    assert(c.retest?.trim(), 'Specify how to falsify the proposed repair')
    failures.push(
      [
        c.interchangeable ? 'Interchangeable design' : 'Unsupported cluster',
        ...cluster.map((s) => s.location + ' — ' + s.cue),
        ...concerns,
        c.retest,
      ].join('\n'),
    )
  }
  return failures
}
function instructions(role, game) {
  const start =
    'Read skills/aesthetic-studio/foundations/craft-loop.md and skills/aesthetic-studio/foundations/anti-slop.md. ' +
    (game ? 'Read skills/game-studio/visual-portfolio.md. ' : '')
  return (
    start +
    {
      discover:
        'Identify the first decision, a mistake and recovery, type of surface, real states and scope. Provide the requested count of distinct worldSeeds. Vary the actual task geometry. ' +
        (game
          ? 'Read skills/game-studio/SKILL.md. Declare engine runtime with engine:Godot or engine:Unity and touch for mobile. '
          : ''),
      research:
        'Before any drawing record categoryDefault and departure. Use exactly two or three inspected full PNG sources in portfolio.sources with image paths, title, URL, decision and without. Transfer a different major relationship per source. Describe how the layout or interaction would change without it. Supply the HTML and screenshot as a compact comparison. Assign one investigation per direction, with task-specific displayFamily, typeReason, leadSourceId and colorRelationship. ',
      author:
        'Inspect the full images in data.portfolio.sources. Apply the precommitted departure and give one compositionProvenance row per ID, with a visible location and consequence. Test colors in context and verify the actual loaded type and script. Make a separate toolkit of original controls and state changes. Render screen 1440x900 and mobile 390x844 from editable sources. ' +
        (game
          ? 'Also render setup, outcome and the same play moment without HUD. Preserve one camera and drawing system. '
          : 'Implement the complete core interaction in editable/index.html. Render a real secondary state. Run craft-web on trusted local code. ') +
        'Measure two local contrastPairs per width including ordinary text and a second control or state with PNG regions. Run craft-check before submitting.',
      jury: 'Predict an ordinary solution from the brief before opening the images. Review only the anonymous views. Could anyone produce this from the same prompt? Look for a cluster even when every label is legible. Keep each function intact and substitute another rendering. Fill treatment for all six areas independently of functional value. Fill challenge, test at least two signals and give concrete effects, differentiate necessary conventions from decoration. Mark interchangeable structures or multiple unsupported choices for repair. Assess each craftReview axis using visible evidence. Do not infer usability from static boards.',
      art: 'Compare implemented views to the selected screens. Independently challenge predictability and unsupported signals again. Verify transfer of the major decisions against the sources after recording that first impression. Check collateral regressions.',
    }[role]
  )
}
module.exports = {
  register,
  seal,
  trace,
  review,
  axes,
  instructions,
  areas,
  unresolved,
}
