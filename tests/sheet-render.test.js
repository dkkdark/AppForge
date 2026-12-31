const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { read, write, files } = require('../plugins/appforge/lib/files')
const { validateInputs } = require('../plugins/appforge/lib/artwork')
const { render, verify } = require('../plugins/appforge/lib/sheet-render')

// Use a local test fixture only, never distribute system fonts.
const font = [
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
  '/System/Library/Fonts/Supplemental/Arial.ttf',
  'C:/Windows/Fonts/arial.ttf',
].find((f) => fs.existsSync(f))
const sample = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Tests;src:url(face.ttf)}
@font-face{font-family:Tests;src:url(trial.ttf);font-weight:bold}
body{margin:19px;color:#141310;font:24px/1.3 Tests,sans-serif}
div,svg{position:absolute;background:#777}
main{position:relative;width:1800px;height:930px;background:#fff}
aside{width:500px;height:180px;background:#dfdfdf;font-weight:bold}
span{position:absolute;left:2px;top:24px}
</style>
<main data-sheet>
  <span data-proof="display">Display sample</span>
  <span data-proof="body" style="top:90px">Текст и числа 45</span>
  <div data-proof="large composition" style="left:270px;top:45px;width:1440px;height:420px">
    <div data-proof="imagery graphic" style="left:60px;top:18px;width:1200px;height:200px;background:#333"></div>
  </div>
  <div data-proof="signature" style="top:510px;width:155px;height:105px"></div>
  <div data-proof="mono small" style="top:665px;width:99px;height:60px"></div>
  <div data-proof="action" style="left:290px;top:555px;width:480px;height:140px">
    <div data-proof="before" style="width:185px;height:92px;background:#222"></div>
    <div data-proof="after" style="left:275px;width:185px;height:92px;background:#333"></div>
  </div>
</main>
<aside data-trials>Trial one<br>Trial two</aside>`
function setup(t) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sheet-test-'))
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }))
  const source = path.join(tmp, 'editable'),
    out = path.join(tmp, 'out')
  const entry = 'My sheet.html'
  fs.mkdirSync(source)
  fs.copyFileSync(font, path.join(source, 'face.ttf'))
  fs.copyFileSync(font, path.join(source, 'trial.ttf'))
  const run = async (html = sample) => {
    fs.writeFileSync(path.join(source, entry), html)
    return render(source, entry, out)
  }
  return { source, entry, out, run }
}
function submission(entry, r) {
  const face = (rect) => ({ rect, file: 'face.ttf', family: 'Tests', weight: 400 })
  return {
    artwork: { entry },
    large: r.large,
    small: r.small,
    typeProof: { display: face(r.display), body: face(r.body) },
    decisions: {
      composition: { boardRect: r.composition },
      imagery: { boardRect: r.imagery },
      action: { boardRect: r.action },
    },
    interaction: { beforeRect: r.before, afterRect: r.after },
    specimens: { signature: r.signature, mono: r.mono, graphic: r.graphic },
  }
}

test('bitmap credits, editable render sources and inherited licences follow the actual asset bytes', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-credits-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const { PNG } = require('pngjs')
  const art = new PNG({ width: 8, height: 8 })
  art.data.fill(255)
  fs.writeFileSync(path.join(dir, 'sample.png'), PNG.sync.write(art))
  const source = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="8" height="8" fill="#fff"/></svg>'
  fs.writeFileSync(path.join(dir, 'sample.svg'), source)
  fs.writeFileSync(path.join(dir, 'test.woff2'), 'font fixture')
  fs.writeFileSync(path.join(dir, 'LICENSE'), 'licence fixture')
  const face = { file: 'test.woff2', kind: 'font', source: 'LICENSE', rights: 'Test fixture' }
  const drawing = {
    file: 'sample.png',
    kind: 'render',
    source: 'sample.svg',
    rights: 'Original test artwork',
  }
  const check = (entries, inherited, forbidden) =>
    validateInputs(dir, files(dir), entries, inherited, forbidden)
  assert.throws(() => check([face]), /Credit each bitmap/)
  assert.throws(() => check([face, { ...drawing, source: 'missing.svg' }]), /editable local source/)
  assert.throws(() => check([face, { ...drawing, kind: 'photograph' }]), /photograph URL/)
  assert.throws(() => check([face, { ...drawing, rights: 'unknown' }]), /usage rights/)
  assert.throws(() => check([face, drawing, drawing]), /once inside/)
  const approved = check([face, drawing])
  const blocked = [files(dir)['sample.png']]
  fs.renameSync(path.join(dir, 'sample.png'), path.join(dir, 'renamed.png'))
  assert.deepEqual(check([], approved), approved)
  assert.throws(() => check([], approved, blocked), /private research/)
  fs.renameSync(path.join(dir, 'LICENSE'), path.join(dir, 'OFL.txt'))
  assert.deepEqual(check([], approved), approved)
  fs.writeFileSync(path.join(dir, 'OFL.txt'), 'unrelated terms')
  assert.throws(() => check([], approved), /Carry the font licence/)
})

test(
  'application, changed states and trials keep their own pixels, lettering and visible text',
  { skip: !font },
  async (t) => {
    const { source, entry, run, out } = setup(t)
    const split = sample
      .replace('</main>', '</section>')
      .replace(
        '<div data-proof="mono small"',
        '</main><section data-uses style="position:relative;width:1400px;height:780px;background:white">Выбранный день<div data-proof="mono small"',
      )
    const interactive =
      split
        .replace('Display sample', '')
        .replace('<main data-sheet>', '<main data-sheet onclick="history.back()">') +
      '<script>document.querySelector("span").textContent="Visible title"</script>'
    const { board, uses, trials, receipt, measured } = await run(interactive)
    const draft = read(measured)
    const validate = () => verify(source, receipt, board, trials, draft)
    const proof = validate()
    assert.equal(proof.version, 2)
    assert.equal(proof.panels.small, 'uses')
    assert.equal(proof.panels.composition, 'board')
    assert.equal(proof.reading.uses.text, 'Выбранный день')
    assert.doesNotMatch(proof.reading.board.text, /Выбранный день|Trial/)
    assert.match(proof.layers, /Visible title/)
    assert.doesNotMatch(proof.layers, /<script|onclick|history.back/)
    const transfer = require('../plugins/appforge/lib/figma-board')
    const study = {
      artDirection: 4,
      stage: 'choice-kit',
      brandComparison: { map: { A: 'brand-1' }, index: path.join(out, 'review/index.html') },
      brands: { 'brand-1': { board, editable: source, artwork: { entry, receipt: 'receipt.json' } } },
    }
    const file = path.join(path.dirname(out), 'transfer.html')
    const assembled = await transfer.assemble(study, 'A', file)
    assert.equal(assembled.localRender.pixelsOver12, 0)
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /<script|onclick|data-uses|data-trials/)
    const older = { ...proof }
    delete older.layers
    write(path.join(out, 'old.json'), older)
    study.brands['brand-1'].artwork.receipt = 'old.json'
    const replacement = path.join(path.dirname(out), 'new.html')
    transfer.prepare(study, 'A', replacement, 'board', receipt)
    assert.match(fs.readFileSync(replacement, 'utf8'), /Visible title/)
    write(path.join(out, 'bad.json'), { ...proof, source: 'unrelated' })
    assert.throws(
      () =>
        transfer.prepare(
          study,
          'A',
          path.join(path.dirname(out), 'bad.html'),
          'board',
          path.join(out, 'bad.json'),
        ),
      /same source/,
    )
    draft.panels.after = 'board'
    assert.throws(validate, /same panels/)
    draft.panels.after = 'uses'
    fs.copyFileSync(trials, uses)
    assert.throws(validate, /differs from uses/)
  },
)

test(
  'capture oversized board and lettering trials offline, bind pixels to editable files and measured proof',
  { skip: !font },
  async (t) => {
    const { source, entry, run, out } = setup(t)
    const { board, trials, receipt, rects, measured } = await run()
    assert.deepEqual(rects.imagery, [330, 63, 1200, 200])
    assert.deepEqual(rects.after, [565, 555, 185, 92])
    assert.equal(rects.body[0], 2)
    assert.ok(rects.body[2] < 255)
    const data = submission(entry, rects)
    const draft = read(measured)
    assert.deepEqual(draft, {
      ...data,
      editable: 'editable',
      board: path.join('out', 'board.png'),
      trials: path.join('out', 'trials.png'),
      textFamily: 'Tests',
      artwork: { entry, receipt: path.join('out', 'receipt.json') },
    })
    assert.equal(verify(source, receipt, board, trials, draft).entry, entry)
    const check = () => verify(source, receipt, board, trials, data)
    const report = check()
    assert.equal(report.board.width, 1800)
    assert.equal(report.trials.height, 180)
    assert.deepEqual(report.fontFiles, ['face.ttf', 'trial.ttf'])
    assert.ok(report.fonts.body.glyphs.every((f) => f.isCustomFont))
    const wrongRect = [0, 0, 20, 20]
    data.interaction.afterRect = wrongRect
    assert.throws(check, /rectangle for after/)
    data.interaction.afterRect = rects.after
    data.artwork.entry = 'other.html'
    assert.throws(check, /entry differs/)
    data.artwork.entry = entry
    data.typeProof.body.weight = 900
    assert.throws(check, /rendered body/)
    data.typeProof.body.weight = 400
    data.typeProof.display.file = 'trial.ttf'
    assert.throws(check, /rendered display/)
    data.typeProof.display.file = 'face.ttf'
    const tampered = read(receipt)
    delete tampered.rects.graphic
    write(receipt, tampered)
    assert.throws(check, /Missing data-proof/)
    write(receipt, report)
    const bytes = fs.readFileSync(trials)
    fs.appendFileSync(trials, 'changed')
    assert.throws(check, /trials PNG/)
    fs.writeFileSync(trials, bytes)
    fs.appendFileSync(path.join(source, entry), '  ')
    assert.throws(check, /Stale/)
    await assert.rejects(render(source, entry, out), /new folder/)
    await assert.rejects(render(source, entry, path.join(source, 'out')), /outside editable/)
  },
)
test(
  'outlined display lettering is possible without accepting fake live text',
  { skip: !font },
  async (t) => {
    const { source, entry, run } = setup(t)
    const svg =
      '<svg width="200" height="62" xmlns="http://www.w3.org/2000/svg"><path d="M0 0h18v60h-18z"/></svg>'
    fs.writeFileSync(path.join(source, 'letters.svg'), svg)
    const { board, trials, receipt, rects, measured } = await run(
      sample.replace(
        '<span data-proof="display">Display sample</span>',
        svg.replace('<svg', '<svg data-proof="display"'),
      ),
    )
    const response = submission(entry, rects)
    assert.deepEqual(read(measured).typeProof.display, { rect: rects.display })
    assert.throws(() => verify(source, receipt, board, trials, response), /outlined display/)
    response.typeProof.display.file = 'letters.svg'
    assert.equal(verify(source, receipt, board, trials, response).fonts.display.outlined, true)
  },
)
test(
  'missing crops, clipped proof, broken assets, remote requests and glyph fallback cannot produce receipts',
  { skip: !font },
  async (t) => {
    const { out, run, source } = setup(t)
    await assert.rejects(run(sample.replace('mono small', 'small')), /Missing data-proof: mono/)
    await assert.rejects(
      run(sample.replace('left:275px', 'left:1560px').replace('left:290px', 'overflow:hidden;left:290px')),
      /Clipped after/,
    )
    await assert.rejects(run(sample + '<img src="absent.png">'), /Missing or invalid image/)
    fs.writeFileSync(path.join(source, 'broken.png'), 'not a decoded PNG')
    await assert.rejects(
      run(sample + '<style>aside{background-image:url(broken.png)}</style>'),
      /Invalid image/,
    )
    await assert.rejects(
      run(sample + '<link rel="stylesheet" href="https://invalid.invalid/remote.css">'),
      /external asset/,
    )
    await assert.rejects(
      run(sample.replace('top:90px', 'font-family:system-ui;top:90px')),
      /font fallback in body/,
    )
    assert.equal(fs.existsSync(out), false)
  },
)
