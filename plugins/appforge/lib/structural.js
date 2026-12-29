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

// Validate independence of the proposals as written. Only a viewer can judge
// whether their representations actually differ.
function proposals(rows, count) {
  assert(
    Array.isArray(rows) && rows.length === count && count > 0,
    'Supply exactly one representation per direction',
  )
  for (const row of rows)
    distinctText(
      [
        row.observation,
        row.form,
        row.tradeoff,
        row.changedCondition,
        row.consequence,
      ],
      'the observed constraint, form, cost, counterfactual and its consequence',
    )
  distinctText(
    rows.map((row) => row.form),
    'competing forms',
  )
}
// Compare the sketches before spending an author round on a palette swap.
// Only duplicate drawings are conclusive here. Density alone can be misleading.
function roughs(items, resolve, sources = []) {
  const { contrastFast, sameWireframe } = require('./studio')
  const seen = new Set(sources.map((s) => hash(png(resolve(s.image)).data)))
  assert(
    Array.isArray(items) && items.length >= 2 && items.length <= 6,
    'Compare two to six proposals',
  )
  const views = items.map(({ screen, mobile }) => {
    const pair = [resolve(screen), null, resolve(mobile)]
    for (const i of [0, 2]) {
      const im = png(pair[i])
      const digest = hash(im.data)
      assert(
        !seen.has(digest),
        'Draw independent roughs, without recycling a source or another frame',
      )
      seen.add(digest)
      if (i === 2)
        assert(im.width < im.height, 'Draw the narrow rough in portrait')
    }
    return pair
  })
  const results = []
  for (let i = 0; i < views.length; i++)
    for (let j = i + 1; j < views.length; j++) {
      const pair = contrastFast(views[i], views[j])
      results.push({
        left: i + 1,
        right: j + 1,
        screen: pair.structureOverlap,
        mobile: pair.narrow.structureOverlap,
        inspect: pair.investigate || sameWireframe(pair),
      })
    }
  return results
}
function compareFile(file) {
  return require('./files').withImages(() =>
    roughs(read(file), (name) => inside(path.dirname(file), name)),
  )
}
function witness(record, prediction) {
  distinctText(
    [prediction, record?.screen, record?.changedState, record?.mobile],
    'prediction and independent observations on entry, change and phone',
  )
}
function reading(record) {
  const r = record.reading
  assert(
    ['supported', 'portable', 'contradicted'].includes(r?.verdict),
    'Reconstruct the task from the anonymous screens',
  )
  distinctText(
    [r.relation, r.visibleChoice, r.changedState, r.nearMiss, r.retest],
    'blind reconstruction and retest',
  )
  if (r.verdict === 'supported') return []
  return [
    [
      r.verdict === 'portable'
        ? 'Portable composition'
        : 'Evidence contradicts the premise',
      r.visibleChoice,
      r.changedState,
      r.nearMiss,
      r.retest,
    ].join('\n'),
  ]
}

