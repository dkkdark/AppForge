const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { PNG } = require('pngjs')
const craft = require('../plugins/appforge/lib/craft')
const { sample } = require('../plugins/appforge/lib/atelier')
const { launch } = require('../plugins/appforge/lib/probe')
const { renderChecks } = require('../plugins/appforge/lib/render-checks')
const { review, pairs, paint } = require('./craft-fixture')

function png(t, render) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'craft-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const im = new PNG({ width: 90, height: 90 })
  im.data.fill(255)
  render(im)
  const file = path.join(dir, 'board.png')
  fs.writeFileSync(file, PNG.sync.write(im))
  return file
}

test('sample returns real opaque pixels even if the cluster average does not exist', (t) => {
  const image = png(t, (im) => {
    for (let i = 0; i < im.data.length; i += 8)
      im.data.writeUInt32BE(0xf1f1f1ff, i)
  })
  const pf = {
    inspirations: [{ id: 'P1', image }],
    sampledColors: sample(image).map((c) => ({ ...c, sourceId: 'P1' })),
  }
  craft.verifySamples(pf)
  pf.sampledColors[0].hex = '#f8f8f8'
  assert.throws(
    () => craft.verifySamples(pf),
    /Missing exact opaque sample in P1/,
  )
})

test('localized contrast never substitutes an unrelated palette color or passes by rounding', (t) => {
  const image = png(t, (im) => paint(im))
  const d = {
    screen: image,
    mobile: image,
    colors: { ink: '#0f172a', ground: '#ffffff' },
    contrastPairs: structuredClone(pairs),
  }
  assert.equal(craft.check(d).passed, true)
  d.contrastPairs[0].region = [0, 0, 9, 9]
  assert.equal(craft.check(d).passed, false)
  d.contrastPairs[0].region = [0, 0, 91, 9]
  assert.throws(() => craft.check(d), /tight region/)
  d.contrastPairs = structuredClone(pairs)
  d.colors.ink = '#777777'
  d.screen = d.mobile = png(t, (im) => {
    paint(im)
    for (const y of [10, 30])
      for (let x = 15; x < 20; x++)
        im.data.writeUInt32BE(0x777777ff, 4 * (90 * y + x))
  })
  assert.equal(craft.check(d).passed, false)
  d.contrastPairs[0].kind = 'large'
  assert.deepEqual(craft.check(d).results[0].issues, [])
  d.contrastPairs.pop()
  assert.throws(() => craft.check(d), /mobile needs/)
})

test('jury rejects boilerplate and unknown IDs, respects actual reference boundaries', () => {
  const pf = { inspirations: [{ id: 'insp-01' }, { id: 'insp-02' }] }
  const record = { craftReview: review() }
  assert.deepEqual(craft.review(record, pf), [])
  const fields = record.craftReview
  fields.references.evidence = 'Compare insp-010 against insp-02'
  assert.throws(() => craft.review(record, pf), /portfolio IDs/)
  fields.palette.evidence = fields.material.evidence
  assert.throws(() => craft.review(record, pf), /distinct evidence/)
})

test('render inspection separates weak text, composites and small targets without exporting copy', async (t) => {
  const browser = await launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent(
    '<style>body{background:white;color:#777} button{padding:0;width:16px;height:16px} h1{font-size:30px}</style><p>Private copy</p><h1>Display</h1><div style="background:linear-gradient(black,white)">Image</div><button></button><span hidden>Hidden</span>',
  )
  const data = await page.evaluate(renderChecks)
  assert.equal(data.solidPairs, 2)
  assert.equal(data.unresolved, 1)
  assert.equal(
    data.issues.find((i) => i.name === 'check-text-contrast').count,
    1,
  )
  assert(data.issues.some((i) => i.name === 'check-target-spacing'))
  assert(!JSON.stringify(data).includes('Private'))
})

