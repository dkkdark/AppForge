const test = require('node:test')
const assert = require('node:assert/strict')
const { launch } = require('../plugins/appforge/lib/probe')
const visual = require('../plugins/appforge/lib/design-review')
const { navigation } = require('../plugins/appforge/lib/task-comparison')
const { relatedPalette } = require('../plugins/appforge/lib/reference-style')

const peer = { sourceId: 'shop', arrival: 'introduction', appearance: { filled: 'none', outlined: 'none' } }
const styleTarget = { source: 'shop', colors: [{ role: 'Paper', measured: '#FFFFFF', value: '#FCFAF3' }] }
function mismatch(lines, brief = '', context = { styleTarget }, source = peer) {
  return navigation(source, lines, brief, context).some(
    (i) => i.blocking && i.code === 'reference-action-colour',
  )
}

test('Review the combination on arrival, respect the actual brief and measured source', async (t) => {
  const browser = await launch()
  t.after(() => browser.close())
  const p = await browser.newPage()
  const visit = async (html, bg = '#fcfaf3') => {
    await p.setContent(
      '<style>body{background:' +
        bg +
        ';min-height:100vh}a{color:#c72a21;display:block;padding:8px}button{background:#213b30;color:white;padding:10px}</style>' +
        html,
    )
    return visual.product(p)
  }
  const heading = '<h1>Dinner <i>for two</i></h1>'
  const quote = '<button>Request a quote</button>'
  const link = '<a href="#hours">Book</a>'
  const editorial = await visit(heading)
  assert.ok(!editorial.issues.some((f) => f.code === 'inspect-italic-heading'))
  assert.throws(() => visual.enforce(editorial, 'no italics', 'entry'))
  const dinner = await visit(heading + quote + quote)
  assert.ok(dinner.issues.some((i) => i.code === 'inspect-opening-colours' && !i.blocking))
  assert.equal(dinner.lines.opening.colour, '#213B30')
  assert.ok(mismatch(dinner.lines))
  assert.throws(() => visual.enforce(dinner, 'убери курсив', 'entry'))
  assert.doesNotThrow(() => visual.enforce(dinner, 'оставь курсив', 'entry'))
  const shop = await visit(link.repeat(5), '#f6f3ea')
  assert.equal(shop.lines.opening.count, 5)
  assert.ok(mismatch(shop.lines))
  assert.ok(!mismatch(shop.lines, 'оставь бежевый фон'))
  assert.ok(!mismatch(shop.lines, '', { styleTarget, referenceMode: 'identity' }))
  assert.ok(!mismatch(shop.lines, '', { styleTarget: { ...styleTarget, source: 'elsewhere' } }))
  assert.ok(
    !mismatch(shop.lines, '', {
      styleTarget: { ...styleTarget, colors: [{ role: 'ground', measured: '#FFF1D2' }] },
    }),
  )
  assert.ok(!mismatch(shop.lines, '', { styleTarget }, { ...peer, arrival: 'workspace' }))
  assert.ok(!mismatch(shop.lines, '', { styleTarget }, { ...peer, appearance: { filled: 'repeated' } }))
  for (const reading of [
    await visit(heading + quote),
    await visit(link.repeat(5), 'white'),
    await visit(link + '<div style="height:120vh"></div>' + link.repeat(4)),
    await visit('<form>' + quote.repeat(4) + '</form>'),
    await visit(
      '<div style="background-image:linear-gradient(beige,beige);height:120vh">' + link.repeat(5) + '</div>',
      'white',
    ),
  ])
    assert.equal(reading.lines?.opening, undefined)
})

test('Independent contrast adjustments cannot compound indefinitely', () => {
  const chip = { sampled: '#FFFFFF', value: '#DADADA' }
  assert.equal(relatedPalette(['#BBBBBB'], [chip]), false)
  assert.equal(relatedPalette(['#DADADA'], [chip]), true)
  assert.equal(relatedPalette(['#BBBBBB'], [{ value: chip.value }]), true)
})
