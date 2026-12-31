const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { PNG } = require('pngjs')
const { read, write, png } = require('../plugins/appforge/lib/files')
const { archivePhones, mix } = require('../plugins/appforge/lib/opening-views')
const { materialize } = require('../plugins/appforge/lib/revisit')
const { launch } = require('../plugins/appforge/lib/probe')

function setup(t) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'site-openings-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const folder = (name) => {
    const dir = path.join(root, name)
    fs.mkdirSync(dir, { recursive: true })
    return dir
  }
  const frame = (name, id, w = 390, h = 844) => {
    const file = path.join(root, name)
    const image = new PNG({ width: w, height: h })
    for (let i = 0; i < h; i++) image.data.fill(i >= h - 1 ? 200 : id + (i % 2), w * i * 4, w * (i + 1) * 4)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, PNG.sync.write(image))
    return file
  }
  const phones = [10, 20].map((v) => ({
    sourceId: 'src' + v,
    arrival: 'introduction',
    phone: path.basename(frame('real-' + v + '.png', v)),
  }))
  return { root, folder, frame, phones }
}

test('mobile evidence is optional, local, native size and specific to each reference', (t) => {
  const { root, folder, frame, phones } = setup(t)
  const check = (name, patch) => archivePhones([{ ...phones[0], ...patch }], root, folder(name))
  assert.doesNotThrow(() => check('missing', { phone: undefined }))
  for (const arrival of ['catalogue', 'detail']) assert.doesNotThrow(() => check(arrival, { arrival }))
  assert.throws(() => check('wrong stage', { arrival: 'play' }), /introduction/)
  assert.throws(() => check('absolute', { phone: path.resolve(root, phones[0].phone) }), /relative/)
  fs.symlinkSync(path.join(root, phones[0].phone), path.join(root, 'linked.png'))
  assert.throws(() => check('link', { phone: 'linked.png' }), /linked/)
  frame('full.png', 36, 390, 1090)
  assert.throws(() => check('full', { phone: 'full.png' }), /390 × 844/)
  assert.throws(
    () =>
      archivePhones(
        phones.map((t) => ({ ...t, phone: phones[0].phone })),
        root,
        folder('duplicate'),
      ),
    /different phone/,
  )
  archivePhones(phones, root, folder('saved'))
  assert.deepEqual(
    phones.map((t) => png(t.phone).data[0]),
    [10, 20],
  )
})

test('revisiting an author preserves mobile sources, replacing both uses the new response only', (t) => {
  const { root, folder, frame, phones } = setup(t)
  archivePhones(phones, root, folder('accepted'))
  const prior = { scouting: [], peerTests: phones, directions: [{}, {}] }
  const task = { prior, slots: ['brand-1', 'brand-2'] }
  const source = folder('new')
  const change = { additions: [], directions: { 'brand-1': {}, 'brand-2': {} } }
  const check = (field, tmp) => field.peerTests.map((r) => png(path.join(tmp, r.phone)).data[0])
  assert.deepEqual(materialize({ ...task, slots: ['brand-1'] }, change, source, check), [10, 20])
  assert.throws(() => materialize(task, { ...change, peerTests: phones }, source, check), /relative/)
  const peerTests = phones.map((p, i) => ({ ...p, phone: path.basename(frame('new/' + i + '.png', 30 + i)) }))
  assert.deepEqual(materialize(task, { ...change, peerTests }, source, check), [30, 31])
  assert.deepEqual(
    phones.map((t) => png(t.phone).data[0]),
    [10, 20],
  )
})

function pairs(t) {
  const fixtures = setup(t)
  const { folder, frame, phones, root } = fixtures
  const rounds = phones.map((p, i) => ({
    ...p,
    phone: path.join(root, p.phone),
    opening: frame('portfolio/' + i + '.png', 10 + i * 10, 1280, 790),
  }))
  const firstLook = ['A', 'B'].map((l, i) => {
    const board = frame(l + '/entry-1280.png', 30 + i * 10, 1280, 720)
    frame(l + '/entry-390.png', 30 + i * 10)
    fs.writeFileSync(path.join(folder(l + '/editable'), 'demo.html'), '<h1>Test</h1>')
    return { board, name: 'Test & ' + l }
  })
  return { ...fixtures, rounds, firstLook }
}

