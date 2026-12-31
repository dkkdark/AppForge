const {chromium}=require('playwright-core')
const {hash,read,write,assert,inside,files}=require('./files')
const path=require('node:path'),fs=require('node:fs')
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.avif':'image/avif','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.otf':'font/otf','.mp3':'audio/mpeg','.wav':'audio/wav','.wasm':'application/wasm'}
const origin='https://product.invalid/'
// Recheck the same measured transition when reading a saved proof.
function continuous(frames,reduced){
 if(!Array.isArray(frames)||frames.length!==16||!frames.every((v,i)=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&(!i||v[0]>=frames[i-1][0])))return false
 const jumps=frames.slice(1).map((v,i)=>Math.abs(v[1]-frames[i][1])),total=jumps.reduce((a,b)=>a+b,0)
 return reduced?total<0.01:total>=0.01&&Math.max(...jumps)/total<0.85
}
function binary(){
 const candidates=process.env.APPFORGE_CHROME ? [process.env.APPFORGE_CHROME] : [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',chromium.executablePath(),
 ]
 return candidates.find(f=>fs.existsSync(f)&&fs.statSync(f).isFile())
}
async function launch(){
 const bin=binary()
 if(process.env.APPFORGE_CHROME)assert(bin,'Set APPFORGE_CHROME to the Chrome or Chromium executable')
 return chromium.launch({executablePath:bin,chromiumSandbox:true})
}
// This function executes in the page. Store structured observations separately from judgments.
function observe(){
 const elements=[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length)
 const boxes=elements.filter(e=>e.matches('main,nav,header,section,figure,article,img,h1,h2,h3,p,button,a,input,select,output,canvas,svg,table,[role],[data-observe]')).slice(0,160).map(e=>{
  const r=e.getBoundingClientRect(),s=getComputedStyle(e)
  // Screen-reader status text and off-focus skip links are clipped on purpose.
  const srOnly=r.width<=1&&r.height<=1&&['absolute','fixed'].includes(s.position)&&(s.clipPath==='inset(50%)'||s.clip==='rect(0px, 0px, 0px, 0px)')
  return {tag:e.localName,role:e.getAttribute('role'),rect:[r.x,r.y,r.width,r.height].map(Math.round),
  hidden:s.visibility!=='visible'||s.opacity==='0'||!!(document.querySelector('dialog:modal')&&!e.closest('dialog:modal')),
  headingColors:e.matches('h1,h2')?new Set([e,...e.querySelectorAll('*')].filter(n=>n.getClientRects().length&&Array.from(n.childNodes).some(t=>t.nodeType===3&&t.textContent.trim())).map(n=>getComputedStyle(n).color)).size:undefined,
  css:Object.fromEntries('fontFamily fontSize fontWeight fontStyle textTransform letterSpacing lineHeight color backgroundColor borderRadius display gap padding transitionTimingFunction transitionDuration animationDuration transform'.split(' ').map(k=>[k,s[k]])),
  clipped:!srOnly&&e.scrollWidth>e.clientWidth+2&&['hidden','clip'].includes(s.overflowX)&&s.textOverflow!=='ellipsis',
  focus:document.activeElement===e}
 })
 return {boxes,elements:elements.length,overflow:document.documentElement.scrollWidth>innerWidth+1,fonts:document.fonts.status,
  renderer:[...document.querySelectorAll('canvas,svg,video')].map(e=>e.localName),
  navigationMs:performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd,
  activeAnimations:document.getAnimations().filter(a=>a.playState==='running').length}
}
async function action(page,s,phone){
 const target=s.selector?page.locator(s.selector):null
 switch(s.action){
 case undefined: break
 case 'activate':
  if(phone)await target.tap()
  else{
   for(let i=0;i<100&&!await target.evaluate(el=>el===document.activeElement);i++)await page.keyboard.press('Tab')
   assert(await target.evaluate(el=>el===document.activeElement),'Keyboard cannot reach '+s.selector)
   await page.keyboard.press(s.key||'Enter')
  }break
 case 'fill':await target.fill(s.value);break
 case 'select':await target.selectOption(s.value);break
 case 'key':await page.keyboard.press(s.key);break
 case 'hover':await target.hover();break
 case 'click':await target.click();break
 case 'reload':await page.reload();break
 case 'scroll':await target.scrollIntoViewIfNeeded();break
 case 'recover':
  assert(await target.evaluate(canvas=>new Promise(resolve=>{
    const gl=canvas.getContext('webgl2')||canvas.getContext('webgl'),ext=gl?.getExtension('WEBGL_lose_context')
    if(!ext)return resolve(false)
    setTimeout(()=>resolve(false),2200)
    canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),50),{once:true})
    canvas.addEventListener('webglcontextrestored',()=>resolve(!gl.isContextLost()),{once:true})
    ext.loseContext()
  })),'Context did not recover');break
 default:throw Error('Unknown action '+s.action)
 }
}
async function expect(page,check,fullPage){
 const el=page.locator(check.selector)
 await el.waitFor({state:check.hidden?'hidden':'visible'})
 if(check.hidden)return false
 const actual=check.attribute?await el.getAttribute(check.attribute):check.value!==undefined?await el.inputValue():(await el.innerText()).trim()
 if(check.equals!==undefined||check.value!==undefined)assert(actual===(check.equals??check.value),check.selector+' expected '+(check.equals??check.value)+' got '+actual)
 // Playwright's visible state can include transparent or off-screen content.
 // Record whether an assertion was visible in the actual capture.
 return el.evaluate((element,full)=>{
  const b=element.getBoundingClientRect()
  return element.checkVisibility({opacityProperty:true,visibilityProperty:true}) &&
   b.right>0&&b.left<innerWidth&&(full||b.bottom>0&&b.top<innerHeight)
 },!!fullPage)
}
async function serveLocal(context,source,entry,manifest){
   await context.routeWebSocket('**/*',ws=>ws.close())
   await context.route('**/*',route=>{
    try{
     const url=new URL(route.request().url()),rel=decodeURIComponent(url.pathname.slice(1))||entry
     if(url.origin+'/'!==origin||!Object.hasOwn(manifest,rel))return route.abort()
     return route.fulfill({path:inside(source,rel),contentType:mime[path.extname(rel)]||'application/octet-stream'})
    }catch{return route.abort()}
   })
   return origin+entry
}
async function run(source,plan,out,{browser,remote=false}={}){
 const own=!browser
 assert(plan.steps?.length>0 && plan.steps.length<=64,'Specify 1–64 checkpoints')
 const entry=plan.entry||'index.html'
 if(remote)assert(new URL(source).protocol==='https:','Only authorized public HTTPS references')
 else inside(source,entry)
 const manifest=remote?null:files(source)
 const report={version:1,kind:remote?'reference':'runtime',source:remote?source:hash(JSON.stringify(manifest)),plan,states:[],errors:[]}
 fs.mkdirSync(out,{recursive:false})
 browser??=await launch()
 report.browser=browser.version()
 try{
 for(const width of plan.widths||[1366,390])for(const reduced of plan.motion?[false,true]:[false]){
  const phone=width<700
  const context=await browser.newContext({viewport:{width,height:phone?844:900},hasTouch:phone,isMobile:phone,reducedMotion:reduced?'reduce':'no-preference',serviceWorkers:'block',acceptDownloads:false})
  const page=await context.newPage()
  page.setDefaultTimeout(4000)
  page.on('pageerror',err=>report.errors.push(err.message))
  if(!remote){
   await serveLocal(context,source,entry,manifest)
  }
  try{
   await page.goto(remote?source:origin+entry,{waitUntil:'domcontentloaded',timeout:20000})
   await page.evaluate(()=>document.fonts.ready)
   let opening=true
   for(const step of plan.steps){
    if(step.only&&step.only!==(phone?'touch':'keyboard'))continue
    const row={width,height:phone?844:900,reduced,id:step.id,mode:phone?'touch':'keyboard',assertions:step.checks||[],frames:[]}
    report.states.push(row)
    try{
     const start=Date.now()
     await action(page,step,phone)
     row.actionMs=Date.now()-start
     if(step.motion){
      row.frames=await page.locator(step.motion.selector).evaluate(async(e,key)=>{
       const samples=[]
       for(let i=0;i<16;i++){
        await new Promise(requestAnimationFrame)
        const r=e.getBoundingClientRect()
        samples.push([performance.now(),key==='opacity'?Number(getComputedStyle(e).opacity):key==='scrollLeft'?e.scrollLeft:r[key]])
       }return samples
      },step.motion.property||'x')
      assert(continuous(row.frames,reduced),'Motion continuity or reduced-motion failure')
     }
     if(step.waitMs)await page.waitForTimeout(Math.min(5000,step.waitMs))
     row.visibleAssertions=[]
     for(const check of row.assertions)row.visibleAssertions.push(await expect(page,check,step.fullPage))
     row.outcomeMs=Date.now()-start
     if(step.maxMs)assert(row.outcomeMs<=step.maxMs,'Exceeded response budget')
    }catch(e){report.errors.push(step.id+' '+e.message.slice(0,400))}
    Object.assign(row,await page.evaluate(observe))
    if(!remote){
      row.presentation=await require('./design-review').product(page,step)
      if(step.region)row.region=step.region
      else{
        row.fullPage=!!step.fullPage
        row.parts=await page.evaluate(require('./screen-evidence').measure,row.fullPage)
      }
    }
    if(row.overflow||row.boxes.some(b=>b.clipped))report.errors.push(step.id+' overflow or clipped region at '+width)
    row.file='view-'+report.states.length+'.png'
    const options={path:path.join(out,row.file)}
    const bytes=step.region?await page.locator(step.region).screenshot(options):await page.screenshot({...options,fullPage:!!step.fullPage})
    row.digest=hash(bytes)
    if(row.parts)row.partsDigest=hash(JSON.stringify([row.digest,row.parts]))
    if(!remote && !reduced && opening && !step.region){
      opening=false
      const file='structure-'+report.states.length+'.png'
      const stripped=await page.screenshot({path:path.join(out,file),fullPage:!!step.fullPage,
       style:'img,video,canvas,svg,iframe,object {visibility:hidden!important} *,*::before,*::after {background-image:none!important;transition:none!important}'})
      row.structure={file,digest:hash(stripped)}
      const quiet='quiet-'+report.states.length+'.png'
      const plain=await page.screenshot({path:path.join(out,quiet),fullPage:!!step.fullPage,
       style:`*,*::before,*::after {transition:none!important;box-shadow:none!important;text-shadow:none!important}
         button,a,[role=button],[role=tab],img,article,figure {border-radius:0!important}
         h1 *,h2 * {color:inherit!important;font-style:inherit!important}
         button::after,a::after,button::before,a::before {border-style:none!important}
         h1,h2,small,span,p {letter-spacing:normal!important;text-transform:none!important}`})
      row.quiet={file:quiet,digest:hash(plain)}
    }
    row.accessibility=await page.locator('body').ariaSnapshot().then(t=>t.slice(0,8000))
   }
  }catch(e){report.errors.push(e.message.slice(0,500))}
  finally{await context.close()}
 }
 }finally{if(own)await browser.close()}
 report.passed=report.errors.length===0&&report.states.length>0
 write(path.join(out,'report.json'),report)
 return report
}
module.exports={run,launch,serveLocal,binary,continuous}
