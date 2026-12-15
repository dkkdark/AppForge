const {launch}=require('../../plugins/appforge/lib/probe')
const {files,hash}=require('../../plugins/appforge/lib/files')
const fs=require('node:fs'),path=require('node:path')
const source='evidence/takt/product'
const out=path.join(__dirname,process.argv[2]||'extended')
fs.mkdirSync(out)
const report={who:'runtime_forward',source:hash(JSON.stringify(files(source))),checks:[],errors:[]}
function check(label,pass,details){
 report.checks.push({label,pass,details})
 if(!pass)report.errors.push(label)
}
;(async()=>{
 const b=await launch()
 try{
 report.version=b.version()
 const context=await b.newContext({hasTouch:true,isMobile:true,reducedMotion:'reduce',viewport:{width:320,height:680}})
 await context.route('**/*',r=>r.request().url()==='https://product.invalid/'?r.fulfill({path:path.resolve(source,'index.html'),contentType:'text/html; charset=utf-8'}):r.abort())
 const page=await context.newPage()
 page.on('pageerror',err=>report.errors.push(err.message))
 page.setDefaultTimeout(4800)
 await page.addInitScript(()=>{
  window.pcm=[]
  const connect=GainNode.prototype.connect
  let proc
  GainNode.prototype.connect=function(node,...args){
   if(node===this.context.destination){
    if(!proc){
     const ctx=this.context
     window.rate=ctx.sampleRate
     proc=ctx.createScriptProcessor(2048,1,1)
     proc.onaudioprocess=e=>{
      const data=e.inputBuffer.getChannelData(0)
      for(let i=0;i<data.length;i++)pcm.push(data[i])
     }
     proc.connect(ctx.destination)
    }
    connect.call(this,proc)
   }
   return connect.call(this,node,...args)
  }
  window.events=()=>{
   const pulses=[]
   for(let i=0;i<pcm.length;i++)if(Math.abs(pcm[i])>.015){
     let prev=pulses.at(-1)
     if(!prev||i-prev.last>rate*.08){prev={at:i/rate,peak:0};pulses.push(prev)}
     prev.last=i;prev.peak=Math.max(prev.peak,Math.abs(pcm[i]))
   }
   return pulses.map(({at,peak})=>({at,peak}))
  }
 })
 await page.goto('https://product.invalid/')
 const pad=i=>'.pad:nth-child('+i+')'
 const get=sel=>page.getAttribute(sel,'aria-pressed')
 const ss=name=>page.screenshot({path:path.join(out,name+'.png'),fullPage:true})
 await page.tap('#accent')
 const first=await get(pad(1))
 await page.tap(pad(1))
 const after=await get(pad(1))
 check('Accent off, press visually unselected beat 1, accent 1 is selected',first==='false'&&after==='true',{first,after,accent:await get('#accent'),fifth:await get(pad(5))})
 await ss('accent')
 await page.evaluate(()=>localStorage.clear())
 await page.reload()
 await page.selectOption('#meter','3/4')
 await page.selectOption('#gap','2')
 await page.tap(pad(3))
 await page.fill('#bpm','200')
 await page.tap('#go')
 await page.waitForFunction(()=>document.querySelector('#cue').textContent.includes('Тишина'))
 await ss('silent')
 await page.waitForFunction(()=>events().length>=9)
 await page.tap('#go')
 await page.waitForTimeout(500)
 const ev=await page.evaluate(()=>events())
 check('PCM for 3/4 at 200 bpm, 2 audible bars, 1 silent, then return, stop',ev.length===9&&ev.every(({at,peak},i)=>Math.abs(at-ev[0].at-[0,.3,.6,.9,1.2,1.5,2.7,3,3.3][i])<.003&&(peak>.24)===(i%3!==1)),ev)
 await page.reload()
 const restored=await page.evaluate(()=>[document.querySelector('#go').ariaLabel,...['bpm','gap','meter'].map(id=>document.getElementById(id).value),document.querySelector('.pad:nth-child(3)').ariaPressed])
 check('Reload retained custom gap, bpm, meter, accent without running',restored.join()==='Начать,200,2,3/4,true',restored)
 await page.tap('#go')
 await page.waitForFunction(()=>events().length>=1)
 await page.fill('#bpm','150')
 await page.waitForFunction(()=>events().length>=5)
 await page.tap('#sound')
 await page.waitForTimeout(900)
 const ev2=await page.evaluate(()=>events())
 check('Change tempo during playback, then mute while visuals run',ev2.length===5&&Math.abs(ev2[4].at-ev2[2].at-.8)<.003&&await page.isVisible('.live'),ev2)
 await page.reload()
 check('Reload while running resets and retains mute',await page.getAttribute('#go','aria-label')==='Начать'&&await get('#sound')==='false'&&await page.inputValue('#bpm')==='150')
 await page.tap('#help')
 await page.keyboard.press('Escape')
 check('Help dialog returns focus on escape',await page.evaluate(()=>document.activeElement.id==='help'))
 await page.focus('#bpm')
 await page.keyboard.press('Home');await page.keyboard.press('ArrowLeft')
 const readDigits=()=>page.innerText('#digits')
 const low=await readDigits()
 await page.keyboard.press('End');await page.keyboard.press('ArrowRight')
 const high=await readDigits()
 check('Keyboard boundary values',low==='30'&&high==='240',{low,high})
 await page.evaluate(()=>localStorage.setItem('takt-1','{invalid'))
 await page.reload()
 check('Corrupt persisted state returns to usable defaults',await page.inputValue('#bpm')==='108')
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('Storage disabled')}})
 await page.fill('#bpm','132')
 check('Failed save shows feedback',/не сохранены/.test(await page.innerText('#message')))
 await page.evaluate(()=>{window.AudioContext=class{constructor(){throw Error('Audio unavailable')}}})
 await page.tap('#go')
 check('Audio unavailable leaves stopped with feedback',/Не удалось/.test(await page.innerText('#message'))&&await page.getAttribute('#go','aria-label')==='Начать')
 await page.reload()
 await page.keyboard.press('Space')
 await page.waitForSelector('.live')
 await page.goto('about:blank')
 await page.goBack()
 check('Navigate away and return stopped',await page.getAttribute('#go','aria-label')==='Начать'&&!await page.isVisible('.live'))
 await page.selectOption('#gap','3')
 for(const width of [320,360,760,790,820,1024]){
  await page.setViewportSize({width,height:800})
  const bounds=await page.evaluate(()=>({vw:innerWidth,sw:document.documentElement.scrollWidth,right:document.querySelector('#go').getBoundingClientRect().right}))
  check('Layout '+width,bounds.vw===bounds.sw&&bounds.right<=width,bounds)
 }
 check('Source remained unchanged',hash(JSON.stringify(files(source)))===report.source)
 }catch(e){report.errors.push(e.stack)}
 finally{await b.close(); report.passed=!report.errors.length;fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2)); console.log(report); if(!report.passed)process.exitCode=1}
})()
