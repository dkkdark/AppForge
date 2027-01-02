const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { matchArrival } = require('../plugins/appforge/lib/commission')
const { photoAtEntry } = require('../plugins/appforge/lib/artwork')
const { launch } = require('../plugins/appforge/lib/probe')
const visual = require('../plugins/appforge/lib/design-review')
const session = require('../plugins/appforge/lib/session')
const { read, write } = require('../plugins/appforge/lib/files')
function work() {
  return {
    peerTests: [
      { sourceId: 'school', arrival: 'introduction' },
      { sourceId: 'institute', arrival: 'introduction' },
    ],
    directions: [
      {
        leadIds: ['school', 'poster'],
        study: { medium: 'photo', sourceId: 'school' },
        style: { source: 'school' },
      },
      {
        leadIds: ['institute', 'guide'],
        study: { medium: 'photo', sourceId: 'institute' },
        style: { source: 'institute' },
      },
    ],
  }
}
const first = {
  baseline: { arrival: 'introduction', firstQuestion: 'Is this course appropriate for a beginner?' },
  visualEvidence: 'documentary',
}
test('the first visit is different from a directory, worksheet or timetable', () => {
  const d = work()
  assert.doesNotThrow(() => matchArrival(d, first, 'inspiration'))
  for (const stage of ['catalogue', 'detail', 'reading', 'workspace', 'play']) {
    d.peerTests[1].arrival = stage
    assert.throws(() => matchArrival(d, first, 'structure'), /same point/)
  }
  assert.doesNotThrow(() => matchArrival(d, { baseline: { journey: 'browse' } }, 'structure'))
})
test('constrain the source of the opening without overriding client identities or unrelated products', () => {
  const d = work()
  const a = d.directions[0]
  a.style.source = 'poster'
  assert.throws(() => matchArrival(d, first, 'inspiration'), /interface palette/)
  a.style.source = 'user:1'
  assert.doesNotThrow(() => matchArrival(d, first, 'identity'))
  a.study.sourceId = 'poster'
  assert.throws(() => matchArrival(d, first, 'identity'), /comparable presentation/)
  a.study.sourceId = 'school'
  a.study.medium = 'drawing'
  assert.throws(() => matchArrival(d, first, 'identity'), /photographic evidence/)
  for (const p of d.peerTests) p.arrival = 'play'
  assert.doesNotThrow(() =>
    matchArrival(d, { baseline: { arrival: 'play' }, visualEvidence: 'authored' }, 'inspiration'),
  )
})
test('photographic stores keep UI colour and composition with their actual peers, with scope for other media', () => {
  for (const arrival of ['catalogue', 'detail']) {
    const d = work()
    d.peerTests.forEach((p) => {
      p.arrival = arrival
    })
    const shop = { baseline: { arrival }, visualEvidence: 'documentary' }
    const a = d.directions[0]
    assert.doesNotThrow(() => matchArrival(d, shop, 'inspiration'))
    a.style.source = 'poster'
    assert.throws(() => matchArrival(d, shop, 'inspiration'), /interface palette/)
    a.style.source = 'user:1'
    assert.doesNotThrow(() => matchArrival(d, shop, 'identity'))
    a.study.sourceId = 'poster'
    assert.throws(() => matchArrival(d, shop, 'identity'), /comparable presentation/)
    a.study.medium = 'drawing'
    assert.doesNotThrow(() => matchArrival(d, { ...shop, visualEvidence: 'authored' }, 'identity'))
    a.study.sourceId = 'school'
    assert.throws(() => matchArrival(d, shop, 'identity'), /photographic evidence/)
  }
})
test('an unrelated photo outside the opening, a thumbnail and a non-photo render cannot satisfy a documentary introduction', () => {
  const check = (rect, share = 23, kind = 'photograph') =>
    photoAtEntry(
      [{ file: 'a.jpg', rect, share }],
      { key: { kind } },
      { 'a.jpg': 'key' },
      [400, 150, 700, 1100],
    )
  assert.ok(check([415, 204, 700, 440]))
  assert.ok(!check([415, 870, 700, 440]))
  assert.ok(!check([20, 200, 260, 360]))
  assert.ok(!check([400, 160, 52, 52]))
  assert.ok(!check([400, 160, 700, 440], 0.2))
  assert.ok(!check([400, 160, 700, 440], 15, 'render'))
})
test('one continuous menu divider and repeated section rules respect the brief, without suppressing focus or table structure', async (t) => {
  const b = await launch()
  t.after(() => b.close())
  const p = await b.newPage()
  const inspect = async (markup) => {
    await p.setContent(`<!doctype html><style>
   h1,p{margin:0}.row,td{border-bottom:1px solid #999;padding:18px 0}
   .rule{height:1px;background:navy}.nav{border-bottom:1px solid}
   button{border:1px solid black}button:focus-visible{outline:2px solid red}
   </style>${markup}`)
    return visual.product(p)
  }
  const early = await inspect(
    '<div class="nav">Course details</div><p>Explore <a href="x">the school</a>.</p>',
  )
  assert.doesNotThrow(() => visual.enforce(early, 'Course list', 'web'))
  assert.throws(
    () => visual.enforce(early, 'Исключить повторные разделительные линии', 'web'),
    /horizontal rules/,
  )
  assert.throws(() => visual.enforce(early, 'Без подчёркиваний', 'web'), /Edit visible/)
  const rows = await inspect(
    '<section class="row">A</section><div class="rule"></div><section class="row">B</section><hr><section class="row">C</section>',
  )
  assert.ok(rows.issues.some((i) => i.code === 'inspect-section-rules' && !i.blocking))
  assert.throws(() => visual.enforce(rows, 'Remove dividers', 'web'), /horizontal rules/)
  const separators = await inspect(
    '<style>article::before{content:"";display:block;width:100%;height:1px;background:#aaa}</style><article>Section</article>',
  )
  assert.throws(() => visual.enforce(separators, 'Без разделителей', 'web'), /horizontal rules/)
  const menu = await inspect('<nav><a href="#current" aria-current="page">Current</a></nav>')
  assert.throws(() => visual.enforce(menu, 'No underlines', 'web'), /Edit visible/)
  await inspect('<button>Compare</button><table><tr><td>12</td></tr><tr><td>15</td></tr></table>')
  await p.keyboard.press('Tab')
  const focused = await visual.product(p)
  assert.doesNotThrow(() => visual.enforce(focused, 'No dividers, no underlines', 'web'))
})
test('3.6 runs retain the guidance and discovery schema from before the arrival change', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'af-legacy-intro-'))
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }))
  const root = path.join(dir, 'private')
  session.start(root, 'Architecture courses', {}, true)
  const journal = path.join(root, 'session.json')
  const entry = read(journal)
  const current = session.packet(root, 'discover')
  assert.equal(current.artDirection, 6)
  assert.ok(current.schema.properties.baseline.required.includes('arrival'))
  entry.artDirection = 3
  require('../plugins/appforge/lib/workflow').syncState(entry)
  write(journal, entry)
  const old = session.packet(root, 'discover')
  assert.ok(!old.schema.properties.baseline.required.includes('arrival'))
  assert.ok(!old.instructions.includes('baseline.arrival'))
})

