import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:568,height:320}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const tap=id=>page.tap('#'+id)
const size=(width,height)=>page.setViewportSize({width,height})
const snap=async name=>{
 if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.png'})
}
// Test-only access and optional draw suppression for software WebGL.
await page.route('**/engine.js*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:(await response.text()).replaceAll('renderer.render(scene,','if(!globalThis.skipDraw)renderer.render(scene,')})
})
await page.route('**/main.js*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:await response.text()+'\nwindow.mobile={get game(){return game},play,breaker,oxygen,laundry,cctv,advance,codePanel,caught,ending,journal};'})
})
async function panel(name){
 await page.waitForSelector('.panel')
 const dims=await page.evaluate(()=>{
  const el=document.querySelector('.panel')
  const footer=el.querySelector('footer').getBoundingClientRect()
  return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight,footer.bottom<=innerHeight,el.innerText.includes('[M]')]
 })
 console.log(name,dims)
 assert.deepEqual([dims[0],dims[2],dims[3]],[0,true,false])
 if(['breaker','laundry','keypad','journal','settings'].includes(name)){
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.grid button,.map,.row')].every(el=>
   {
    const r=el.getBoundingClientRect(),f=document.querySelector('footer').getBoundingClientRect()
    return r.bottom<=innerHeight && (r.bottom<=f.top+1||r.top>=f.bottom||r.left>=f.right||r.right<=f.left)
   })),name+' footer overlap')
 }
 await snap(name)
}
try{
 await page.goto(process.env.GAME_URL||'http://localhost:3000/')
 await page.waitForFunction(()=>window.mobile)
 await page.evaluate(()=>document.fonts.ready)
 await snap('home')
 await tap('settings');await panel('settings')
 assert.equal(await page.getAttribute('#volume','type'),'range')
 await page.selectOption('#quality','Low')
 await tap('back');await tap('controls');await panel('controls');await tap('back')
 await tap('new')
 await page.waitForSelector('#prompt.tappable',{timeout:60000})
 await snap('hud')
 await page.evaluate(()=>globalThis.skipDraw=true)
 await tap('prompt');await panel('note');await tap('dismiss')
 await tap('tFlash');await tap('tCrouch')
 await page.waitForSelector('#tCrouch.active')
 await tap('tCrouch')
 const session=await page.context().newCDPSession(page)
 const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const box=await page.locator('#stick').boundingBox()
 const start={id:1,x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)}
 const yaw=await page.evaluate(()=>mobile.game.yaw)
 await touch('touchStart',start)
 await touch('touchStart',start,{id:2,x:405,y:90})
 await touch('touchMove',{...start,y:75},{id:2,x:325,y:90})
 await page.waitForSelector('#sprintZone.active')
 assert.ok(await page.evaluate(()=>mobile.game.yaw)>yaw+.2)
 await touch('touchCancel')
 await page.waitForFunction(()=>mobile.game.stick.length()===0&&!mobile.game.keys.has('ShiftLeft'))
 const recovery=await page.evaluate(()=>{
  const g=mobile.game
  g.stick.set(0,-1);g.keys.add('ShiftLeft')
  let state
  for(let i=0;i<87;i++)state=g.tick(.08,1)
  const tired=state.lockedOut&&!state.sprint
  g.keys.clear();g.stick.set(0,0)
  for(let i=0;i<48;i++)state=g.tick(.08,1)
  g.spawn()
  return tired&&!state.lockedOut
 })
 assert.ok(recovery)
 await size(390,844);await page.waitForSelector('#rotate')
 await size(844,390);await page.waitForSelector('#hud:visible')
 await tap('tMap');await panel('book');await tap('back')
 await tap('tPause');await panel('pause')
 await size(568,320)
 await page.evaluate(()=>mobile.codePanel('Cold storage','Drawer (one digit) followed by the patient’s birth date (DDMM).\nDrawers run 01–03, 04–06, 07–09.','51205',mobile.play))
 await panel('keypad')
 for(const n of '51205')await tap('n'+n)
 await page.waitForSelector('#hud:visible')
 for(const screen of ['breaker','oxygen','laundry','journal','caught','ending']){
  await page.evaluate(key=>mobile[key](),screen)
  await panel(screen)
 }
 await page.evaluate(()=>{globalThis.skipDraw=false;mobile.cctv()})
 await page.waitForSelector('#scan:enabled')
 await snap('feed');await tap('scan');await tap('next');await tap('leave')
 await size(932,430)
 await page.evaluate(()=>{
  document.body.style.setProperty('--left','56px')
  document.body.style.setProperty('--right','56px')
  document.body.style.setProperty('--bottom','21px')
 })
 assert.ok((await page.locator('#tPause').boundingBox()).x>=56)
 assert.ok((await page.locator('#tMap').boundingBox()).x<932-56-44)
 await snap('wide')
 await tap('tMap');await panel('wideBook');await tap('back')
 await page.evaluate(()=>document.body.removeAttribute('style'))
 await size(1024,768);await tap('tMap');await panel('tablet')
 console.log('Mobile checks passed.')
}finally{await browser.close();assert.deepEqual(errors,[])}
