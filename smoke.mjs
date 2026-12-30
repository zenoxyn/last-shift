import {chromium} from 'playwright'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const p=await b.newPage({viewport:{width:960,height:540}})
let errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
try{
 await p.route('**/*',route=>route.request().url()==='http://localhost:3000/offline'?route.fulfill({path:resolve('dist/The-Last-Shift.html'),contentType:'text/html'}):route.abort())
 await p.goto('http://localhost:3000/offline')
 await p.waitForTimeout(500)
 assert.equal(await p.title(),'THE LAST SHIFT')
 await p.click('#new')
 await p.waitForSelector('#hud:visible',{timeout:60000})
 await p.keyboard.press('f')
 await p.waitForSelector('#status:text("Light on")',{timeout:60000})
 assert.equal(await p.evaluate(()=>document.pointerLockElement?.id),'scene')
 if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'/offline.png',timeout:60000})
 await p.keyboard.press('e')
 await p.waitForSelector('#dismiss')
 await p.click('#dismiss')
 await p.keyboard.press('m')
 await p.waitForSelector('.map')
 console.log('Offline boot, pointer lock, flashlight, input and journal passed.')
}finally{await b.close();assert.deepEqual(errors,[])}
