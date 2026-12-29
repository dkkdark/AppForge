const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')
const api = require('../plugins/appforge/lib/preflight')
const decisions = require('../plugins/appforge/lib/decisions')
const { read, write } = require('../plugins/appforge/lib/files')
const html = '<link rel="stylesheet" href="./board.css"><main class="spec-stage">Bee</main>'
const balanceFixture = require('./balance-fixture')
const css =
  '/* @ref A,B,Pin,Social | Spacing and ink #123456 used by the legend */.spec-stage, main { color:#123456; }'
function setup(t, kind = 'web') {
  const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'kit-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const [src, run, spec, kit, out] = ['src', 'run', 'spec', 'kit', 'out'].map(
    (n) => path.join(root, n),
  )
  for (const dir of [src, spec, kit]) fs.mkdirSync(dir)
  const sources = ['A', 'B', 'Pin', 'Social'].map((id, i) => {
    const im = new PNG({ width: 52, height: 52 })
    for (let n = 0; n < im.data.length; n++)
      im.data[n] = n % 4 === 3 ? 255 : (n + i) % 256
    const image = id + '.png'
    fs.writeFileSync(path.join(src, image), PNG.sync.write(im))
    return {
      id,
      image,
      title: 'Specimen <' + id + '>',
      url: 'https://' + id + '.example.org/',
      kind,
      ...balanceFixture.extra[i - 2],
      ...(kind === 'web' ? { covers: [
        ['headings', 'navigation', 'buttons'], ['inputs', 'captions'], ['surfaces'], ['headings'],
      ][i] } : {}),
      locator: 'page 3',
      ...(i < 2 ? { observation: 'Offset labels in margin' } : {}),
    }
  })
  write(path.join(src, 'sources.json'), sources)
  if (kind === 'web')
    write(path.join(src, 'product.json'), {
      scope: 'component',
      reason: 'One isolated comparison component',
    })
  fs.writeFileSync(path.join(src, 'brief.md'), 'Compare two insects')
  const ids = ['form', 'color', 'type', 'mark', 'interaction', 'narrow']
  if (kind === 'game') ids.push('technique', 'motion', 'consequence')
  const order = {
    premise: {
      categoryDefault: 'Centered pastel entomology hero with 3 equal icon cards',
      restrainedDefault: 'Light paper ground, thin line under top nav, left display heading',
      departure: 'Side-by-side pinned margin ledger with dark rail and specimen table',
      surfaceArchetype: 'comparative-specimen-ledger',
      axes: {
        atmosphere: 'High-contrast archival slate rail paired with warm uncoated ledger band',
        navigation: 'Compact vertical index rail pinned left on desktop, sticky bottom switcher on phone',
        entryDominance: 'Immediate two-specimen comparison margin above the fold',
        typeVoice: 'Crisp grotesque tabular numerals paired with utilitarian mono metadata',
      },
    },
    elementRefs:
      kind === 'game'
        ? {
            hudControls: { sources: ['A'], anatomy: 'In-world notched dial controls from A', selectors: ['ramp.gd'] },
            hudType: { sources: ['Social'], anatomy: 'Tall condensed score numerals from Social', selectors: ['ramp.gd'] },
            playfield: { sources: ['Pin'], anatomy: 'Layered textured play surface from Pin', selectors: ['ramp.gd'] },
            actors: { sources: ['B'], anatomy: 'High-contrast sloped piece silhouettes from B', selectors: ['ramp.gd'] },
            feedback: { sources: ['A', 'Pin'], anatomy: 'Chalk impact ring and arc ticks', selectors: ['ramp.gd'] },
          }
        : {
            buttons: { sources: ['A'], anatomy: 'Sharp bordered ledger buttons with inverted active fill from A', selectors: ['.spec-stage'] },
            inputs: { sources: ['B'], anatomy: 'Flat custom-appearance inputs and selectors from B', selectors: ['.spec-stage'] },
            headings: { sources: ['Social'], anatomy: 'Tight grotesque display headings from Social', selectors: ['.spec-stage'] },
            captions: { sources: ['B'], anatomy: 'Monospace margin captions with tabular figures from B', selectors: ['.spec-stage'] },
            surfaces: { sources: ['Pin'], anatomy: 'Matte slate rail paired with archival band from Pin', selectors: ['.spec-stage'] },
            navigation: { sources: ['A'], anatomy: 'Left vertical index rail with solid active bar from A', selectors: ['.spec-stage'] },
          },
    examples: [
      {
        id: 'primary-stage',
        sources: ['A', 'Pin'],
        do: '<main class="spec-stage">Specimen pair</main>',
        avoid: 'Do not wrap the stage in a generic hero banner or add unapproved wrapper classes',
      },
      {
        id: 'narrow-stack',
        sources: ['B', 'Social'],
        do: 'Stack the two specimen margins vertically under .spec-stage at 390px without extra cards',
        avoid: 'Never hide the margin indicator or add custom inline styles on mobile',
      },
    ],
    ...(kind === 'game'
      ? {
          gameSpec: {
            coreChoice: 'Commit early to a steep ramp angle for speed or hold a shallow angle for control',
            feelLoop: {
              input: 'Direct touch drag sets launch angle and tension',
              anticipation: 'Ramp flexes and trajectory notches tighten while holding',
              motion: 'Piece accelerates along curved slope with friction damping',
              contact: 'Brief hitstop, chalk puff, and bounce impulse on barrier impact',
              audio: 'Synthesized wood knock and slide friction scaled by velocity',
              settle: 'Piece comes to rest with subtle settle tick before turn handoff',
            },
            diegeticWorld: 'Angle notches carved into the ramp edge and chalk marks on floor replace text bars',
            assetVariety: 'Three distinct barrier silhouettes and wood-grain overlays prevent cloned shapes',
            antiTriviality: 'Waiting times out without scoring; repeating one fixed angle hits the shifted moving block in round 2',
          },
        }
      : {}),
    components: ids.map((id) => ({
      id,
      sources: ['A', 'B'],
      observed: 'Offset',
      apply: 'Place in margin',
      check: 'Test long words',
    })),
    outputs: kind === 'game' ? ['main.gd'] : ['index.html'],
    buildOutputs: ['production.html'],
  }
  balanceFixture.mix(order, 'A', 'B')
  fs.writeFileSync(
    path.join(spec, 'prompt.md'),
    'Keep the margin visible from [A] and [Pin].\nExample:\n```html\n<main class="spec-stage">Bee</main>\n```\nDo not invent visual classes or inline styles; return any missing state gap upstream.',
  )
  for (const d of [spec, kit]) write(path.join(d, 'order.json'), order)
  if (kind === 'web') {
    write(path.join(kit, 'sources.json'), sources)
    fs.writeFileSync(path.join(kit, 'board.css'), css)
  } else {
    write(path.join(kit, 'decisions.json'), {
      kind,
      sources,
      inventory: { angle: '54' },
      rules: [
        {
          keys: ['angle'],
          values: ['54'],
          reason: 'Position the ramp',
          sources: ['A', 'B', 'Pin', 'Social'],
        },
      ],
    })
    fs.writeFileSync(path.join(kit, 'ramp.gd'), 'const ANGLE=54')
  }
  const lock = () => {
    api.research(src, run, kind, 'research')
    api.plan(run, spec, 'director')
    return api.approve(run, kit)
  }
  return { root, src, run, spec, kit, out, order, lock }
}
test('An independent director and author are required in order', (t) => {
  const { src, run, spec, kit, out, order } = setup(t)
  api.research(src, run, 'web', 'research')
  assert.match(
    fs.readFileSync(path.join(run, 'portfolio.html'), 'utf8'),
    /Specimen &lt;A>/,
  )
  assert.throws(() => api.approve(run, kit), /plan\.json/)
  assert.throws(() => api.plan(run, spec, 'research '), /independent/)
  api.plan(run, spec, 'director')
  assert.throws(() => api.assign(run, out, 'author'), /sealed\.json/)
  const entry = path.join(run, 'plan.json')
  const initial = read(entry)
  write(entry, { ...initial, prompt: 'Change the layout' })
  assert.throws(() => api.approve(run, kit), /prescription/)
  write(entry, initial)
  write(path.join(kit, 'order.json'), { ...order, outputs: ['other.html'] })
  assert.throws(() => api.approve(run, kit), /prescription/)
  write(path.join(kit, 'order.json'), order)
  api.approve(run, kit)
  assert.throws(() => api.assign(run, out, 'author'), /inspection/)
  const incomplete = ballot(run)
  incomplete.rows[0].observed = 'Nothing else'
  assert.throws(
    () => api.inspectKit(run, incomplete, 'critic'),
    /every contribution/,
  )
  api.inspectKit(run, ballot(run), 'critic')
  assert.throws(() => api.assign(run, out, 'director'), /independent/)
  api.assign(run, out, 'author')
  assert.throws(() => api.assign(run, out + '2', 'another'), /Already/)
  const file = path.join(out, 'index.html')
  for (const value of [
    '<main>Bee</main>',
    html + '<i style="color:red">Bee</i>',
    html + '<svg/>',
    html + '<img src="https://example.org/new.jpg">',
    html + '<script src="the-new-look.js"></script>',
    html.replace('rel=', 'disabled rel='),
  ]) {
    fs.writeFileSync(file, value)
    assert.throws(
      () => api.complete(run, out),
      /stylesheet|overrides|graphic|issued media/,
    )
  }
  fs.writeFileSync(file, html)
  assert.equal(api.complete(run, out).passed, true)
  fs.writeFileSync(path.join(out, 'unplanned.png'), 'extra')
  assert.throws(() => api.complete(run, out), /Undeclared/)
})
test('Rewriting the description and refreshing the manifest cannot legitimize a later color', (t) => {
  const { lock, run, out } = setup(t)
  lock()
  api.inspectKit(run, ballot(run), 'critic')
  api.assign(run, out, 'author')
  fs.writeFileSync(path.join(out, 'index.html'), html)
  fs.writeFileSync(
    path.join(out, 'board.css'),
    css.replaceAll('#123456', '#ff4488'),
  )
  write(path.join(out, 'references.json'), decisions.draft(out, 'web'))
  assert.equal(decisions.check(out, 'web').passed, true)
  assert.throws(
    () => api.complete(run, out),
    /Changed approved component: board.css/,
  )
})
test('Evidence, plans and issued assets cannot be silently replaced', (t) => {
  const { lock, run, out } = setup(t)
  const receipt = lock()
  api.inspectKit(run, ballot(run), 'critic')
  for (const name of ['portfolio/A.png', 'kit/board.css', 'plan.json']) {
    const file = path.join(run, name),
      data = fs.readFileSync(file)
    if (name.endsWith('json'))
      write(file, { ...read(file), prompt: 'Freestyle' })
    else fs.appendFileSync(file, 'edited')
    assert.throws(() => api.assign(run, out, 'author'), /changed/)
    fs.writeFileSync(file, data)
  }
  api.issue(receipt, out)
  fs.writeFileSync(path.join(out, 'production.html'), html)
  assert.equal(api.verify(receipt, out, true).passed, true)
  assert.throws(() => api.verify(receipt, out), /Undeclared/)
})
test('Reject undocumented ink, missing roles, duplicate frames and unrelated sources before issue', (t) => {
  const { src, run, spec, kit, order } = setup(t)
  const f = path.join(src, 'B.png'),
    b = fs.readFileSync(f)
  fs.copyFileSync(path.join(src, 'A.png'), f)
  assert.throws(() => api.research(src, run, 'web', 'r'), /independent frames/)
  fs.writeFileSync(f, b)
  api.research(src, run, 'web', 'r')
  const item = order.components.pop()
  write(path.join(spec, 'order.json'), order)
  assert.throws(() => api.plan(run, spec, 'd'), /narrow/)
  order.components.push(item)
  write(path.join(spec, 'order.json'), order)
  api.plan(run, spec, 'd')
  fs.writeFileSync(path.join(kit, 'board.css'), css.replace('#123456', 'blue'))
  assert.throws(() => api.approve(run, kit), /Locate or explain/)
  const file = path.join(kit, 'sources.json'),
    data = read(file)
  data[1].observation = 'Changed'
  write(file, data)
  assert.throws(() => api.approve(run, kit), /research agent/)
})
test('Godot author can use the prescribed parts but cannot add a paint layer', (t) => {
  const { lock, run, out } = setup(t, 'game')
  lock()
  api.inspectKit(run, ballot(run), 'critic')
  api.assign(run, out, 'maker')
  const file = path.join(out, 'main.gd')
  fs.writeFileSync(file, 'const Ramp=preload("res://ramp.gd")')
  assert.equal(api.complete(run, out).passed, true)
  fs.appendFileSync(
    file,
    '\nfunc _draw(): draw_circle(Vector2.ZERO, 4, Color.RED)',
  )
  assert.throws(() => api.complete(run, out), /drawing components/)
})
test('A navigation mark needs a prior use, identical glyphs in content are allowed', (t) => {
  const { lock, run, out, spec } = setup(t)
  fs.appendFileSync(
    path.join(spec, 'prompt.md'),
    ' Use a button labelled North ↑ to turn the map.',
  )
  lock()
  api.inspectKit(run, ballot(run), 'critic')
  api.assign(run, out, 'author')
  const file = path.join(out, 'index.html')
  fs.writeFileSync(file, html + '<p>Wind ↑</p><button>North &uarr;</button>')
  assert.equal(api.complete(run, out).passed, true)
  for (const extra of [
    '<a>Home ↑</a>',
    '<a>One</a> · <a>Two</a>',
    '<button><i>&#x2197;</i></button>',
  ]) {
    fs.writeFileSync(file, html + extra)
    assert.throws(() => api.complete(run, out), /Unplanned interface mark/)
  }
})
function ballot(run, fail = false) {
  const rows = read(path.join(run, 'plan.json')).order.components.map((c) => ({
    axis: c.id,
    source: c.sources[0],
    region: 'source legend vs ' + c.id,
    standard: 'Standard for ' + c.id,
    observed:
      (fs.existsSync(path.join(run, 'proof.json')) ? 'Rendered ' : 'Planned ') +
      c.id +
      c.sources.map((s) => ' [' + s + ']').join(''),
    verdict: 'meets',
    repair: '',
  }))
  if (fail)
    Object.assign(rows.at(-1), {
      verdict: 'weaker',
      repair: 'Restore visible comparison labels at 320px',
    })
  return {
    rows,
    verdict: fail ? 'revise' : 'accept',
    summary: 'Tested the comparison',
  }
}
function ready(t) {
  const s = setup(t)
  s.lock()
  api.inspectKit(s.run, ballot(s.run), 'reviewer')
  api.assign(s.run, s.out, 'author')
  fs.writeFileSync(path.join(s.out, 'index.html'), html)
  const dir = path.join(s.root, 'screens')
  fs.mkdirSync(dir)
  for (const [i, name] of ['screen', 'secondary', 'mobile'].entries()) {
    const im = new PNG({ width: 90, height: i === 2 ? 160 : 60 })
    for (let n = 0; n < im.data.length; n++)
      im.data[n] = n % 4 === 3 ? 255 : (n + i * 23) % 256
    fs.writeFileSync(path.join(dir, name + '.png'), PNG.sync.write(im))
  }
  return { ...s, dir }
}
const ok = {
  reading: 'Two beaks share a baseline',
  predictedDefault: 'White card grid with thin top nav divider and left heading',
  grayscaleRead: 'Left index rail and aligned margin columns stay recognizable in grayscale',
  slopRisks: 'No generic SaaS hero or decorative badges observed; margin rail carries real data',
  verdict: 'accept',
  retest: 'Check the thinnest profile',
}
test('Inspector must be independent and every assigned role needs a specific comparison', (t) => {
  const { lock, run, out } = setup(t)
  lock()
  const send = (b) => api.inspectKit(run, b, 'critic')
  assert.throws(
    () => api.inspectKit(run, ballot(run), 'director'),
    /independent/,
  )
  for (const [pattern, edit] of [
    [/Missing comparison/, (r) => r.rows.pop()],
    [/repeated review axis/, (r) => (r.rows[0] = r.rows[1])],
    [/Repeated comparison/, (r) => (r.rows[1].observed = r.rows[0].observed)],
    [/assigned reference/, (r) => (r.rows[2].source = 'other')],
    [
      /independent observation/,
      (r) => (r.rows[2].observed = 'Place in margin'),
    ],
    [/required repair/, (r) => (r.rows[1].verdict = 'unknown')],
    [
      /Cannot accept/,
      (r) => Object.assign(r.rows[1], { verdict: 'weaker', repair: 'Fix' }),
    ],
  ]) {
    const b = ballot(run)
    edit(b)
    assert.throws(() => send(b), pattern)
  }
  assert.equal(send(ballot(run, true)).passed, false)
  assert.throws(() => api.assign(run, out, 'author'), /Revise/)
  assert.throws(() => send(ballot(run)), /EEXIST/)
})
test('Keep the first reading blind and never pass a weaker rendering or a rejected reading', (t) => {
  for (const weak of [true, false]) {
    const { run, dir } = ready(t)
    const send = () => api.compare(run, ballot(run, weak), 'review')
    api.proof(run, dir)
    assert.throws(send, /reading.json/)
    assert.throws(() => api.blind(run, ok, 'author'), /independent/)
    api.blind(run, { ...ok, verdict: weak ? 'accept' : 'revise' }, 'reader')
    assert.throws(() => api.compare(run, ballot(run), 'reader'), /independent/)
    assert.equal(send().passed, false)
    assert.throws(() => api.finish(run), /Revise/)
  }
})
test('A complete review binds the rendered files and actual implementation, including author outputs', (t) => {
  const { run, dir, out, src } = ready(t)
  const mobile = path.join(dir, 'mobile.png'),
    screen = path.join(dir, 'screen.png')
  const data = fs.readFileSync(mobile)
  fs.copyFileSync(path.join(src, 'A.png'), mobile)
  assert.throws(() => api.proof(run, dir), /reference cannot/)
  fs.copyFileSync(screen, mobile)
  assert.throws(() => api.proof(run, dir), /Portrait/)
  fs.writeFileSync(mobile, data)
  api.proof(run, dir)
  api.blind(run, ok, 'reader')
  const easier = ballot(run)
  easier.rows[0].standard = 'Forget about visual hierarchy'
  assert.throws(() => api.compare(run, easier, 'judge'), /original reference/)
  const different = ballot(run)
  different.rows[0].source = 'B'
  assert.throws(
    () => api.compare(run, different, 'judge'),
    /original reference/,
  )
  assert.throws(
    () =>
      api.compare(run, read(path.join(run, 'inspection.json')).report, 'judge'),
    /actual render/,
  )
  api.compare(run, ballot(run), 'judge')
  assert.equal(api.finish(run).passed, true)
  const frozen = path.join(run, 'blind', 'mobile.png')
  fs.appendFileSync(frozen, 'drift')
  assert.throws(() => api.finish(run), /proof changed/)
  fs.writeFileSync(frozen, data)
  fs.appendFileSync(path.join(out, 'index.html'), '<button>New choice</button>')
  assert.throws(() => api.finish(run), /changed after capture/)
})
test('Local reference board links to actual captures only after a blind reading', async (t) => {
  const { root, run, dir } = ready(t)
  const file = path.join(root, 'viewer.html')
  const { board } = require('../plugins/appforge/lib/reference-board')
  api.proof(run, dir)
  assert.throws(() => board(run, file), /reading/)
  api.blind(run, ok, 'reader')
  board(run, file)
  const content = fs.readFileSync(file, 'utf8')
  assert.match(content, /portfolio\/A.png/)
  assert.match(content, /blind\/mobile.png/)
  assert(!content.includes('Specimen <A>'))
  assert.match(content, /Pin adapted form/)
  const { chromium } = require('playwright-core')
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: { width: 390, height: 844 },
    })
    await page.goto(require('node:url').pathToFileURL(file).href)
    await page.getByRole('button', { name: 'Open Pin' }).click()
    assert.match(
      await page.locator('figure img').first().getAttribute('src'),
      /Pin.png$/,
    )
    await page.locator('#axis').selectOption('type')
    assert.equal(await page.locator('#transfers button').count(), 1)
    assert.match(
      await page.locator('#transfers').innerText(),
      /Social adapted type/,
    )
  } finally {
    await browser.close()
  }
  assert.throws(() => board(run, file), /EEXIST/)
})

