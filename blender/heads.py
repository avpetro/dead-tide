"""Weathered heads sculpted on Dead Tide's existing CC0 MakeHuman base.

The living landmarks survive the infection. Collapse the orbital fat and
temples, uncover the teeth, weight the dropped mandible and pull fissures
along the masseters. Measurements here are metres, with Y up and Z forward.
"""
from pathlib import Path
import bpy, struct, math, random
from math import sin,cos,exp,pi
from mathutils import Vector

BASE = Path(__file__).resolve().parents[1]/'assets/textures/head.bin'
# Skin, mandible separation, zygomatic width, visible hair length, wound side
LOOKS = {
 'walker': ('968c78', .021, 1.00, .018, -1),
 'runner': ('918571', .028, .95, .060, 1),
 'sprinter': ('867766', .031, 1.01, .0, -1),
 'brute': ('897866', .024, 1.10, .0, 1),
 'wretch': ('c2bba7', .056, .93, .37, 1),
 'skitter': ('88675b', .039, .94, .0, 1),
 'blister': ('a59573', .027, 1.12, .0, -1),
 'reel': ('918084', .067, .98, .016, -1),
}
def clamp(v): return min(1.,max(0.,v))
def smooth(a,b,x):
 t=clamp((x-a)/(b-a))
 return t*t*(3-2*t)
def rgb(v):
 return tuple(int(v[i:i+2],16)/255 for i in (0,2,4)) if isinstance(v,str) else v
def tone(a,b,k):
 return tuple(u+(v-u)*clamp(k) for u,v in zip(rgb(a),rgb(b)))
def value(a,k): return tuple(clamp(v*k) for v in rgb(a))
def gauss(x,y):return exp(-x*x-y*y)