test('uniformly dense but unaligned art needs review, aligned recolors and phone clones need repair', () => {
  const { sameWireframe } = require('../plugins/appforge/lib/studio')
  const frame = {
    structureOverlap: 0.87,
    edgeOverlap: 0.69,
    edgeAlignment: 0.06,
    polarityInvariantLayout: 0.85,
  }
  assert(!sameWireframe({ ...frame, narrow: { ...frame } }))
  assert(sameWireframe({ ...frame, edgeAlignment: 0.92, narrow: { ...frame } }))
  assert(
    sameWireframe({
      structureOverlap: 0.2,
      narrow: { edgeOverlap: 0.91, edgeAlignment: 0.9 },
    }),
  )
  assert(
    sameWireframe({
      ...frame,
      narrow: { ...frame },
      surface: { clustered: true },
    }),
  )
})

test('overlapping poster media needs manual review even behind transparent text or with pointer events off', async (t) => {
  const browser = await launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent(`
    <style>
    body {background: white; color: black; isolation: isolate; margin:0}
    canvas {position:absolute; left:15px; top:0; pointer-events:none; z-index:-1}
    p {margin:0; font-size:24px}
    </style>
    <canvas width="170" height="135"></canvas>
    <p>Transparent heading</p>
    <p style="background:white">Solid caption</p>
    <p style="padding-left:240px">Beside image</p>
    <p style="margin-top:100px">Below image</p>`)
  const result = await page.evaluate(renderChecks)
  assert.equal(result.unresolved, 1)
  assert.equal(result.solidPairs, 3)
})

test('collection review blocks identical frames, rejected work and changed jury pixels', (t) => {
  const { audit } = require('../plugins/appforge/lib/craft-batch')
  const im = png(t, (im) => paint(im))
  const root = path.dirname(im)
  const write = (name, value) =>
    fs.writeFileSync(path.join(root, name), JSON.stringify(value))
  for (const view of ['screen', 'mobile', 'secondary'])
    fs.copyFileSync(im, path.join(root, view + '.png'))
  write('response.json', {
    screen: 'board.png',
    mobile: 'board.png',
    secondary: 'board.png',
    contrastPairs: pairs,
    colors: { ink: '#0f172a', ground: '#ffffff' },
  })
  const ballot = {
    verdict: 'accept',
    ...require('./craft-fixture').challenge(),
  }
  write('review.json', ballot)
  fs.copyFileSync(im, path.join(root, 'R1.png'))
  fs.copyFileSync(
    png(t, (im) => paint(im, true)),
    path.join(root, 'R2.png'),
  )
  const sources = ['R1', 'R2'].map((id) => ({
    id,
    title: id,
    url: 'https://example.com/' + id,
    decision: 'Decision ' + id,
    without: 'Lost ' + id,
  }))
  write('plan.json', { defaultDesign: 'Headline', departure: 'Map', sources })
  write(
    'receipt.json',
    require('../plugins/appforge/lib/structural').seal(
      path.join(root, 'plan.json'),
    ),
  )
  write('batch.json', {
    items: ['a', 'b'].map((id) => ({
      id,
      kind: 'web',
      response: 'response.json',
      review: 'review.json',
      plan: 'plan.json',
      receipt: 'receipt.json',
      transfers: sources.map((s) => ({
        sourceId: s.id,
        appliedHere: 'Observed ' + s.id,
      })),
    })),
  })
  const run = () => audit(path.join(root, 'batch.json'))
  const result = run()
  assert.equal(result.passed, false)
  assert(result.comparisons[0].repair)
  write('review.json', { ...ballot, verdict: 'revise' })
  assert(run().products[0].repairs.length)
  fs.copyFileSync(
    png(t, (im) => paint(im, true)),
    path.join(root, 'mobile.png'),
  )
  assert.throws(run, /changed since review/)
})

test('weak cross-medium similarity requires a separate two-viewport decision and cannot waive direct clones', () => {
  const { classify } = require('../plugins/appforge/lib/craft-batch')
  const pair = {
    investigate: true,
    structureOverlap: 0.806,
    edgeOverlap: 0.59,
    narrow: { structureOverlap: 0.859, edgeOverlap: 0.661 },
  }
  const review = {
    screen: 'different dominant areas',
    mobile: 'different sequence',
    verdict: 'distinct',
  }
  assert.equal(classify(pair), 'review')
  assert.throws(
    () => classify(pair, { ...review, mobile: '' }),
    /both viewports/,
  )
  assert.equal(classify(pair, review), 'distinct')
  assert.equal(classify(pair, { ...review, verdict: 'repair' }), 'repair')
  for (const view of [pair, pair.narrow]) {
    const before = view.edgeOverlap
    view.edgeOverlap = 0.94
    assert.equal(classify(pair, review), 'repair')
    view.edgeOverlap = before
  }
})

