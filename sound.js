let ctx,master,noise,verb,output,ambient,buffers={},volume=.7
export function volumeTo(v){volume=v;if(master)master.gain.setTargetAtTime(v,ctx.currentTime,.03)}
export async function startAudio(){
 if(ctx)return ctx.resume()
 ctx=new AudioContext()
 master=ctx.createGain();master.gain.value=volume
 output=ctx.createDynamicsCompressor();output.connect(ctx.destination);master.connect(output)
 noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
 let a=noise.getChannelData(0)
 for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
 verb=ctx.createConvolver();let impulse=ctx.createBuffer(2,ctx.sampleRate*2,ctx.sampleRate)
 for(let c=0;c<2;c++){let d=impulse.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**5}
 verb.buffer=impulse
 let wet=ctx.createGain();wet.gain.value=.31;verb.connect(wet);wet.connect(master)
 await Promise.all([36,7].map(async n=>{
  let src='/'+n+'.mp3';let res=await fetch(window.embedded?.[src]||src);buffers[n]=await ctx.decodeAudioData(await res.arrayBuffer())
  if(n===36){ambient=ctx.createBufferSource();ambient.buffer=buffers[n];ambient.loop=true
   let g=ctx.createGain();g.gain.value=.45;ambient.connect(g);g.connect(master);ambient.start()}
 }))
}
export function listen(x,z,yaw){
 if(!ctx)return
 let l=ctx.listener;l.setPosition(x,1.6,z);l.setOrientation(-Math.sin(yaw),0,-Math.cos(yaw),0,1,0)
}
function channel(at){
 let g=ctx.createGain(),p=g
 if(at){
  p=ctx.createPanner();p.refDistance=2.5;p.rolloffFactor=.8;p.setPosition(at.x,1.28,at.z);g.connect(p)
 }
 p.connect(master);p.connect(verb);return g
}
function note(freq,end,duration,vol,delay=0,at=null,type='sine'){
 if(!ctx)return
 let t=ctx.currentTime+delay,g=channel(at),o
 if(type==='noise'){
  o=ctx.createBufferSource();o.buffer=noise;o.loop=true;let f=ctx.createBiquadFilter()
  f.type='bandpass';f.Q.value=.78;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(end,t+duration)
  o.connect(f);f.connect(g)
 }else{
  o=ctx.createOscillator();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);o.connect(g)
 }
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+Math.min(.018,duration*.2));g.gain.exponentialRampToValueAtTime(.0001,t+duration)
 o.start(t);o.stop(t+duration+.01)
}
export function fx(name,at,level=1){
 if(!ctx)return
 const hit=(a,b,c,d,t=0,n=false)=>note(a,b,c,d*level,t,at,n?'noise':'sine')
 switch(name){
 case 'whisper':
  if(buffers[7]){let o=ctx.createBufferSource(),g=channel(at);o.buffer=buffers[7];o.playbackRate.value=.71+Math.random()*.4;g.gain.value=.6*level;o.connect(g);o.start()}break
 case 'door':hit(216,72,1,.32,0,true);hit(650,320,.84,.07,0,true);hit(102,38,.35,.18,.61);hit(460,120,.29,.17,.6,true);break
 case 'step':hit(140+Math.random()*50,55,.26,.19);hit(360,108,.34,.33,0,true);hit(2500,460,.23,.067,.053,true);break
 case 'heart':hit(83,39,.35,.32);hit(76,36,.33,.25,.21);break
 case 'knock':for(let i=0;i<3;i++){hit(240,58,.56,.39,i*.29);hit(480,129,.54,.39,i*.29,true)}break
 case 'bell':hit(931,923,2.8,.097);hit(1874,1860,1.9,.058);break
 case 'static':hit(3900,760,.55,.19,0,true);break
 case 'drop':hit(111,22,2.8,.48);hit(270,50,2.1,.26,0,true);break
 case 'switch':hit(1300,350,.14,.23,0,true);hit(420,177,.12,.08);break
 case 'ok':hit(738,739,.19,.068);hit(970,970,.36,.07,.137);break
 case 'error':hit(161,139,.45,.11);hit(149,147,.43,.11);break
 default:hit(2240,1830,.086,.067,0,true);hit(850,790,.089,.042)
 }
}
