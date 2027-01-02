const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { PNG } = require('pngjs')
const { execFileSync } = require('node:child_process')
const session = require('../plugins/appforge/lib/session')
const workflow = require('../plugins/appforge/lib/workflow')
const { read, write } = require('../plugins/appforge/lib/files')
const studio = require('../plugins/appforge/lib/studio-v3')
const render = require('../plugins/appforge/lib/sheet-render').render
const checks = require('../plugins/appforge/lib/studio-check')
const probe = require('../plugins/appforge/lib/probe')
const cli = path.resolve(__dirname, '../plugins/appforge/forge.js')
const localFonts = [
  ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'],
  [
    '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
    '/usr/share/fonts/truetype/liberation2/LiberationSerif-Regular.ttf',
  ],
  ['/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Supplemental/Times New Roman.ttf'],
  ['C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/times.ttf'],
].find((pair) => pair.every((file) => fs.existsSync(file)))

const discovery = {
  purpose: 'Подобрать издание',
  audience: ['Читатель'],
  context: 'С телефона',
  distinction: 'Сравнить выкройки',
  constraints: ['Кириллица'],
  assumptions: ['Учебный пример — платье'],
  visualEvidence: 'open',
  baseline: {
    journey: 'browse',
    arrival: 'catalogue',
    firstQuestion: 'Which pattern should I use?',
    expected: 'Find a pattern in the list',
    freedom: 'Let the printed instructions carry the character',
  },
  unknowns: ['Actual cover photographs'],
  journeys: [
    {
      id: 'browse',
      goal: 'Открыть книгу',
      success: 'Видно название',
      recovery: 'Вернуться в список',
      mode: 'action',
    },
  ],
  inventory: ['list', 'details'].map((id, i) => ({
    id,
    title: i ? 'Книга' : 'Каталог',
    kind: 'screen',
    journeys: ['browse'],
    entry: i ? 'Выбор' : 'Запуск',
    content: i ? 'Обложка' : 'Издания',
    outcome: i ? 'Открыта книга' : 'Доступен список',
  })),
}
// The existing one-screen fixture exercises an explicit two-option order.
const compact = { directions: 2, singleView: true }
function setup(t, options = compact, brief = 'Библиотека выкроек') {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-directed-'))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const dir = fs.realpathSync(temp)
  const run = path.join(dir, 'private')
  session.start(run, brief, options, true)
  let n = 0
  function batch() {
    const out = path.join(dir, 'jobs-' + ++n)
    const jobs = session.pack(run, out)
    return (id, override) => {
      const actor = override || jobs[id].resumeAgent || 'test-worker-' + n + '-' + id
      session.assign(run, id, actor)
      const folder = path.join(out, id)
      const packet = read(path.join(folder, 'packet.json'))
      const task = read(path.join(folder, 'task.json'))
      const send = (data) => {
        const file = path.join(folder, 'response.json')
        write(file, data)
        return session.submit(run, id, file, actor)
      }
      return { packet, task, folder, send, actor }
    }
  }
  return { dir, run, batch }
}

test('ordered example pages survive moved attachments and detect changes to the private copies', (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-example-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const brandReferences = ['second.png', 'first.png'].map((name, i) => {
    const file = path.join(tmp, name)
    const example = new PNG({ width: 8, height: 8 })
    example.data.fill(255 - i * 10)
    fs.writeFileSync(file, PNG.sync.write(example))
    return file
  })
  const bytes = brandReferences.map((file) => fs.readFileSync(file))
  const { run, batch } = setup(t, { brandReferences, referenceMode: 'structure' })
  for (const file of brandReferences) fs.unlinkSync(file)
  const editor = batch()('discover')
  const copies = editor.task.data.userReferences
  assert.equal(editor.task.data.referenceMode, 'structure')
  assert.deepEqual(
    copies.map((file) => fs.readFileSync(file)),
    bytes,
  )
  assert.ok(copies.every((file) => file.startsWith(run + path.sep)))
  editor.send(discovery)
  const researcher = batch()('research')
  assert.deepEqual(researcher.task.data.userReferences, copies)
  fs.writeFileSync(copies[1], bytes[0])
  assert.throws(() => session.load(run), /Supplied design materials changed/)
})

test('planning locks all journeys and levels, preserving engine and dimensionality', (t) => {
  const { run, batch } = setup(t, { game: true, engine: 'Godot', dimensions: 3, levelCount: 2 })
  const { send, packet } = batch()('discover')
  assert.equal(packet.artDirection, 6)
  assert.ok(packet.schema.required.includes('baseline'))
  assert.ok(packet.schema.properties.journeys.items.required.includes('mode'))
  assert.equal(packet.data.game.levelCount, 2)
  const data = {
    ...structuredClone(discovery),
    gameSpec: {
      runtime: 'engine',
      dimensions: 3,
      engine: 'Godot',
      coreLoop: 'Run',
      inputMode: 'Keys',
      progression: 'Change speed',
    },
  }
  assert.throws(
    () => send({ ...data, baseline: { ...data.baseline, journey: 'missing' } }),
    /primary journey/,
  )
  assert.throws(() => send(data), /2 requested levels/)
  data.inventory.forEach((item) => (item.kind = 'level'))
  assert.throws(() => send({ ...data, gameSpec: { ...data.gameSpec, runtime: 'browser' } }), /native engine/)
  assert.throws(() => send({ ...data, gameSpec: { ...data.gameSpec, dimensions: 2 } }), /3D/)
  assert.throws(
    () => send({ ...data, inventory: data.inventory.map((i) => ({ ...i, journeys: ['missing'] })) }),
    /Unknown journey/,
  )
  assert.throws(() => send({ ...data, inventory: [data.inventory[0], data.inventory[0]] }), /unique/)
  send(data)
  const s = session.load(run)
  assert.deepEqual(s.discovery.realViews, ['list', 'details'])
  assert.match(fs.readFileSync(s.productMap, 'utf8'), /Уровень/)
})

test('explicit 2D gameplay takes precedence over a mention of 3D props', (t) => {
  const { run, batch } = setup(t, { game: true, dimensions: 2 }, 'A 2D game with pre-rendered 3D props')
  const data = structuredClone(discovery)
  data.inventory[1].kind = 'scene'
  data.gameSpec = {
    runtime: 'browser',
    engine: 'Canvas',
    dimensions: 2,
    coreLoop: 'Run',
    inputMode: 'Keys',
    progression: 'Change speed',
  }
  batch()('discover').send(data)
  assert.equal(session.load(run).discovery.gameSpec.dimensions, 2)
})

test('3.10 research packets remain resumable without new evidence and a third direction', (t) => {
  const { run, batch } = setup(t, { directions: 2 })
  const file = path.join(run, 'session.json')
  const s = read(file)
  s.artDirection = 5
  workflow.syncState(s)
  write(file, s)
  batch()('discover').send(discovery)
  const task = batch()('research')
  const field = research(task.folder)
  delete field.extension.shared
  delete field.signal.collection
  assert.equal(task.task.data.range, undefined)
  task.send(field)
  assert.deepEqual(session.load(run).pending, ['brand-1', 'brand-2'])
  const old = batch()('brand-1')
  assert.equal(old.task.data.approach, undefined)
  assert.equal(old.task.data.productContext.baseline.sections, undefined)
})

