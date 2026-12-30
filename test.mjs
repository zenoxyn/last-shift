import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const url=process.env.GAME_URL||'http://localhost:3000/'
let b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
let p=await b.newPage({viewport:{width:1240,height:720}})
let errors=[]
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
// Instrument only the Playwright response. The distributed game has no debug controls.
await p.route('**/engine.js*',async route=>{
 let response=await route.fetch()
 let body=(await response.text()).replace('renderer.render(scene,camera)','if(!globalThis.skipDraw)renderer.render(scene,camera)').replace('renderer.render(scene,securityCamera)','if(!globalThis.skipDraw)renderer.render(scene,securityCamera)')
 await route.fulfill({response,body})
})
await p.route('**/main.js*',async route=>{
 let response=await route.fetch()
 let body=await response.text()
 body+='\nwindow.check={get game(){return game},get mode(){return mode},get s(){return s},play,interact,advance,caught,monitor,changeFeed,checkpoint,start};'
 await route.fulfill({response,body})
})
const snap=async n=>{if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'/'+n+'.png',timeout:60000})}
try{
await p.goto(url);await p.waitForFunction(()=>!!window.check);await p.waitForTimeout(1100);await snap('menu')
await p.click('#settings');await p.selectOption('#quality','Low');await p.click('#back');await p.click('#controls');await p.click('#back')
await p.click('#new');await p.waitForFunction(()=>check.mode==='play',null,{timeout:60000})
console.log(await p.evaluate(()=>[document.pointerLockElement?.id,check.game.focus?.id]))
await snap('view')
await p.keyboard.press('e');await p.waitForTimeout(250)
console.log('first interaction',await p.evaluate(()=>check.mode))
await p.keyboard.press('e')
await p.keyboard.press('m');await snap('map');await p.keyboard.press('m')
let motion=await p.evaluate(async()=>{
 const g=check.game,{player,world,hunter}=g
 const {collides}=await import('/hunt.js')
 globalThis.skipDraw=true
 const insist=(ok,text)=>{if(!ok)throw Error(text)}
 const step=(n,stage=2)=>{for(let i=0;i<n;i++)g.tick(1/30,stage)}
 g.spawn();player.set(-3,1.62,16);g.look((g.yaw+Math.PI/2)/.0019,-.278/.0019)
 g.keys.add('KeyW');step(40)
 insist(player.x< -2.3&&player.x> -2.5,'Closed door must stop player')
 let door=world.doors.find(d=>d.room==='Security')
 g.slide(door);step(18);g.keys.clear()
 insist(!g.slide(door),'Door must not close on player')
 g.keys.add('KeyW');step(23);g.keys.clear()
 insist(player.x>-.9&&player.x<1,'Unable to pass through open door')
 g.toggle('KeyC');step(15);insist(player.y<1,'Crouch')
 g.toggle('KeyC');step(15);insist(player.y>1.58,'Stand')
 g.keys.add('ShiftLeft');g.keys.add('KeyW');step(40);g.keys.clear()
 insist(player.x<1.7&&player.x>1.3,'Sprint collision')
 g.spawn();player.set(0,1.62,11)
 hunter.g.position.set(0,0,5.5);hunter.g.visible=true
 const forward=player.clone().set(0,0,-1)
 for(let i=0;i<32;i++)hunter.update(1/30,player,8,false,false,false,forward)
 insist(hunter.g.position.z>7,'Hunter failed to pursue')
 for(let i=0;i<74;i++)hunter.update(1/30,player,8,true,false,false,forward)
 insist(!hunter.g.visible,'Beam failed to repel')
 hunter.g.position.set(0,0,10.4);hunter.g.visible=true
 insist(hunter.update(.01,player,8,false,false,false,forward)<0,'Contact failed')
 g.spawn();g.slide(door);step(24)
 insist(!world.blocks.some(b=>collides(player.x,player.z,b)),'Blocked spawn')
 globalThis.skipDraw=false
 return 'Motion, sprint, crouch, door, pursuit, contact and flashlight checks passed.'
})
console.log(motion)
let res=await p.evaluate(async()=>{
 const {game:g}=check
 const {collides,clearLine}=await import('/hunt.js')
 let result=[],home={x:-5.15,z:16.33}
 for(let item of g.world.items){
  let goal=null,path=null
  outer:for(let r=1;r<2.25;r+=.24)for(let i=0;i<24;i++){
   let x=item.x+Math.sin(i*Math.PI/12)*r,z=item.z+Math.cos(i*Math.PI/12)*r
   if(g.world.blocks.some(b=>collides(x,z,b,.32))||!clearLine({x,z},item,g.world.blocks))continue
   let test=g.hunter.path(home,{x,z})
   if(test.length){goal={x,z};path=test;break outer}
  }
  result.push([item.id,goal,path?.length])
 }
 window.goals=Object.fromEntries(result.map(([id,goal])=>[id,goal]))
 return result
})
console.log('routes',res.map(([id,goal,n])=>[id,n]))
assert(res.every(([id,goal])=>goal))
await p.evaluate(()=>{
 let g=check.game;g.player.set(0,1.62,11.7);g.look(-g.yaw/.0019,-.19/.0019);g.tick(.02,2)
})
await snap('corridor')
await p.evaluate(()=>{check.game.toggle('KeyF');check.game.render(2)})
await snap('beam')
await p.evaluate(()=>{check.game.spawn();check.game.render(1)})
await p.setViewportSize({width:640,height:360})
const results=await p.evaluate(async()=>{
 globalThis.skipDraw=true;const {game:g,s}=check
 const {collides}=await import('/hunt.js')
 const assert=(b,m)=>{if(!b)throw Error(m+' stage '+s.stage+' mode '+check.mode)}
 const click=id=>{let b=document.getElementById(id);assert(b&&!b.disabled,id);b.click()}
 const stage=n=>assert(s.stage===n,'expected '+n)
 const use=id=>{
  let item=g.world.pickups[id],p=goals[id]
  if(check.mode==='note')click('dismiss')
  assert(check.mode==='play','play before '+id)
  g.spawn();g.player.set(p.x,1.62,p.z)
  let yaw=Math.atan2(p.x-item.x,p.z-item.z),pitch=Math.atan2(item.y-1.62,Math.hypot(item.x-p.x,item.z-p.z))
  g.look((g.yaw-yaw)/.0019,(-.278-pitch)/.0019);g.tick(0,s.stage)
  assert(g.focus?.id===id,'expected '+id+', found '+(g.focus?.id||g.focus?.room))
  check.interact()
 }
 const cam=()=>{use('cctv');for(let i=0;i<3;i++){check.monitor(2.1);click('scan');if(i<2)click('next')}}
 const code=n=>[...n].forEach(c=>click('n'+c))
 if(!s.stage)use('log')
 stage(1);cam();stage(2)
 for(let id of ['admit','a','b'])use(id)
 stage(3);use('pharm');code('000');stage(3);code(s.nums.slice(0,3).join(''));stage(4)
 use('fuse');use('power');for(let id of ['sw0','sw2','sw5','start'])click(id)
 stage(6);cam();stage(7)
 for(let i of s.lines)use('line'+i);use('staff');use('records');use('xray');use('wash')
 while(document.getElementById('sequence')?.innerText!=='YOUR TURN')await new Promise(r=>setTimeout(r,200))
 for(let i of [1,3,0,2,1,0])click('cy'+i)
 stage(9);use('gas')
 for(let i of [0,1,1,2,2,0,1,2,0,1,1,2,2,0])click('v'+i)
 stage(10);use('lock');code(s.nums.slice(3).join(''));use('band');use('morgue');code('51205');stage(13)
 let endings=[]
 function exit(){use('exit');click('leave');assert(check.mode==='ending','ending');endings.push(document.querySelector('h2').textContent);check.play()}
 exit();use('cctv');click('dismiss');stage(14)
 for(let id of ['relayA','relayB','relayI'])use(id)
 stage(15);use('cctv');click('edit');exit();check.advance(15);use('cctv');click('all');exit()
 globalThis.skipDraw=false;return endings
})
console.log('Endings',results)
assert.equal(results.length,3)
await p.evaluate(()=>check.caught());await p.click('#retry');await p.waitForFunction(()=>check.mode==='play')
assert.equal(await p.evaluate(()=>check.s.stage),16)
await p.keyboard.press('p');await p.click('#quit');await p.click('#continue')
await p.waitForFunction(()=>check.mode==='play')
assert.equal(await p.evaluate(()=>check.s.deaths),1)
console.log('Recovery and continue passed.')
} finally {await b.close();console.log('browser errors',errors);assert.deepEqual(errors,[])}
