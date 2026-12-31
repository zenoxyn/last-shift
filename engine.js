import * as T from 'three'
import {build,feeds,distance,clamp} from './world.js'
import {createHunter,collides,clearLine} from './hunt.js'
import {listen,fx} from './sound.js'

export function engine(canvas,config){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 let scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.045,49)
 scene.background=new T.Color(0x0a1313);scene.fog=new T.FogExp2(0x152322,.052)
 let world=build(scene,renderer),hunter=createHunter(scene,world,fx)
 const phantom=hunter.g.clone()
 scene.add(phantom)
 let stillTime=0,viewTime=0
 const securityCamera=new T.PerspectiveCamera(66,1.6,.08,44)
 securityCamera.position.set(1.45,2.61,20.85);securityCamera.lookAt(0,.83,12)
 const spot=new T.SpotLight(0xfff4d9,13,17,.46,.78,1.36)
 spot.shadow.mapSize.set(1024,1024);spot.shadow.bias=-.0002;spot.shadow.normalBias=.019;spot.shadow.camera.near=.1;spot.shadow.camera.far=17
 scene.add(spot,spot.target)
 let fill=new T.PointLight(0xffe2bc,.28,3);scene.add(fill)
 const dust=new Float32Array(3*2100)
 for(let i=0;i<dust.length;i+=3){dust[i]=Math.random()*30-9;dust[i+1]=Math.random()*3.3;dust[i+2]=Math.random()*44-22}
 let geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(dust,3))
 let particles=new T.Points(geom,new T.PointsMaterial({size:.009,transparent:true,opacity:.29,color:0xebe7bf,depthWrite:false}))
 scene.add(particles)
 const forward=new T.Vector3(),keys=new Set()
 const player=new T.Vector3(),stick=new T.Vector2()
 const targets=[...world.items,...world.doors],delta=new T.Vector3()
 let yaw=0,pitch=0,crouch=false,flash=false,t=0,foot=0,stamina=1,bob=0,fear=0,heart=0,event=35,fluctuate=0,glitch=0,lockedOut=false
 let focus=null,mode=-1,apparition=0
 function resize(){
  const budget=({Low:520000,Medium:1100000,High:2200000})[config.quality]
  const ceiling=canvas.ownerDocument.body.classList.contains('touch')?Math.sqrt(budget/(innerWidth*innerHeight)):Infinity
  let scale=Math.min(ceiling,devicePixelRatio,({Low:540,Medium:940,High:1440})[config.quality]/innerHeight,1.5)
  const width=Math.floor(innerWidth*scale),height=Math.floor(innerHeight*scale)
  if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();spot.castShadow=config.quality!=='Low';renderer.shadowMap.autoUpdate=false
  canvas.style.filter='brightness('+config.brightness+'%)'
 }
 resize()
 function spawn(){
  player.set(-5.15,1.62,16.33);yaw=-.12;pitch=-.278;flash=false;crouch=false;fear=0;stamina=1;lockedOut=false;bob=0;foot=0;event=24
  stick.set(0,0);hunter.hide(30);stillTime=0;apparition=0;keys.clear()
 }
 spawn()
 function look(x,y){
  yaw-=x*.00038*config.sensitivity;pitch=clamp(pitch-y*.00038*config.sensitivity,-1.5,1.5)
 }
 function toggle(which){if(which==='KeyF'){flash=!flash;fx('switch')}else crouch=!crouch}
 function aim(){
  let best=9;focus=null
  for(let item of targets){
   if(!item.group.visible)continue
   let door=!!item.collider,x=item.x,z=item.z
   delta.set(x,door?clamp(player.y+forward.y*distance(player,item),.23,2.26):item.y,z)
   let dist=delta.sub(player).length()
   if(dist>(door?2.32:2.45))continue
   let dot=forward.dot(delta.normalize()),error=Math.sqrt(Math.max(0,1-dot*dot))*dist
   if(dot<.22||error>(door?.91:.31)+dist*.078||!clearLine(player,item,world.blocks,item.collider))continue
   let score=error+dist*.057+(door?.17:0)
   if(score<best){focus=item;best=score}
  }
  return focus
 }
 function slide(d){
  if(d.open&&Math.abs(player.x-d.x)<.42&&Math.abs(player.z-d.z)<1.3)return false
  d.open=!d.open;fx('door',d);return true
 }
 function move(x,z){
  let n=Math.ceil(Math.hypot(x,z)/.08)
  for(let i=0;i<n;i++){
   let X=player.x+x/n,Z=player.z+z/n
   if(!world.blocks.some(b=>collides(X,player.z,b)))player.x=X
   if(!world.blocks.some(b=>collides(player.x,Z,b)))player.z=Z
  }
 }
 function render(stage,feed=-1){
  if(mode!==feed)viewTime=0
  if(feed>=0)apparition=0
  mode=feed
  phantom.visible=apparition>0&&feed<0
  if(feed!==-1){
   viewTime+=.14
   let ghosts={2:[-5.7,-8.18],3:[12.5,-6.2],4:[7.7,-19.2],5:[5.4,19.22]}
   if(ghosts[feed]&&viewTime>.53&&((feed===2&&stage<=2)||stage===6)){
    const [x,z]=ghosts[feed];phantom.visible=true
    phantom.position.set(x,0,z)
    phantom.rotation.y=Math.atan2(feeds[feed][1]-x,feeds[feed][3]-z)+Math.sin(viewTime)*.17
    phantom.children[2].rotation.z=-.6*Math.cos(viewTime)
   }
  }
  if(feed===-1){
   camera.position.copy(player);camera.position.y+=Math.sin(bob*2)*.018*config.bob
   camera.rotation.set(pitch,yaw,Math.sin(bob)*.004*config.bob,'YXZ');camera.fov=config.fov
  }else{
   let [,x,y,z,u,v,w]=feeds[feed];camera.position.set(x,y,z);camera.lookAt(u,v,w);camera.fov=76
  }
  camera.updateProjectionMatrix();camera.getWorldDirection(forward)
  renderer.shadowMap.needsUpdate=spot.castShadow&&(!spot.shadow.map||flash&&feed<0)
  spot.position.copy(camera.position);spot.position.y-=.105
  spot.target.position.copy(camera.position).addScaledVector(forward,8)
  spot.intensity=flash&&feed<0?16*(glitch>0?.32:1):0
  fill.position.copy(camera.position);fill.intensity=feed<0?(flash?.47:.19):1.1
  world.flicker.value=fluctuate>0&&config.flicker?(.14+Math.random()*.7):.98+Math.sin(t*9)*.02
  world.power.value=stage===3||stage===4||stage===5?.31:stage>=7?.63:1
  if(glitch>0&&config.flicker)world.power.value*=.15
  world.glows.forEach(({o,l})=>o.material.opacity=l.red?.46:.26*world.power.value*world.flicker.value)
  for(let a of world.items)a.spark.material.opacity=.48+.28*Math.sin(t*3)
  particles.position.y=Math.sin(t*.31)*.12;particles.position.x=Math.sin(t*.17)*.24
  if(feed<0&&player.x<-2&&player.z>12&&t>=stillTime){
   world.display.visible=false;renderer.setRenderTarget(world.monitor)
   renderer.render(scene,securityCamera)
   renderer.setRenderTarget(null);world.display.visible=true;stillTime=t+.5
  }
  renderer.shadowMap.needsUpdate=spot.castShadow&&(!spot.shadow.map||flash&&feed<0)
  renderer.render(scene,camera)
 }
 function tick(dt,stage){
  t+=dt;apparition-=dt
  let down=k=>+keys.has(k)
  let x=down('KeyD')-down('KeyA'),z=down('KeyS')-down('KeyW')
  if(!document.pointerLockElement)look((down('ArrowRight')-down('ArrowLeft'))*dt*720,(down('ArrowDown')-down('ArrowUp'))*dt*560)
  if(!x&&!z){x=stick.x;z=stick.y}
  let moving=!!(x||z)
  if(stamina>.32)lockedOut=false
  let sprint=moving&&(down('ShiftLeft')||down('ShiftRight'))&&!crouch&&!lockedOut
  stamina=clamp(stamina+dt*(sprint?-.146:.087),0,1);if(stamina<=0)lockedOut=true
  let v=(crouch?1.03:sprint?4.12:2.03)*dt/Math.max(1,Math.hypot(x,z))
  let X=player.x,Z=player.z
  move((x*Math.cos(yaw)+z*Math.sin(yaw))*v,(z*Math.cos(yaw)-x*Math.sin(yaw))*v)
  let step=Math.hypot(player.x-X,player.z-Z)
  player.y+=((crouch?.93:1.62)-player.y)*Math.min(1,dt*11)
  foot+=step;bob+=step*(sprint?3.25:4.18)
  if(foot>(sprint?.96:.73)){foot=0;fx('step',null,crouch?.21:sprint?1.27:.69)}
  listen(player.x,player.z,yaw)
  for(let d of world.doors){
   if(d.t==+d.open)continue
   let a=d.t;d.t=clamp(a+(d.open?1:-1)*dt*1.63,0,1)
   d.collider.z=d.z-d.t*d.t*(3-2*d.t)*1.73
   if(collides(player.x,player.z,d.collider)){d.open=true;d.t=a;d.collider.z=d.group.position.z}
   d.group.position.z=d.collider.z
  }
  event-=dt;fluctuate-=dt;glitch-=dt
  if(event<0){
   event=13+Math.random()*23;fluctuate=1.2
   let at={x:player.x+Math.sin(yaw)*4,z:player.z+Math.cos(yaw)*4}
   let which=Math.floor(Math.random()*6)
   if(which===5&&stage>1&&!hunter.g.visible){
    for(let dist=10;dist>=4;dist-=2){
     let x=player.x+forward.x*dist,z=player.z+forward.z*dist
     if(clearLine(player,{x,z},world.blocks)&&!world.blocks.some(b=>collides(x,z,b))){
      phantom.position.set(x,0,z);phantom.rotation.y=yaw
      apparition=1.32;fx('whisper',{x,z});break
     }
    }
   }else if(which===0&&stage>2){
    let d=world.doors.find(d=>d.open&&distance(d,player)>2&&distance(d,player)<10)
    if(d)slide(d)
   }else if(which===1&&stage>4){glitch=.63;fx('drop',at)}
   else fx(stage>2?['knock','whisper','bell','whisper','knock','step'][which]:'knock',at,.63)
  }
  if(Math.random()<.11*dt)fluctuate=.16+Math.random()*.7
  fear=hunter.update(dt,player,stage,flash,sprint,crouch,forward)
  heart-=dt
  if(fear>.15&&heart<=0){heart=1.36-fear*.72;fx('heart',null,fear)}
  render(stage)
  return {focus:aim(),fear,crouch,flash,stamina,sprint,lockedOut,yaw}
 }
 function scare(){glitch=.84;fluctuate=2;fx('drop')}
 function updateItems(s){
  for(let id of ['band','fuse'])world.pickups[id].group.visible=id==='band'?s.stage<=11:s.stage===4
  for(let d of world.doors)if(d.room==='Isolation'&&s.stage<11){d.locked=true;d.open=false}else d.locked=false
 }
 return {world,player,hunter,stick,keys,look,toggle,slide,resize,tick,render,spawn,scare,updateItems,get yaw(){return yaw},get focus(){return focus}}
}
