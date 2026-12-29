const path = require('node:path')

function comparisonHtml(folder, options, brief) {
  const esc = value => String(value).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
  const link = file => esc(path.relative(folder, file).split(path.sep).map(encodeURIComponent).join('/'))
  const ru = /[а-яё]/i.test(brief)
  const copy = ru
    ? ['Сравнение вариантов', 'Компьютер', 'Телефон', 'Взаимодействие', 'Открыть сайт', 'Дизайн и итерации']
    : ['Compare designs', 'Desktop', 'Phone', 'Interaction', 'Open prototype', 'Design & iterations']
  const views = ['desktop', 'mobile', 'secondary']
  const radios = views.map((v, i) => `<input type="radio" name="view" id="${v}" ${i ? '' : 'checked'}><label for="${v}">${copy[i+1]}</label>`).join('')
  const designs = options.map(o => `<article>
    <h2>${esc(o.label)} &nbsp; ${esc(o.posture)}</h2>
    ${views.map((v, i) => `<a class="frame ${v}" href="${link(o[v])}"><img src="${link(o[v])}" alt="${esc(o.label)} · ${copy[i+1]}"></a>`).join('')}
    <nav><a href="${link(o.liveHtml)}">${copy[4]}</a><a href="${link(o.spec)}">${copy[5]}</a></nav>
    <p>${esc(o.thesis)}</p>
  </article>`).join('')
  return `<!doctype html><html lang="${ru ? 'ru' : 'en'}"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1"><title>${copy[0]}</title>
  <style>
  *{box-sizing:border-box}body{margin:auto;max-width:1820px;padding:3vw;background:#f3f4f4;color:#17191a;font:16px/1.45 system-ui,sans-serif;overflow-wrap:anywhere}
  h1{font-size:clamp(28px,4vw,56px);line-height:1.04;letter-spacing:-.04em;margin:12px 0 28px}
  h2{font-size:19px;font-weight:550;line-height:1.2;margin:16px 0}
  main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(465px,100%),1fr));gap:2.6vw;border-top:1px solid #969da3}
  input{position:absolute;opacity:0;width:1px;height:1px}
  label,nav a{display:inline-flex;min-height:44px;align-items:center;margin-right:1em;cursor:pointer}
  label{border-bottom:3px solid transparent;color:#4f5659}
  input:checked+label{border-color:currentColor;color:#1029ad}
  input:focus-visible+label,a:focus-visible{outline:3px solid #2475dc;outline-offset:3px}
  article{display:flex;flex-direction:column;min-width:0}
  .frame{display:none;background:#dfe3e5;margin-top:auto}
  #desktop:checked~main .desktop,#mobile:checked~main .mobile,#secondary:checked~main .secondary{display:block}
  img{width:100%;display:block;margin:auto}.mobile img{max-width:355px}
  nav{margin-top:12px}nav a{color:#1029ad;text-underline-offset:4px}nav a:first-child{background:#141719;color:white;text-decoration:none;padding:0 16px}
  p{color:#464d51;margin:10px 0 auto;max-width:68ch}
  @media(max-width:550px){body{padding:16px}label,nav a{font-size:14px;margin-right:12px}nav a:first-child{padding:0 10px}}
  </style><h1>${copy[0]}</h1>${radios}<main>${designs}</main></html>`
}
module.exports = comparisonHtml
