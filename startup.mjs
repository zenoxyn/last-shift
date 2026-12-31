// Run after npm run build. Use a fresh browser context and a throttled HTTP connection.
import {preview} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const browser=await chromium.launch({executablePath:process.env.CHROME})
const server=await preview({preview:{host:'127.0.0.1',port:0}})
try{
 for(const mobile of [false,true]){
  const name=mobile?'phone':'desktop'
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,
   viewport:mobile?{width:390,height:844}:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
  await cdp.send('Network.emulateNetworkConditions',{
   offline:false,latency:160,downloadThroughput:400000,uploadThroughput:100000
  })
  await page.addInitScript(()=>{
   window.framesSeen=[]
   requestAnimationFrame(function check(){
    const boot=document.getElementById('boot'),menu=document.getElementById('menu')
    if(menu){
     const visible=getComputedStyle(menu).visibility==='visible'
     const opacity=boot?Number(getComputedStyle(boot).opacity):0
     const progress=document.getElementById('bootValue')?.textContent
     framesSeen.push({visible,opacity,progress,styled:getComputedStyle(menu).position==='fixed',
      ready:document.fonts.status==='loaded'&&document.fonts.size>=4})
     if(!boot)return
    }
    requestAnimationFrame(check)
   })
  })
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'commit'})
  await page.waitForSelector('#boot')
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'-startup.png'})
  await page.waitForSelector('#boot',{state:'detached',timeout:45000})
  await page.waitForSelector('#new:visible')
  const {frames,paint,css,images}=await page.evaluate(()=>({
   frames:framesSeen,paint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
   css:performance.getEntriesByType('resource').find(r=>r.name.endsWith('.css')).responseEnd,
   images:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.webp')).length
  }))
  const progress=[...new Set(frames.map(f=>f.progress).filter(Boolean))]
  console.log(name,{paint,css,images,progress,frames:frames.length})
  assert.ok(paint<css,'First paint blocked on external styles')
  assert.ok(!frames[0].visible&&frames[0].opacity===1)
  assert.ok(frames.every(f=>f.visible?f.styled&&f.ready&&(!f.progress||f.progress==='100%'):f.opacity===1))
  assert.ok(frames.some(f=>f.visible&&f.opacity>0&&f.opacity<1))
  assert.ok(frames.every((f,i)=>!i||f.opacity<=frames[i-1].opacity))
  assert.ok(progress.length>2&&progress.at(-1)==='100%')
  assert.equal(images,3)
  assert.deepEqual(errors,[])
  await page.close()
 }
}finally{
 await browser.close()
 await server.close()
}
