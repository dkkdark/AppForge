// Private editorial context is kept apart from the work being assessed.
const path = require('node:path')
function credits(
  d,
  esc,
  ru,
  local = (name) => 'editable/' + name.split('/').map(encodeURIComponent).join('/'),
) {
  const files = (d.artwork?.inputs || []).filter((i) => i.kind === 'photograph')
  const rows = files.map((i) => {
    const author = esc(i.creator)
    const source = i.usage === 'client' ? author : '<a href="' + esc(i.source) + '">' + author + '</a>'
    const licence =
      i.usage === 'client'
        ? esc(i.license)
        : '<a href="' + esc(i.license) + '">' + (ru ? 'Условия' : 'Terms') + '</a>'
    return (
      '<li>' + source + ' <small>' + esc(i.file) + '</small><br>' + esc(i.rights) + ' ' + licence + '</li>'
    )
  })
  const terms = ru ? 'Лицензия' : 'Licence'
  const grouped = new Map()
  for (const i of d.artwork?.inputs || []) {
    if (i.kind !== 'font' && i.kind !== 'icon') continue
    const source = i.kind === 'icon' ? i.license : i.source
    const href = /^https?:\/\//i.test(source) ? esc(source) : local(source)
    const key = JSON.stringify([i.kind, href, i.creator, i.rights])
    const label = esc(path.basename(i.file))
    const asset = i.kind === 'icon' ? '<a href="' + esc(i.source) + '">' + label + '</a>' : label
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key).push(asset)
  }
  for (const [key, names] of grouped) {
    const [kind, href, author, rights] = JSON.parse(key)
    const title = kind === 'icon' ? (ru ? 'Значки' : 'Icons') : ru ? 'Шрифт' : 'Type'
    rows.push(
      '<li>' +
        title +
        '&ensp;' +
        names.join(', ') +
        '<br>' +
        (author ? esc(author) + '. ' : '') +
        esc(rights) +
        ' <a href="' +
        href +
        '">' +
        terms +
        '</a></li>',
    )
  }
  const note = d.provisional?.length ? d.provisional.map((v) => '<p>' + esc(v) + '</p>').join('') : ''
  return rows.length || note
    ? '<details class="credits"><summary>' +
        (ru ? 'Материалы и ограничения' : 'Materials and limits') +
        '</summary>' +
        note +
        '<ul>' +
        rows.join('') +
        '</ul></details>'
    : ''
}
const css = `
*{box-sizing:border-box}
html{scroll-padding-top:1.75rem}
body{max-width:1980px;margin:0 auto;padding:0 clamp(16px,3vw,75px) 7vw;font:clamp(16px,1.05vw,20px)/1.44 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#202122;background:#fff;overflow-wrap:anywhere}
header,nav,.resources,.title{display:flex;flex-wrap:wrap;align-items:baseline;gap:.45rem 1.35rem}
header,.title{justify-content:space-between}
header{margin:1.7rem 0 clamp(28px,3.8vw,72px)}
a{color:#254974;text-decoration:none;font-weight:510}
a:hover,summary:hover{color:#101924;background:#edf2f6}a:focus-visible,summary:focus-visible{outline:2px solid;outline-offset:3px}
h1,h2,h3,p{margin:0}h1{font-size:1.15em;font-weight:600;letter-spacing:-.02em}
h2,h3{font-weight:500;line-height:1.13;letter-spacing:-.035em;text-wrap:balance}
h2{font-size:clamp(24px,2.25vw,48px)}
h2 b,h3 b{display:inline-block;margin-right:.55em;font-weight:600}
h3{font-size:clamp(24px,2vw,40px)}
nav,.title>a,.resources,summary{font-size:.92em}
nav{row-gap:.8em}article{min-width:0}p{max-width:68ch;text-wrap:pretty}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,520px),1fr));gap:3.75rem 2.4vw}
@media(min-width:1120px){
  .pair:has(>article:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}
  .pair:has(>article:nth-child(3):last-child) .title{display:grid;grid-template-rows:1fr auto;justify-content:stretch;justify-items:start}
  .pair:has(>article:nth-child(3):last-child) h2{font-size:clamp(24px,1.9vw,38px)}
}
.title{padding-bottom:.85em}
.sheet{display:block;text-decoration:none}
img{display:block;width:100%;height:auto;object-fit:contain;object-position:top center}
.sheet img{max-height:min(86vh,71vw)}
.copy{margin-top:1.1em}
.cost{margin-top:.65em;color:#54575a}
.resources{margin-top:1.2em}
footer,.recommendation{max-width:68ch;margin:3.3em 0}
.recommendation h3{margin:0 0 .45em}
section{margin-top:3em}#use{padding-top:0}
section>p{margin-top:1em}
.explanation{margin-top:1.4em;font-size:.95em;color:#393d41}
summary{cursor:pointer;padding:.6em 0;list-style:none;color:#254974;font-weight:510}summary::-webkit-details-marker{display:none}details[open]>summary{color:#111;font-weight:660}
details{margin-top:.6em}
details p,li{margin:.5em 0;max-width:65ch}
ul{list-style:none;padding:0}
small,footer,details{color:#55595c}
fieldset{border:0;min-width:0;margin:1.25em 0 0;padding:0}
fieldset input{position:absolute;width:1px;height:1px;opacity:0}
label{display:inline-block;cursor:pointer;margin:0 1.25em .6em 0;padding:.6em 0;font-size:.95em;color:#254974;font-weight:400}
input:checked+label{color:#111;font-weight:700}input:focus-visible+label{outline:2px solid}
.evidence-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1em;align-items:start}.evidence-pair img{display:block;width:100%;height:auto;max-height:58vh;object-position:top left;margin-top:.5em}@media(max-width:620px){.evidence-pair{grid-template-columns:minmax(0,1fr)}}
.sample{display:none}input[value="uses"]:checked~.uses,input[value="before"]:checked~.before,input[value="after"]:checked~.after{display:block}
.proof{margin:1em 0;max-width:70ch}.proof summary{cursor:pointer;color:#254974}.proof p{margin:.5em 0 1em}.sample img{height:auto;max-height:min(65vh,52vw)}.sample p{margin-top:1em}
@media(min-width:1120px){
  @supports(grid-template-rows:subgrid){
    #compare{row-gap:0}
    #compare>article{display:grid;grid-template-rows:subgrid;grid-row:span 5;padding-bottom:1.75rem}
    #compare .resources,#compare .title{align-content:start}
  }
}
.open-phone{display:none}
@media(max-width:560px){.open-wide{display:none}.open-phone{display:initial}}
@media(max-width:1119px){body{max-width:910px}.sheet img,.sample img{max-height:none;height:auto}.sample img{max-height:80vh}}
@media(max-width:660px){header{margin:1.4em 0 2em}h1{width:100%}nav{gap:.65em 1em}section{margin-top:2.6em}.pair{row-gap:2.8em}.title>a{font-size:.8em}.recommendation{margin:2.6em 0}label{margin-right:1em}}
`
function render({ options, link, esc, ru, url, s }) {
  const tr = (r, e) => (ru ? r : e)
  const image = (file, alt) =>
    `<a class="sheet" href="${link(file)}"><img alt="${esc(alt)}" src="${link(file)}"></a>`
  const a = (file, label, fragment = '') => `<a href="${link(file)}${fragment}">${label}</a>`
  const post = s.field?.signal?.collection
    ? a(s.portfolioIndex, tr('Подборка стиля', 'Style collection'), '#collection')
    : ''
  const choice = options.find((o) => o.slot === s.curator.recommended)
  const title = tr('Выбор направления', 'Choose a direction')
  const first = tr('Сравнение без подписей', 'Compare without labels')
  const opening = s.openings?.phone
    ? `<span class="open-wide">${a(s.openings.first, first)}</span><span class="open-phone">${a(s.openings.phone, first)}</span>`
    : s.openings
      ? a(s.openings.first, first)
      : ''
  const entries = options.map((o) => {
    const b = s.brands[o.slot]
    const f = s.curator.fidelity[o.slot]
    const full = tr('Полный размер', 'Full size')
    const entry = path.join(b.editable, b.artwork.entry)
    const l = o.label
    const name = `<b>${l}</b>${esc(o.name)}`
    const state = (key) => path.join(path.dirname(o.board), key + '.png')
    const sample = path.join(b.editable, 'demo.html')
    const demo =
      s.artDirection >= 3 && require('node:fs').existsSync(sample)
        ? a(sample, tr('Попробовать', 'Try it'))
        : ''
    const live =
      demo &&
      require('./commission').needsOpening(s.discovery) &&
      require('node:fs').existsSync(state('entry-390'))
    const screen = live
      ? `<a class="sheet" href="${link(sample)}" aria-label="${tr('Открыть', 'Open')} ${esc(o.name)}"><picture><source media="(max-width:560px)" srcset="${link(state('entry-390'))}"><img src="${link(state('entry-1440'))}" alt="${esc(f.firstRead)}"></picture></a>`
      : image(o.board, f.firstRead)
    const views = live
      ? a(o.board, tr('Брендборд', 'Full board')) +
        (require('node:fs').existsSync(state('entry-1280'))
          ? a(state('entry-1280'), tr('На ноутбуке', 'Laptop'))
          : '') +
        a(state('entry-390'), tr('На телефоне', 'Phone'))
      : demo
    const topics =
      s.discovery?.baseline?.sections && live && require('node:fs').existsSync(state('visit-1280-1'))
        ? `<details><summary>${tr('Дальше по странице', 'Further down the page')}</summary><div class="evidence-pair">${[
            1, 2,
          ]
            .map((n) => {
              const wide = state('visit-1280-' + n),
                phone = state('visit-390-' + n)
              return `<div>${image(wide, tr('На ноутбуке', 'Laptop'))}${a(phone, tr('На телефоне', 'Phone'))}</div>`
            })
            .join('')}</div></details>`
        : ''
    const wordmark =
      b.mark === null
        ? a(state('signature'), tr('Начертание названия', 'Name treatment'))
        : a(path.join(b.editable, b.mark), tr('Знак', 'Mark'))
    const comparisons = f.peers
      ? `<details class="proof"><summary>${tr('Сравнение и типографика', 'Comparison and type')}</summary>${f.peers
          .map((item) => {
            const peer = s.field.scouting.find((r) => r.id === item.sourceId)
            const idx = s.field.peerTests.findIndex((r) => r.sourceId === item.sourceId)
            const file = path.join(path.dirname(s.portfolioIndex), 'peer-' + (idx + 1) + '.png')
            const subject = item.surface === 'board' && live ? state('entry-1440') : state(item.surface)
            const opening = (src, label) =>
              `<a href="${link(src)}">${esc(label)}<img loading="lazy" src="${link(src)}" alt="${esc(label)}"></a>`
            const view = tr('Вариант ', 'Option ') + l
            return (
              (item.visual
                ? '<div class="evidence-pair">' +
                  opening(file, peer.title) +
                  opening(subject, view) +
                  '</div><p>' +
                  esc(item.visual) +
                  '</p>'
                : '<p>' + a(file, esc(peer.title)) + '&ensp;' + a(subject, view) + '</p>') +
              '<p>' +
              esc(item.evidence) +
              '</p>'
            )
          })
          .join(
            '',
          )}${f.visit ? `<p>${esc(f.visit.desktop)}</p><p>${esc(f.visit.phone)}</p>` : ''}<p>${esc(f.optics)}</p><p>${esc(f.editTest)}</p></details>`
      : ''
    const states = [
      ['uses', tr('В работе', 'In use'), o.uses, b.interaction.mechanism],
      ['before', tr('До', 'Before'), state('before'), b.interaction.before],
      ['after', tr('После', 'After'), state('after'), b.interaction.after],
    ]
    return {
      board: `<article id="${l}"><div class="title"><h2>${name}</h2>${live ? a(sample, tr('Открыть сайт', 'Open website')) : a(o.board, full)}</div>
      ${screen}
      <div class="copy"><p>${esc(o.idea)}</p><p class="cost">${esc(f.weakestDetail)}</p></div>
      <div class="resources">${views}<a href="#use-${l}">${tr('Применение', 'In use')}</a>${a(o.evidence, tr('Айдентика и источники', 'Identity and sources'))}${a(entry, tr('Исходник', 'Source'))}</div>${topics}</article>`,
      use: `<article id="use-${l}"><div class="title"><h3>${name}</h3>${a(o.uses, full)}</div>
        <fieldset aria-label="${esc(o.name)}">
        ${states.map(([key, label], i) => `<input type="radio" name="sample-${l}" id="${l}-${key}" value="${key}" ${!i ? 'checked' : ''}><label for="${l}-${key}">${label}</label>`).join('')}
        ${states.map(([key, label, file, caption]) => `<div class="sample ${key}">${image(file, label)}<p>${esc(caption)}</p></div>`).join('')}</fieldset>
        <div class="resources">${wordmark}${a(o.trials, tr('Эскизы и шрифты', 'Sketches and type'))}${a(o.evidence, tr('Разбор', 'Details'))}</div>
        ${comparisons}${credits(b, esc, ru, (name) => link(path.join(b.editable, name)))}</article>`,
    }
  })
  const studies = options.some((o) => s.brands[o.slot].artwork.inputs.some((i) => i.usage === 'study'))
  const note = studies
    ? tr(
        'Снимки сторонних авторов использованы только для сравнения. Для публикации нужны материалы заказчика.',
        'Borrowed photographs are for private comparison only. Supply original client material before publication.',
      )
    : ''
  return `<!doctype html><html lang="${tr('ru', 'en')}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${css}</style><body>
  <header id="top"><h1>${title}</h1><nav>${opening}${a(s.portfolioIndex, tr('Референсы', 'Visual references'))}${post}${a(s.productMap, tr('Карта продукта', 'Product map'))}<a href="#use">${tr('В работе', 'In use')}</a>${url ? '<a href="' + esc(url) + '">Figma</a>' : ''}</nav></header>
  <main><div id="compare" class="pair">${entries.map((e) => e.board).join('')}</div>
  <aside class="recommendation"><h3>${tr('Рекомендация', 'Recommendation')}  ${choice.label}</h3><p>${esc(s.curator.fidelity[choice.slot].productFit)}</p>${note ? '<p class="cost">' + note + '</p>' : ''}</aside>
  <section id="use"><div class="pair">${entries.map((e) => e.use).join('')}</div>
  <p class="explanation">${esc(s.curator.actionComparison)}</p></section></main>
  <footer><p>${tr('Выберите вариант в чате или напишите, что хотите изменить.', 'Choose in the chat or describe a change.')}</p><p><a href="#top">${tr('К сравнению', 'Back to comparison')}</a></p></footer></body></html>`
}
module.exports = { render, credits }
