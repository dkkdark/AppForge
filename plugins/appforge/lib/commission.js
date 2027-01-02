// Discovery preserves the brief. Research can append verified needs before design.
// Every accepted destination then requires runtime evidence.
const path = require('node:path')
const fs = require('node:fs')
const { PNG } = require('pngjs')
const { assert, png, hash } = require('./files')
const text = { type: 'string', pattern: '\\S', maxLength: 600 }
const id = { type: 'string', pattern: '^[a-z][a-z0-9-]{0,55}$' }
const list = (items, minItems = 0) => ({ type: 'array', minItems, items, uniqueItems: true })
const record = (properties, optional = []) => ({
  type: 'object',
  properties,
  additionalProperties: false,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
})
const norm = (value) => String(value).trim().normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')
function distinct(values, message) {
  assert(new Set(values.map(norm)).size === values.length, message)
}

// Match a visitor's stage. A useful tool inside the product can still be the wrong front page.
const arrival = { enum: ['introduction', 'catalogue', 'detail', 'reading', 'workspace', 'play'] }
function discoverySchema(game, edition = 1) {
  return record({
    purpose: text,
    audience: list(text, 1),
    context: text,
    distinction: text,
    constraints: list(text),
    assumptions: list(text),
    unknowns: list(text),
    ...(edition >= 2 ? { visualEvidence: { enum: ['documentary', 'authored', 'open'] } } : {}),
    ...(edition >= 3
      ? {
          baseline: record({
            journey: id,
            expected: text,
            freedom: text,
            ...(edition >= 4 ? { arrival, firstQuestion: { ...text, maxLength: 220 } } : {}),
          }),
        }
      : {}),
    journeys: list(
      record(
        {
          id,
          goal: text,
          success: text,
          recovery: text,
          mode: { enum: game && edition >= 2 ? ['action'] : ['action', 'reading'] },
        },
        edition >= 2 ? [] : ['mode'],
      ),
      1,
    ),
    inventory: list(
      record({
        id,
        title: text,
        kind: { enum: game ? ['screen', 'scene', 'state', 'level'] : ['page', 'section', 'screen', 'state'] },
        journeys: list(id, 1),
        entry: text,
        content: text,
        outcome: text,
      }),
      1,
    ),
    ...(game
      ? {
          gameSpec: record({
            engine: text,
            dimensions: { enum: [2, 3] },
            inputMode: text,
            coreLoop: text,
            runtime: { enum: ['browser', 'engine'] },
            progression: text,
          }),
        }
      : {}),
  })
}

function discover(d, game) {
  const { inventory, journeys } = d
  distinct(
    inventory.map((v) => v.id),
    'Give every screen, section or level a unique id',
  )
  distinct(
    inventory.map((v) => v.outcome),
    'Name the distinct visible outcome of each destination',
  )
  distinct(
    journeys.map((j) => j.id),
    'Give each journey its own id',
  )
  distinct(
    journeys.map((j) => j.goal),
    'Identify different user goals',
  )
  const ids = new Set(journeys.map((j) => j.id))
  if (d.baseline) assert(ids.has(d.baseline.journey), 'Benchmark a real primary journey in the product map')
  const covered = new Set()
  for (const v of inventory)
    for (const id of v.journeys) {
      assert(ids.has(id), 'Unknown journey ' + id + ' at ' + v.id)
      covered.add(id)
    }
  for (const j of journeys) {
    assert(covered.has(j.id), 'Map the full journey to the inventory: ' + j.id)
    assert(norm(j.success) !== norm(j.recovery), 'Distinguish success from recovery for ' + j.id)
  }
  if (game) {
    const spec = d.gameSpec
    if (game.engine) assert(norm(spec.engine) === norm(game.engine), 'Preserve the requested engine')
    if (!game.dimensions && game.scenePreview === 'blender')
      assert(spec.dimensions === 3, 'Keep the requested 3D world')
    if (game.dimensions)
      assert(spec.dimensions === game.dimensions, 'Keep the requested ' + game.dimensions + 'D world')
    if (/godot|unity|unreal/i.test(spec.engine))
      assert(spec.runtime === 'engine', 'Provide native engine evidence for ' + spec.engine)
    const levels = inventory.filter((v) => v.kind === 'level')
    if (game.levelCount)
      assert(levels.length === game.levelCount, 'Map all ' + game.levelCount + ' requested levels separately')
    assert(
      inventory.some((v) => ['scene', 'level'].includes(v.kind)),
      'Include a playable scene or level',
    )
  }
  // Existing studio stages consume these lists. Derive them once instead of asking the author to repeat them.
  return {
    ...d,
    medium: game ? 'game' : 'web',
    realViews: inventory.map((v) => v.id),
    coreFlows: journeys.map((j) => j.goal),
  }
}
function workKey(url) {
  const u = new URL(url)
  // Storefronts identify products in the query. Referral tags do not change the work.
  for (const key of [...u.searchParams.keys()])
    if (/^(?:utm_.+|ref|ref_src|gclid|fbclid|mc_cid|mc_eid|yclid)$/i.test(key)) u.searchParams.delete(key)
  u.searchParams.sort()
  return u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '') + u.search
}

