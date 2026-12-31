const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL, fileURLToPath } = require('node:url')
const { PNG } = require('pngjs')
const { files, hash, write } = require('../plugins/appforge/lib/files')
const probe = require('../plugins/appforge/lib/probe')
const { verify } = require('../plugins/appforge/lib/release-proof')

function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-proof-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const source = path.join(dir, 'product')
  const folder = path.join(dir, 'run')
  const dest = path.join(dir, 'archive')
  const file = path.join(folder, 'report.json')
  fs.mkdirSync(source)
  const submit =
    (discovery, entry, game) =>
    (proofs = [file]) =>
      verify({ discovery, game, source, entry, proofs, dest })
  const rejects = (report, check) => (change, expected) => {
    const invalid = structuredClone(report)
    change(invalid)
    write(file, invalid)
    assert.throws(() => check(), expected)
    assert(!fs.existsSync(dest))
  }
  return { dir, source, folder, dest, file, submit, rejects }
}

test('real browser probe covers each destination, outcome and return, with an offline mobile review', async (t) => {
  const { dir, source, folder, dest, file, submit, rejects } = workspace(t)
  const discovery = {
    medium: 'web',
    purpose: 'Выбрать лот <script>throw 1</script>',
    inventory: [
      { id: 'list', title: 'Выбор', outcome: 'Выделен седьмой лот', journeys: ['inspect'] },
      { id: 'details', title: 'Описание', outcome: 'Видна страна', journeys: ['inspect'] },
    ],
    journeys: [{ id: 'inspect', goal: 'Проверить страну', success: 'Эфиопия', recovery: 'Назад к списку' }],
  }
  const check = submit(discovery, 'index.html')
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <h1>Лоты</h1><button id="open" onclick="choose(true)">Лот 7</button>
  <button id="back" hidden onclick="choose(false)">К списку</button>
  <output id="lots"></output>
  <script>function choose(detail) {
    document.querySelector('#open').hidden=detail
    document.querySelector('#back').hidden=!detail
    document.querySelector('h1').textContent=detail?'Эфиопия':'Лоты'
    document.querySelector('output').textContent=detail?'Выбран':'Лот 7'
    document.querySelector('output').setAttribute('data-selected','7')
  }</script>`
  fs.writeFileSync(path.join(source, 'index.html'), html)
  const plan = {
    entry: 'index.html',
    widths: [1440, 390],
    steps: [
      {
        id: 'details',
        action: 'activate',
        selector: '#open',
        checks: [{ selector: 'h1', equals: 'Эфиопия' }],
        journey: 'inspect',
        result: 'success',
      },
      {
        id: 'list',
        action: 'activate',
        selector: '#back',
        checks: [
          { selector: 'h1', equals: 'Лоты' },
          { selector: '#lots', attribute: 'data-selected', equals: '7' },
        ],
        journey: 'inspect',
        result: 'recovery',
      },
    ],
  }
  const browser = await probe.launch()
  t.after(() => browser.close())
  const report = await probe.run(source, plan, folder, { browser })
  assert.deepEqual(report.errors, [])
  const invalid = rejects(report, check)
  invalid((r) => {
    r.states[0].visibleAssertions[0] = false
  }, /specific visible/)
  invalid((r) => {
    r.source = 'old'
  }, /stale/)
  invalid((r) => {
    r.plan.entry = 'other.html'
  }, /entry/)
  invalid((r) => {
    r.states[0].boxes[0].clipped = true
  }, /clipped/)
  invalid((r) => {
    r.states[0].parts = []
  }, /geometry/)
  invalid((r) => {
    r.states.splice(1, 1)
  }, /plan and captures/)
  invalid((r) => {
    r.plan.steps[0].checks = []
  }, /plan and captures/)
  invalid((r) => {
    r.plan.steps[0].journey = 'other'
  }, /unrelated journey/)
  invalid((r) => {
    delete r.plan.steps[1].action
  }, /return action/)
  invalid((r) => {
    delete r.plan.steps[0].action
  }, /task input/)
  invalid((r) => {
    r.plan.steps[1].action = 'scroll'
  }, /task input/)
  invalid((r) => {
    const same = r.plan.steps[0].checks
    r.plan.steps[1].checks = same
    for (const v of r.states.filter((row) => row.id === 'list')) {
      v.assertions = same
      v.visibleAssertions = [true]
    }
  }, /different visible outcome/)
  invalid((r) => {
    r.plan.steps[1].action = 'noop'
  }, /supported probe action/)
  invalid((r) => {
    delete r.plan.steps[1].journey
    delete r.plan.steps[1].result
  }, /Missing desktop recovery/)
  for (const tests of [
    [{ selector: 'body', equals: '...' }],
    [{ selector: 'html > body', equals: '...' }],
    [{ selector: '#lots', hidden: true, equals: '7' }],
    [],
  ]) {
    invalid((r) => {
      r.plan.steps[1].checks = tests
      for (const v of r.states.filter((row) => row.id === 'list')) v.assertions = tests
    }, /specific visible/)
  }
  invalid((r) => {
    const [a, b] = r.states
    b.file = a.file
    b.digest = a.digest
    b.partsDigest = hash(JSON.stringify([b.digest, b.parts]))
  }, /Reused capture/)
  invalid((r) => {
    r.states[0].file = r.states[1].file
  }, /Capture changed/)
  invalid((r) => {
    r.states[0].file = '../product/index.html.png'
  }, /escapes root/)
  const separate = plan.widths.map((width) => {
    const p = path.join(folder, width + '.json')
    write(p, {
      ...report,
      plan: { ...plan, widths: [width] },
      states: report.states.filter((s) => s.width === width),
    })
    return p
  })
  assert.throws(() => check([separate[0]]), /Missing phone evidence/)
  write(file, report)
  fs.writeFileSync(path.join(folder, 'other-private-file.txt'), 'unrelated')
  const proof = check(separate)
  assert.equal(proof.reports.length, 2)
  assert.equal(proof.journeys[0].success.phone, proof.items[1].phone)
  assert.equal(proof.journeys[0].recovery.desktop, proof.items[0].desktop)
  assert(!Object.keys(files(dest)).some((k) => k.includes('other-private-file')))
  assert(!fs.readFileSync(proof.index, 'utf8').includes(dir))
  const copy = path.join(dir, 'Копия')
  fs.cpSync(dest, copy, { recursive: true })
  fs.rmSync(dest, { recursive: true })
  fs.rmSync(folder, { recursive: true })
  const page = await browser.newPage()
  await page.goto(pathToFileURL(path.join(copy, 'index.html')).href)
  assert.equal(await page.locator('html').getAttribute('lang'), 'ru')
  assert.equal(await page.locator('script').count(), 0)
  for (const href of await page.locator('a').evaluateAll((els) => els.map((el) => el.href)))
    assert(fs.existsSync(fileURLToPath(href)))
  for (const width of [320, 1366]) {
    await page.setViewportSize({ width, height: 900 })
    await page.locator('img').evaluateAll((imgs) =>
      Promise.all(
        imgs.map((im) => {
          im.loading = 'eager'
          return im.decode()
        }),
      ),
    )
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
})

test('reading can prove sections together on return, while tasks still require interaction', async (t) => {
  const { source, folder, file, submit, rejects } = workspace(t)
  const entry = 'index.html'
  fs.writeFileSync(
    path.join(source, entry),
    `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>body{margin:1rem;background:white;color:#111;font:18px/1.6 serif} article{min-height:145vh}
    nav a{margin-right:1em} a{color:#111} main{max-width:38em;margin:auto}</style>
    <header><nav><a href="#letter">Письмо</a><a href="#note">Сноска</a></nav></header>
    <main><article><h1 id="letter">Письмо</h1>
    <section id="date">16 января</section><section id="text">Холодные дни.</section></article>
    <aside><h2 id="note">Разночтение</h2><p>В рукописи — «ясные».</p></aside></main></html>`,
  )
  const plan = {
    entry,
    widths: [1440, 390],
    steps: [
      {
        id: 'note',
        action: 'scroll',
        selector: '#note',
        checks: [{ selector: '#note', equals: 'Разночтение' }],
        journey: 'read',
        result: 'success',
      },
      {
        id: 'letter',
        action: 'scroll',
        selector: '#letter',
        checks: [
          { selector: '#letter', equals: 'Письмо' },
          { selector: '#date', equals: '16 января' },
          { selector: '#text', equals: 'Холодные дни.' },
        ],
        also: { date: 1, text: 2 },
        journey: 'read',
        result: 'recovery',
      },
    ],
  }
  const report = await probe.run(source, plan, folder)
  assert.deepEqual(report.errors, [])
  const discovery = {
    medium: 'web',
    purpose: 'Чтение',
    inventory: ['note', 'letter', 'date', 'text'].map((id) => ({
      id,
      kind: 'section',
      title: id,
      journeys: ['read'],
      outcome: id,
    })),
    journeys: [{ id: 'read', goal: 'Сверка', success: 'Сноска', recovery: 'Текст' }],
  }
  const check = submit(discovery, entry)
  assert.throws(() => check(), /task input/)
  discovery.journeys[0].mode = 'reading'
  for (const patch of [{ kind: 'screen' }, { journeys: ['unrelated'] }]) {
    const changed = structuredClone(discovery)
    Object.assign(changed.inventory[2], patch)
    assert.throws(submit(changed, entry), /distinct sections/)
  }
  const invalid = rejects(report, check)
  invalid((r) => {
    delete r.plan.steps[1].also
  }, /Missing desktop evidence for date/)
  for (const also of [null, [], 'date']) {
    invalid((r) => {
      r.plan.steps[1].also = also
    }, /one browser viewport/)
  }
  for (const also of [{ other: 1 }, { letter: 1 }]) {
    invalid((r) => {
      r.plan.steps[1].also = also
    }, /distinct sections/)
  }
  for (const index of [1, 3, -1, '2', 1.5]) {
    invalid((r) => {
      r.plan.steps[1].also.text = index
    }, /distinct visible/)
  }
  invalid((r) => {
    r.states[3].visibleAssertions[1] = false
  }, /distinct visible/)
  invalid((r) => {
    r.states[1].visibleAssertions[0] = false
  }, /separate visible/)
  for (const [index, replacement, expected] of [
    [2, { selector: ' #date ', equals: '16 января' }, /distinct visible/],
    [0, { selector: '#text', equals: 'Холодные дни.' }, /separate visible/],
    [2, { selector: '#text' }, /distinct visible/],
  ]) {
    invalid((r) => {
      const { id, checks } = r.plan.steps[1]
      checks[index] = replacement
      for (const row of r.states) if (row.id === id) row.assertions = checks
    }, expected)
  }
  invalid((r) => {
    r.plan.steps[1].fullPage = r.states[1].fullPage = true
  }, /one browser viewport/)
  invalid((r) => {
    delete r.plan.steps[1].journey
    delete r.plan.steps[1].result
  }, /Missing desktop recovery/)
  invalid((r) => {
    const { id, checks } = r.plan.steps[1]
    r.plan.steps.push({ id, checks, also: { date: 1 } })
    r.states.splice(2, 0, r.states[1])
    r.states.push(r.states.at(-1))
  }, /Reused capture/)
  write(file, report)
  const verified = check()
  assert.equal(verified.journeys[0].success.desktop, verified.items[0].desktop)
  assert.equal(verified.journeys[0].recovery.phone, verified.items[1].phone)
  for (const section of verified.items.slice(2)) {
    assert.equal(section.desktop, verified.items[1].desktop)
    assert.equal(section.phone, verified.items[1].phone)
  }
  const studio = await require('../plugins/appforge/lib/studio-check').run(source, entry, {
    mode: 'v3',
    requireWebfont: false,
  })
  assert.equal(studio.passed, true, JSON.stringify(studio.blockingIssues))
  assert.ok(studio.advisoryIssues.some((i) => i.code === 'inspect-underlined-chrome'))
})

test('native inventory needs an engine runner, every distinct level, touch outcomes and bound PNGs', (t) => {
  const { source, folder, file, submit, rejects } = workspace(t)
  const discovery = {
    medium: 'game',
    purpose: 'Cross the harbor',
    gameSpec: { engine: 'Godot', runtime: 'engine' },
    inventory: ['menu', 'jetty', 'quay'].map((id) => ({
      id,
      title: id,
      kind: id === 'menu' ? 'screen' : 'level',
      outcome: 'Visible ' + id,
      journeys: ['cross'],
    })),
    journeys: [{ id: 'cross', goal: 'Reach the quay', success: 'Docked', recovery: 'Restart on the jetty' }],
  }
  const check = submit(discovery, 'project.godot', { engine: 'Godot', mobile: true })
  fs.mkdirSync(folder)
  fs.writeFileSync(path.join(source, 'project.godot'), '[application]\nrun/main_scene="res://main.tscn"')
  fs.writeFileSync(path.join(source, 'main.tscn'), '[gd_scene format=3]\n[node name="Main" type="Node"]')
  const report = {
    kind: 'engine',
    engine: 'Godot',
    version: '4',
    entry: 'project.godot',
    source: hash(JSON.stringify(files(source))),
    passed: true,
    errors: [],
    runnerLog: 'log.txt',
    testSource: 'checks.gd',
    states: discovery.inventory.map(({ id, outcome }, index) => {
      const im = new PNG({ width: 160, height: 90 })
      im.data.fill(255)
      im.data.fill(index * 38, 0, 160 * 4 * 20)
      const bytes = PNG.sync.write(im)
      const file = id + '.png'
      fs.writeFileSync(path.join(folder, file), bytes)
      return {
        id,
        file,
        width: 160,
        height: 90,
        digest: hash(bytes),
        input: index ? 'touch' : 'start',
        assertions: [outcome],
        ...(index ? { journey: 'cross', result: index === 1 ? 'recovery' : 'success' } : {}),
      }
    }),
  }
  // Fixture for the import contract only. The validator must not execute a submitted game or test.
  fs.writeFileSync(path.join(folder, report.testSource), 'func test_state(id):\n  print("PASS ",id)')
  const log = report.states.map((r) => 'PASS ' + r.id).join('\n')
  fs.writeFileSync(path.join(folder, report.runnerLog), log)
  const invalid = rejects(report, check)
  invalid((r) => {
    r.kind = 'runtime'
  }, /Wrong runtime/)
  invalid((r) => {
    r.entry = 'index.html'
  }, /entry/)
  invalid((r) => {
    r.engine = 'Unity'
  }, /actual engine/)
  invalid((r) => {
    r.states.pop()
  }, /Missing engine evidence for quay/)
  invalid((r) => {
    r.states[1].input = 'keyboard'
  }, /touch/)
  invalid((r) => {
    r.states[2].width++
  }, /dimensions/)
  invalid((r) => {
    r.states[0].assertions = ['ok']
  }, /asserted engine input/)
  invalid((r) => {
    delete r.testSource
  }, /log and test source/)
  invalid((r) => {
    r.states[1].file = r.states[0].file
  }, /Capture changed/)
  invalid((r) => {
    r.states[1].file = r.states[0].file
    r.states[1].digest = r.states[0].digest
  }, /Reused capture/)
  fs.writeFileSync(path.join(folder, report.runnerLog), 'PASS menu')
  write(file, report)
  assert.throws(() => check(), /PASS log line for jetty/)
  fs.writeFileSync(path.join(folder, report.runnerLog), log)
  fs.renameSync(path.join(source, 'main.tscn'), path.join(source, 'other.tscn'))
  assert.throws(() => check(), /main scene file/)
  fs.renameSync(path.join(source, 'other.tscn'), path.join(source, 'main.tscn'))
  const proof = check()
  assert.equal(proof.items.length, 3)
  assert.equal(proof.journeys[0].success.engine, proof.items[2].engine)
  assert.equal(proof.journeys[0].recovery.engine, proof.items[1].engine)
  assert(fs.existsSync(path.join(path.dirname(proof.reports[0]), report.testSource)))
})

test('long tasks do not collapse into one centre dialog, a requested dialog and a single interruption remain valid', async (t) => {
  const { source, folder, dest, file } = workspace(t)
  const discovery = {
    medium: 'web',
    visualEvidence: 'open',
    purpose: 'Pickup',
    inventory: ['item', 'bag', 'done'].map((id) => ({
      id,
      title: id,
      kind: 'state',
      outcome: 'State ' + id,
      journeys: ['buy'],
    })),
    journeys: [{ id: 'buy', goal: 'Order', success: 'Review', recovery: 'Return', mode: 'action' }],
  }
  const html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><h1>Menu</h1>
   <button onclick="box.showModal()" id="open">Coffee</button>
   <dialog id="box"><h2 id="name">Item</h2><button id="next" onclick="document.querySelector('h2').textContent=this.textContent;this.textContent='Review'">Bag</button>
    <button id="close" onclick="box.close()">Return</button></dialog>`
  fs.writeFileSync(path.join(source, 'index.html'), html)
  const browser = await probe.launch()
  t.after(() => browser.close())
  const steps = [
    ['item', '#open', 'Item'],
    ['bag', '#next', 'Bag'],
    ['done', '#next', 'Review', 'success'],
    ['return', '#close', 'Menu', 'recovery'],
  ].map(([id, selector, equals, result]) => ({
    id,
    action: 'activate',
    selector,
    checks: [{ selector: id === 'return' ? 'h1' : 'h2', equals }],
    ...(result ? { journey: 'buy', result } : {}),
  }))
  const report = await probe.run(source, { widths: [1440, 390], steps }, folder, { browser })
  assert.deepEqual(report.errors, [])
  assert.equal(report.states[0].presentation.overlay.centre, true)
  assert.equal(report.states[3].presentation.overlay, undefined)
  const check = (brief, mode = 'instant') =>
    verify({
      source,
      discovery,
      entry: 'index.html',
      dest,
      brief,
      proofs: [file],
      feedback: { mode, screen: 'bag', effect: 'Quantity responds instantly' },
    })
  assert.throws(() => check('no modals'), /Edit visible/)
  assert.throws(() => check('Pickup'), /Centred dialogs/)
  assert.throws(() => check('use modals', 'motion'), /motion:true/)
  assert.equal(check('use modals').items.length, 3)
  const page = await browser.newPage()
  await page.setContent(
    '<style>aside {position:fixed;inset:0 0 0 auto;width:240px}</style><aside role="dialog" aria-modal="true">Help</aside>',
  )
  const info = await require('../plugins/appforge/lib/design-review').product(page)
  assert.equal(info.overlay.centre, false)
  assert.ok(!info.issues.some((f) => f.code === 'inspect-task-dialog'))
  await page.setContent(
    '<style>.overlay{position:fixed;inset:0;display:grid;place-items:center}</style><div class="overlay"><div><h2>Checkout</h2><button>Continue</button></div></div>',
  )
  const review = require('../plugins/appforge/lib/design-review')
  assert.deepEqual((await review.product(page)).overlay, { centre: true, title: 'Checkout' })
  assert.equal(review.preference('inspect-task-dialog', 'типичных модельных окон не должно быть'), false)
  await page.setContent('<article class="modal-example"><button>Help</button></article>')
  assert.equal((await review.product(page)).overlay, undefined)
})

test('the chosen motion is checked on the actual state on both sizes', async (t) => {
  const { source, folder, dest, file } = workspace(t)
  const discovery = {
    medium: 'web',
    visualEvidence: 'open',
    purpose: 'Read',
    inventory: [{ id: 'more', title: 'Second', kind: 'screen', outcome: 'Second page', journeys: ['read'] }],
    journeys: [{ id: 'read', goal: 'Read', success: 'Next', recovery: 'Return', mode: 'action' }],
  }
  fs.writeFileSync(
    path.join(source, 'index.html'),
    `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>@media(prefers-reduced-motion:no-preference){.beat{animation:pass .85s linear}}@keyframes pass{from{transform:translateX(-22px)}to{transform:none}}</style><h1>First</h1><button onclick="const h=document.querySelector('h1');h.classList.toggle('beat');h.textContent=h.textContent==='First'?'Second':'First'">Change</button>`,
  )
  const feedback = { screen: 'more', mode: 'motion', effect: 'Change' }
  const report = await probe.run(
    source,
    {
      motion: true,
      widths: [1440, 390],
      steps: ['success', 'recovery'].map((result, i) => ({
        id: i ? 'back' : 'more',
        selector: 'button',
        action: 'activate',
        ...(i ? {} : { motion: { selector: 'h1', property: 'x' } }),
        checks: [{ selector: 'h1', equals: i ? 'First' : 'Second' }],
        journey: 'read',
        result,
      })),
    },
    folder,
  )
  assert.deepEqual(report.errors, [])
  const check = () => verify({ source, discovery, entry: 'index.html', dest, proofs: [file], feedback })
  const missing = structuredClone(report)
  missing.states.find((q) => q.reduced && q.id === 'more' && q.width === 390).visibleAssertions[0] = false
  write(file, missing)
  assert.throws(check, /visible|motion:true/)
  for (const reduced of [true, false]) {
    const unmeasured = structuredClone(report)
    unmeasured.states.find((q) => q.reduced === reduced && q.id === 'more').frames = []
    write(file, unmeasured)
    assert.throws(check, /step.motion/)
  }
  write(file, report)
  assert.ok(check().index)
})

test('screen reader labels do not conceal actual clipped text', async (t) => {
  const { source, folder } = workspace(t)
  fs.writeFileSync(
    path.join(source, 'index.html'),
    `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>.sr{position:absolute;width:1px;height:1px;overflow:hidden;white-space:nowrap;clip-path:inset(50%)}
    .bad{width:50px;overflow:hidden;white-space:nowrap}</style>
    <a class="sr" href="#menu">Skip to menu</a>
    <div role="status" class="sr">Two drinks in bag</div>
    <button id="menu" onclick="this.className='bad'">Drink details and preferences</button>`,
  )
  const r = await probe.run(
    source,
    {
      widths: [390],
      steps: [{ id: 'sr' }, { id: 'bad', action: 'click', selector: '#menu' }],
    },
    folder,
  )
  assert.deepEqual(r.errors, ['bad overflow or clipped region at 390'])
  assert.deepEqual(
    r.states[1].boxes.filter((q) => q.clipped).map((q) => q.tag),
    ['button'],
  )
})
