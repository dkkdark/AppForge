const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const Ajv = require('ajv')
const studio = require('../plugins/appforge/lib/studio-v3')
const checks = require('../plugins/appforge/lib/studio-check')
const probe = require('../plugins/appforge/lib/probe')
const pack = require('../plugins/appforge/lib/pack')
const { read, write } = require('../plugins/appforge/lib/files')
const base = path.resolve(__dirname, '../plugins/appforge')

function workspace(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'forge-production-')))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

function state() {
  return {
    artDirection: 2,
    brandFirst: true,
    brief: 'Read an edition',
    discovery: {
      medium: 'web',
      journeys: [{ id: 'read', goal: 'Read', mode: 'reading' }],
      inventory: [{ id: 'letter', title: 'Letter', content: 'Two pages', journeys: ['read'] }],
      unknowns: ['Missing manuscript photo'],
    },
    selectedBrand: { name: 'Edition', digest: 'chosen', provisional: [] },
    selectedKitId: 'kit-2',
    selectedKit: {
      kitDigest: 'prior-kit',
      entry: 'index.html',
      mediaProof: { kind: 'typography', summary: 'Manuscript photograph unavailable', assets: [] },
    },
    compose: { composeDigest: 'prior-screen', entry: 'index.html' },
    field: {
      scouting: ['other', 'edition', 'new'].map((id) => ({ id, title: id, transfer: 'Study ' + id })),
      moodBoard: ['other', 'edition'].map((id) => ({ id, craftDnaSummary: id })),
      directions: [{ leadIds: ['other'] }, { leadIds: ['edition', 'new'] }],
    },
    round: 0,
    rounds: 1,
  }
}

const verdict = {
  leagueParity: 'matches-or-exceeds',
  kitFidelity: 'faithful',
  strongestReferenceGap: 'Footnotes',
  axes: {
    elementCraft: 'Citation',
    mediaAndLight: 'Ink',
    spatialComposition: 'Gutter',
    typographyAndRhythm: 'Line spacing',
    interactiveVitality: 'Reading position',
  },
  decision: 'pass',
  artDirectionFix: '',
}
const next = (s, stage, pending = [stage]) => Object.assign(s, { stage, pending })
const review = (s, result, root) =>
  studio.accept(s, 'critic', 'critic', result, root, root, 'reader', root, null, { next })

test('a two-colour reading kit needs no invented controls or artwork', async (t) => {
  const root = workspace(t)
  const dir = path.join(root, 'kit')
  fs.mkdirSync(dir)
  const entry = 'index.html'
  fs.writeFileSync(
    path.join(dir, entry),
    '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="tokens.css"><main><h1>Autumn</h1><p>The first letter.</p></main>',
  )
  fs.writeFileSync(path.join(dir, 'tokens.css'), 'body{background:white;color:black;font:18px/1.5 serif}')
  const role = { family: 'Book', weight: 400 }
  write(path.join(dir, 'tokens.json'), {
    colors: { paper: '#FFFFFF', ink: '#000000' },
    typography: { body: role, display: role },
  })
  const reading = await checks.checkKitCanvas(dir, entry, { requireWebfont: false, reading: true })
  assert.equal(reading.passed, true)
  assert.equal(reading.keyboardCheck.interactiveCount, 0)
  assert.equal(reading.tokenSummary.colors, 2)
  write(path.join(root, 'report.json'), reading)
  const action = await checks.checkKitCanvas(dir, entry, { requireWebfont: false })
  assert.ok(action.blockingIssues.some((item) => item.code === 'sparse-kit-controls'))
  await assert.rejects(checks.checkKitCanvas(dir, entry, { medium: 'game', reading: true }), /reading-only/)
  const s = state()
  const kit = studio.packet(root, 'kit-2', s, base)
  const draft = { kitCheck: 'report.json' }
  assert.equal(studio.checkCommission(kit, draft, root).valid, true)
  write(path.join(root, 'failed.json'), action)
  assert.throws(() => studio.checkCommission(kit, { kitCheck: 'failed.json' }, root), /kit-canvas-check/)
  const schema = kit.schema.properties
  assert.equal(schema.elementInventory.minItems, 1)
  const validate = new Ajv().compile(schema.mediaProof)
  assert.ok(validate({ kind: 'typography', summary: 'A passage', assets: [] }))
  assert.ok(!validate({ kind: 'photography', summary: 'A photo', assets: [] }))
  s.discovery.journeys.push({ id: 'comment', mode: 'action' })
  const mixed = studio.packet(root, 'kit-2', s, base)
  assert.throws(() => studio.checkCommission(mixed, draft, root), /every journey/)
  s.artDirection = 1
  const prior = studio.packet(root, 'kit-2', s, base)
  assert.equal(prior.schema.properties.elementInventory.minItems, 4)
  assert.equal(prior.data.readingOnly, undefined)
  assert.ok(!studio.packet(root, 'compose', s, base).schema.required.includes('mobileSecondary'))
})

