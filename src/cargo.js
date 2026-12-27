import * as T from 'three'
import {batch,damageVehicle} from './vehicles.js'

export const cargoNames=['BOXES','ORANGES','CHICKENS','MEDICAL SUPPLIES','GIANT RUBBER DUCKS']
const shapes=[]
function parcel(i){
 if(shapes[i])return shapes[i]
 const b=batch(true),B=b.box,O=(c,x,y,z,w,h,d,n)=>b.oval(c,x,y,z,w*.5,h*.5,d*.5,undefined,n)
 if(i===0){
 B(0xbd8753,0,0,0,.66,.66,.76)
 B(0xffd895,0,.008,0,.12,.676,.77)
 B(0xf4ede0,.17,.08,.383,.19,.14,.01)
 }else if(i===1){
 for(let k of [-1,1])for(let j of [-1,1]){
 O(0xff8100,k*.17,0,j*.17,.34,.35,.34,8)
 B(0x557620,k*.17,.166,j*.17,.074,.04,.08)
 }
 }else if(i===3){
 B(0xf1f5f3,0,0,0,.65,.5,.68)
 B(0x13798b,0,.16,0,.68,.065,.71)
 for(let k of [-1,1])for(let w of [.08,.26])B(0x1063bf,0,-.04,k*.35,w,.34-w,.025)
 for(let w of [.09,.35])B(0x1063bf,0,.256,0,w,.014,.44-w)
 }else{
 let chicken=i===2,c=chicken?0xfff6dc:0xffdb0b
 O(c,0,-.06,0,.62,.48,.7,10)
 O(c,0,.19,.22,.43,.43,.43,10)
 B(0xff7010,0,.14,.453,.245,.088,.19)
 for(let k of [-1,1]){
 O(0x10121b,k*.137,.245,.361,.067,.075,.06,6)
 O(chicken?0xe3be8d:0xffb809,k*.265,-.05,-.035,.127,.255,.42,8)
 if(chicken){
 B(0xe99823,k*.1,-.298,.07,.082,.1,.21)
 O(0xd52514,0,.417,.21+k*.052,.115,.157,.119,6)
 }
 }
 O(c,0,.028,-.29,.21,.21,.291,6)
 }
 const g=new T.Group();b.build(g,{})
 shapes[i]=g.children[0]
 return shapes[i]
}
export function loadCargo(rig,i){
 let n=0
 for(const part of rig.parts)if(part.kind==='box'){
  part.m.clear()
  part.m.add(parcel(i).clone())
  part.content=i
  part.m.rotation.y=(i===2||i===4)?n++*2.407:0
 }
}
// Route 7 deformation handles bumpers and side panels. Compress the roof
// separately along the direction the bridge lip travels across each car.
export function crushRoof(car,amount){
 damageVehicle(car,{damageZones:{front:1,left:.68,right:.8,rear:.55}})
 for(const mesh of car.children){
  if(!mesh.isMesh||mesh.material.transparent)continue
  const {position:v,color:c}=mesh.geometry.attributes
  if(!v||!c)continue
  for(let i=0;i<v.count;i++){
   const y=v.getY(i),x=v.getX(i),z=v.getZ(i)
   if(y<.57)continue
   const t=Math.min(1,(y-.57)*1.6),crease=Math.sin(z*11+x*5)
   v.setY(i,y-(y-.57)*amount+t*.064*crease)
   v.setZ(i,z+t*(.27+.085*crease))
   v.setX(i,x*(1+.12*t)+t*.055*crease)
   const f=crease>.83?.64:.13
   c.setXYZ(i,f+c.getX(i)*.34,f+c.getY(i)*.33,f+c.getZ(i)*.31)
  }
  v.needsUpdate=c.needsUpdate=true
  mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere()
 }
}
export const excuses=[
 "I didn’t see any signs.",
 "My GPS told me to come this way.",
 "It fit on the way down.",
 "I thought that was the speed limit.",
 "The guy at the rental counter said I’d be fine.",
 "I was following the little blue line.",
 "That bridge was higher last week.",
 "I figured the tires would squish a little.",
 "I measured it without the truck.",
 "I’m pretty sure the bridge hit me.",
 "I was trying to avoid I-95.",
 "The sign said no trucks. This is a rental.",
 "I thought the blinking lights meant hurry up.",
 "I was getting off at the next exit.",
 "I ducked. I don’t know what else to tell you.",
 "Dispatch said it was a convertible."
]
