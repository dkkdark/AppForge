// Private reading copy. No external requests, captions or case for a
// direction until the viewer asks to see which work is which.
const fs = require('node:fs')
const path = require('node:path')
const { read, inside } = require('./files')
const { mix } = require('./opening-views')
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')

function write(s, dir) {
  if (!(s.artDirection >= 4 && require('./commission').needsOpening(s.discovery) && s.portfolioIndex)) return
  const root = path.dirname(s.portfolioIndex)
  const { works, peerTests } = read(path.join(root, 'mood-board.json'))
  if (!peerTests?.every((p) => p.arrival === s.discovery.baseline.arrival)) return
  const sources = peerTests.map((peer) => {
    const source = works.find((row) => row.id === peer.sourceId)
    return {
      arrival: peer.arrival,
      title: source.creator,
      url: source.url,
      opening: inside(root, source.image),
      phone: peer.phone && inside(root, peer.phone),
    }
  })
  const boards = s.brandComparison.options.map(({ label, slot }) => {
    const item = s.brands[slot]
    return { label, title: item.name, board: item.board, url: label + '/editable/demo.html' }
  })
  if (boards.some((o) => !fs.existsSync(path.join(dir, o.url)))) return
  const sets = mix(sources, boards, dir)
  if (!sets.length) return
  const ru = /[а-яё]/i.test(s.brief)
  const tr = (r, en) => (ru ? r : en)
  const items = [...sources, ...boards]
  const links = sets.map(({ width }, i) => ({
    file: i ? 'first-phone.html' : 'first.html',
    name:
      width === 390
        ? tr('Телефон', 'Phone')
        : width === 1280
          ? tr('Ноутбук', 'Laptop')
          : tr('Монитор', 'Desktop'),
  }))
  const title = tr('Первые экраны', 'First impressions')
  for (const [j, { width, height, views }] of sets.entries()) {
    const tabs =
      links.length === 1
        ? ''
        : links
            .map(({ file, name }, i) =>
              i === j ? `<span aria-current="page">${name}</span>` : `<a href="${file}">${name}</a>`,
            )
            .join('')
    const tiles = views
      .map(({ file, index }, i) => {
        const { title, url, label } = items[index]
        const name = label ? tr('Вариант ', 'Option ') + label : tr('Референс', 'Reference')
        const image = path.basename(file)
        return `<figure><a href="${image}"><img width="${width}" height="${height}" src="${image}" alt="${tr('Экран ', 'View ')}${i + 1}"></a>
        <figcaption><a href="${esc(url)}">${esc(title)}</a> <span>${name}</span></figcaption></figure>`
      })
      .join('')
    const html = `<!doctype html><html lang="${tr('ru', 'en')}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} (${links[j].name})</title><style>${css}</style></head>
<body style="--cols:${width === 390 ? views.length : 2};--w:${width}px">
<header><h1>${title}</h1><nav>${tabs}<details><summary><span class="reveal">${tr('Показать источники', 'Show sources')}</span><span class="hide">${tr('Скрыть источники', 'Hide sources')}</span></summary></details></nav></header>
<main>${tiles}</main>
<footer><p>${tr('Все страницы показаны до прокрутки в окне', 'All pages shown before scrolling at')} ${width} × ${height}. ${tr('Названия на самих сайтах сохранены.', 'Names on the sites are unchanged.')}</p>
<nav><a href="index.html">${tr('Сравнить варианты', 'Compare options')}</a><a href="portfolio/index.html">${tr('Все референсы', 'All references')}</a></nav></footer></body></html>`
    fs.writeFileSync(path.join(dir, links[j].file), html, { flag: 'wx' })
  }
  return {
    first: path.join(dir, links[0].file),
    ...(links[1] ? { phone: path.join(dir, links[1].file) } : {}),
  }
}

const css = `
*{box-sizing:border-box}
body{--gap:clamp(16px,1.7vw,32px);max-width:calc((var(--w) + var(--gap))*var(--cols) + 60px);padding:0 clamp(14px,2.4vw,36px) 2em;margin:auto;background:#fff;color:#161b22;font:16px/1.38 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
header,footer,nav,figcaption{display:flex;align-items:baseline;gap:.45em 1.5em;justify-content:space-between;flex-wrap:wrap}
nav{justify-content:flex-start}
header{padding:1em 0;background:white;position:sticky;top:0}
h1,p,figure,figcaption,details{margin:0;min-width:0}
h1{font-size:clamp(20px,1.58vw,32px);line-height:1.18;font-weight:595;letter-spacing:-.03em}
a,summary{color:#134e7a;font-weight:540;cursor:pointer;text-decoration:none}
[aria-current]{font-weight:650}
a:focus-visible,summary:focus-visible{outline:2px solid currentColor;outline-offset:3px}
a:hover,summary:hover{color:#000}
summary{list-style:none}summary::-webkit-details-marker{display:none}
main{display:grid;grid-template-columns:repeat(var(--cols),minmax(0,var(--w)));gap:var(--gap);justify-content:center}
img{display:block;width:100%;height:auto}
figure>a{display:block;scroll-margin-top:6em}
figcaption{margin-top:.65em;overflow-wrap:anywhere}
figcaption span,footer{font-size:.95em;color:#525d66}
.hide,details[open] .reveal,body:not(:has(details[open])) figcaption{display:none}
details[open] .hide{display:inline}
footer{margin-top:1.65em}footer p{max-width:65ch}
@media(max-width:1120px){main{grid-template-columns:repeat(2,minmax(0,var(--w)))}}
@media(max-width:850px){header{gap:.65em 2em}header h1{width:100%}nav{column-gap:1.15em}}
@media(max-width:620px){main{grid-template-columns:minmax(0,var(--w));row-gap:2em}header{font-size:14px}nav{column-gap:.9em}header nav a,summary{padding:.35em 0}}
@media(max-height:500px){header{position:static}}
@media print{footer,details{display:none}header{position:static}}`
module.exports = { write }
