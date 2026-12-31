import './style.css'
import {engine} from './engine.js'
import {rooms,feeds} from './world.js'
import {startAudio,volumeTo,fx} from './sound.js'
const $=id=>document.getElementById(id),menu=$('menu'),hud=$('hud'),overlay=$('overlay')
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}}
const store=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
const config=read('tls-config',{quality:'Medium',sensitivity:5,volume:72,brightness:112,fov:71,bob:true,flicker:true})
// Older saves may contain the former volume checkbox value.
if(typeof config.volume==='boolean')config.volume=config.volume?72:0
const coarse=matchMedia('(pointer: coarse)')
let touchDevice=coarse.matches
const skipPointerLock=()=>touchDevice
function inputMode(touch){
 touchDevice=touch
 document.body.classList.toggle('touch',touch)
}
inputMode(touchDevice)
coarse.addEventListener?.('change',()=>{inputMode(coarse.matches);handleOrientation()})
window.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&!touchDevice){inputMode(true);handleOrientation()}
 else if(e.pointerType==='mouse'&&mode==='menu'&&!coarse.matches)inputMode(false)
},true)
let game,save=read('tls-save',null),s,mode='menu',selected=0,subtitle=0,objective=0,last=0,feed=0,feedTime=0,feedDelay=0,drag=false,loading=false,rotatePaused=false,fsPending=false
const pad=n=>('0'+n).slice(-2)
const handIcon=$('tInteract').querySelector('svg').cloneNode(true)
handIcon.classList.add('promptIcon')
const promptHand=handIcon.outerHTML
function time(){let n=Math.min(419,Math.floor(s.stage*21+s.elapsed/8));return pad((23+Math.floor(n/60))%24)+':'+pad(n%60)}
const nav=[...document.querySelectorAll('nav button')]
function select(i){selected=i;nav.forEach((b,j)=>b.classList.toggle('active',i===j))}
nav.forEach((b,i)=>{b.onmouseenter=b.onfocus=()=>{if(!b.disabled&&selected!==i){select(i);fx('tick')}}})
function home(){
 closeLock();rotatePaused=false;setRotateOverlay(false);mode='menu';overlay.hidden=true;hud.hidden=true;menu.hidden=false;$('continue').disabled=!save;select(save?1:0);syncTouchUI()
}
function closeLock(){
 game?.keys.clear();drag=false
 if(document.pointerLockElement)document.exitPointerLock()
}
function button(label,id,cls=''){return '<button class="'+cls+'" id="'+id+'">'+label+'</button>'}
function touchText(text){
 return text.replace('Check [M]','Check the shift book').replace('Consult [M]','Consult the shift book')
  .replace('[M] opens','The map button opens').replace(/\s*\[[ME]\]/g,'')
}
function show(type,html,actions={}){
 mode=type;closeLock();hud.hidden=true;overlay.hidden=false;overlay.dataset.screen=type;overlay.className=type==='feed'?'cctv':''
 overlay.innerHTML=touchDevice?touchText(html):html;for(let id in actions)$(id).onclick=()=>{fx('tick');actions[id]()}
 overlay.scrollTop=0;syncTouchUI()
}
function panel(type,kicker,name,content,actions={},wide=false){
 let footer=Object.entries(actions).map(([key,[label]])=>button(label,key)).join('')
 show(type,'<div class="panel '+(wide?'wide':'')+'"><div class="eyebrow"><b></b>'+kicker+'</div><h2>'+name+'</h2>'+content+(footer?'<footer>'+footer+'</footer>':'')+'</div>',Object.fromEntries(Object.entries(actions).map(([k,v])=>[k,v[1]])))
}
function pause(){
 panel('pause','St. Agnes  /  '+time(),'Shift paused','<p>'+objectiveText()+'</p><small>Progress saved at the last objective.</small>',{resume:['Resume',play],prefs:['Settings',settings],keys:['Controls',controls],quit:['Main menu',home]})
}
function back(){menu.hidden?pause():home()}
let preview=0
function settings(){
 let content=''
 for(let [k,label,min,max] of [['quality','Graphics',['Low','Medium','High']],['brightness','Brightness',70,175],['fov','Field of view',58,90],['sensitivity','Look sensitivity',1,12],['volume','Volume',0,100],['bob','Head movement'],['flicker','Light flicker']]){
  let val=config[k]
  content+='<label class="row">'+label+(Array.isArray(min)?'<select id="'+k+'">'+min.map(x=>'<option '+(x===val?'selected':'')+'>'+x+'</option>').join('')+'</select>':min!==undefined?'<small id="'+k+'Val">'+val+'</small><input type="range" id="'+k+'" min="'+min+'" max="'+max+'" value="'+val+'">':'<input type="checkbox" id="'+k+'" '+(val?'checked':'')+'>')+'</label>'
 }
 panel('settings','System','Settings',content,{back:['Back',back]})
 overlay.querySelectorAll('input,select').forEach(el=>el.oninput=()=>{
  config[el.id]=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value
  if($(el.id+'Val'))$(el.id+'Val').textContent=el.value
  volumeTo(config.volume/100);store('tls-config',config);if(['quality','brightness','fov'].includes(el.id)&&game&&!preview){
   preview=requestAnimationFrame(()=>{
    preview=0;game.resize()
    if(mode==='settings'&&menu.hidden)game.render(s.stage)
   })
  }
 })
}
function controls(){
 const icon=id=>$(id).querySelector('svg').outerHTML
 const keys=[['W A S D','Move'],['Mouse','Look around'],['Shift','Hold to sprint'],['C / Ctrl','Toggle crouch'],['F','Flashlight'],['E / Click','Interact'],['M / Tab','Map & shift book'],['Esc / P','Pause or close']]
 const desktop='<div class="tabPane" id="paneDesktop" role="tabpanel" aria-labelledby="tabDesktop"><div class="keys">'+keys.map(([key,val])=>'<div class="row">'+val+'<kbd>'+key+'</kbd></div>').join('')+'</div><small>If mouse capture is unavailable, drag or use the arrow keys. Use E to interact.</small></div>'
 // Reuse the HUD icons so the manual matches the on-screen controls exactly.
 const rows=[['Move','Drag the left stick',''],['Sprint','Hold the stick above its rim',icon('sprintHint')],['Look','Swipe the right side of the screen',''],['Interact','Tap the prompt or the hand',icon('tInteract')],['Flashlight','Tap to switch on or off',icon('tFlash')],['Crouch','Tap to crouch or stand',icon('tCrouch')],['Shift book','Map, objectives and notes',icon('tMap')],['Pause','Pause and settings',icon('tPause')]]
 const list=rows.map(([name,label,svg])=>'<div class="row">'+(svg||'<strong>'+name+'</strong>')+'<span>'+label+'</span></div>').join('')
 const notes=[
  'Sprint works only while standing. The ring above the stick fills for a moment, then you run for as long as you keep holding it there.',
  'When the stamina bar turns red, catch your breath until it clears.',
  'The prompt and the hand button appear when something is in reach. Drag the prompt to look around instead, tap it to use it.',
  'On the CCTV console use Prev, Next and Leave. Log feed unlocks once the feed settles.'
 ]
 const mobile='<div class="tabPane" id="paneMobile" role="tabpanel" aria-labelledby="tabMobile"><div class="manual">'+list+'</div><div class="manualNotes">'+notes.map(t=>'<small>'+t+'</small>').join('')+'</div></div>'
 panel('controls','Field manual','Controls','<div class="tabs" role="tablist">'+button('Desktop','tabDesktop','tab')+button('Mobile','tabMobile','tab')+'</div>'+desktop+mobile,{back:['Back',back]})
 const tabs=[$('tabDesktop'),$('tabMobile')],panes=[$('paneDesktop'),$('paneMobile')]
 tabs.forEach((t,i)=>{t.setAttribute('role','tab');t.setAttribute('aria-controls',panes[i].id)})
 const showTab=i=>{
  tabs.forEach((t,j)=>{t.classList.toggle('on',i===j);t.setAttribute('aria-selected',i===j);t.tabIndex=i===j?0:-1})
  panes.forEach((p,j)=>p.hidden=i!==j)
 }
 tabs.forEach((t,i)=>t.onclick=()=>{fx('tick');showTab(i)})
 showTab(touchDevice?1:0)
}
$('settings').onclick=settings;$('controls').onclick=controls
const full=$('full')
full.hidden=!document.fullscreenEnabled||!document.documentElement.requestFullscreen
let autoFull=true
full.onclick=async()=>{
 try{
  autoFull=!document.fullscreenElement
  if(autoFull)await document.documentElement.requestFullscreen()
  else await document.exitFullscreen()
 }catch{full.hidden=true}
}
$('rotateBack').onclick=home
$('new').onclick=()=>save?panel('confirm','Night security','New shift','<p>Replace the saved shift and start again?</p>',{cancel:['Cancel',home],begin:['Start over',()=>start(false)]}):start(false)
$('continue').onclick=()=>start(true)
function fresh(){
 const nums=Array.from({length:6},()=>1+Math.floor(Math.random()*9))
 return {stage:0,elapsed:0,notes:[],flags:{},nums,deaths:0,doors:[],lines:[3,4,5].sort(()=>Math.random()-.5),answered:0}
}
function checkpoint(){
 game.updateItems(s)
 s.doors=game.world.doors.map(d=>d.open)
 save=structuredClone(s);store('tls-save',save)
}
async function start(resume){
 if(loading)return
 requestMobileLandscape()
 loading=true
 volumeTo(config.volume/100);startAudio().catch(()=>{})
 s=resume?structuredClone(save):fresh();s.lines??=[3,4,5];s.answered??=0
 mode='loading'
 overlay.hidden=false;overlay.className='';overlay.innerHTML='<div class="eyebrow"><b></b>Entering St. Agnes</div>'
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 try{
  game??=engine($('scene'),config)
  game.spawn();game.world.doors.forEach((d,i)=>{d.open=!!s.doors[i];d.t=+d.open;d.group.position.z=d.collider.z=d.z-1.73*d.t})
  menu.hidden=true;checkpoint()
  game.tick(0,s.stage);play()
  say(resume?'Back at the security desk.  [M] Shift book':touchDevice?'Left stick to move · Swipe right side to look':'[WASD] Move      [E] Interact      [F] Flashlight      [M] Map',8)
  reveal()
 }catch(e){console.error(e);panel('error','Graphics','Unable to enter','<p>Enable WebGL 2 and hardware acceleration, then reload the game.</p>',{back:['Main menu',home]})}
 loading=false
}
function isPortrait(){return innerHeight>innerWidth}
function lockLandscape(){
 if(!touchDevice)return
 try{const p=screen.orientation?.lock?.('landscape');if(p?.catch)p.catch(()=>{})}catch{}
}
function requestMobileLandscape(){
 if(!touchDevice||!autoFull)return
 const root=document.documentElement
 if(!document.fullscreenElement&&!fsPending&&typeof root.requestFullscreen==='function'){
  fsPending=true
  try{Promise.resolve(root.requestFullscreen()).catch(()=>{}).finally(()=>{fsPending=false})}catch{fsPending=false}
 }
 lockLandscape()
}
function setRotateOverlay(on){const el=$('rotate');if(el)el.hidden=!on;document.body.classList.toggle('rotating',on)}
function handleOrientation(){
 if(!touchDevice){if(rotatePaused||!$('rotate').hidden){rotatePaused=false;setRotateOverlay(false)}return}
 if(isPortrait()){
  if(mode==='play'){rotatePaused=true;setRotateOverlay(true);pause()}
  else if(rotatePaused&&mode==='pause')setRotateOverlay(true)
 }else{
  setRotateOverlay(false)
  if(rotatePaused){rotatePaused=false;if(mode==='pause'&&!document.hidden)play()}
 }
}
function play(){
 requestMobileLandscape()
 if(touchDevice&&isPortrait()){
  rotatePaused=true;setRotateOverlay(true)
  if(mode!=='pause')pause()
  return
 }
 rotatePaused=false;setRotateOverlay(false)
 overlay.hidden=true;overlay.className='';hud.hidden=false;mode='play';game.keys.clear()
 last=performance.now();syncTouchUI()
 if(!skipPointerLock()&&!document.pointerLockElement)try{$('scene').requestPointerLock()?.catch(()=>{})}catch{}
}
function say(msg,seconds=4){$('sub').textContent=touchDevice?touchText(msg):msg;subtitle=seconds}
function reveal(){objective=8;$('task').innerHTML='<span>'+time()+'　/　Shift log'+(touchDevice?'':'　 [M]')+'</span>'+(touchDevice?touchText(objectiveText()):objectiveText())}
function objectiveText(){
 let count=names=>names.filter(n=>s.flags[n]).length
 return [
 'Read the shift log on your desk.',
 'Check CCTV feeds 01, 02 and 03.  '+count(['cam0','cam1','cam2'])+' / 3',
 'Sign off Admissions, Ward A and Ward B.  '+count(['admit','a','b'])+' / 3',
 'Unlock the fuse cabinet in Pharmacy. Check [M] for codes.',
 'Take the ceramic fuse from the Pharmacy desk.',
 'Restore power at the Maintenance switchboard.',
 'Review CCTV feeds 04, 05 and 06 in Security.  '+count(['cam3','cam4','cam5'])+' / 3',
 s.answered===3?'Find the night nurse’s diary in the Staff room.':'Answer the three red phones in tape order.  '+s.answered+' / 3　 [M]',
 'Trace the missing patient through Records, Radiology and Laundry.  '+count(['records','xray','wash'])+' / 3',
 'Isolate the oxygen supply in Theatre.',
 'Override the lock outside Isolation.',
 'Recover the wristband on the Isolation bed.',
 'Identify the body in Mortuary cold storage.',
 'Leave by the south exit or transmit the evidence from Security.',
 'Route the transmission through the three bedside terminals.  '+count(['relayA','relayB','relayI'])+' / 3',
 'Return to the CCTV console to finish the broadcast.',
 'Reach the south exit.'
 ][s.stage]
}
let lastPrompt=''
function frame(now){
 const dt=Math.max(0,Math.min(.08,(now-last)/1000));last=now
 if(mode==='menu'){
  let n=Math.floor(now/40)
  $('timecode').textContent='00:'+pad(Math.floor(n/1500)%60)+':'+pad(Math.floor(n/25)%60)+':'+pad(n%25)
 }else if(mode==='play'){
  s.elapsed+=dt
  updateSprintHold(now)
  const {focus,fear,flash,crouch,stamina,sprint,lockedOut}=game.tick(dt,s.stage)
  if(fear<0){caught();requestAnimationFrame(frame);return}
  $('vignette').style.setProperty('--fear','rgba(109,10,6,'+(fear*.7)+')')
  const bar=$('breath')
  bar.hidden=stamina>=.99
  bar.style.setProperty('--remaining',stamina)
  bar.classList.toggle('empty',lockedOut)
  const label=focus?(touchDevice?promptHand+' ':'<kbd>E</kbd> ')+(focus.collider?(focus.open?'Close':'Open')+' · '+focus.room:focus.label):''
  if(label!==lastPrompt){$('prompt').innerHTML=label;lastPrompt=label}
  $('prompt').classList.toggle('tappable',!!focus&&touchDevice)
  const status=[crouch?'Crouched':'',flash?'Light on':''].filter(Boolean).join('  /  ')
  if($('status').textContent!==status)$('status').textContent=status
  if(touchDevice){$('tFlash').classList.toggle('active',flash);$('tCrouch').classList.toggle('active',crouch);$('tInteract').hidden=!focus;$('tInteract').classList.toggle('active',!!focus);$('sprintHint').classList.toggle('active',!!sprint);$('sprintZone').classList.toggle('active',!!sprint)}
  if(subtitle>=0&&(subtitle-=dt)<0)$('sub').textContent=''
  if((objective-=dt)<0)$('task').style.opacity=.0
  else $('task').style.opacity=1
 }else if(mode==='feed'){monitor(dt)}
 requestAnimationFrame(frame)
}
document.addEventListener('pointerlockchange',()=>{if(!skipPointerLock()&&mode==='play'&&!document.pointerLockElement)pause()})
document.addEventListener('mousemove',e=>{if(mode==='play'&&(document.pointerLockElement||drag))game.look(e.movementX,e.movementY)})
$('scene').onmousedown=e=>{if(mode==='play'&&e.button===0&&!skipPointerLock()){if(document.pointerLockElement)interact();else{drag=true;try{$('scene').requestPointerLock()?.catch(()=>{})}catch{}}}}
window.addEventListener('mouseup',()=>drag=false)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause()})
window.addEventListener('blur',()=>{if(mode==='play')pause()})
window.addEventListener('resize',()=>{game?.resize();if(game&&menu.hidden)game.render(s.stage,mode==='feed'?feed:-1);handleOrientation()})
screen.orientation?.addEventListener?.('change',handleOrientation)
matchMedia('(orientation: portrait)').addEventListener?.('change',handleOrientation)
document.addEventListener('fullscreenchange',()=>{const active=!!document.fullscreenElement
 full.setAttribute('aria-pressed',active)
 full.title=active?'Exit fullscreen':'Fullscreen'
 if(!touchDevice)return
 autoFull=active
 if(active)lockLandscape()
 else if(mode==='play')pause()})
