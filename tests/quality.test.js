const test = require('node:test'),
  assert = require('node:assert/strict')
const path = require('node:path'),
  fs = require('node:fs'),
  os = require('node:os')
const { PNG } = require('pngjs')
const { hash } = require('../plugins/appforge/lib/files')
const benchmarks = require('../plugins/appforge/lib/benchmarks')
const progression = require('../plugins/appforge/lib/progression')
const quality = require('../plugins/appforge/lib/quality')
const surface = require('../plugins/appforge/lib/surface')
function setup(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-test-'))
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  return folder
}
function frame(folder, n) {
  const p = new PNG({ width: 400, height: 280 })
  for (let y = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++) {
      const clipped =
        y >= 230 && y < 255 && x >= 50 && x < 220 + Math.min(y - 230, 7)
      const solid = x > 100 && x < 318 && y > 35 + n && y < 195
      const c = clipped
        ? n % 2
          ? 0x17332aff
          : 0x512058ff
        : solid
          ? 0xca745aff
          : n % 2
            ? 0xf5ebf5ff
            : 0xe4f1eeff
      p.data.writeUInt32BE(c, 4 * (p.width * y + x))
    }
  const file = path.join(folder, n + '.png')
  fs.writeFileSync(file, PNG.sync.write(p))
  return file
}
test('same treatment survives recoloring and a different screen name, photo placement requires actual detail', (t) => {
  const folder = setup(t),
    left = frame(folder, 1),
    right = frame(folder, 2)
  const pair = surface.pair(left, right)
  assert.equal(pair.clustered, true)
  const s = {
    standard: 'web',
    brief: 'open',
    similarity: [{ a: 'A', b: 'B', surface: pair }],
  }
  const c = {
    medium: 'flat illustration',
    type: 'display serif',
    action: 'clipped',
  }
  const d = {
    construction: {
      A: { ...c, structure: 'list' },
      B: { ...c, structure: 'split' },
    },
  }
  assert.match(quality.collision(s, d), /surface treatment/)
  const ok = { source: [0, 0, 320, 200], page: [0, 0, 320, 200] }
  assert.deepEqual(
    surface.photo(left, { desktop: ok, mobile: ok }, left, left),
    [1, 1],
  )
  assert.throws(
    () =>
      surface.photo(
        left,
        { desktop: ok, mobile: { ...ok, page: [120, 55, 120, 100] } },
        left,
        left,
      ),
    /detail/,
  )
  d.admission = { A: { decision: 'pass' }, B: { decision: 'pass' } }
  Object.assign(d.construction.A, {
    recognizable: true,
    materialHolds: true,
    productCopy: true,
    sharedTaskVisible: true,
  })
  quality.review(s, d)
  assert.equal(d.admission.A.decision, 'pass')
  assert.equal(d.admission.B.decision, 'revise')
})
test('real product pairs, independent proposals and observed delivery stay linked', (t) => {
  const folder = setup(t)
  const products = ['a', 'b', 'c'].map((name) => ({
    name,
    entry: name,
    inside: name + 2,
    url: 'https://' + name + '.example',
    relationship: 'direct',
    visual: 'layout',
    content: 'scope',
    function: 'tap',
    returnPath: 'history',
    limit: 'unknown',
  }))
  const references = products.flatMap((p) =>
    [p.entry, p.inside].map((id) => ({
      id,
      source: p.url + '/item',
      region: '5,7,128,70',
    })),
  )
  references.forEach((r, i) => (r.image = frame(folder, i)))
  const data = { products, references }
  assert.equal(benchmarks.study(data).size, 6)
  assert.throws(
    () =>
      benchmarks.study({
        ...data,
        investigations: [{ sourceIds: ['a', 'b'] }, { sourceIds: ['b', 'a'] }],
      }),
    /Reversing/,
  )
  const copy = structuredClone(data)
  copy.references[1].image = references[0].image
  assert.throws(() => benchmarks.study(copy), /Reused/)
  copy.references[1] = { ...references[1], region: '0,1,700,400' }
  assert.throws(() => benchmarks.study(copy), /region/)
  assert.equal(
    benchmarks.productKey('https://store.steampowered.com/app/123/game?x=3'),
    benchmarks.productKey('https://store.steampowered.com/app/123/'),
  )
  const transfers = Object.fromEntries(
    benchmarks.axes.map((axis, i) => [
      axis,
      {
        origin: 'agent',
        decision: axis,
        journey: 'try',
        need: 'work',
        examples: i ? ['a', 'b'] : ['a2', 'c'],
      },
    ]),
  )
  const editor = {
    needs: [{ id: 'work', decision: 'include', journeys: ['try'] }],
    transfers,
  }
  benchmarks.decisions(data, editor)
  transfers.visual.examples = ['a', 'a2']
  assert.throws(() => benchmarks.decisions(data, editor), /two different/)
  transfers.visual.examples = ['b', 'c']
  transfers.function.origin = transfers.content.origin = 'brief'
  assert.throws(() => benchmarks.decisions(data, editor), /independently/)
  const benchmarkReview = Object.fromEntries(
    benchmarks.axes.map((k) => [k, { state: 'try', preserved: true }]),
  )
  const state = { editor, candidate: { proofs: [{ states: ['try'] }] } }
  benchmarks.review(state, { verdict: 'accept', benchmarkReview })
  benchmarkReview.function.preserved = false
  assert.throws(
    () => benchmarks.review(state, { verdict: 'accept', benchmarkReview }),
    /tested function/,
  )
})
test('progression requires a changed rule, changed strategy, proof of range and independent replay', (t) => {
  const folder = setup(t)
  const states = progression.moments.map((id, i) => {
    const file = frame(folder, i)
    return {
      id,
      input: 'key',
      width: 400,
      height: 280,
      assertions: ['passed'],
      file: path.basename(file),
      digest: hash(fs.readFileSync(file)),
    }
  })
  const report = {
    kind: 'engine',
    states,
    progression: Object.fromEntries(states.map((s) => [s.id, s.id])),
  }
  const basic = {
    objective: 'deliver',
    tactic: 'direct',
    rule: 'ebb',
    result: 'passed',
  }
  states[1].play = basic
  states[2].play = { ...basic, rule: 'flow', result: 'failed' }
  states[3].play = { ...basic, rule: 'flow', tactic: 'upstream' }
  progression.verify(report, folder)
  states[3].play.tactic = 'direct'
  assert.throws(() => progression.verify(report, folder), /different tactic/)
  states[3].play.tactic = 'upstream'
  report.progression.return = 'early'
  assert.throws(() => progression.verify(report, folder), /unique/)
  const plan = {
    scope: 'series',
    techniques: ['direct', 'upstream'],
    examples: ['a', 'b'],
    blocks: Object.fromEntries(
      progression.blocks.map((k) => [
        k,
        { count: 3, completion: k, difference: k },
      ]),
    ),
  }
  const field = {
    products: [
      { name: 'a', entry: 'a' },
      { name: 'b', entry: 'b' },
    ],
  }
  progression.plan(field, plan)
  plan.blocks.develop.count = 1
  assert.throws(() => progression.plan(field, plan), /introductory/)
  plan.blocks.develop.count = 3
  report.coverage = Object.fromEntries(
    progression.blocks.map((k, i) => [
      k,
      { state: states[i + 1].id, completed: 3 },
    ]),
  )
  progression.range(plan, report)
  report.coverage.master.completed = 1
  assert.throws(() => progression.range(plan, report), /master/)
  assert.throws(
    () => progression.replay({ oldTactic: { passed: false } }),
    /failed independent/,
  )
})
