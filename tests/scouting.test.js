const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os')
const scout = require('../plugins/appforge/lib/scouting')
const fixture = require('./scouting-fixture')
function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'range-check-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return { dir, rows: fixture(dir) }
}
test('count independent products and artists, not frames, URLs or repeated authors', (t) => {
  const { dir, rows } = setup(t)
  assert.equal(scout.check(rows, dir).total, 20)
  assert.throws(() => scout.check(rows.slice(1), dir), /at least 20/)
  function reject(index, changes, reason) {
    const data = structuredClone(rows)
    Object.assign(data[index], changes)
    assert.throws(() => scout.check(data, dir), reason)
  }
  reject(
    1,
    { url: 'https://m.studio0.test/faq?tracking=foo' },
    /Repeated.*site/,
  )
  reject(3, { image: rows[1].image }, /Repeated.*frame/)
  reject(4, { category: 'social' }, /direct creator/)
  reject(
    14,
    { url: 'https://www.behance.net/gallery/1017/changed-slug' },
    /Repeated.*post/,
  )
  reject(18, { creator: '  Designer   16 ' }, /Repeated.*author/)
  reject(17, { url: 'https://dribbble.com/designers' }, /direct creator/)
  reject(
    7,
    {
      category: 'direct',
      sector: 'marketing',
      url: 'https://layers.to/layers/another',
    },
    /Social posts/,
  )
  assert.throws(
    () =>
      scout.check(
        rows.map((r) => ({ ...r, sector: 'one' })),
        dir,
      ),
    /adjacent/,
  )
  assert.throws(
    () =>
      scout.check(
        rows.map((r) => ({ ...r, date: 'archive' })),
        dir,
      ),
    /recent/,
  )
  assert.throws(() => scout.check(rows, dir, rows.slice(0, 2)), /adjacent/)
  assert.throws(() => scout.check(rows, dir, [], [rows[0]]), /social works/)
})
test('opening composition carries an assigned lead and social influence into two independently judged views', () => {
  const field = { scouting: [{ category: 'social', id: 'art' }] }
  const order = {
    aestheticLead: 'site',
    openingStudy: {
      conventional: 'Split',
      alternative: 'Spread',
      tradeoff: 'Space',
      visualRelationship: 'Photo to text',
      phonePriority: 'Question',
    },
    components: ['opening-desktop', 'opening-phone'].map((id) => ({
      id,
      sources: ['site', 'art'],
      check: 'Read ' + id,
    })),
  }
  order.transfers = order.components.flatMap((c) =>
    c.sources.map((source) => ({ source, component: c.id })),
  )
  scout.composition(order, 'site', field)
  assert.throws(
    () => scout.composition(order, 'other', field),
    /investigated lead/,
  )
  assert.throws(
    () =>
      scout.composition(
        { ...order, components: order.components.slice(0, 1) },
        'site',
        field,
      ),
    /opening-phone/,
  )
  assert.throws(
    () =>
      scout.composition(
        {
          ...order,
          transfers: order.transfers.filter((t) => t.source === 'site'),
        },
        'site',
        field,
      ),
    /creator/,
  )
  assert.throws(
    () => scout.benchmark(order, { rows: [{ axis: 'form', source: 'site' }] }),
    /whole opening/,
  )
  const pair = {
    a: 'B',
    b: 'A',
    desktop: 'Portrait and list',
    phone: 'Profile above list',
    verdict: 'similar',
  }
  assert.equal(scout.contrasts(['A', 'B'], [pair]).length, 1)
  assert.equal(
    scout.contrasts(['A', 'B'], [{ ...pair, verdict: 'distinct' }]).length,
    0,
  )
  assert.throws(() => scout.contrasts(['A', 'B', 'C'], [pair]), /every pair/)
})
test('the first two investigations diverge and one adjacent lead reaches a real assignment', (t) => {
  const { dir, rows } = setup(t)
  const s = { directions: 3 }
  const d = {
    scouting: rows,
    portfolio: { sources: [rows[0], rows[1], rows[4]] },
  }
  const submit = (...ids) => {
    d.investigations = ids.map((i) => ({ leadSourceId: rows[i].id }))
    scout.archive(s, d, dir, path.join(dir, 'archive'))
  }
  assert.throws(() => submit(0, 0, 4), /different leads/)
  assert.throws(() => submit(0, 1, 1, 4), /adjacent visual lead/)
  submit(0, 4, 1)
  assert.equal(s.scoutCounts.total, 20)
})