test('research extends discovery once and sends the real inside states and the revised map to both designers', (t) => {
  const { run, batch } = setup(t)
  batch()('discover').send(discovery)
  const before = session.load(run)
  const task = batch()('research')
  const field = research(task.folder)
  const journey = {
    id: 'return',
    goal: 'Resume a saved pattern',
    mode: 'action',
    success: 'See the last seam',
    recovery: 'Recover from a removed item',
  }
  const view = {
    id: 'saved',
    kind: 'screen',
    title: 'Saved patterns',
    journeys: ['return'],
    entry: 'Open library',
    content: 'Recently consulted patterns',
    outcome: 'Select a previously consulted issue',
  }
  field.signal.decision = 'use'
  field.signal.sources.push('s2')
  field.signal.trial.sourceId = 's2'
  field.extension = { ...field.extension, journeys: [journey], inventory: [view] }
  const check = () => studio.checkCommission(task.packet, structuredClone(field), task.folder)
  assert.throws(check, /Tie the new destination/)
  const reference = field.scouting.find((r) => r.category === 'direct')
  reference.targets = ['saved']
  assert.equal(check().destinations, 3)
  delete reference.targets
  field.peerTests[1].inside.targets.push('saved')
  assert.equal(check().destinations, 3)
  field.extension.inventory.push({ ...view, id: 'list' })
  assert.throws(check, /unique id/)
  field.extension.inventory.pop()
  task.send(field)
  const s = session.load(run)
  assert.deepEqual(s.discovery.inventory.slice(0, 2), before.discovery.inventory)
  assert.deepEqual(s.discovery.realViews, ['list', 'details', 'saved'])
  assert.deepEqual(s.discovery.coreFlows, [discovery.journeys[0].goal, journey.goal])
  assert.match(fs.readFileSync(s.productMap, 'utf8'), /Saved patterns/)
  assert.doesNotMatch(fs.readFileSync(before.productMap, 'utf8'), /Saved patterns/)
  const portfolio = read(path.join(path.dirname(s.portfolioIndex), 'mood-board.json'))
  assert.match(fs.readFileSync(s.portfolioIndex, 'utf8'), /product.html#view-saved/)
  for (const t of portfolio.peerTests) {
    assert.ok(!path.isAbsolute(t.inside.image))
    assert.ok(fs.existsSync(path.resolve(path.dirname(s.portfolioIndex), t.inside.image)))
  }
  const assign = batch()
  for (const key of ['brand-1', 'brand-2']) {
    const { data } = assign(key).task
    assert.deepEqual(
      data.productContext.inventory.map((v) => v.id),
      s.discovery.realViews,
    )
    assert.ok(fs.existsSync(data.peerTests[1].inside.image))
    if (key === 'brand-2') assert.ok(fs.existsSync(data.signal.trial.image))
    else assert.deepEqual(Object.keys(data.signal), ['collection'])
  }
})

// Geometric patterns stand in for source frames. Never use network requests or ship system fonts.
function research(dir) {
  const scouting = ['d1', 'd2', 'a1', 'a2', 's1', 's2'].map((id, n) => {
    const image = id + '.png'
    const im = new PNG({ width: 320, height: 240 })
    const [ground, ink] = n % 2 ? [0x122456ff, 0xffffeeff] : [0xffffffff, 0x151515ff]
    for (let y = 0; y < 240; y++)
      for (let x = 0; x < 320; x++) {
        const on =
          (x >= 10 &&
            x < 114 &&
            ((y >= 10 && y < 36 && (x - 10) % 24 < 8) || (y >= 54 && y < 76 && (x - 10) % 18 < 5))) ||
          (y >= 90 && y < 180 && x >= 30 + n * 10 && x < 180 + n * 10)
        im.data.writeUInt32BE(on ? ink : ground, 4 * (x + y * 320))
      }
    fs.writeFileSync(path.join(dir, image), PNG.sync.write(im))
    if (n < 2) {
      im.data.fill(n ? 173 : 66, 0, 320 * 4 * 60)
      fs.writeFileSync(path.join(dir, id + '-next.png'), PNG.sync.write(im))
    }
    return {
      id,
      image,
      title: 'Sample ' + id,
      creator: 'Creator ' + id,
      sector: 'Field ' + id,
      category: ['direct', 'adjacent', 'social'][Math.floor(n / 2)],
      url:
        n === 4
          ? 'https://www.behance.net/gallery/123456/Sample'
          : n === 5
            ? 'https://dribbble.com/shots/123457-Other'
            : 'https://' + id + '.example.org/work',
      date: 'archive',
      observation: 'Cut edge ' + id,
      transfer: 'Adapt angle ' + id,
      avoid: 'Logo ' + id,
    }
  })
  const line = (rect) => ({ rect, sourceName: 'Sample', traits: 'Open', match: 'optical' })
  const directions = [1, 2].map((n) => ({
    leadIds: ['s' + n, 'd' + n, 'a' + n],
    study: {
      medium: 'type',
      opening: 'Visitor enters ' + n,
      emphasis: n === 1 ? 'Compare formats in a list' : 'Expose the construction at a larger size',
      focus: n === 1 ? 'Folded page' : 'Binding registration',
      sourceId: 's' + n,
      structure: 'Spatial order ' + n,
      origin: 'Outline ' + n,
      flowIndex: 0,
      decision: 'Turn ' + n,
      fit: 'Use text',
      restraint: 'No motion',
      subject: { cue: 'edge d' + n, sourceId: 'd' + n, rect: [20, 85, 110, 110] },
    },
    style: {
      source: 'd' + n,
      typeSource: 'a' + n,
      rationale: 'Legible',
      field: [0, 0, 320, 220],
      colors: [
        { role: 'ground', rect: [0, 0, 10, 10], printed: '' },
        { role: 'ink', rect: [11, 11, 6, 6], printed: '' },
      ],
      display: line([10, 10, 104, 28]),
      body: line([10, 54, 104, 23]),
    },
  }))
  return {
    scouting,
    directions,
    extension: { journeys: [], inventory: [], shared: 'Выкройки, номер 25' },
    peerTests: scouting.slice(0, 2).map((r, i) => ({
      inside: {
        url: r.url + '/detail',
        image: r.id + '-next.png',
        action: 'Open pattern ' + r.id,
        observed: 'Seam details visible',
        carry: 'Compare detail',
        leave: 'Avoid the cover colour',
        targets: ['details'],
      },
      sourceId: r.id,
      arrival: 'catalogue',
      appearance: {
        layout: 'Photograph above the issue',
        navigation: 'Select the title beneath the image',
        outlined: 'none',
        filled: 'none',
      },
      cue: r.observation,
      rect: [10, 5, 220, 115],
      check: i
        ? 'Can the seam be inspected in context?'
        : 'Can patterns be compared without opening a title?',
    })),
    moodBoard: ['s1', 'd2', 'a1'].map((id) => ({ id, craftDnaSummary: 'Crop ' + id })),
    signal: {
      collection: {
        sourceId: 's1',
        technique: 'Paper layers',
        frames: [
          { rect: [0, 0, 124, 115], cue: 'Cut paper on type' },
          { rect: [134, 90, 178, 146], cue: 'Card at the fold' },
        ],
      },
      trial: { sourceId: 's1', screen: 'list', change: 'Fold in the preview' },
      kind: 'aesthetic',
      sources: ['s1', 'a2'],
      observation: 'Fold',
      decision: 'leave',
      reason: 'Too small',
    },
  }
}
test('research rejects invented subjects, weak trend evidence and untraceable style choices', (t) => {
  const { batch } = setup(t)
  batch()('discover').send(discovery)
  const { packet, folder } = batch()('research')
  const result = research(folder)
  const crops = path.join(folder, 'proofs')
  const inspected = studio.checkCommission(packet, result, folder, crops)
  assert.equal(inspected.peers.length, 2)
  assert.equal(inspected.inside.length, 2)
  assert.ok(inspected.inside.every((f) => fs.existsSync(f)))
  assert.ok(inspected.peers.every((f) => fs.statSync(f).size > 0))
  assert.equal(result.peerTests[0].crop, undefined)
  for (const row of inspected.measurements)
    assert.ok(Object.values(row.crops).every((file) => fs.statSync(file).size > 0))
  assert.throws(() => studio.checkCommission(packet, result, folder, crops), /EEXIST/)
  const check = (data) => studio.checkCommission(packet, structuredClone(data), folder)
  const bad = (fn, rx) => {
    const copy = structuredClone(result)
    fn(copy)
    assert.throws(() => check(copy), rx)
  }
  bad((r) => (r.scouting.find((s) => s.category === 'social').targets = ['list']), /product evidence/)
  bad((r) => (r.peerTests[0].inside.image = 'd1.png'), /inside state/)
  bad((r) => (r.peerTests[1].inside.image = 'd1-next.png'), /inside state/)
  bad((r) => (r.peerTests[0].inside.url = 'file:///Users/example'), /public source/)
  bad((r) => (r.peerTests[0].inside.targets = ['invalid']), /Unknown destination/)
  bad((r) => (r.signal.trial.sourceId = 'a2'), /creator post/)
  bad((r) => (r.signal.trial.screen = 'ghost'), /actual destination/)
  bad((r) => (r.signal.kind = 'current'), /independent dated works/)
  bad((r) => (r.signal.kind = 'forecast'), /dated publication/)
  bad((r) => (r.scouting[0].date = '2099-01-01'), /publication date/)
  bad((r) => (r.scouting[3].sector = r.scouting[2].sector), /adjacent fields/)
  bad((r) => (r.directions[1].study.subject.cue = 'mascot'), /directly from/)
  bad((r) => (r.directions[1].study.emphasis = r.directions[0].study.emphasis), /prioritises/)
  bad((r) => (r.peerTests[0].sourceId = 'd2'), /independent makers/)
  bad((r) => (r.peerTests[0].sourceId = 'a1'), /comparable direct/)
  bad((r) => (r.peerTests[0].cue = 'Imagined detail'), /visible detail/)
  bad((r) => (r.peerTests[0].rect = [0, 0, 15, 12]), /task crop/)
  bad((r) => (r.peerTests[0].rect = [231, 5, 84, 66]), /blank field/)
  bad((r) => (r.peerTests[0].check = r.peerTests[1].check), /complementary/)
  bad((r) => (r.directions[1].leadIds = ['s2', 'a2']), /comparable product/)
  const conventional = structuredClone(result)
  const { emphasis } = conventional.directions[1].study
  conventional.directions[1] = structuredClone(conventional.directions[0])
  conventional.directions[1].study.emphasis = emphasis
  assert.equal(check(conventional).valid, true)
  bad((r) => (r.directions[0].study.subject.rect = [1, 4, 400, 530]), /subject crop/)
  bad((r) => (r.directions[0].study.subject.rect = [241, 5, 50, 45]), /blank|visible detail/i)
  const shared = structuredClone(result)
  shared.directions[0].style.typeSource = 's1'
  shared.directions[0].leadIds = ['s1', 'd1']
  assert.equal(check(shared).valid, true)
  bad((r) => (r.directions[0].style.source = 's1'), /interface palette/)
  bad((r) => (r.directions[0].style.colors[0].applied = '#000000'), /adjustment|related|close/i)
  const now = new Date().toISOString().slice(0, 10)
  const store = 'https://play.google.com/store/apps/details?id='
  result.scouting[0].url = store + 'first'
  result.scouting[1].url = store + 'second'
  assert.equal(check(result).stats.direct, 2)
  bad((r) => (r.scouting[1].url = store + 'first&utm_medium=feed'), /Repeated or missing url/)
  result.signal.kind = 'current'
  result.scouting[0].url = 'https://www.gov.uk/example-form'
  result.directions[0].leadIds.reverse()
  result.scouting.forEach((r) => (r.date = now))
  assert.equal(check(result).measurements.length, 2)
})

async function sheet(work, n, designation = 'Издание', endState = 'Открыто') {
  const { packet, folder } = work
  const root = path.join(folder, 'editable')
  const full = packet.data.productContext?.baseline?.sections
  const family = 'Print' + n
  fs.mkdirSync(root)
  fs.copyFileSync(localFonts[(n - 1) % 2], path.join(root, 'face.ttf'))
  fs.writeFileSync(path.join(root, 'rights.txt'), 'Local test only')
  const palette = packet.data.styleTarget.colors.map((c) => c.value)
  const [paper, ink] = palette
  fs.writeFileSync(
    path.join(root, 'mark.svg'),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><path d="M2 5 L55 28 L${n * 15} 58z" fill="${ink}"/></svg>`,
  )
  fs.writeFileSync(path.join(root, 'type.css'), `@font-face{font-family:${family};src:url('face.ttf')}`)
  fs.writeFileSync(
    path.join(root, 'index.html'),
    `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="type.css"><style>
    body{margin:0;color:${ink};font:24px/1.1 ${family}}
    main{position:relative;width:1280px;height:840px;margin-bottom:12.375px;background:${paper}}
    main *,section *{position:absolute}section{position:relative;width:1280px;height:560.75px;background:${paper}}aside{width:640px;height:190px;margin-top:8px;background:${paper}}
    </style>
    <main data-sheet><span data-proof="display" style="top:30px;left:40px;font-size:44px">Выкройки</span>
    <span data-proof="body" style="top:100px;left:40px">Номер 25</span>
    <div data-proof="large composition" style="top:175px;left:${n === 1 ? 10 : 720}px;width:520px;height:630px;border:3px solid">
      <img src="mark.svg" style="width:290px;left:98px;top:80px" data-proof="imagery graphic">
      <span data-proof="signature" style="bottom:55px;left:95px">${designation} ${n}</span>
    </div>
    </main><section data-uses><div style="left:${n === 1 ? 650 : 40}px;top:190px">
    <img data-proof="mono small" src="mark.svg" style="width:65px">
    <div data-proof="action" style="top:130px;width:470px;height:180px;border-top:1px solid">
      <span data-proof="before" style="left:10px;top:22px">Список</span>
      <span data-proof="after" style="left:220px;top:22px">${endState}</span>
    </div></div></section><aside data-trials>Study ${n}</aside><script>void 0</script>`,
  )
  if (full)
    fs.writeFileSync(
      path.join(root, 'demo.html'),
      `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <link rel="stylesheet" href="type.css"><style>body{margin:0;padding:4vw;background:${paper};color:${ink};font:20px/1.3 ${family}}
    main{max-width:64ch;margin:auto}figure{height:51vh;margin:0}img{height:100%;max-width:100%}section{margin:8vh 0;padding:12px 0}</style>
    <main><h1>Выкройки</h1><figure><img alt="Лист" src="mark.svg"></figure>
    <section data-visit="details"><h2>Платье</h2><p>Перед раскроем проверьте длину рукава по таблице в выпуске ${n}.</p></section>
    <section data-visit="saved"><h2>Моя полка</h2><p>На прошлой неделе вы читали про втачной рукав и обработку шва.</p></section></main>`,
    )
  const { rects: r } = await render(root, 'index.html', path.join(folder, 'rendered'), { sample: !!full })
  const face = (rect) => ({ rect, family, weight: 400, file: 'face.ttf', reason: 'Open' })
  const cite = (sourceId, boardRect) => ({
    sourceId,
    boardRect,
    sourceRect: [0, 0, 128, 120],
    observed: 'Offset',
    transformed: 'Fold',
    rejected: 'Seal',
  })
  return {
    name: 'Print ' + n,
    idea: 'Sheet',
    board: 'rendered/board.png',
    uses: 'rendered/uses.png',
    panels: read(path.join(folder, 'rendered', 'measured.json')).panels,
    provisional: [],
    trials: 'rendered/trials.png',
    editable: 'editable',
    mark: 'mark.svg',
    artwork: {
      tool: 'HTML/CSS',
      entry: 'index.html',
      receipt: 'rendered/receipt.json',
      inputs: [{ file: 'face.ttf', kind: 'font', source: 'rights.txt', rights: 'Local test only' }],
    },
    specimens: { signature: r.signature, mono: r.mono, graphic: r.graphic },
    palette,
    textFamily: family,
    typeVerdict: 'Cap width',
    typeProof: { display: face(r.display), body: face(r.body) },
    large: r.large,
    small: r.small,
    nameCovered: 'Fold',
    userLessons: [],
    decisions: {
      composition: cite(full ? packet.data.study.sourceId : 's' + n, r.composition),
      imagery: cite(full ? packet.data.leadIds[0] : 'a' + n, r.imagery),
      action: cite('d' + (n === 3 ? 1 : n), r.action),
    },
    signatureRule: 'Cut',
    exception: 'Fine print',
    interaction: {
      flowIndex: 0,
      object: 'Book',
      mechanism: 'Turn ' + n,
      before: 'Closed',
      after: 'Open',
      beforeRect: r.before,
      afterRect: r.after,
    },
  }
}
function peerResults(board = false) {
  return ['d1', 'd2'].map((sourceId, i) => ({
    sourceId,
    result: 'meets',
    visual: i
      ? 'The tall fold has a narrower margin at the same scale'
      : 'The title opens a sheet without a separate button',
    evidence: i ? 'The fold is legible in the open book' : 'Both title and issue number appear together',
    ...(board ? { surface: i ? 'after' : 'board' } : {}),
  }))
}
function curator() {
  const fidelity = (subject) => ({
    peers: peerResults(true),
    optics: 'Issue figures align under the cap edge',
    firstRead: 'Book',
    markRead: 'Edition',
    materialTest: 'Weight',
    editTest: 'Year',
    journeyMode: subject === 'Edge' ? 'reading' : 'action',
    unresolved: [],
    subject,
    grounded: true,
    originality: 'Fold',
    weakestDetail: 'Counter',
    color: 'Ink',
    type: 'Width',
    productFit: 'Tangible',
    verdict: 'match',
  })
  return {
    compositionComparison: 'Different focal points',
    layoutConstraint: '',
    actionComparison: 'Different actions',
    motifs: {
      'brand-1/brand-2': {
        comparison: 'Edge and fold',
        consequence: 'Visible issues',
        encounter: 'distinct',
        verdict: 'different',
        constraint: '',
      },
    },
    fidelity: { 'brand-1': fidelity('Edge'), 'brand-2': fidelity('Fold') },
    observations: { 'brand-1': 'Edge', 'brand-2': 'Fold' },
    recommended: 'brand-1',
    revisions: [],
  }
}
test(
  'exhausted art review resumes only the failed direction, preserving the first reading and choice gate',
  { skip: !localFonts },
  async (t) => {
    const { run, batch } = setup(t, { ...compact, rounds: 0 })
    batch()('discover').send(discovery)
    const scout = batch()('research')
    scout.send(research(scout.folder))
    const authors = batch()
    for (const n of [1, 2]) {
      const artist = authors('brand-' + n)
      artist.send(await sheet(artist, n))
    }
    const before = session.load(run)
    const feedback = curator()
    feedback.revisions = [{ slot: 'brand-2', fix: 'Name the edition' }]
    const blocked = batch()('curator').send(feedback)
    assert.equal(blocked.blockedOn, 'brand')
    assert.equal(blocked.remaining, 0)
    assert.throws(() => session.submit(run, 'select', 'B'), /Unexpected/)
    assert.throws(
      () => session.submit(run, 'retry', 'Edition provided', '--rebuild'),
      /Only a blocked release/,
    )
    const repair = session.submit(run, 'retry', 'Use the issue number')
    assert.deepEqual(repair.pending, ['brand-2'])
    const artist = batch()('brand-2')
    assert.equal(artist.actor, 'test-worker-3-brand-2')
    assert.match(artist.task.data.feedback, /Name the edition\nUse the issue number/)
    const correction = await sheet(artist, 2, 'Издание', 'Номер 25')
    const earlier = before.brands['brand-2']
    const unchanged = structuredClone(artist.packet)
    unchanged.data.previous.uses = path.join(artist.folder, correction.uses)
    assert.throws(
      () => require('../plugins/appforge/lib/brand-board').checkPacket(unchanged, correction, artist.folder),
      /distinct or revised/,
    )
    artist.send(correction)
    const second = batch()('curator')
    assert.equal(second.task.data.recheck['brand-2'].before, before.brands['brand-2'].board)
    assert.equal(second.task.data.recheck['brand-2'].beforeUses, earlier.uses)
    second.send(curator())
    const after = session.load(run)
    assert.equal(after.stage, 'choice-kit')
    assert.equal(after.selectedBrand, undefined)
    assert.equal(after.brands['brand-1'].digest, before.brands['brand-1'].digest)
    assert.equal(after.brands['brand-2'].digest, earlier.digest)
    assert.notDeepEqual(fs.readFileSync(after.brands['brand-2'].uses), fs.readFileSync(earlier.uses))
    assert.throws(() => session.submit(run, 'retry', 'Again'), /Unexpected/)
    assert.equal(after.discovery.journeys[0].mode, 'action')
    session.submit(run, 'select', 'A')
    assert.equal(session.load(run).discovery.journeys[0].mode, 'reading')
    assert.equal(session.packet(run, 'kit-1').data.readingOnly, true)
    assert.equal(session.packet(run, 'kit-1').data.journeys[0].mode, 'reading')
  },
)
test('an exhausted screen or implementation correction cannot skip review', () => {
  const next = (s, stage, pending = [stage]) => ({ stage, pending })
  const blocked = {
    blockedOn: 'compose',
    compose: { composeDigest: 'prior' },
    criticReview: { artDirectionFix: 'Retain legend' },
  }
  assert.equal(studio.retry(blocked, 'New labels', null, next).stage, 'compose')
  assert.deepEqual(blocked.rework.compose, { digest: 'prior', fix: 'Retain legend\nNew labels' })
  assert.equal(studio.retry({ blockedOn: 'build' }, 'Bug reproduced', null, next).stage, 'build')
  assert.equal(studio.retry({ blockedOn: 'release' }, 'New client', '--rebuild', next).stage, 'build')
})
async function reachChoice({ dir, run, batch }, stop = false) {
  batch()('discover').send(discovery)
  const scout = batch()('research')
  scout.send(research(scout.folder))
  const authors = batch()
  for (const n of [1, 2]) {
    const work = authors('brand-' + n)
    assert.deepEqual(work.task.data.productContext.assumptions, discovery.assumptions)
    assert.deepEqual(work.task.data.productContext.constraints, discovery.constraints)
    assert.equal(work.task.data.constraints, undefined)
    assert.deepEqual(work.task.data.productContext.unknowns, discovery.unknowns)
    assert.equal(work.task.data.productContext.inventory[1].content, 'Обложка')
    assert.equal(work.packet.data.sources.length, 3)
    assert.equal(work.packet.data.primaryJourney.id, 'browse')
    assert.ok(work.task.data.peerTests.every((t) => fs.existsSync(t.crop) && fs.existsSync(t.inside.image)))
    for (const payload of [work.packet, work.task]) {
      if (n === 2) assert.ok(fs.existsSync(payload.data.signal.trial.image))
      else assert.deepEqual(Object.keys(payload.data.signal), ['collection'])
    }
    assert.ok(work.task.data.signal.collection.frames.every((f) => fs.existsSync(f.crop)))
    assert.ok(fs.existsSync(work.packet.data.study.subjectCrop))
    assert.ok(!work.packet.data.sources.some((r) => r.id === 's' + (3 - n)))
    const data = await sheet(work, n)
    if (n === 2) data.mark = null
    if (n === 1) {
      const needsPhoto = structuredClone(work.packet)
      needsPhoto.data.productContext.visualEvidence = 'documentary'
      assert.throws(
        () => require('../plugins/appforge/lib/brand-board').checkPacket(needsPhoto, data, work.folder),
        /credited photograph/,
      )
      assert.throws(
        () => work.send({ ...data, artwork: { ...data.artwork, inputs: [] } }),
        /Credit each bitmap and font/,
      )
      const copy = structuredClone(data)
      copy.decisions.action.sourceId = 's1'
      copy.decisions.imagery.sourceId = 's1'
      assert.throws(() => work.send(copy), /at least two relevant/)
    }
    work.send(data)
  }
  const curate = batch()
  assert.throws(() => curate('curator', 'test-worker-3-brand-1'), /fresh independent/)
  const judge = curate('curator')
  const firstLook = read(path.join(judge.folder, 'look.json'))
  assert.deepEqual(Object.keys(firstLook.images[0]), ['slot', 'markRead', 'glance', 'board', 'uses'])
  assert.doesNotMatch(JSON.stringify(firstLook), /Cut edge d1|study|rationale|Print 1/)
  assert.deepEqual(judge.packet.data.journeys, discovery.journeys)
  for (const board of judge.packet.data.boards) {
    assert.ok(fs.existsSync(board.before))
    assert.ok(fs.existsSync(board.after))
  }
  const same = curator()
  same.fidelity['brand-2'].subject = 'Edge'
  same.motifs['brand-1/brand-2'].encounter = 'reskin'
  assert.throws(() => studio.checkCommission(judge.packet, same, judge.folder), /same encounter/)
  assert.throws(() => judge.send(same), /same encounter/)
  const defect = curator()
  defect.fidelity['brand-1'].unresolved = ['Unreadable mark']
  assert.throws(() => judge.send(defect), /unresolved defects/)
  const invented = curator()
  invented.fidelity['brand-2'].grounded = false
  assert.throws(() => judge.send(invented), /drifting board/)
  const behind = curator()
  behind.fidelity['brand-1'].peers[0].result = 'behind'
  assert.throws(() => studio.checkCommission(judge.packet, behind, judge.folder), /comparison with d1/)
  assert.throws(() => judge.send(behind), /comparison with d1/)
  const ordinary = curator()
  Object.assign(ordinary.motifs['brand-1/brand-2'], {
    encounter: 'shared',
    verdict: 'convention',
    constraint: 'A familiar list of issues',
  })
  judge.send(ordinary)
  const state = session.load(run)
  assert.equal(state.stage, 'choice-kit')
  const sameTitle = structuredClone(state)
  for (const brand of Object.values(sameTitle.brands)) brand.name = 'Выкройки'
  const titles = require('../plugins/appforge/lib/brand-board').gallery(
    dir,
    sameTitle,
    path.join(dir, 'titles'),
  )
  assert.deepEqual(
    titles.options.map((t) => t.name),
    ['Выкройки (Edge)', 'Выкройки (Fold)'],
  )
  assert.equal(state.figmaPlan, undefined)
  const script = fs.readFileSync(session.figmaPlan(run, 'brand').scriptPath, 'utf8')
  assert.match(script, /createNodeFromSvg/)
  assert.doesNotMatch(script, /\.remove\(|scouting|subject-source/)
  assert.throws(
    () =>
      session.recordFigma(run, 'exampleKey', 'https://www.figma.com/design/otherKey/File', 'brand', '1:2'),
    /file key/,
  )
  assert.throws(
    () => session.recordFigma(run, 'exampleKey', 'https://www.figma.com/design/exampleKey/File', 'brand', ''),
    /node id/,
  )
  assert.throws(() => session.packet(run, 'kit-1'), /pending/)
  assert.throws(() => session.submit(run, 'select', 'auto'), /Wait for the user/)
  const review = path.join(dir, 'client')
  const pack = require('../plugins/appforge/lib/brand-gallery').portable(state, review)
  for (const file of [
    'portfolio/index.html',
    'portfolio/product.html',
    'portfolio/peer-1.png',
    'portfolio/peer-2.png',
    'A/receipt.json',
    'A/uses.png',
    'B/mark-read.png',
    'B/subject-source.png',
    'B/editable/mark.svg',
  ])
    assert.ok(fs.existsSync(path.join(review, file)), file)
  assert.ok(!fs.readFileSync(pack.index, 'utf8').includes(dir))
  assert.match(fs.readFileSync(pack.index, 'utf8'), /B\/signature\.png/)
  const peers = read(path.join(review, 'portfolio/mood-board.json')).peerTests
  assert.deepEqual(
    peers.map((t) => t.crop),
    ['peer-1.png', 'peer-2.png'],
  )
  assert.match(fs.readFileSync(pack.portfolio, 'utf8'), /Can the seam/)
  assert.match(fs.readFileSync(pack.productMap, 'utf8'), /Find a pattern/)
  for (const page of [pack.portfolio, pack.productMap]) {
    assert.match(fs.readFileSync(page, 'utf8'), /href="\.\.\/index\.html"/)
    assert.doesNotMatch(fs.readFileSync(page, 'utf8'), /file:\/\//)
  }
  assert.doesNotMatch(fs.readFileSync(state.portfolioIndex, 'utf8'), /href="\.\.\/index\.html"/)
  const out = path.join(dir, 'figma.html')
  const figma = await require('../plugins/appforge/lib/figma-board').assemble(state, 'A', out)
  assert.equal(figma.uploaded, false)
  assert.equal(figma.destinationVerified, false)
  assert.equal(figma.localRender.externalRequests, 0)
  assert.equal(figma.localRender.width, 1280)
  const html = fs.readFileSync(out, 'utf8')
  assert.match(html, /data:font\/ttf;base64/)
  assert.match(html, /data:image\/svg\+xml;base64/)
  assert.doesNotMatch(html, /<script|<aside|<link|data-trials/)
  if (stop) return
  const second = await require('../plugins/appforge/lib/figma-board').assemble(
    state,
    'A',
    path.join(dir, 'uses.html'),
    'uses',
  )
  assert.equal(second.localRender.height, 562)
  assert.equal(second.localRender.externalRequests, 0)
  assert.equal(second.localRender.pixelsOver12, 0)
  session.submit(run, 'select', 'B', 'Keep letters')
  assert.equal(session.load(run).discovery.journeys[0].mode, 'action')
  assert.deepEqual(session.load(run).pending, ['kit-2'])
  assert.deepEqual(
    session.figmaPlan(run, 'brand').images.map((x) => x.label),
    ['B'],
  )
  assert.throws(
    () =>
      require('../plugins/appforge/lib/figma-board').prepare(
        session.load(run),
        'A',
        path.join(dir, 'wrong.html'),
      ),
    /approved identity/,
  )
}

test(
  'independent artists, local research, explicit choice and fully exercised release',
  { skip: !localFonts },
  async (t) => {
    const setupResult = setup(t)
    await reachChoice(setupResult)
    await produce(setupResult)
  },
)

async function makeRuntime(folder, brand, revision = false) {
  const source = path.join(folder, 'product')
  fs.mkdirSync(source)
  for (const file of ['mark.svg', 'face.ttf', 'rights.txt'])
    fs.copyFileSync(path.join(brand.editable, file), path.join(source, file))
  const [ground, ink] = brand.palette
  const family = brand.textFamily
  const entry = 'index.html'
  const type = { family, weight: 400 }
  write(path.join(source, 'tokens.json'), {
    colors: { ground, ink, outline: ink },
    typography: { display: { ...type, size: 36 }, body: { ...type, size: 18 } },
  })
  fs.writeFileSync(path.join(source, 'tokens.css'), `:root{--ground:${ground};--ink:${ink}}`)
  fs.writeFileSync(
    path.join(source, entry),
    `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Выкройки</title><link rel="stylesheet" href="tokens.css"><style>
    @font-face{font-family:${family};src:url('face.ttf')}
    body{margin:0;padding:24px;color:var(--ink);background:var(--ground);font:18px/1.3 ${family}}
    h1{font-size:36px;font-weight:400}button{background:var(--ink);color:var(--ground);font:inherit;padding:12px}
    button:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
  </style><main><img alt="" width="68" height="68" src="mark.svg"><h1>Выкройки</h1>
   <button id="open" onclick="show(true)">Открыть</button>
   <button id="close" hidden onclick="show(false)">${revision ? 'В каталог' : 'Назад'}</button>
   <script>function show(opened){document.querySelector('h1').textContent=opened?'Платье':'Выкройки'
    document.querySelector('#open').hidden=opened;document.querySelector('#close').hidden=!opened}</script></main></html>`,
  )
  const report = await probe.run(
    source,
    {
      entry,
      widths: [1440, 390],
      steps: [
        {
          id: 'details',
          action: 'activate',
          selector: '#open',
          checks: [{ selector: 'h1', equals: 'Платье' }],
          journey: 'browse',
          result: 'success',
        },
        {
          id: 'list',
          action: 'activate',
          selector: '#close',
          checks: [{ selector: 'h1', equals: 'Выкройки' }],
          journey: 'browse',
          result: 'recovery',
        },
      ],
    },
    path.join(folder, 'probe'),
  )
  assert.deepEqual(report.errors, [])
  const check = await checks.run(source, entry, { mode: 'v3' })
  assert.equal(check.passed, true, JSON.stringify(check.blockingIssues))
  write(path.join(folder, 'check.json'), check)
  return {
    entry,
    inputs: [],
    screen: 'probe/view-2.png',
    mobile: 'probe/view-4.png',
    secondary: 'probe/view-1.png',
  }
}
async function produce({ dir, run, batch }) {
  const produceKit = batch()
  assert.throws(() => produceKit('kit-2', 'test-worker-3-brand-1'), /fresh independent/)
  const kit = produceKit('kit-2')
  assert.equal(kit.actor, 'test-worker-3-brand-2')
  const brand = kit.packet.data.approvedBrand
  assert.equal(brand.name, 'Print 2')
  assert.equal(kit.packet.data.userSteeringNotes, 'Keep letters')
  const { entry, inputs, screen, mobile, secondary } = await makeRuntime(kit.folder, brand)
  const kitReport = await checks.checkKitCanvas(path.join(kit.folder, 'product'), entry)
  write(path.join(kit.folder, 'kit.json'), kitReport)
  const common = { entry, inputs, thesis: 'Open', posture: 'Fold', mobile }
  kit.send({
    ...common,
    kitDir: 'product',
    desktop: screen,
    kitCheck: 'kit.json',
    fontsBundled: [{ family: brand.textFamily, role: 'body', source: 'rights.txt', scriptVerified: 'ru' }],
    mediaProof: { kind: 'vector-craft', summary: 'Mark', assets: ['mark.svg'] },
    elementInventory: ['Title', 'Text', 'Mark', 'Link'],
  })
  const copyProofs = (folder) => {
    for (const name of ['product', 'probe', 'check.json'])
      fs.cpSync(path.join(kit.folder, name), path.join(folder, name), { recursive: true })
  }
  const compose = batch()('compose')
  assert.equal(compose.actor, kit.actor)
  copyProofs(compose.folder)
  const engineeringCheck = 'check.json'
  const compositionNotes = {
    spatialSystem: 'Order',
    elementFidelity: 'Edge',
    mediaAndLight: 'Shade',
    typographyAndRhythm: 'Glyph',
    signatureInteraction: 'Turn',
  }
  const page = {
    ...common,
    composeDir: 'product',
    mobileSecondary: 'probe/view-3.png',
    screen,
    secondary,
    engineeringCheck,
    iterations: [{ round: 1, screen, critiqueAgainstRefs: 'Legible', upgradeApplied: 'Spacing' }],
    compositionNotes,
  }
  assert.throws(() => compose.send({ ...page, screen: mobile }), /desktop states/)
  assert.throws(
    () => compose.send({ ...page, iterations: [{ ...page.iterations[0], screen: secondary }] }),
    /last iteration/,
  )
  compose.send(page)
  const critic = batch()('critic')
  assert.ok(read(path.join(critic.folder, 'look.json')).images[0].screen)
  const review = {
    peers: peerResults(),
    leagueParity: 'matches-or-exceeds',
    kitFidelity: 'faithful',
    strongestReferenceGap: 'Counter',
    axes: {
      elementCraft: 'Cut',
      mediaAndLight: 'Shade',
      spatialComposition: 'Order',
      typographyAndRhythm: 'Spacing',
      interactiveVitality: 'Turn',
    },
    decision: 'pass',
    artDirectionFix: '',
  }
  assert.throws(() => critic.send({ ...review, kitFidelity: 'drifted' }), /revise/)
  assert.throws(() => critic.send({ ...review, leagueParity: 'close-with-gaps' }), /revise/)
  const gap = structuredClone(review)
  gap.peers[0].result = 'unverified'
  assert.throws(() => critic.send(gap), /comparison with d1/)
  critic.send(review)
  if (session.load(run).screenApproval) {
    assert.equal(session.load(run).stage, 'choice-screen')
    assert.throws(() => session.submit(run, 'select', 'auto'), /approve/)
    session.submit(run, 'select', 'approve')
    assert.equal(session.load(run).stage, 'design-ready')
    const design = path.join(dir, 'design')
    execFileSync(process.execPath, [cli, 'export-design', run, design])
    assert.ok(fs.existsSync(path.join(design, 'compose/index.html')))
    assert.equal(workflow.audit(session.load(run)).events.filter((e) => e.id === 'select').length, 2)
    return
  }
  assert.equal(session.load(run).stage, 'build')
  const builder = batch()('build')
  copyProofs(builder.folder)
  const polish = require('../plugins/appforge/lib/polish')
  const compare = async (folder, prior) => {
    const out = path.join(folder, 'refined')
    const first = prior || path.join(folder, 'first')
    const dir = path.join(folder, 'product')
    if (!prior) await polish.capture(dir, entry, first)
    const proof = await polish.capture(dir, entry, out, first)
    assert.equal(proof.views, 8)
    assert.equal(proof.comparison, true)
  }
  await compare(builder.folder)
  const product = {
    source: 'product',
    entry,
    inputs,
    proofs: ['probe/report.json'],
    feedback: {
      screen: 'details',
      mode: 'instant',
      effect: 'Display the pattern and focus return without delay',
    },
    engineeringCheck: 'refined/check.json',
    summary: 'Book',
    run: 'Open index.html',
    limitations: [],
  }
  const index = path.join(builder.folder, 'product/index.html')
  const original = fs.readFileSync(index, 'utf8')
  fs.appendFileSync(index, ' ')
  assert.throws(() => builder.send(product), /current studio-check/)
  fs.writeFileSync(index, original)
  assert.throws(
    () => studio.checkCommission(builder.packet, { ...product, engineeringCheck }, builder.folder),
    /before and after/,
  )
  const shot = path.join(builder.folder, 'refined/before-430.png')
  const untampered = fs.readFileSync(shot)
  fs.appendFileSync(shot, 'changed')
  assert.throws(() => studio.checkCommission(builder.packet, product, builder.folder), /Restore the captured/)
  fs.writeFileSync(shot, untampered)
  const preflight = studio.checkCommission(builder.packet, product, builder.folder)
  assert.equal(preflight.destinations, 2)
  builder.send(product)
  const accepted = {
    verdict: 'accept',
    checked: ['details', 'list'],
    findings: [],
    fixes: [],
    fidelitySummary: 'Fold retained',
    challenge: 'Offline restart',
  }
  const firstReview = batch()
  const art = firstReview('art')
  assert.deepEqual(art.packet.data.build.polish.widths, [320, 375, 390, 430, 768, 1024, 1440, 1920])
  assert.ok(fs.existsSync(art.packet.data.build.polish.index))
  const artReview = { ...accepted, peers: peerResults() }
  assert.throws(() => art.send({ ...artReview, peers: gap.peers }), /comparison with d1/)
  assert.throws(() => art.send({ ...artReview, checked: ['list'] }), /every planned view/)
  art.send(artReview)
  firstReview('technical').send({
    ...accepted,
    verdict: 'revise',
    findings: ['Ambiguous destination'],
    fixes: ['Name the return destination'],
  })
  const retry = batch()('build')
  assert.equal(retry.actor, builder.actor)
  assert.deepEqual(retry.packet.data.repairs.technical, ['Name the return destination'])
  copyProofs(retry.folder)
  assert.throws(() => retry.send(product), /reviewers/)
  for (const name of ['product', 'probe']) fs.rmSync(path.join(retry.folder, name), { recursive: true })
  await makeRuntime(retry.folder, brand, true)
  await compare(retry.folder, path.join(builder.folder, 'refined'))
  retry.send(product)
  const secondReview = batch()
  secondReview('technical').send({
    ...accepted,
    checked: [],
    verdict: 'blocked',
    challenge: 'Could not open target',
    findings: ['Access expired'],
    fixes: ['Restore access'],
  })
  secondReview('art').send(artReview)
  assert.equal(session.load(run).stage, 'blocked')
  assert.throws(() => session.submit(run, 'retry', ''), /what changed/)
  session.submit(run, 'retry', 'Access restored')
  const finalReview = batch()
  const technical = finalReview('technical')
  assert.equal(technical.packet.data.accessUpdate, 'Access restored')
  technical.send(accepted)
  finalReview('art').send(artReview)
  const audit = workflow.audit(session.load(run))
  assert.equal(audit.done, true)
  assert.deepEqual(
    audit.comparisons.map((t) => t.sourceId),
    ['d1', 'd2'],
  )
  assert.ok(audit.comparisons.every((t) => t.release && t.board && t.screen))
  const held = session.load(run)
  const proof = path.join(path.dirname(held.portfolioIndex), 'peer-1.png')
  const originalProof = fs.readFileSync(proof)
  fs.appendFileSync(proof, 'changed')
  assert.throws(() => workflow.audit(held), /Restore the reviewed evidence/)
  fs.writeFileSync(proof, originalProof)
  assert.equal(audit.events.find((e) => e.id === 'retry').reason, 'Access restored')
  assert.equal(audit.events.filter((e) => e.id === 'select').length, 1)
  const out = path.join(dir, 'delivery')
  const result = JSON.parse(execFileSync(process.execPath, [cli, 'export', run, out], { encoding: 'utf8' }))
  assert.match(fs.readFileSync(result.entry, 'utf8'), /В каталог/)
  assert.match(fs.readFileSync(result.review.coverage, 'utf8'), /polish\/index\.html/)
  assert.ok(fs.existsSync(path.join(path.dirname(result.review.coverage), 'polish/view-375.png')))
  assert.ok(!fs.existsSync(path.join(path.dirname(result.entry), 'polish')))
  for (const key of [
    'portfolio',
    'decisions',
    'productMap',
    'coverage',
    'identity',
    'identityGuide',
    'report',
  ])
    assert.ok(fs.existsSync(result.review[key]), key)
  assert.match(fs.readFileSync(result.review.portfolio, 'utf8'), /\.\.\/coverage\/index.html/)
  assert.equal(read(result.review.identityGuide).name, 'Print 2')
  assert.ok(
    read(result.review.report).comparisons.every((c) =>
      fs.existsSync(path.join(path.dirname(result.review.report), c.crop)),
    ),
  )
  assert.match(fs.readFileSync(result.review.decisions, 'utf8'), /Айдентика и ключевой экран/)
  assert.equal(fs.existsSync(path.join(out, 'portfolio')), false)
  assert.equal(fs.existsSync(path.join(out, 'identity')), false)
  assert.ok(!fs.readFileSync(result.review.portfolio, 'utf8').includes(dir))
  const published = await probe.run(
    out,
    read(path.join(retry.folder, 'probe/report.json')).plan,
    path.join(dir, 'verified'),
  )
  assert.deepEqual(published.errors, [])
}
test(
  'a separate key screen decision occurs only when requested, including design-only delivery',
  { skip: !localFonts },
  async (t) => {
    const result = setup(t, { ...compact, scope: 'design', screenApproval: true })
    await reachChoice(result)
    await produce(result)
  },
)

test(
  'targeted palette revision reuses the portfolio, keeps the other sheet and requires fresh review',
  { skip: !localFonts },
  async (t) => {
    const result = setup(t)
    const { run, batch } = result
    await reachChoice(result, true)
    const start = session.load(run)
    session.submit(run, 'revise', 'A', 'Take a warmer ink', '--research')
    assert.equal(session.load(run).stage, 'research')
    assert.throws(() => session.submit(run, 'select', 'B'), /Unexpected/)
    const scout = batch()('research')
    const visit = scout.packet.data.revisit
    assert.deepEqual(visit.slots, ['brand-1'])
    const direction = structuredClone(visit.prior.directions[0])
    const newWork = {
      ...visit.prior.scouting[4],
      id: 'print',
      title: 'New print',
      creator: 'Printer',
      image: 'warmer.png',
      url: 'https://dribbble.com/shots/123458-Warmer',
      observation: 'Two ink tones',
      transfer: 'Cascade',
    }
    const file = PNG.sync.read(fs.readFileSync(visit.prior.scouting[4].image))
    for (let i = 0; i < file.data.length; i += 4)
      if (file.data[i] === 21) file.data.writeUInt32BE(0x9a310aff, i)
    fs.writeFileSync(path.join(scout.folder, newWork.image), PNG.sync.write(file))
    direction.leadIds = ['print', 'd1', 'a1']
    direction.study.sourceId = 'print'
    direction.style.colors[1].applied = '#42241D'
    const response = { additions: [newWork], directions: { 'brand-1': direction } }
    assert.throws(() => scout.send({ ...response, dropIds: ['d1'] }), /preserve the two direct/i)
    assert.throws(() => scout.send({ ...response, dropIds: ['a2'] }), /unchanged/)
    assert.equal(studio.checkCommission(scout.packet, response, scout.folder).stats.total, 7)
    scout.send(response)
    const updated = session.load(run)
    assert.deepEqual(updated.pending, ['brand-1'])
    assert.equal(updated.brands['brand-2'].digest, start.brands['brand-2'].digest)
    const artist = batch()('brand-1')
    assert.equal(artist.packet.data.feedback, 'Take a warmer ink')
    assert.match(artist.task.data.brief, /Take a warmer ink/)
    assert.deepEqual(session.load(run).designNotes, { 'brand-1': ['Take a warmer ink'] })
    assert.equal(artist.packet.data.styleTarget.source, 'd1')
    assert.ok(artist.packet.data.styleTarget.colors.some((c) => c.value === '#42241D'))
    const revised = await sheet(artist, 1)
    assert.throws(() => artist.send(revised), /assigned evidence/)
    revised.decisions.composition.sourceId = 'print'
    artist.send(revised)
    assert.equal(session.load(run).stage, 'curator')
    const revision = batch()('curator')
    assert.deepEqual(revision.task.data.recheck, {
      'brand-1': {
        request: 'Take a warmer ink',
        before: start.brands['brand-1'].board,
        beforeUses: start.brands['brand-1'].uses,
        beforeTrials: start.brands['brand-1'].trials,
      },
    })
    assert.doesNotMatch(JSON.stringify(read(path.join(revision.folder, 'look.json'))), /warmer ink/)
    revision.send(curator())
    const gate = session.load(run)
    assert.equal(gate.brandChecks, undefined)
    assert.equal(gate.stage, 'choice-kit')
    assert.equal(gate.brands['brand-2'].digest, start.brands['brand-2'].digest)
    assert.notEqual(gate.brands['brand-1'].digest, start.brands['brand-1'].digest)
    session.submit(run, 'revise', 'B', 'Shorten the caption')
    assert.deepEqual(session.load(run).pending, ['brand-2'])
  },
)

test(
  'a supplied logo survives a moved source and an author cannot replace it',
  { skip: !localFonts },
  async (t) => {
    const assets = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-fixed-'))
    t.after(() => fs.rmSync(assets, { recursive: true, force: true }))
    const markFile = path.join(assets, 'device.svg')
    const supplied =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><path d="M2 5 L55 28 L15 58z" fill="#151515"/></svg>'
    fs.writeFileSync(markFile, supplied)
    const { run, batch } = setup(t, { ...compact, markFile })
    fs.renameSync(markFile, path.join(assets, 'moved.svg'))
    const editor = batch()('discover')
    assert.equal(fs.readFileSync(editor.packet.data.brandMark.file, 'utf8'), supplied)
    editor.send(discovery)
    const scout = batch()('research')
    scout.send(research(scout.folder))
    const artist = batch()('brand-1')
    const response = await sheet(artist, 1)
    assert.throws(() => artist.send({ ...response, mark: null }), /Missing usable mark/)
    const original = path.join(artist.folder, response.editable, response.mark)
    assert.equal(fs.readFileSync(original, 'utf8'), supplied)
    fs.appendFileSync(original, '<!-- changed -->')
    assert.throws(() => artist.send(response), /supplied mark/)
    fs.writeFileSync(original, supplied)
    artist.send(response)
    const s = session.load(run)
    assert.equal(s.brands['brand-1'].markHash, s.brandMark.digest)
  },
)

test(
  'three new web proposals carry the same researched content through choice and portable review',
  { skip: !localFonts },
  async (t) => {
    const { run, batch, dir } = setup(t, {})
    batch()('discover').send(discovery)
    const researchWork = batch()('research')
    const f = research(researchWork.folder)
    f.signal.decision = 'use'
    const range = researchWork.task.data.range
    assert.equal(new Set(range).size, 3)
    f.extension.journeys.push({
      id: 'resume',
      goal: 'Continue reading',
      mode: 'reading',
      success: 'Read the last page',
      recovery: 'Return to all books',
    })
    f.extension.inventory.push({
      id: 'saved',
      title: 'Saved patterns',
      journeys: ['resume'],
      entry: 'Visit the bookshelf',
      kind: 'section',
      content: 'Open the previous pattern',
      outcome: 'See the last pattern',
    })
    f.directions.forEach((v, i) => (v.study.sourceId = 'd' + (i + 1)))
    const third = structuredClone(f.directions[0])
    third.study.emphasis = 'Start with a full sleeve and turn it'
    f.directions.push(third)
    f.peerTests.forEach((t, i) => {
      const image = t.sourceId + '-below.png'
      const im = PNG.sync.read(fs.readFileSync(path.join(researchWork.folder, t.sourceId + '.png')))
      im.data.fill(91 + i, 0, 320 * 10 * 4)
      fs.writeFileSync(path.join(researchWork.folder, image), PNG.sync.write(im))
      t.beyond = {
        image,
        target: i ? 'saved' : 'details',
        observed: i ? 'Reading shelf' : 'Sleeve guides',
        question: i ? 'Where did I stop?' : 'How do sleeves fit?',
        content: i ? 'Recent issues' : 'Measure against a chart',
      }
    })
    const reject = (change, reason) => {
      const bad = structuredClone(f)
      change(bad)
      assert.throws(() => researchWork.send(bad), reason)
    }
    reject((d) => delete d.signal.collection, /collection/)
    reject((d) => {
      d.signal.collection.frames[0].rect = d.signal.collection.frames[1].rect
    }, /separate readable/)
    reject((d) => {
      d.signal.collection.sourceId = 'd1'
    }, /visual collection post/)
    reject((d) => {
      d.directions[2].leadIds = ['d1', 'a1']
    }, /bold study/)
    reject((d) => delete d.peerTests[1].beyond, /beyond/)
    reject((d) => {
      d.peerTests[1].beyond.image = d.peerTests[0].inside.image
    }, /beyond state/)
    reject((d) => {
      d.peerTests[1].beyond.target = 'details'
    }, /distinct useful/)
    reject((d) => {
      d.peerTests[1].beyond.target = 'ghost'
    }, /Unknown destination/)
    const output = studio.checkCommission(
      researchWork.packet,
      f,
      researchWork.folder,
      path.join(dir, 'captures'),
    )
    assert.ok([...output.beyond, ...output.styleFrames].every((file) => fs.statSync(file).size > 0))
    assert.equal(f.signal.collection.frames[0].crop, undefined)
    researchWork.send(f)
    assert.deepEqual(session.load(run).pending, ['brand-1', 'brand-2', 'brand-3'])
    const artists = batch()
    for (let n = 1; n <= 3; n++) {
      const work = artists('brand-' + n)
      assert.equal(work.task.data.approach, range[n - 1])
      assert.equal(work.task.data.shared, f.extension.shared)
      assert.deepEqual(work.task.data.otherGoals, ['Continue reading'])
      assert.deepEqual(work.task.data.productContext.baseline.sections, ['details', 'saved'])
      assert.ok(work.task.data.peerTests.every((p) => fs.existsSync(p.beyond.image)))
      assert.ok(fs.existsSync(work.task.data.signal.collection.image))
      assert.equal(!!work.task.data.signal.trial, n === 3)
      const sample = await sheet(work, n)
      work.send(sample)
    }
    const critique = batch()('curator')
    const answer = curator()
    answer.recommended = 'brand-3'
    answer.observations['brand-3'] = 'Sleeve'
    answer.fidelity['brand-3'] = { ...answer.fidelity['brand-1'], subject: 'Sleeve' }
    for (const key of ['brand-1/brand-3', 'brand-2/brand-3'])
      answer.motifs[key] = { ...answer.motifs['brand-1/brand-2'] }
    for (const [i, v] of Object.values(answer.fidelity).entries()) {
      v.visit = {
        desktop: 'I can read the fitted shape',
        phone: 'The reading shelf fits the narrow view',
        result: 'meets',
      }
      v.continuation = {
        details: 'I see a sleeve measurement in issue ' + (i + 1),
        saved: 'The last pattern is shown below that',
      }
    }
    const echoed = structuredClone(answer)
    echoed.fidelity['brand-2'].continuation.saved = f.peerTests[1].beyond.content
    assert.throws(() => critique.send(echoed), /actually found/)
    critique.send(answer)
    const state = session.load(run)
    assert.equal(state.stage, 'choice-kit')
    const dest = path.join(dir, 'show')
    const kit = require('../plugins/appforge/lib/brand-gallery').portable(state, dest)
    assert.equal(kit.boards, 3)
    const local = read(path.join(dest, 'portfolio/mood-board.json'))
    for (const file of [
      ...local.signal.collection.frames.map((r) => r.crop),
      ...local.peerTests.map((r) => r.beyond.image),
    ]) {
      assert.ok(!path.isAbsolute(file) && fs.existsSync(path.join(dest, 'portfolio', file)))
    }
    for (const slot of ['A', 'B', 'C'])
      for (const width of [1280, 390])
        for (const i of [1, 2])
          assert.ok(fs.existsSync(path.join(dest, slot, 'visit-' + width + '-' + i + '.png')))
    const gallery = fs.readFileSync(kit.index, 'utf8')
    assert.match(gallery, /C\/visit-390-2.png/)
    assert.match(gallery, /portfolio\/index\.html#collection/)
    const post = fs.readFileSync(kit.portfolio, 'utf8')
    assert.match(post, /id="collection"/)
    assert.match(post, /\.\.\/C\/trials\.png/)
    assert.doesNotMatch(gallery, /file:\/\//)
    const browser = await probe.launch()
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
      await page.goto(require('node:url').pathToFileURL(kit.index).href)
      await page.locator('#C h2').evaluate((el) => {
        el.textContent = 'A study with a long name that wraps on a laptop'
      })
      const row = await page
        .locator('#compare>article>.sheet img')
        .evaluateAll((imgs) => imgs.map((i) => i.getBoundingClientRect().top))
      assert.equal(row.length, 3)
      assert.equal(new Set(row).size, 1)
    } finally {
      await browser.close()
    }
    session.submit(run, 'select', 'C')
    assert.equal(session.load(run).selectedKitId, 'kit-3')
    assert.equal(session.packet(run, 'kit-3').data.peerTests[1].beyond.target, 'saved')
  },
)
