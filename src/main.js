import {video} from './video.js'
import {shareCard} from './share.js'
import {recorder} from './replay.js'
import {bend,bendCamera,lighting,texture} from './visual.js'
import {incident,total} from './incident.js'
import {cargoNames,crushRoof,loadCargo,excuses} from './cargo.js'
import {damageVehicle} from './vehicles.js'
import {secondary,incidentAudio,endReplay,spill} from './sound.js'
import {record} from './board.js'
import {sceneSound,rev,siren} from './sound.js'
import {below,crossings,origin,mile,X,Z,angle} from './course.js'
import {elevation,pitch} from './terrain.js'
import {bankColumns,ground,roadPoint} from './parkway.js'
import * as T from 'three'
import {batch,makeVehicle,shadow,animateVehicle} from './vehicles.js'
import {start,move} from './physics.js'
const $=s=>document.getElementById(s), scene=new T.Scene(),cam=new T.PerspectiveCamera(54,1,.08,460),r=new T.WebGLRenderer({antialias:true,canvas:$('view')})
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setPixelRatio(Math.min(1.45,devicePixelRatio));r.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
scene.background=new T.Color(0x92d4ed);scene.fog=new T.FogExp2(0xffebcf,.0075)
scene.add(new T.HemisphereLight(0xfffaff,0xffd0ab,1.65))
let sun=new T.DirectionalLight(0xffedd2,2.05);sun.position.set(-8,12,5);scene.add(sun)
const illuminate=lighting(scene,r,sun)
const group=(parent=scene)=>{let g=new T.Group;parent.add(g);return g},pi=Math.PI,sin=Math.sin,cos=Math.cos
let seed=73;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const pick=a=>a[Math.floor(rand()*a.length)],gray=0xa5acb4,black=0x19212b,white=0xf5f3e9,red=0xe43b20,amber=0xffb312
function label(g,str,x,y,z,w,h,bg,fg,rot=0){
 let c=document.createElement('canvas');c.width=768;c.height=192;let d=c.getContext('2d');d.fillStyle=bg;d.fillRect(0,0,768,192);d.fillStyle=fg;d.font='1000 164px Arial';d.textAlign='center';d.fillText(str,384,153,724)
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));m.position.set(x,y,z);m.rotation.y=rot;g.add(m);return m
}
function anchor(g,s,x=0){g.position.set(...roadPoint(s,x));g.rotation.set(pitch(s),angle(s),0,'YXZ')}
function place(g,s,x=0){g.position.set(x,0,-s);g.rotation.y=0}
function finish(b,g){b.build(g,{})}
const cube=new T.BoxGeometry,materials=new Map
function block(g,c,x,y,z,w,h,d){
 if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c}))
 let m=new T.Mesh(cube,materials.get(c));m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m
}
// Road and verges follow the same centreline as the steering solver.
// CTDOT highway log. MP is the join with the main line. Positive direction
// follows northbound stationing. A negative side mirrors the southbound pair.
const ramps=[
 [17.53,1,'17B','Main Ave S'],[17.57,1],[17.63,1,'17C','Main Ave N'],[17.67,1],
 [20.73,1,'20','33   Westport'],[20.84,1],
 [17.53,-1],[17.57,-1,'17A','Main Ave'],[17.67,-1],[17.68,-1,'17B','Main Ave'],
 [20.46,-1],[20.59,-1,'20','Wilton']
].map(([mp,k,exit,title],i)=>{
 // CTDOT Route 15 ADT sheets 10–11. Offsets are a visual fit in
 // metres along the parkway and away from the outside carriageway.
 const routes=[
 [[-64,7],[-55,15],[-51,43],[-36,71],[-7,102]],
 [[-34,8],[-40,22],[-34,42],[-18,53],[-7,47]],
 [[95,9],[103,27],[96,48],[60,55],[23,51],[7,32]],
 [[125,9],[117,29],[104,58],[43,84],[7,113]],
 [[152,10],[164,28],[163,56],[143,75],[85,76],[7,77]],
 [[274,9],[243,18],[198,43],[169,74],[139,81],[7,82]],
 [[-66,8],[-57,21],[-47,59],[-7,98]],
 [[-33,9],[-40,25],[-35,45],[-18,53],[-7,37]],
 [[156,10],[161,28],[146,46],[60,50],[7,39]],
 [[141,14],[120,27],[94,31],[34,29],[7,16]],
 [[-262,9],[-236,21],[-218,45],[-217,76],[-217,120]],
 [[-113,10],[-132,20],[-154,49],[-212,74],[-212,120]]
 ]
 const s=(mp-origin)*mile,dir=k*(exit?1:-1),base=((mp<18?17.58:20.65)-origin)*mile
 const line=new T.CatmullRomCurve3([[s-base,5.48],[s-base+dir*6,5.6],...routes[i]].map(([u,v])=>new T.Vector3(base+u,v,0)))
 const span=line.getLength(),taper=[44,32,36,48,67,72,42,34,36,38,74,65][i]
 const path=line.getSpacedPoints(128)
 return {mp,k,exit,title,s,dir,span,taper,path}
})
function rampPoint(r,d,w=0){
 const mid=r.k>0?0:-9.4
 if(d<0)return [r.s+r.dir*d,mid+r.k*(1.83+3.65*T.MathUtils.smoothstep(d,-r.taper,0)),0]
 const u=Math.min(128,d/r.span*128),i=Math.min(127,Math.floor(u)),a=r.path[i],b=r.path[i+1]
 const t=Math.atan2(b.y-a.y,(b.x-a.x)*r.dir)
 return [a.x+(b.x-a.x)*(u-i)-r.dir*w*sin(t),mid+r.k*(a.y+(b.y-a.y)*(u-i)+w*cos(t)),t]
}
function roadOffset(r,d){return rampPoint(r,d)[1]}
function rampPiece(r){
 let b=batch(true),g=group()
 for(let j=0;j<52;j++){
 let d=j*r.span/52,e=(j+1)*r.span/52
 const pt=(u,x,h)=>{let [s,v]=rampPoint(r,u,x);return roadPoint(s,v,h)}
 function band(x,y,h,c){b.face(c,[pt(d,x,h),pt(d,y,h),pt(e,y,h),pt(e,x,h)])}
 band(-2.22,2.22,.022,0x454952)
 band(1.72,1.86,.04,white);band(-1.86,-1.72,.04,white)
 if(e<r.span-12)b.rod(0x94755a,pt(d,2.15,.61),pt(e,2.15,.61),.13,.13,5)
 if(j%4===0&&e<r.span-12)b.box(0x584e43,...pt(d,2.15,.38),.16,.76,.17)
 if(d>16&&e<r.span-13)b.rod(0x94755a,pt(d,-2.17,.61),pt(e,-2.17,.61),.12,.12,5)
 }
 finish(b,g);texture(g)
}
for(let r of ramps)rampPiece(r)