window.addEventListener('keyup',e=>game?.keys.delete(e.code))
window.addEventListener('keydown',e=>{
 if(document.documentElement.classList.contains('booting'))return
 let k=e.code
 if(e.repeat)return
 if(mode==='menu'){
  if(['ArrowUp','ArrowDown','KeyW','KeyS'].includes(k)){e.preventDefault();let i=selected;do{i=(i+(['ArrowUp','KeyW'].includes(k)?3:1))%4}while(nav[i].disabled);select(i);fx('tick')}
  if(k==='Enter'&&document.activeElement!==$('full')){e.preventDefault();nav[selected].click()}
  return
 }
 if(mode==='loading')return
 if(k==='Escape'||k==='KeyP'){
  if(mode==='play')pause()
  else if(['controls','settings','confirm'].includes(mode))back()
  else if(mode==='pause')play()
  else if(['note','journal','puzzle','keypad','feed'].includes(mode))play()
  return
 }
 if(k==='Tab'||k==='KeyM'){
  if(mode==='play'||mode==='journal'){e.preventDefault();mode==='play'?journal():play()}return
 }
 if(mode==='play'){
  game.keys.add(k)
  if(k==='KeyE')interact()
  if(['KeyF','KeyC','ControlLeft','ControlRight'].includes(k))game.toggle(k)
 }else if(mode==='note'&&k==='KeyE')$('dismiss')?.click()
 else if(mode==='keypad'&&/^[0-9]$/.test(e.key))$('n'+e.key)?.click()
 else if(mode==='feed'){
  if(k==='ArrowRight'||k==='KeyD')changeFeed(1)
  if(k==='ArrowLeft'||k==='KeyA')changeFeed(-1)
  if(k==='KeyE')$('scan')?.click()
 }
})
// Touch controls: reuse engine keys/look/toggle; each pointer is tracked separately for multi-touch.
function syncTouchUI(){document.body.classList.toggle('playing',mode==='play');if(mode!=='play'){resetStick();lookPointers.clear();promptTap=null;$('prompt').classList.remove('tappable','pressed','tap');$('tInteract').hidden=true;$('tInteract').classList.remove('pressed')}}
const stick=$('stick'),knob=$('stickKnob'),zone=$('sprintZone'),hint=$('sprintHint'),scene=$('scene'),lookPointers=new Map(),SPRINT_HOLD=150
let stickId=null,touchPressAt=0,touchPressX=0,touchPressY=0,sprintHeld=false,sprintActive=false,sprintHoldStart=0
function capture(el,id){try{el.setPointerCapture(id)}catch{}}
function stopMobileSprint(){
 sprintHeld=false;sprintActive=false;sprintHoldStart=0
 if(game)game.keys.delete('ShiftLeft')
 zone.classList.remove('in-zone','active');hint.classList.remove('active');hint.style.setProperty('--charge','0')
}
function setSprintZone(inZone){
 if(!inZone){if(sprintHeld||sprintActive||zone.classList.contains('in-zone'))stopMobileSprint();return}
 if(sprintHeld||sprintActive)return
 sprintHeld=true;sprintHoldStart=performance.now();zone.classList.add('in-zone')
}
function updateSprintHold(now){
 if(!sprintHeld||sprintActive)return
 const p=Math.min(1,(now-sprintHoldStart)/SPRINT_HOLD)
 hint.style.setProperty('--charge',p.toFixed(3))
 if(p>=1&&stickId!==null){sprintActive=true;hint.style.setProperty('--charge','0');if(game)game.keys.add('ShiftLeft')}
}
function stickMove(e){
 const r=stick.getBoundingClientRect(),x0=r.left+r.width/2,y0=r.top+r.height/2
 let x=(e.clientX-x0)/(r.width/2),y=(e.clientY-y0)/(r.height/2);const m=Math.hypot(x,y)
 if(m>1){x/=m;y/=m}
 const travel=(r.width-knob.offsetWidth)/2
 knob.style.transform='translate('+(x*travel)+'px,'+(y*travel)+'px)'
 // Radial dead zone, full walk near the rim. Keep sprint engaged through small thumb drift.
 const gain=Math.min(1,Math.max(0,(m-.16)/.72))/(Math.min(m,1)||1)
 game.stick.set(x*gain,y*gain)
 const running=sprintHeld||sprintActive
 setSprintZone(y0-e.clientY>r.height*(running?.49:.58)&&Math.abs(x)<(running?.68:.51))
}
function resetStick(){stickId=null;knob.style.transform='';game?.stick.set(0,0);stopMobileSprint()}
function swipe(dx,dy){
 const scale=1050/Math.max(300,Math.min(innerHeight,600))
 game.look(dx*scale,dy*scale*.82)
}
stick.addEventListener('pointerdown',e=>{if((e.pointerType==='mouse'&&!touchDevice)||stickId!==null)return;stickId=e.pointerId;capture(stick,e.pointerId);stickMove(e);e.preventDefault()})
stick.addEventListener('pointermove',e=>{if(e.pointerId!==stickId)return;stickMove(e);e.preventDefault()})
for(let ev of['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(ev,e=>{if(e.pointerId===stickId)resetStick()})
scene.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'||mode!=='play'||e.clientX<innerWidth*.35)return
 lookPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});capture(scene,e.pointerId);e.preventDefault()
})
scene.addEventListener('pointermove',e=>{
 const p=lookPointers.get(e.pointerId);if(!p)return
 if(mode==='play')swipe(e.clientX-p.x,e.clientY-p.y)
 lookPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});e.preventDefault()
})
for(let ev of['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(ev,e=>lookPointers.delete(e.pointerId))
function touchPress(id,down,up){
 const el=$(id)
 el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&!touchDevice)return;capture(el,e.pointerId);e.preventDefault();touchPressAt=performance.now();touchPressX=e.clientX;touchPressY=e.clientY;down(el)})
 if(up)for(let ev of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{if(e.pointerType!=='mouse'||touchDevice)up(el)})
}
// Touch buttons that trigger gameplay actions only fire on a clean tap, never when the finger drags (e.g. a camera swipe crossing the button).
function touchTap(id,action){
 const el=$(id);let tap=null
 el.addEventListener('pointerdown',e=>{if((e.pointerType==='mouse'&&!touchDevice)||tap)return;capture(el,e.pointerId);e.preventDefault();tap={target:game.focus,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};el.classList.add('pressed')})
 el.addEventListener('pointermove',e=>{if(!tap||tap.id!==e.pointerId)return;if(Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8){tap.moved=true;el.classList.remove('pressed')}})
 const end=(e,fire)=>{if(!tap||tap.id!==e.pointerId)return;const t=tap;tap=null;el.classList.remove('pressed');if(fire&&!t.moved&&t.target===game.focus){touchPressAt=performance.now();touchPressX=e.clientX;touchPressY=e.clientY;action(el)}}
 el.addEventListener('pointerup',e=>end(e,true))
 el.addEventListener('pointercancel',e=>end(e,false))
 el.addEventListener('lostpointercapture',e=>{if(tap&&tap.id===e.pointerId){tap=null;el.classList.remove('pressed')}})
}
touchTap('tInteract',()=>{if(mode==='play'&&game?.focus)interact()})
touchPress('tFlash',()=>{if(mode==='play')game.toggle('KeyF')})
touchPress('tCrouch',()=>{if(mode==='play')game.toggle('KeyC')})
touchPress('tPause',()=>{if(mode==='play')pause()})
touchPress('tMap',()=>{if(mode==='play')journal()})
// Contextual prompt is tappable on touch devices; dragging it rotates the camera like a normal swipe and cancels the tap.
const promptEl=$('prompt')
let promptTap=null,promptTapTimer=0
function endPromptTap(e,fire){
 const p=promptTap;if(!p||p.id!==e.pointerId)return
 promptTap=null;promptEl.classList.remove('pressed')
 if(fire&&!p.moved&&mode==='play'&&game?.focus===p.target){
  touchPressAt=performance.now();touchPressX=e.clientX;touchPressY=e.clientY
  promptEl.classList.add('tap');clearTimeout(promptTapTimer);promptTapTimer=setTimeout(()=>promptEl.classList.remove('tap'),180)
  interact()
 }
 e.preventDefault();e.stopPropagation()
}
promptEl.addEventListener('pointerdown',e=>{
 if((e.pointerType==='mouse'&&!touchDevice)||mode!=='play'||!game?.focus||promptTap)return
 promptTap={target:game.focus,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};promptEl.classList.add('pressed');capture(promptEl,e.pointerId);e.preventDefault();e.stopPropagation()
})
promptEl.addEventListener('pointermove',e=>{
 const p=promptTap;if(!p||p.id!==e.pointerId)return
 const dx=e.clientX-p.x,dy=e.clientY-p.y
 if(!p.moved&&Math.hypot(dx,dy)>8){p.moved=true;promptEl.classList.remove('pressed')}
 if(!p.moved)return
 if(mode==='play')swipe(dx,dy)
 p.x=e.clientX;p.y=e.clientY;e.preventDefault();e.stopPropagation()
})
promptEl.addEventListener('pointerup',e=>endPromptTap(e,true))
promptEl.addEventListener('pointercancel',e=>endPromptTap(e,false))
promptEl.addEventListener('lostpointercapture',e=>{if(promptTap&&promptTap.id===e.pointerId){promptTap=null;promptEl.classList.remove('pressed')}})
document.addEventListener('contextmenu',e=>{if(touchDevice&&(e.target===scene||e.target.closest?.('#touchUI')))e.preventDefault()})
// A touch-button tap that opens a panel hides the button before pointerup; swallow the synthesized click at the same spot so it cannot hit whatever panel button appears under the finger (e.g. CCTV Leave).
document.addEventListener('click',e=>{if(touchDevice&&performance.now()-touchPressAt<350&&Math.hypot(e.clientX-touchPressX,e.clientY-touchPressY)<32&&!e.target.closest?.('#touchUI')){touchPressAt=0;e.preventDefault();e.stopPropagation()}},true)
home();requestAnimationFrame(frame)
window.prepareMenu()

