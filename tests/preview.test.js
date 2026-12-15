const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const { PNG } = require('pngjs')
const mod = '../plugins/appforge/lib/'
const { inspect } = require(mod + 'inspect')
const { live } = require(mod + 'contracts')
const { start, load } = require(mod + 'session')
const { admit, verify, study, medium } = require(mod + 'direction')
const { retry } = require(mod + 'editorial')
const { search } = require(mod + 'lab')
function sandbox(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'appforge-quick-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}
function draw(dir, name, rail) {
  const width = 480,
    height = 300,
    im = new PNG({ width, height })
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      im.data.writeUInt32BE(
        rail && x < 80
          ? 0x152e2aff
          : y > 175 && x > 135
            ? 0xe7a37aff
            : 0xf3eee3ff,
        4 * (width * y + x),
      )
  const file = path.join(dir, name)
  fs.writeFileSync(file, PNG.sync.write(im))
  return file
}
test('warm hues alone are advisory, a flat warm shell with a persistent dark rail needs review', (t) => {
  const dir = sandbox(t)
  const file = draw(dir, 'rail.png', true)
  const svg = path.join(dir, 'screen.svg')
  fs.writeFileSync(
    svg,
    '<svg><text font-size="52" font-family="Georgia">Letters</text></svg>',
  )
  assert(!inspect(draw(dir, 'plain.png', false), svg).defaultCombination)
  assert.equal(inspect(file).defaultCombination.darkRailPixels, 80)
  assert.equal(inspect(file, svg).defaultCombination.displaySerif, 'observed')
  const state = { atlases: { slot: { study: { element: 'stamp' } } } }
  const proposal = {
    screen: file,
    applications: { stamp: { view: 'screen', region: [40, 45, 92, 80] } },
    inspection: inspect(file),
  }
  assert.throws(() => verify(state, 'slot', proposal), /Default visual/)
  proposal.intentionalDefault =
    'Preserve supplied brand and existing navigation'
  verify(state, 'slot', proposal)
  assert(proposal.inspection.needsExceptionReview)
})
test('real subject evidence is assigned independently and required photos cannot become excuses', (t) => {
  const dir = sandbox(t),
    s = {
      directions: 2,
      editor: { photography: { need: 'compare' } },
      atlases: {},
      field: { references: [], investigations: [{ sourceIds: ['a'] }] },
    }
  assert.equal(medium(s, 'aesthetic-1'), 'photo study')
  assert.equal(medium(s, 'aesthetic-2'), 'open')
  const d = {
    study: {
      gameOrProductRef: 'a',
      method: 'https://example.org/study',
      element: 'stamp',
      spatialRule: 'stagger',
    },
    elements: { stamp: {} },
    art: { file: 'art.png' },
    web: { file: 'web.png' },
  }
  assert.throws(() => study(s, 'aesthetic-1', d), /photograph/)
  d.photoGap = {
    source: 'https://example.org/collection',
    reason: 'No permitted use',
  }
  study(s, 'aesthetic-1', d)
  s.editor.photography.need = 'required'
  assert.throws(() => study(s, 'aesthetic-1', d), /photograph/)
  delete d.photoGap
  draw(dir, 'art.png', true)
  draw(dir, 'web.png', true)
  d.photo = {
    file: 'photo.png',
    source: 'supplied:photo',
    rights: 'test',
    subject: 'pier',
  }
  const archive = () => path.join(dir, 'photo.png')
  draw(dir, 'photo.png', true)
  assert.throws(
    () => study(s, 'aesthetic-1', d, archive, dir),
    /research captures/,
  )
  draw(dir, 'photo.png', false)
  study(s, 'aesthetic-1', d, archive, dir)
})
test('3D evidence must refer to an assigned game, a modeled part and distinct construction rules', () => {
  const s = {
    atlases: {},
    game: { scenePreview: 'blender' },
    field: {
      references: [{ id: 'game', source: 'https://example.itch.io/product' }],
      investigations: [{ sourceIds: ['game'] }],
    },
  }
  const d = {
    elements: { tool: {} },
    study: {
      element: 'tool',
      gameOrProductRef: 'wrong',
      method: 'https://example.org/method',
      silhouette: 'wedge',
      edges: 'wedge',
      lightAndSurface: 'fabric',
      detailBudget: 'at contact',
    },
  }
  assert.throws(() => study(s, 'aesthetic-1', d), /capture/)
  d.study.gameOrProductRef = 'game'
  assert.throws(() => study(s, 'aesthetic-1', d), /different geometry/)
  d.study.edges = 'crisp bevel'
  study(s, 'aesthetic-1', d)
  s.atlases.other = d
  assert.throws(() => study(s, 'aesthetic-1', d), /distinct construction/)
  assert(
    search('blender stylized silhouette').some((x) => x.id === 'shape-family'),
  )
  assert(
    search('photography portrait subject crop').some(
      (x) => x.id === 'photographic-sequence',
    ),
  )
})
test('a joint ballot keeps every similarity layer and game first read, local defects reopen just one slot', (t) => {
  const dir = sandbox(t),
    root = path.join(dir, 'run')
  start(root, '3D game')
  const s = load(root)
  assert.equal(s.preview, 'quick')
  assert.throws(
    () => start(path.join(dir, 'bad'), 'site', { preview: 'skip' }),
    /quick or full/,
  )
  const schema = live('jury', true, true, false, null, {
    preview: s.preview,
    visual: true,
    labels: ['A', 'B'],
    game: s.game,
    items: ['play'],
  })
  assert.deepEqual(schema.properties.layers.required, [
    'mark',
    'typography',
    'navigation',
    'actions',
    'glyphs',
    'color',
    'composition',
  ])
  for (const k of ['risks', 'distinctPremises', 'substitution', 'admission'])
    assert(schema.required.includes(k))
  assert(
    schema.properties.admission.properties.A.required.includes('interfaceRead'),
  )
  const screen = draw(dir, 'one.png', true)
  const gameArt = { interfaceProof: { exchange: null } }
  s.concepts = {
    'author-1': { screen, gameArt },
    'author-2': { screen, gameArt, sceneProof: 'prior' },
  }
  s.ballot = { A: 'author-1', B: 'author-2' }
  const read = (actionable) => ({
    decision: 'pass',
    defects: [],
    repairStage: 'author',
    action: 'adjust',
    interfaceRead: {
      exchange: null,
      tests: {},
      setup: { actionable, action: 'unclear' },
      outcome: { actionable: true },
    },
  })
  const d = { choice: 'A', admission: { A: read(true), B: read(false) } }
  admit(s, d)
  assert.equal(d.admission.B.decision, 'revise')
  assert(
    retry(s, d, (s, role, tasks) => {
      assert.equal(role, 'author')
      assert.deepEqual(tasks, ['author-2'])
    }),
  )
  assert(s.concepts['author-1'])
  assert.equal(s.rework['author-2'].sceneProof, 'prior')
})