const nearDist=s=>Math.min(...crossings.map(c=>Math.abs(s-c.s)))
const gatesNear=s=>nearDist(s)<32
import {model,metal} from './mesh.js'
const dummy=new T.Object3D,leaves=new T.MeshLambertMaterial({vertexColors:true})
for(let start=-120;start<6640;start+=180){
 let forest=group(),b=batch(true)
 // Adjacent strips and forest chunks share their boundary samples.
 const section=s=>bankColumns.map(x=>[X(s,x),ground(s,x),Z(s,x)])
 let near=section(start)
 for(let s=start;s<start+180;s+=3){
 const edge=u=>4.66+1.5*T.MathUtils.smoothstep(nearDist(u),10,95)
 function strip(x,w,y,c,end=x,width=w){
  const pt=(u,v)=>roadPoint(u,v,y)
  b.face(c,[pt(s,x-w/2),pt(s,x+w/2),pt(s+3,end+width/2),pt(s+3,end-width/2)])
 }
 const lower=below.find(c=>Math.abs(s+1.5-c.s)<c.width/2)
 const far=section(s+3)
 for(let j=1;j<near.length;j++){
  const slope=Math.abs(near[j][1]-near[j-1][1])/(bankColumns[j]-bankColumns[j-1])
  const soil=slope>.52?0x80735d:Math.abs(bankColumns[j]+4.7)<33?0x657634:0x505f30
  b.face(soil,[near[j-1],near[j],far[j],far[j-1]])
 }
 near=far
 if(lower){
  for(let end of [s,s+3])if(Math.abs(end-lower.s)>=lower.width/2-1.5)b.rod(0x67634d,roadPoint(end,-75,-3),roadPoint(end,65,-3),3,3,4)
  // Water and the cross streets stay level under a graded deck.
  const under=(u,x)=>[X(u,x),elevation(lower.s)-5.8,Z(u,x)]
  b.face([728,721,3218].includes(lower.id)?0x357c9b:0x45484a,
    [under(s,-75),under(s,65),under(s+3,65),under(s+3,-75)])
  strip(-4.7,22,-.12,0x77766a)
  for(let x of [-15.1,5.7]){
   if(ramps.some(r=>(x<0?-1:1)===r.k&&Math.abs(s-r.s)<43))continue
   b.rod(0xbeb5a4,roadPoint(s,x,.36),roadPoint(s+3,x,.36),.42,.42,4)
   b.box(0xd1c5b2,...roadPoint(s,x,.7),.42,1.4,.48)
   b.rod(0x4e5558,roadPoint(s,x,1.24),roadPoint(s+3,x,1.24),.066,.066,5)
  }
 }
 for(let k of [-1,1]){
 let x=k>0?0:-9.4,e=edge(s),f=edge(s+3)
 strip(x+k*(e-4.7)/2,e+4.7,0,0x464a50,x+k*(f-4.7)/2,f+4.7)
 for(let lane of [-1.83,1.83])for(let tire of [-.78,.78])strip(x+lane+tire,.36,.003,0x40444a)
 strip(x-k*3.66,.13,.01,amber);strip(x+k*3.66,.13,.01,white)
 if(s%12===0)strip(x,.15,.012,white)
 const mouth=ramps.find(r=>r.k===k&&(s-r.s)*r.dir>=-r.taper&&(s-r.s)*r.dir<13)
 if(mouth){
 const d=(s-mouth.s)*mouth.dir
 if(d>0&&d<12&&s%3===0)strip(x+k*4.15,.62,.033,white,x+k*4.9,.3)
 strip(x+k*5.49,3.82,.009,0x464a50)
 if(d<0)strip(x+k*7.16,.12,.016,white)
 if(s%6===0)strip(x+k*3.66,.2,.017,0x464a50)
 continue
 }
 if(lower)continue
 let u=x+k*e,v=x+k*f
 strip(u+k*.31,.66,-.031,0x776043,v+k*.31,.66)
 if(s%6===0&&!gatesNear(s)&&!ramps.some(r=>r.k===k&&Math.abs(r.s-s)<66)){
 const x1=u+k*(2.3+sin(s*.29)),y=.62+.34*sin(s*.65)
 b.oval(s%12===0?0x596728:0x78802c,X(s,x1),ground(s,x1)+.26,Z(s,x1),1.1,y,2.7,'trim',5)
 }
 b.box(0x655447,...roadPoint(s,u,.38),.19,.76,.22)
 b.rod(0x967653,roadPoint(s,u,.64),roadPoint(s+3,v,.64),.136,.136,5)
 if(s%12===0)b.box(white,...roadPoint(s,u,.79),.09,.14,.09)
 }
 b.rod(0x787566,roadPoint(s,-4.7,.37),roadPoint(s+3,-4.7,.37),.43,.43,4)
 }
 finish(b,forest);texture(forest);forest.children.forEach(m=>m.castShadow=false)
 const trees=new T.InstancedMesh(model(start%360===60?'oak1':'oak0'),leaves,128)
 for(let i=0;i<128;i++){
 let s=start+rand()*180,offset=(i%2?0:-9.4)+(i%2?1:-1)*((s>1020&&s<1165||gatesNear(s)?30:gatesNear(s+29)?20:10)+rand()**2*26),h=4+rand()*10,w=1.8+rand()*3
 // Keep the tree count and random sequence stable. Put displaced trees
 // on the next clear bank beyond the ramp or the water.
 const side=Math.sign(offset),mid=side>0?0:-9.4
 const blocked=()=>ramps.some(r=>side===r.k&&r.path.some((v,j)=>j%4===0&&Math.hypot(s-v.x,offset-mid-side*v.y)<8))
 if(below.some(c=>Math.abs(s-c.s)<c.width/2+3))offset+=side*92
 else if(ramps.some(r=>side===r.k&&Math.abs(s-r.s)<36))offset+=side*(28+i%31)
 while(Math.abs(offset)<144&&blocked())offset+=side*18
 let x=X(s,offset),z=Z(s,offset)
 dummy.position.set(x,ground(s,offset)-.26,z);dummy.scale.set(7+w,5+h,7+w);dummy.rotation.y=rand()*6;dummy.updateMatrix()
 trees.setMatrixAt(i,dummy.matrix);trees.setColorAt(i,new T.Color(pick([0xc54a1d,0xb73b13,0xe58a19,0xd8a621,0x436632,0x657236,0x9f4f1e])))
 }
 trees.castShadow=true;scene.add(trees)
}
const centers=[0,-.46,.4,-.32,.5]
function bridge({s,name,id},i){
 const center=centers[i],g=group(),b=batch(true),stones=[],B=b.box
 anchor(g,s)
 const twin=i===3,paint=[0x91958e,0xe0d4be,0xcabca4,0x927f69,0xb5b1a0][i],trim=[0x525c59,0xada18b,0x8b7960,0xc6b59d,0x595d5f][i]
 const R=[10,11.7,9.6,4.66,9.6][i],C=twin?0:-4.7,rise=[1.15,1.64,1.3,2.32,1.05][i]
 const top=3.77+rise*(1-Math.sqrt(1-(C/R)**2))
 const height=x=>top-rise+rise*Math.sqrt(Math.max(0,1-((x-C)/R)**2))
 const stone=()=>pick([0x827868,0x70685f,0x968c7b,0x665e57,0x887e76])
 for(let k of [-1,1]){
  let x=-4.7+k*(twin?9.38:R)
  B(paint,x+5*k,3,0,10,6,5)
  for(let j=0;j<12;j++)B(0x697638,x+k*(11+j*1.6),2.84-j*.25,0,2.1,6-j*.5,7+j*.5)
  if(!twin)for(let n=0;n<12;n++)for(let j=0;j<7;j++)
 B(stone(),x+k*(2.23+j*1.18+.56*(n%2)),.245+n*.49,2.54,1.156,.47,.14)
 if(twin)for(let n=0;n<13;n++)for(let j=0;j<10;j++)B(stone(),x+k*(.5+j+.25*(n%2)),.235+n*.47,2.53,.97,.44,.18)
  else {
   B(trim,x+.83*k,3.34,2.57,1.66,6.68,.42)
   B(paint,x+.83*k,3.32,2.8,1.32,6.64,.16)
   if(i===0)B(trim,x+.83*k,3.4,2.93,.21,6.8,.12)
   if(i===2||i===4){
    B(trim,x+.83*k,5.07,2.93,1.12,1.41,.17)
    label(g,'CT',x+.83*k,5.1,3.03,.94,.8,'#615747','#f5dc90')
   }
   if(i===4)B(black,x+.83*k,6.53,3.12,.36,.27,1.1)
  }
 }
 for(let off of twin?[0,-9.4]:[0]){
 const n=twin?36:72
 for(let j=0;j<n;j++){
 let a=pi*j/n,t=pi*(j+1)/n,P=(u,h,z)=>[C+off+R*cos(u),top-rise+rise*sin(u)+h,z]
 b.face(0x484546,[P(a,0,-2.5),P(t,0,-2.5),P(t,0,2.5),P(a,0,2.5)])
 b.face(paint,[P(a,.0,-2.5),P(t,.0,-2.5),[C+off+R*cos(t),6,-2.5],[C+off+R*cos(a),6,-2.5]])
 b.face(twin?stone():paint,[P(a,.34,2.5),P(t,.34,2.5),[C+off+R*cos(t),6,2.5],[C+off+R*cos(a),6,2.5]])
 if(!twin){
 const mid=(a+t)*.5
 const h=top-rise+rise*sin(mid)
 for(let row=0;row<3;row++){
 const base=6-(row+1)*.38
 if(base<h+.42)continue
 let lo=a+.008*(row%2),hi=t+.008*(row%2)-.001
 const edge=(v,y)=>[C+R*cos(v),y,2.516]
 b.face(new T.Color(paint).multiplyScalar(.79+rand()*.31),[edge(lo,base),edge(hi,base),edge(hi,base+.357),edge(lo,base+.357)])
 }
 }
 const A=P(a,.2,2.55),D=P(t,.2,2.55),dx=D[0]-A[0],dy=D[1]-A[1],x=(A[0]+D[0])/2,y=(A[1]+D[1])/2
 let col=twin?pick([0xbab19b,0xd1c4ad,0xa79a89]):trim
 if(Math.abs(x)<5){
 let m=block(g,col,x,y,2.55,Math.hypot(dx,dy)*.997,.41,.37)
 m.rotation.z=Math.atan2(dy,dx);stones.push(m)
 }else b.face(col,[P(a,0,2.64),P(t,0,2.64),P(t,.42,2.64),P(a,.42,2.64)])
 }}
 B(0x656563,-4.7,5.89,0,38,.2,5)
 B(trim,-4.7,5.95,2.52,38,.23,.3)
 for(let j=-36;j<=36;j++){
 let x=-4.7+j*.5
 if(twin)B(stone(),x,6.44,2.5,.491,.84,.5)
 else if(i===1){B(paint,x,6.48,2.51,.2,.85,.22);B(trim,x,6.48,2.51,.31,.34,.27)}
 else {B(black,x,6.53,2.45,.045,.95,.06)
 if(i===0)B(trim,x,5.69,2.62,.26,.33,.18)
 if(i===2)b.rod(trim,[x,6.12,2.5],[x+.5,6.9,2.5],.027,.027,4)}
 }
 B(twin||i===1?paint:black,-4.7,7,2.45,37,.14,.28)
 if(i===1||twin){B(trim,-4.7,6.24,2.8,1.9,1.68,.76);B(paint,-4.7,7.1,2.82,2.24,.23,.96)
 if(i===1)label(g,'CT',-4.7,6.28,3.2,1.39,1.22,'#bdb19b','#4a514c')}
 B(0x292a30,-4.7,.021,0,18.7,.009,5)
 finish(b,g);texture(g)
 return {g,stones,s,center,name,id,height}
}
let gates=crossings.map(bridge)
function signPost(g,s,x,dx,top,w,d,color){
 const foot=Math.min(-.25,ground(s,x+dx)-elevation(s)-.25)
 block(g,color,dx,(top+foot)/2,0,w,top-foot,d)
}
function sign(s,title,sub,x=8.2){
 let g=group();anchor(g,s,x)
 for(let k of [-1,1])signPost(g,s,x,k*1.24,2.84,.11,.11,gray)
 block(g,white,0,3,0,4.18,1.82,.12)
 label(g,title,0,3.4,.07,4.06,.91,'#006349','white')
 label(g,sub,0,2.53,.07,4.06,.83,'#006349','white')
}
for(let c of below.filter(c=>c.id>724&&c.id<730))sign(c.s-c.width/2-28,c.name,c.id===728?'WESTPORT':c.id===725?'CT  53':'CT  33')
// Fictional gameplay heights, never routing data.
const warnings=[]
function warning(s,title,subtitle,first=false){
 let g=group();anchor(g,s,first?0:7.96)
 const w=first?9.4:4.4,y=first?6.35:3.15
 for(let k of [-1,1]){
 signPost(g,s,first?0:7.96,k*(w/2-.15),y,.18,.19,0x7d8585)
 let lamp=new T.Mesh(new T.SphereGeometry(first?.54:.265,14,8),new T.MeshBasicMaterial({color:amber}))
 lamp.position.set(k*(w/2-.4),y+1.4,.23)
 g.add(lamp);warnings.push(lamp)
 block(g,black,lamp.position.x,lamp.position.y,0,first?1.22:.69,first?1.22:.69,.4)
 }
 block(g,black,0,y,0,w,2.09,.2)
 label(g,title,0,y+.4,.13,w-.19,1.06,'#ffbf18','#151719')
 label(g,subtitle,0,y-.56,.13,w-.19,.82,'#121820','#ffcf41')
}
warning(39,'NO TRUCKS ALLOWED','MERRITT PARKWAY   •   CT 15',true)
for(let [i,gate] of gates.entries()){
 const inches=[149,151,148,146,150][i]
 warning(gate.s-88,'LOW CLEARANCE',Math.floor(inches/12)+'′ '+inches%12+'″   •   GAME')
}