function journal(){
 let map='<div class="map">'
 for(let [i,wing] of rooms.entries())wing.forEach((room,j)=>{
  let col=[1,5,3][i],row=i===2?[9,5,2][j]:10-j*2
  map+='<div style="grid-column:'+col+';grid-row:'+row+' / span '+(i===2?[3,4,3][j]:2)+'">'+room+'</div>'
 })
 map+='<div style="grid-area:1/2/2/5">North link</div><div style="grid-area:12/2/13/5">South link</div><div style="grid-area:13/3/14/4">Exit</div>'
 let {x,z}=game.player
 // Project the longer end rooms and short connecting corridors onto the schematic.
 const bands=x>=2&&x<=10?[-22,-18,-5.5,5.5,18,22]:[-22,-20,-12,-4,4,12,20,22]
 const rows=bands.length===6?[0,1,4,8,11,12]:[0,1,3,5,7,9,11,12]
 let i=0
 while(i<bands.length-2&&z>bands[i+1])i++
 const markerRow=rows[i]+(z-bands[i])/(bands[i+1]-bands[i])*(rows[i+1]-rows[i])
 map+='<i style="left:'+((x+9)/30*100)+'%;top:'+(markerRow/13*100)+'%;transform:translate(-50%,-50%) rotate('+(-game.yaw)+'rad)">▲</i></div>'
 let logs=s.notes.slice(-6).reverse().map(m=>'<p>'+m+'</p>').join('')
 panel('journal',time()+'  /  West & East wings','Shift book','<div class="journal">'+map+'<div><small class="mapKey">'+time()+'  /  ▲ Your position</small><small>CURRENT OBJECTIVE</small><p>'+objectiveText()+'</p><small>RECENT ENTRIES</small>'+logs+'</div></div><small>▲ Your position　 /　 The centre rooms connect both wings.</small>',{back:['Close  [M]',play]},true)
}
function advance(n,note){
 s.stage=n
 if(note)s.notes.push(note)
 checkpoint();reveal();fx('ok')
}
function note(title,text,callback=play,label='Close  [E]'){
 panel('note','St. Agnes Hospital  /  '+time(),title,'<p>'+text+'</p>',{dismiss:[label,callback]})
}
function codePanel(title,hint,answer,success){
 let input=''
 let grid='',actions={}
 for(let n of [1,2,3,4,5,6,7,8,9,'⌫',0,'C']){
  let id='n'+n
  grid+=button(n,id)
  actions[id]=()=>{
   fx('tick')
   input=n==='C'?'':n==='⌫'?input.slice(0,-1):input+n
   if(input===answer){success();return}
   if(input.length===answer.length){$('digits').textContent='DENIED';fx('error');input=''}
   else $('digits').textContent=input.padEnd(answer.length,'_')
  }
 }
 panel('keypad','Access control',title,'<p>'+hint+'</p><div id="digits" class="readout">'+'_'.repeat(answer.length)+'</div><div class="grid">'+grid+'</div>',{cancel:['Back',play]})
 for(let id in actions)$(id).onclick=actions[id]
}
function breaker(){
 const switches=[3,5,7,9,12,16],on=new Set()
 let total=0
 function draw(){
  total=[...on].reduce((a,b)=>a+b,0)
  panel('puzzle','Engineering  /  Backup bus','Cold start','<p>Fuse fitted. Engage exactly three circuits for a load of 26 A. Circuits in adjacent slots share a line and cannot run together.</p><div class="readout" id="load">'+total+' / 26 A</div><div class="grid">'+switches.map((n,i)=>button(n+' A','sw'+i,on.has(n)?'on':'')).join('')+'</div>',{back:['Back',play],start:['Energise',()=>{
   if(total===26&&on.size===3&&!switches.some((v,i)=>on.has(v)&&on.has(switches[i+1]))){
    advance(6,'Backup online. CCTV archive restored.')
    game.scare();note('Motion alert','A man in an orderly’s coat stands in the doorway. You blink. Only the creak of his shoes remains.\n\nThe console prints a warning in your handwriting.\n\n“He hears running. Hide around corners with your light off, or hold the beam on him for three seconds.”',()=>{play();game.hunter.hide(9)})
   }else{fx('error');$('load').textContent='OVERLOAD · CHECK SLOTS'}
  }]})
  switches.forEach((n,i)=>$('sw'+i).onclick=()=>{fx('switch');on.has(n)?on.delete(n):on.add(n);draw()})
 }
 draw()
}
function oxygen(){
 let water=[8,0,0],caps=[8,5,3],held=-1
 function draw(){
  panel('puzzle','Theatre  /  Manifold','Oxygen bypass','<p>Balance the two largest cylinders at 4 litres each. Select a source and then a destination. Gas flows until the source is empty or the destination is full.</p><div class="grid">'+caps.map((n,i)=>button(water[i]+' / '+n+' L','v'+i,i===held?'on':'')).join('')+'</div>',{back:['Back',play],reset:['Reset',oxygen]})
  caps.forEach((n,i)=>$('v'+i).onclick=()=>{
   if(held<0){if(!water[i]){fx('error');return}held=i;fx('tick')}
   else{
    let q=Math.min(water[held],n-water[i]);water[held]-=q;water[i]+=q;held=-1;fx('static')
   }
   if(water[0]===4&&water[1]===4){
    advance(10,'Isolation PIN follows the patient’s journey from earliest to latest.')
    note('Pressure stable','The pipe above you stops rattling. Three soft knocks come from the other side of the wall.\n\nIsolation override enabled. Use the three case digits in chronological order. [M] opens your notes.')
   }else draw()
  })
 }
 draw()
}
function laundry(){
 let sequence=[1,3,0,2,1,0],entered=[],names=['Soak','Wash','Rinse','Spin'],round=0
 function run(){
  let current=++round,i=0;entered=[]
  panel('puzzle','Laundry  /  Cycle memory','Replay cycle','<p>The drum is sealed. Watch the buttons, then repeat the last wash cycle to release the linen bag.</p><div class="readout" id="sequence">WATCH</div><div class="grid">'+names.map((n,i)=>button(n,'cy'+i)).join('')+'</div>',{back:['Back',play],again:['Replay',run]})
  let container=$('sequence')
  function next(){
   if(round!==current||!container.isConnected)return
   if(i===sequence.length){
    container.innerText='YOUR TURN'
    names.forEach((n,j)=>$('cy'+j).onclick=()=>{
     if(j!==sequence[entered.length]){fx('error');run();return}
     fx('tick');entered.push(j);container.innerText=entered.length+' / 6'
     if(entered.length===sequence.length)trace('wash')
    });return
   }
   let b=$('cy'+sequence[i++]);b.className='on';container.innerText=names[sequence[i-1]].toUpperCase();fx('switch')
   setTimeout(()=>{b.className='';setTimeout(next,180)},560)
  }
  setTimeout(next,600)
 }
 run()
}
function trace(id){
 let entries={
  records:['Transfer form','17:40   /   Records   /   Digit '+s.nums[3],'E. Vale, night porter. Smoke inhalation. He was found conscious at the fire door, holding a ring of ward keys. Admitted under the name of a child who died here ten years ago.'],
  xray:['Radiology report','19:15   /   Radiology   /   Digit '+s.nums[4],'The films show an old fracture of the left wrist. I have the same break. Fell out of an apple tree when I was nine.\n\nA handwritten instruction reads “Transfer to Isolation. Remove all personal effects.”'],
  wash:['Bloodless linen','21:05   /   Laundry   /   Digit '+s.nums[5],'An old security jacket lies inside the drum. The label bears my name. The pockets are full of ash.\n\nOne small brass key has melted into the lining.']
 }
 let [title,line,story]=entries[id],f=s.flags
 if(!f[id]){f[id]=true;advance(f.records&&f.wash&&f.xray?9:8,line)}
 note(title,line+'\n\n'+story)
}
function patrol(id){
 let [title,desc,n]={
  admit:['Admissions','The register lists thirty-two patients, all discharged before the fire. A line in fresh ink brings the count back up to thirty-three.',0],
  a:['Ward A','Bed 03. The mattress is warm. The nurse has written “still breathing” every hour for the last six years.',1],
  b:['Ward B','Bed 06. A call bell rings under the pillow. Its cord ends in a clean cut. The name at the foot of the bed is yours.',2]
 }[id]
 let entry=title+'   /   Seal '+s.nums[n],f=s.flags
 if(s.stage===2&&!f[id]){
  f[id]=true
  if(f.admit&&f.a&&f.b){advance(3,entry);game.scare();desc+='\n\nThe lights fail. Find a spare fuse in Pharmacy. Use the seals in patrol order.'}
  else advance(2,entry)
  if(id==='b')fx('bell')
 }
 note(title,desc+'\n\n'+entry)
}
const phoneLocations={3:'Outside Isolation',4:'North link',5:'South link'}
function tapeStamp(i){return '02:'+['11','26','54'][s.lines.indexOf(i)]}
function changeFeed(delta){
 feed=(feed+delta+6)%6;feedTime=0;feedDelay=0;fx('static')
 let required=(s.stage===1&&feed<3)||(s.stage===6&&feed>=3)
 let logged=s.flags['cam'+feed]
 show('feed','<div class="feedbar"><span><i class="dot"></i> REC　 CAM '+pad(feed+1)+'　/　'+feeds[feed][0].toUpperCase()+'</span><span>'+time()+(s.stage===6&&feed>=3?'　 /　 PLAYBACK '+tapeStamp(feed):'　 VHS • SP')+'</span></div><div class="feedbar">'+button('‹ Prev','prev','feedBtn')+button(logged?'Logged':required?'Syncing…':'Live','scan','feedBtn')+button('Next ›','next','feedBtn')+button('Leave','leave','feedBtn')+'</div>',{prev:()=>changeFeed(-1),next:()=>changeFeed(1),leave:play,scan:()=>{
  if(!required||logged||feedTime<2)return
  s.flags['cam'+feed]=true;fx('ok');logged=true;$('scan').disabled=true;$('scan').textContent='Logged'
  if(s.stage===6)s.notes.push(tapeStamp(feed)+'   /   '+phoneLocations[feed])
  const complete=[0,1,2].every(n=>s.flags['cam'+(n+(s.stage===6?3:0))])
  if(complete){
   let second=s.stage===6
   advance(second?7:2,second?'Answer the red phones from earliest to latest.':'Patrol order  /  Admissions → Ward A → Ward B')
   game.render(s.stage)
   if(second){fx('whisper');note('Tape recovered','The same figure appears on three tapes. The sound of a phone ringing bleeds through the static.\n\nA woman whispers, “Follow him. Answer the three red phones in time order. You wrote it down.”\n\nCheck the timestamps in the shift book [M].')}
   else note('Round one','Ward B shows movement. Both main corridors are clear.\n\nCheck the files at Admissions, Ward A and Ward B. Record the three brass seal numbers in that order. The map and notes are in your shift book [M].')
  }else checkpoint()
 }})
 $('scan').disabled=true
}
function monitor(dt){
 feedTime+=dt;feedDelay-=dt
 if(feedDelay<=0){
  game.render(s.stage,feed);feedDelay=.14
 }
 if(feedTime>=2&&$('scan').textContent==='Syncing…'){
  $('scan').disabled=false;$('scan').textContent=touchDevice?'Log feed':'Log feed  [E]'
 }
}
function cctv(){
 if(!s.stage){say('The shift log is on the desk, right of the monitors.');return}
 if(s.stage===13)return note('Outside line','A green light blinks on the emergency transmitter. The only way to get the tape out is through the old bedside call system.\n\nBridge the call points at Ward A, Ward B and Isolation. The Orderly will hear each one.',()=>{advance(14,'Rewire call panels at the head of each bed.');play()},'Connect transmitter')
 if(s.stage===15)return panel('puzzle','Security  /  Outside line','Last transmission','<p>You can send the tape as it is, or erase the section where you locked the fire door.</p>',{back:['Back',play],edit:['Cut tape',()=>broadcast(false)],all:['Send all',()=>broadcast(true)]})
 feed=s.stage===6?3:0;changeFeed(0)
}
function broadcast(full){
 s.flags.full=full;advance(16,full?'Tape sent in full.':'Edited tape sent.')
 fx('static');note('Transmission sent',full?'At the other end of the line, a woman takes a sharp breath. “Eli? I thought we’d lost you.”\n\nThe south exit clicks open.':'The tape winds down. A few inches of film curl at your feet like burnt paper. The screaming has stopped.')
}
function interact(){
 let target=game.focus
 if(!target)return
 let {id,collider}=target,f=s.flags,n=s.nums,stage=s.stage
 if(collider){
  if(target.locked){fx('error');say('Isolation is under pressure lock. The override is beside the door.')}
  else if(!game.slide(target))say('Step clear of the door.')
  return
 }
 fx('switch')
 if(id==='log'){
  if(stage===0)advance(1,'23:00  /  Report for the final lock-up.')
  return note('Night handover','16 October 1998\n\nEli,\n\nOne last shift before they knock this place down. Log feeds 01 through 03 on the security monitors. Then make your rounds. I left the charts where they used to be.\n\nIf you hear the call bells again, remember the building has been empty since the fire.\n\n— Ruth')
 }
 if(id==='cctv')return cctv()
 if(['admit','a','b'].includes(id)&&stage>=2)return patrol(id)
 if(id==='pharm'&&stage===3)return codePanel('Fuse cabinet','Enter the seals in patrol order.\nAdmissions  /  Ward A  /  Ward B',n.slice(0,3).join(''),()=>{
  advance(4,'Ceramic fuse released to the Pharmacy desk.');play();say('The dispenser clunks. Check the Pharmacy desk.')
 })
 if(id==='fuse'&&stage===4){
  advance(5,'Fuse collected. Maintenance is in the east wing.');fx('whisper');play()
  return say('Something is following me. I can hear it breathe.')
 }
 if(id==='power'&&stage===5)return breaker()
 if(id.startsWith('line')&&stage===7&&s.answered<3){
  if(id!=='line'+s.lines[s.answered]){
   fx('error');return say('Dead line. Check the playback times in the shift book. [M]')
  }
  let messages=['“Eli? I can hear you walking. Stay away from the windows.”','“He still has your keys. He can open every door.”','“The diary. Look on the table in the Staff room. Please remember me.”']
  let text=messages[s.answered++]
  fx('whisper',target,.6);game.scare()
  advance(7,s.answered===3?'Ruth left her diary in the Staff room.':null)
  return note('Line '+s.answered+' of 3',text)
 }
 if(id==='staff'&&stage>=7&&(stage>7||s.answered===3)){
  if(stage===7)advance(8,'The case digits go in time order.')
  return note('Ruth’s diary','17 October 1992\n\nThey told me my brother died in the fire. I saw him alive afterwards. The Orderly took him through Records and Radiology. His uniform went to Laundry.\n\nThe digits on those three slips open Isolation if you follow the times. Balance the oxygen in Theatre first.\n\nEli, why did you lock that door?')
 }
 if(['records','xray','wash'].includes(id)&&stage>=8)return id==='wash'&&!f.wash?laundry():trace(id)
 if(id==='gas'&&stage===9)return oxygen()
 if(id==='lock'&&stage===10)return codePanel('Isolation','Enter the case digits in order of time. Consult [M] outside the panel.',n.slice(3).join(''),()=>{
  advance(11,'Pressure lock disengaged.');fx('door');play()
 })
 if(id==='band'&&stage===11){
  advance(12,'Mortuary  /  Above 08, between 04 and 06. Born 12 May.')
  return note('Patient E. Vale','My wristband. The same name. The same birthday. A date of death six years ago tonight.\n\nA note in Ruth’s hand is tied to it.\n\n“Your drawer is directly above 08, between 04 and 06. Your birthday opens it. 12 May.”')
 }
 if(id==='morgue'&&stage===12)return codePanel('Cold storage','Drawer (one digit) followed by the patient’s birth date (DDMM).\nDrawers run 01–03, 04–06, 07–09.', '51205',()=>{
  advance(13,'Fire tape recovered. The south exit is unlocked.');game.scare()
  note('The last reel','A tape recorder lies on my chest. I press play.\n\nMy voice says, “They’ll spread the smoke.” A lock turns. Thirty-two people strike the other side of the door.\n\nThe Orderly takes off his mask. I know that face. I’ve been shaving it every morning for thirty years.\n\nI can leave now. Or send the tape from Security.')
 })
 if(id.startsWith('relay')&&stage===14&&!f[id]){
  f[id]=true;fx('bell',target);game.scare();game.hunter.hide(4)
  advance(f.relayA&&f.relayB&&f.relayI?15:14,target.label+' linked.');return say('Circuit bridged. Move.')
 }
 if(id==='exit'&&(stage===13||stage===16)){
  return panel('puzzle','South link','Clock out?','<p>'+(stage===13?'The recorder is still in your pocket. You can leave with it, or go back to Security to broadcast the tape.':'Daylight spills through a crack in the door.')+'</p>',{back:['Stay',play],leave:['Leave hospital',ending]})
 }
 say(id==='exit'?'Lockdown in effect. Finish the current round.':id.startsWith('relay')?'Call system offline or already bridged.':objectiveText());fx('error')
}
function caught(){
 fx('drop');s.deaths++;checkpoint()
 panel('caught','Signal interrupted','Lost time','<p>The Orderly has taken you back to the security office. Your shift book is intact.</p><p>Hold the flashlight on his chest for three seconds to drive him away. Crouch in the dark to slip past him.</p>',{retry:['Wake up',()=>start(true)],quit:['Main menu',home]})
}
function ending(){
 const index=s.stage===13?0:s.flags.full?2:1
 const [title,story]=[
  ['Another night','The car won’t start. I turn the key again. Inside the hospital, a telephone rings.\n\nWhen I pick it up, Ruth asks if I can cover one last shift.'],
  ['Clean record','The morning paper calls me a hero. Ruth never calls again. At night, I can still hear them knocking on the inside of the front door.'],
  ['Day release','They read out thirty-three names on the radio. The last is mine. Ruth finally has the truth.\n\nThe sun comes up over the empty lot where St. Agnes stood. This time I am there to see it.']
 ][index]
 fx('bell');panel('ending','Ending 0'+(index+1)+' / 03　 ·　 06:00',title,'<p>'+story+'</p><small>SHIFT COMPLETE　 /　 '+Math.floor(s.elapsed/60)+'m '+Math.floor(s.elapsed%60)+'s on patrol　 /　 '+s.deaths+' blackouts</small>',{again:['Main menu',home]})
}
