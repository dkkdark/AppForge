// Private client comparison. Keep the assessment and cited crops out of the shipped app.
const fs = require('node:fs')
const path = require('node:path')
const { assert, inside, write, snapshot } = require('./files')
function portable(s, dir) {
  assert(
    s.brandComparison && s.stage === 'choice-kit' && s.referenceStyle,
    'Finish the board review before saving a comparison',
  )
  assert(!fs.existsSync(dir), 'Use a new folder for the private comparison')
  const branches = Object.entries(s.brands)
  const base = path.resolve(path.dirname(s.brandComparison.index), '..')
  fs.mkdirSync(dir)
  // Work on a copy. Source IDs remain public citations. Replace paths with local assets.
  const copy = { ...s, distinctBoards: true, brands: {} }
  if (s.portfolioIndex) {
    const portfolio = path.join(dir, 'portfolio')
    if (s.artDirection >= 2) {
      // Rebuild the reading copy once with live labels and real credits.
      // The internal scouting browser duplicates all six works.
      const directory = path.join(portfolio, 'scouting')
      fs.mkdirSync(directory, { recursive: true })
      for (const { image } of s.field.scouting)
        fs.copyFileSync(
          inside(base, path.relative(base, image)),
          path.join(directory, path.basename(image)),
          fs.constants.COPYFILE_EXCL,
        )
    } else snapshot(inside(base, path.relative(base, path.dirname(s.portfolioIndex))), portfolio)
    copy.portfolioIndex = s.artDirection
      ? require('./portfolio').save(s, dir, { comparison: true })
      : path.join(portfolio, 'index.html')
    if (s.productMap) copy.productMap = path.join(portfolio, 'product.html')
  }
  for (const [slot, item] of branches) {
    const label = s.brandComparison.options.find((o) => o.slot === slot).label
    assert(/^[A-Z]$/.test(label), 'Unexpected board label')
    const source = inside(base, path.relative(base, path.dirname(item.board)))
    const root = path.join(dir, label)
    fs.mkdirSync(root)
    const { board, editable, evidence, trials, ...data } = item
    for (const name of fs.readdirSync(source)) {
      if (
        /^[a-z0-9-]+\.png$/i.test(name) ||
        ['evidence.html', 'comparison.json', 'receipt.json'].includes(name)
      )
        fs.copyFileSync(inside(source, name), path.join(root, name))
    }
    snapshot(inside(source, 'editable'), path.join(root, 'editable'))
    const links = {
      board: 'board.png',
      ...(item.uses ? { uses: 'uses.png' } : {}),
      trials: 'trials.png',
      editable: 'editable',
      evidence: 'evidence.html',
    }
    write(path.join(root, 'identity.json'), { ...data, ...links })
    copy.brands[slot] = {
      ...data,
      ...Object.fromEntries(Object.entries(links).map(([k, v]) => [k, path.join(root, v)])),
    }
  }
  write(path.join(dir, 'review.json'), s.curator)
  const views = require('./opening-gallery').write(copy, dir)
  if (views) copy.openings = views
  const { index } = require('./brand-board').gallery(dir, copy, dir)
  return {
    index,
    ...views,
    boards: branches.length,
    portfolio: copy.portfolioIndex,
    productMap: copy.productMap,
    privateReview: true,
  }
}
const css = `
*{box-sizing:border-box}html{scroll-padding-top:18px}body{max-width:1820px;padding:0 3vw;margin:0 auto 65px;background:#f7f6f2;color:#151515;font:clamp(15px,1.1vw,18px)/1.45 system-ui,sans-serif;overflow-wrap:anywhere}
a{color:#254974;text-decoration:none;font-weight:510}a:hover{color:#101924;background:#edf2f6}
nav,.heading,.links{display:flex;align-items:baseline;gap:14px;justify-content:space-between;flex-wrap:wrap}
nav{padding:21px 0;border-bottom:1px solid}nav a:first-of-type{margin-left:auto}nav h1{font-size:16px;margin:0}
h2,h3{font-weight:500;line-height:1.08;letter-spacing:-.04em}h2{font-size:clamp(28px,3vw,54px);margin:24px 0}h3{font-size:clamp(22px,1.85vw,34px);margin:22px 0 12px}h2 span{font-size:.54em;vertical-align:top;display:inline-block;margin:.17em 1em 0 0;letter-spacing:0}
nav,.heading a,.links,small{font-size:14px}small{color:#625e5a}.grid,.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,510px),1fr));gap:2.6vw}.pair{grid-template-columns:minmax(0,1fr) minmax(0,2.1fr)}
img{width:100%;height:auto;display:block}section{border-top:1px solid;margin-top:45px}
.board img{max-height:min(65vw,80vh);object-fit:contain;object-position:left top}
@media(min-width:1111px){#compare{row-gap:0}#compare article{display:grid;grid-row:span 5;grid-template-rows:subgrid;padding-bottom:24px}#compare .links{align-self:start}}
.recommendation{display:grid;grid-template-columns:1fr 2fr;gap:12px 3vw;margin:22px 0 34px;border-top:1px solid;padding:18px 0 0}
.recommendation p,.recommendation h3{margin:0}.recommendation p{max-width:76ch}
@media(max-width:700px){.recommendation{display:block}.recommendation h3{margin-bottom:10px}}
.source img{max-height:28vw;object-fit:contain;object-position:left top}.colors{display:flex;height:15px;margin-top:20px}.colors i{flex:1}
.links{justify-content:flex-start}.review{color:#4d4946;max-width:88ch}article,fieldset{min-width:0}
fieldset{border:0;margin:0;padding:0}fieldset input{position:absolute;opacity:0;width:1px;height:1px}fieldset label{display:inline-block;line-height:44px;font-size:15px;color:#625e5a;margin-right:15px;border-bottom:2px solid transparent;cursor:pointer}fieldset input:checked+label{color:#151515;border-color:currentColor}fieldset input:focus-visible+label{outline:2px solid}
.sample{display:none;margin-top:18px}.sample img{height:clamp(150px,19vw,365px);object-fit:contain;object-position:left center}
input[value=both]:checked~.both,input[value=before]:checked~.before,input[value=after]:checked~.after{display:block}
ul{list-style-type:none;padding:0}li{padding:10px 0;border-top:1px solid #bbb}
@media(max-width:1110px){.board img{height:auto}.source img{max-height:50vw}.sample img{height:clamp(180px,47vw,360px)}}
@media(max-width:700px){body{padding:0 4vw}nav h1{width:100%}nav a:first-of-type{margin-left:0}.pair{display:block}.pair>div:last-child{margin-top:24px}.heading{gap:4px}.heading a{margin-bottom:15px}fieldset label{margin-right:10px;font-size:14px}.links{margin-bottom:20px}section{margin-top:32px}}`
function render({ options, link, esc, ru, url, s }) {
  if (s.artDirection >= 2) return require('./gallery-review').render({ options, link, esc, ru, url, s })
  const tr = (r, en) => (ru ? r : en)
  const picture = (src, title) => `<a href="${link(src)}"><img src="${link(src)}" alt="${esc(title)}"></a>`
  const citation = (r) => `<a href="${esc(r.url)}">${esc(r.creator)}, ${esc(r.title)}</a>`
  const portfolio = s.portfolioIndex
    ? `<a href="${link(s.portfolioIndex)}">${tr('Портфолио референсов', 'Reference portfolio')}</a>`
    : ''
  const product = s.productMap
    ? `<a href="${link(s.productMap)}">${tr('Карта продукта', 'Product map')}</a>`
    : ''
  const pick = options.find((o) => o.slot === s.curator.recommended)
  const recommendation =
    s.artDirection && pick
      ? `<aside class="recommendation"><h3>${tr('Рекомендация', 'Recommendation')} ${pick.label}</h3><div>
    <p>${esc(s.curator.fidelity[pick.slot].productFit)}</p><p class="review">${tr('Чтобы продолжить, напишите в чате букву варианта или укажите, что изменить.', 'Reply in the chat with your choice or the changes you want.')}</p>
    </div></aside>`
      : ''
  const entries = options.map(
    ({ slot, label: l, name, idea, board, evidence, review, trials, action }, i) => {
      const b = s.brands[slot],
        t = s.styleTargets[i]
      const file = (name) => path.join(path.dirname(board), name)
      const author = s.field.scouting.find((r) => r.id === t.source)
      const type = s.field.scouting.find((r) => r.id === t.typeSource)
      const typeSource =
        t.typeSource && t.typeSource !== t.source
          ? '<p>' + tr('Шрифт', 'Lettering') + '&ensp;' + (type ? citation(type) : esc(t.typeSource)) + '</p>'
          : ''
      const note = s.curator.fidelity?.[slot]?.weakestDetail
      const limit = note
        ? '<p class="review"><b>' + tr('На что обратить внимание', 'Tradeoff') + '</b>  ' + esc(note) + '</p>'
        : ''
      const fit = s.artDirection ? '<p>' + esc(s.field.directions[i].study.fit) + '</p>' : ''
      const title = `<h2><span>${l}</span>${esc(name)}</h2>`
      const assets = s.artDirection
        ? `<a href="${link(path.join(b.editable, b.artwork.entry))}">${tr('Исходник листа', 'Editable sheet')}</a><a href="${link(path.join(b.editable, b.mark))}">${tr('Знак', 'Mark')}</a>`
        : ''
      const links = `<div class="links"><a href="${link(trials)}">${tr('Пробы шрифтов', 'Type trials')}</a><a href="${link(evidence)}">${tr('Источники и замеры', 'Evidence and measurements')}</a>${assets}</div>`
      const colors = b.palette.map((c) => `<i title="${esc(c)}" style="background:${esc(c)}"></i>`).join('')
      const states = [
        ['both', tr('Вместе', 'Together'), action, b.interaction.mechanism],
        ['before', tr('До', 'Before'), file('before.png'), b.interaction.before],
        ['after', tr('После', 'After'), file('after.png'), b.interaction.after],
      ]
      return {
        card: `<article><div class="heading">${title}<a href="${link(board)}">${tr('Полный размер', 'Full size')}</a></div>
    <div class="board">${picture(board, name)}</div><div class="colors">${colors}</div><p>${esc(idea)}</p>
    <div class="links"><a href="#${l}">${tr('Сравнить с образцом', 'Compare to source')}</a><a href="${link(trials)}">${tr('Пробы шрифтов', 'Type trials')}</a></div></article>`,
        action: `<article><h3>${l} &nbsp; ${esc(name)}</h3><fieldset aria-label="${esc(name)}">
    ${states.map(([key, text], j) => `<input type="radio" name="sample-${l}" id="${l}-${key}" value="${key}" ${j === 0 ? 'checked' : ''}><label for="${l}-${key}">${text}</label>`).join('')}
    ${states.map(([key, text, src, caption]) => `<div class="sample ${key}">${picture(src, text)}<p>${esc(caption)}</p></div>`).join('')}</fieldset></article>`,
        detail: `<section id="${l}">${title}<div class="pair"><div><div class="source">${picture(file('field.png'), t.source)}</div>
    <p>${author ? citation(author) : esc(t.source)}</p>${typeSource}<p>${esc(b.typeVerdict)}</p>${links}</div><div>${picture(board, name)}</div></div>${fit}<p class="review">${esc(review)}</p>${limit}</section>`,
      }
    },
  )
  return `<!doctype html><html lang="${tr('ru', 'en')}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${tr('Сравнение направлений', 'Brand boards')}</title><style>${css}</style><body>
 <nav><h1>${tr('Сравнение направлений', 'Brand boards')}</h1>${product}${portfolio}<a href="#actions">${tr('Действия', 'Actions')}</a>${options.map((o) => `<a href="#${o.label}">${tr('Образец', 'Source')} ${o.label}</a>`).join('')}<a href="#works">${tr('Все работы', 'All works')}</a>${url ? `<a href="${esc(url)}">Figma</a>` : ''}</nav>
 <main><div class="grid" id="compare">${entries.map((o) => o.card).join('')}</div>${recommendation}
 <section id="actions"><div class="grid">${entries.map((o) => o.action).join('')}</div>
 <p class="review">${esc(s.curator.actionComparison)}</p></section>
 ${entries.map((o) => o.detail).join('')}
 <section id="works"><h2>${tr('Композиция и источники', 'Composition and sources')}</h2><p class="review">${esc(s.curator.compositionComparison || '')}</p><ul>${s.field.scouting.map((r) => `<li>${citation(r)}</li>`).join('')}</ul></section></main></body></html>`
}
module.exports = { render, portable }