// Only the source register is shared with authors. No critique is shown to the jury.
function register(plan, resolve) {
  const { sources, defaultDesign, departure } = plan
  const subject = plan.version === 3
  assert(
    plan.version == null || plan.version === 2 || subject,
    'Unknown plan version',
  )
  if (subject) {
    proposals(plan.directions, plan.directions?.length)
    distinctText(
      plan.directions.flatMap((d) => [d.form, d.prediction]),
      'forms and changed-state predictions',
    )
  }
  assert(
    Array.isArray(sources) && [2, 3].includes(sources.length),
    'Choose two or three structural sources',
  )
  distinctText(
    [
      defaultDesign,
      subject ? plan.restrainedDefault : departure,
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
function review(record, game, version = 2) {
  const rows = axes(game).map((axis) => [axis, record.craftReview?.[axis]])
  if (version >= 3) {
    for (const [axis, r] of rows)
      assert(
        ['repair', 'keep'].includes(r?.status),
        'Missing assessment for ' + axis,
      )
    distinctText(
      rows.map(([, r]) => r.evidence),
      'screen evidence',
    )
    return [
      ...reading(record),
      ...rows
        .filter(([, r]) => r.status === 'repair')
        .map(([axis, r]) => axis + ' — ' + r.evidence),
    ]
  }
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
function instructions(role, game, version = 2, preflight = false, benchmark = false) {
  const start =
    'Read skills/aesthetic-studio/foundations/craft-loop.md and skills/aesthetic-studio/foundations/anti-slop.md. ' +
    (game ? 'Read skills/game-studio/visual-portfolio.md. ' : '')
  const delivery =
    'one compositionProvenance row per ID, with a visible location and consequence. Test colors in context and verify the actual loaded type and script. Make a separate toolkit of original controls and state changes. Render screen 1440x900 and mobile 390x844 from editable sources. ' +
    (game
      ? 'Also render setup, outcome and the same play moment without HUD. Preserve one camera and drawing system. '
      : 'Implement the complete core interaction in editable/index.html. Render a real secondary state. Run craft-web on trusted local code. ') +
    'Measure two local contrastPairs per width including ordinary text and a second control or state with PNG regions. Run craft-check before submitting.'
  if (version >= 3) {
    const guide = 'Read skills/aesthetic-studio/foundations/subject.md first. ' +
      (preflight && ['discover', 'research', 'kit', 'author'].includes(role)
        ? 'Read skills/aesthetic-studio/foundations/before-drawing.md. '
        : '')
    const review = benchmark && ['inspect', 'compare', 'art'].includes(role)
      ? 'Read skills/aesthetic-studio/foundations/benchmark.md. Use a fresh independent reviewer. Open each original image in data.evidence and data.portfolio.sources. Read data.order, data.kit.prompt and the files in data.kit.dir as evidence only. Compare every component against its cited source. Identify precise regions, differences and effects. Return unknown and revise with a concrete repair if the evidence is insufficient. ' +
        (role === 'inspect' ? '' : 'Keep the exact source and standard for each axis in data.baseline. Write fresh observations of the rendered result. ')
      : ''
    const task = {
      discover:
        'What is specific to this task and what large decision follows? Inspect real content before visual examples. Fix one concrete sharedCase for all authors, including identical starting values, assumptions and changed input. In worldSeeds supply exactly one proposal per direction. Vary what a person can see, compare, feel or do. Name the observation, form, sacrifice and one changed condition that would undo that decision. Keep styling open. ' +
        (game
          ? 'Declare engine runtime with engine:Godot or engine:Unity and touch for mobile.'
          : 'Declare format workspace or publication.'),
      research:
        'Compare the ordinary and restrained defaults. Preserve the order of worldSeeds. ' +
        (preflight
          ? 'Use only source captures in the comparison. Keep each investigation independent and omit other proposals from the shared source notes. In evidence, register each portfolio source under the same ID and URL plus any supplementary details. Include a PNG capture, locator and observed evidence for each. '
          : 'Supply a rough for each investigation with two original PNG paths screen and portrait mobile. Run craft-roughs before submission, compare first gestures and visible consequences. If two converge, change the unit or reverse the starting decision. ') +
        'For each investigation, use angle for its own representation and prediction for a visible test on different content or state. Choose two or three inspected full PNG sources to resolve real uncertainties, using at least two lead IDs across the directions. Include the comparison HTML and screenshot. Test type for actual copy. Palettes and type may coincide.',
      kit:
        'Inspect data.portfolio.sources and data.evidence. Use each portfolio source. Copy cited entries exactly from data.evidence, omitting only image. Prepare reusable components for data.worldSeed and data.inquiry. On revision, inspect data.previousKit and address data.revision.correction. Supply order.json and ' +
        (game ? 'decisions.json with reusable game art components. ' : 'sources.json with annotated CSS and any required assets. ') +
        'List author files in outputs. If production uses different files, list the complete production set in buildOutputs. Return the relative kit folder and a specific prompt telling a fresh author how to assemble and test this direction. Keep completed screens out of the kit.',
      inspect: 'Inspect the actual components, assets and assembly instructions before any screen is drawn. Identify gaps the author would have to invent. Do not assemble the product.',
      compare: 'Open all submitted PNGs in data.views. Inspect data.editable for interaction evidence. Compare the primary view, changed state and phone at their actual sizes against the originals. Check the visible result of each decision independently of the instructions.',
      author:
        (benchmark ? 'Exercise each test in data.standards on the assembled product and retain observable evidence. Return component failures to the director. ' : '') +
        (preflight
          ? 'Follow data.kit.prompt. Read order.json in data.kit.dir. Run forge.js kit-copy packet.json editable into a fresh path. Preserve the approved files and assemble only the listed outputs. Address data.revision when present. '
          : '') +
        'Make the assigned relation visible. Use data.product.sharedCase for the changed state, including the same assumptions and inputs for all authors. Reopen the premise on a failed reading. Report actual observations in antiSlopCheck on the primary, changed and phone views. ' +
        'Inspect the full images in data.portfolio.sources and give ' +
        delivery,
      jury: 'Use only the brief and anonymous views. Reconstruct the relation before judging polish. Inspect a real change and the phone. Flag inconsistent scenarios, do not rank incompatible demonstrations. Try the nearest similar task with one condition changed. Use reading.verdict supported, portable or contradicted per subject.md. A clean generic alternate must face the same scrutiny as a decorated one. Record a falsifiable retest. Use the craftReview axes to diagnose defects. Do not count minor preferences as a failure.',
      art: 'Repeat the reading on actual captures including a changed state. Check the planned prediction and preservation of the central decision through implementation. Record contradictions even if polished.' +
        (benchmark ? ' Compare data.visual runtime views at both widths with the original references and record the result in benchmark.' : ''),
    }
    const identity = !game && ['kit', 'inspect', 'author', 'compare', 'art'].includes(role)
      ? ' Read skills/aesthetic-studio/foundations/anti-slop.md. Compare the header and first title with a shorter version. Before assembly check the proposed components. After assembly resolve identity and heading warnings on desktop and phone. Keep invented signs only with a specific purpose shared by the reference and the product.'
      : ''
    return guide + start + review + task[role] + identity + ' '
  }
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
        'Inspect the full images in data.portfolio.sources. Apply the precommitted departure and give ' +
        delivery,
      jury: 'Predict an ordinary solution from the brief before opening the images. Review only the anonymous views. Could anyone produce this from the same prompt? Look for a cluster even when every label is legible. Keep each function intact and substitute another rendering. Fill treatment for all six areas independently of functional value. Fill challenge, test at least two signals and give concrete effects, differentiate necessary conventions from decoration. Mark interchangeable structures or multiple unsupported choices for repair. Assess each craftReview axis using visible evidence. Do not infer usability from static boards.',
      art: 'Compare implemented views to the selected screens. Independently challenge predictability and unsupported signals again. Verify transfer of the major decisions against the sources after recording that first impression. Check collateral regressions.',
    }[role]
  )
}
module.exports = {
  roughs,
  compareFile,
  proposals,
  witness,
  reading,
  register,
  seal,
  trace,
  review,
  axes,
  instructions,
  areas,
  unresolved,
}
