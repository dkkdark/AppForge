const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { launch } = require('../plugins/appforge/lib/probe')
const review = require('../plugins/appforge/lib/design-review')

async function inspect(t, html, brief) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'surface-craft-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><meta charset="utf-8">' + html)
  return review.inspect(dir, 'index.html', brief)
}
function finding(result, name, surface, evidence) {
  const matches = result.issues.filter((i) => i.code === 'inspect-' + name && i.surface === surface)
  assert.equal(matches.length, 1, JSON.stringify(result))
  assert.equal(matches[0].blocking, false)
  assert.match(matches[0].evidence, evidence)
  return matches[0]
}
const triangle = '<svg width="12" height="10"><polygon points="1,8 6,1 11,8"/></svg>'
const logo =
  '<svg width="31" height="28"><path d="M1 22L5 2H18L24 22Z"/><rect x="1" y="24" width="23" height="2"/></svg>'

test('measure visible layers and anonymous display lines separately from trials and uses', async (t) => {
  const result = await inspect(
    t,
    `<style>
    header{position:relative;overflow:hidden;height:72px}
    header div{position:absolute;font:bold 125px/1 sans-serif;top:-16px;color:#edecf1}
    .name{font:800 48px/1 sans-serif}.continuation{font:400 27px/1 sans-serif;color:teal}
    figure{transform:rotate(-5deg);padding:12px;width:240px;background:white;border:1px solid}
    aside{height:250px;position:relative;background:teal}
    .strip{display:inline-block;padding:3px 8px;font-size:21px;background:orange}
    .corner{position:absolute;right:0;top:0}
    aside::after{content:"";position:absolute;bottom:-1px;left:40px;width:32px;height:16px;border-radius:20px 20px 0 0;background:white}
    </style>
    <main data-sheet><header><div>+03</div>Now enrolling</header>
      <div><div class="name">Radio</div><div class="continuation">for two cities</div></div>
      <figure id="paper"><svg width="240" height="130"><rect width="240" height="130" fill="teal"/></svg></figure>
      ${['London', 'Rome', 'Kyoto'].map((city) => '<div>' + triangle + city + '<span>✦</span></div>').join('')}
    </main>
    <aside data-uses><span class="strip">21.+22. März 2027</span>
      <svg class="corner" width="160" height="160" aria-hidden="true">
        <polygon points="0,0 160,0 160,160"/><text x="54" y="16" fill="white" transform="rotate(45 54 16)">Two nights</text>
      </svg>${logo.repeat(3)}</aside>
    <div data-trials><header><div>9876</div></header>placeholder content</div>`,
  )
  assert.equal(result.blocking, 0)
  for (const [name, pattern] of [
    ['backdrop-number', /\+03.*125px.*72px/],
    ['split-heading', /Radio.*for two cities.*800.*400/],
    ['tilted-frame', /#paper.*-5°.*12px/],
    ['repeated-triangle', /SVG.*×3.*12px/],
    ['repeated-glyph', /✦.*×3/],
  ])
    assert.deepEqual(finding(result, name, 'board', pattern).widths, [1600, 390])
  for (const [name, pattern] of [
    ['date-highlight', /21.\+22. März 2027.*×\d+px/],
    ['diagonal-label', /Two nights.*45°/],
    ['edge-cutout', /::after.*32×16px/],
    ['repeated-mark', /SVG path.*×3/],
  ])
    finding(result, name, 'uses', pattern)
  assert.ok(!result.issues.some((i) => i.evidence.includes('9876')))
})

test('identify adjacent repeated editorial sections and final-word changes on the phone only', async (t) => {
  const result = await inspect(
    t,
    `<style>
    h2 {font:600 36px sans-serif} section a{display:inline-block;padding:8px 14px;background:teal;color:white;text-decoration:none}
    @media(max-width:500px){
      h2 span{color:teal}
      main::before{content:"47";font-size:122px;opacity:.12;position:absolute}
      section::after{content:"◆"}
    }</style>
    <main>${['forests', 'canals', 'valleys']
      .map(
        (word) => `<section><small>Audio tours</small>
      <h2>Listen to <span>${word}</span></h2>
      <p>Discover stories recorded on location.</p><a href="/${word}">Browse recordings</a>
    </section>`,
      )
      .join('')}</main>`,
  )
  assert.equal(result.blocking, 0)
  const sequence = finding(result, 'section-sequence', 'product', /Listen to forests.*kicker.*action.*×3/)
  assert.deepEqual(sequence.widths, [1600, 390])
  for (const [code, re] of [
    ['final-word', /forests.*color.*×3/],
    ['backdrop-number', /::before.*47.*122px.*0.12/],
    ['repeated-glyph', /◆.*×3/],
  ])
    assert.deepEqual(finding(result, code, 'product', re).widths, [390])
})

test('leave usable tables, grids, controls, counters, chart axes and single editorial emphasis alone', async (t) => {
  const result = await inspect(
    t,
    `<style>
    header{background:#e76541}header>div{display:grid;grid-template-columns:1fr 1fr;border-bottom:1px solid black}
    button[aria-pressed=true]{color:white;background:#225ce2}
    h2{font-size:30px}
    main{display:grid;grid-template-columns:repeat(3,1fr)}
    output,time{position:absolute;font-size:96px;opacity:.4}
    td{border-bottom:1px solid;padding:4px} td time{position:static;font-size:22px;padding:2px 6px;background:yellow}
    .invisible{opacity:0}.clipped{position:relative;height:20px;overflow:hidden}
    .clipped span{font-size:120px;position:absolute;top:-200px;opacity:.3}
    </style>
    <header><p>Read the <a href="/rules">studio rules</a> first.</p>
     ${[2, 3, 4, 5].map((n) => `<div><span>Room ${n}</span><span>${n} seats</span></div>`).join('')}</header>
    <output>97</output><time datetime="2026">2026</time>
    <h1>The <em>river</em> survey</h1>
    <table>${[1, 2, 3]
      .map(
        (n) => `<tr><td>${logo}<time datetime="2026-07-0${n}">${n} July 2026</time></td>
      <td><button aria-pressed="true">${triangle} Book</button></td></tr>`,
      )
      .join('')}</table>
    <main>${[1, 2, 3]
      .map(
        (n) => `<article><small>Concerts</small><h2>Hall ${n}</h2><p>General admission</p>
      <a href="/tickets/${n}">Tickets</a></article>`,
      )
      .join('')}</main>
    <svg role="graphics-document" width="380" height="160">
      <path d="M0 64L120 38L250 72L360 20" fill="none" stroke="teal"/>
      <text x="40" y="80" transform="rotate(35 40 80)">February</text></svg>
    <div class="invisible">${triangle.repeat(4)}${logo.repeat(4)}</div>
    <div class="clipped"><span>21</span></div>`,
  )
  assert.equal(result.blocking, 0, JSON.stringify(result))
  assert.deepEqual(
    result.issues.filter((i) => i.code.startsWith('inspect-')),
    [],
  )
})

test('named disclosures and pagination stay usable without exempting ordinary arrow decorations', async (t) => {
  const html = `<main><details><summary>Catalogue ${triangle}</summary>Books</details>
    <button aria-expanded="false" aria-controls="details">Editions <svg class="chevron" width="12" height="9"><path d="M1 1L6 7L11 1" stroke="black"/></svg></button>
    <div id="details" hidden></div>
    <nav><button aria-label="Previous page">${triangle}</button><a href="/1">1</a><a aria-current="page" href="/2">2</a>
      <a href="/3">3</a><a href="/3" rel="next">Next →</a></nav>
    <a rel="prev" href="/1">← Назад</a>
    <p>Read about <a href="/paper">the paper ↗</a>.</p></main>`
  const browser = await launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent(html)
  const result = await review.product(page)
  assert.equal(result.issues.filter((i) => i.blocking).length, 0, JSON.stringify(result))
  finding(result, 'directional-control', 'product', /Editions/)
  assert.doesNotThrow(() => review.enforce(result, '', 'opening'))
  assert.throws(() => review.enforce(result, 'Я просил убрать все стрелки', 'opening'), /Edit visible/)
  await page.setContent(html + '<button>Book →</button><button>›</button>')
  const mixed = await review.product(page)
  assert.ok(mixed.issues.some((i) => i.code === 'arrow-glyph' && i.blocking && i.evidence === '→'))
  assert.ok(mixed.issues.some((i) => i.code === 'arrow-icon' && i.blocking))
  assert.ok(!mixed.issues.some((i) => i.evidence === '↗' && i.blocking))
})

test('read changed drawing states from one browser surface with no lookup of archived sources', async (t) => {
  const browser = await launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent(`<main data-sheet><svg id="hall" width="380" height="200" stroke="black" fill="none">
    <path d="M50 110 Q150 50 250 110"/>
    <line id="beam" x1="150" y1="90" x2="150" y2="180"/>
    <line x1="40" y1="180" x2="260" y2="180"/>
    <line x1="50" y1="110" x2="50" y2="180"/>
    <line x1="250" y1="110" x2="250" y2="180"/>
    </svg></main>`)
  const row = await review.capture(page, '[data-sheet]')
  const issues = review.assess({ board: JSON.parse(JSON.stringify(row)) })
  finding({ issues }, 'drawing-joins', 'board', /#hall.*150, 90.*10px.*check join/)
  await page.locator('#beam').evaluate((el) => el.setAttribute('y1', '80'))
  assert.deepEqual((await review.product(page)).issues, [])
  assert.deepEqual(review.assess({ board: { text: 'Meet the team', features: {} } }), [])
})

test('real ticket cutouts and deliberate display contrast stay advisory even at release', async (t) => {
  const browser = await launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.setContent(`<style>
    section{position:relative;overflow:hidden;background:navy;color:white;padding:2rem}
    section::before,section::after{content:"";position:absolute;top:50%;width:30px;height:30px;border-radius:50%;background:white}
    section::before{left:-15px}section::after{right:-15px}
    h1{font:800 38px/1 sans-serif}h1 span{font-weight:300;color:gold}
    </style>
    <section><h1>Cabin <span>seven</span></h1>
    <p>Bay Ferry, Pier 6 at 14:00</p><p>Boarding pass 24A</p></section>`)
  const proof = await review.product(page)
  finding(proof, 'edge-cutout', 'product', /section::before.*30×30px/)
  finding(proof, 'split-heading', 'product', /Cabin.*seven.*800.*300/)
  assert.ok(proof.issues.every((i) => !i.blocking))
  assert.doesNotThrow(() => review.enforce(proof, 'Ferry boarding pass with ticket notches', 'ticket'))
})

test('inspect actual last lines and the position of ink within a centred button', async (t) => {
  const result = await inspect(
    t,
    `<style>h1{font:30px/1.3 monospace;margin:0}button{font:18px Arial;text-align:center;padding:0 12px;height:52px} @media(max-width:500px){ h1{width:18.5ch}button{padding-top:18px}}</style>
  <h1>Design a roof for us</h1><button>Choose a roof</button>`,
  )
  assert.deepEqual(finding(result, 'short-last-line', 'product', /ends with “us”/).widths, [390])
  assert.deepEqual(finding(result, 'label-position', 'product', /ink centre .*below/).widths, [390])
})
test('leave deliberate breaks and multi-part controls for visual judgement', async (t) => {
  const result = await inspect(
    t,
    `<style>h2{font:32px/1 monospace}button{padding:20px 10px 0}</style>
    <h2>Design a roof for<br>us</h2><button><i>Go</i> back</button>`,
  )
  assert.ok(
    !result.issues.some((f) => ['inspect-short-last-line', 'inspect-label-position'].includes(f.code)),
  )
})
test('a search magnifier can serve a search without licensing gratuitous zoom', async (t) => {
  const search =
    '<form role="search"><input type="search" aria-label="Course"><button aria-label="Search"><svg class="magnify" width="18" height="18"><circle cx="7" cy="7" r="6"/></svg></button></form>'
  const result = await inspect(t, search)
  assert.equal(result.blocking, 0)
  const extra = await inspect(
    t,
    search +
      '<button aria-label="Zoom in"><svg class="magnify" width="18" height="18"><circle cx="7" cy="7" r="6"/></svg></button>',
  )
  assert.ok(extra.issues.some((f) => f.code === 'zoom-control' && f.blocking))
})
test('a sign in three different views stays quiet while three signs in one view require inspection', async (t) => {
  const panels = ['before', 'after', 'small']
    .map((key) => '<article data-proof="' + key + '">' + logo + '</article>')
    .join('')
  const result = await inspect(
    t,
    '<main data-sheet>' + logo.repeat(3) + '</main><div data-uses>' + panels + '</div>',
  )
  finding(result, 'repeated-mark', 'board', /×3/)
  assert.ok(!result.issues.some((f) => f.surface === 'uses' && f.code === 'inspect-repeated-mark'))
})
test('measure aligned repeated instances rather than the number of SVG use nodes', async (t) => {
  const build = (list) =>
    '<svg width="250" height="100" xmlns="http://www.w3.org/2000/svg"><defs><rect id="stamp" width="12" height="12"/></defs>' +
    list.map(([x, y]) => '<use href="#stamp" transform="translate(' + x + ' ' + y + ')"/>').join('') +
    '</svg>'
  const result = await inspect(
    t,
    '<main data-sheet>' +
      build([
        [10, 10],
        [30, 10],
        [50, 10],
        [70, 10],
      ]) +
      '</main><div data-uses>' +
      build([
        [20, 0],
        [20, 20],
        [50, 0],
        [50, 20],
      ]) +
      '</div>',
  )
  assert.ok(
    result.issues.some(
      (f) => f.surface === 'board' && f.code === 'repeated-device' && f.evidence.includes('stamp'),
    ),
  )
  assert.ok(!result.issues.some((f) => f.surface === 'uses' && f.code === 'repeated-device'))
})

test('separators belong to one result or use, while an overloaded single label stays visible', async (t) => {
  const result = await inspect(
    t,
    `<main data-sheet><ul>
    <li><button>Studio · 4 weeks</button></li>
    <li><button>Mill · 10 weeks · 12 hours</button></li>
    <li><button>Hybrid · 6 weeks</button></li></ul>
    <table><tr><td>Room · 24</td></tr><tr><td>Screen · 12</td></tr></table></main>
    <div data-uses><p>Drawing · 1 hour</p><p>Archive · 2 hours</p>
    <p>Register · <span>News</span> · Programmes · More</p></div>`,
  )
  const marks = result.issues.filter((i) => i.code === 'furniture')
  assert.deepEqual(
    marks.map((m) => m.surface),
    ['uses'],
  )
  assert.match(marks[0].evidence, /News.*Programmes/)
  assert.equal(marks[0].blocking, false)
})

test('one dot between labels is enough, even in CSS, but lists, units and explicit requests stay available', async (t) => {
  const browser = await launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  const check = async (html) => {
    await page.setContent(html)
    return review.product(page)
  }
  for (const markup of [
    '<p>Платье · 12 500 ₽</p>',
    '<p>Jacket <span>•</span> Black</p>',
    '<div>S · M · L</div>',
    '<span>AW 26</span><i>●</i><span>Available</span>',
    '<style>.price::before{content:"·"}</style><nav>Брюки <span class="price">Цена</span></nav>',
  ]) {
    const report = await check(markup)
    assert.ok(report.issues.some((f) => f.code === 'dot-separator' && f.blocking))
    assert.throws(() => review.enforce(report, 'Без точек между подписями', 'shop'), /Edit visible/)
    assert.doesNotThrow(() => review.enforce(report, 'Оставь точки между подписями', 'shop'))
  }
  const sublink = await check('<section><span style="text-decoration:underline">View Bag</span></section>')
  assert.throws(() => review.enforce(sublink, 'Без подчеркиваний', 'shop'), /Edit visible/)
  const ordinary = await check(
    '<p>Размеры</p><p>• Первый</p><p>• Второй</p><ul><li>• Третий</li></ul><p>Цена 14.99</p><p>42 Н·м</p><p>2 · 3 = 6</p><p>12 · 40 = 480</p><p>24 кг · м</p><p>123 •••• 98</p><p hidden>Blue · White</p>',
  )
  assert.ok(!ordinary.issues.some((f) => f.code === 'dot-separator'))
})