test('opt-in local sample binds real phone and desktop views and reviews hover without following links', async (t) => {
  const entry = require('../plugins/appforge/lib/entry-sample')
  const { PNG } = require('pngjs')
  const { files } = require('../plugins/appforge/lib/files')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'af-entry-'))
  const browser = await launch()
  t.after(async () => {
    await browser.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const fixture = new PNG({ width: 400, height: 280 })
  fixture.data.fill(85)
  for (let i = 3; i < fixture.data.length; i += 4) fixture.data[i] = 255
  fs.writeFileSync(path.join(dir, 'sample.png'), PNG.sync.write(fixture))
  const render = async (css) => {
    fs.writeFileSync(
      path.join(dir, 'demo.html'),
      `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}img{width:100%;height:330px;object-fit:cover}a{text-decoration:none;display:inline-block;padding:10px}a:hover{text-decoration:underline}${css}</style><nav><a href="#work" aria-current="page">Studio</a></nav><h1>Architecture courses</h1><img src="sample.png" alt="Workshop"><p id="work">Build a model.</p>`,
    )
    const out = {}
    const rows = await entry.capture(browser, dir, files(dir), out)
    for (const w of [390, 1280, 1440]) {
      const file = 'entry-' + w + '.png'
      assert.equal(PNG.sync.read(out[file]).width, w)
      fs.writeFileSync(path.join(dir, file), out[file])
    }
    return rows
  }
  const photo = (media, large, height) =>
    photoAtEntry(media, { credit: { kind: 'photograph' } }, { 'sample.png': 'credit' }, large, height)
  const good = await render('')
  const receipt = path.join(dir, 'receipt.json'),
    copy = path.join(dir, 'archive')
  fs.mkdirSync(copy)
  entry.archive(receipt, good, copy)
  assert.deepEqual(fs.readdirSync(copy).sort(), ['entry-1280.png', 'entry-1440.png', 'entry-390.png'])
  fs.copyFileSync(path.join(dir, 'sample.png'), path.join(dir, 'entry-1440.png'))
  assert.throws(() => entry.archive(receipt, good, copy), /same viewport image/)
  assert.doesNotThrow(() => entry.check(good, 'Show courses', true, photo))
  assert.throws(() => entry.check(good, 'Без подчёркиваний', true, photo), /hover/)
  const hidden = await render('@media(max-width:500px){img{display:none}}')
  assert.throws(() => entry.check(hidden, 'Show courses', true, photo), /390px/)
  assert.doesNotThrow(() => entry.check(hidden, 'Show courses', false, photo))
  const short = await render('@media(min-width:1200px) and (max-height:740px){img{margin-top:720px}}')
  assert.throws(() => entry.check(short, 'Show courses', true, photo), /1280px/)
  await assert.rejects(render('@media(max-width:500px){body{width:800px}}'), /overflows/)
  assert.throws(() => entry.check(undefined, '', false, photo), /--sample/)
})

