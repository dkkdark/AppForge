// Freeze the destinations discovered in the live product before an author sees the kit.
// A destination may be a section, a page, or a substantial state within a tool.
const { assert } = require('./files')
const text = (s) => typeof s === 'string' && s.trim()
const key = (s) => text(s) && /^[a-z][a-z0-9-]{0,55}$/.test(s)
const distinct = (values) => values.length === new Set(values).size

function validate(map, sources) {
  if (map?.scope === 'component') {
    assert(
      text(map.reason) && !map.surfaces,
      'A component-only study needs a narrow brief',
    )
    return []
  }
  const views = map?.surfaces
  assert(
    Array.isArray(views) && views.length,
    'Map the whole product in product.json',
  )
  if (map?.fullPage)
    assert(
      views.length >= 3,
      'A full-page web product needs at least three distinct destinations in product.json',
    )
  const ids = views.map((v) => v?.id)
  assert(
    ids.includes('screen') && ids.includes('secondary') && distinct(ids),
    'Name screen, secondary and each other product destination once',
  )
  const web = new Set(sources.filter((s) => s.kind === 'web').map((s) => s.id))
  for (const v of views) {
    assert(
      key(v.id) && v.id !== 'mobile' && !v.id.endsWith('-mobile'),
      'Invalid destination id',
    )
    assert(web.has(v.source), 'Missing live web precedent for ' + v.id)
    assert(
      [v.entry, v.outcome, v.returnTo].every(text),
      'Specify entry, visible outcome and continuation for ' + v.id,
    )
  }
  assert(
    distinct(
      views.map((v) => v.outcome.trim().toLowerCase().replace(/\s+/g, ' ')),
    ),
    'Repeated destination outcome',
  )
  return views
}

function commission(views, order) {
  for (const v of views) {
    const row = order.components.find((c) => c.id === 'view-' + v.id)
    assert(
      row && row.sources.includes(v.source),
      'Missing destination or its precedent: ' + v.id,
    )
  }
}

function frames(views, fullPage = false) {
  const expected = new Map()
  for (const v of views) {
    expected.set(v.id + '.png', 'desktop')
    expected.set(
      v.id === 'screen' ? 'mobile.png' : v.id + '-mobile.png',
      'phone',
    )
  }
  if (fullPage && views.length) {
    expected.set('screen-full.png', 'desktop')
    expected.set('mobile-full.png', 'phone')
  }
  return expected
}

// Fast sessions already specify realViews. Probe ids are the join between
// the scope, the producer's declaration and an asserted screenshot at each width.
function discovery(comp) {
  assert(
    comp.realViews.every((v) => key(v) && !v.endsWith('-mobile')) &&
      distinct(comp.realViews),
    'Give every realView a distinct lowercase slug for browser evidence',
  )
  assert(distinct(comp.coreFlows), 'Specify distinct core flows')
}
function delivered(comp, build, states) {
  discovery(comp)
  for (const flow of comp.coreFlows)
    assert(
      Object.hasOwn(build.implementedFlows, flow) &&
        text(build.implementedFlows[flow]),
      'Unimplemented core flow: ' + flow,
    )
  for (const id of comp.realViews) {
    assert(build.realViewsBuilt.includes(id), 'Missing planned view: ' + id)
    for (const small of [true, false]) {
      assert(
        states.some(
          (s) =>
            s.id === id &&
            s.assertions?.length &&
            s.width > 0 &&
            s.width < 700 === small,
        ),
        'Missing asserted ' + (small ? 'phone' : 'desktop') + ' view: ' + id,
      )
    }
  }
}
module.exports = { validate, commission, frames, discovery, delivered }