test('A complete web brief needs a source-backed plan and distinct desktop and phone captures per destination', (t) => {
  const { src, run, spec, order, kit, out, root } = setup(t)
  const map = path.join(src, 'product.json')
  fs.unlinkSync(map)
  const register = () => api.research(src, run, 'web', 'research')
  assert.throws(register, /product.json/)
  const surfaces = ['screen', 'secondary', 'saved'].map((id) => ({
    id,
    source: 'A',
    entry: 'Open ' + id,
    outcome: 'Retrieve ' + id,
    returnTo: 'Back to selection',
  }))
  write(map, { surfaces: [...surfaces, { ...surfaces[1], id: 'copy' }] })
  assert.throws(register, /Repeated destination/)
  write(map, { surfaces })
  register()
  const plan = () => api.plan(run, spec, 'director')
  assert.throws(plan, /Missing destination/)
  for (const item of surfaces)
    order.components.push({
      id: 'view-' + item.id,
      sources: [item.source, 'B'],
      observed: 'Entry point ' + item.id,
      apply: item.entry,
      check: item.outcome,
    })
  balanceFixture.mix(order, 'A', 'B')
  for (const folder of [kit, spec])
    write(path.join(folder, 'order.json'), order)
  plan()
  api.approve(run, kit)
  const drift = ballot(run)
  drift.rows.at(-1).source = 'B'
  assert.throws(
    () => api.inspectKit(run, drift, 'inspector'),
    /exact reference/,
  )
  api.inspectKit(run, ballot(run), 'inspector')
  api.assign(run, out, 'author')
  fs.writeFileSync(path.join(out, 'index.html'), html)
  const dir = path.join(root, 'captures')
  fs.mkdirSync(dir)
  function shot(name, width, i) {
    const im = new PNG({ width, height: 620 })
    im.data.fill(i)
    im.data[0] = 255
    for (let n = 3; n < im.data.length; n += 4) im.data[n] = 255
    fs.writeFileSync(path.join(dir, name + '.png'), PNG.sync.write(im))
  }
  shot('screen', 900, 10)
  shot('secondary', 900, 20)
  shot('mobile', 390, 30)
  const capture = () => api.proof(run, dir)
  assert.throws(capture, /secondary-mobile/)
  shot('secondary-mobile', 390, 40)
  assert.throws(capture, /saved/)
  shot('saved', 900, 10)
  shot('saved-mobile', 390, 50)
  assert.throws(capture, /distinct product states/)
  shot('saved', 900, 60)
  shot('saved-mobile', 900, 50)
  assert.throws(capture, /Wrong product viewport/)
  shot('saved-mobile', 390, 50)
  capture()
  api.blind(run, ok, 'reader')
  const missing = ballot(run)
  missing.rows.pop()
  assert.throws(() => api.compare(run, missing, 'judge'), /Missing comparison/)
  api.compare(run, ballot(run), 'judge')
  assert(api.finish(run).passed)
})