// Two proposals omit the middle study. Further proposals follow the first three.
const boldIndex = (count) => Math.min(count, 3) - 1
function researchSchema(base, directions, edition = 1, game = false, discovery, singleView = false) {
  const fullVisit = edition >= 6 && !game && publicPage(discovery?.baseline?.arrival) && !singleView
  const shape = edition >= 5 && discoverySchema(game, edition).properties
  const phrase = { ...text, maxLength: 260 }
  const style = base.properties.directions.items.properties.style
  const p = base.properties
  const row = record(
    {
      ...p.scouting.items.properties,
      observation: text,
      transfer: text,
      avoid: text,
      sector: text,
      title: text,
      creator: text,
      ...(shape && { targets: list(id, 1) }),
    },
    ['targets'],
  )
  const project = p.directions.items.properties
  const adapted = record({
    ...style.properties,
    typeSource: text,
    rationale: text,
    colors: {
      ...style.properties.colors,
      items: record(
        {
          ...style.properties.colors.items.properties,
          applied: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
        },
        ['applied'],
      ),
    },
  })
  return record({
    ...(shape
      ? {
          extension: record({
            journeys: list(shape.journeys.items),
            inventory: list(shape.inventory.items),
            ...(edition >= 6 && { shared: text }),
          }),
        }
      : {}),
    scouting: { ...list(row, 6), maxItems: Math.max(10, 4 + directions) },
    ...(edition >= 3
      ? {
          peerTests: {
            ...list(
              record(
                {
                  sourceId: text,
                  ...(shape
                    ? {
                        inside: record({
                          url: text,
                          image: text,
                          action: phrase,
                          observed: phrase,
                          carry: phrase,
                          leave: phrase,
                          targets: list(id, 1),
                        }),
                      }
                    : {}),
                  ...(fullVisit && {
                    beyond: record({
                      image: text,
                      observed: phrase,
                      question: phrase,
                      content: phrase,
                      target: id,
                    }),
                  }),
                  cue: { ...text, maxLength: 96 },
                  ...(edition >= 4
                    ? {
                        arrival,
                        phone: { type: 'string', pattern: '\\.png$', maxLength: 300 },
                        appearance: record({
                          layout: { ...text, maxLength: 230 },
                          navigation: { ...text, maxLength: 230 },
                          outlined: { enum: ['none', 'one', 'repeated'] },
                          filled: { enum: ['none', 'one', 'repeated'] },
                        }),
                      }
                    : {}),
                  rect: style.properties.field,
                  check: { ...text, maxLength: 210 },
                },
                ['phone'],
              ),
              2,
            ),
            maxItems: 2,
          },
        }
      : {}),
    moodBoard: { ...list(record({ id: text, craftDnaSummary: text }), 3), maxItems: 5 },
    signal: record({
      ...(shape ? { trial: record({ sourceId: text, screen: id, change: phrase }) } : {}),
      ...(edition >= 6 && {
        collection: record({
          sourceId: text,
          technique: phrase,
          frames: { ...list(record({ rect: style.properties.field, cue: phrase }), 2), maxItems: 2 },
        }),
      }),
      kind: { enum: ['current', 'forecast', 'aesthetic'] },
      sources: { ...list(text, 2), maxItems: 4 },
      observation: text,
      decision: { enum: ['use', 'leave'] },
      reason: text,
    }),
    directions: {
      ...list(
        record({
          leadIds: { ...list(text, edition >= 2 ? 2 : 3), maxItems: 5 },
          study: record({
            ...project.study.properties,
            ...(edition >= 2
              ? {
                  opening: text,
                  focus: { ...text, maxLength: 160 },
                  medium: { enum: ['photo', 'type', 'drawing', 'scene'] },
                }
              : {}),
            ...(edition >= 3 ? { emphasis: { ...text, maxLength: 180 } } : {}),
            fit: text,
            restraint: text,
            subject: record({
              sourceId: text,
              cue: { ...text, maxLength: 96 },
              rect: style.properties.field,
            }),
          }),
          style: adapted,
        }),
        directions,
      ),
      maxItems: directions,
    },
  })
}