test('the critic can replay a real reading change and sees only the chosen references', async (t) => {
  const root = workspace(t)
  const dir = path.join(root, 'preview')
  fs.mkdirSync(dir)
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    '<!doctype html><meta charset="utf-8"><style>section{min-height:110vh}</style><main><section><h1>Edition</h1></section><section><h2>Letter</h2></section></main>',
  )
  const report = await probe.run(
    dir,
    {
      widths: [1440, 390],
      steps: [
        { id: 'title', checks: [{ selector: 'h1', equals: 'Edition' }] },
        { id: 'body', action: 'scroll', selector: 'h2', checks: [{ selector: 'h2', equals: 'Letter' }] },
      ],
    },
    path.join(root, 'frames'),
  )
  assert.deepEqual(report.errors, [])
  const [screen, secondary, mobile, mobileSecondary] = report.states.map((r) => path.join('frames', r.file))
  const frames = { screen, secondary, mobile, mobileSecondary }
  const s = state()
  const live = (name) => path.join(root, name)
  Object.assign(s.selectedKit, { kitDir: dir, desktop: live(screen), mobile: live(mobile) })
  for (const [k, v] of Object.entries(frames)) s.compose[k] = live(v)
  s.compose.composeDir = dir
  for (const item of s.field.scouting) item.image = live(screen)
  const task = studio.packet(root, 'compose', s, base)
  assert.ok(task.schema.required.includes('mobileSecondary'))
  write(
    path.join(root, 'engineering.json'),
    await checks.run(dir, 'index.html', { mode: 'v3', requireWebfont: false }),
  )
  const check = (changes) =>
    studio.checkCommission(task, { engineeringCheck: 'engineering.json', ...frames, ...changes }, root)
  assert.equal(check({}).valid, true)
  assert.throws(() => check({ secondary: screen }), /changed desktop/)
  assert.throws(() => check({ mobileSecondary: mobile }), /changed phone/)
  assert.throws(() => check({ mobileSecondary: secondary }), /390 × 844/)
  assert.throws(() => check({ screen: mobile }), /1440 × 900/)
  const critic = studio.packet(root, 'critic', s, base)
  const { candidate, approvedKit, moodBoard, craftBoard } = critic.data
  assert.equal(path.join(candidate.composeDir, candidate.entry), path.join(dir, 'index.html'))
  assert.equal(approvedKit.mobile, live(mobile))
  assert.deepEqual(
    moodBoard.map((r) => r.id),
    ['edition', 'new'],
  )
  assert.doesNotMatch(fs.readFileSync(craftBoard, 'utf8'), /other/)
  pack.save(critic, path.join(root, 'critique'))
  const look = read(path.join(root, 'critique/look.json')).images[0]
  assert.equal(look.mobileSecondary, candidate.mobileSecondary)
  assert.deepEqual(fs.readFileSync(look.mobileSecondary), fs.readFileSync(live(mobileSecondary)))
  s.manual = s.screenApproval = true
  review(s, verdict, root)
  assert.equal(s.stage, 'choice-screen')
  assert.ok(fs.existsSync(s.screenComparison.mobileSecondary))
  assert.match(fs.readFileSync(s.screenComparison.index, 'utf8'), /mobile-secondary.png/)
  assert.match(fs.readFileSync(s.screenComparison.index, 'utf8'), /Manuscript photograph unavailable/)
})

test('a kit repair and an exhausted retry stay on the selected identity', (t) => {
  const root = workspace(t)
  const fix = {
    ...verdict,
    decision: 'revise',
    repairStage: 'kit',
    artDirectionFix: 'Restore the reading face',
  }
  const s = state()
  review(s, fix, root)
  assert.deepEqual(s.pending, ['kit-2'])
  assert.equal(s.rework['kit-2'].digest, 'prior-kit')
  assert.equal(s.rework.compose.fix, fix.artDirectionFix)
  assert.equal(s.round, 1)
  review(s, fix, root)
  assert.equal(s.blockedOn, 'kit')
  assert.equal(s.stage, 'blocked')
  studio.retry(s, 'Font supplied', null, next)
  assert.deepEqual(s.pending, ['kit-2'])
  assert.equal(s.rework['kit-2'].fix, 'Restore the reading face\nFont supplied')
  assert.equal(s.selectedBrand.digest, 'chosen')
  const page = state()
  review(page, { ...fix, repairStage: 'compose' }, root)
  assert.deepEqual(page.pending, ['compose'])
  assert.equal(page.rework.compose.digest, 'prior-screen')
  assert.equal(page.rework['kit-2'], undefined)
  assert.throws(() => review({ ...state(), artDirection: 1 }, fix, root), /Invalid critic/)
})