for(let r of ramps.filter(r=>r.k===1)){
 if(r.exit){
 sign(r.s-61,'EXIT  '+r.exit+'    ↗',r.title,9.5)
 const nose=group();anchor(nose,r.s+31,5.1)
 block(nose,gray,0,1,0,.11,2,.11)
 block(nose,white,0,2.15,0,1.95,1.46,.12)
 label(nose,'EXIT '+r.exit,0,2.48,.08,1.83,.67,'#005944','white')
 label(nose,'↗',0,1.82,.08,1.83,.67,'#005944','white')
 }
 else sign(r.s+9,'MERGE','SLOW TRAFFIC',9.6)
}
sign((20.02-origin)*mile,'WESTPORT','TOWN LINE')
for(let gate of gates)sign(gate.s-36,gate.name,'BRIDGE  00'+gate.id,8.5)
function truck(type){
 let g=group(),b=batch(true),parts=[],ribs=[],big=type>0,box=type===1,paint=[white,0x14568a,0xb52218][type],length=big?14:4.6,mid=length/2,floor=big?1.07:.85,top=[3.67,4.52,4.85][type],cab=big?4:2.35
 let B=b.box
 B(black,0,.62,mid-cab/2,1.87,.41,length+cab)
 const tires=[]
 g.add(new T.Mesh(model(big?'tractor':'van',paint),metal))
 for(let k of [-1,1]){
 for(let z of big?[-3, .48,1.65,11.7,12.9]:[-1.52,3.45]){
 let count=big&&z>0?2:1
 for(let j=0;j<count;j++){
 let u=k*(1.08-j*.29),h=big?.52:.43
 let wheel=new T.Mesh(model('wheel'),metal);wheel.position.set(u,h,z);wheel.scale.set(k*h/.52,h/.52,h/.52);g.add(wheel);tires.push(wheel)
 }}
 }
 B(black,0,floor-.05,mid,2.44,.19,length)
 for(let k of [-1,1])for(let j=0;j<length*2;j++)B(j%2?white:red,k*1.23,floor, .25+j*.5,.04,.085,.47)
 B(gray,0,.53,length,2.39,.17,.16)
 for(let k of [-1,1])for(let j=0;j<3;j++)B(j===0?amber:red,k*(1.08-j*.18),floor-.21,length,.14,.13,.1)
 function part(m,kind='panel'){parts.push({m,kind,home:m.position.clone(),rot:m.rotation.clone(),scale:m.scale.clone()});return m}
 function panel(...a){return part(block(g,...a))}
 if(type<2){
 let h=top-floor
 for(let k of [-1,1]){
 if(box){
 for(let j=0;j<14;j++){
 let z=j+.5
 part(block(g,white,k*1.15,floor+h/2,z,.089,h,1),'wall')
 let rib=block(g,white,k*1.15,floor+.5,z,.09,1,.995)
 rib.userData={at:z,side:k};rib.visible=false;ribs.push(rib)
 B(gray,k*1.203,floor+.17,z,.024,.17,.9)
 }
 }else panel(white,k*1.15,floor+h/2,mid,.095,h,length)
 if(box)B(paint,k*1.207,floor+.24,mid,.026,.18,length)
 else panel(0xff5014,k*1.207,floor+.61,mid,.026,.55,length)
 part(label(g,box?'BOX EXPRESS':'U-FAIL',k*1.225,top-.78,mid,box?8:4,1,'#fffefa','#151b20',k*pi/2),box?'decal':'panel')
 }
 if(box){for(let j=0;j<14;j++)part(block(g,white,0,top-.05,j+.5,2.4,.105,.999),'roof')}
 else for(let i=0;i<4;i++)panel(white,0,top-.05,(i+.5)*length/4,2.4,.1,length/4)
 panel(white,0,floor+h/2,0,2.3,h,.07)
 let door=part(group(g));door.position.set(0,floor,length);parts.at(-1).home.copy(door.position)
 block(door,white,0,h/2,0,2.35,h,.1)
 for(let i=1;i<12;i++)block(door,gray,0,i*h/12,.059,2.29,.016,.02)
 label(door,box?'BOX EXPRESS':'U-FAIL',0,h-.46,.08,2.22,.68,'#fffefa','#101720')
 label(door,box?'WIDE TURNS':'$19.95',0,h-1.29,.08,2.24,.73,box?'#164779':'#ff5014','white')
 for(let k of [-1,1]){block(door,gray,k*.78,.61,.1,.045,1.15,.05);block(door,red,k*1.1,h-.08,.07,.11,.09,.05)}
 for(let i=0;i<(big?56:12);i++){
 let m=group(g);m.position.set((i%3-1)*.69,floor+.35+Math.floor(i/3)%(big?2:4)*.69,.51+Math.floor(i/(big?6:12))*(big?1.34:.88))
 block(m,pick([0xbb7943,0xd1995c,0xf1bb78]),0,0,0,.66,.66,.76);block(m,0xffda99,0,.008,0,.12,.676,.77);part(m,'box')
 }
 }else{
 for(let k of [-1,1])for(let z of [.2,4.68,9.3,13.85])panel(paint,k*1.18,2.5,z,.13,3.22,.13)
 for(let k of [-1,1])for(let j=0;j<7;j++){
 part(block(g,paint,k*1.17,3.23,j*2+1,.14,.24,2),'roof')
 part(block(g,gray,k*.78,3.15,j*2+1,.54,.12,2),'roof')}
 for(let i=0;i<6;i++){
 let m=makeVehicle(['coupe','hatch','muscle','hatch','coupe','hatch'][i],[0x2299cd,white,0xffab11,0xde372a,white,0x297cd6][i],true)
 m.position.set(0,i<3?1.18:3.22,2.37+i%3*4.6);m.scale.setScalar(.91);g.add(m);part(m,'car')
 }}
 finish(b,g);shadow(g,1.44,mid+cab/2+.4);g.children.at(-1).position.z=mid-cab/2
 return {g,parts,length,top,tires,ribs}
}
import {makeAmbulance,animateAmbulance} from './rescue.js'
function fireEngine(){
 const g=group(),b=batch(false),B=b.box,c=0xbd1218
 shadow(g,1.55,5.48)
 B(black,0,.71,0,2.33,.55,10.2)
 B(c,0,1.79,-3.21,2.56,2.25,3.75)
 B(white,0,2.94,-3.21,2.59,.47,3.77)
 B(0x153043,0,2.41,-3.25,2.6,.87,3.76)
 B(gray,0,.75,-5.17,2.73,.33,.28)
 B(gray,0,1.49,-5.14,1.32,.87,.13)
 B(c,0,1.73,1.91,2.56,2.08,6.44)
 B(white,0,1.78,0,2.61,.23,10.28)
 B(gray,0,.6,5.19,2.67,.16,.4)
 for(let k of [-1,1]){
 for(let z of [-5,-3.14,-1.46])B(c,k*1.29,2.4,z,.07,.96,.13)
 for(let z of [-3.86,2.42,3.79]){
 b.rod(0x111417,[k*.87,.56,z],[k*1.34,.56,z],.56,.56,16)
 b.rod(gray,[k*1.34,.56,z],[k*1.37,.56,z],.34,.34,16)
 b.rod(black,[k*1.37,.56,z],[k*1.4,.56,z],.16,.16,12)
 }
 for(let i=0;i<4;i++){
 let z=-.48+i*1.58
 B(gray,k*1.32,2.03,z,.06,1.33,1.42)
 for(let j=0;j<8;j++)B(0x636974,k*1.36,1.45+j*.16,z,.03,.03,1.41)
 B(black,k*1.37,1.57,z,.05,.13,.47)
 }
 label(g,'FIRE  7',k*1.32,1.47,-3.16,2.27,.58,'#bd1218','#ffeabd',k*pi/2)
 B(gray,k*.87,3.02,.18,.26,.31,8.72)
 for(let y of [3.33,3.55])B(white,k*.57,y,0,.08,.1,9.33)
 B(red,k*1.04,2.74,5.13,.36,.29,.13,k<0?'red':'blue')
 B(red,k*.55,3.28,-4.73,1.03,.2,.31,k<0?'red':'blue')
 B(white,k*1.03,1.43,-5.14,.41,.28,.15)
 B(amber,k*1.04,1.12,5.14,.32,.32,.12)
 for(let j=0;j<5;j++)b.face(0xffd425,[[0,.73+j*.31,5.15],[k*1.26,1.26+j*.31,5.15],[k*1.26,1.41+j*.31,5.15],[0,.88+j*.31,5.15]])
 }
 for(let j=0;j<23;j++)B(gray,0,3.46,-4.45+j*.4,1.18,.1,.09)
 label(g,'FIRE  7',0,2.48,5.19,1.81,.54,'#b51918','white')
 b.build(g,g.userData);return g
}
const units=[makeVehicle('police'),makeAmbulance(),fireEngine()]
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
for(let [i,u] of units.entries()){
 scene.add(u);u.visible=false
 let lights=[]
 for(let k of [-1,1]){
 let light=new T.PointLight(k<0?0xff1526:i===0?0x166aff:0xfff1da,0,5)
 light.position.set(k,[1.65,2.81,2.92][i],[1.55,3.53,5.56][i]);u.add(light);lights.push(light)
 }
 u.userData.lights=lights
}
// Route 7 Racer response timing and braking, with a third arrival behind the cruiser.
function response(){
 let side=p.x<=0?1:-1,near=Math.min(p.s-rig.length,...pile.drivers.filter(c=>c.wreck&&c.dir>0).map(c=>c.s-3)),seconds=elapsed-3.5
 for(let [i,u] of units.entries()){
 let start=[0,.8,1.45][i],duration=[2.2,2.4,3.3][i],stop=near-[7.5,8.5,17.1][i],yaw=side*[.39,-.12,.04][i]
 u.visible=seconds>=start
 if(!u.visible)continue
 let t=Math.min(1,(seconds-start)/duration),turn=T.MathUtils.smoothstep(t,.4,.97)
 place(u,stop-22*(1-t)**2,side*[ -1.59,1.79,-1.72][i]-yaw*1.8*(1-turn))
 u.rotation.y-=yaw*turn
 let wave=reduced?0:sin(elapsed*pi*(2.12+i*.38))
 if(i===1)animateAmbulance(u,elapsed,reduced,44*(1-t)/duration,1/120)
 else {u.userData.red.color.setScalar(1.18+wave);u.userData.blue.color.setScalar(1.18-wave)}
 u.userData.lights.forEach((l,j)=>l.intensity=9+(j?-8:8)*wave)
 }
}

