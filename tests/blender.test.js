const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const os = require('node:os')
const fs = require('node:fs')
const { spawnSync } = require('node:child_process')
const { PNG } = require('pngjs')
const blender = require('../plugins/appforge/lib/blender')
const sources = require('../plugins/appforge/lib/sources')
const { route } = require('../plugins/appforge/lib/games')
const { live } = require('../plugins/appforge/lib/contracts')
const { write } = require('../plugins/appforge/lib/files')
function folder(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-blender-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  return root
}
const view = { camera: 'Camera', frame: 1, width: 160, height: 120 }
const boardKeys = [
  'setup',
  'play',
  'outcome',
  'setupMobile',
  'playMobile',
  'outcomeMobile',
  'setupAfter',
  'outcomeAfter',
  'toolkit',
]
test('new spatial game previews require a scene, legacy journals keep the earlier contract', () => {
  const game = route('3D game')
  assert.equal(game.scenePreview, 'blender')
  assert.equal(route('mobile game', { dimensions: 3 }).scenePreview, 'blender')
  assert.equal(
    route('game', { scope: 'edit', dimensions: 3 }).scenePreview,
    undefined,
  )
  assert.equal(route('2D game').scenePreview, undefined)
  assert.equal(route('3D game store'), undefined)
  const fields = (role, g, editablePreviews) =>
    live(
      role,
      true,
      false,
      false,
      {},
      { game: g, items: [], labels: [], editablePreviews },
    ).required
  for (const role of ['aesthetic', 'author']) {
    assert(fields(role, game).includes('sceneProof'))
    assert(!fields(role, { previewFirst: true }).includes('sceneProof'))
    assert(fields(role, null, true).includes('editable'))
  }
  assert(fields('identity', game).includes('editable'))
})
test('reject incomplete view sets, unsafe view names, oversized or nonintegral frames', () => {
  assert.deepEqual(blender.validate({ sheet: view }, true), ['sheet'])
  for (const spec of [{ sheet: view }, { '../../bad': view }])
    assert.throws(() => blender.validate(spec, false))
  for (const v of [
    { width: 8000 },
    { frame: 1.2 },
    { camera: '' },
    { output: '/tmp' },
  ])
    assert.throws(() => blender.validate({ sheet: { ...view, ...v } }, true))
})
test('flat exports alone fail the editable design gate', (t) => {
  const dir = folder(t)
  fs.mkdirSync(path.join(dir, 'source'))
  fs.writeFileSync(path.join(dir, 'source', 'page.png'), 'flat')
  assert.throws(
    () => sources.archive({ editable: 'source' }, dir, path.join(dir, 'copy')),
    /editable drawings/,
  )
})
test('render receipts link clean play and published views to the archived source', (t) => {
  const dir = folder(t),
    src = path.join(dir, 'proof')
  fs.mkdirSync(src)
  const views = {},
    report = { engine: 'CYCLES', version: 'test', views: {} }
  for (const [i, key] of boardKeys.entries()) {
    views[key] = { ...view, frame: i + 1 }
    report.views[key] = { ...views[key], solids: 3 }
    const im = new PNG({ ...view })
    im.data.fill(255)
    for (let j = 0; j < im.data.length; j += 4) im.data[j] = (j + i) % 255
    fs.writeFileSync(path.join(src, key + '.png'), PNG.sync.write(im))
  }
  write(path.join(src, 'render.json'), report)
  write(path.join(src, 'views.json'), views)
  fs.writeFileSync(path.join(src, 'scene.blend'), 'fixture')
  write(path.join(src, 'receipt.json'), blender.inspect(src, false))
  const file = (k) => path.join(src, k + '.png')
  const payload = () => ({
    sceneProof: 'proof',
    screen: file('play'),
    secondary: file('outcome'),
    mobile: file('playMobile'),
    toolkit: file('toolkit'),
    contentViews: Object.fromEntries(
      ['setup', 'play', 'outcome'].map((k) => [
        k,
        { desktop: file(k), mobile: file(k + 'Mobile') },
      ]),
    ),
    gameArt: {
      cleanPlay: file('play'),
      interfaceProof: {
        setup: { after: file('setupAfter') },
        outcome: { after: file('outcomeAfter') },
      },
    },
  })
  const archive = (d, name) => blender.archive({}, d, dir, path.join(dir, name))
  const d = payload()
  archive(d, 'record')
  const delivery = blender.deliver(d, dir, 'A')
  assert(fs.existsSync(delivery.scene) && fs.existsSync(delivery.views))
  const wrong = payload()
  wrong.gameArt.cleanPlay = file('outcome')
  assert.throws(() => archive(wrong, 'wrong'), /raw Blender/)
  assert.throws(
    () => archive({ ...payload(), toolkit: file('setup') }, 'stale'),
    /75%/,
  )
  fs.appendFileSync(path.join(src, 'scene.blend'), 'other')
  assert.throws(() => archive(payload(), 'changed'), /renderer changed/)
})
test(
  'Blender CLI reopens a compressed scene and renders a plate',
  { skip: !process.env.APPFORGE_TEST_BLENDER },
  (t) => {
    const root = folder(t)
    const scene = path.join(root, 'model.blend')
    const spec = path.join(root, 'views.json')
    write(spec, { sheet: view })
    const start = spawnSync(
      blender.binary(),
      [
        '-b',
        '--factory-startup',
        '--python-exit-code',
        '1',
        '--python-expr',
        'import bpy; s=bpy.context.scene; s.render.engine="CYCLES"; s.cycles.samples=2; bpy.ops.wm.save_as_mainfile(filepath=' +
          JSON.stringify(scene) +
          ',compress=True)',
      ],
      { encoding: 'utf8' },
    )
    assert.equal(start.status, 0, start.stdout + start.stderr)
    blender.render(scene, spec, path.join(root, 'result'))
    blender.archive(
      {},
      { sheet: 'result/sheet.png', sceneProof: 'result' },
      root,
      path.join(root, 'record'),
      true,
    )
    assert.throws(
      () => blender.render(scene, spec, path.join(root, 'result')),
      /EEXIST/,
    )
  },
)

test('return only the affected scene and overlays to the repair artist', (t) => {
  const folderPath = folder(t)
  const screen = path.join(folderPath, 'screen.png')
  const im = new PNG({ ...view })
  im.data.fill(255)
  im.data[0] = 0
  fs.writeFileSync(screen, PNG.sync.write(im))
  const state = {
    game: { scenePreview: 'blender' },
    concepts: {
      'author-1': { screen, sceneProof: 'first', overlays: 'ink' },
      'author-2': { screen, sceneProof: 'second' },
    },
  }
  require('../plugins/appforge/lib/editorial').reopen(
    state,
    [['author-1', { action: 'change angle' }]],
    () => {},
    'author',
  )
  assert.deepEqual(Object.keys(state.rework), ['author-1'])
  assert.equal(state.rework['author-1'].sceneProof, 'first')
  assert.equal(state.rework['author-1'].overlays, 'ink')
  assert.equal(state.concepts['author-2'].sceneProof, 'second')
})