const publicPage = (stage) => ['introduction', 'catalogue', 'detail'].includes(stage)
function needsOpening(discovery) {
  const stage = discovery?.baseline?.arrival
  return (
    stage === 'introduction' ||
    (publicPage(stage) && (discovery.visualEvidence === 'documentary' || !!discovery.baseline.sections))
  )
}

// Validate the match twice, before and after the worker's files are admitted.
// The curator checks the real screens independently of these labels.
function matchArrival(d, discovery, referenceMode) {
  const stage = discovery?.baseline?.arrival
  if (!stage) return
  for (const peer of d.peerTests) {
    assert(peer.arrival === stage, 'Compare two products at the same point in the visit: ' + stage)
  }
  for (const dir of d.directions) {
    const peers = d.peerTests.filter((t) => dir.leadIds.includes(t.sourceId)).map((t) => t.sourceId)
    if (needsOpening(discovery))
      assert(
        peers.includes(dir.study.sourceId),
        'Base the opening on an actual comparable presentation at this stage',
      )
    if (publicPage(stage) && referenceMode !== 'identity')
      assert(
        peers.includes(dir.style.source),
        'Anchor the interface palette to a comparable product of the same kind in leadIds',
      )
    if (discovery.visualEvidence === 'documentary')
      assert(dir.study.medium === 'photo', 'Select genuine photographic evidence in both studies')
  }
}
function validateResearch(d, stats, now = Date.now()) {
  const byId = new Map(d.scouting.map((r) => [r.id, r]))
  const lookup = (id) => {
    const r = byId.get(id)
    assert(r, 'Use an inspected work: ' + id)
    return r
  }
  assert(stats.adjacentFields >= 2, 'Use two different adjacent fields')
  const direct = new Set()
  for (const r of d.scouting) {
    if (r.date !== 'archive') {
      const ms = Date.parse(r.date)
      assert(
        Number.isFinite(ms) && ms <= now && new Date(ms).toISOString().slice(0, 10) === r.date,
        'Use a real publication date or archive: ' + r.id,
      )
    }
    const u = new URL(r.url)
    if (r.category !== 'social') {
      assert(
        !require('./balance').platforms.some(([host]) => host.test(u.hostname)),
        'Do not count a creator post as a product: ' + r.id,
      )
    }
    if (r.category === 'direct') direct.add(norm(r.creator))
  }
  assert(direct.size >= 2, 'Inspect two different products from independent makers')
  const evidence = d.signal.sources.map(lookup)
  assert(
    evidence.some((r) => r.category === 'social') && new Set(evidence.map((r) => norm(r.creator))).size > 1,
    'Support the signal with independent work including a creator post',
  )
  const collection = d.signal.collection
  if (collection) {
    const row = lookup(collection.sourceId)
    assert(
      row.category !== 'direct' &&
        d.signal.sources.includes(row.id) &&
        new URL(row.url).pathname.split('/').filter(Boolean).length,
      'Cite a specific visual collection post from the signal, separate from product research',
    )
    distinct(
      [collection.technique, ...collection.frames.map((f) => f.cue)],
      'Identify two different works or frames in the same post',
    )
    const [a, b] = collection.frames.map((f) => f.rect)
    const overlap = (i) => Math.max(0, Math.min(a[i] + a[i + 2], b[i] + b[i + 2]) - Math.max(a[i], b[i]))
    assert(
      Math.min(...a.slice(2), ...b.slice(2)) >= 96 &&
        overlap(0) * overlap(1) < Math.min(a[2] * a[3], b[2] * b[3]) * 0.1,
      'Select two separate readable examples in the visual collection',
    )
  }
  if (collection && d.signal.decision === 'use') {
    const { leadIds } = d.directions[boldIndex(d.directions.length)]
    assert(
      leadIds.includes(collection.sourceId) || leadIds.includes(d.signal.trial.sourceId),
      'Assign the adopted visual collection or trial source to the bold study (third when present)',
    )
  }
  if (d.signal.kind === 'current') {
    const recent = evidence.filter((r) => now - Date.parse(r.date) <= 365 * 86400000)
    assert(
      new Set(recent.map((r) => norm(r.creator))).size >= 2 && recent.some((r) => r.category === 'social'),
      'A current signal needs two independent dated works from the last year including a social post. Label other observations as aesthetic',
    )
  }
  if (d.signal.kind === 'forecast')
    assert(
      evidence.some((r) => r.date !== 'archive'),
      'Identify a dated publication for the forecast',
    )
  distinct(
    d.moodBoard.map((m) => m.id),
    'Shortlist each work once',
  )
  const categories = (entries) => new Set(entries.map((id) => lookup(id).category)).size
  assert(
    categories(d.moodBoard.map((m) => m.id)) === 3,
    'Include product, adjacent field and social work in the shortlist',
  )
  const modern = d.directions.every((dir) => dir.study.opening)
  if (d.peerTests) {
    distinct(
      d.peerTests.map(({ sourceId }) => lookup(sourceId).creator),
      'Compare independent makers',
    )
    distinct(
      d.peerTests.map((t) => t.check),
      'Test two complementary properties of the core task',
    )
    for (const test of d.peerTests) {
      const r = lookup(test.sourceId)
      assert(r.category === 'direct', 'Use a comparable direct product for the core task: ' + test.sourceId)
      if (test.appearance)
        distinct(
          [test.appearance.layout, test.appearance.navigation, test.check],
          'Observe the layout and navigation separately from the task for ' + test.sourceId,
        )
      assert(
        norm(r.observation).includes(norm(test.cue)),
        'Quote a visible detail from the direct observation: ' + test.sourceId,
      )
    }
    distinct(
      d.directions.map((d) => d.study.emphasis),
      'Show what each option prioritises for the user',
    )
  } else {
    distinct(
      d.directions.map((dir) => dir.leadIds[0]),
      'Assign independent primary leads',
    )
    if (modern)
      distinct(
        d.directions.map(({ study }) => study.focus),
        'Give each direction a distinct concrete subject, operation or moment in the supplied material',
      )
    distinct(
      d.directions.map(({ study }) => (modern ? study.opening : study.subject.cue)),
      modern
        ? 'Compare different ways into the product'
        : 'Choose different concrete subject details before drawing',
    )
  }
  for (const dir of d.directions) {
    if (d.peerTests)
      assert(
        d.peerTests.some((t) => dir.leadIds.includes(t.sourceId)),
        'Include a comparable product in each study',
      )
    if (modern) dir.leadIds.forEach(lookup)
    else assert(categories(dir.leadIds) === 3, 'Give each designer a direct, adjacent and social source')
    assert(dir.leadIds.includes(dir.study.sourceId), 'Use the assigned sources in the study')
    const { sourceId, cue } = dir.study.subject
    assert(
      dir.leadIds.includes(sourceId) && norm(lookup(sourceId).observation).includes(norm(cue)),
      'Quote a visible subject detail directly from the assigned observation: ' + cue,
    )
  }
}

