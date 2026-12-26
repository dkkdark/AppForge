const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const { PNG } = require('pngjs')
const ui = require('../plugins/appforge/lib/game-ui')
const { live } = require('../plugins/appforge/lib/contracts')
const {
  start,
  packet,
  submit,
  load,
} = require('../plugins/appforge/lib/session')
const { write, files, hash } = require('../plugins/appforge/lib/files')
const game = { ui: true, playtest: true, previewFirst: true, mobile: true }
const spec = {
  game,
  visual: true,
  labels: ['A', 'B'],
  items: ['setup', 'play', 'outcome'],
}
const makeReading = () => ({
  setup: { point: [0.25, 0.25], actionable: true, action: 'Equip' },
  outcome: { point: [0.25, 0.25], actionable: true, action: 'Upgrade' },
  exchange: { balance: 7, price: 5, remaining: 2 },
  tests: Object.fromEntries(
    ['action', 'world', 'lettering', 'authorship', 'feedback'].map((k) => [
      k,
      { passed: true, region: 'top', evidence: 'visible' },
    ]),
  ),
})
function temp(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'appforge-ui-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  return folder
}
function frames(folder) {
  const image = (name, v) => {
    const p = new PNG({ width: 100, height: 180 })
    for (let i = 0; i < p.data.length; i += 4)
      p.data.writeUInt32BE(i < 8000 ? 0x111111ff : 0x333333ff, i)
    p.data.fill(v, 100 * 100 * 4, 120 * 100 * 4)
    const file = path.join(folder, name + '.png')
    fs.writeFileSync(file, PNG.sync.write(p))
    return file
  }
  const proof = (phase, v) => ({
    after: image(phase + '-changed', v),
    target: [10, 20, 40, 50],
    feedback: [20, 100, 10, 10],
    menuRef: phase,
    construction: 'object',
  })
  const interfaceProof = {
    setup: proof('setup', 10),
    outcome: proof('outcome', 20),
    worldSignals: [],
    type: {
      faces: ['A', 'B'],
      trial: 0,
      sample: 'A 123',
      decision: 'readable',
    },
    exchange: { balance: 7, price: 5, remaining: 2 },
  }
  const contentViews = Object.fromEntries(
    spec.items.map((k, i) => [k, { mobile: image(k, i + 40) }]),
  )
  return {
    trials: [{}],
    gameArt: { interfaceProof },
    contentViews,
    screen: contentViews.setup.mobile,
    toolkit: image('sheet', 90),
    references: { setup: 'yes', outcome: 'yes' },
  }
}
test('roles get a small relevant subset of the source library', () => {
  const cards = ui.select()
  assert.equal(new Set(cards.map((v) => v.url)).size, cards.length)
  assert(
    cards.length >= 20 &&
      cards.every(
        (v) =>
          v.url.startsWith('https://') &&
          v.exercise &&
          v.source &&
          !Object.hasOwn(v, 'ru'),
      ),
  )
  const ids = new Set()
  for (const role of [
    'author',
    'aesthetic',
    'identity',
    'critic',
    'jury',
    'research',
    'maker',
    'build',
    'technical',
    'editor',
    'experience',
    'art',
  ]) {
    const assigned = ui.select(role)
    assert(assigned.length <= 4)
    assigned.forEach((v) => ids.add(v.id))
    assert(ui.guide(game, role).includes(assigned[0].exercise))
    assert.equal(ui.guide({}, role), '')
  }
  assert.equal(ids.size, cards.length)
  assert.throws(() => ui.select('__proto__'))
})
test('new schema uses two assigned game menu references and keeps old runs compatible', () => {
  const schema = live('research', true, false, false, null, spec)
  assert(
    schema.properties.investigations.items.properties.study.required.includes(
      'menus',
    ),
  )
  const assigned = {
    sourceIds: ['a', 'b'],
    study: { menus: { setup: { ref: 'a' }, outcome: { ref: 'b' } } },
  }
  ui.sources(assigned)
  assigned.study.menus.outcome.ref = 'a'
  assert.throws(() => ui.sources(assigned), /distinct/)
  assigned.study.menus.outcome.ref = 'foreign'
  assert.throws(() => ui.sources(assigned), /assigned/)
  const next = live('author', true, false, false, null, spec)
  assert(next.properties.gameArt.required.includes('interfaceProof'))
  const old = live('author', true, false, false, null, {
    ...spec,
    game: { playtest: true },
  })
  assert(!old.properties.gameArt.required.includes('interfaceProof'))
  assert(
    live('editor', true, false, false, null, spec).required.includes(
      'interfaceGoals',
    ),
  )
})
test('paired states must show local feedback, a real comparison and a consistent price', (t) => {
  const dir = temp(t),
    c = frames(dir)
  const verify = (obj) => ui.stateProof(game, obj, (f) => f)
  verify(c)
  const corrupt = (f, why) => {
    const d = structuredClone(c)
    f(d.gameArt.interfaceProof)
    assert.throws(() => verify(d), why)
  }
  corrupt((p) => (p.setup.after = c.contentViews.play.mobile), /new state/)
  corrupt((p) => (p.outcome.feedback = [0, 0, 20, 20]), /Missing feedback/)
  corrupt((p) => (p.outcome.target = [0, 0, 100, 180]), /specific visible/)
  corrupt((p) => (p.exchange.remaining = 1), /price/)
  corrupt((p) => (p.type.faces = ['A', 'a']), /distinct type/)
  corrupt((p) => (p.type.trial = 1), /real trial/)
})
test('control intent stays blind and conflicting first reads block admission', (t) => {
  const c = frames(temp(t))
  const evidence = ui.blind(
    {
      game,
      concepts: { x: c },
      editor: { interfaceGoals: { setup: 'wear', outcome: 'improve' } },
    },
    'x',
    (_, f) => f,
  )
  assert(evidence.firstReadFrames.play && evidence.changes.setup)
  assert(!/target|exchange|construction|faces/.test(JSON.stringify(evidence)))
  const r = makeReading()
  assert.deepEqual(ui.objections(r, c, true), [])
  r.outcome.point = [0.5, 0.25]
  assert.match(ui.objections(r, c, true).join(), /misses/)
  r.outcome.point = null
  assert.equal(ui.objections(r, c, false).length, 0)
  assert.match(ui.objections(r, c, true).join(), /unclear/)
  r.exchange = { price: 7, balance: 5, remaining: 0 }
  assert.match(ui.objections(r, c, false).join(), /misread/)
  r.tests.authorship.passed = false
  assert.match(ui.objections(r, c, false).join(), /authorship/)
})
test('a blind miss sends only the affected option to a board repair, no engine work', (t) => {
  const dir = temp(t),
    root = path.join(dir, 'run')
  start(root, 'mobile game', { preview: 'quick' })
  const s = load(root)
  const blind = path.join(root, 'blind')
  fs.mkdirSync(blind)
  const c = frames(blind)
  const labels = ['A', 'B']
  const assessment = {}
  for (let k of labels) {
    assessment[k] = {
      firstRead: 'check',
      alternative: 'other',
      decision: 'pass',
      action: 'retain',
      interfaceRead: makeReading(),
      tests: Object.fromEntries(
        ['composition', 'hierarchy', 'controls', 'material', 'continuity'].map(
          (id) => [id, { passed: true, region: id, evidence: 'tested' }],
        ),
      ),
    }
  }
  assessment.B.interfaceRead.outcome.point = [0.6, 0.2]
  Object.assign(s, {
    stage: 'critic',
    pending: ['critic'],
    ballot: { A: 'author-1', B: 'author-2' },
    concepts: { 'author-1': c, 'author-2': c },
    publicViews: { A: [c.screen], B: [c.screen] },
    looks: {},
    blindHash: hash(JSON.stringify(files(blind))),
  })
  write(path.join(root, 'session.json'), s)
  assert(packet(root, 'critic').instructions.includes('firstReadFrames'))
  const reply = path.join(dir, 'response.json')
  write(reply, { assessment })
  const result = submit(root, 'critic', reply, 'test-critic')
  assert.deepEqual(result.pending, ['author-2'])
  assert.match(load(root).rework['author-2'].correction, /misses/)
  assert(load(root).concepts['author-1'])
})
test('a retrospective on legacy boards hides author data and preserves the choice', (t) => {
  const dir = temp(t),
    root = path.join(dir, 'run')
  start(root, 'mobile game')
  const s = load(root)
  const c = frames(root)
  const { setup, play, outcome } = c.contentViews
  c.contentViews = { hero: setup, duel: play, reward: outcome }
  delete s.game.ui
  delete s.game.previewFirst
  delete c.gameArt.interfaceProof
  Object.assign(s, {
    stage: 'choice',
    editor: {},
    presentation: { slots: { A: 'author-1' } },
    concepts: { 'author-1': c },
  })
  const journal = path.join(root, 'session.json')
  write(journal, s)
  const before = files(root)
  const run = (dest) =>
    require('node:child_process').spawnSync(
      process.execPath,
      [require.resolve('../plugins/appforge/forge.js'), 'ui-audit', root, dest],
      { encoding: 'utf8' },
    )
  assert.match(run(path.join(root, 'mistake')).stderr, /outside the run/)
  const out = path.join(dir, 'review')
  const result = run(out)
  assert.equal(result.status, 0, result.stderr)
  const msg = JSON.parse(fs.readFileSync(path.join(out, 'packet.json')))
  assert(!JSON.stringify(msg.data).includes('author-1'))
  const views = msg.data.candidates.A
  assert.deepEqual(Object.keys(views.firstReadFrames), [
    'setup',
    'play',
    'outcome',
  ])
  assert.deepEqual(views.changes, {})
  assert.deepEqual(files(root), before)
})
