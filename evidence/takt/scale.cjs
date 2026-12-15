const {launch}=require('../../plugins/appforge/lib/probe')
;(async()=>{
let b=await launch()
try{
for(const width of [375,390,1366]){
let page=await b.newPage({viewport:{width,height:844}})
await page.goto('file://'+process.cwd()+'/evidence/takt/product/index.html')
await page.focus("#bpm");await page.keyboard.press("ArrowRight");if(width===375)await page.screenshot({path:__dirname+"/focused.png"});const slider=await page.locator('#bpm').boundingBox()
for(const x of await page.locator('.legend span').all()){
const rect=await x.boundingBox(),v=Number(await x.innerText())
await page.locator('#bpm').fill(v>135?'30':'240')
await page.mouse.click(rect.x,slider.y+slider.height/2)
const val=Number(await page.inputValue('#bpm'))
console.log(width,v,val);require('node:assert/strict').equal(val,v)
}
}}finally{await b.close()}
})()
