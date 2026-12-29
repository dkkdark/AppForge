const test = require('node:test'),
  assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const { pathToFileURL } = require('node:url')
const mod = '../plugins/appforge/lib/'
const ev = require(mod + 'screen-evidence'),
  probe = require(mod + 'probe'),
  { write, read } = require(mod + 'files')
const { live } = require(mod + 'contracts')
test('new site packets require evidence for design, implementation and independent reviews without leaking into the ballot', () => {
  for (const preview of ['fast', 'quick', 'full']) {
    const spec = {
      trace: true,
      scouting: true,
      preview,
      craft: 3,
      preflight: true,
      benchmark: true,
      editablePreviews: true,
      items: ['item'],
      labels: ['A', 'B'],
    }
    const form = (role) => live(role, true, role === 'jury', false, null, spec)
    assert(form('author').required.includes('decisionFile'))
    assert(form('build').then.required.includes('decisionFile'))
    assert(form('art').required.includes('decisionReview'))
    assert(!form('jury').properties.decisionReview)
    if (preview === 'fast') {
      assert(form('compare').required.includes('decisionReview'))
      assert(
        form(
          'research',
        ).properties.evidence.items.properties.covers.items.enum.includes(
          'palette',
        ),
      )
      assert(
        !require(mod + 'benchmark').schema('compare', 'web').properties
          .decisionReview,
      )
    }
  }
})
test('real DOM inventory checks each button, added states, small elements, source regions, and the portable gallery', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-evidence-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const editable = path.join(root, 'site'),
    proof = path.join(root, 'probe')
  fs.mkdirSync(editable)
  fs.writeFileSync(
    path.join(editable, 'index.html'),
    `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><main><h1>Books</h1><button data-decision="first" onclick="document.querySelector('aside').hidden=false">Add</button><button data-decision="second">Add</button><aside hidden>Saved <a href="#go">Open</a></aside></main>`,
  )
  const refs = [
    {
      id: 'color',
      title: 'Poster',
      url: 'https://example.org/poster',
      observation: 'Blue on green',
      kind: 'art',
    },
  ]
  write(path.join(editable, 'sources.json'), refs)
  const browser = await probe.launch()
  t.after(() => browser.close())
  const report = await probe.run(
    editable,
    {
      widths: [1100, 390],
      steps: [
        { id: 'default', fullPage: true },
        {
          id: 'saved',
          action: 'click',
          selector: 'button:first-of-type',
          checks: [{ selector: 'aside' }],
          fullPage: true,
        },
      ],
    },
    proof,
    { browser },
  )
  assert(report.passed, report.errors.join())
  const { elements, decisions } = ev.draft([proof])
  assert.equal(elements.filter((e) => e.action).length, 3)
  assert.equal(elements.find((e) => e.tag === 'aside').views.length, 2)
  const sources = new Map([['color', { width: 1100, height: 900 }]])
  for (const r of decisions)
    Object.assign(r, {
      choice: 'Row ' + r.id,
      why: 'Purpose ' + r.id,
      states: 'State ' + r.id,
      phone: 'Reflow ' + r.id,
      citations: [
        {
          source: 'color',
          region: [2, 2, 100, 100],
          observed: 'Ink',
          inspiration: 'Emphasis',
        },
      ],
    })
  ev.validate(decisions, elements, sources)
  assert.throws(
    () =>
      ev.validate(
        decisions.filter((r) => r.id !== 'second'),
        elements,
        sources,
      ),
    /second/,
  )
  assert.throws(() => ev.validate(decisions, elements, new Map()), /Unknown/)
  const bad = structuredClone(decisions)
  bad[1].why = bad[0].why
  assert.throws(() => ev.validate(bad, elements, sources), /individual/)
  bad[1].why = 'Different'
  bad[0].citations[0].region[0] = 1100
  assert.throws(() => ev.validate(bad, elements, sources), /pixels/)
  const views = report.states.map((v) => path.join(proof, v.file))
  const state = {
    preview: 'fast',
    wholeProduct: true,
    field: { evidence: [{ ...refs[0], image: views[0] }] },
    discovery: { appCompleteness: { realViews: ['default', 'saved'] } },
  }
  const payload = {
    editable,
    decisionFile: 'notes.json',
    screen: views[0],
    mobile: views[2],
    secondary: views[1],
    productViews: {
      'view-default': views[0],
      'view-default-mobile': views[2],
      'view-saved': views[1],
      'view-saved-mobile': views[3],
    },
  }
  write(path.join(root, 'notes.json'), { probes: ['probe'], decisions })
  ev.archive(state, payload, root, root, true)
  const review = decisions.map(({ id }) => ({
    id,
    finding: 'Evidence ' + id,
    verdict: 'supported',
  }))
  ev.review(payload.decisionFile, review, true)
  assert.throws(
    () => ev.review(payload.decisionFile, review.slice(1), true),
    /Missing/,
  )
  review[0].verdict = 'unclear'
  assert.throws(
    () => ev.review(payload.decisionFile, review, true),
    /Unverified/,
  )
  ev.review(payload.decisionFile, review, false)
  const build = {
    source: editable,
    proofs: [{ path: proof }],
    decisionFile: 'notes.json',
  }
  const temp = () => fs.mkdtempSync(path.join(root, 'build-'))
  ev.archive(state, { ...build }, root, temp(), false)
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(pathToFileURL(payload.decisionFile).href)
    await page.selectOption('#views', '1')
    await page.selectOption('#parts', 'second')
    assert.match(await page.innerText('#story'), /Purpose second/)
    assert.equal(await page.locator('figure i').count(), 2)
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      0,
    )
  }
  assert.deepEqual(errors, [])
  const altered = read(path.join(proof, 'report.json'))
  altered.states[0].parts.pop()
  write(path.join(proof, 'report.json'), altered)
  assert.throws(
    () => ev.archive(state, { ...build }, root, temp(), false),
    /Changed screen inventory/,
  )
  fs.writeFileSync(path.join(editable, 'changed.html'), 'changed')
  assert.throws(
    () => ev.archive(state, { ...build }, root, temp(), false),
    /Stale/,
  )
})
