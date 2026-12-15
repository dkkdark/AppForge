const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const Ajv = require('ajv')
const readings = require('../plugins/appforge/lib/reading-list')
const { live } = require('../plugins/appforge/lib/contracts')
const { search } = require('../plugins/appforge/lib/lab')
const { route } = require('../plugins/appforge/lib/games')
const { packet } = require('../plugins/appforge/lib/session')
const game = route('mobile game')
const study = {
  gameSource: 'https://subsetgames.com/itb.html',
  levelSource: 'https://book.leveldesignbook.com/process/layout/flow',
  systems: 'loops',
  levels: 'flow',
  readingLimit: 'Publisher outline and open chapter',
  prediction: 'The extra turn permits a shortcut unless momentum was spent.',
  observation: 'Visible turn intent',
  limit: 'Static source',
  menus: {
    setup: { ref: 'a', detail: 'start', principle: 'begin' },
    outcome: { ref: 'b', detail: 'end', principle: 'retry' },
  },
}
test('reading list links English books and exercises to discovery and documentation', () => {
  const entries = readings.select()
  const doc = fs.readFileSync(
    'plugins/appforge/skills/game-studio/books.md',
    'utf8',
  )
  assert.equal(readings.select('books').length, 9)
  assert.equal(entries.length, 16)
  assert.equal(new Set(entries.map((r) => r.id)).size, entries.length)
  for (const r of entries) {
    assert.equal(new URL(r.url).protocol, 'https:')
    assert(
      doc.includes(r.url) && doc.includes(r.exercise) && doc.includes(r.title),
    )
    assert.deepEqual(readings.select(r.id), [r])
    assert(readings.select(r.topic).includes(r))
  }
  assert.throws(() => readings.select('constructor'))
  assert(search('level design flow').some((r) => r.id === 'reading-flow'))
})
test('new studies require valid exercises from both topics and preserve old schemas', () => {
  const get = (role, game) =>
    live(role, true, false, false, null, { game, labels: [], items: [] })
      .properties
  const studySchema = (game) =>
    get('research', game).investigations.items.properties.study
  const validate = new Ajv().compile(studySchema(game))
  assert(validate(study))
  assert(!validate({ ...study, levels: 'loops' }))
  assert(!validate({ ...study, systems: 'ui' }))
  assert(!validate({ ...study, readingLimit: '' }))
  assert(get('maker', game).play.required.includes('systemResult'))
  const prior = { ...game, reading: undefined }
  assert(!studySchema(prior).required.includes('systems'))
  assert(!get('maker', prior).play.required.includes('layoutResult'))
  assert(
    !get('research', undefined).investigations.items.required.includes('study'),
  )
})
test('the assigned maker must cite both readings and distinguish rule and layout results', () => {
  const urls = readings.assigned(study).map((r) => r.url)
  const d = {
    experiments: [{ techniqueSources: [study.gameSource, ...urls] }],
    play: {
      gameSource: study.gameSource,
      levelSource: study.levelSource,
      systemResult: 'Remaining turn 1',
      layoutResult: 'Reached fork B',
    },
  }
  readings.confirm(study, d)
  assert.throws(
    () => readings.confirm({ ...study, levels: 'ui' }, d),
    /Unknown levels/,
  )
  assert.throws(
    () => readings.confirm({ ...study, gameSource: 'https://example.org/' }, d),
    /selected/,
  )
  d.play.layoutResult = d.play.systemResult
  assert.throws(() => readings.confirm(study, d), /distinct/)
  d.experiments[0].techniqueSources.splice(1, 1)
  assert.throws(() => readings.confirm(study, d), /loops/)
})
test('the compact assignment sends only the selected readings to the artist and maker', () => {
  const s = {
    game,
    brief: 'game',
    scope: 'product',
    editorial: true,
    studio: true,
    discovery: { specializations: [] },
    pending: ['maker-1', 'author-1'],
    field: {
      investigations: [
        { study, sourceIds: ['a'] },
        { study: { ...study, levels: 'scale' }, sourceIds: ['b'] },
      ],
      references: [{ id: 'a' }, { id: 'b' }],
      decisions: [],
      opportunities: [],
    },
    makers: {},
    identities: {},
  }
  for (const role of s.pending) {
    const p = require('../plugins/appforge/lib/pack').brief(
      packet('.', role, s),
    )
    assert.equal(p.data.fieldwork.investigations.length, 1)
    assert(p.instructions.includes(study.levelSource))
    assert(!p.instructions.includes('/blockout/metrics'))
    assert.match(
      p.instructions,
      /documentation, research and reviews in English/,
    )
  }
})
test('English documentation and packaged learning resources exclude stale translations', () => {
  const files = ['README.md']
  for (const root of ['plugins/appforge', 'marketplace', 'docs']) {
    for (const name of fs.readdirSync(root, { recursive: true })) {
      if (/\.(md|json|html|txt)$/i.test(name)) files.push(path.join(root, name))
    }
  }
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8')
    assert.doesNotMatch(text, /\p{Script=Cyrillic}|guide-ru\.md/u, file)
    if (!file.endsWith('.md')) continue
    for (const [, link] of text.matchAll(/\]\(([^)]+)\)/g)) {
      if (/^(https?:|#|\.\.\/design\/)/.test(link)) continue
      assert(
        fs.existsSync(path.resolve(path.dirname(file), link.split('#')[0])),
        file + ' ' + link,
      )
    }
  }
})