// Traffic coordinates are in the same road space as the player's axles.
const cars=[],lanes=[-1.83,1.83,-7.57,-11.23]
function spawnBody(lane,j){
 const body=makeVehicle(['sedan','coupe','suv','pickup','hatch'][(j+lane)%5],pick([0xf7f5ed,0x24548a,0x952e19,0x473c3a,0x869aa3,0x34716e]),true)
 scene.add(body);body.visible=false
 return {body,lane,j}
}
for(let l=0;l<4;l++)for(let j=0;j<5;j++)cars.push(spawnBody(l,j))
for(let r of ramps)if(!r.exit){
 r.extra=spawnBody(r.k>0?1:3,1);r.extra.entry=r;cars.push(r.extra)
}
const following=Array.from({length:6},(_,i)=>spawnBody(i%2,i))
let collision=null,pile,score,cargo=0,lastExcuse=-1,scored=false
function displayDamage(){
 points=total(score)
 $('cost').textContent='$'+points.toLocaleString('en-US')+' DAMAGE'
 $('counts').textContent=score.direct+' direct hits   •   '+score.chain+' rear-end crashes'+(pile.drivers.some(c=>c.dir<0&&c.wreck)?' • '+pile.drivers.filter(c=>c.dir<0&&c.wreck).length+' SB':'')
}
function startPile(gate,loss){
 incidentAudio(impact,!collision,type)
 // Fill gaps in the upstream traffic stream outside the chase camera.
 for(const c of cars)if(c.ramp&&!c.wait&&!c.off){
 const u=(c.s-c.ramp.s)*c.ramp.dir
 if(u>0){const [s,x]=rampPoint(c.ramp,u);c.s=s;c.x=x}
 }
 const moving=cars.filter(c=>!c.wait&&!c.off)
 for(const [i,c] of following.entries()){
  c.s=p.s-rig.length-17-19*i-Math.random()*12
  c.x=lanes[c.lane];c.v=19+Math.random()*15
  if(moving.some(o=>Math.abs(o.x-c.x)<2&&Math.abs(o.s-c.s)<12))continue
  moving.push(c)
 }
 const height=collision?0:Math.round(Math.min(gate.height(p.x-1.2),gate.height(p.x+1.2))/.0254)
 score={id:crypto.randomUUID(),truck:type,loss,speed:impact,height,direct:0,chain:0}
 if(collision){
 if(collision.car){score.other=collision.other;score.direct=1}
 else score.rail=true
 }
 pile=incident(moving,p,rig,gate,particles,score,place,()=>{displayDamage();secondary(elapsed)})
 displayDamage()
 $('post').hidden=false;$('post').disabled=true;$('post').textContent="Counting damage…"
 const choice=(lastExcuse+1+Math.floor(Math.random()*(excuses.length-1)))%excuses.length
 lastExcuse=choice
 $('excuse').textContent='“'+excuses[choice]+'”'
 $('report').textContent=gate.name+'  •  '+Math.round(impact/.44704)+' MPH  •  '+Math.floor(height/12)+'′ '+height%12+'″ at impact'
 $('headline').textContent=type===1?cargoNames[cargo]+' EVERYWHERE':type?'LOTS OF USED CARS':'U-FAILED'
 const mph=Math.round(impact/.44704)
 if(collision){
 $('headline').textContent=collision.car?'TRAFFIC COLLISION':'GUARDRAIL HIT'
 $('report').textContent='MP '+(origin+beginS/mile).toFixed(2)+'  •  YOU '+mph+' MPH'+(collision.car?'  •  CAR '+Math.round(collision.other/.44704)+' MPH':'')
 }
 const fine=(collision?350:750)+Math.max(0,mph-55)*10
 $('citation').textContent='TICKET  •  '+(collision?(collision.car?'UNSAFE DRIVING':'FAILURE TO MAINTAIN LANE'):'BRIDGE STRIKE')+'  •  $'+fine.toLocaleString('en-US')
 $('citation').hidden=true
}
function resetTraffic(){
 collision=null;pile=null;scored=false
 for(const c of [...following,...cars]){
  if(c.wreck||c.dented)damageVehicle(c.body,{damageZones:{front:0,rear:0,left:0,right:0}})
  c.primary=false;c.zones=null;c.wreck=c.dented=false;c.body.visible=false;c.body.rotation.y=0
 }
 $('counts').textContent='';$('excuse').textContent=''

 for(const c of cars){
 const {lane,j}=c
 c.s=lane>=2?22+lane*17+j*98:lane===0?(-38+j*119):62+j*111
 c.base=[31.8,22.6,27.3,23.8][lane];c.v=c.base;c.hit=false;c.used=false;c.ramp=null;c.off=false
 c.x=lanes[c.lane];c.wait=!!c.entry;c.body.visible=false
 c.routes=ramps.filter(r=>r.exit&&r.k===(lane>1?-1:1)&&Math.random()<.46)
 }
}
function traffic(dt){
 const wrecked=mode==='crash'
 for(const c of cars){
 const south=c.lane>1,dir=south?-1:1
 if(wrecked){
  if(!pile.drivers.includes(c)&&c.body.visible){
   c.s+=dir*c.v*dt;place(c.body,c.s,c.x);if(south)c.body.rotation.y=pi;if(Math.abs(c.s-p.s)>230)c.body.visible=false
  }
  continue
 }
 if(c.wait){
 const r=c.entry,near=r.s-p.s
 if(near>(south?145:171)||near< -100||c.used)continue
 c.wait=false;c.used=true;c.ramp=r;c.s=r.s-dir*Math.min(r.span*.87,r.mp>18?56:38);c.v=6+Math.random()*3
 }
 if(c.off)continue
 if(!c.ramp&&c.lane%2){
 let exit=c.routes.find(r=>{const d=(r.s-c.s)*dir;return d>42&&d<78})
 if(exit)c.ramp=exit
 }
 const path=c.ramp,u=path?(c.s-path.s)*path.dir:0
 c.x=path?roadOffset(path,u):lanes[c.lane]
 let speed=c.base
 if(path){
 if(path.exit){
 speed=T.MathUtils.lerp(6,c.base,T.MathUtils.smoothstep(-u,0,78))
 if(u>path.span){c.body.visible=false;c.ramp=null;if(c.entry)c.off=true;else {c.s=p.s+(south?335:-69);c.v=c.base;c.x=lanes[c.lane]}continue}
 }else{
 speed=8+T.MathUtils.smoothstep(-u,26,132)*(c.base-8)
 if(u< -134)c.ramp=null
 }
 }
 let gap=Infinity,lead=0
 for(let o of cars)if(o!==c&&!o.wait&&!o.off&&(o.lane>1)===south&&Math.abs(o.x-c.x)<1.94){
 let dist=dir*(o.s-c.s)-5.3
 if(dist> -5.3&&dist<gap){gap=dist;lead=o.v}
 }
 if(!south&&Math.abs(c.x-p.x)<2.12&&c.s<p.s-rig.length-2.15){
 const back=p.s-rig.length-c.s-2.15
 if(back<gap){gap=back;lead=p.v}
 }
 if(gap<2+c.v*1.3)speed=Math.min(speed,Math.max(0,lead+(gap-2-c.v*.75)*.62))
 let braking=speed<c.v-.7
 c.v+=T.MathUtils.clamp(speed-c.v,-10*dt,(path?1.75:3)*dt)
 if(gap<1.2)c.v=Math.min(c.v,lead)
 c.s+=dir*c.v*dt
 let d=c.s-p.s
 if(!path&&(d< -105||d>485)){
 if(c.entry){c.off=true;c.body.visible=false;continue}
 c.s=d<0?p.s+330+rand()*86:p.s-79
 c.v=c.base;c.hit=false;c.ramp=null;c.x=lanes[c.lane]
 }
 c.body.visible=!!path||Math.abs(c.s-p.s)<230
 if(c.body.visible){
 const [station,lateral,sweep]=path?rampPoint(path,(c.s-path.s)*path.dir):[c.s,c.x,0]
 place(c.body,station,lateral)
 c.body.rotation.y=(south?pi:0)-(sweep?sweep*path.dir*path.k:path?Math.atan((roadOffset(path,u+.1)-c.x)*10*path.dir):0)
 animateVehicle(c.body,c.v,0,braking,0,dt)
 }
 }
}
let rigs=[0,1,2].map(truck),type=0,rig,mode,p,index,elapsed,impact,particles=[],keys={},hold={},orbit=0,points=0
// Break the trailer at the bridge lip. Released pieces live in world space
// while the chassis and the lower sidewall remnants continue down the road.
for(const o of [...rigs.map(a=>a.g),...units,...cars.map(c=>c.body),...following.map(c=>c.body)])o.traverse(m=>{
 if(m.isMesh&&!m.material.transparent&&!m.material.isMeshBasicMaterial){m.castShadow=true;m.receiveShadow=true}
})
let slide=0,beginS=0,travel=0,sideCount=0
function release(a,gate){
 const m=a.m,side=Math.sign(a.home.x)||pick([-1,1]),cargo=a.kind==='box'||a.kind==='car'
 a.released=true
 if(a.kind==='decal'){m.visible=false;return}
 if(a.kind==='wall'){
  const torn=sideCount===2||side===(p.x<0?-1:1)
  let base=rig.ribs.find(x=>x.userData.at===a.home.z&&x.userData.side===side)
  base.visible=true
  let height=torn?.4+rand()*1.16:1.79+rand()*.32
  base.scale.y=height;base.position.y=1.07+height/2;base.rotation.z=-side*(torn?.18:.045)
  m.scale.y=3.45-height;m.position.y=1.07+height+m.scale.y/2
 }
 rig.g.updateMatrixWorld(true)
 scene.attach(m)
 const speed=impact/27
 if(cargo){
 if(a.kind==='box'&&a.content===2)spill(2,elapsed)
 // Cargo clears the far face before spilling from the opened body.
 m.position.y=Math.min(m.position.y,2.46)
 a.vel=new T.Vector3(side*(1.8+rand()*3.6),1+rand()*3,-(12+rand()*13)*(.59+speed*.48))
 }else{
 a.vel=new T.Vector3(side*(1.2+rand()*3),rand()*3,1+rand()*6)
 if(a.kind==='rail'){m.scale.z=3.5;m.position.z=-gate.s+3}
 }
 a.spin=new T.Vector3(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(a.kind==='car'?3:7)
 a.bottom=a.kind==='car'?.18:a.kind==='box'?([.34,.17,.35,.25,.3][a.content]||.34):.09
 particles.push(a)
}
function shear(dt){
 const gate=gates[index],old=p.s
 slide=Math.min(1,slide+dt/2.7)
 p.s=beginS+travel*(1-(1-slide)**2)
 p.v=(p.s-old)/dt;p.yaw*=.91;p.ay*=.93
 for(let wheel of rig.tires)wheel.rotation.x-=(p.s-old)/wheel.position.y
 place(rig.g,p.s,p.x)
 for(let a of rig.parts){
 if(a.released)continue
 const cargo=a.kind==='box'||a.kind==='car'
 if(a.kind==='car'&&a.home.y<2)continue
 if(a.kind==='car'&&!a.crushed&&p.s-beginS>=a.home.z-2.1){
  crushRoof(a.m,.72+Math.min(.22,impact/170))
  a.crushed=true
 }
 let threshold=a.home.z+(cargo?5.7:0)
 if(a.kind==="panel"&&a.home.z<1)threshold=0
 if(a.kind==='roof')threshold-=.51
 if(a.kind==='decal')threshold=2
 if(p.s-beginS>=threshold)release(a,gate)
 }
}

let film
function pose(){place(rig.g,p.s,p.x);rig.g.rotation.y=-p.yaw;rig.g.rotation.z=p.ay*.009}
function reset(){
 if(mode==='replay')film.stop()
 for(const id of ['lens','playback','speed'])$(id).onclick=null
 $('timeline').oninput=null
 film=null;$('replay').hidden=true
 record(null)
 if(rig){
 for(let a of rig.parts){
 if(a.crushed){damageVehicle(a.m,{damageZones:{front:0,rear:0,left:0,right:0}});a.crushed=false}
 a.m.visible=true;a.released=false;a.done=false;if(a.m.parent!==rig.g)rig.g.add(a.m)}
 for(let m of rig.ribs)m.visible=false
 }
 slide=0
 resetTraffic()
 units.forEach(u=>u.visible=false)
 for(let a of particles){a.m.position.copy(a.home);a.m.rotation.copy(a.rot);a.m.scale.copy(a.scale);if(a.temp){a.m.removeFromParent();if(a.m.isGroup)a.m.traverse(o=>o.geometry?.dispose())}}
 particles=[];p=start(type);index=0;elapsed=0;orbit=0;keys={};hold={}
 rigs.forEach((v,i)=>v.g.visible=i===type);rig=rigs[type]
 gates.forEach(a=>{a.g.visible=true;a.passed=false})
 $('result').hidden=true;$('pauseScreen').hidden=true
}
function state(m){sceneSound(m);mode=m;document.body.dataset.mode=m}
function select(i){
 type=(i+3)%3;reset();state('menu')
 $('model').textContent=['U-FAIL','BOX EXPRESS','CAR HAULER'][type]
 $('num').textContent='0'+(type+1)+' / 03'
 $('info').textContent=['Moving truck  •  Any crash ends your run. Avoid traffic.','Mystery cargo  •  Listen for the chickens.','Six cars  •  Instant replay and video with sound.'][type]
 place(rig.g,1100);rig.g.rotation.y=0
}
function run(){reset();if(type===1){cargo=Math.floor(Math.random()*cargoNames.length);loadCargo(rig,cargo)}state('drive')}
function setupFilm(gate){
 film=recorder(scene,rig,gate,[...cars,...following].map(c=>c.body),units)
}
function roadCrash(c,gate){
 pose();impact=p.v;beginS=p.s;elapsed=0
 collision={car:c,other:c?.v||0}
 if(c){
 const delta=Math.abs(impact-c.v)
 const strength=T.MathUtils.clamp(.09+delta/25+(impact+c.v)/200,.12,1)
 const dx=c.x-p.x,d=c.s-p.s,side=d<1&&d> -rig.length+1
 c.zones={front:d< -rig.length+1?strength:0,rear:d>=1?strength:0,left:dx>0?strength*(side?1:.45):0,right:dx<=0?strength*(side?1:.45):0}
 damageVehicle(c.body,{damageZones:c.zones})
 c.contactOffset=d>=(type?4:2.35)+1.45?(type?4:2.35)+1.85:d< -rig.length-1.45?-rig.length-1.9:0
 c.primary=true;c.spin=(dx<0?-1:1)*(.035+strength*.065)
 c.v=Math.max(2,Math.min(c.v*.58+impact*.27,23))
 }
 state('crash')
 startPile(gate,0)
 film.impact(particles,impact,beginS)
}
function crash(gate){
 if(!film)setupFilm(gate)
 pose()
 gate.g.visible=true
 let scar=group(gate.g),fractures=batch(true)
 for(let k=-3;k<=3;k++){
 let x=p.x+k*.34,y=gate.height(x)
 for(let j=0;j<7;j++){
 let u=x+k*.093+rand()*.46-.23,v=y+.14+rand()*.24
 fractures.rod(0x211e1c,[x,y,2.662],[u,v,2.662],.065-j*.008,.054-j*.008,4)
 x=u;y=v
 }}
 finish(fractures,scar)
 particles.push({m:scar,done:true,temp:true,home:scar.position.clone(),rot:scar.rotation.clone(),scale:scar.scale.clone()})
 state('crash');impact=p.v;elapsed=0;let force=impact/27
 function launch(a,x,y,z){
 a.vel=new T.Vector3(x,y,z).multiplyScalar(.52+.56*force)
 a.spin=new T.Vector3(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(a.kind==='car'?3:8)
 a.bottom=a.kind==='car'?.24:a.kind==='box'?.34:Math.min(.6,a.m.scale.y*.28)
 particles.push(a)
 }
 beginS=p.s;travel=27+impact*.39;sideCount=Math.abs(p.x)<.7||impact>31?2:1
 if(!type)for(let a of rig.parts){
 let side=Math.sign(a.home.x)||pick([-1,1])
 launch(a,side*(1+rand()*3.8),2+rand()*5,rand()*6-3)
 if(a.kind==='panel'&&a.m.scale.z>3){a.m.scale.z*=.54;a.m.rotation.x+=.45}
 }
 let loss=0
 for(let m of gate.stones)if(Math.abs(m.position.x-(p.x))<1.28+force*.58){
 launch({m,home:m.position.clone(),rot:m.rotation.clone(),scale:m.scale.clone()},rand()*4-2,rand()*3,rand()*4);loss++
 }
 for(let i=0;i<105;i++){
 let h=.04+rand()*.21,m=block(gate.g,pick([gray,0x685d51,white,amber,0xb2a48e]),p.x+rand()*2-1,3.6,2.9,h,h*.7,h)
 launch({m,temp:true,home:m.position.clone(),rot:m.rotation.clone(),scale:m.scale.clone()},rand()*18-9,rand()*11,rand()*13)
 }
 startPile(gate,loss)
 film.impact(particles,impact)
}
function drive(dt){
 let a=k=>keys[k]||hold[k]||0
 move(p,((a('right')-a('left'))*(keys.shift?.24:.72)),a('up'),a('down'),dt)
 traffic(dt)
 for(let wheel of rig.tires)wheel.rotation.x-=p.v*dt/wheel.position.y
 let gate=gates[index],d=gate.s-p.s-2.5
 $('mph').textContent=Math.round(p.v/.44704);$('next').textContent=(index+1)+'/5  '+gate.name+'  ·  '+(d>305?(d/mile).toFixed(2)+' MI':Math.max(0,Math.ceil(d*3.281))+' FT')
 $('progress').textContent='15 NORTH   •   MP '+(origin+p.s/mile).toFixed(2)+'   •   CT'
 if(!film)setupFilm(gate)
 const contact=cars.find(c=>{
 if(c.lane>=2||!c.body.visible||c.wait||c.off)return false
 const z=-c.body.position.z-p.s,localX=p.x+Math.max(-rig.length,Math.min(type?4:2.35,z))*Math.sin(p.yaw)
 return z>=-rig.length-2.13&&z<=(type?4:2.35)+2.13&&Math.abs(c.body.position.x-localX)<2.08
 })
 const edge=4.66+1.5*T.MathUtils.smoothstep(nearDist(p.s),10,95)
 if(contact||p.x<=-3.13||p.x>=edge-1.32){roadCrash(contact,gate);return}
 pose();film.approach()
 if(d<=0){
 if(type||!gate.passed&&Math.random()>=.67){crash(gate);return}
 gate.passed=true
 if(d< -9.6){
 film=null;index++
 if(index===5){state('won');$('dispatch').textContent='';$('headline').textContent='YOU ACTUALLY FIT';$('report').textContent='All five stone arches cleared';$('cost').textContent='Rental deposit returned.';$('result').hidden=false}
 }}
}
function wreck(dt){
 if(elapsed<2.55&&elapsed+dt>=2.55)siren();elapsed+=dt;response()
 let h=dt*(elapsed<1.4?.32:1)
 if(collision){
 const speed=p.v
 p.v=Math.max(0,p.v-(collision.car?29:38)*h)
 p.s+=p.v*h*.42;p.yaw*=.96;p.ay*=.94
 for(const wheel of rig.tires)wheel.rotation.x-=speed*h*.42/wheel.position.y
 }else if(type)shear(h)
 traffic(h)
 for(let a of particles){
 if(a.done)continue
 let m=a.m,v=a.vel;if(!type&&a.kind==='car'&&m.position.z<.7&&v.z<0)v.z*=-.48
 if(a.kind==='car'&&Math.abs(m.position.x)>3.3&&m.position.y<1&&v.x*m.position.x>0)v.x*=-.35
 v.y-=9.81*h;m.position.addScaledVector(v,h);m.rotation.x+=a.spin.x*h;m.rotation.z+=a.spin.z*h;m.rotation.y+=a.spin.y*h
 if(m.position.y<a.bottom){
 if(a.kind==='box'||a.kind==='car')spill(a.kind==='car'?5:a.content||0,elapsed)
 m.position.y=a.bottom;v.y*=-.32;v.x*=.67;v.z*=.67;a.spin.multiplyScalar(.6)
 if(v.y<.53){a.done=true;if(a.kind==='box'&&a.content){m.rotation.z=0;m.rotation.x=0}
 if(['panel','wall','roof'].includes(a.kind)){m.rotation.x=0;m.rotation.z=m.scale.y>1.5&&m.scale.x<1?pi/2:0;m.position.y=.11;if(m.isGroup||m.geometry?.type==='PlaneGeometry'){m.rotation.set(-pi/2,0,0);m.position.y=.13}}if(a.kind==='car'){m.rotation.z=Math.round(m.rotation.z/pi)*pi;m.position.y=Math.abs(Math.round(m.rotation.z/pi))%2?.83:.06;m.rotation.x=0}}
 }}
 if(!scored){
  pile.tick(h,elapsed)
  pose();film.after(elapsed>=8.5)
  if(elapsed>=8.5){scored=true;$('replay').hidden=false;$('post').disabled=false;record({...score,points})}
 }
 if(elapsed>=5.7)$('citation').hidden=false
 if(elapsed>(type?3.25:2.65)){$('result').hidden=false;const msg=elapsed<3.5?'911 • UNITS DISPATCHED':elapsed<4.3?'POLICE RESPONDING':elapsed<4.95?'EMS RESPONDING':elapsed<8.25?'ENGINE 7 RESPONDING':'POLICE • EMS • ENGINE 7 ON SCENE';if($('dispatch').textContent!==msg)$('dispatch').textContent=msg}
}
function render(){
 for(let [i,lamp] of warnings.entries())lamp.material.color.setHex(reduced||((Math.floor(performance.now()/425)+i)%2===0)?0xffe64a:0x8b4707)

 let narrow=cam.aspect<.85,L=rig.length
 if(mode==='replay')film.camera(cam)
 else if(mode==='menu'){
 let z=-1100+L*.4,x=0,dist=(type?12:7)*Math.max(1.4,(type?1.58:1.34)/cam.aspect)
 cam.position.set(x+dist*.77,3+dist*.19,z-dist*.74);cam.lookAt(x,1.65+dist*.03,z);cam.translateX(cam.aspect>1.12?-dist*.17*cam.aspect:0)
 }else{
 place(rig.g,p.s,p.x);rig.g.rotation.y-=p.yaw;rig.g.rotation.z=p.ay*.009
 let z=-p.s,x=0,a=0
 if(mode==='crash'&&elapsed>2.6&&orbit===0){
 const back=pile.drivers.filter(c=>c.wreck).map(c=>c.s)
 const rear=Math.max(beginS-50,Math.min(beginS-(collision?27:7),...back))
 const lead=p.s+5,span=lead-rear,focus=(lead+rear)/2
 const zoom=Math.max(narrow?31:22,span*(narrow?.83:.48))
 cam.position.set((narrow?.41:.82)*zoom,zoom*(narrow?.97:.89),-focus+zoom*(narrow?.94:.45))
 cam.lookAt(0,-zoom*.14,-focus)
 gates[index].g.visible=true
 }else if(mode==='crash'&&(orbit===-1.42||orbit===.7||orbit===3)){
 const wrecks=pile.drivers.filter(c=>c.wreck)
 const opposite=wrecks.find(c=>c.dir<0)
 const target=collision&&orbit!==3?(collision.car?.s??p.s):orbit===3?opposite?.s??beginS:orbit<0?(wrecks[0]?.s??beginS-5):-(particles.find(a=>a.crushed)?.m.position.z??-(p.s-rig.length-3))
 const d=narrow?14:10
 const mx=orbit===3?-9.4:0
 cam.position.set(mx+d*.52,d*.58,-target+d*.66)
 cam.lookAt(mx,-d*.11,-target)
 gates[index].g.visible=orbit<0&&target<beginS-3
 }else if(mode==='crash'&&collision){
 const target=collision.car?.s??p.s
 const dist=narrow?19:14
 cam.position.set(-dist*.65,8,-target+dist*.7)
 cam.lookAt(p.x,.85,-target)
 }else if(mode==='crash'&&type){
 gates[index].g.visible=true
 const sign=p.x>=0?1:-1,stage=T.MathUtils.smoothstep(elapsed,.5,3.6)
 let focus=p.s-6-stage*(orbit===2?0:11),away=(narrow?30:20)+(orbit===2?0:stage*6)
 let across=sign*(orbit===2?.84:orbit<0?-.67:orbit>0?.82:(narrow?.29:.57))
 const safe=Math.max(gates[index].s+4.8,focus+away*(1-stage*1.68))
 cam.position.set(p.x+across*away,6+stage*(orbit===2?4:11),-safe)
 cam.lookAt(p.x,1.86-stage*4.5,-focus)
 }else if(mode==='crash'){
 let f=Math.min(1,elapsed/2),theta=.68*f+(orbit===2?0:orbit),d=(type?17:10)*Math.max(1,.86/cam.aspect),shake=Math.max(0,.28-elapsed*.32)
 cam.position.set(x+d*sin(theta)+shake*sin(elapsed*113),6+3*f+shake*cos(elapsed*87),z+L*.38+d*cos(theta))
 let pull=orbit===2?0:T.MathUtils.smoothstep(elapsed,3.38,7.45)
 let theta2=(narrow?.22:.69)+orbit*(narrow?.36:.61),dist=(L+23)*(narrow?1.21:1.04)
 let center=new T.Vector3(x,1.9,z+L*.22).lerp(new T.Vector3(0,-4.4,-p.s+L*.55+9),pull)
 cam.position.lerp(new T.Vector3(center.x+dist*sin(theta2),dist*.61,center.z+dist*cos(theta2)),pull)
 cam.lookAt(center)
 }else{
 let d=L+(type?10:8)*Math.max(1,.57/cam.aspect)
 cam.position.set(x+sin(a)*d+p.x*.59,type?7.6:5.45,z+cos(a)*d)
 cam.lookAt(x-sin(a)*11+p.x*.46,type?2.38:1.1,z-cos(a)*11)
 for(let gate of gates)gate.g.visible=gate.s>p.s-1
 }}
 const focusS=mode==='menu'?1100:mode==='replay'?film.station:p.s
 bendCamera(cam,focusS)
 const dynamic=[rig.g,...units,...cars.map(c=>c.body),...following.map(c=>c.body),...particles.map(a=>a.m)]
 for(const m of dynamic)if(m.visible&&m.parent===scene)bend(m)
 illuminate(cam,focusS+(mode==='drive'?17:0))
 r.render(scene,cam)
 for(const m of dynamic)if(m.parent===scene)m.matrixAutoUpdate=true
}
let exporting=false
async function makeVideo(progress){
 const originMode=mode,clip=film.movie()
 const oldResize=window.onresize
 exporting=true;window.onresize=null;mode='replay'
 try{
 r.setDrawingBufferSize(720,1280,1);cam.aspect=9/16;cam.updateProjectionMatrix()
 return await video((ctx,seconds)=>{
 clip.seek(seconds);render();ctx.drawImage(r.domElement,0,0)
 },{...score,points},$('excuse').textContent,$('citation').textContent,progress)
 }finally{
 clip.restore();mode=originMode
 if(mode==='crash')film.stop()
 window.onresize=oldResize;resize();render();exporting=false
 }
}
$('share').onclick=$('frameShare').onclick=()=>{
 if(!scored)return
 const highlight=mode==='crash'&&orbit===0
 if(mode==='replay')film.freeze()
 shareCard({...score,points},ctx=>{
 const aspect=cam.aspect,ratio=r.getPixelRatio()
 try{
 if(highlight){mode='replay';film.highlight()}
 r.setDrawingBufferSize(1080,1152,1);cam.aspect=1080/1152;cam.updateProjectionMatrix()
 render()
 ctx.drawImage(r.domElement,0,0)
 }finally{
 if(highlight){film.stop();mode='crash'}
 cam.aspect=aspect;cam.updateProjectionMatrix()
 r.setDrawingBufferSize(innerWidth,innerHeight,ratio);render()
 }
 },makeVideo)
}
$('replay').onclick=()=>{if(!scored)return;state('replay');film.start()}
$('done').onclick=()=>{film.stop();endReplay();mode='crash';document.body.dataset.mode=mode;orbit=0}
function pause(){if(mode==='replay'){film.pause();return}if(mode==='drive'){state('paused');$('pauseScreen').hidden=false;keys={};hold={}}else if(mode==='paused'){state('drive');$('pauseScreen').hidden=true}}
$('pause').onclick=$('resume').onclick=pause
$('prev').onclick=()=>select(type-1);$('nextRig').onclick=()=>select(type+1)
$('run').onclick=$('again').onclick=run
$('garage').onclick=$('quit').onclick=()=>select(type)
$('inspect').onclick=()=>{orbit=orbit===0?-1.42:orbit<0?.7:orbit===.7?2:orbit===2?3:0}
const key=e=>({a:'left',d:'right',s:'down',w:'up'}[e.key]||e.key.toLowerCase().replace('arrow',''))
onkeydown=e=>{
 if($('board').open||$('social').open)return;let k=key(e);if(e.repeat)return
 if(['left','right','down','up',' '].includes(k))e.preventDefault()
 if(mode==='replay'){if(k==='escape')$('done').click();else if(k===' '||k==='p')film.pause();else if(k==='c')$('lens').click();return}
 if(k==='escape'||k==='p')pause()
 if(mode==='menu'&&['left','right'].includes(k))select(type+(k==='right'?1:-1))
 else if((k==='enter'||k===' ')&&['menu','won','crash'].includes(mode))run()
 else if(k==='r')run()
 else keys[k]=1
}
onkeyup=e=>keys[key(e)]=0
for(let el of document.querySelectorAll('[data-key]')){
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);hold[el.dataset.key]=1}
 el.onlostpointercapture=el.onpointercancel=()=>hold[el.dataset.key]=0
}
onblur=()=>{if(mode==='drive')pause()}
select(0)
let previous="",last=performance.now(),acc=0
function frame(now){
 let dt=Math.min(.15,(now-last)/1000);last=now;acc+=dt
 while(acc>=1/120){if(mode==='drive')drive(1/120);else if(mode==='crash'&&!scored)wreck(1/120);acc-=1/120}
 if(exporting||$('social').open){requestAnimationFrame(frame);return}
 if(mode==='replay')film.advance(dt)
 if(mode==='drive')rev(p.v,p.throttle,type>0)
 const stamp=[mode,type,cam.aspect,orbit,scored,innerWidth].join('/')
 if(stamp!==previous||mode==='drive'||mode==='crash'&&!scored||mode==='replay')render()
 previous=stamp;requestAnimationFrame(frame)
}
frame(last)