test('a keyboard-only correction can keep identical boards, unrelated edits cannot', async (t) => {
  const entry = require('../plugins/appforge/lib/entry-sample')
  const { files } = require('../plugins/appforge/lib/files')
  const previous = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'af-focus-')))
  const browser = await launch()
  t.after(async () => {
    await browser.close()
    fs.rmSync(previous, { recursive: true, force: true })
  })
  fs.writeFileSync(
    path.join(previous, 'demo.html'),
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link href="base.css" rel="stylesheet"><a href="#dress">Платье</a>',
  )
  fs.writeFileSync(path.join(previous, 'base.css'), 'a:focus-visible{outline:none}')
  const before = files(previous)
  const sample = await entry.capture(browser, previous, before, {})
  assert.deepEqual(sample[0].code, ['base.css', 'demo.html'])
  assert.equal(entry.revised(previous, before, sample), false)
  assert.equal(entry.revised(previous, { ...before, 'trials.css': 'other' }, sample), false)
  const next = fs.mkdtempSync(path.join(os.tmpdir(), 'af-corrected-'))
  t.after(() => fs.rmSync(next, { recursive: true, force: true }))
  fs.copyFileSync(path.join(previous, 'demo.html'), path.join(next, 'demo.html'))
  fs.writeFileSync(path.join(next, 'base.css'), 'a:focus-visible{outline:2px solid}')
  const after = files(next)
  const corrected = await entry.capture(browser, next, after, {})
  assert.deepEqual(
    corrected.map((s) => s.digest),
    sample.map((s) => s.digest),
  )
  assert.equal(entry.revised(previous, after, corrected), true)
  assert.equal(entry.revised(previous, after, undefined), false)
})

