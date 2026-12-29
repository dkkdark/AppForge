// Local viewing aid. The PNGs stay in the research and review archives.
// No fetches, no dependency on the author's scripts, no similarity scores.
const fs = require('node:fs')
const path = require('node:path')
const { assert, inside, read } = require('./files')
function open(input) {
  if (fs.statSync(input).isFile()) {
    const packet = read(input)
    assert(
      packet.role === 'compare' && packet.data.baseline,
      'Provide a comparison packet',
    )
    return packet.data
  }
  require('./preflight').reading(input)
  const baseline = read(inside(input, 'inspection.json')).report
  const proof = read(inside(input, 'proof.json'))
  const evidence = read(inside(input, 'portfolio/sources.json')).map((s) => ({
    ...s,
    image: inside(input, 'portfolio/' + s.image),
  }))
  const views = Object.fromEntries(
    Object.keys(proof.views).map((f) => [
      path.basename(f, '.png'),
      inside(input, 'blind/' + f),
    ]),
  )
  const { order } = read(inside(input, 'plan.json'))
  return { baseline, evidence, views, order }
}
function board(input, destination, locale = 'en') {
  const { baseline, evidence, views, order } = open(input)
  const file = path.resolve(destination)
  const url = (src) =>
    path
      .relative(path.dirname(file), fs.realpathSync(src))
      .split(path.sep)
      .map(encodeURIComponent)
      .join('/')
  const data = {
    pictures: evidence.map((s) => ({
      id: s.id,
      title: s.title,
      url: url(s.image),
      caption: s.locator,
    })),
    views: Object.entries(views).map(([id, path]) => ({
      id,
      title: id,
      url: url(path),
    })),
    rows: baseline.rows,
    transfers: order?.transfers || [],
    premise: order?.premise || null,
  }
  const ru = locale === 'ru'
  const html =
    '<!doctype html><html lang="' +
    (ru ? 'ru' : 'en') +
    '"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \x27none\x27; img-src \x27self\x27 file:; script-src \x27unsafe-inline\x27; style-src \x27unsafe-inline\x27"><title>' +
    (ru ? 'Сверка с источниками' : 'Compare with sources') +
    '</title>' +
    '<style>body{font:16px/1.5 system-ui;margin:1em}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,26rem),1fr));gap:1em}figure{margin:0;min-width:0}img{display:block;width:100%;height:62vh;object-fit:contain;background:#f8f9fa}select{font:inherit;max-width:100%}small{display:block;overflow-wrap:anywhere}body:has(input:checked) a{display:block;overflow:auto;max-height:70vh}body:has(input:checked) img{width:auto;height:auto}@media(max-width:54em){img{height:34vh}}</style>' +
    '<label>' +
    (ru ? 'Критерий ' : 'Criterion ') +
    '<select id="axis"></select></label> <label><input type="checkbox"> 1:1</label><div id="premise"></div><p id="standard"></p><div id="transfers"></div><main>' +
    (ru ? ['Референс', 'Результат'] : ['Source', 'Result'])
      .map(
        (title) =>
          '<figure><label>' +
          title +
          ' <select></select></label><a><img></a><small></small></figure>',
      )
      .join('') +
    '</main><script>(' +
    String(viewer) +
    ')(' +
    JSON.stringify(data).replaceAll('<', '\\u003c') +
    ')</script></html>'
  fs.writeFileSync(file, html, { flag: 'wx' })
  return { file }
}
function viewer({ pictures, views, rows, transfers, premise }) {
  const axis = document.getElementById('axis')
  if (premise) {
    const p = document.getElementById('premise')
    const ru = document.documentElement.lang === 'ru'
    p.textContent =
      (ru ? 'Уход от шаблона: ' : 'Departure: ') +
      premise.departure +
      ' · ' +
      premise.surfaceArchetype
  }
  const labels = {
    form: 'Композиция',
    color: 'Цвет',
    type: 'Шрифт',
    mark: 'Графика',
    narrow: 'Телефон',
    technique: 'Техника',
    motion: 'Движение',
    interaction: 'Действие',
    consequence: 'Исход',
    carpentry: 'Материал',
  }
  const ru = document.documentElement.lang === 'ru'
  for (const r of rows)
    axis.add(
      new Option(
        (ru && labels[r.axis]) || r.axis.replace(/^view-/, ''),
        r.axis,
      ),
    )
  function pane(i, set) {
    const figure = document.querySelectorAll('figure')[i]
    const select = figure.querySelector('select'),
      img = figure.querySelector('img')
    for (const item of set) select.add(new Option(item.title, item.id))
    select.onchange = () => {
      const item = set[select.selectedIndex]
      img.alt = item.title
      figure.querySelector('a').href = img.src = item.url
      figure.querySelector('small').textContent = item.caption || ''
    }
    return (value) => {
      select.value = value
      if (select.selectedIndex < 0) select.value = 'screen'
      select.onchange()
    }
  }
  const source = pane(0, pictures),
    render = pane(1, views)
  axis.onchange = () => {
    const r = rows[axis.selectedIndex]
    document.getElementById('standard').textContent = r.standard
    const details = document.getElementById('transfers')
    details.replaceChildren()
    for (const t of transfers.filter((t) => t.component === r.axis)) {
      const row = document.createElement('p')
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = (ru ? 'Открыть ' : 'Open ') + t.source
      button.onclick = () => source(t.source)
      row.append(
        button,
        ' ' +
          t.take +
          ' ' +
          (ru ? 'Изменение' : 'Adaptation') +
          ' — ' +
          t.change +
          ' ' +
          (ru ? 'Исключено' : 'Excluded') +
          ' — ' +
          t.leave,
      )
      details.append(row)
    }
    source(r.source)
    const destination = r.axis.replace(/^view-/, '')
    render(
      views.some((v) => v.id === r.axis)
        ? r.axis
        : r.axis.startsWith('view-') && views.some((v) => v.id === destination)
          ? destination
          : {
              narrow: 'mobile',
              interaction: 'secondary',
              consequence: 'outcome',
            }[r.axis] || 'screen',
    )
  }
  axis.onchange()
}
module.exports = { board }
