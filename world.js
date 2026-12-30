import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const rooms=[
 ['Security','Admissions','Ward A','Ward B','Pharmacy'],
 ['Records','Maintenance','Theatre','Isolation','Mortuary'],
 ['Staff room','Radiology','Laundry']
]
export const centers=[16,8,0,-8,-16]
export const feeds=[
 ['West wing',1.45,2.61,20.85,0,.83,12],
 ['East wing',10.68,2.62,-20.85,12,.85,-9],
 ['Ward B',-2.45,2.85,-11.58,-6.5,1,-7],
 ['Isolation',14.45,2.85,-11.58,18,1,-7],
 ['North link',13.6,2.85,-21.8,2,1,-20],
 ['South link',-1.6,2.85,21.7,10,1,20]
]
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export function build(scene,renderer){
 const blocks=[],doors=[],items=[],lights=[],pickups={},labels=new Map(),batches=new Map()
 const loader=new T.TextureLoader(),flicker={value:1},power={value:1}
 let seed=971
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const mats={}
 // The fluorescent strips and their rough floor highlights share a lighting function.
 for(let k of ['paint','plaster','steel','tile','wood','plain','floor']){
  const src='/'+(k==='floor'?'tile':k)+'.webp'
  const tex=k==='plain'?null:loader.load(window.embedded?.[src]||src)
  if(tex){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace}
  let mat=mats[k]=new T.MeshPhongMaterial({map:tex,vertexColors:true,specular:k==='steel'?0x525453:k==='floor'?0x242824:0x080808,shininess:24})
  mat.customProgramCacheKey=()=>k
  mat.onBeforeCompile=s=>{
   s.uniforms.uFlick=flicker;s.uniforms.uPower=power
   s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nwp=(modelMatrix * vec4(transformed,1.)).xyz;')
   s.fragmentShader='varying vec3 wp;uniform float uFlick,uPower;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 wn=inverseTransformDirection(normal,viewMatrix);
    vec3 p=wp;float ax=abs(p.x-6.);
    bool link=abs(p.z)>18. && ax<=8.;
    bool hall=abs(ax-6.)<=2.05 && abs(p.z)<=20.;
    bool middle=ax<3.95;
    float spacing=hall?6.:(middle?11.:8.);
    vec2 source=vec2(hall?(p.x<6.?0.:12.):middle?6.:(p.x<6.?-5.6:17.6),floor(p.z/spacing+.5)*spacing);
    if(link&&!hall)source=vec2(6.,sign(p.z)*20.);
    float zone=sin(source.x*43.+source.y*3.7);
    float pool = 1. - .77*smoothstep(.47,spacing*.5,abs(p.z-source.y));
    float pulse=zone<-.51?uFlick:1.;
    bool emer=(hall&&abs(source.y-6.)<.1&&p.x>6.)||(!hall&&link)||(source.x>15.&&source.y==8.);
    float intensity=(.56+.33*zone)*pulse*uPower*(hall?pool:.8);
    vec3 tint=vec3(.49,1.,.88);
    if(source.x< -4. && source.y==16.){tint=vec3(1.,.72,.43);intensity=.47;}
    if(emer){tint=vec3(1.,.115,.052);intensity=.56;}
    if(source.x>14.&&source.y<=0.)tint=vec3(.56,.79,1.);
    vec3 L=vec3(source.x,2.95,source.y)-p;
    float atten=1./(1.+dot(L,L)*.53);
    float diffuse=max(0.,dot(wn,normalize(L)));
    float ao=.56+.44*smoothstep(.0,.24,min(p.y,3.22-p.y));
    if(wn.y>.9&&p.y<.05)ao=.48+.52*smoothstep(0.,.72,abs(abs(ax-6.)-2.));
    vec3 indirect=vec3(.009,.015,.018)*(.55+uPower*.45)+tint*intensity*(.055+atten*(.55+diffuse*3.));
    outgoingLight+=ao*indirect*diffuseColor.rgb;
    ${k==='floor'?`
    vec3 ray=normalize(p-cameraPosition);
    vec2 hit=p.xz+ray.xz*(2.96/max(.035,-ray.y));
    float rough=diffuseColor.r-.37;
    for(int n=-2;n<=2;n++){
     vec2 d=abs(hit-source-vec2(0.,float(n)*spacing)+rough*1.5);
     float stripe=exp(-d.x*3.6-d.y*1.2)+.12*exp(-d.x*2.5-d.y*.23);
     float lum=(hall && n!=0)?.43:1.;
     if(n==0||hall)outgoingLight+=tint*intensity*stripe*lum*(.57+rough)*1.64;
    }` : ''}
    // Local red spill from alarm beacons
    vec3 redLamp=vec3((p.x<6.?-1.76:13.76),2.46,floor(p.z/16.+.5)*16.+3.);
    float glowDistance=length(p-redLamp);
    outgoingLight+=vec3(1.,.045,.01)*exp(-2.5*glowDistance)*diffuseColor.rgb*2.3;
    #include <opaque_fragment>`)
  }
 }
 const glow=new T.MeshBasicMaterial({vertexColors:true})
 const unit=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,9),cyl=new T.CylinderGeometry(1,1,1,12)
 function place(g,m,c,x,y,z,w,h,d,rot=0,group=null,rx=0,rz=0){
  const geo=g.clone(),pos=geo.attributes.position,norm=geo.attributes.normal,uv=geo.attributes.uv,col=new T.Color(c),rgb=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i++){
   col.toArray(rgb,i*3)
   if(g===unit&&m!=='plain'){
    let sc=m==='floor'||m==='plaster'?4:m==='tile'?2:3.4
    uv.setXY(i,uv.getX(i)*(Math.abs(norm.getX(i))?d:w)/sc+(x+z)*.33,uv.getY(i)*(Math.abs(norm.getY(i))?d:h)/sc+y*.33)
   }
  }
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  geo.scale(w,h,d);geo.rotateX(rx);geo.rotateZ(rz);geo.rotateY(rot);geo.translate(x,y,z)
  const mat=m==='lit'?glow:mats[m]
  if(group){let o=new T.Mesh(geo,mat);o.castShadow=o.receiveShadow=true;group.add(o);return o}
  let key=m+'_'+Math.floor((x+3)/9)+'_'+Math.floor(z/10)
  if(!batches.has(key))batches.set(key,{mat,list:[]})
  batches.get(key).list.push(geo)
 }
 function box(x,y,z,w,h,d,c,m='steel',rot=0,group=null){return place(unit,m,c,x,y,z,w,h,d,rot,group)}
 function rod(x,y,z,r,h,c,axis='y',g=null){place(cyl,'plain',c,x,y,z,r,h,r,0,g,axis==='z'?Math.PI/2:0,axis==='x'?Math.PI/2:0)}
 function oval(x,y,z,w,h,d,c,g=null,rz=0){place(sphere,'plain',c,x,y,z,w,h,d,0,g,0,rz)}
 function block(x,z,w,d,wall=false){let b={x,z,w:w/2,d:d/2,wall};blocks.push(b);return b}
 const shadowTex=document.createElement('canvas');shadowTex.width=shadowTex.height=128
 const ctx=shadowTex.getContext('2d'),grad=ctx.createRadialGradient(64,64,1,64,64,64)
 grad.addColorStop(0,'#000e');grad.addColorStop(.52,'#0009');grad.addColorStop(1,'#0000');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const shadowMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowTex),transparent:true,depthWrite:false})
 const shadows=[]
 function contact(x,z,w,d){let geo=new T.PlaneGeometry(w*1.8,d*1.8);geo.rotateX(-Math.PI/2);geo.translate(x,.008,z);shadows.push(geo)}
 function solid(x,z,w,d){block(x,z,w,d);contact(x,z,w,d)}
 function sign(text,x,y,z,w,h,angle=0,bg='#213a35',fg='#e8ede1',group=scene){
  const id=text+bg+fg+w/h
  if(!labels.has(id)){
   let canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.round(512*h/w)
   let c=canvas.getContext('2d'),H=canvas.height
   c.fillStyle=bg;c.fillRect(0,0,512,H);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle'
   c.font='bold '+Math.floor(Math.min(H*.64,800/text.length))+'px sans-serif';c.fillText(text,256,H*.53,480)
   let t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
   labels.set(id,new T.MeshBasicMaterial({map:t,color:0xbbc4bd}))
  }
  let o=new T.Mesh(new T.PlaneGeometry(w,h),labels.get(id));o.position.set(x,y,z);o.rotation.y=angle;group.add(o);return o
 }
 const metal=0xb1bbb4,rubber=0x232726,enamel=0xd2d7c7,green=0x577e72,walnut=0x79543a,ivory=0xe7e1ca
 function wall(x,z,len,side=false){
  block(x,z,side?.16:len,side?len:.16,true)
  function part(y,h,d,c,m){box(x,y,z,side?d:len,h,side?len:d,c,m)}
  part(2.24,1.92,.16,ivory,'paint');part(.64,1.28,.16,green,'paint');part(.08,.16,.21,rubber,'steel')
  part(1.26,.045,.19,metal,'steel');part(.91,.16,.25,0x49372c,'wood');part(.95,.025,.262,0x997357,'wood')
  part(3.09,.09,.21,0x62655e,'steel')
 }
 const half=Math.PI/2
 function door(x,z,room,side){
  let group=new T.Group();scene.add(group);group.position.set(x,0,z)
  let collider=block(x,z,.135,1.62,true)
  const data={x,z,room,side,group,collider,t:0,open:false}
  doors.push(data)
  for(let a of [-1,1]){
   box(x,1.205,z+.86*a,.245,2.41,.11,0x474f4a)
   box(0,1.14,a*.75,.085,2.28,.1,0x494e47,'steel',0,group)
   box(.043*a,.34,0,.02,.5,1.48,metal,'steel',0,group)
   box(.054*a,1.1,.55,.04,.47,.047,metal,'plain',0,group)
   box(.05*a,1.69,0,.012,.52,.64,0x131b1b,'plain',0,group)
   for(let t of [-1,1])box(.061*a,1.69+t*.26,0,.016,.035,.67,metal,'steel',0,group)
   for(let k=-3;k<=3;k++)box(.0645*a,1.69,k*.085,.007,.51,.006,0x666c64,'steel',0,group)
   sign(room.toUpperCase(),x+a*.152,2.55,z,1.64,.33,a*half,room==='Isolation'?'#7b3124':'#15312e')
  }
  box(0,1.16,0,.07,2.32,1.55,room==='Isolation'?0x773229:0x95785c,'wood',0,group)
  box(x,2.76,z,.23,.88,1.8,ivory,'paint');box(x,2.32,z,.25,.09,1.85,rubber)
  box(x,.016,z,.24,.028,1.7,metal)
  let buckets=new Map()
  for(let mesh of [...group.children]){
   if(!buckets.has(mesh.material))buckets.set(mesh.material,[])
   buckets.get(mesh.material).push(mesh.geometry);group.remove(mesh)
  }
  for(let [mat,list] of buckets){
   let mesh=new T.Mesh(mergeGeometries(list),mat)
   mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
  }
  return data
 }
 // Two wards surround a core with three accessible cross-passages.
 box(6,-.05,0,30,.1,44,0xd1cbb1,'floor');box(6,3.26,0,30,.12,44,enamel,'plaster')
 for(let s of [-1,1]){
  wall(6,s*22,30)
  wall(6,s*18,8)
  let outer=s<0?-9:21,inner=s<0?-2:14,core=s<0?2:10
  wall(outer,0,44,true)
  for(let z of [-12,-4,4,12])wall(inner+3.5*s,z,7)
  for(let i=0;i<5;i++){
   let z=centers[i],room=rooms[s<0?0:1][i]
   door(inner,z,room,s)
   for(let j of [-1,1]){
    let len=3.1+(Math.abs(z+j*4)>19?2:0)
    wall(inner,z+j*(.9+len/2),len,true)
   }
   // floor markers
   sign((s<0?'W':'E')+'0'+(i+1),inner-s*.1,1.66,z+1.43,.68,.29,-s*half)
  }
  for(let i=0;i<3;i++){
   let z=11-i*11,lo=[5.5,-5.5,-18][i],hi=[18,5.5,-5.5][i]
   door(core,z,rooms[2][i],-s)
   wall(core,(lo+z-.9)/2,z-.9-lo,true);wall(core,(hi+z+.9)/2,hi-z-.9,true)
  }
 }
 for(let z of [-5.5,5.5])wall(6,z,8)
 function strip(x,z,red=false){
  box(x,3.12,z,.53,.135,1.72,0x626864)
  box(x,3.04,z,.44,.04,1.59,rubber)
  for(let a of [-1,1])box(x+.11*a,3.01,z,.09,.038,1.52,red?0xff4835:0xdbfff3,'lit')
  lights.push({x,z,red})
 }
 for(let x of [0,12]){
  for(let z=-18;z<=18;z+=6)strip(x,z,x===12&&z===6)
  for(let i=0;i<3;i++)rod(x-1.72+i*.135,2.94,0,.05,43.7,i===0?0x724c3e:metal,'z')
  for(let z=-21;z<=21;z+=3)box(x-1.58,2.94,z,.46,.13,.047,rubber)
  for(let z of [-13,2,14]){
   box(x,2.62,z,2.08,.4,.07,rubber)
   for(let a of [-1,1]){
    rod(x+a*.86,2.99,z,.012,.5,rubber)
    sign(a>0?(x?'MORTUARY   ↑':'↑   WARDS   A – B'):(x?'EXIT   ↑':'↑   SECURITY'),x,2.62,z+a*.042,2,.34,a>0?0:Math.PI)
   }
  }
 }
 for(let x of [-5.6,17.6])for(let z of centers)strip(x,z,x>0&&z===8)
 for(let z of [-20,-11,0,11,20])strip(6,z,Math.abs(z)===20)
 for(let s of [-1,1]){
  for(let a of [-1,1]){
   box(6+a*.66,1.15,21.84*s,1.3,2.3,.19,0x405b52)
   box(6+a*.66,1.64,21.72*s,.86,.67,.06,0x141b1a)
   box(6+a*.66,.96,21.66*s,1.1,.08,.12,metal)
  }
  sign(s>0?'EXIT':'NO ENTRY',6,2.63,21.78*s,1.32,.4,s>0?Math.PI:0,'#dc2211','#fff')
  for(let x of [0,12]){
   // storm windows
   box(x,1.85,s*21.84,2.8,1.62,.12,0x142428)
   for(let a of [-1,1]){
    box(x+a*.68,1.85,s*21.75,1.25,1.47,.04,0x223639,'lit')
    for(let i=0;i<13;i++)box(x+a*.68,1.18+i*.115,s*21.69,1.32,.058,.075,metal)
   }
  }
 }
 function wheel(x,z){
  rod(x,.103,z,.095,.065,rubber,'x');rod(x,.103,z,.045,.08,metal,'x')
  rod(x,.21,z,.022,.24,metal)
 }
 function bed(x,z,covered=false){
  solid(x,z,2.26,1.01)
  box(x,.43,z,2.15,.14,.86,0x5a635e)
  box(x,.62,z,2.12,.28,.95,ivory,'paint')
  oval(x-.73,.79,z,.31,.12,.405,enamel)
  box(x+.3,.78,z,1.43,.14,.98,covered?enamel:0x859f97,'paint')
  if(covered){
   oval(x,.83,z,.8,.23,.37,ivory);oval(x-.72,.89,z,.23,.18,.195,ivory)
  }
  for(let a of [-1,1]){
   for(let b of [-1,1]){
    wheel(x+a*.91,z+b*.36);rod(x+a*1.09,.72,z+b*.46,.028,.89,metal)
   }
   rod(x+1.09*a,1.16,z,.035,.96,metal,'z');box(x+1.09*a,.92,z,.052,.32,.84,enamel)
   for(let j=0;j<2;j++)rod(x,.77+j*.18,z+a*.504,.022,1.66,metal,'x')
   for(let j=-3;j<=3;j++)rod(x+j*.25,.8,z+a*.504,.012,.32,metal)
  }
  rod(x-.87,1.28,z-.51,.019,1.93,metal);rod(x-.87,2.24,z-.51,.018,.45,metal,'x')
  box(x-.71,2.02,z-.51,.143,.31,.07,0xafb7a8,'plain')
  rod(x-.71,1.5,z-.51,.008,.75,metal)
 }
 function cabinet(x,z,w=1.25,h=1){
  solid(x,z,w,.6);box(x,h/2,z,w,h,.6,0xb3beb1)
  box(x,h,z,w+.045,.06,.64,metal)
  for(let j=0;j<Math.round(h*4);j++){
   let y=.15+j*.245
   box(x,y,z+.305,w-.04,.22,.03,0x84998e)
   box(x,y+.03,z+.347,.24,.035,.047,metal)
   box(x,y-.043,z+.325,.15,.044,.01,ivory,'plain')
  }
 }
 function desk(x,z,w=2.2){
  solid(x,z,w,.88);box(x,.83,z,w,.09,.88,0x966f50,'wood')
  for(let a of [-1,1])box(x+(w/2-.14)*a,.39,z,.126,.78,.76,0x5a625a)
  box(x,.49,z-.35,w,.63,.07,walnut,'wood')
  for(let i=0;i<3;i++)box(x+w*.32,.88+i*.023,z-.08,.35,.021,.26,i%2?walnut:ivory,'plain',random()*.37)
  rod(x-w*.34,.96,z,.07,.17,enamel);rod(x-w*.34,1.048,z,.062,.006,rubber)
 }
 function rack(x,z,files=false){
  solid(x,z,2.3,.58)
  for(let a of [-1,1])for(let b of [-1,1])box(x+a*1.12,1.15,z+b*.26,.054,2.3,.054,metal)
  for(let i=0;i<5;i++){
   let y=.21+i*.46
   box(x,y,z,2.3,.05,.56,metal)
   for(let j=0;j<6;j++){
    if(random()<.2)continue
    let X=x-.91+.36*j
    if(files){
     box(X,y+.2,z,.33,.34,.45,[0x947c55,0x797350,0x867057][j%3],'wood')
     box(X,y+.22,z+.227,.22,.121,.009,ivory,'plain')
     box(X,y+.24,z+.236,.12,.025,.015,rubber)
    }else{
     let h=.12+random()*.145
     rod(X,y+h/2+.025,z,.078,h,j%2?0x804529:ivory)
     rod(X,y+h+.047,z,.058,.056,j%2?ivory:0x567983)
     rod(X,y+.109,z,.081,.058,enamel)
    }
   }
  }
 }
 function bench(x,z,count=3){
  solid(x,z,.62,.67*count)
  for(let i=0;i<count;i++){
   let Z=z+(i-(count-1)/2)*.67
   box(x,.49,Z,.55,.11,.58,0x354e4e)
   box(x-.26,.8,Z,.105,.64,.58,0x415e5b)
   for(let a of [-1,1])rod(x+.2*a,.22,Z,.023,.44,metal)
   rod(x,.68,Z-.31,.026,.53,metal,'x')
  }
 }
 function wheelchair(x,z){
  solid(x,z,.77,.89)
  box(x,.52,z,.59,.09,.55,rubber)
  box(x,.84,z-.26,.6,.67,.058,0x202622)
  for(let a of [-1,1]){
   let X=x+a*.34
   for(let r of [.341,.302]){
    let ring=new T.Mesh(new T.TorusGeometry(r,r>.32?.034:.012,8,40),new T.MeshPhongMaterial({color:r>.32?0x0c100e:0x727c71}))
    ring.rotation.y=half;ring.position.set(X,.376,z-.09);scene.add(ring)
   }
   for(let j=0;j<12;j++)place(cyl,'plain',metal,X,.376,z-.09,.005,.672,.005,0,null,j*Math.PI/12)
   rod(X,.74,z-.29,.024,.95,metal);rod(X,1.2,z-.38,.026,.24,rubber,'z')
   rod(X,.77,z,.031,.51,rubber,'z');rod(X,.57,z+.24,.019,.4,metal)
   wheel(X,z+.28);box(x+a*.18,.18,z+.43,.25,.05,.23,rubber)
  }
 }
 function crt(x,z,y=.87){
  box(x,y+.31,z,.85,.64,.56,0x383f39)
  box(x,y+.35,z+.28,.74,.48,.08,0x131713)
  box(x,y+.35,z+.326,.65,.411,.019,0x2c4843,'lit')
  for(let k=0;k<5;k++)box(x+.13+.043*k,y+.064,z+.286,.031,.025,.027,k===0?0x5bea9b:metal,k===0?'lit':'steel')
 }
 function poster(x,z,angle=0){
  let c=document.createElement('canvas');c.width=320;c.height=460;let g=c.getContext('2d')
  g.fillStyle='#bfb799';g.fillRect(0,0,320,460);g.fillStyle='#8d3429';g.fillRect(125,42,70,186);g.fillRect(67,100,186,70)
  g.fillStyle='#17221e';g.textAlign='center';g.font='bold 37px sans-serif';g.fillText('ST. AGNES',160,288);g.font='18px monospace';g.fillText('INFECTION CONTROL',160,328)
  for(let i=0;i<7;i++)g.fillRect(40,355+i*9,180+random()*75,3)
  let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  let o=new T.Mesh(new T.PlaneGeometry(.71,1.02),new T.MeshBasicMaterial({map,color:0x687569}));o.position.set(x,1.86,z);o.rotation.y=angle;scene.add(o)
 }
 function paper(x,z,y=.015){box(x,y,z,.223,.008,.305,random()<.5?0xe2dcbc:0xadb0a1,'plain',random()*3)}
 for(let i=0;i<156;i++)paper(-8.6+random()*29,-21+random()*42,.012+random()*.004)
 // Missing ceiling panels expose pneumatic lines and the wiring loom.
 for(let x of [0,12]){
  let side=x?1:-1
  for(let z of [-13,3,19]){
   let X=x+side*1.78
   box(X,2.34,z,.255,.08,.24,rubber)
   rod(X,2.46,z,.082,.19,0xb91b0f)
   box(X,2.48,z,.14,.089,.145,0xff2c17,'lit')
   lights.push({x:X,y:2.48,z,red:true})
  }
  for(let z of [-15.5,-3.4,9.4,16.3]){
   box(x+.79,3.17,z,.99,.045,.96,0x181c1b)
   for(let k=0;k<8;k++)box(x+.79,3.14,z-.42+k*.12,.91,.04,.036,metal)
  }
  for(let z of [-10.5,6.7,15]){
   for(let k=0;k<3;k++){
    let X=x+1.14+k*.068
    let line=new T.CatmullRomCurve3([new T.Vector3(X,3.2,z-1.8),new T.Vector3(X-.08,2.81,z-1.05),new T.Vector3(X-.21,2.42+k*.13,z+.22),new T.Vector3(X+.16,2.91,z+1.44),new T.Vector3(X,3.2,z+1.61)])
    place(new T.TubeGeometry(line,19,.012,6,false).translate(-X,0,-z),'plain',rubber,X,0,z,1,1,1)
   }
  }
 }
 for(let x of [-1.91,13.91])for(let z of [-13,-3,5,12])poster(x,z,x<0?half:-half)
 for(let x of [-1.48,10.5])for(let z of [-11.6,3.7,13.6])bench(x,z,2)
 wheelchair(.93,-5.4);wheelchair(12.93,10.5);wheelchair(6,-19.34)
 // Security office
 desk(-5.5,14.12,3.65);crt(-5.78,14.02);crt(-6.66,14.02)
 const monitor=new T.WebGLRenderTarget(320,200)
 const display=new T.Mesh(new T.PlaneGeometry(.654,.411),new T.MeshBasicMaterial({map:monitor.texture,color:0xafffd8}))
 display.position.set(-5.78,1.22,14.36);scene.add(display)
 sign('CAM 01',-5.99,1.375,14.368,.17,.051,0,'#0b211a','#aeefcf')
 sign('REC',-5.54,1.375,14.368,.09,.05,0,'#911e14','#ffffff')
 sign('NO SIGNAL',-6.66,1.22,14.36,.56,.15,0,'#243634','#93aa9b')
 box(-5.78,.91,14.47,.67,.05,.14,rubber)
 cabinet(-7.99,12.57,1.36,2);cabinet(-3.51,12.57,1.5,2);bench(-8.39,17.6);rack(-5.56,20.93,true)
 box(-5.61,1.92,12.14,2.45,1.31,.094,walnut,'wood')
 for(let i=0;i<10;i++)box(-6.55+i%5*.45,1.64+Math.floor(i/5)*.56,12.21,.33,.42,.015,i%3?ivory:0xada15a,'paint')
 sign('NIGHT SECURITY',-5.57,2.78,12.12,2.14,.27)
 desk(-5.4,7.85,3.7);crt(-6.35,7.74);bench(-8.32,8,5);cabinet(-4.8,4.62,2);poster(-4.8,4.1)
 for(let z of [0,-8]){
  for(let d of [-2.28,2.28]){
   bed(-6.74,z+d);cabinet(-4.51,z+d-.25,.83,.76)
   box(-8.83,1.55,z+d,.16,.31,1.69,metal)
   for(let i=-2;i<=2;i++)box(-8.72,1.54,z+d+i*.24,.07,.15,.13,i===-2?0xaa4433:rubber)
  }
  rod(-6.6,2.87,z-.87,.027,4.1,metal,'x')
  for(let j=0;j<20;j++)box(-8.36+j*.089,1.69,z-.87+Math.sin(j*2)*.054,.11,2.26,.058,0x9bb3a9,'paint',Math.cos(j*2)*.38)
  sign(z?'B • 06':'A • 03',-8.88,1.86,z,.93,.42,half)
 }
 for(let i=0;i<2;i++){
  for(let z of [-21.35,-13.3])rack(-6.86+i*2.4,z)
  for(let z of [12.54,19.66])rack(16.45+i*2.53,z,true)
 }
 desk(-6.14,-16);desk(17.67,16)
 for(let i=0;i<4;i++){
  cabinet(15.4+i*1.42,4.55,1.34,2.24)
  rod(20.44-i*.22,1.6,8,.072,3.2,i%2?metal:0x9c4337)
 }
 box(18.86,1.34,11.79,2.24,2.45,.22,0x48544e)
 for(let i=0;i<5;i++)box(18.1+i*.38,1.54,11.65,.23,.32,.09,rubber)
 sign('HIGH VOLTAGE',18.86,2.08,11.65,1.8,.31,Math.PI,'#c8a641','#1c1b12')
 bed(17.68,0,true);cabinet(16,-3.5,2.38);cabinet(19,-3.5,2.3);crt(16,-3.49,1.03)
 rod(17.67,2.85,0,.056,.82,metal);rod(17.67,2.37,0,.57,.17,enamel)
 for(let j=0;j<8;j++)rod(17.67+.4*Math.cos(j*.785),2.26,.4*Math.sin(j*.785),.12,.084,0xade6d9)
 for(let i=0;i<3;i++){
  rod(20,.79,1.5+i*.4,.178,1.58,0x347864);rod(20,1.62,1.5+i*.4,.058,.15,metal)
 }
 solid(20,1.9,.36,1.2)
 bed(18.26,-8);wheelchair(15.91,-10.76);cabinet(19.89,-11.44)
 for(let i=-4;i<=4;i++)box(18+i*.54,1.61,-11.83,.522,3.1,.14,0x968a73,'paint')
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
  box(20.75,.54+i*.82,-18+j*1.93,.44,.79,1.9,metal)
  box(20.51,.54+i*.82,-18+j*1.93,.054,.7,1.78,0x566260)
  box(20.43,.54+i*.82,-18+j*1.93,.13,.085,.51,metal)
  sign('0'+(i*3+j+1),20.46,.72+i*.82,-18+j*1.93-.62,.26,.16,-half)
 }
 solid(20.7,-16,.63,6);bed(16.69,-19.15,true);bed(16.69,-13.9,true)
 desk(6,11);bench(2.5,9,4);bench(2.5,14,3);cabinet(7,6,2.5);poster(7,5.6)
 bed(6,0);cabinet(4,-5,2.55);cabinet(8,-5,2.55);crt(4,-5,1)
 box(6,1.98,-5.34,1.43,1.25,.12,0x8faeaa,'lit')
 for(let i=-1;i<=1;i++){
  box(6+i*.446,2,-5.26,.422,.78,.014,0x172a2b,'lit')
  for(let j=0;j<9;j++)oval(6+i*.446,2.24-j*.063,-5.24,.17-Math.abs(j-4)*.017,.026,.012,0x9ab9ab)
  box(6+i*.446,2,-5.218,.057,.65,.014,0xa8c6bc)
 }
 for(let x of [3.54,5.14,6.74,8.34]){
  solid(x,-16.95,1.55,1.49);box(x,.88,-16.95,1.55,1.76,1.49,enamel)
  rod(x,.8,-16.16,.59,.14,metal,'z');rod(x,.8,-16.06,.51,.09,rubber,'z')
  box(x,1.56,-16.18,1.43,.24,.1,0x495653)
 }
 rack(4.5,-6.13,true);rack(7.16,-6.13,true)
 // Interactive objects. Small luminous details keep targets visible in a blackout.
 function item(id,label,x,y,z,kind='file',angle=0){
  let group=new T.Group();group.position.set(x,y,z);group.rotation.y=angle;scene.add(group)
  let target={id,label,x,y,z,group,kind};items.push(target);pickups[id]=target
  function part(X,Y,Z,w,h,d,c,m){box(X,Y,Z,w,h,d,c,m,0,group)}
  if(kind==='file'){
   part(0,0,0,.32,.035,.41,0xac772c,'wood');part(0,.022,0,.278,.01,.35,ivory,'plain')
   for(let j=0;j<9;j++)part(-.02,.029,-.11+j*.026,.192,.002,.007,rubber,'plain')
   part(0,.04,-.176,.136,.04,.051,metal,'plain')
  }else if(kind==='panel'){
   part(0,0,0,.49,.69,.17,0x474e46);part(0,0,.09,.41,.62,.038,rubber)
   part(0,.21,.113,.31,.104,.024,0x608f80,'lit')
   for(let i=0;i<3;i++)for(let j=0;j<3;j++)part(-.102+i*.102,.07-j*.113,.128,.072,.064,.034,metal)
  }else if(kind==='fuse'){
   rod(0,.14,0,.052,.26,ivory,'y',group)
   for(let i=0;i<2;i++)rod(0,.03+i*.237,0,.057,.064,0xc79641,'y',group)
  }else if(kind==='tag'){
   part(0,0,0,.19,.02,.125,ivory,'plain');part(0,.012,0,.14,.007,.045,0x8a2e2e,'plain')
  }
  if(kind!=='screen')part(0,kind==='panel'?.352:kind==='fuse'?.32:.062,0,.078,.018,.029,0xffc770,'lit')
  return target
 }
 item('log','Read shift log',-4.75,.905,14.32)
 item('cctv','Use CCTV',-5.84,1.23,14.45,'screen')
 item('admit','Admissions ledger',-5.22,.9,8.04)
 item('a','Bed A03 • chart',-4.51,.82,2.04)
 item('b','Bed B06 • chart',-4.51,.82,-5.96)
 item('pharm','Drug cabinet • keypad',-8.77,1.46,-15.8,'panel',half)
 item('fuse','Take ceramic fuse',-6.08,.88,-15.84,'fuse')
 item('power','Emergency switchboard',17.64,1.39,11.72,'panel',Math.PI)
 item('staff','Read staff diary',6,.9,11.21)
 item('xray','Examine X-rays',6,1.92,-5.15,'screen')
 item('records','Sealed patient register',17.68,.9,16.19)
 item('wash','Laundry control',6.72,1.51,-16.03,'panel')
 item('gas','Theatre oxygen supply',20.79,1.45,.21,'panel',-half)
 item('relayA','Ward A • call point',-8.74,1.46,2.29,'panel',half)
 item('relayB','Ward B • call point',-8.74,1.46,-5.71,'panel',half)
 item('relayI','Isolation • call point',20.78,1.46,-8,'panel',-half)
 item('lock','Isolation • door override',13.8,1.55,-9.4,'panel',-half)
 item('band','Take patient wristband',18.26,.89,-7.84,'tag')
 item('morgue','Mortuary • cold storage',20.27,1.52,-16.08,'panel',-half)
 function phone(id,label,x,z,angle){
  let target=item(id,label,x,1.46,z,'phone',angle)
  let g=target.group
  box(0,0,0,.41,.68,.16,0x913027,'steel',0,g)
  box(.047,-.02,.086,.2,.28,.02,rubber,'plain',0,g)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)box(i*.056-.01,j*.068-.084,.103,.043,.043,.018,metal,'plain',0,g)
  box(-.117,.02,.131,.07,.45,.094,rubber,'plain',0,g)
  for(let j of [-1,1])box(-.117,.024+j*.177,.127,.102,.115,.147,rubber,'plain',0,g)
  sign('CALL',.055,.223,.096,.207,.093,0,'#b51d11','#ffffff',g)
 }
 phone('line3','Call • Isolation hall',13.81,-6.07,-half)
 phone('line4','Call • North link',6,-18.184,Math.PI)
 phone('line5','Call • South link',6,18.184,0)
 item('exit','Emergency exit',6,1.27,21.43,'panel',Math.PI)
 for(let [key,list] of batches){let mesh=new T.Mesh(mergeGeometries(list.list),list.mat);mesh.receiveShadow=true;mesh.castShadow=!key.startsWith('floor');scene.add(mesh)}
 scene.add(new T.Mesh(mergeGeometries(shadows),shadowMat))
 const glows=[]
 let halo=document.createElement('canvas');halo.width=halo.height=128
 let hc=halo.getContext('2d'),hg=hc.createRadialGradient(64,64,0,64,64,64)
 hg.addColorStop(0,'#ffffffe0');hg.addColorStop(.24,'#ffffff52');hg.addColorStop(1,'#ffffff00');hc.fillStyle=hg;hc.fillRect(0,0,128,128)
 let haloMap=new T.CanvasTexture(halo)
 for(let l of lights){
  let o=new T.Sprite(new T.SpriteMaterial({map:haloMap,depthWrite:false,transparent:true,blending:T.AdditiveBlending,color:l.red?0xff341b:0x9dffeb}))
  o.position.set(l.x,l.y||2.945,l.z);o.scale.set(l.y?1.36:3.4,1.5,1);scene.add(o);glows.push({o,l})
 }
 for(let target of items){
  let o=new T.Sprite(new T.SpriteMaterial({map:haloMap,depthWrite:false,transparent:true,blending:T.AdditiveBlending,color:0xffcf78}))
  o.position.y=target.kind==='panel'?.36:.12;o.scale.setScalar(.34);target.group.add(o);target.spark=o
 }
 return {blocks,doors,items,pickups,flicker,power,glows,monitor,display}
}
