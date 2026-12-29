const fs = require('node:fs'),
  path = require('node:path')
// The report travels with its own local PNGs. Its data is inert JSON.
module.exports = function gallery(dir, data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Обоснования дизайна</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;max-width:1800px;color:#192a24;background:#faf9f5;font:16px/1.5 system-ui,sans-serif;padding:22px 4vw}header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:12px;border-bottom:1px solid;padding-bottom:18px}h1{font:normal clamp(32px,4vw,63px)/1.07 Georgia;letter-spacing:-.04em;margin:0}a{color:inherit;text-underline-offset:.2em}h2{font-size:21px;line-height:1.2;margin:16px 0 8px}p{margin:7px 0 12px}main{display:grid;grid-template-columns: minmax(0,1.3fr) minmax(0,1fr);gap:3vw}select,input{font:inherit;background:white;color:inherit;border:1px solid #aeb8af;padding:9px;width:100%;margin:16px 0 8px;border-radius:4px}small,summary{color:#426055}figure{position:relative;margin:0;line-height:0}img{width:100%;display:block}#viewport{max-height:70vh;overflow:auto;background:#edece7}#picture{margin:auto;cursor:crosshair}i{position:absolute;outline:3px solid #e1431a;outline-offset:-2px;box-shadow:0 0 0 1px white;pointer-events:none;background:#ffb63016}aside{overflow-wrap:anywhere}#ref figure{margin:14px 0 6px;max-width:480px}details{margin-top:16px}summary{cursor:pointer}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}#parts{margin-top:0}#css{margin:28px 0;border-top:1px solid;padding-top:16px}#css p{margin:14px 0}article{border-top:1px solid #d5dad6;margin-top:18px;padding-top:12px}section{min-width:0} @media(max-width:800px){main{grid-template-columns:1fr}#viewport{max-height:50vh}}
</style>
<header><h1>Обоснования дизайна</h1><a href="decisions.json">Данные и измерения</a></header>
<main><section><select id="views" aria-label="Экран"></select><div id="viewport"><figure id="picture"></figure></div><p><small>Выберите элемент на снимке или в списке. В списке доступны и вложенные области.</small></p></section>
<aside><input type="search" id="search" placeholder="Найти кнопку, область или текст" aria-label="Поиск по текущему экрану"><select id="parts" aria-label="Элемент"></select><div id="story"></div></aside></main>
<details id="css"><summary>Все правила стилей и динамические решения</summary><div id="rules"></div></details>
<script type="application/json" id="data">${json}</script>
<script>
const $=id=>document.getElementById(id),data=JSON.parse($('data').textContent),refs=new Map(data.sources.map(r=>[r.id,r])),notes=new Map(data.decisions.map(r=>[r.id,r]))
function add(parent,tag,text){const el=document.createElement(tag);el.textContent=text||'';parent.append(el);return el}
function link(parent,href,title){const a=add(parent,'a',title);a.href=href;a.target='_blank';a.rel='noopener';return a}
function show(box,src,f,rect){
 box.replaceChildren()
 const im=add(box,'img');im.width=f.width;im.height=f.height;im.style.height='auto';im.src=src;im.alt=f.title||f.id
 const mark=add(box,'i')
 rect.forEach((v,k)=>mark.style[['left','top','width','height'][k]]=100*v/(k%2?f.height:f.width)+'%')
}
let frame
const label=p=>[p.tag,p.label,p.id].filter(Boolean).join(' · ')
function story(){
 const p=frame.parts.find(p=>p.id===$('parts').value),box=$('story')
 box.replaceChildren()
 if(!p){add(box,'p','Совпадений нет');$('picture').querySelector('i')?.remove();return}
 const d=notes.get(p.id)
 show($('picture'),frame.file,frame,p.rect)
 $('picture').style.maxWidth=frame.width+'px'
 const viewport=$('viewport')
 viewport.scrollTop=(p.rect[1]+p.rect[3]/2)*$('picture').clientWidth/frame.width-viewport.clientHeight/2
 add(box,'h2',d.choice);add(box,'p',d.why)
 for(const [k,v] of [['На телефоне',d.phone],['Поведение и состояния',d.states]]){add(box,'b',k);add(box,'p',v)}
 const detail=add(box,'details');add(detail,'summary','Геометрия и вычисленные стили');add(detail,'pre',JSON.stringify(p,null,2))
 const group=add(box,'div');group.id='ref'
 for(const c of d.citations){
 const r=refs.get(c.source),article=add(group,'article')
 link(article,r.url,r.title+' ↗');add(article,'small','  '+r.credit)
 show(add(link(article,r.image,''),'figure'),r.image,r,c.region)
 add(article,'b','Что видно в источнике');add(article,'p',c.observed)
 add(article,'b','Что перенесли и изменили');add(article,'p',c.inspiration)
 }
}
function filter(id){
 const list=$('parts'),str=$('search').value.toLowerCase();list.replaceChildren()
 for(const p of frame.parts)if(label(p).toLowerCase().includes(str))list.add(new Option(label(p),p.id))
 if(id&&[...list.options].some(o=>o.value===id))list.value=id
 story()
}
function select(){const id=$('parts').value;frame=data.frames[+$('views').value];$('search').value='';filter(id||frame.parts.find(p=>p.action)?.id)}
data.frames.forEach((f,i)=>$('views').add(new Option(f.id+' · '+f.width+' px · '+f.parts.length+' эл.',i)))
$('views').onchange=select;$('parts').onchange=story;$('search').oninput=()=>filter()
$('picture').onclick=e=>{
 const b=$('picture').getBoundingClientRect(),x=(e.clientX-b.x)*frame.width/b.width,y=(e.clientY-b.y)*frame.height/b.height
 const p=frame.parts.filter(({rect:[l,t,w,h]})=>x>=l&&x<=l+w&&y>=t&&y<=t+h).reverse().sort((a,b)=>Number(b.action)-Number(a.action)||a.rect[2]*a.rect[3]-b.rect[2]*b.rect[3])[0]
 if(p){$('search').value='';filter(p.id)}
}
$('css').hidden=!data.rules.length
$('css').ontoggle=()=>{
 if(!$('css').open||$('rules').childElementCount)return
 for(const r of data.rules){const el=add($('rules'),'article');add(el,'pre',r.keys.map((k,i)=>k+' = '+r.values[i]).join('\\n'));add(el,'p',r.reason);for(const id of r.sources){link(el,refs.get(id).url,refs.get(id).title+' ↗ ')}}
}
if(innerWidth<700){const mobile=data.frames.findIndex(f=>f.width<700);if(mobile>=0)$('views').value=String(mobile)}
select()
</script></html>`,
  )
}