test('actual entry evidence survives handoff to the working key screen and release', () => {
  const release = require('../plugins/appforge/lib/directed-release')
  const receipt = {
    states: [390, 1440].map((width) => ({
      width,
      presentation: { version: 1, issues: [], media: ['model.jpg'] },
    })),
  }
  const credits = { a: { kind: 'photograph' }, b: { kind: 'render' } }
  const submit = (discovery) =>
    release.presentation(receipt, 'Courses', discovery, credits, { 'model.jpg': 'a', 'diagram.png': 'b' })
  assert.doesNotThrow(() => submit(first))
  receipt.states[0].presentation.media = ['diagram.png']
  assert.throws(() => submit(first), /390px/)
  for (const arrival of ['catalogue', 'detail'])
    assert.throws(() => submit({ ...first, baseline: { arrival } }), /390px/)
  assert.doesNotThrow(() => submit({ ...first, baseline: { arrival: 'reading' } }))
  assert.doesNotThrow(() => submit({ ...first, visualEvidence: 'authored' }))
  receipt.states[1].presentation.media = []
  assert.throws(() => release.presentation(receipt, '', first), /1440px/)
})

test('the first visit outranks timetable, catalogue and study terms in a rejected concept', () => {
  const { select } = require('../plugins/appforge/lib/design-pressure')
  const checks = select('brand', first, {}, 'Reject the calendar, export, gallery and booking form')
  assert.equal(checks.length, 2)
  assert.match(checks.join(' '), /offer/)
  assert.doesNotMatch(checks.join(' '), /calendar|availability|select.+date/i)
})

test('the curator must independently try both devices before approving a working introduction', () => {
  const comparison = require('../plugins/appforge/lib/task-comparison')
  const peers = work().peerTests
  const visit = {
    desktop: 'Opened the programme from the course photograph',
    phone: 'Returning kept the selected title in view',
    result: 'meets',
  }
  const fidelity = {
    grounded: true,
    unresolved: [],
    verdict: 'match',
    visit,
    peers: peers.map(({ sourceId }, i) => ({
      sourceId,
      result: 'meets',
      evidence: 'Observed on surface ' + i,
    })),
  }
  const data = { revisions: [], fidelity: { 'brand-1': fidelity } }
  const check = () => comparison.check('curator', peers, data)
  assert.doesNotThrow(check)
  visit.result = 'unverified'
  assert.throws(check, /desktop and phone/)
  data.revisions.push({ slot: 'brand-1' })
  assert.doesNotThrow(check)
  visit.phone = visit.desktop
  assert.throws(check, /separate visitor/)
})

