// Private, offline reading copies. Native screenshots stay uncropped and never enter the product.
const fs = require('node:fs')
const path = require('node:path')
const { write } = require('./files')
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
const translator = (brief) => (ru, en) => (/[а-яё]/i.test(brief) ? ru : en)
const css = `
*{box-sizing:border-box}html{scroll-padding-top:18px}body{max-width:1700px;margin:0 auto 80px;padding:0 4vw;background:#faf9f6;color:#181919;font:clamp(15px,1.15vw,18px)/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
h1,h2,h3{line-height:1.13;font-weight:550;letter-spacing:-.032em}h1{font-size:clamp(32px,4vw,62px);margin:.7em 0 .45em}
h2{font-size:clamp(22px,2.1vw,36px);margin:1.7em 0 .5em}h3{font-size:1.25em;margin:.45em 0}
a,summary{color:#254974;text-decoration:none;font-weight:510}a:hover,summary:hover,button:hover{color:#101924;background:#edf2f6}:focus-visible{outline:2px solid;outline-offset:3px}
p{margin:.5em 0;max-width:76ch}p.lead{font-size:1.2em;line-height:1.4;max-width:68ch}
small,.meta{color:#515456;font-size:.86em}.meta,nav,.line{display:flex;align-items:baseline;gap:8px 18px;flex-wrap:wrap}
.meta,.line{justify-content:space-between}nav{margin:1em 0 1.5em}
button{color:#254974;border:0;padding:12px 0;background:none;font:inherit;cursor:pointer}
button[aria-pressed=true]{color:#151515;font-weight:730}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:36px 2vw}
article{min-width:0}article p{font-size:.94em}img{background:#eeedea;display:block;width:100%;height:clamp(260px,22vw,370px);object-fit:contain;cursor:pointer;margin-bottom:.75em}
details{margin:.75em 0}summary{cursor:pointer;list-style:none}summary::-webkit-details-marker{display:none}details[open]>summary{color:#111;font-weight:660}dt{font-weight:550;margin-top:.7em}dd{margin:0}
section.row{display:grid;grid-template-columns:1fr 1.5fr 1.25fr;gap:3vw;padding:1.25em 0}section.row h3{margin:.25em 0}
aside{padding:1em 0;margin:1.8em 0 0}aside h2{margin:.4em 0}aside p{max-width:86ch}
@media(max-width:800px){section.row{display:block}section.row div{margin-bottom:10px}img{height:auto;max-height:80vw}nav{gap:0 1em}}
@media print{body{font-size:11pt}nav{display:none}section,article{break-inside:avoid}article[hidden]{display:block}}
header{display:grid;grid-template-columns:1fr minmax(270px,37%);gap:18px 4vw;align-items:end;margin:2.5em 0 1.65em}
header h1,header p.lead{margin:0}header p.lead{font-size:1em;line-height:1.42}
.contents{display:flex;flex-wrap:wrap;gap:12px 24px;align-items:baseline}.contents a{font-size:.92em}
.index{font-variant-numeric:tabular-nums;letter-spacing:.04em}
.map{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1em 4vw}
.map details{margin:0;padding:12px 0}.map summary{text-decoration:none;font-weight:550}
.map ul{padding-left:1.2em;margin-bottom:0}.map li{white-space:pre-line}.map li+li{margin-top:.6em}
.grid article[data-category=direct] img{object-fit:cover;object-position:top;height:auto;max-height:clamp(215px,22vw,375px)}
.collection{display:grid;grid-template-columns: minmax(0,1.3fr) minmax(260px,1fr);align-items:center;gap:3vw;margin:2.5rem 0}
.collection h2{margin:.25em 0}.collection img{height:auto;max-height:52vh;object-position:center;background:none}
.collection summary{line-height:1.55}.collection details[open] .examples{margin-top:1em}.collection .examples img{object-position:center;background:none}
.examples{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1em}.examples figure{margin:0}.examples img{height:clamp(115px,11vw,200px);object-position:left center}.examples figcaption{font-size:.88em}
@media(max-width:850px){.collection{grid-template-columns:1fr}.collection img{max-height:65vw}}
.context{display:grid;grid-template-columns:1fr 1fr;gap:4vw;margin:1.5em 0}
@media(max-width:850px){header,.context,.map{grid-template-columns:1fr}header{margin-top:1.4em}.context,.map{gap:0}.contents{gap:8px 16px}.grid{gap:32px 3vw}}
`
function page(tr, title, purpose, content) {
  return (
    '<!doctype html><html lang="' +
    tr('ru', 'en') +
    '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    title +
    '</title><style>' +
    css +
    '</style><body><main><header><h1>' +
    title +
    '</h1><p class="lead">' +
    esc(purpose) +
    '</p></header>' +
    content +
    '</main></body></html>'
  )
}
function product(brief, d, dest, links = '') {
  const tr = translator(brief)
  const sections = [
    [tr('Для кого', 'Audience'), d.audience],
    [tr('Ограничения', 'Constraints'), d.constraints],
    [tr('Предположения', 'Assumptions'), d.assumptions],
    [tr('Что уточнить', 'Open questions'), d.unknowns],
  ]
    .filter(([, values]) => values.length)
    .map(
      ([title, values]) =>
        '<details><summary>' +
        title +
        '&ensp;' +
        values.length +
        '</summary><ul>' +
        values.map((v) => '<li>' + esc(v) + '</li>').join('') +
        '</ul></details>',
    )
    .join('')
  const journeys = new Map(d.journeys.map((j) => [j.id, j.goal]))
  const row = (a, b, c) =>
    '<section class="row"><div>' + a + '</div><div>' + b + '</div><div>' + c + '</div></section>'
  const label = (title, text) => '<small>' + title + '</small><p>' + esc(text) + '</p>'
  const kinds = {
    page: 'Страница',
    section: 'Раздел',
    screen: 'Экран',
    scene: 'Сцена',
    state: 'Состояние',
    level: 'Уровень',
  }
  const body =
    '<div class="contents">' +
    links +
    '<a href="#inventory">' +
    tr('Состав продукта', 'Product inventory') +
    '&ensp;' +
    d.inventory.length +
    '</a><a href="#paths">' +
    tr('Сценарии', 'Journeys') +
    '&ensp;' +
    d.journeys.length +
    '</a></div>' +
    '<div class="context"><p>' +
    esc(d.context) +
    '</p><p>' +
    esc(d.distinction) +
    '</p></div>' +
    (d.baseline?.firstQuestion
      ? '<div class="context"><div>' +
        label(tr('При первом посещении', 'On arrival'), d.baseline.firstQuestion) +
        '</div></div>'
      : '') +
    (d.baseline
      ? '<div class="context"><div>' +
        label(tr('Что должно быть привычным', 'What should feel familiar'), d.baseline.expected) +
        '</div><div>' +
        label(tr('Где уместен характер', 'Room for expression'), d.baseline.freedom) +
        '</div></div>'
      : '') +
    '<div class="map">' +
    sections +
    '</div>' +
    (d.gameSpec
      ? '<p>' +
        esc(
          [d.gameSpec.engine, d.gameSpec.inputMode, d.gameSpec.coreLoop, d.gameSpec.progression].join('<br>'),
        ) +
        '</p>'
      : '') +
    '<h2 id="paths">' +
    tr('Сценарии', 'Journeys') +
    '</h2>' +
    d.journeys
      .map((j) =>
        row(
          '<h3>' + esc(j.goal) + '</h3>',
          label(tr('Результат', 'Success'), j.success),
          label(tr('Возврат и исправление', 'Recovery'), j.recovery),
        ),
      )
      .join('') +
    '<h2 id="inventory">' +
    tr('Состав продукта', 'Product inventory') +
    '&ensp;' +
    d.inventory.length +
    '</h2>' +
    d.inventory
      .map((v, i) =>
        row(
          '<small>' +
            (d.baseline ? '' : i + 1 + ' / ') +
            tr(kinds[v.kind], v.kind) +
            '</small><h3 id="view-' +
            esc(v.id) +
            '">' +
            esc(v.title) +
            '</h3><small>' +
            v.journeys.map((id) => esc(journeys.get(id))).join('<br>') +
            '</small>',
          label(tr('Как попасть', 'Entry'), v.entry) + '<p>' + esc(v.content) + '</p>',
          label(tr('Что видно в итоге', 'Visible outcome'), v.outcome),
        ),
      )
      .join('')
  const out = path.join(dest, 'product.html')
  fs.writeFileSync(out, page(tr, tr('Карта продукта', 'Product map'), d.purpose, body))
  return out
}
// The cited post stays intact. The close-ups and captions are an aid to
// comparison, retained in the private reading copy only.
function stylePost(signal, rows, tr, dir, comparison) {
  const study = signal.collection
  if (!study) return ''
  const post = rows.find((row) => row.id === study.sourceId)
  const companions = rows
    .filter((r) => r.category === 'social' && r.id !== post.id && signal.sources.includes(r.id))
    .slice(0, 2)
    .map(
      (r) =>
        `<figure><a href="${r.image}"><img src="${r.image}" alt="${esc(r.title)}"></a><figcaption><a href="${esc(r.url)}">${esc(r.creator)}</a></figcaption></figure>`,
    )
    .join('')
  const slot = comparison && 'brand-' + (require('./commission').boldIndex(comparison.length) + 1)
  const bold = comparison?.find((o) => o.slot === slot)
  const trial =
    bold && signal.decision === 'use'
      ? `<details><summary>${tr('Проба в варианте ', 'Study in option ')}${esc(bold.label)}</summary>
       <a href="../${esc(bold.label)}/trials.png"><img loading="lazy" src="../${esc(bold.label)}/trials.png" alt="${esc(bold.name)}"></a>
       <a href="../index.html#${esc(bold.label)}">${tr('К макету', 'See the design')}</a></details>`
      : ''
  const views = study.frames
    .map((f, i) => {
      const dest = 'style-' + (i + 1) + '.png'
      fs.copyFileSync(f.crop, path.join(dir, dest))
      f.crop = dest
      return `<figure><a href="${dest}"><img src="${dest}" alt="${esc(f.cue)}"></a><figcaption>${esc(f.cue)}</figcaption></figure>`
    })
    .join('')
  return `<section class="collection" id="collection">
    <a href="${post.image}"><img src="${post.image}" alt="${esc(post.title)}"></a>
    <div><small>${tr('Подборка стиля', 'Style collection')}</small>
    <h2><a href="${esc(post.url)}">${esc(post.title)}</a></h2>
    <small>${esc(post.creator)}${post.date === 'archive' ? '' : ', ' + esc(post.date)}</small>
    <p>${esc(study.technique)}</p>
    ${companions ? `<div class="examples">${companions}</div><details><summary>${tr('Сравнить два фрагмента', 'Compare two details')}</summary><div class="examples">${views}</div></details>` : `<div class="examples">${views}</div>`}
    ${trial}<p><a href="#signal">${tr('Что подошло продукту', 'What fits this product')}</a></p></div>
  </section>`
}
function save(s, dest, { comparison = false } = {}) {
  const dir = path.join(dest, 'portfolio')
  const tr = translator(s.brief)
  const { scouting: rows, moodBoard, directions } = s.field
  const signal = structuredClone(s.field.signal)
  const destinations = (ids) =>
    ids?.length
      ? '<p>' +
        ids
          .map(
            (id) =>
              '<a href="product.html#view-' +
              esc(id) +
              '">' +
              esc(s.discovery.inventory.find((v) => v.id === id).title) +
              '</a>',
          )
          .join(', ') +
        '</p>'
      : ''
  const peers = s.field.peerTests?.map(({ crop, phone, ...t }, i) => {
    const file = 'peer-' + (i + 1) + '.png'
    fs.copyFileSync(crop, path.join(dir, file))
    if (phone) {
      t.phone = 'phone-' + (i + 1) + '.png'
      fs.copyFileSync(phone, path.join(dir, t.phone))
    }
    for (const kind of ['inside', 'beyond'])
      if (t[kind]) {
        const image = kind + '-' + (i + 1) + '.png'
        fs.copyFileSync(t[kind].image, path.join(dir, image))
        t[kind] = { ...t[kind], image }
      }
    return { ...t, crop: file }
  })
  const compare = peers
    ? '<section id="peers"><h2>' +
      tr('Как сравниваем с другими продуктами', 'Comparing the core task') +
      '</h2><p>' +
      esc(s.discovery.journeys.find((j) => j.id === s.discovery.baseline.journey).goal) +
      '</p><div class="context">' +
      peers
        .map((t) => {
          const r = rows.find((r) => r.id === t.sourceId)
          return (
            '<div><h3><a href="' +
            esc(r.url) +
            '">' +
            esc(r.title) +
            '</a></h3><a href="' +
            t.crop +
            '"><img src="' +
            t.crop +
            '" alt="' +
            esc(t.cue) +
            '"></a><p>' +
            esc(t.check) +
            '</p>' +
            (t.appearance
              ? '<p>' + esc(t.appearance.layout) + '</p><p>' + esc(t.appearance.navigation) + '</p>'
              : '') +
            (t.beyond
              ? `<h3>${esc(t.beyond.question)}</h3><a href="${t.beyond.image}"><img loading="lazy" src="${t.beyond.image}" alt="${esc(t.beyond.observed)}"></a>
              <p>${esc(t.beyond.observed)}</p><p><b>${tr('На сайте', 'For this site')}</b> ${esc(t.beyond.content)}</p>${destinations([t.beyond.target])}`
              : '') +
            (t.inside
              ? '<h3><a href="' +
                esc(t.inside.url) +
                '">' +
                esc(t.inside.action) +
                '</a></h3>' +
                '<a href="' +
                t.inside.image +
                '"><img loading="lazy" src="' +
                t.inside.image +
                '" alt="' +
                esc(t.inside.action) +
                '"></a>' +
                '<p>' +
                esc(t.inside.observed) +
                '</p><p><b>' +
                tr('Для продукта', 'For this product') +
                '</b> ' +
                esc(t.inside.carry) +
                '</p>' +
                destinations(t.inside.targets) +
                '<p>' +
                esc(t.inside.leave) +
                '</p>'
              : '') +
            (t.phone ? '<a href="' + t.phone + '">' + tr('На телефоне', 'Phone view') + '</a>' : '') +
            '</div>'
          )
        })
        .join('') +
      '</div></section>'
    : ''
  const shortlist = new Map(moodBoard.map((row) => [row.id, row.craftDnaSummary]))
  const groups = {
    all: tr('Все работы', 'All works'),
    short: tr('Отбор', 'Shortlist'),
    direct: tr('По теме', 'Products'),
    adjacent: tr('Смежные сферы', 'Adjacent disciplines'),
    social: tr('Соцсети', 'Creator posts'),
  }
  const labels = {
    current: tr('Текущая тенденция', 'Current pattern'),
    forecast: tr('Прогноз', 'Forecast'),
    aesthetic: tr('Эстетика', 'Visual affinity'),
  }
  const buttons = Object.entries(groups)
    .map(
      ([key, title]) =>
        '<button type="button" aria-pressed="' +
        (key === 'all') +
        '" data-filter="' +
        key +
        '">' +
        title +
        '&ensp;' +
        (key === 'all'
          ? rows.length
          : key === 'short'
            ? shortlist.size
            : rows.filter((r) => r.category === key).length) +
        '</button>',
    )
    .join('')
  const local = rows.map((r) => ({ ...r, image: 'scouting/' + path.basename(r.image) }))
  const cards = local
    .map((r, i) => {
      const lead = shortlist.get(r.id)
      const credit =
        esc(r.creator) + ', ' + (r.date === 'archive' ? tr('дата не указана', 'undated') : esc(r.date))
      return (
        '<article data-category="' +
        r.category +
        '" data-picked="' +
        !!lead +
        '"><a href="' +
        r.image +
        '"><img src="' +
        r.image +
        '" alt="' +
        esc(r.title) +
        '"></a>' +
        '<div class="meta"><span>' +
        groups[r.category] +
        ', ' +
        esc(r.sector) +
        (peers ? '' : '</span><span class="index">' + String(i + 1).padStart(2, '0')) +
        '</span></div>' +
        '<h3><a href="' +
        esc(r.url) +
        '" target="_blank" rel="noopener noreferrer">' +
        esc(r.title) +
        '</a></h3><small>' +
        credit +
        '</small>' +
        '<p>' +
        esc(r.observation) +
        '</p><p><b>' +
        tr('Для проекта', 'Transfer') +
        '</b>  ' +
        esc(r.transfer) +
        '</p>' +
        destinations(r.targets) +
        '<details><summary>' +
        tr('Границы заимствования', 'Limits of transfer') +
        '</summary>' +
        (lead ? '<p>' + esc(lead) + '</p>' : '') +
        '<p>' +
        esc(r.avoid) +
        '</p></details></article>'
      )
    })
    .join('')
  const collection = stylePost(signal, local, tr, dir, comparison ? s.brandComparison?.options : undefined)
  const citations = signal.sources
    .map((id) => local.find((r) => r.id === id))
    .map((r) => '<a href="' + esc(r.url) + '">' + esc(r.title) + '</a>')
    .join('<br>')
  const signals =
    '<aside id="signal"><h2>' +
    labels[signal.kind] +
    '</h2><small>' +
    citations +
    '</small><p>' +
    esc(signal.observation) +
    '</p><p><b>' +
    (signal.decision === 'use' ? tr('Берём в работу', 'Adopt') : tr('Оставляем за рамками', 'Leave out')) +
    '</b>  ' +
    esc(signal.reason) +
    '</p>' +
    (signal.trial
      ? '<p><a href="product.html#view-' +
        esc(signal.trial.screen) +
        '">' +
        esc(s.discovery.inventory.find((v) => v.id === signal.trial.screen).title) +
        '</a> ' +
        esc(signal.trial.change) +
        '</p>'
      : '') +
    '</aside>'
  const boards = comparison
    ? '<a href="../index.html">' + tr('Сравнение направлений', 'Brand boards') + '</a>'
    : ''
  const intro =
    '<div class="contents">' +
    boards +
    '<a href="product.html">' +
    tr('Карта продукта', 'Product map') +
    '</a>' +
    (collection ? '<a href="#collection">' + tr('Подборка стиля', 'Style collection') + '</a>' : '') +
    (peers ? '<a href="#peers">' + tr('Сравнение с конкурентами', 'Comparable products') + '</a>' : '') +
    '<a href="#signal">' +
    labels[signal.kind] +
    '</a></div>'
  const filter =
    '<script>for(const b of document.querySelectorAll("button"))b.onclick=()=>{const f=b.dataset.filter;for(const t of document.querySelectorAll("button"))t.setAttribute("aria-pressed",String(t===b));for(const a of document.querySelectorAll("article"))a.hidden=!(f==="all"||a.dataset.category===f||f==="short"&&a.dataset.picked==="true")}</script>'
  const index = path.join(dir, 'index.html')
  product(
    s.brief,
    s.discovery,
    dir,
    boards + '<a href="index.html">' + tr('Портфолио референсов', 'Reference portfolio') + '</a>',
  )
  write(path.join(dir, 'product.json'), s.discovery)
  const studies = directions.map(({ study, ...other }) => {
    const { subjectCrop, ...details } = study
    return { ...other, study: details }
  })
  write(path.join(dir, 'mood-board.json'), {
    ...(peers ? { peerTests: peers } : {}),
    ...(s.field.extension?.shared && { shared: s.field.extension.shared }),
    shortlist: moodBoard,
    signal,
    directions: studies,
    works: local,
  })
  fs.writeFileSync(
    index,
    page(
      tr,
      tr('Визуальное исследование', 'Visual research'),
      s.discovery.purpose,
      intro +
        collection +
        '<nav>' +
        buttons +
        '</nav><div class="grid">' +
        cards +
        '</div>' +
        compare +
        signals +
        filter,
    ),
  )
  return index
}
module.exports = { product, save }
