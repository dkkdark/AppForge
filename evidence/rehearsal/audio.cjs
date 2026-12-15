const assert=require('node:assert/strict')
const {launch}=require('../../plugins/appforge/lib/probe')
const path=require('node:path')
;(async()=>{
 const b=await launch()
 try{
  const page=await b.newPage()
  await page.addInitScript(()=>{
   window.starts=[]
   const start=OscillatorNode.prototype.start
   OscillatorNode.prototype.start=function(at){
    window.starts.push({at,hz:this.frequency.value})
    return start.call(this,at)
   }
  })
  await page.goto(require('node:url').pathToFileURL(path.resolve(__dirname,'product/index.html')).href)
  await page.fill('#bpm','240')
  await page.press('#bpm','Enter');await page.selectOption('#meter','2/4')
  await page.selectOption('#gap','1')
  await page.click('#go')
  await page.waitForFunction(()=>window.starts.length>=4,null,{timeout:3500})
  await page.click('#go')
  await page.waitForTimeout(300)
  const ticks=await page.evaluate(()=>window.starts)
  console.error(ticks);assert.deepEqual(ticks.map(t=>t.hz),[1470,880,1470,880])
  for(const [i,t] of ticks.entries())assert.ok(Math.abs(t.at-ticks[0].at-[0,.25,1,1.25][i])<.001)
  await page.click('#go')
  await page.waitForFunction(()=>window.starts.length===5)
  await page.click('#go')
  await page.evaluate(()=>{
    let t=1000
    Object.defineProperty(performance,'now',{value:()=>t})
    document.querySelector('#tap').click();t+=500;document.querySelector('#tap').click()
  })
  assert.equal(await page.inputValue('#bpm'),'120')
  console.log(JSON.stringify({ticks,restart:'pass',simulatedTapInterval:500,bpm:120,scope:'Scheduled Web Audio events, not acoustic latency'},null,2))
 }finally{await b.close()}
})()
