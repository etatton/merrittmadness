# blender -b -t 2 -P art/models.py
import bpy,bmesh,json,random,math
from mathutils import Vector,Matrix
from math import cos,sin,pi
from pathlib import Path
random.seed(214)
bpy.ops.wm.read_factory_settings(use_empty=True)
out={}
def begin():
 global coords,faces,colors
 coords=[];faces=[];colors=[]
def emit(b,color):
 bmesh.ops.triangulate(b,faces=list(b.faces))
 b.verts.index_update();n=len(coords)//3
 for v in b.verts:coords.extend(round(a*1000) for a in v.co)
 for f in b.faces:
  faces.extend(n+v.index for v in f.verts)
  colors.append(color)
 b.free()
def save(name):
 out[name]=[coords,faces,colors]
 print(name,len(colors),'triangles')
def box(c,x,y,z,w,h,d,r=0,lean=0):
 b=bmesh.new();bmesh.ops.create_cube(b,size=1)
 for v in b.verts:v.co=Vector((v.co.x*w,v.co.y*h,v.co.z*d))
 if r:bmesh.ops.bevel(b,geom=list(b.edges),offset=r,segments=3,affect='EDGES')
 for v in b.verts:v.co+=Vector((x,y,z+v.co.y*lean))
 emit(b,c)
def rod(c,a,z,r,r2=None,n=10):
 b=bmesh.new();v=Vector(z)-Vector(a)
 bmesh.ops.create_cone(b,cap_ends=True,segments=n,radius1=r,radius2=r if r2==None else r2,depth=v.length,matrix=Matrix.Translation(Vector(a)+v*.5)@v.to_track_quat('Z','Y').to_matrix().to_4x4())
 emit(b,c)
P=-1;chrome=0xc5d2d6;glass=0x1f3846;rubber=0x151a20;bright=0xffe2ad
for semi in [0,1]:
 begin()
 l=4 if semi else 2.35
 box(P,0,1.51,-1.03,2.34,1.59,1.94,.16)
 box(P,0,1.28,-l/2,2.02,.81,l,.18,.08)
 box(P,0,2.37,-.99,2.31,1.02,1.92,.11,.26)
 box(glass,0,2.40,-1.17,2.334,.72,1.65,.075,.26)
 box(0x426479,0,2.47,-2.007,2.10,.49,.026,.01,.26)
 box(P,0,2.88,-.95,2.39,.22,2.04,.09)
 box(chrome,0,.62,-l,2.45,.36,.27,.063)
 box(rubber,0,1.23,-l,1.39,.99,.14,.055)
 for j in range(15):box(chrome,(j-7)*.087,1.22,-l-.08,.034,.83,.04)
 box(chrome,0,1.25,-l-.124,1.31,.048,.044)
 box(P,0,1.28,-l-.16,.23,.12,.045,.018)
 for j in range(-2,3):box(0xfaa825,j*.39,2.99,-1.7,.13,.086,.25,.03)
 for k in [-1,1]:
  box(P,1.161*k,2.39,-1.9,.095,.84,.13,.03,.26)
  box(P,1.17*k,2.38,-.51,.065,.83,.093,.02)
  box(chrome,1.169*k,1.86,-.63,.065,.061,.32,.016)
  box(P,k*1.016,1.21,-l+.79,.52,.5,1.57,.14)
  box(chrome,k*.965,1.21,-l-.031,.45,.28,.085,.036)
  box(bright,k*.96,1.22,-l-.078,.35,.19,.024)
  box(0xff9324,k*1.19,1.21,-l+.16,.071,.16,.17)
  for y in [2.04,2.55]:rod(chrome,(1.07*k,y,-1.65),(1.43*k,y,-1.73),.025)
  box(rubber,1.44*k,2.29,-1.73,.19,.58,.16,.055)
  box(chrome,1.44*k,2.29,-1.64,.16,.52,.035,.015)
  for y in [.55,.8]:box(chrome,k*1.16,y,-1.05,.37,.08,1.37,.024)
  if semi:
   rod(chrome,(1.13*k,.74,-1.95),(1.13*k,.74,-.24),.253,n=20)
   for z in [-1.72,-.52]:rod(0x4c5357,(1.13*k,.74,z),(1.13*k,.74,z+.08),.263,n=20)
   rod(chrome,(1.22*k,1.07,-.19),(1.22*k,3.37,-.19),.091,n=16)
   rod(rubber,(1.22*k,3.37,-.19),(1.22*k,3.39,-.19),.074)
 save('tractor' if semi else 'van')
begin()
rod(rubber,(-.14,0,0),(.14,0,0),.52,n=32)
for x in [-.09,0,.09]:rod(0x282a2c,(x-.033,0,0),(x+.033,0,0),.527,n=32)
rod(chrome,(.14,0,0),(.173,0,0),.336,n=32)
rod(0x87929b,(.17,0,0),(.18,0,0),.28,n=24)
rod(chrome,(.18,0,0),(.235,0,0),.115,n=20)
for i in range(10):
 a=i*pi/5
 for c,r,w in [(rubber,.24,.042),(chrome,.15,.021)]:rod(c,(.18,cos(a)*r,sin(a)*r),(.198,cos(a)*r,sin(a)*r),w,n=7)
save('wheel')
for t in range(2):
 begin()
 rod(0x4d3928,(0,0,0),(.02,.89,0),.026,.009,6)
 for i in range(12):
  a=i*2.4;h=.39+i*.048;u=(1-i/16)*random.uniform(.22,.34)
  q=Vector((u*cos(a),h,u*sin(a)))
  rod(0x55432d,(0,h*.54,0),q,.014,.005,5)
  for j in range(2):
   b=bmesh.new();bmesh.ops.create_icosphere(b,subdivisions=1,radius=1)
   for v in b.verts:
    v.co*=random.uniform(.78,1.19)
    v.co=Vector((v.co.x*.181,v.co.y*.19,v.co.z*.18))+q*(1-j*.22)+Vector((0,j*.041,0))
   emit(b,-random.randint(2,6))
 save('oak'+str(t))
Path('src/models.json').write_text(json.dumps(out,separators=(',',':')))
