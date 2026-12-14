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
 'walker': ('968c78', .006, .98, .022, -1),
 'runner': ('918571', .019, .93, .106, 1),
 'sprinter': ('867766', .023, 1.01, .017, -1),
 'brute': ('897866', .010, 1.13, .0, 1),
 'wretch': ('c2bba7', .041, .91, .323, 1),
 'skitter': ('88675b', .039, .94, .0, 1),
 'blister': ('a59573', .008, 1.13, .0, -1),
 'reel': ('918084', .058, .98, .0, -1),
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
 # Independent facial controls, from bony asymmetry to swollen soft tissue.
 heavy=kind in ('brute','blister')
 runner=kind=='runner'
 bald_patch=kind=='sprinter'
 arch=(.003,-.003,.001,-.004,.004,-.003,.002,.005)[seed]
 skew=(.005,.011,-.004,.006,.009,-.003,-.009,.004)[seed]
 hair_tone=('42382e','2b1e19','5e5149','1c1715','302324','392826','342721','382922')[seed]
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
  # Fallen blood follows the cheek and lower lip. Add a diagonal tear
  # through one brow, then a bruised edge and the deeper stained centre.
  track=(x*side-.29+.09*sin(y*4+seed)-.035*sin(22*y+seed))
  streak=gauss(track/.083,(y-6.87)/.61)*front
  cut=gauss((side*x-.36-.43*(y-7.51)-.027*vein)/.104,(y-7.51)/.51)*front
  dusk=gauss((x-.22*side)/.36,(y-7.89)/.38)*front
  nasal=gauss((a-.081)/.066,(y-6.841)/.045)*front
  crust=gauss((x+.078*side)/.3,(y-6.394+.11*x)/.208)*front
  c=tone(c,'6f4331',clamp(.21*vein+.47*dusk+.57*crust))
  c=tone(c,'521a19',.83*cut+.94*streak+.63*scar+.73*crust)
  c=tone(c,'160e13',1.6*nasal+.85*streak**3+.77*cut**3+.43*crust+.81*eye)
  if heavy:
   c=tone(c,'201e1d',.67*stubble+.41*temple)
  line=7.00+(.72+.31*bald_patch+.21*(kind=='walker'))*smooth(.31,1.39,z)+.121*a+.053*sin(15*x+seed)+.088*sin(8*x-seed)
  if wretch or runner:line-=.17
  if bald_patch:line+=.56*smooth(.14,.5,x*side)
  if hair:
   c=tone(c,hair_tone,smooth(line-.14,line+.039,y+.07*u()))
  c=value(c,(.776+u()*.178+vein*.046)*(.63+.37*smooth(6.05,6.669,y)))
  X=.111*x*width*(1-(.146+.04*wretch)*cheek+.051*fall-.073*temple)+fall*.005*side
  Y=1.674+.107*(y-7.284)-fall*opening-.006*brow+.006*lip+.004*x*side+scar*.002
  Z=.108*(z-.31)+.027-.009*fall-.014*cheek-.009*eye+.009*brow-.008*bridge-.021*lip-.005*scar+.006*bone
  # Vary jaw angle, nose, crown and jowls without shifting the eye pivot.
  chin=gauss(x/.54,(y-6.32)/.23)*front
  X+=skew*fall-.003*bridge*side+(.008*heavy-.003*wretch)*cheek*x
  Y+=arch*brow+.007*side*x*cheek+.007*heavy*chin-.004*cut
  Z+=(.013*heavy-.006*runner)*cheek+.006*chin-.004*cut+.004*brow
  Z+=(-.014 if kind in ('walker','reel') else .005)*bridge
  if skit:Z+=.013*front*(1-smooth(6.55,7.36,y))
  # Pull the remnant lip loops back into the jaw cavity.
  Z-=.016*gauss(x/.296,(y-6.572)/.102)*front
  if kind=='blister':X+=.012*x*gauss(a-.5,(y-6.65)/.61)
  if wretch:Y+=.004*chin-.007*temple
  if bald_patch:Z-=.009*dusk
  v((X,Y,Z),c,fall,clamp(.12+scar+.57*lip+flow*.69))
  if hair and y>line-.026 and a<.74:roots.append((X,Y,Z))
 # Preserve the eyelids and lip loops on the base head.
 for tri in struct.iter_unpack('<3H',data[4+count*6:]): faces.append(tri)
 # Recessed milky irises. The catchlights are deliberately tiny.
 for s in (-1,1):
  x=s*.0315*width; y=1.673+s*.0013; z=.140
  alive=(s!=side or kind not in ('brute','blister','reel','walker')) and not wretch
  pupil='928978' if kind=='brute' else 'a8a490'
  # Deep, asymmetric eyelids; an empty socket stays dark in direct light.
  if alive:
   scale=.79 if s==side else .96
   orb((x,y,z),(.0115,.0057*scale,.005),pupil,0,.48,.025,10)
   orb((x-s*.0003,y,z+.0041),(.0033,.0035*scale,.0009),'656153',0,.68,.02,8)
   orb((x+.001,y+.0017,z+.0049),(.0008,.00075,.0004),'cfccaf',0,.8,.25,6)
  for lid in (-1,1):
   curve=[]
   for q in (-1,-.76,-.36,.04,.45,.75,1):
    u1=(1-q*q)
    curve.append((x+.014*s*q,y+.0015*q+u1*(.0047*lid-.00055),
       z+.0032-.0035*q*q-.0029*q,(.0003+.00165*u1)))
   sweep(curve,'26181b' if alive else '190f13',5,0,.16)
  # Torn cheek on one side. The opposite cheek is still intact.
  if s==side or reel or skit:
   for d in range(2+int(reel)):
    edge=.031+.004*d
    sweep([(s*(edge+.015),1.648-.007*d,.118-.007*d,.0011),
           (s*(edge+.009),1.622,.13-.004*d,.0023),
           (s*edge+skew*.38,1.604-opening*.41,.132-.003*d,.0014),
           (s*(edge-.009)+skew,1.589-opening,.136-.003*d,.0008)],
           ['502321','752928','40151b','8a6752'],5,[0,.05,.46,1],.38)
 # Cavernous mouth. An irregular lip arc recedes at its corners. The
 # interior is recessed fabric of the rig, with no reflective sphere.
 depth=.149+(.009 if skit else 0)
 half=.032+(.005 if heavy or skit else 0)
 def rim(t,low):
  centre=1.604-opening*.5
  ht=(.011+.52*opening)*(1-.27*t*t)
  return (t*half+skew*low,centre+(1-2*low)*ht-.0022*t*side,
    depth-.013*t*t-.003*low)
 prev=None
 for k in range(7):
  f=k/6
  row=[]
  for i in range(-6,7):
   t=i/6
   x,y,z=rim(t,f)
   col=tone('301318','090508',(1-t*t)*sin(f*pi)*1.9)
   row.append(v((x,y,z-.003-.005*(1-t*t)*sin(f*pi)),col,f,.06))
  if prev:
   for l in range(12):faces.append((prev[l],row[l],row[l+1],prev[l+1]))
  prev=row
 for low in (0,1):
  sign=1 if low else -1
  row=[(*rim(i/6,low),.0033+.0015*u()) for i in range(-6,7)]
  sweep(row,'4f191d',6,low,.32)
  for i in range(-4,5):
   if (i+seed+low*2)%7==0 or (i==side*4 and kind=='walker'):continue
   x,y,z=rim(i*.196,low)
   h=(.004+.005*u())*(1+.63*skit+.29*wretch)*(1.46 if abs(i)==3 else 1.)
   r=.0021+.0011*u()
   slant=(u()-.5)*.003
   sweep([(x,y-.002*sign,z-.002,r),(x,y+.002*sign,z+.002,r*1.13),
           (x+slant,y+sign*h,z+.002,.00045 if abs(i)==3 else r*.72)],
         ['653124','95806a','b8a480'],5,low,.33)
 if opening>.017:
  # Slivers of saliva and the torn underside of the lip.
  for i in range(3):
   t=side*(.39+u()*.52) if i<2 else -.8*side
   path=[]
   for k in range(4):
    x,y,z=rim(t,k/3)
    path.append((x+.001*sin(k),y,z+.001,.00046 if k in (1,2) else .0011))
   sweep(path,['643837','835e51','705349','531f20'],4,[0,.29,.68,1],.75)
 if kind in ('walker','sprinter','runner','brute'):
  x,y,z=rim(-.52,1)
  sweep([(x,y,z,.0023),(x+.004,y-.016,z-.002,.0026),(x+.004,y-.039,z-.006,.0011),
         (x+.005,y-.042,z-.007,.0002)],'421419',5,1,.65)
 if reel:
  for s in (-1,1):
   for k in range(3):
    a=.04+.008*k
    sweep([(s*(a+.008),1.64,.106,.008),(s*(a+.006),1.598,.131,.007),
           (s*(a+.005),1.534-.012*k,.15,.005),(s*(a-.01),1.522-.011*k,.183,.003),
           (s*(a-.023),1.536-.011*k,.209-.008*k,.0005)],
           ['4a2526','5b2324','72403c','927658','bca078'],7,[0,.34,.82,1,1],.69)
 if kind=='blister':
  for k in range(16):
   x=-.062+u()*.026;y=1.65+u()*.099;z=.102+u()*.018
   r=.006+.018*u()
   orb((x,y,z),(r,r*1.2,r*.88),tone('5b3429','ab854f',u()),0,.79,n=8)
 if hair:
  rng.shuffle(roots)
  # Interleaved clumps follow the skull rather than shooting straight out
  # of the scalp. Plaster a few wet strands to one side of the face.
  if wretch or runner:
   for m in range(69 if wretch else 54):
    a=(m+.33*u())*2*pi/(69 if wretch else 54)
    front=cos(a)
    lift=.004+.014*u()
    span=(.63+.54*u())*hair*(1-.58*max(0,front)**10)
    q=.0022+.0047*u()
    if wretch and front>.45 and sin(a)>0 and m%4:continue
    if runner:
     span*=.72
     q*=1.21
     lift*=.72
    rake=(u()-.5)*.84
    root_angle=.09+.25*u()
    path=[]
    for k in range(9):
     b=min(1.48,root_angle+k*.334)
     f=max(0,k-4)/4
     curl=.17*sin(k*.76+.37*m)+rake*f
     rad=sin(b)
     x=(.083*width+lift)*rad*sin(a+curl)-.015*cos(b)+.008*f*f+.007*sin(3*f+m)
     y=1.697+(.108+lift)*cos(b)-f*span
     z=.046+(.111+lift)*rad*cos(a+curl)+.014*max(0,front)**2-.026*f
     if runner:
      z-=.038*sin(f*pi/2)+.017*max(0,front)
      y+=.012*max(0,front)**4-.009*cos(b)
      x+=.027*sin(b)*max(0,front)**2
     path.append((x,y,z,q*(.64+.37*sin(b))*(1-.98*f**2)))
    sweep(path,tone('130f10',hair_tone,u()),4,0,.29)
  for x,y,z in roots[:49 if wretch else 57]:
   f=hair*(.28+.54*u()); cc=tone('1d1816',hair_tone,u()); d=.0015+u()*.0015
   sweep([(x,y,z,d),(x*1.04,y+.003,z-.004,d*1.32),
          (x*1.08,y-f*.36,z-.009,.0014),(x*1.11,y-f*.77,z-.016,.00035)],cc,3,0,.18)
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
  moisture=nodes.new('ShaderNodeAttribute');moisture.attribute_name='wet';moisture.location=(-790,-365)
  gloss=nodes.new('ShaderNodeMapRange');gloss.location=(-426,-356)
  gloss.inputs['To Min'].default_value=.87;gloss.inputs['To Max'].default_value=.36
  passage.new(moisture.outputs['Fac'],gloss.inputs['Value'])
  passage.new(gloss.outputs['Result'],shader.inputs['Roughness'])
  shader.inputs['Specular IOR Level'].default_value=.23
 mesh.materials.append(mat)
 skull=obj.vertex_groups.new(name='head');jaw=obj.vertex_groups.new(name='jaw')
 for i,a in enumerate(weights):
  if a<1:skull.add([i],1.-a,'REPLACE')
  if a>0:jaw.add([i],a,'REPLACE')
 mod=obj.modifiers.new('Jaw and neck','ARMATURE');mod.object=armature
 return obj
