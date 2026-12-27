import * as T from 'three'
import {X,Z,angle} from './course.js'
import {elevation,pitch} from './terrain.js'
// Dynamic objects retain local road coordinates for replay and collisions.
// Bend just their render matrices around the centreline.
const angles=new T.Euler(0,0,0,'YXZ'),q=new T.Quaternion(),pos=new T.Vector3()
const orientation=s=>q.setFromEuler(angles.set(pitch(s),angle(s),0))

// Menu, chase, incident and replay lenses all start in a local flat frame.
// Tilt both the eye and its view about the same point on the graded road.
export function bendCamera(cam,s){
 const turn=orientation(s)
 cam.position.z+=s
 cam.position.applyQuaternion(turn).add(pos.set(X(s),elevation(s),Z(s)))
 cam.quaternion.premultiply(turn)
}
export function bend(o){
 const {x,y,z}=o.position,s=-z
 pos.set(X(s,x),elevation(s)+y,Z(s,x));orientation(s).multiply(o.quaternion)
 o.matrixAutoUpdate=false;o.matrix.compose(pos,q,o.scale);o.matrixWorldNeedsUpdate=true
}
export function lighting(scene,r,sun){
 const sky=new T.Mesh(new T.SphereGeometry(420,32,16),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;void main(){
 vec3 v=normalize(d);float f=pow(max(0.,v.y),.49);
 float h=max(0.,dot(v,normalize(vec3(-.58,.33,-.8))));
 vec3 c=mix(vec3(1.,.83,.64),vec3(.055,.34,.76),f)+vec3(1.,.77,.42)*(.33*pow(h,13.)+1.9*pow(h,700.));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}))
 sky.renderOrder=-5;scene.add(sky)
 scene.fog.density=.0058
 sun.castShadow=true;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
 sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-39,right:39,top:39,bottom:-39,near:1,far:155})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00035;sun.shadow.normalBias=.05
 scene.add(sun.target)
 return (cam,s)=>{
 sky.position.copy(cam.position)
 sun.target.position.set(X(s),elevation(s),Z(s));sun.position.copy(sun.target.position).add(new T.Vector3(-43,61,-32))
 }
}
let grain
export function texture(root){
 if(!grain){
 const size=256,data=new Uint8Array(size*size*4)
 let v=1419
 for(let i=0;i<data.length;i+=4){
 v=v*16807%2147483647
 const a=183+Math.floor(v/2147483647*72)
 data.set([a,a,a,255],i)
 }
 grain=new T.DataTexture(data,size,size);grain.wrapS=grain.wrapT=T.RepeatWrapping
 grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.anisotropy=4;grain.needsUpdate=true
 }
 root.traverse(m=>{
 if(!m.isMesh||m.name!=='trim')return
 m.receiveShadow=true
 const g=m.geometry,p=g.attributes.position,uv=[]
 for(let i=0;i<p.count;i++)uv.push((p.getX(i)+p.getY(i)*.43)/6,(p.getZ(i)+p.getY(i))/6)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 m.material.map=grain;m.material.roughness=.91;m.material.metalness=.035
 })
}