// Append, never substitute, so an observed convenience cannot displace a required
// route or renumber a flowIndex. A targeted visual restudy uses the accepted map.
function afterResearch(discovery, field, game, restudy = false) {
  if (!field.extension) return discovery
  const { journeys, inventory } = field.extension
  const plan = restudy
    ? discovery
    : discover(
        {
          ...discovery,
          journeys: [...discovery.journeys, ...journeys],
          inventory: [...discovery.inventory, ...inventory],
        },
        game,
      )
  const screens = new Set(plan.inventory.map((v) => v.id))
  const covered = new Set()
  const trace = (sourceId, targets) => {
    for (const target of targets) {
      assert(screens.has(target), 'Unknown destination from ' + sourceId + ': ' + target)
      covered.add(target)
    }
  }
  for (const row of field.scouting) {
    if (!row.targets) continue
    assert(row.category === 'direct', 'Use product evidence for destinations: ' + row.id)
    trace(row.id, row.targets)
  }
  for (const { sourceId, inside } of field.peerTests) {
    const url = new URL(inside.url)
    assert(
      /^https?:$/.test(url.protocol) && !url.username && !url.password,
      'Use a public source for the inside view of ' + sourceId,
    )
    distinct(
      [inside.action, inside.observed, inside.carry, inside.leave],
      'Distinguish evidence, transfer and exclusions for ' + sourceId,
    )
    trace(sourceId, inside.targets)
  }
  const topics = field.peerTests.map((peer) => peer.beyond).filter(Boolean)
  if (topics.length) {
    assert(topics.length === 2, 'Include both peer continuations')
    const sections = topics.map((topic) => topic.target)
    distinct(sections, 'Map two distinct useful topics beyond the opening offer')
    distinct(
      topics.map((v) => v.question),
      'Address two different visitor questions',
    )
    distinct(
      topics.map((v) => v.content),
      'Give each question its own specific answer or material',
    )
    for (const [i, topic] of topics.entries()) {
      trace(field.peerTests[i].sourceId, [topic.target])
      distinct(
        [topic.observed, topic.question, topic.content],
        'Distinguish the reference from the actual content',
      )
    }
    assert(plan.journeys.length >= 2, 'Include a second useful visitor goal from the comparable products')
    if (restudy)
      assert(
        sections.every((id) => discovery.baseline.sections?.includes(id)),
        'Keep the agreed content during a visual restudy',
      )
    else plan.baseline = { ...plan.baseline, sections }
  }
  for (const item of inventory)
    assert(covered.has(item.id), 'Tie the new destination to an observed product need: ' + item.id)
  const trial = field.signal.trial
  assert(screens.has(trial.screen), 'Try the visual idea on an actual destination')
  assert(
    field.signal.sources.includes(trial.sourceId) &&
      field.scouting.some((r) => r.id === trial.sourceId && r.category === 'social'),
    'Choose a credited creator post from the signal for the trial',
  )
  return plan
}