test('compare visible link treatments to a real page without suppressing submissions, disclosures or live focus', async (t) => {
  const b = await launch()
  t.after(() => b.close())
  const p = await b.newPage()
  const peer = { sourceId: 'first', arrival: 'introduction', appearance: { outlined: 'none', filled: 'one' } }
  const compare = require('../plugins/appforge/lib/task-comparison').navigation
  async function measure(css, markup) {
    await p.setContent(
      `<style>a{display:block;color:#111;text-decoration:none}a:focus-visible{outline:2px solid}span{display:inline-block;padding:8px 18px;font:18px sans-serif}${css}</style>${markup}`,
    )
    return visual.product(p)
  }
  const titles = ['Model making', 'Sketching', 'Small spaces']
  const nested = titles
    .map((title, i) => `<a href="#${i}"><h2>${title}</h2><span>View course</span></a>`)
    .join('')
  const sample = await measure('span{border:1px solid}', nested)
  assert.equal(sample.lines.navigation.outlined.count, 3)
  assert.equal(sample.lines.navigation.repeated.count, 3)
  assert.ok(sample.issues.some((f) => f.code === 'inspect-extra-button' && !f.blocking))
  assert.throws(() => visual.enforce(sample, 'Без обводки кнопок', 'course links'), /View course/)
  assert.ok(compare(peer, sample.lines)[0].blocking)
  assert.ok(!compare(peer, sample.lines, 'Please add an outlined button on each course')[0].blocking)
  assert.ok(compare(peer, sample.lines, 'Make sure all buttons work')[0].blocking)
  assert.ok(compare(peer, sample.lines, 'Ты всегда используешь кнопки и обводку у них')[0].blocking)
  assert.ok(!compare(peer, sample.lines, 'Оставь кнопки у каждого курса')[0].blocking)
  for (const arrival of ['catalogue', 'detail'])
    assert.ok(compare({ ...peer, arrival }, sample.lines)[0].blocking)
  assert.ok(!compare({ ...peer, arrival: 'workspace' }, sample.lines)[0].blocking)
  assert.deepEqual(compare({ ...peer, appearance: { outlined: 'repeated' } }, sample.lines), [])
  const filled = await measure('span{background:blue;color:white}', nested)
  assert.equal(filled.lines.navigation.filled.count, 3)
  assert.ok(!compare(peer, filled.lines)[0].blocking)
  const badge = await measure('span{border:1px solid}', nested.replaceAll('View course', 'Intermediate'))
  assert.equal(badge.lines.navigation.repeated, undefined)
  assert.equal(compare(peer, badge.lines)[0].blocking, false)
  const separate = await measure(
    'a.more{width:160px;padding:8px;border:1px solid}',
    titles
      .map(
        (title, i) =>
          '<article><h2><a href="#' +
          i +
          '">' +
          title +
          '</a></h2><a class="more" href="#' +
          i +
          '">Посмотреть курс</a></article>',
      )
      .join(''),
  )
  assert.ok(compare(peer, separate.lines)[0].blocking)
  const release = require('../plugins/appforge/lib/directed-release')
  const report = { states: [{ width: 390, presentation: separate }] }
  const packet = { peerTests: [peer], compositionPeerId: 'first' }
  const journal = {
    field: { peerTests: [peer] },
    selectedBrand: { decisions: { composition: { sourceId: 'first' } } },
  }
  for (const context of [packet, journal]) {
    assert.throws(() => release.presentation(report, '', {}, null, null, context), /route labels at 390px/)
    assert.doesNotThrow(() =>
      release.presentation(report, 'Use a button for each course', {}, null, null, context),
    )
  }
  const unboxed = await measure(
    'button{border:2px solid}a:focus-visible{outline:1px solid blue}',
    '<a href="#sketching"><h2>Sketching</h2></a><form><button>Apply</button></form><button aria-expanded="false">Prerequisites</button>',
  )
  assert.deepEqual(compare(peer, unboxed.lines), [])
  await p.keyboard.press('Tab')
  assert.deepEqual(compare(peer, (await visual.product(p)).lines), [])
  const lone = await measure('a{border:1px solid;padding:1em}', '<a href="/schedule">Sessions</a>')
  assert.equal(compare(peer, lone.lines)[0].blocking, false)
  assert.throws(() => visual.enforce(lone, 'No outlined buttons', 'links'), /Sessions/)
})

test('functional success does not replace a visual comparison of corresponding roles', () => {
  const comparison = require('../plugins/appforge/lib/task-comparison')
  const tests = work().peerTests
  const peers = tests.map(({ sourceId }, i) => ({
    sourceId,
    result: 'meets',
    evidence: 'Observed goal ' + i,
    visual: 'Observed presentation ' + i,
  }))
  const check = () => comparison.check('art', tests, { peers, verdict: 'accept' })
  assert.doesNotThrow(check)
  peers[0].visual = peers[0].evidence
  assert.throws(check, /appearance/)
  peers[0].visual = peers[1].visual
  assert.throws(check, /appearance/)
})