def add_head(kind,armature,offset=(0,0,0)):
 base,opening,width,hair,side=LOOKS[kind]
 wretch=kind=='wretch'; reel=kind=='reel'; skit=kind=='skitter'
 seed=list(LOOKS).index(kind)
 rng=random.Random(73646+seed)
 u=rng.random
 coords=[];colors=[];weights=[];faces=[];wet=[];shine=[]
 def v(p,col,j=0,moist=0.,glow=0.):
  x,y,z=p
  coords.append((x,-z,y));colors.append(rgb(col));weights.append(j);wet.append(moist);shine.append(glow)
  return len(coords)-1
 def sweep(path,pigment,N=6,j=0,moist=.15):
  # parallel transported rings for tendons, gums and rooted ribbons of hair
  normal=Vector((1,0,0))
  first=len(coords)
  for k,(*p,r) in enumerate(path):
   p=Vector(p)
   along=(Vector(path[min(k+1,len(path)-1)][:3])-Vector(path[max(k-1,0)][:3])).normalized()
   normal=normal-along*along.dot(normal)
   if normal.length<.0001: normal=along.orthogonal()
   normal.normalize()
   ortho=along.cross(normal)
   b=len(coords)
   for i in range(N):
    t=2*pi*i/N
    tint=pigment[k] if isinstance(pigment,list) else pigment
    v(p+r*(normal*cos(t)+ortho*sin(t)),value(tint,.87+.17*u()),j[k] if isinstance(j,list) else j,moist)
    if k:
     a=b+i; d=b+(i+1)%N
     faces.append((a-N,d-N,d,a))
  faces.append(tuple(range(first+N-1,first-1,-1)));faces.append(tuple(range(b,b+N)))
 def orb(center,scale,col,j=0,moist=.55,glow=0,n=12):
  x,y,z=center;rx,ry,rz=scale
  h=n//2
  for k in range(h+1):
   a=(k/h-.5)*pi
   b=len(coords)
   for i in range(n):
    t=2*pi*i/n
    v((x+rx*sin(t)*cos(a),y+ry*sin(a),z+rz*cos(t)*cos(a)),value(col,.86+.18*k/h),j,moist,glow)
    if k:
     r=b+i;s=b+(i+1)%n
     faces.append((r-n,s-n,s,r))
 data=BASE.read_bytes()
 count=struct.unpack_from('<I',data)[0]
 roots=[]
 for xx,yy,zz in struct.iter_unpack('<3h',data[4:4+6*count]):
  x,y,z=xx*.001,yy*.001,zz*.001
  a=abs(x); front=smooth(.47,1.19,z)
  eye=gauss((a-.306)/.228,(y-7.269-.061*x)/.165)*front
  brow=gauss((a-.307)/.33,(y-7.438-.19*a)/.11)*front
  cheek=gauss((a-.504)/.225,(y-6.728)/.26)*front
  bridge=gauss(x/.141,(y-6.94)/.148)*front
  lip=gauss((x+.018)/.314,(y-6.599-.105*x)/.167)*front
  temple=gauss((a-.68)/.136,(y-7.33)/.389)
  fall=smooth(6.678,6.551,y-.061*x*side)*smooth(.12,1.30,z)
  vein=sin(29*x+2.1*cos(14*y)+seed)+sin(67*y+8*x)+.68*cos(81*x+91*y)
  scar=gauss((side*x-.414-.062*sin(9*y+seed)+.024*vein)/.127,(y-6.90+.15*a)/.37)*front
  scar2=gauss((x+side*.391+.07*sin(11*y+seed))/.043,(y-7.64+.35*x)/.347)*front
  flow=gauss((a-.289+.025*sin(y*13))/.037,(y-6.94)/.49)*front
  mouth=smooth(6.814,6.57,y)*front*gauss(a/.39,(y-6.5)/.39)
  dead=gauss((a-.31)/.34,(y-7.21)/.272)*front
  stubble=smooth(6.63,6.31,y)*smooth(.69,1.35,z)
  bone=gauss((a-.471)/.138,(y-7.063)/.083)*front
  c=tone(base,'6c5050',dead*.83+.59*temple+.42*cheek+.28*stubble)
  c=tone(c,'d4c5aa',.43*bone+.24*brow)
  c=tone(c,'1a121b',eye*1.72+temple*.4+.69*cheek+.41*dead+.54*bridge+.59*lip)
  c=tone(c,'651920',scar*1.56+scar2+flow*.67+mouth*1.45)
  c=tone(c,'210f12',.92*scar+.37*scar2+.69*mouth+lip*1.7)
  c=tone(c,'948879',.13*max(0,vein))
  if wretch: c=tone(c,'211c24',dead*.42+.21*lip)
  line=7.04+(.75 if kind!='reel' else 1.21)*smooth(.38,1.41,z)+.166*a+.047*sin(15*x+seed)
  if hair:
   c=tone(c,'251e1c',smooth(line-.10,line+.026,y+.075*u()))
  c=value(c,(.776+u()*.178+vein*.046)*(.63+.37*smooth(6.05,6.669,y)))
  X=.111*x*width*(1-(.146+.04*wretch)*cheek+.051*fall-.073*temple)+fall*.005*side
  Y=1.674+.107*(y-7.284)-fall*opening-.006*brow+.006*lip+.004*x*side+scar*.002
  Z=.108*(z-.31)+.027-.009*fall-.014*cheek-.009*eye+.009*brow-.008*bridge-.021*lip-.005*scar+.006*bone
  if skit:Z+=.013*front*(1-smooth(6.55,7.36,y))
  v((X,Y,Z),c,fall,clamp(.12+scar+.57*lip+flow*.69))
  if hair and y>line-.062 and a<.767 and (z<.91 or y>7.82):roots.append((X,Y,Z))
 # Preserve the eyelids and lip loops on the base head.
 for tri in struct.iter_unpack('<3H',data[4+count*6:]): faces.append(tri)
 # Recessed milky irises. The catchlights are deliberately tiny.
 for s in (-1,1):
  x=s*.033*width; y=1.673+s*.0013; z=.140
  alive=(s!=side or kind not in ('brute','blister','reel','walker')) and not wretch
  orb((x,y,z-.003),(.019,.0115,.009),'20151a')
  if alive:
   orb((x,y,z+.001),(.0124,.0065,.007),('c7bda0' if s==1 else 'a7a896'),0,.77,.09)
   orb((x+s*.00075,y,z+.0072),(.004,.004,.0016),'868b78',0,.79,.06,8)
   orb((x+.001,y+.0013,z+.0087),(.0013,.0013,.00065),'eeeecc',0,.9,.7,6)
  if wretch:
   sweep([(x*.43,y-.002,z,.003),(x,y-.002,z+.006,.0031),(x*1.54,y+.003,z-.003,.001)],'0c0808')
  # Exposed cheek strands and rents in the skin.
  for d in range(3 if s==side else 1):
   edge=.035+.005*d
   sweep([(s*(edge+.021),1.655-.003*d,.104-.006*d,.0023),
          (s*(edge+.011),1.627,.128-.005*d,.0036),
          (s*edge,1.609-opening*.36,.137-.004*d,.0019),
          (s*(edge-.007),1.588-opening,.136-.005*d,.0012)],
          ['492625','84312d','481820','a68b73'],5,[0,.05,.46,1],.65)
  orb((.0074*s,1.633,.158 if not skit else .167),(.0052,.0038,.0029),'261413',n=8)
 # Mouth interior, cracked gums and each incisor articulate with the jaw.
 depth=.15+(.009 if skit else 0)
 orb((0,1.605-opening*.47,depth-.012),(.037,.012+opening*.59,.015),'160c12',.48,.78,n=14)
 for low in (0,1):
  row=1.616 if not low else 1.594-opening
  sweep([(i*.007,row-.001*(i*side),depth-.00083*i*i-.004*low,.0056+.001*u()) for i in range(-5,6)],'601e23',6,low,.64)
  for i in range(-4,5):
   if (i+seed+low*2)%8==0:continue
   x=.0068*i+.0016*low
   y=row-.001*i*side;z=depth-.00086*i*i+.004-.004*low
   sign=1 if low else -1
   h=(.006+.005*u())*(1+.52*skit+.3*wretch)*(1.44 if abs(i)==3 else 1.)
   sweep([(x,y-.003*sign,z-.003,.0028),(x+.0006,y+.002*sign,z,.0036),(x+.001*side,y+sign*h,z+.001,.0006 if abs(i)==3 else .0024)],
        ['744139','b3a081','d5c29e'],5,low,.53)
 if reel:
  for s in (-1,1):
   for k in range(3):
    a=.04+.008*k
    sweep([(s*(a+.008),1.64,.106,.008),(s*(a+.006),1.598,.131,.007),
           (s*(a+.005),1.534-.012*k,.15,.005),(s*(a-.01),1.522-.011*k,.183,.003),
           (s*(a-.023),1.536-.011*k,.209-.008*k,.0005)],
           ['5a2728','6d2528','96565a','a18071','d2c3a5'],7,[0,.34,.82,1,1],.69)
 if kind=='blister':
  for k in range(16):
   x=-.062+u()*.026;y=1.65+u()*.099;z=.102+u()*.018
   r=.006+.018*u()
   orb((x,y,z),(r,r*1.2,r*.88),tone('5b3429','ab854f',u()),0,.79,n=8)
 if hair:
  rng.shuffle(roots)
  for x,y,z in roots[:150 if wretch else 75]:
   s=1 if x>=0 else -1
   f=hair*(.36+.61*u()); cc=tone('191518','453228',u()); d=.0016+u()*.001
   if wretch and y>1.734:
    goal=s*(.096+.022*u());z2=z-.05+.045*u()
    sweep([(x,y,z,d),(x*.75+.25*goal,y+.012,z-.001,.003),(goal,1.735,z2,d*1.4),
     (goal+s*.004,1.63,z2-.022,.0023),(goal*.83,1.659-f*.69,z2-.024,.0015),
     (goal+s*.006,1.665-f,z2+.006,.00018)],cc,4,0,.51)
   else:
    sweep([(x,y,z,d),(x*1.06,y+.005,z-.006,d*1.2),(x*1.1,y-f*.38,z-.014,.0013),(x*1.17,y-f*.74,z-.05,.0002)],cc,3,0,.23)
 mesh=bpy.data.meshes.new(kind+' • orbital and mandible study')
 mesh.from_pydata(coords,[],faces)
 mesh.update()
 obj=bpy.data.objects.new(kind+' • face',mesh)
 armature.users_collection[0].objects.link(obj)
 obj['dt_model']=kind;obj['dt_origin']=tuple(offset);obj.location=offset
 face=mesh.color_attributes.new('Color','FLOAT_COLOR','POINT')
 face.data.foreach_set('color_srgb',[c for col in colors for c in (*col,1.)])
 for name,vals in [('wet',wet),('glow',shine)]:
  layer=mesh.attributes.new(name,'FLOAT','POINT');layer.data.foreach_set('value',vals)
 for f in mesh.polygons:f.use_smooth=True
 mat=bpy.data.materials.get('Dermis | pigments')
 if not mat:
  mat=bpy.data.materials.new('Dermis | pigments');mat.use_nodes=True
  nodes=mat.node_tree.nodes;passage=mat.node_tree.links;shader=nodes.get('Principled BSDF')
  paint=nodes.new('ShaderNodeVertexColor');paint.layer_name='Color';paint.location=(-590,280)
  passage.new(paint.outputs['Color'],shader.inputs['Base Color'])
  tex=nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=105;tex.inputs['Detail'].default_value=3.4;tex.location=(-615,-50)
  bump=nodes.new('ShaderNodeBump');bump.inputs['Distance'].default_value=.00055;bump.inputs['Strength'].default_value=.42;bump.location=(-270,-85)
  passage.new(tex.outputs['Fac'],bump.inputs['Height']);passage.new(bump.outputs['Normal'],shader.inputs['Normal'])
  shader.inputs['Roughness'].default_value=.53
 mesh.materials.append(mat)
 skull=obj.vertex_groups.new(name='head');jaw=obj.vertex_groups.new(name='jaw')
 for i,a in enumerate(weights):
  if a<1:skull.add([i],1.-a,'REPLACE')
  if a>0:jaw.add([i],a,'REPLACE')
 mod=obj.modifiers.new('Jaw and neck','ARMATURE');mod.object=armature
 return obj