test('mixed views have one anonymous order and no fabricated fallbacks on missing breakpoints', (t) => {
  const { root, folder, rounds, firstLook, frame } = pairs(t)
  const packet = {
    role: 'curator',
    artDirection: 4,
    schema: { type: 'string' },
    data: { peerTests: rounds, firstLook, boards: [] },
  }
  const out = path.join(root, 'packet')
  require('../plugins/appforge/lib/pack').save(packet, out)
  const look = read(path.join(out, 'look.json'))
  const values = (rows) => rows.map((f) => png(f).data[0])
  assert.deepEqual(values(look.mixedPhones), values(look.mixedOpenings))
  assert.deepEqual(values(look.mixedPhones).sort(), [10, 20, 30, 40])
  assert.ok(look.mixedPhones.every((f) => /^phone-[1-4]\.png$/.test(path.basename(f))))
  const widths = (name) => mix(rounds, firstLook, folder(name)).map((group) => group.width)
  rounds[1].opening = frame('narrow.png', 22, 1279, 840)
  assert.deepEqual(widths('unlike'), [390])
  delete rounds[1].phone
  assert.deepEqual(widths('missing'), [])
  rounds[1].opening = frame('wide.png', 22, 1280, 840)
  assert.deepEqual(widths('desktop'), [1280])
})

test('private comparison switches devices offline, reveals labels on demand and keeps credits linked', async (t) => {
  const { root, rounds, firstLook } = pairs(t)
  const portfolioIndex = path.join(root, 'portfolio/index.html')
  const works = rounds.map((p, i) => ({
    id: p.sourceId,
    creator: 'School <' + i + '>',
    url: 'https://example.org/a?b=' + i + '&c=1',
    image: i + '.png',
  }))
  const peerTests = rounds.map((p, i) => {
    fs.copyFileSync(p.phone, path.join(root, 'portfolio/phone-' + i + '.png'))
    return { sourceId: p.sourceId, arrival: p.arrival, phone: 'phone-' + i + '.png' }
  })
  write(path.join(root, 'portfolio/mood-board.json'), { works, peerTests })
  const s = {
    artDirection: 4,
    discovery: { baseline: { arrival: 'introduction' } },
    portfolioIndex,
    brief: 'Сайт школы',
    brandComparison: {
      options: [
        { label: 'A', slot: 0 },
        { label: 'B', slot: 1 },
      ],
    },
    brands: firstLook,
  }
  const gallery = require('../plugins/appforge/lib/opening-gallery')
  assert.equal(gallery.write({ ...s, artDirection: 3 }, root), undefined)
  const result = gallery.write(s, root)
  assert.ok(result.first && result.phone)
  assert.ok(!fs.readFileSync(result.phone, 'utf8').includes(root))
  const b = await launch()
  t.after(() => b.close())
  const p = await b.newPage({ offline: true, viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(5000)
  const requests = []
  p.on('requestfailed', (r) => requests.push(r.url()))
  await p.goto(pathToFileURL(result.first).href)
  const inspect = async (width) => {
    const fig = p.locator('figcaption:visible')
    assert.equal(await fig.count(), 0)
    assert.ok(await p.evaluate((w) => [...document.images].every((img) => img.naturalWidth === w), width))
    await p.locator('summary').focus()
    await p.keyboard.press('Enter')
    assert.equal(await fig.count(), 4)
    const names = await p.locator('figcaption a').allTextContents()
    assert.deepEqual([...names].sort(), ['School <0>', 'School <1>', 'Test & A', 'Test & B'])
    assert.equal(await p.locator('figcaption a[href^="https://example.org/"]').count(), 2)
    assert.equal(await p.locator('figcaption a[href$="editable/demo.html"]').count(), 2)
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await p.keyboard.press('Space')
    assert.equal(await fig.count(), 0)
    return names
  }
  const order = await inspect(1280)
  await p.setViewportSize({ width: 320, height: 640 })
  await p.getByRole('link', { name: 'Телефон' }).click()
  assert.deepEqual(await inspect(390), order)
  assert.deepEqual(requests, [])
})