// Preserve the visible task comparison separately from each artist's subject.
// Both authors may study the same proven convention or the same product.
function subjects(field, dir) {
  const hashes = new Set()
  const crop = (subject, name, peer = false) => {
    const im = png(field.scouting.find((r) => r.id === subject.sourceId).image)
    const [x, y, width, height] = subject.rect
    assert(
      x >= 0 &&
        y >= 0 &&
        width >= (peer ? 72 : 24) &&
        height >= (peer ? 40 : 24) &&
        x + width <= im.width &&
        y + height <= im.height,
      'Select a readable ' + (peer ? 'task' : 'subject') + ' crop inside ' + subject.sourceId,
    )
    const out = new PNG({ width, height })
    PNG.bitblt(im, out, x, y, width, height, 0, 0)
    let varied = false
    for (let j = 4; j < out.data.length; j += 4) {
      if (out.data.readUInt32BE(j) !== out.data.readUInt32BE(0)) {
        varied = true
        break
      }
    }
    assert(varied, 'Select a visible detail instead of a blank field: ' + subject.sourceId)
    const fingerprint = hash(out.data)
    if (peer || !field.peerTests) {
      assert(
        !hashes.has(fingerprint),
        peer ? 'Show two independent task examples' : 'Assign a different observed detail to each designer',
      )
      hashes.add(fingerprint)
    }
    const file = path.join(dir, name + '.png')
    fs.writeFileSync(file, PNG.sync.write(out))
    return file
  }
  const series = field.signal?.collection
  if (series) {
    for (const [i, frame] of series.frames.entries())
      frame.crop = crop({ sourceId: series.sourceId, rect: frame.rect }, 'style-' + (i + 1), true)
  }
  for (const [i, t] of (field.peerTests || []).entries()) t.crop = crop(t, 'peer-' + (i + 1), true)
  for (const [i, direction] of field.directions.entries()) {
    direction.study.subjectCrop = crop(direction.study.subject, 'subject-' + (i + 1))
  }
}
module.exports = {
  boldIndex,
  publicPage,
  needsOpening,
  matchArrival,
  text,
  record,
  list,
  norm,
  discoverySchema,
  discover,
  researchSchema,
  validateResearch,
  subjects,
  workKey,
  afterResearch,
}
