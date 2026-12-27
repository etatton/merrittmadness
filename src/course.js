// CTDOT Landscape Master Plan LU-2 / SV-2. Historic MP references and
// approximate crossing coordinates are documented in README.md.
export const mile=1609.344, origin=17.41
export const crossings=[
 ['WEST ROCKS RD',18.08,41.1455,-73.4174,722],
 ['EAST ROCKS RD',18.48,41.1490,-73.4113,723],
 ['GRUMMAN AVE',18.97,41.1532,-73.4039,724],
 ['NEWTOWN TPKE',20.24,41.1634,-73.3834,726],
 ['N CLINTON AVE',21.30,41.1634,-73.3633,729]
].map(([name,mp,lat,lon,id])=>({name,mp,lat,lon,id,s:(mp-origin)*mile}))
export const below=[
 ['METRO-NORTH',17.46,0,0,720,19],['NORWALK RIVER',17.51,0,0,721,21],['MAIN AVE',17.58,0,0,530,20],['BROOK',19.45,0,0,3218,9],
 ['CHESTNUT HILL RD',19.57,41.1585,-73.3947,725,32],
 ['WILTON RD',20.65,41.1638,-73.3758,727,32],
 ['SAUGATUCK RIVER',21.095,41.1635,-73.3672,728,80]
].map(([name,mp,lat,lon,id,width])=>({name,mp,lat,lon,id,width,s:(mp-origin)*mile}))
// Approximate heading profile in degrees east of north. Smooth each
// transition, then integrate at metre stations so mileage never stretches.
const profile=[[17.3,72],[17.54,78],[17.72,76],[18.02,51],[18.26,56],[18.6,48],[18.85,56],[19.16,49],[19.44,54],[19.7,51],[20.04,65],[20.32,78],[20.53,94],[20.81,94],[21.07,86],[21.34,93],[21.65,88]]
const xx=[],zz=[],aa=[]
let x=0,z=0,j=1
for(let s=-300;s<=7100;s++){
 const m=origin+s/mile
 while(profile[j]&&m>profile[j][0])j++
 const [a,u]=profile[j-1], [b,v]=profile[j]||[m+1,u]
 const f=Math.max(0,(m-a)/(b-a)),yaw=(65-u-(v-u)*f*f*(3-2*f))*Math.PI/180
 aa.push(yaw);xx.push(x);zz.push(z)
 x-=Math.sin(yaw);z-=Math.cos(yaw)
}
function at(path,s){
 const t=Math.max(0,Math.min(path.length-1.001,s+300)),i=Math.floor(t)
 return path[i]+(path[i+1]-path[i])*(t-i)
}
export const angle=s=>at(aa,s),curvature=s=>(angle(s-2)-angle(s+2))/4
export const X=(s,x=0)=>at(xx,s)+x*Math.cos(angle(s)),Z=(s,x=0)=>at(zz,s)-x*Math.sin(angle(s))
