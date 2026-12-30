import * as T from 'three'
import {distance,clamp} from './world.js'

export function collides(x,z,b,r=.27){
 let dx=Math.max(0,Math.abs(x-b.x)-b.w),dz=Math.max(0,Math.abs(z-b.z)-b.d)
 return dx*dx+dz*dz<r*r
}
export function clearLine(a,b,blocks,ignore){
 let dx=b.x-a.x,dz=b.z-a.z
 for(let o of blocks){
  if(!o.wall||o===ignore)continue
  let t0=(o.x-o.w-a.x)/(dx||1e-9),t1=(o.x+o.w-a.x)/(dx||1e-9)
  let s0=(o.z-o.d-a.z)/(dz||1e-9),s1=(o.z+o.d-a.z)/(dz||1e-9)
  if(Math.max(0,Math.min(t0,t1),Math.min(s0,s1))<=Math.min(1,Math.max(t0,t1),Math.max(s0,s1)))return false
 }
 return true
}
// Shared clearance grid. Closed doors are passable to the orderly, who must slide them open.
export function navigation(world){
 const W=75,H=110,grid=new Uint8Array(W*H),prev=new Int32Array(W*H),q=new Int32Array(W*H)
 const pos=i=>({x:(i%W)*.4-8.8,z:Math.floor(i/W)*.4-21.8})
 const fixed=world.blocks.filter(b=>!world.doors.some(d=>d.collider===b))
 for(let i=0;i<grid.length;i++){let p=pos(i);grid[i]=+fixed.some(b=>collides(p.x,p.z,b,.29))}
 function nearest(p){
  let best=Infinity,k=0
  for(let i=0;i<grid.length;i++)if(!grid[i]){let a=pos(i),d=(p.x-a.x)**2+(p.z-a.z)**2;if(d<best){best=d;k=i}}
  return k
 }
 return function path(a,b){
  let start=nearest(a),end=nearest(b),head=0,tail=1
  prev.fill(-1);q[0]=start;prev[start]=start
  while(head<tail&&prev[end]===-1){
   let k=q[head++]
   for(let i of [k+1,k-1,k+W,k-W])if(!grid[i]&&prev[i]===-1){prev[i]=k;q[tail++]=i}
  }
  let path=[]
  if(prev[end]!==-1)for(let i=end;i!==start;i=prev[i])path.push(pos(i))
  return path.reverse()
 }
}
function figure(scene){
 let g=new T.Group(),limbs=[]
 const black=new T.MeshPhongMaterial({color:0x090a09}),gown=new T.MeshPhongMaterial({color:0x35352e}),skin=new T.MeshPhongMaterial({color:0x5e5546})
 function mesh(geo,mat,x,y,z,parent=g){let m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m}
 function oval(x,y,z,a,b,c,m,parent){let o=mesh(new T.SphereGeometry(1,14,10),m,x,y,z,parent);o.scale.set(a,b,c);return o}
 oval(0,1.46,0,.28,.417,.16,gown);oval(0,1.82,.058,.09,.193,.094,black)
 let head=new T.Group();g.add(head);head.position.set(0,1.986,.115);head.rotation.z=-.38
 oval(0,0,0,.134,.192,.147,skin,head);oval(0,-.061,.101,.114,.159,.087,black,head)
 for(let s of [-1,1]){
  oval(.05*s,-.025,.18,.017,.011,.011,new T.MeshBasicMaterial({color:0xcbbc9d}),head)
  let arm=new T.Group();arm.position.set(s*.243,1.662,0);g.add(arm);limbs.push(arm)
  oval(.056*s,-.26,0,.076,.33,.09,gown,arm);oval(s*.096,-.724,.05,.047,.29,.054,black,arm)
  for(let j=0;j<4;j++)oval(.09*s,-1.02,j*.022,.009,.13,.009,skin,arm)
  let leg=new T.Group();leg.position.set(s*.107,.91,0);g.add(leg);limbs.push(leg)
  oval(0,-.438,0,.073,.49,.08,black,leg);oval(0,-.84,.082,.083,.071,.18,black,leg)
 }
 mesh(new T.CylinderGeometry(.217,.297,.93,14),gown,0,1.1,0).scale.z=.65
 for(let i=0;i<18;i++){let a=i*Math.PI/9;oval(Math.sin(a)*.277,.706,.176*Math.cos(a),.055,.13+Math.random()*.17,.042,gown)}
 scene.add(g);g.visible=false
 return {g,walk(t){limbs.forEach((l,j)=>l.rotation.x=Math.sin(t+(j===0||j===3?0:Math.PI))*(j%2?.4:.18));head.rotation.z=Math.sin(t*.27)*.23-.26}}
}
export function createHunter(scene,world,sound){
 const {g,walk}=figure(scene),path=navigation(world),p=g.position
 let timer=30,alert=0,repath=0,trail=[],goal,stare=0,phase=0,foot=0,age=0,blink=0
 function hide(seconds=25){g.visible=false;timer=seconds;alert=0;age=0;stare=0;repath=0}
 function update(dt,player,stage,flash,sprint,crouch,forward){
  if(stage<6)return 0
  if(!g.visible){
   timer-=dt
   if(timer>0)return 0
   let options=[{x:0,z:0},{x:12,z:-15},{x:0,z:-17},{x:12,z:16},{x:6,z:20},{x:12,z:2},{x:0,z:12}]
    .filter(a=>distance(a,player)>8&&distance(a,player)<26&&!clearLine(a,player,world.blocks))
   if(!options.length)return 0
   let a=options[Math.floor(Math.random()*options.length)]
   p.set(a.x,0,a.z);g.visible=true;goal={x:player.x,z:player.z};sound('knock',p)
  }
  let d=distance(p,player),visible=clearLine(p,player,world.blocks)
  age+=dt;alert-=dt;repath-=dt;blink-=dt
  let watched=visible&&flash&&d<10&&forward.dot(new T.Vector3(p.x-player.x,1.44-player.y,p.z-player.z).normalize())>.932
  stare=watched?stare+dt:Math.max(0,stare-dt*.6)
  if(stare>2.3){sound('whisper',p);hide(31+Math.random()*19);return 0}
  if((visible&&d<(flash?15:crouch?3.1:8))||(sprint&&d<12)){
   goal={x:player.x,z:player.z};alert=6
  }
  if(repath<0){
   if(alert<=0&&(!goal||distance(p,goal)<1||!trail.length)){
    if(age>54){hide(16+Math.random()*15);return 0}
    goal={x:Math.random()<.5?0:12,z:clamp(player.z+Math.random()*20-10,-19,19)}
   }
   trail=path(p,goal);repath=.63
  }
  let rate=watched?.12:alert>0?2.36:1.06,step=rate*dt
  for(let door of world.doors)if(!door.locked&&!door.open&&distance(p,door)<1.2&&trail.some(q=>distance(q,door)<.65)){
   door.open=true;sound('door',door)
  }
  if(trail.length){
   let a=trail[0],r=distance(a,p)||.001,dx=(a.x-p.x)/r,dz=(a.z-p.z)/r
   let x=p.x+dx*Math.min(step,r),z=p.z+dz*Math.min(step,r)
   if(!world.blocks.some(b=>collides(x,z,b,.16))){p.x=x;p.z=z}
   if(r<step+.04)trail.shift()
   phase+=step*4;foot+=step
   if(foot>.93){sound('step',p,1.4);foot=0}
   g.rotation.y=visible?Math.atan2(player.x-p.x,player.z-p.z):Math.atan2(dx,dz)
  }
  walk(phase);p.y=.039*Math.sin(phase*2)
  if(visible&&d<.83&&!watched)return -1
  return clamp(1-d/12,0,1)*(visible?1:.52)
 }
 return {g,update,hide,path}
}
