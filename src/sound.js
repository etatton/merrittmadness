// Embedded recordings, decoded on the first user gesture for mobile browsers.
const samples={diesel:'DIESEL_MP3',impact:'IMPACT_MP3',siren:'SIREN_MP3',hit:'HIT_MP3',rip:'RIP_MP3',hens:'HENS_MP3',ducks:'DUCKS_MP3',oranges:'ORANGES_MP3',boxes:'BOXES_MP3',supply:'SUPPLY_MP3',autos:'AUTOS_MP3'}
let ctx,master,ready,engine,level,enabled=true,phase='menu',revision=0
const active=new Set(),buffers={},button=document.getElementById('sound')
try{enabled=localStorage.getItem('merritt-audio')!=='off'}catch{}
function paint(){
 button.textContent=enabled?'SOUND ON':'SOUND OFF'
 button.setAttribute('aria-pressed',String(enabled))
 if(master)master.gain.setTargetAtTime(enabled&&!document.hidden?1:0,ctx.currentTime,.015)
}
function unlock(){
 if(!window.AudioContext)return
 if(!ctx){
 ctx=new AudioContext()
 master=ctx.createGain()
 master.connect(ctx.destination)
 paint()
 ready=Promise.all(Object.entries(samples).map(async ([key,data])=>{
  const bytes=Uint8Array.from(atob(data),v=>v.charCodeAt(0))
  buffers[key]=await ctx.decodeAudioData(bytes.buffer)
 })).catch(()=>{button.textContent='NO AUDIO'})
 }
 if(ctx.state!=='running')ctx.resume().catch(()=>{})
}
function play(key,volume,loop=false){
 if(!buffers[key])return
 const src=ctx.createBufferSource(),gain=ctx.createGain()
 src.buffer=buffers[key];src.loop=loop
 gain.gain.value=volume;src.connect(gain).connect(master)
 active.add(src);src.onended=()=>{active.delete(src);src.disconnect();gain.disconnect()}
 src.start()
 if(loop){engine=src;level=gain}
}
function stop(){
 for(const src of active)src.stop()
 active.clear();engine=null
}
export function sceneSound(next){
 if(next==='drive'||next==='replay')unlock()
 clock=null;phase=next;const token=++revision;stop()
 ready?.then(()=>{
 if(token!==revision)return
 if(next==='drive')play('diesel',.32,true)
 if(next==='crash')play('impact',.88)
 })
}
export function rev(speed,throttle,big){
 if(!engine)return
 engine.playbackRate.setTargetAtTime(.54+speed*.014+throttle*.22+(big?0:.09),ctx.currentTime,.07)
 level.gain.setTargetAtTime(.22+throttle*.18,ctx.currentTime,.06)
}
export function siren(){if(phase==='crash')play('siren',.41)}
button.onclick=()=>{
 enabled=!enabled
 try{localStorage.setItem('merritt-audio',enabled?'on':'off')}catch{}
 if(enabled)unlock()
 paint()
}
document.addEventListener('visibilitychange',paint)
paint()
// The incident clock is shared by the replay and the independently rendered
// movie. Store contacts, not wall-clock audio, so device speed never changes
// the order or spacing of crashes.
let cues=[],clock=null,spilled=false
export function incidentAudio(speed,bridge,truck){
 spilled=false
 const pitch=.64+.012*speed+(truck?0:.08)
 cues=[
  ['diesel',-2,.4,pitch,2.28,true],
  ['impact',0,.89,.97,3.4],
  ['rip',bridge?.15:.045,bridge?2.05:1.45,bridge?.84:1.06,bridge?3.1:1.6],
  ['siren',2.55,.37,1,6],
  ['siren',4.95,.17,.75,3.55]
 ]
 if(bridge&&truck)cues.push(['rip',1.05,1.55,1.2,2.2])
 clock=null
}
export function secondary(time){
 const i=cues.length
 const pitch=[.89,1.08,.76,1.17,.96][i%5]
 cues.push(['hit',time,1.7,pitch,1.6])
 if(phase==='crash'&&ctx){
 play('hit',1.2)
 }
}
function schedule(context,bus,map,now,base,track){
 for(const [key,at,volume,tone,length,loop] of cues){
 const sample=buffers[key]
 if(!sample)continue
 const start=map(at),end=map(at+length),skip=Math.max(0,now-start)
 const when=base+Math.max(0,start-now),duration=end-Math.max(start,now)
 if(duration<.005)continue
 const factor=length/(end-start)
 const pitch=tone*Math.pow(factor,key==='diesel'||key==='hens'||key==='ducks'?.17:key==='siren'?.64:.38)
 let offset=skip*pitch
 if(loop)offset%=sample.duration
 else if(offset>=sample.duration)continue
 const src=context.createBufferSource(),gain=context.createGain()
 src.buffer=sample;src.loop=!!loop;src.playbackRate.value=pitch
 const fade=key==='siren'?1.05:key==='diesel'?.32:.12
 const rise=key==='siren'?.65:.003
 const amp=volume*Math.min(1,duration/fade)
 gain.gain.setValueAtTime(0,when)
 gain.gain.linearRampToValueAtTime(amp,when+Math.min(duration*.25,Math.max(.002,rise-skip)))
 gain.gain.setValueAtTime(amp,when+Math.max(duration*.25,duration-fade))
 gain.gain.linearRampToValueAtTime(0,when+duration)
 src.connect(gain).connect(bus)
 if(track){active.add(src);src.onended=()=>{active.delete(src);src.disconnect();gain.disconnect()}}
 src.start(when,offset);src.stop(when+duration)
 }
}
function limiter(context,destination){
 const c=context.createDynamicsCompressor()
 c.threshold.value=-10;c.knee.value=9;c.ratio.value=6;c.attack.value=.002;c.release.value=.18
 c.connect(destination);return c
}
let replayBus
export function replayAudio(t,rate,paused){
 if(phase!=='replay'||!ctx)return
 if(paused||document.hidden){if(clock)stop();clock=null;return}
 if(cues.some(([key])=>!buffers[key]))return
 if(clock&&clock.rate===rate&&Math.abs((t-clock.t)/rate-(ctx.currentTime-clock.when))<.12)return
 stop()
 clock={rate,t,when:ctx.currentTime}
 replayBus??=limiter(ctx,master)
 schedule(ctx,replayBus,x=>x/rate,t/rate,clock.when,true)
}
export function endReplay(){if(phase==='replay'){stop();clock=null;phase='results'}}
export async function mixMovie(){
 unlock();await ready
 if(cues.some(([key])=>!buffers[key]))throw Error('Missing effects')
 const offline=new OfflineAudioContext(1,16*48000,48000)
 // Inverse of the two camera time segments in video.js.
 const map=t=>t<3.5?(t+1)*2:9+(t-3.5)/1.25
 schedule(offline,limiter(offline,offline.destination),map,0,0,false)
 return offline.startRendering()
}
export function streamSound(mix){
 const out=ctx.createMediaStreamDestination(),source=ctx.createBufferSource()
 source.buffer=mix;source.connect(out)
 return {track:out.stream.getAudioTracks()[0],start:()=>source.start(),stop:()=>{source.disconnect();out.disconnect()}}
}
// One flock or load per wreck, even when dozens of pieces land together.
export function spill(index,time){
 if(spilled)return
 spilled=true
 const key=['boxes','oranges','hens','supply','ducks','autos'][index]
 const volume=[1.85,2.15,2.75,3.15,1.36,1.65][index]
 cues.push([key,time,volume,1,index===2?4.3:2.8])
 if(index===2)cues.push([key,time+1.02,1.6,1.23,2.1])
 if(phase==='crash'&&ctx)play(key,volume*.88)
}