test('functional clarity cannot excuse unrelated style choices, a necessary convention alone passes', () => {
  const studio = require('../plugins/appforge/lib/structural')
  const ballot = require('./craft-fixture').challenge(true)
  ballot.treatment.ornament = {
    unsupported: true,
    evidence: 'The idle particles fill all open areas and carry no signal',
  }
  assert.deepEqual(studio.review(ballot, true), [])
  ballot.treatment.drawing = {
    unsupported: true,
    evidence: 'Cones and ships have incompatible camera projections',
  }
  assert.throws(() => studio.review(ballot, true), /falsify/)
  ballot.challenge.retest =
    'Keep gates and objects, change camera and recheck silhouettes.'
  assert.match(studio.review(ballot, true).join(' '), /incompatible camera/)
  ballot.treatment.drawing.unsupported = false
  ballot.challenge.interchangeable = true
  assert.match(studio.review(ballot, true).join(' '), /Interchangeable/)
  delete ballot.treatment.palette
  assert.throws(() => studio.review(ballot, true), /palette/)
})

test('a restatement of the pre-code prediction is not observed transfer evidence', () => {
  const { trace } = require('../plugins/appforge/lib/structural')
  const sources = [
    { id: 'A', decision: 'Use two axes', without: 'No comparison' },
    { id: 'B', decision: 'Show time', without: 'No duration' },
  ]
  const rows = [
    { sourceId: 'A', appliedHere: ' use TWO  axes ' },
    { sourceId: 'B', appliedHere: 'The duration fills the entire row' },
  ]
  assert.throws(
    () => trace({ sources }, rows),
    /independent of planned descriptions/,
  )
  rows[0].appliedHere = 'The two rooms share ticks on both widths'
  assert.doesNotThrow(() => trace({ sources }, rows))
})

test('v3 rejects an interchangeable restrained solution despite perfect local checks', () => {
  const studio = require('../plugins/appforge/lib/structural')
  const { subjectReview } = require('./craft-fixture')
  const record = subjectReview()
  assert.deepEqual(studio.review(record, false, 3), [])
  record.reading.verdict = 'portable'
  assert.match(studio.review(record, false, 3)[0], /Portable composition/)
  record.reading.verdict = 'contradicted'
  assert.match(studio.review(record, false, 3)[0], /contradicts/)
  record.reading.changedState = record.reading.relation
  assert.throws(() => studio.review(record, false, 3), /blind reconstruction/)
  assert.throws(
    () =>
      studio.witness({ screen: 'X', changedState: ' Y ', mobile: 'Z' }, 'y'),
    /prediction/,
  )
})
test('competing ideas and actual roughs are independent before authoring', (t) => {
  const studio = require('../plugins/appforge/lib/structural')
  const rows = require('./craft-fixture').directions()
  studio.proposals(rows, 2)
  rows[1].form = rows[0].form
  assert.throws(() => studio.proposals(rows, 2), /competing forms/)
  const f = png(t, (im) => paint(im))
  assert.throws(
    () =>
      studio.roughs(
        [
          { screen: f, mobile: f },
          { screen: f, mobile: f },
        ],
        (x) => x,
      ),
    /independent roughs/,
  )
  assert.throws(
    () =>
      studio.roughs(
        [
          { screen: f, mobile: f },
          { screen: f, mobile: f },
        ],
        (x) => x,
        [{ image: f }],
      ),
    /recycling a source/,
  )
})
test('saved v2 packets retain their previous author and reviewer contracts', () => {
  const { live } = require('../plugins/appforge/lib/contracts')
  const spec = (role, craft) =>
    live(role, true, true, false, null, {
      preview: 'fast',
      craft,
      labels: ['A'],
    }).properties
  assert(spec('discover', 2).worldSeeds.items.properties.movement)
  assert(spec('research', 2).departure)
  assert(spec('jury', 2).admission.properties.A.properties.treatment)
  assert(!spec('research', 3).departure)
  assert(!spec('discover', 3).worldSeeds.items.properties.movement)
  assert(spec('jury', 3).admission.properties.A.properties.reading)
})
