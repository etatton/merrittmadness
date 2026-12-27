import {replayAudio} from './sound.js'
import {Quaternion} from 'three'
import {damageVehicle} from './vehicles.js'
import {crushRoof} from './cargo.js'
const stride=13, fps=30
const get=id=>document.getElementById(id)
const views=['Auto','Bridge','Spill','Pileup','Overhead','Southbound','Chase']
const speeds=[.25,.5,1]
const nextQ=new Quaternion()
export function recorder(scene,rig,gate,objects,units){
 const dim=matchMedia("(prefers-reduced-motion:reduce)").matches
 const frames=[],parents=[scene,rig.g,gate.g],cars=new Set(rig.parts.filter(a=>a.kind==='car').map(a=>a.m))
 const nodes=[rig.g,...objects,...units,...rig.parts.map(a=>a.m),...rig.ribs,...gate.stones,...rig.tires]
 let road=null,before=0,frame=0,t=0,angle=0,rate=1,paused=false,strength=0,station=0
 function capture(pre=false){
 const a=pre&&frames.length>=fps*1.8?frames.shift():new Float32Array(nodes.length*stride)
 for(let i=0,j=0;i<nodes.length;i++,j+=stride){
 const m=nodes[i]
 m.position.toArray(a,j);m.quaternion.toArray(a,j+3);m.scale.toArray(a,j+7)
 a[j+10]=+m.visible;a[j+11]=parents.indexOf(m.parent);a[j+12]=m.userData.impactCode||0
 }

 frames.push(a)
 }
 function impact(particles,v,at=null){
 road=at
 before=frames.length;frame=0;strength=.72+Math.min(.22,v/170)
 nodes.push(...particles.filter(a=>a.temp).map(a=>a.m));capture()
 }
 function sample(f){
 const i=Math.floor(f),a=frames[i],b=frames[i+1]||a,u=f-i
 for(let k=0,j=0;k<nodes.length;k++,j+=stride){
 const m=nodes[k]
 if(j>=a.length){m.visible=false;continue}
 m.visible=!!a[j+10]
 const parent=parents[a[j+11]]
 if(parent&&m.parent!==parent)parent.add(m)
 m.position.fromArray(a,j);m.quaternion.fromArray(a,j+3);m.scale.fromArray(a,j+7)
 if(u&&a[j+11]===b[j+11]&&b[j+10]){
 m.position.x+=(b[j]-a[j])*u;m.position.y+=(b[j+1]-a[j+1])*u;m.position.z+=(b[j+2]-a[j+2])*u
 m.quaternion.slerp(nextQ.fromArray(b,j+3),u)
 }
 const n=a[j+12]
 if(n!==(m.userData.impactCode||0)){
 if(n&&cars.has(m))crushRoof(m,strength)
 else damageVehicle(m,{damageZones:{front:(n&15)/15,rear:((n>>4)&15)/15,left:((n>>8)&15)/15,right:((n>>12)&15)/15}})
 }
 }
 for(const [i,unit] of units.entries()){
 const wave=dim?0:Math.sin((f-before)/fps*Math.PI*(2.12+i*.38))
 unit.userData.lights?.forEach((l,j)=>l.intensity=9+(j?-8:8)*wave)
 }
 station=-rig.g.position.z
 }
 function paint(){
 replayAudio((t-before)/fps,speeds[rate],paused)
 get('timeline').value=t
 get('timecode').textContent=(t<before?'−':'+')+Math.abs((t-before)/fps).toFixed(2)+' s'
 get('lens').textContent=(road!==null&&angle===1?'Impact':views[angle])+' ↻'
 get('speed').textContent=speeds[rate]+'×'
 get('playback').textContent=t>=frames.length-1?'Again':paused?'Play':'Pause'
 }
 function pause(){if(t>=frames.length-1){t=0;paused=false}else paused=!paused;paint()}
 function start(){
 t=angle=0;rate=1;paused=false
 get('timeline').max=frames.length-1;get('timeline').oninput=e=>{paused=true;t=+e.target.value;paint()}
 get('lens').onclick=()=>{angle=(angle+1)%views.length;paint()}
 get('speed').onclick=()=>{rate=(rate+1)%speeds.length;paint()}
 get('playback').onclick=pause
 get('reel').hidden=false;get('result').hidden=true;paint()
 }
 function advance(dt){
 if(!paused){t=Math.min(frames.length-1,t+dt*fps*speeds[rate]);if(t>=frames.length-1)paused=true;paint()}
 sample(t)
 }
 function camera(cam){
 const time=(t-before)/fps,narrow=cam.aspect<.85,k=narrow?1.28:1
 const g=road??gate.s,x=rig.g.position.x,L=rig.length
 const view=angle||(time<1.25?1:time<2.65?2:time<5.4?3:4)
 gate.g.visible=true
 function look(a,h,s,b,y,d){cam.position.set(a,h,-s);cam.lookAt(b,y,-d)}
 if(road!==null&&(view===1||view===2)){
 const side=view===1?-1:1
 const focus=time<0?station:Math.min(g+17,station+Math.min(9,time*5))
 look(x+side*10*k,6.8,focus+side*7*k,x,1.1,focus)
 }else if(view===1){
 const approach=Math.max(0,g-station-6)
 look(x-7*k,4.1,g-10*k-approach,x,2.84,g-2-approach)
 }else if(view===2){
 const focus=Math.max(g+1,station-L*.64)
 look(x+8*k,5.8,focus+11*k,x,1.8,focus)
 }else if(view===3)look(6.1,7.3,g-25*k,0,1,g-7)
 else if(view===4){
 if(time>6.3&&units[0].visible){
 const patrol=-units[0].position.z
 look(8,11,patrol-18*k,-.6,1,patrol+4)
 }else look(10,52*k,g-19,-3,0,g+5)
 }
 else if(view===5)look(-14,6,g+22*k,-9.4,1,g+4)
 else{
 gate.g.visible=station<g+3
 look(x-3,7,station-L-10*k,x,2,station-L*.3)
 }
 }
 return {capture,impact,start,advance,camera,pause,
 movie(){
 const save=[t,angle]
 return {seek(seconds){angle=0;t=Math.max(0,Math.min(frames.length-1,before+seconds*fps));sample(t)},
 restore(){[t,angle]=save;sample(t);paint()}}
 },
 highlight(){angle=1;t=before+18;sample(t)},
 freeze(){paused=true;paint();sample(t)},
 get station(){return station},
 approach(){if(++frame%4===0)capture(true)},
 after(final){if(final||++frame%4===0)capture()},
 stop(){sample(frames.length-1);get('reel').hidden=true;get('result').hidden=false;gate.g.visible=true}}
}
