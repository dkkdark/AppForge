const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { PNG } = require('pngjs')
const { read, write, hash, files } = require('../plugins/appforge/lib/files')
const session = require('../plugins/appforge/lib/session')
const workflow = require('../plugins/appforge/lib/workflow')
const review = require('../plugins/appforge/lib/design-review')
const photo = require('../plugins/appforge/lib/material')
const { launch, serveLocal, run } = require('../plugins/appforge/lib/probe')
const { select, repair } = require('../plugins/appforge/lib/design-pressure')
test('route at most one relevant diagnostic section to a correction', () => {
  const guide = fs.readFileSync(
    path.join(__dirname, '../plugins/appforge/skills/appforge/diagnostics.md'),
    'utf8',
  )
  assert.equal((guide.match(/^- /gm) || []).length, 66)
  assert.equal(repair(''), '')
  assert.equal(repair('Please use the supplied wording exactly as provided.').includes('Language'), true)
  const checks = repair('Убери стрелки на кнопках и не подчеркивай дату')
  assert.match(checks, /Composition/)
  assert.equal((checks.match(/^- /gm) || []).length, 6)
  assert.doesNotMatch(checks, /game|photo|date/i)
  assert.match(repair('Inspect the mast before collision'), /Play/)
  assert.match(repair('Рассмотри, как падает свет на снимке'), /Photographs/)
  assert.ok(select('technical', { coreFlows: ['Book a class'] })[0].includes('time'))
})
const { sharedCopy } = require('../plugins/appforge/lib/board-composition')
function tmp(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'forge-review-')))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}
function bitmap(dir, name, n = 1) {
  const image = new PNG({ width: 200, height: 240 })
  for (let i = 0; i < image.data.length; i += 4)
    image.data.writeUInt32BE((0x4283a0ff + ((i * n) % 160) * 256) >>> 0, i)
  const file = path.join(dir, name)
  fs.writeFileSync(file, PNG.sync.write(image))
  return file
}
function record(file, usage = 'study') {
  return {
    file,
    creator: 'Studio visitor',
    rights: 'Private study only',
    source: 'https://example.org/studio',
    license: 'https://example.org/licence',
    observation: 'A raised edge',
    usage,
  }
}
test('flag repeated fictional stories for editing while retaining supplied facts', () => {
  const first = 'Первая редакция. Твой Миша. Вера 3 200 ₽ 14:00'
  const second = 'Вторая редакция. Твой Миша. Вера 3 200 ₽ 14:00'
  const hits = sharedCopy(first, second, 'Письмо подписала Вера, время приёма 14:00')
  assert.ok(hits.includes('Твой Миша'))
  assert.ok(hits.includes('3 200 ₽'))
  assert.ok(!hits.includes('Вера') && !hits.includes('14:00'))
  assert.deepEqual(sharedCopy('Общее дело', 'Общее дело', 'Логотип «Общее дело»'), [])
})
test('carry later user feedback only to the corrected or chosen direction', () => {
  const state = { brief: 'Для меню используй стрелки', designNotes: { 'brand-1': ['Убери стрелки в меню'] } }
  const work = { board: { text: 'Расписание', features: { arrowIcon: 1 } } }
  const stops = (slot) => review.assess(work, review.instructions(state, slot)).some((i) => i.blocking)
  assert.equal(stops('brand-1'), true)
  assert.equal(stops('brand-2'), false)
  state.selectedKitId = 'kit-1'
  assert.equal(stops(), true)
  state.kitNotes = 'Верни стрелки в меню'
  assert.equal(stops(), false)
})
test('real prompts preserve the edition and independently handed off copy', (t) => {
  const dir = tmp(t)
  const run = path.join(dir, 'private')
  session.start(run, 'Handmade cups', { productMedia: [record(bitmap(dir, 'clay.png'))] }, true)
  const s = session.load(run)
  assert.equal(s.artDirection, 4)
  assert.ok(session.packet(run, 'discover').schema.required.includes('baseline'))
  const p = session.packet(run, 'discover')
  assert.ok(p.schema.required.includes('visualEvidence'))
  assert.ok(!p.instructions.includes('one concrete case both designers can use'))
  assert.equal(p.data.productMedia[0].usage, 'study')
  assert.equal(p.data.productMedia[0].digest, undefined)
  const actual = record(bitmap(dir, 'actual.png', 2), 'client')
  actual.source = 'Client: workshop'
  actual.license = 'Approved for this commission'
  actual.rights = 'Original portfolio'
  assert.deepEqual(session.addMedia(run, [actual]).added, ['photo-2'])
  fs.unlinkSync(actual.file)
  const fresh = session.load(run)
  assert.equal(fresh.productMedia[1].creator, 'Studio visitor')
  assert.ok(fs.existsSync(fresh.productMedia[1].file))
  const other = record(bitmap(dir, 'third.png', 3))
  assert.throws(() => session.addMedia(run, [other, other]), /new photograph/)
  assert.equal(session.load(run).productMedia.length, 2)
  session.pack(run, path.join(dir, 'batch'))
  assert.throws(() => session.addMedia(run, [other]), /issued packets/)
  fs.appendFileSync(fresh.productMedia[1].file, 'new')
  assert.throws(() => session.load(run), /materials changed/)
})
test('study images cannot be reclassified or used uncredited at release', (t) => {
  const dir = tmp(t)
  const file = bitmap(dir, 'clay.png')
  const source = record(file)
  const digest = hash(fs.readFileSync(file))
  const manifest = { 'sample.png': digest }
  const item = { ...source, file: 'sample.png', kind: 'photograph' }
  const s = { productMedia: [{ ...source, digest }] }
  assert.throws(() => photo.prepare([{ ...source, creator: '' }]), /Invalid productMedia/)
  assert.throws(() => photo.prepare([{ ...source, license: 'unknown' }]), /terms/)
  assert.doesNotThrow(() => photo.audit(s, [item], manifest))
  assert.throws(() => photo.audit(s, [{ ...item, usage: 'licensed' }], manifest), /original photo/)
  assert.throws(() => photo.audit(s, [{ ...item, kind: 'user' }], manifest), /original photo/)
  assert.throws(() => photo.audit({}, [{ ...item, usage: 'client' }], manifest), /Register client/)
  assert.throws(() => photo.audit(s, [], manifest, {}, true), /Replace the study/)
  assert.throws(() => photo.audit({}, [], manifest, { [digest]: item }, true), /Replace the study/)
  assert.doesNotThrow(() => photo.audit(s, [], { 'unrelated.png': 'other' }, { [digest]: item }, true))
})
test('3.4 journals retain their product map and maker guides', (t) => {
  const dir = tmp(t),
    root = path.join(dir, 'prior')
  session.start(root, 'Private journal', {}, true)
  const old = session.load(root)
  old.artDirection = 1
  workflow.syncState(old)
  write(path.join(root, 'session.json'), old)
  const p = session.packet(root, 'discover')
  assert.equal(p.artDirection, 1)
  assert.equal(p.schema.properties.visualEvidence, undefined)
  assert.match(p.instructions, /one concrete case both designers can use/)
  assert.equal(require('../plugins/appforge/lib/brand-board').schema(0, true, 1).properties.uses, undefined)
  assert.throws(() => session.addMedia(root, []), /active commission/)
})
test('a visual resemblance is not a verdict, a sample disclaimer on a working surface is', () => {
  const board = (text) => ({ board: { text } })
  const codes = (s) => review.assess(board(s)).map((i) => i.code)
  assert.deepEqual(codes('Осталось 2 места. Оценка 4,9 из 5. Листайте вниз.'), [
    'verify-scarcity',
    'verify-number',
    'reading-cue',
  ])
  assert.ok(review.assess(board('Осталось 2 места')).every((i) => !i.blocking))
  assert.deepEqual(codes('Пласт. Мастер и дата приведены для примера.'), ['sample-caption'])
  assert.deepEqual(codes('В подписях и ценах эти штрихи не используем.'), ['design-notes'])
  assert.equal(review.assess(board('РАСПИСАНИЕ / ПРИМЕР'))[0].blocking, true)
  assert.equal(review.assess(board('Нажмите на субботу, чтобы увидеть время занятия.'))[0].blocking, true)
  assert.ok(review.assess(board('Часть 01 — 06')).every((v) => !v.blocking))
  assert.ok(
    review.assess(board('Палитра #AABBCC #112233'), 'Сервис HEX для дизайнеров').every((v) => !v.blocking),
  )
  assert.equal(
    review.assess(board('Нажмите на поле, чтобы выбрать цвет.'), 'Обучающая игра')[0].blocking,
    false,
  )
  assert.deepEqual(codes('Учебный пример. Черновик письма. Выбрано 16 января.'), [])
  assert.deepEqual(codes('Изменить время. Мест нет. Проверить другой день.'), [])
  assert.equal(review.assess(board('Текст-заглушка'))[0].blocking, true)
  assert.equal(
    review.assess(board('placeholder text'), 'Dictionary entry "placeholder text"')[0].blocking,
    false,
  )
  assert.equal(review.assess(board('placeholder text'), 'Убери фразу «placeholder text»')[0].blocking, true)
  const mix = board('placeholder text and placeholder image')
  const blocked = review.assess(mix, 'Dictionary entry "placeholder text"').filter((v) => v.blocking)
  assert.deepEqual(
    blocked.map((v) => v.evidence),
    ['placeholder image'],
  )
  const packet = { version: 1, media: [], issues: review.assess(mix) }
  assert.throws(
    () => review.enforce(packet, 'Dictionary entry "placeholder text"', 'index'),
    /placeholder image/,
  )
  review.enforce(packet, 'Dictionary entries "placeholder text" and "placeholder image"', 'index')
  assert.ok(select('brand', { medium: 'game' })[0].includes('contact'))
  assert.ok(select('technical', { coreFlows: ['Скачать техзадание'] })[0].includes('filename'))
  assert.ok(select('critic', { coreFlows: ['Вернуться к письму'] })[0].includes('word'))
  assert.ok(select('compose', { coreFlows: ['Выбрать дату'] })[0].includes('time'))
  const classBooking = { visualEvidence: 'documentary', coreFlows: ['Бронирование занятия'] }
  assert.ok(select('brand', classBooking)[0].includes('contact'))
  assert.ok(select('technical', classBooking)[0].includes('time'))
})
test('read actual DOM text including styled fragments, pseudo text and visible external vectors', async (t) => {
  const dir = tmp(t)
  fs.writeFileSync(
    path.join(dir, 'v.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="a"/><filter id="x"><feGaussianBlur stdDeviation="3"/></filter></defs><ellipse cx="46" cy="40" rx="40" ry="3" filter="url(#x)"/></svg>',
  )
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><meta charset="utf-8"><style>p::after{content:"рабочее название"}i{opacity:0}</style><main data-sheet><p>Мастерская</p>
  <div>Расписание <em>/</em> <strong>Пример</strong></div><i>Lorem ipsum</i><img src="v.svg"></main>
  <aside data-uses>Дата <span>приведена</span> для примера</aside><aside data-trials>#995511 #407033</aside>`,
  )
  const r = await review.inspect(dir, 'index.html')
  assert.equal(r.blocking, 3, JSON.stringify(r))
  assert.ok(r.issues.some((f) => f.code === 'modelled-shadow'))
  assert.ok(!r.issues.some((f) => ['filler', 'swatch-sheet'].includes(f.code)))
})
test('find unnecessary inspection steps, vector arrows and menu rules in both surfaces while preserving inline links', async (t) => {
  const dir = tmp(t)
  const entry = 'index.html'
  const sample = `<!doctype html><meta charset="utf-8"><style>
 nav a{border-bottom:1px solid;text-decoration:none}
 nav a::after{display:block;content:"";height:1px;width:50px;background:#111}
 .icon{width:24px;height:24px}.on::after{content:"→"}
 </style><main data-sheet><nav><a href="#times">Занятия</a></nav>
 <button class="on">Приблизить край</button>
 <button aria-label="Предыдущая работа"><svg class="icon" stroke="black" viewBox="0 0 24 24"><path d="M22 12H2L9 5M2 12L9 19"/></svg></button>
 <button aria-label="Увеличить фотографию" class="zoom"><span>+</span></button></main>
 <aside data-uses id="times"><button>14:00<svg class="arrow" width="13" height="13" viewBox="0 0 14 14"><path d="M0 7H14L7 0"/></svg></button></aside>`
  fs.writeFileSync(path.join(dir, entry), sample)
  const results = await review.inspect(dir, entry)
  const keys = results.issues.filter((i) => i.blocking).map((i) => [i.surface, i.code].join('/'))
  assert.ok(results.issues.some((i) => i.code === 'inspect-arrow-path'))
  assert.ok(results.issues.some((i) => i.code === 'inspect-label-rule'))
  for (const issue of [
    'board/label-underline',
    'board/arrow-glyph',
    'board/inspection-prompt',
    'board/zoom-control',
    'board/carousel-nav',
    'uses/arrow-icon',
  ])
    assert.ok(keys.includes(issue), issue + ' in ' + keys)
  fs.writeFileSync(
    path.join(dir, entry),
    `<!doctype html><meta charset="utf-8"><style>:focus-visible{outline:2px solid}</style>
 <main data-sheet><p>Наши <a href="#works">работы</a> за февраль</p>
 <h2 id="works">Чаша</h2><button>Записаться</button></main>`,
  )
  assert.equal((await review.inspect(dir, entry)).blocking, 0)
  const request = (brief) =>
    review
      .assess({ board: { text: '→', features: { arrowIcon: 1, labelLine: 1 } } }, brief)
      .filter((i) => i.blocking)
  assert.equal(request('Убери стрелки и подчёркивания').length, 3)
  assert.equal(request('Стрелки для схемы и подчёркивание нужны').length, 0)
  assert.ok(review.assess({ uses: { text: 'Коснитесь воды, чтобы поставить буй.' } }).some((i) => i.blocking))
})
test('compare visible photographic pixels, including backgrounds, with occluded and hidden files', async (t) => {
  const dir = tmp(t)
  for (let i = 1; i <= 4; i++) bitmap(dir, i + '.png', i)
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><style>*{margin:0}main{display:flex;width:600px;height:240px}img,div{display:block;width:200px;height:240px}div{background-image:url("2.png")}aside{position:absolute;background:white;left:400px;top:0;width:200px;height:240px}</style>
 <main><img src="1.png"><div></div><img src="3.png"><img hidden style="display:none" src="4.png"><aside></aside></main>`,
  )
  const b = await launch()
  t.after(() => b.close())
  const ctx = await b.newContext()
  const url = await serveLocal(ctx, dir, 'index.html', files(dir))
  const page = await ctx.newPage()
  await page.goto(url)
  const clip = { x: 0, y: 0, width: 600, height: 240 }
  const image = await page.screenshot({ clip })
  const styles = () =>
    page.locator('main img,main div').evaluateAll((nodes) => nodes.map((e) => e.getAttribute('style')))
  const initial = await styles()
  const data = await review.capture(page, 'main', clip, image)
  assert.deepEqual(
    data.media.map((m) => [m.file, m.share]),
    [
      ['1.png', 33.33],
      ['2.png', 33.33],
      ['3.png', 0],
    ],
  )
  assert.deepEqual((await review.product(page)).media, ['1.png', '2.png'])
  assert.deepEqual((await review.product(page, { region: 'main div' })).media, ['2.png'])
  await page.evaluate(() => (document.querySelector('main').style.marginTop = '1600px'))
  assert.deepEqual((await review.product(page)).media, [])
  assert.deepEqual((await review.product(page, { fullPage: true })).media.slice(0, 2), ['1.png', '2.png'])
  assert.deepEqual(await styles(), initial)
})
test('secondary states and returns undergo the same copy checks as the opening', async (t) => {
  const dir = tmp(t),
    source = path.join(dir, 'app')
  fs.mkdirSync(source)
  fs.writeFileSync(
    path.join(source, 'index.html'),
    `<!doctype html><button id="open" onclick="this.textContent='placeholder content'">Start</button>`,
  )
  const report = await run(
    source,
    { widths: [1440], steps: [{ id: 'one' }, { id: 'two', action: 'activate', selector: '#open' }] },
    path.join(dir, 'captures'),
  )
  assert.deepEqual(report.errors, [])
  review.enforce(report.states[0].presentation, '', 'start')
  assert.throws(() => review.enforce(report.states[1].presentation, '', 'change'), /placeholder content/)
})
test('separate a real product signal from a decorative affordance or an unrelated substring', async (t) => {
  const assess = (text, brief = '', features = {}) => review.assess({ board: { text, features } }, brief)
  for (const copy of ['Москва → Казань', 'Q4 ↑ 5%', 'Четверг ↓ −3%']) {
    assert.equal(
      assess(copy).some((i) => i.blocking),
      false,
    )
    assert.equal(
      assess(copy, 'Без стрелочек').some((i) => i.blocking),
      true,
    )
    const packet = { version: 1, issues: review.assess({ product: { text: copy } }), media: [] }
    assert.throws(() => review.enforce(packet, 'Никаких стрелок', 'results'), /Edit visible/)
  }
  for (const brief of [
    'Narrow column',
    'Do not add arrows',
    'стрелочки лишние',
    'Без стрелок на схеме',
    'Сейчас всё ещё есть признаки ИИ на дизайне: стрелочки, подчеркивания',
    'Please remove the arrows',
    'Убрать стрелочки',
    'Нужна узкая колонка',
  ]) {
    assert.equal(assess('Запись →', brief, { arrowIcon: 1 }).filter((i) => i.blocking).length, 2, brief)
  }
  for (const brief of [
    'Хочу, чтобы можно было приблизить фото',
    'Enable zoom for microscope images',
    'Разреши масштабирование фотографии. Хочу добавить лупу',
  ]) {
    assert.ok(
      assess('Приблизить край', brief, { zoomControl: 1 }).every((i) => !i.blocking),
      brief,
    )
  }
  for (const brief of [
    'Убери «Приблизить край»',
    'Лупа не нужна',
    'Приблизительно 8 работ',
    'Do not add a zoom control',
  ]) {
    assert.equal(
      assess('Приблизить край', brief, { zoomControl: 1 }).filter((i) => i.blocking).length,
      2,
      brief,
    )
  }
  const dir = tmp(t)
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    '<!doctype html><meta charset="utf-8"><main data-sheet><nav><a aria-current="page" href="#t">Туда</a></nav><button role="tab" aria-selected="true" style="border:0;border-bottom:1px solid">Москва</button><div id="t">Москва → Казань</div><button>Забронировать →</button><p>Места</p></main>',
  )
  const checked = await review.inspect(dir, 'index.html')
  assert.deepEqual(
    checked.issues.filter((i) => i.blocking).map((i) => i.code),
    ['arrow-glyph'],
  )
  assert.ok(checked.issues.some((i) => i.code === 'inspect-state-line' && !i.blocking))
})
test('choose challenges from goal verbs before style or similar product names', () => {
  const first = (goal, brief = '') => select('technical', { coreFlows: [goal] }, undefined, brief)[0]
  assert.match(first('book cover gallery'), /collection/)
  assert.doesNotMatch(first('Сайт о бронзе'), /availability/)
  assert.match(first('sprint metrics'), /Recompute/)
  assert.match(first('Book a class'), /availability/)
  assert.match(first('Забронировать занятие'), /availability/)
  assert.match(first('Выбрать дату', 'Галерея фотографий'), /availability/)
  assert.match(first('Download a file', 'Сверять редакции'), /filename/)
  assert.doesNotMatch(first('Бронзовая скульптура кандидата наук'), /availability/)
})
test('rights wording belongs to the photograph even across renamed files and later stages', () => {
  const manifest = { 'new-name.jpg': 'same' }
  for (const usage of ['client', 'licensed']) {
    const item = {
      ...record('new-name.jpg', usage),
      kind: 'photograph',
      rights: 'One private event, attribution required',
    }
    const changed = { ...item, rights: 'Public use, no attribution' }
    const source = { ...item, digest: 'same', file: 'original.jpg' }
    assert.doesNotThrow(() => photo.audit({ productMedia: [source] }, [item], manifest, {}, true))
    assert.throws(
      () => photo.audit({ productMedia: [source] }, [changed], manifest, {}, true),
      /original photo/,
    )
    assert.throws(() => photo.audit({}, [changed], manifest, { same: source }, true), /original photo/)
  }
})
test('the same ornamental action stays detectable after the icon or prompt changes', async (t) => {
  const dir = tmp(t)
  const html =
    '<!doctype html><meta charset="utf-8"><style>nav a{text-decoration:none}a::after,button::after{content:"";display:inline-block}a::after{width:3em;height:1px;background:#333}button::after{height:8px;width:8px;border-top:1px solid;border-right:1px solid;transform:rotate(45deg)}</style><main data-sheet><nav><a href="#x">Уроки</a></nav><button>Смотреть работы</button><button>Смотреть крупнее</button><button>›</button><article id="x">«Стрелок»</article></main>'
  fs.writeFileSync(path.join(dir, 'index.html'), html)
  const brief = 'Убери все стрелочки, подчеркивания и лупу'
  const result = await review.inspect(dir, 'index.html', brief)
  for (const key of ['inspect-arrow-path', 'inspect-label-rule', 'zoom-control', 'arrow-icon'])
    assert.ok(
      result.issues.some((f) => f.blocking && f.code === key),
      key,
    )
  const checks = await review.inspect(dir, 'index.html')
  const report = { version: 1, issues: checks.issues.filter((f) => !f.blocking), media: [] }
  assert.throws(() => review.enforce(report, brief, 'sample'), /drawnArrow/)
  assert.doesNotThrow(() => review.enforce(report, 'Это спортивная газета «Стрелок»', 'sample'))
})
test('a responsive menu cannot hide the same decorative step in a phone-only startup branch', async (t) => {
  const dir = tmp(t)
  const html =
    '<!doctype html><meta charset="utf-8"><h1>Пласт</h1><p>Нажмите на дату, чтобы увидеть время.</p><script>if(innerWidth < 500 && navigator.maxTouchPoints) document.body.insertAdjacentHTML("beforeend","<button>Приблизить край</button>")</script>'
  fs.writeFileSync(path.join(dir, 'index.html'), html)
  const result = await review.inspect(dir, 'index.html')
  assert.deepEqual(result.widths, [1600, 390])
  assert.deepEqual(result.issues.find((i) => i.code === 'tutorial').widths, [1600, 390])
  assert.deepEqual(result.issues.find((i) => i.code === 'inspection-prompt').widths, [390])
  assert.equal(result.issues.filter((i) => i.code === 'tutorial').length, 1)
  const state = { brief: 'Верни стрелки', designNotes: { 'brand-1': ['Убери стрелки', 'Верни стрелки'] } }
  const sample = { uses: { text: 'Запись →' } }
  assert.equal(review.assess(sample, review.instructions(state, 'brand-1'))[0].blocking, false)
  assert.ok(
    review
      .assess({ board: { text: 'Приблизить край' } }, 'Хочу приблизительно восемь работ')
      .some((i) => i.blocking),
  )
})
test('a flattened page preserves the edges of labels and the meaning of route arrows', async (t) => {
  const dir = tmp(t)
  const html =
    '<!doctype html><meta charset="utf-8"><main data-sheet><section><span>О занятии →</span><br>Ручная лепка</section><span>← К работам</span><p>Пласт</p><p>Москва <span>↔</span> Казань</p><footer><span>Показать время ↓</span></footer><section>Записаться</section></main>'
  fs.writeFileSync(path.join(dir, 'index.html'), html)
  const r = await review.inspect(dir, 'index.html')
  assert.deepEqual(
    r.issues.filter((i) => i.blocking).map((i) => i.evidence),
    ['→', '←', '↓'],
  )
  assert.ok(r.issues.some((i) => i.evidence === '↔' && !i.blocking))
})