test('Fast product evidence checks exact flow names and asserted view IDs at both widths', () => {
  const { delivered } = require('../plugins/appforge/lib/product-scope')
  const comp = { realViews: ['item', 'saved'], coreFlows: ['save'] }
  const build = {
    implementedFlows: { other: 'filler' },
    realViewsBuilt: ['item', 'other'],
  }
  const states = ['item', 'saved'].flatMap((id) =>
    [390, 1440].map((width) => ({ id, width, assertions: [{}] })),
  )
  const check = () => delivered(comp, build, states)
  assert.throws(check, /core flow: save/)
  build.implementedFlows = { save: 'retrieve after reload' }
  assert.throws(check, /planned view: saved/)
  build.realViewsBuilt[1] = 'saved'
  states[3].assertions = []
  assert.throws(check, /desktop view: saved/)
  states[3].assertions = [{}]
  check()
})

test('Balance origins before drawing and reject screenshots reused as assets', (t) => {
  const { src, run, spec, kit, order } = setup(t)
  const pathTo = path.join(src, 'sources.json'),
    list = read(pathTo)
  const research = (rows) => {
    write(pathTo, rows)
    return api.research(src, run, 'web', 'researcher')
  }
  assert.throws(() => research(list.slice(0, 2)), /Pinterest/)
  assert.throws(
    () =>
      research([
        ...list.slice(0, 3),
        { ...list[3], observation: 'Two | 2018-05-21 | old example' },
      ]),
    /recent/,
  )
  assert.throws(
    () =>
      research(
        list.map((s, i) =>
          i === 1 ? { ...s, url: list[0].url + '?view=2' } : s,
        ),
      ),
    /two independent product/,
  )
  research(list)
  const submit = (transfers) => {
    write(path.join(spec, 'order.json'), { ...order, transfers })
    return api.plan(run, spec, 'director')
  }
  const a = order.transfers
  assert.throws(() => submit(a.slice(1)), /exactly equal/)
  assert.throws(() => submit([...a, a[0]]), /one example/)
  assert.throws(
    () => submit([{ ...a[0], change: a[0].take }, ...a.slice(1)]),
    /transformations/,
  )
  const result = submit(a)
  assert.deepEqual(
    Object.values(result.shares).map((arr) => arr.length),
    [2, 2, 2, 2],
  )
  fs.copyFileSync(path.join(src, 'Pin.png'), path.join(kit, 'rebranded.png'))
  assert.throws(() => api.approve(run, kit), /reference captures/)
})
test('A legacy Pinterest pin can inform a style but cannot establish it is current', () => {
  const { origins } = require('../plugins/appforge/lib/balance')
  const now = Date.parse('2026-12-28')
  const list = [
    { kind: 'game', id: 'a', url: 'https://abc.org/' },
    { kind: 'game', id: 'b', url: 'https://other.org/' },
    {
      kind: 'art',
      id: 'p',
      url: 'https://de.pinterest.com/pin/164662930111277005/',
      observation: 'Universe creator | 2018-05-21 | layered gradients',
    },
    {
      kind: 'art',
      id: 'x',
      url: 'https://x.com/example/status/45',
      observation: 'X | 2026-11-02 | contrast',
    },
    {
      kind: 'type',
      id: 'y',
      url: 'https://www.behance.net/gallery/55555/Type',
      observation: 'Y | 2026-09-10 | spacing',
    },
  ]
  assert.equal(origins(list, 'game', now).size, 5)
  assert.throws(() => origins(list.slice(0, 4), 'game', now), /recent/)
  assert.throws(
    () =>
      origins(
        [
          ...list,
          {
            ...list[2],
            id: 'dup',
            url: 'https://www.pinterest.com/pin/164662930111277005/?utm=123',
          },
        ],
        'game',
        now,
      ),
    /Repeated/,
  )
  list[4].observation = 'X | 2026-11-01 | another post'
  assert.throws(() => origins(list, 'game', now), /recent/)
  list[4].observation = 'Y | 2030-01-01 | future'
  assert.throws(() => origins(list, 'game', now), /publication date/)
})
