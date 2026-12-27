import {mixMovie,streamSound} from './sound.js'
// Constant-rate AVC and mono audio, one chunk per track with fast-start moov.
// Baseline and realtime mode avoid B-frame reordering.
const W=720,H=1280,FPS=30,N=480
const bytes=(...v)=>new Uint8Array(v),pad=n=>new Uint8Array(n)
const u32=n=>bytes(n>>>24,n>>>16,n>>>8,n),u16=n=>bytes(n>>>8,n)
const txt=s=>new TextEncoder().encode(s)
function join(...parts){
 const out=pad(parts.reduce((n,p)=>n+p.length,0))
 let n=0;for(const p of parts){out.set(p,n);n+=p.length}
 return out
}
function box(name,...data){
 const body=join(txt(name),...data)
 return join(u32(body.length+4),body)
}
const full=(name,...data)=>box(name,u32(0),...data)
async function encodeEffects(mix,check){
 const data=mix.getChannelData(0)
 for(const codec of ['mp4a.40.2','opus']){
 const aac=codec!=='opus',block=aac?1024:960
 const config={codec,sampleRate:48000,numberOfChannels:1,bitrate:96000}
 if(!await AudioEncoder.isConfigSupported(config).then(s=>s.supported).catch(()=>false))continue
 const samples=[]
 let failure,desc
 const encoder=new AudioEncoder({output(chunk,meta){
 const b=pad(chunk.byteLength);chunk.copyTo(b);samples.push(b)
 if(meta.decoderConfig?.description)desc=new Uint8Array(meta.decoderConfig.description)
 },error(e){failure=e}})
 try{
 encoder.configure(config)
 for(let i=0;i<data.length;i+=block){
 const a=new AudioData({format:'f32',sampleRate:48000,numberOfChannels:1,numberOfFrames:block,timestamp:Math.round(i*1e6/48000),data:data.slice(i,i+block)})
 try{encoder.encode(a)}finally{a.close()}
 if(i%(block*40)===0){check(0);await wait(0)}
 if(failure)throw failure
 }
 await encoder.flush()
 if(samples.length>=data.length/block)return {samples:samples.slice(0,data.length/block),block,aac,desc}
 }catch(e){if(e.name==='AbortError')throw e}
 finally{if(encoder.state!=='closed')encoder.close()}
 }
 throw Error('No audio encoder')
}
function audioTrack({samples,block,aac,desc},offset,matrix,dinf){
 const tkhd=box('tkhd',u32(7),pad(8),u32(2),pad(4),u32(480000),pad(12),u16(256),pad(2),matrix,pad(8))
 const mdhd=full('mdhd',pad(8),u32(48000),u32(768000),u16(0x55c4),pad(2))
 const hdlr=full('hdlr',pad(4),txt('soun'),pad(12),txt('Sound\0'))
 const entry=join(pad(6),u16(1),pad(8),u16(1),u16(16),pad(4),u32(48000*65536))
 const descriptor=(tag,...items)=>{const d=join(...items);return join(bytes(tag,d.length),d)}
 const esds=full('esds',descriptor(3,u16(2),bytes(0),descriptor(4,bytes(64,21,0,6,0),u32(192000),u32(96000),descriptor(5,aac&&desc?.length?desc:bytes(17,136))),bytes(6,1,2)))
 const delay=!aac&&desc?.length>=12?desc[10]+desc[11]*256:312
 const opus=box('dOps',bytes(0,1),u16(delay),u32(48000),pad(3))
 const stsd=full('stsd',u32(1),aac?box('mp4a',entry,esds):box('Opus',entry,opus))
 const stbl=box('stbl',stsd,full('stts',u32(1),u32(samples.length),u32(block)),
 full('stsc',u32(1),u32(1),u32(samples.length),u32(1)),full('stsz',u32(0),u32(samples.length),...samples.map(a=>u32(a.length))),full('stco',u32(1),u32(offset)))
 return box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',full('smhd',pad(4)),dinf,stbl)))
}
function mp4(avcc,samples,keys,sound){
 const vsize=samples.reduce((n,a)=>n+a.length,0)
 const asize=sound.samples.reduce((n,a)=>n+a.length,0)
 if(!avcc||samples.length!==N||keys[0]!==1)throw Error('Incomplete video')
 const ftyp=box('ftyp',txt('isom'),u32(512),txt('isomiso2avc1mp41'))
 const matrix=join(u32(65536),pad(12),u32(65536),pad(12),u32(1073741824))
 const duration=join(u32(30000),u32(N*1000))
 const mvhd=full('mvhd',pad(8),duration,u32(65536),u16(256),pad(10),matrix,pad(24),u32(3))
 const tkhd=box('tkhd',u32(7),pad(8),u32(1),pad(4),u32(N*1000),pad(16),matrix,u32(W*65536),u32(H*65536))
 const mdhd=full('mdhd',pad(8),duration,u16(0x55c4),pad(2))
 const hdlr=full('hdlr',pad(4),txt('vide'),pad(12),txt('Video\0'))
 const dinf=box('dinf',full('dref',u32(1),box('url ',u32(1))))
 const avc=box('avc1',pad(6),u16(1),pad(16),u16(W),u16(H),u32(72<<16),u32(72<<16),pad(4),u16(1),pad(32),u16(24),u16(65535),box('avcC',avcc))
 function movie(offset){
 const stbl=box('stbl',full('stsd',u32(1),avc),full('stts',u32(1),u32(N),u32(1000)),
 full('stss',u32(keys.length),...keys.map(u32)),full('stsc',u32(1),u32(1),u32(N),u32(1)),
 full('stsz',pad(4),u32(N),...samples.map(a=>u32(a.length))),full('stco',u32(1),u32(offset)))
 const minf=box('minf',box('vmhd',u32(1),pad(8)),dinf,stbl)
 return box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,minf)),audioTrack(sound,offset+vsize,matrix,dinf))
 }
 return new Blob([ftyp,movie(ftyp.length+movie(0).length+8),u32(8+vsize+asize),txt('mdat'),...samples,...sound.samples],{type:'video/mp4'})
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function encode(canvas,draw,check,config,mix){
 const sound=await encodeEffects(mix,check)
 const chunks=[],keys=[]
 let avcc,failure
 const encoder=new VideoEncoder({output(data,meta){
 if(meta.decoderConfig?.description)avcc=new Uint8Array(meta.decoderConfig.description)
 const a=pad(data.byteLength);data.copyTo(a);chunks.push(a)
 if(data.type==='key')keys.push(chunks.length)
 },error(e){failure=e}})
 try{
 encoder.configure(config)
 for(let i=0;i<N;i++){
 check(i);draw(i)
 const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/FPS),duration:33333})
 try{encoder.encode(frame,{keyFrame:i%60===0||i===390})}finally{frame.close()}
 if(i%3===0)await wait(0)
 while(encoder.encodeQueueSize>5){check(i);await wait(8)}
 if(failure)throw failure
 }
 await encoder.flush()
 return mp4(avcc,chunks,keys,sound)
 }finally{if(encoder.state!=='closed')encoder.close()}
}
async function record(canvas,draw,check,mix){
 const mimeType=['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4;codecs=avc1.42001f,opus','video/webm;codecs=vp8,opus','video/mp4'].find(x=>MediaRecorder.isTypeSupported(x))
 if(!mimeType)throw Error('No recorder')
 const stream=canvas.captureStream(FPS),chunks=[]
 const audio=streamSound(mix);stream.addTrack(audio.track)
 const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5400000})
 try{
 let failure
 rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
 const stopped=new Promise(done=>{rec.onstop=done;rec.onerror=e=>{failure=e.error;done()}})
 draw(0);rec.start();audio.start()
 const start=performance.now()
 for(let i=0;i<N;){
 check(i);draw(i);await wait(Math.max(1,start+(i+1)*1000/FPS-performance.now()))
 if(failure)throw failure
 i=Math.max(i+1,Math.floor((performance.now()-start)*FPS/1000))
 }
 rec.stop();await stopped
 if(failure||!chunks.length)throw Error('Recording failed')
 return new Blob(chunks,{type:mimeType.split(';')[0]})
 }finally{audio.stop();if(rec.state!=='inactive')rec.stop();stream.getTracks().forEach(t=>t.stop())}
}
export async function video(drawScene,score,quote,ticket,progress){
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
 const g=canvas.getContext('2d',{alpha:false})
 const white='#fff',gold='#ffd043'
 const label=(text,y,font,color=white,width=565)=>{
 g.fillStyle=color;g.font=font;g.textAlign='center';g.fillText(text,350,y,width)
 }
 const shade=g.createLinearGradient(0,0,0,H)
 shade.addColorStop(0,'#030e20da');shade.addColorStop(.32,'#030e2000')
 shade.addColorStop(.68,'#030e2000');shade.addColorStop(1,'#030e20ec')
 const lines=[];g.font='italic bold 36px Arial'
 for(const word of quote.split(' ')){
 if(!lines.length||g.measureText(lines.at(-1)+' '+word).width>545)lines.push(word)
 else lines[lines.length-1]+=' '+word
 }
 let last=-1
 function draw(i){
 if(i>=390&&last>=390)return
 const t=i/30
 // One second of approach and 3.5 seconds of impact at half speed,
 // then accelerate through the last five seconds of emergency response.
 const seconds=t<9?t*.5-1:Math.min(8.5,3.5+(t-9)*1.25)
 drawScene(g,seconds)
 g.fillStyle=shade;g.fillRect(0,0,W,H)
 if(i<390){
 label('MERRITT MAYHEM',184,'65px Speed')
 label('CT 15   /   '+Math.round(score.speed/.44704)+' MPH   /   REPLAY',229,'bold 23px monospace',gold)
 label('MERRITT.ET3.MEDIA',1024,'32px Road')
 }else{
 g.fillStyle='#031120d9';g.fillRect(0,0,W,H)
 label('MERRITT MAYHEM',258,'68px Speed')
 label('TOTAL DAMAGE',406,'42px Road',gold)
 label('$'+score.points.toLocaleString('en-US'),537,'138px Speed')
 label(ticket,603,'bold 23px monospace',gold)
 lines.forEach((s,j)=>label(s,753+(j-(lines.length-1)/2)*46,'italic bold 36px Arial'))
 label('BEAT MY SCORE',931,'39px Road',gold)
 label('MERRITT.ET3.MEDIA',995,'62px Speed')
 }
 last=i
 }
 function check(i){progress(Math.floor(i/N*100))}
 const mix=await mixMovie()
 if(window.VideoEncoder&&window.VideoFrame&&window.AudioEncoder&&window.AudioData){
 const config={codec:'avc1.42001f',avc:{format:'avc'},width:W,height:H,bitrate:5400000,framerate:FPS,latencyMode:'realtime'}
 try{if((await VideoEncoder.isConfigSupported(config)).supported)return await encode(canvas,draw,check,config,mix)}
 catch(e){if(e.name==='AbortError')throw e}
 }
 return record(canvas,draw,check,mix)
}
