import {damageVehicle,animateVehicle} from './vehicles.js'
import {MathUtils} from 'three'
const {clamp}=MathUtils
const laneX=(x,mid)=>mid+(x<mid?-1.83:1.83)
export function total({speed,loss,truck,height,direct,chain,other,rail}){
 if(rail||other!==undefined){
 const vehicle=rail?0:Math.abs(speed-other)**2*150+other**2*12+18500
 return Math.round((5000+speed**2*35+vehicle+(direct-(rail?0:1))*18500+chain*12500)/100)*100
 }
 const base=loss*1200+[7500,31500,78000][truck]
 return Math.round((base*(speed/27)**2*(1+(160-height)/95)+direct*18500+chain*12500)/100)*100
}
// Traffic ahead continues out of the incident. Each following driver can
// react once, brake, and commit to an adjacent lane only with space.
export function incident(cars,truck,rig,gate,particles,score,place,change){
 const drivers=cars.filter(c=>!c.wait&&!c.off&&(c.lane<2?(c.primary||c.s<truck.s+6)&&c.s>truck.s-230:c.s>truck.s-65&&c.s<truck.s+320))
 for(const c of drivers){
  c.reaction=.28+Math.random()*1.04
  c.brakeRate=5.2+Math.random()*6.2
  c.dir=c.lane<2?1:-1;c.mid=c.dir===1?0:-9.4
  c.dest=laneX(c.x,c.mid);c.responding=false;c.swerved=false;c.wreck=!!c.primary;c.skid=c.primary?c.spin:0
 }
 const groups=particles
 function tick(dt,t){
  const hazards=[{x:truck.x,s:truck.s-rig.length/2,r:1.21,len:rig.length/2,speed:truck.v}]
  for(const a of groups){
   if(a.temp||a.m.position.y>1.68)continue
   const pos=a.m.position,local=a.m.parent===rig.g,stone=a.m.parent===gate.g
   const x=pos.x+(local?truck.x:0),s=(local?truck.s:stone?gate.s:0)-pos.z
   if(x< -15||x>5.5)continue
   const car=a.kind==='car'
   hazards.push({x,s,r:car?1.03:a.kind==='box'?.34:a.kind?1.16:.65,len:car?2:.42,speed:0,part:a})
  }
  drivers.sort((a,b)=>a.dir-b.dir||a.dir*(b.s-a.s))
  for(const c of drivers){
   const {dir,mid}=c
   let braking=false
   if(c.wreck){
    c.v=Math.max(0,c.v-11*dt);c.s+=dir*c.v*dt
    // Keep the crushed bumpers in contact until the vehicles separate.
    if(c.primary&&c.contactOffset){
     const limit=truck.s+c.contactOffset
     c.s=c.contactOffset>0?Math.max(limit,c.s):Math.min(limit,c.s)
    }
    c.body.rotation.y+=c.skid*c.v*dt
   }else{
    let danger=null,clear=Infinity
    for(const h of hazards){
     if(Math.abs(h.x-c.x)>h.r+.91||dir*(h.s-c.s)+h.len< -1.95)continue
     const gap=dir*(h.s-c.s)-h.len-2.11
     if(gap<clear){clear=gap;danger=h}
    }
    if(danger&&clear<Math.max(18,c.v*3.85)){
     if(c.v>danger.speed||clear<5)c.reaction-=dt
     if(c.reaction<=0){
      c.responding=true
      if(!c.swerved&&clear>6){
       const next=2*mid-laneX(c.x,mid)
       const free=!drivers.some(o=>o!==c&&Math.abs(o.s-c.s)<13&&(Math.abs(o.x-next)<1.93||o.dest===next))&&!hazards.some(o=>Math.abs(o.x-next)<o.r+.95&&dir*(o.s-c.s)>-3&&dir*(o.s-c.s)<Math.max(19,clear+11))
       if(free){c.dest=next;c.swerved=true}
       else if(Math.abs(danger.x-mid)<2.6){
        // Edge of the pavement when boxed in. Keep braking.
        c.dest=mid+Math.sign(c.x-mid||1)*3.02;c.swerved=true
       }
      }
      braking=c.v>Math.max(0,danger.speed-1)
      if(braking)c.v=Math.max(0,c.v-dt*c.brakeRate)
     }
     if(clear<=(c.v-danger.speed)*dt&&c.v>danger.speed){
      const closing=c.v-danger.speed
      if(closing>2.2){
       c.wreck=true
       const strength=clamp(closing/21,.37,1)
       c.skid=(Math.random()-.5)*.44
       damageVehicle(c.body,{damageZones:{front:strength,left:.54*strength,right:.37*strength}})
       if(danger.car){
        score.chain++
        const target=danger.car
        target.dented=true;target.v=Math.max(target.v,Math.min(5,target.v+closing*.13))
        damageVehicle(target.body,{damageZones:{front:target.primary?target.zones.front:target.wreck?.85:0,rear:Math.max(strength,target.zones?.rear||0),left:Math.max(.25,target.zones?.left||0),right:Math.max(.3,target.zones?.right||0)}})
       }else score.direct++
       if(danger.part?.kind==='box'){
        const a=danger.part;a.done=false;a.vel.set(Math.sign(danger.x-c.x||1)*4,3,-dir*closing*.48)
       }
       c.v=Math.min(danger.part?7:2.1,closing*.27)
       change()
      }else c.v=Math.min(c.v,danger.speed)
     }
    }
    const dx=clamp(c.dest-c.x,-3.9*dt,3.9*dt)*Math.min(1,c.v/6)
    c.x+=dx;c.s+=dir*dt*c.v
    c.body.rotation.y=(dir<0?Math.PI:0)-dir*Math.atan2(dx/dt,Math.max(5,c.v))
   }
   c.body.visible=true;c.body.position.set(c.x,0,-c.s)
   animateVehicle(c.body,c.v,0,braking||c.wreck,t,dt)
   hazards.push({x:c.x,s:c.s,len:2.18,r:.95,speed:c.v,car:c})
  }
 }
 return {drivers,tick}
}
