import * as T from 'three'
import assets from './models.json'
const cache=new Map
export function model(name,paint=0xffffff){
 let key=name+paint
 if(cache.has(key))return cache.get(key)
 const [v,f,c]=assets[name],g=new T.BufferGeometry(),pos=[],colors=[]
 const shade=new T.Color()
 for(let i=0;i<f.length;i++){
 let j=f[i]*3,n=c[Math.floor(i/3)]
 pos.push(v[j]/1000,v[j+1]/1000,v[j+2]/1000)
 shade.setHex(n<0?paint:n)
 if(n<-1)shade.multiplyScalar((.53+(-n-2)*.135)*(.68+v[j+1]/2250))
 colors.push(shade.r,shade.g,shade.b)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.computeVertexNormals();cache.set(key,g);return g
}
export const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.22,side:T.DoubleSide})