test('an unlabelled first look mixes equal viewport pixels only, preserving the original sources', (t) => {
  const { PNG } = require('pngjs')
  const { save } = require('../plugins/appforge/lib/pack')
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'opening-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const frame = (name, value, height, width = 1280) => {
    const file = path.join(root, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const img = new PNG({ width, height })
    for (let i = 0; i < height; i++)
      img.data.fill(i >= 720 ? 245 : (i % 2) + value, i * width * 4, (i + 1) * width * 4)
    fs.writeFileSync(file, PNG.sync.write(img))
    return file
  }
  const peerTests = [10, 20].map((v) => ({
    arrival: 'introduction',
    opening: frame('real-' + v + '.png', v, 930),
  }))
  const firstLook = [30, 40].map((v) => ({ board: frame('proposal-' + v + '/entry-1280.png', v, 720) }))
  const packet = {
    role: 'curator',
    artDirection: 4,
    schema: { type: 'string' },
    data: { peerTests, firstLook, boards: [] },
  }
  const job = (dir) => {
    const target = path.join(root, dir)
    save(packet, target)
    return read(path.join(target, 'look.json'))
  }
  const mixed = job('one').mixedOpenings
  assert.equal(mixed.length, 4)
  const values = mixed.map((file) => {
    assert.match(path.basename(file), /^view-[1-4]\.png$/)
    const image = PNG.sync.read(fs.readFileSync(file))
    assert.deepEqual([image.width, image.height], [1280, 720])
    assert.equal(image.data.at(-1), image.data[0] + 1)
    return image.data[0]
  })
  assert.deepEqual(values.sort(), [10, 20, 30, 40])
  assert.equal(PNG.sync.read(fs.readFileSync(peerTests[0].opening)).height, 930)
  peerTests[0].opening = frame('different.png', 50, 950, 1279)
  assert.equal(job('two').mixedOpenings, undefined)
  peerTests[0].arrival = 'workspace'
  assert.equal(job('three').mixedOpenings, undefined)
})

test('a visit needs two readable answers at actual size, across breakpoints and after archiving', async (t) => {
  const entry = require('../plugins/appforge/lib/entry-sample')
  const { files } = require('../plugins/appforge/lib/files')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'af-below-'))
  const browser = await launch()
  t.after(async () => {
    await browser.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const demo = async (a, b, css = '') => {
    fs.writeFileSync(
      path.join(dir, 'demo.html'),
      `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0} header{height:70vh} main{max-width:730px;margin:auto} section{padding:10vh 5vw;min-height:44vh} ${css}</style><header><h1>Flowers</h1></header>
    <main><section data-visit="pick">${a}</section><section data-visit="care">${b}</section></main>`,
    )
    const images = {}
    const rows = await entry.capture(browser, dir, files(dir), images)
    return { images, rows }
  }
  const first = '<h2>Collection</h2><p>Bring your order number to the shop.</p>',
    second = '<h2>Care</h2><p>Find the cut and care note inside the wrap.</p>'
  const validate = (rows, ids = ['pick', 'care']) => entry.check(rows, 'Flower shop', false, null, ids)
  const { images, rows } = await demo(first, second)
  validate(rows)
  assert.throws(() => validate(rows, ['care', 'bad']), /data-visit/)
  const hidden = structuredClone(rows)
  hidden[1].topics[0].visible = false
  assert.throws(() => validate(hidden), /390px/)
  assert.throws(() => validate(rows.map(({ topics, ...row }) => row)), /data-visit/)
  await assert.rejects(demo(first, '<h2>Care</h2><a href="#more">See more</a>'), /substantive/)
  await assert.rejects(
    demo(first, second, '@media(max-width:500px){[data-visit=care]{display:none}}'),
    /care on 390px/,
  )
  const same = await demo(first, first)
  assert.throws(() => validate(same.rows), /repeats/)
  for (const [name, bytes] of Object.entries(images)) fs.writeFileSync(path.join(dir, name), bytes)
  const dest = path.join(dir, 'review')
  fs.mkdirSync(dest)
  fs.copyFileSync(path.join(dir, 'entry-390.png'), path.join(dir, 'visit-390-2.png'))
  assert.throws(() => entry.archive(path.join(dir, 'receipt.json'), rows, dest), /same viewport image/)
})
