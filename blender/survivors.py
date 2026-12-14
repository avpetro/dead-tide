"""Build the Dead Tide coast rescue player and shared skinning rig.

blender --background --factory-startup --python-exit-code 1 -P blender/survivors.py

Source dimensions are millimetres, measured up from the sole.
The rig uses the same parent chains and pivots as src/tide/actors.js.
"""
from pathlib import Path
from math import sin, cos, pi, copysign, exp
import random

import bpy
from mathutils import Vector, Euler
import numpy as np

HERE = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'DEAD TIDE  |  Search and rescue'
scene.unit_settings.system = 'METRIC'
rand = random.Random(871044)
rng = rand.uniform
both = (-1,1)
tau = pi * 2
rig = {}

def pivot(name, parent, point, tip):
    rig[name] = (parent,point,tip)

pivot('hip',None,(0,940,0),(0,1015,0))
pivot('boxers','hip',(0,895,-23),(0,815,-23))
for s in both:
    thigh, shin, boot = (n+str(s) for n in ('thigh','shin','boot'))
    x=s*102
    pivot(thigh,'hip',(x,940,0),(x,520,0))
    pivot(shin,thigh,(x,520,0),(x,100,0))
    pivot(boot,shin,(x,100,0),(x,40,155))
pivot('chest','hip',(0,1015,0),(0,1510,0))
for s in both:
    upper,lower,palm,fingers,bird = (n+str(s) for n in ('upper','lower','palm','fingers','bird'))
    x=s*233
    pivot(upper,'chest',(x,1445,0),(x,1135,0))
    pivot(lower,upper,(x,1135,0),(x,861,0))
    pivot(palm,lower,(x,861,0),(x,776,0))
    pivot(fingers,palm,(x,776,0),(x,684,0))
    pivot(bird,palm,(x,776,0),(x,691,16))
pivot('light','chest',(112,1345,210),(112,1345,310))
pivot('head','chest',(0,1585,3),(0,1770,3))

def to_blender(v):
    return (v[0]*.001,-v[2]*.001,v[1]*.001)

def collection(label):
    c=bpy.data.collections.new(label)
    scene.collection.children.link(c)
    return c

crew=collection('01  /  Coastguard')
pose=collection('02  /  Controls')
stage=collection('03  /  Studio')
arm=bpy.data.armatures.new('Survivor · bind pose')
skeleton=bpy.data.objects.new('Coastguard · rig',arm)
pose.objects.link(skeleton)
bpy.context.view_layer.objects.active=skeleton
skeleton.show_in_front=False
arm.display_type='STICK'
bpy.ops.object.mode_set(mode='EDIT')
for name,(parent,p,tip) in rig.items():
    b=arm.edit_bones.new(name)
    b.head=to_blender(p)
    b.tail=to_blender(tip)
    if parent:b.parent=arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
skeleton.hide_render=True

def srgb(hex_code):
    return Vector([((v/255+.055)/1.055)**2.4 if v>10 else v/3294.6 for v in bytes.fromhex(hex_code)])

# Surface, crew finish slot, perceptual roughness, metallic
palette={
    'field': ('6f786e',1,.78,0), 'combat': ('505751',2,.84,0),
    'plate': ('353f3e',3,.73,.03), 'webbing': ('49463d',4,.9,0),
    'steel': ('878578',5,.45,.63), 'seal': ('272e30',6,.62,.02),
    'rubber': ('1d2224',0,.77,0), 'seam': ('2c3431',0,.86,0),
    'wax': ('6c6958',0,.73,0), 'hard': ('555e59',0,.6,.15),
    'ivory':('e3d6ae',0,.56,.06), 'coord': ('ca5e2a',0,.58,0),
    'unit':('36bccb',11,.54,.12), 'glass': ('1e333c',7,.23,.41),
    'skin':('c38e73',0,.52,.01), 'cloth':('504c42',0,.88,0),
    'eye': ('ad9f92',0,.34,.04), 'iris':('293f42',0,.23,.03),
    'hair': ('30221d',0,.89,0), 'carbon':('111717',0,.8,0),
    'oxide': ('895044',0,.83,.12), 'hide':('453e35',0,.77,0),
    'twill':('776f57',0,.81,.02),'binding':('3e453e',0,.86,0),
    'trim':('9b9c8c',0,.54,.04),'lens':('adad8e',0,.2,.39),
}
mats={}
colors={}
for tag,(hex_code,panel,rough,metal) in palette.items():
    mat=bpy.data.materials.new(tag.title())
    mats[tag]=mat
    colors[tag]=srgb(hex_code)
    mat['panel']=panel
    mat.diffuse_color=(*colors[tag],1)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    bsdf=nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=rough
    bsdf.inputs['Metallic'].default_value=metal
    paint=nodes.new('ShaderNodeVertexColor')
    paint.layer_name='Color'
    paint.location=(-800,270)
    links.new(paint.outputs['Color'],bsdf.inputs['Base Color'])
    if rough>.5:
        coord=nodes.new('ShaderNodeTexCoord');coord.location=(-1040,-30)
        noise=nodes.new('ShaderNodeTexNoise');noise.location=(-810,-90)
        noise.inputs['Scale'].default_value=750 if tag=='skin' else 560
        noise.inputs['Detail'].default_value=2
        links.new(coord.outputs['Object'],noise.inputs['Vector'])
        bump=nodes.new('ShaderNodeBump');bump.location=(-510,-90)
        bump.inputs['Strength'].default_value=.22
        bump.inputs['Distance'].default_value=.0008
        links.new(noise.outputs['Fac'],bump.inputs['Height'])
        links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])

stats=[]
def clamp(x):
    return max(0,min(1,x))

def ramp(lo,hi,x):
    u=clamp((x-lo)/(hi-lo))
    return u*u*(3-2*u)

class Piece:
    """One editable mesh per garment. Colours are linear, slot IDs are discrete."""
    def __init__(self,name,bone):
        self.name=name
        self.bone=bone
        self.points=[]
        self.weights=[]
        self.paint=[]
        self.tags=[]
        self.faces=[]
        self.smooth=[]
        self.tint=1
    def vert(self,p,tag,ao=1,blend=0,col=None):
        x,y,z=p
        # Tailor the soft layers rather than scaling joints or attached
        # equipment. A lean medic and heavier fire crew share the same rig.
        if self.name.startswith(('Parka','Tunic','Thigh','Gaiters')):
            build=(0,.095,.025,-.092,.045)[identity]
            if self.name.startswith('Parka'):
                mid=233 if x>0 else -233
                x+=(x-mid)*build
                z*=1+.9*build
            elif self.name.startswith('Tunic'):
                x*=1+build*ramp(1490,1180,y)
            else:
                mid=102 if x>0 else -102
                x+=(x-mid)*build*ramp(185,425,y)
                z*=1+build*ramp(185,425,y)
        self.points.append(to_blender((x,y,z)))
        self.tags.append(tag)
        self.weights.append(clamp(blend))
        v=colors[tag].copy() if col is None else col.copy()
        if tag not in ('skin','eye','iris','hair','lens','unit'):
            # Salt bloom, dusty hems and damp mud along the boots.
            soil=(.45*sin(.028*x-.037*z+.018*y)+.28*cos(z*.032+y*.069)+.3*sin(x*.063+y*.052))
            wear=ramp(370,5,y)*(.17+.34*ramp(-.84,.5,soil))
            v=v.lerp(srgb('625340'),wear)
            ao*=rng(.932,1.057)*(1+.107*soil)
            if tag in ('field','combat','plate','hide','seam','binding','webbing','cloth','twill'):
                # Soot runs with rain. Mud and salt collect on the working
                # side of the coat, at the knees and under the collar.
                a=identity*1.69
                grime=.44*sin(.046*x+.019*y+a+1.27*cos(.028*z))+.35*cos(.014*y-.044*z+3.2*a)+.26*sin(.071*y+.049*x+.033*z)
                rub=ramp(.17,.78,grime)*(.27+.38*ramp(1,-1,sin(a+.031*x)))
                v=v.lerp(srgb('5d4231'),rub*.56)
                ao*=1-.56*rub-.12*ramp(.35,.86,-grime)
                stain=exp(-((x-95*(-1)**identity)/62)**2-((y-1472+z*.2)/92)**2)
                v=v.lerp(srgb('47241f'),clamp(stain*(.42+.25*grime)))
                if tag=='cloth':
                    ao*=.84+.25*sin(.21*y+.04*x+sin(.064*z+a))
                    v=v.lerp(srgb('5b382b'),.36*ramp(1575,1534,y))
        self.paint.append(tuple(v*(ao*self.tint)))
        return len(self.points)-1
    def face(self,inds,smooth=True):
        self.faces.append(tuple(inds));self.smooth.append(smooth)
    def band(self,a,b,smooth=True):
        for j in range(len(a)):
            self.face((a[j-1],a[j],b[j],b[j-1]),smooth)
    def loft(self,tag,x,rows,n=16,power=1,fold=0,shape=None,caps=True,smooth=True):
        """Cross sections (height, radii, depth offset, occlusion, side shift, parent influence)."""
        phase=rng(-pi,pi)
        for k,row in enumerate(rows):
            h,w,d,z,ao,dx,parent=(*row,*[0,1,0,0][len(row)-3:])
            ids=[]
            for j in range(n):
                a=tau*j/n
                u,v=sin(a),cos(a)
                sx,sz=copysign(abs(u)**power,u),copysign(abs(v)**power,v)
                wrinkles=fold*(.42*sin(6*a+phase+h*.018)+.37*cos(4*a-phase+h*.044)+.32*sin(2*a+h*.096+phase))
                p=(x+dx+sx*(w+wrinkles),h+fold*(sin(a*3+phase)+.6*sin(a*2+h*.077))*.55,z+sz*(d+wrinkles))
                if shape:p=shape(p,a,k)
                ids.append(self.vert(p,tag,ao*(1+.038*wrinkles),parent))
            if k:self.band(last,ids,smooth)
            elif caps:self.face(ids[::-1],False)
            last=ids
        if caps:self.face(last,False)
    def tube(self,tag,path,r,n=6,flat=1,up=(1,0,0),caps=True,smooth=True):
        """Sweep round or flattened sections on a transported frame."""
        points=[Vector(p[:3]) for p in path]
        axis=Vector(up).normalized()
        for i,p in enumerate(points):
            direction=(points[min(len(points)-1,i+1)]-points[max(0,i-1)]).normalized()
            if abs(axis.dot(direction))>.985:axis=direction.orthogonal()
            axis=direction.cross(axis).cross(direction).normalized()
            perp=direction.cross(axis)
            radius=r if len(path[i])<4 else path[i][3]
            ao=1 if len(path[i])<5 else path[i][4]
            ids=[self.vert(p+radius*(axis*cos(tau*j/n)+perp*(flat*sin(tau*j/n))),tag,ao) for j in range(n)]
            if i:self.band(last,ids,smooth)
            elif caps:self.face(ids[::-1],False)
            last=ids
        if caps:self.face(last,False)
    def dome(self,tag,p,r,n=10,m=6,rot=None):
        # Small hardware, eyes, and knuckle guards.
        rot=Euler(rot or (0,0,0)).to_matrix()
        for k in range(m+1):
            elev=(k/m-.5)*3.11
            row=[self.vert(Vector(p)+rot@Vector((sin(tau*j/n)*cos(elev)*r[0],sin(elev)*r[1],cos(tau*j/n)*cos(elev)*r[2])),tag,.92+.09*sin(elev)) for j in range(n)]
            if k:self.band(last,row)
            else:self.face(row[::-1],False)
            last=row
        self.face(last,False)
    def pad(self,tag,p,dim,bevel=2,rot=None,ao=1):
        # Chamfered patch, oriented within a local frame. Narrow edge catches light.
        rot=Euler(rot or (0,0,0)).to_matrix()
        a,b,d=(k*.5 for k in dim)
        lip=min(bevel,a*.55,b*.55)
        pad=min(lip*.7,d*.58)
        sections=[(-d,0,.65),(d-pad,0,.9),(d,min(lip*.61,pad),1.15)]
        for j,(depth,cut,shade) in enumerate(sections):
            w,h,t=a-cut,b-cut,lip-cut
            corners=[(-w+t,-h),(w-t,-h),(w,-h+t),(w,h-t),(w-t,h),(-w+t,h),(-w,h-t),(-w,-h+t)]
            row=[self.vert(Vector(p)+rot@Vector((u,v,depth)),tag,shade*ao) for u,v in corners]
            if j:self.band(last,row,False)
            else:self.face(row[::-1],False)
            last=row
        self.face(last,False)
    def thin(self,tag,p,dim,rot=None):
        rot=Euler(rot or (0,0,0)).to_matrix()
        a,b,d=(k*.5 for k in dim)
        for i in (-1,1):
            row=[self.vert(Vector(p)+rot@Vector((x,y,d*i)),tag) for x,y in [(-a,-b),(a,-b),(a,b),(-a,b)]]
            if i>0:
                self.band(last,row,False)
                self.face(row,False)
            else:self.face(row[::-1],False)
            last=row
    def complete(self):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points,[],self.faces)
        mesh.update()
        channels=list(dict.fromkeys(self.tags))
        for tag in channels:mesh.materials.append(mats[tag])
        colour=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
        colour.data.foreach_set('color',np.array([(*rgb,1.) for rgb in self.paint],dtype=np.float32).ravel())
        slot=mesh.attributes.new('panel','INT','POINT')
        slot.data.foreach_set('value',np.array([palette[t][1] for t in self.tags],dtype=np.int32))
        wet=mesh.attributes.new('wet','FLOAT','POINT')
        moisture={'eye':.82,'iris':.85,'skin':.28,'hair':.12,'cloth':.13,'field':.09}
        wet.data.foreach_set('value',np.array([moisture.get(t,0) for t in self.tags],dtype=np.float32))
        for f,s in zip(mesh.polygons,self.smooth):
            f.use_smooth=s
            f.material_index=channels.index(self.tags[f.vertices[0]])
        obj=bpy.data.objects.new(self.name,mesh)
        crew.objects.link(obj)
        obj['dt_model']='player'
        link=obj.vertex_groups.new(name=self.bone)
        parent=rig[self.bone][0]
        if any(self.weights):
            root=obj.vertex_groups.new(name=parent)
            for i,w in enumerate(self.weights):
                if w<1:link.add([i],1-w,'REPLACE')
                if w>0:root.add([i],w,'REPLACE')
        else:link.add(list(range(len(self.points))),1,'REPLACE')
        obj.parent=skeleton
        obj.modifiers.new('Pose','ARMATURE').object=skeleton
        mesh.calc_loop_triangles()
        stats.append((self.name,len(mesh.vertices),len(mesh.loop_triangles)))
        return obj

def face(number):
    # Cropped MakeHuman hm08 head from Dead Tide (CC0). Keep the eye socket
    # topology, but remove the geometry concealed by the helmet and gaiter.
    raw=(HERE.parent/'assets/textures/head.bin').read_bytes()
    count=int.from_bytes(raw[:4],'little')
    coords=np.frombuffer(raw,dtype='<i2',count=count*3,offset=4).reshape(-1,3)*.001
    tris=np.frombuffer(raw,dtype='<u2',offset=count*6+4).reshape(-1,3)
    revealed=number in (2,3)
    keep=(coords[:,1]>(6.00 if revealed else 6.66))&(coords[:,1]<8.04)
    tris=tris[keep[tris].any(1)]
    f=Piece('Face · living portrait','head')
    ids={}
    for idx in np.unique(tris):
        x,y,z=coords[idx]
        q=abs(x)
        def g(u,v,dx,dy):
            return exp(-((q-u)/dx)**2-((y-v)/dy)**2)
        front=ramp(.65,1.21,z)
        socket=g(.311,7.28,.205,.158)*front
        brow=g(.291,7.383+.179*q,.275,.072)*front
        dent=g(.445,7.069,.205,.087)*front
        lower=g(.418,6.862,.33,.198)*front
        crease=g(.181,7.485,.034,.176)*front
        flush=g(.025,6.95,.149,.139)*front
        iris_shadow=g(.31,7.216,.21,.081)*front
        scar=exp(-((x+.344-.49*(y-7.289))/.025)**2-((y-7.33)/.27)**2)*front
        dirt=.5+.5*sin(16*x+7*z+2*sin(y*10))
        skin=colors['skin'].lerp(srgb('84453b'),clamp(.41*lower+.56*flush+.33*scar+.21*dirt))
        skin=skin.lerp(srgb('573631'),clamp(.92*socket+.58*dent+crease*.32+.7*iris_shadow))
        skin=skin.lerp(srgb('211917'),clamp(brow*1.21))
        ao=.9+.13*rng(-1,1)-.31*ramp(7.449,7.778,y)-.57*ramp(1.224,.81,z)
        # Cheek planes and lip volume are still visible above a lowered wrap.
        corner=g(.278,6.585,.052,.041)*front
        seam=g(.052,6.56-.007*cos(x*23),.231,.024)*front
        mouth=g(.047,6.572,.228,.092)*front
        shade=g(.087,6.824,.052,.032)*front
        jawline=g(.402,6.442,.354,.31)*front
        smile=g(.217+.45*(6.809-y),6.692,.053,.19)*front
        scrape=exp(-((x-.399+.67*(y-7.087))/.061)**2-((y-7.015)/.18)**2)*front
        skin=skin.lerp(srgb('9c504a' if number==3 else '8d4941'),clamp(.8*mouth+.47*scrape))
        skin=skin.lerp(srgb('371a19'),clamp(1.45*seam+.9*corner+1.4*shade+.21*smile))
        if number==2:
            # Weathered stubble, soft moustache and a shadow below the lip.
            beard=1.06*ramp(6.58,6.34,y)+.82*jawline+.81*g(.102,6.71,.211,.076)*front
            beard*=1-.91*mouth
            skin=skin.lerp(srgb('3b2821'),clamp(beard*(1+.19*sin(x*97+sin(y*251)))))
            ao*=1-.16*dirt-.21*smile
        if number==3:
            skin=skin.lerp(srgb('a85e4f'),.32*lower)
        ao*=1-.18*scrape-.2*dent-.27*ramp(6.33,6.09,y)
        # Narrow the eyes beneath the brim. Preserve the inner and outer canthi.
        lid=front*(1.55*g(.295,7.332,.113,.047)-.48*g(.323,7.24,.135,.042))
        width=(0,6,-3,-5,4)[number]*ramp(.35,.65,q)
        tilt=(0,.15,-.14,.29,.1)[number]*front
        jaw=(.125 if number==2 else -.12 if number==3 else 0)*jawline
        nose=(2,1,4,-3,-2)[number]*flush
        ids[idx]=f.vert(((107+width)*x*(1+jaw)+1.56*mouth,
            1678+100*(y-7.28)-brow*3-lid+tilt*(q-.3)*26+3*x*mouth-2*corner,
            103*z-31-1.8*dent+3.4*brow+1.2*flush+.49*lid+nose-1.3*smile-1.6*seam),
            'skin',ao,col=skin)
    for tri in tris:f.face([ids[i] for i in tri])
    f.complete()
    f=Piece('Gaze · eyes, dark brows and catchlights','head')
    for s in both:
        x=s*32
        f.dome('eye',(x,1678,98.2),(15.3,13.4,14.9),14,9)
        f.dome('iris',(x+s*2.3,1678.2,112.32),(6.2,6.0,1.31),12,4)
        f.dome('carbon',(x+s*2.3,1678.2,113.19),(3.35,3.22,.72),8,4)
        f.dome('ivory',(x+s*2.3+1.5,1679.2,114),(.8,.8,.54),5,3)
        f.tube('hair',[(s*21,1677.9,112.1,.26),(s*25,1679.9,113.5,.53),
            (s*29,1680.9,114.45,.61),(s*33,1681.66,115.1,.61),
            (s*37,1681.9,114.4,.57),(s*41,1681.96,113.5,.5),
            (s*45,1680.8,111.4,.23)],.6,n=5)
        f.tube('hair',[(s*10,1689,122,2.5),(s*18,1690,122,4.3),
                       (s*30,1693,119,4.1),(s*43,1694,113,3.6),
                       (s*53,1693,105,2.35),(s*60,1690,99,.7)],2,n=7,flat=(.74,.82,.89,.57,.79)[number],up=(0,1,0))
    if revealed:
        # Shadow of the nostrils and the crease between the parted lips.
        for s in both:
            f.dome('hair',(s*9.2,1631.8,134.1 if number==2 else 130.4),(3.7,1.9,1.8),7,4)
        f.tube('oxide',[(3+t*5.4,1606+sin(t*.62)*.69-.16*abs(t),130.8-.43*t*t,
                .28+.64*cos(.23*t)) for t in range(-5,6)],.61,5)
    if number==2:
        # Root a rough beard along the changing surface of the jaw.
        # Each station gives its radius, protrusion and upper growth line.
        stations=[(0,124,1599),(12,123,1598),(22,119,1595),(32,112,1603),
                  (42,102,1614),(53,91,1628),(60,82,1640)]
        colors['hair']=srgb('463128')
        for i in range(104):
            s=1 if i%2 else -1
            k=(i//2)%6
            t=rng(.02,.98)
            x,z,y=(a+(b-a)*t for a,b in zip(stations[k],stations[k+1]))
            z+=rng(-2,2)
            y+=rng(-5,6)
            f.tube('hair',[(s*x,y,z-2,1.25),(s*(x+1),y-8,z+4,1.83),
                    (s*(x-2),y-14,z+4,1.63),(s*(x-4),y-rng(16,23),z+1,.22)],1,4)
    if number==3:
        for s in both:
            for i in range(7):
                w=rng(-6,5)
                f.tube('hair',[(s*(61+w),1715,101,2.1),(s*(67+w),1694,94,1.6),
                    (s*(65+w),1660,84,1.42),(s*(73+w),1622+rng(-18,18),69,.3)],1,4)
    f.complete()

def rescue_helmet():
    f=Piece('Rescue helmet · moulding and rim','head')
    def rim(p,a,k):
        x,h,z=p
        return (x,h+((cos(a)-.36)*19-8)*ramp(1811,1733,h),z)
    f.loft('plate',0,[(1724,108,130,9,.63),(1730,110,130,9,.82),
        (1765,104,122,8),(1790,93,105,6),(1815,66,80,5),(1826,44,47,3),
        (1830,24,24,2),(1831,8,8,1)],n=24,shape=rim)
    f.loft('rubber',0,[(1719,106,130,10,.65),(1720,112,134,9),
        (1728,112,133,9),(1731,109,131,9)],n=24,shape=rim,caps=False)
    f.loft('hard',0,[(1731,110,132,9),(1734,110,132,9)],n=24,shape=rim,caps=False)
    # Raised welded ridges, scuff guards and a reflective arc.
    for s in both:
        f.tube('binding',[(43*s,1758,122),(44*s,1793,98),(44*s,1817,62),
            (44*s,1828,11),(44*s,1822,-42),(45*s,1797,-85),(44*s,1764,-104)],6,6,flat=.86)
        f.tube('trim',[(43*s,1762,123),(44*s,1794,99),(44*s,1818,64),
            (44*s,1829,11),(44*s,1824,-42),(45*s,1798,-86)],1.9,5)
        f.tube('unit',[(53*s,1739,126),(76*s,1736,103),(93*s,1731,76),
            (105*s,1728,48)],4,6,flat=.7,up=(0,1,0))
    f.pad('rubber',(0,1752,137),(64,46,17),6,(-.20,0,0))
    f.pad('hard',(0,1752,145),(55,35,12),4,(-.20,0,0))
    f.pad('carbon',(0,1752,152),(46,28,6),3,(-.20,0,0))
    f.dome('glass',(-6,1752,155),(10,10,3),10,4)
    f.dome('lens',(-6,1752,157),(6,6,1.2),8,3)
    f.pad('unit',(11,1752,157),(8,16,4),1)
    f.pad('coord',(0,1751,-119),(71,28,8),4,(0,pi,0))
    f.thin('ivory',(0,1751,-124),(49,6,2))
    f.complete()

def headgear(number):
    f=Piece('Gaiter · folded waxed cotton','head')
    def shape(p,a,k):
        x,y,z=p
        t=(k/11)
        nose=exp(-5.2*min(a,tau-a)**2)
        low=number in (2,3)
        crease=cos(3*a+2.2*t+number)*sin(5*t+.7*a)
        if low:
            y=1520+(y-1538)*.41+8*(1-cos(a))+3*sin(3*a+t*2)
            return (x*1.09,y+2*crease,z*1.02+4*crease+nose*4)
        return (x,y+cos(a+1)*3+12*sin(a)*cos(t*pi)+t*t*(21*nose+cos(a)*11)+4*crease,z+nose*22*t+3*crease)
    f.loft('cloth',0,[(1538,73,79,7,.62),(1549,98,94,12),
        (1555,93,92,12,.68),(1570,95,107,13,.95),(1573,85,95,14,.72),
        (1582,87,111,14,.96),(1591,83,101,16,.74),
        (1603,85,112,17,1.04),(1614,83,110,18,.78),
        (1619,86,116,15),(1626,86,114,15,.9),(1630,85,114,15,.7)],n=24,fold=3.6,shape=shape)
    f.loft('twill',0,[(1626,87,116,15,.82),(1630,86,116,15,.9)],
        n=24,shape=lambda p,a,k:shape(p,a,k+10),caps=False)
    if number not in (2,3):
        f.tube('binding',[(0,1561,119),(1,1575,133),(2,1594,134),(1,1616,146),(2,1638,153),(1,1662,150)],1.5,n=5)
    f.complete()
    [rescue_helmet,fire_helmet,watch_cap,medic_cap,salvage_hood][number]()
    f=Piece('Communications set · cheek strap and earpieces','head')
    for s in both:
        f.tube('webbing',[(76*s,1723,90),(83*s,1699,72),(84*s,1663,50),
            (79*s,1633,54),(66*s,1600,83),(43*s,1571,102)],10,6,.41,up=(0,0,1))
        f.tube('rubber',[(90*s,1720,-46),(96*s,1682,-38),(92*s,1641,-10),
            (76*s,1615,50)],7,n=6,flat=.58,up=(0,0,1))
        f.tube('rubber',[(96*s,1724,16),(109*s,1700,21),(113*s,1667,21)],6)
        rot=(.18,pi/2*s,0)
        f.pad('carbon',(95*s,1671,23),(79,93,29),20,rot)
        f.pad('plate',(109*s,1671,23),(73,80,23),16,rot)
        f.pad('hard',(119*s,1668,23),(56,54,12),11,rot)
        f.pad('rubber',(125*s,1669,22),(43,37,5),8,rot)
        for j in range(-1,2):
            f.thin('steel',(128*s,1669+j*6,22),(29,2,2),rot)
        f.pad('hard',(103*s,1737,5),(120,23,14),7,(.20,pi*s/2,0))
        for z in (-38,36):f.dome('steel',(110*s,1738+z*.21,z),(4,4,4),6,3)
    f.tube('carbon',[(-111,1646,37),(-113,1621,85),(-97,1604,125),(-69,1594,146),(-43,1591,151)],3)
    f.pad('rubber',(-38,1591,152),(36,18,17),6,(0,-.22,.15))
    f.complete()

def utility():
    f=Piece('Cargo waist · belt and webbing','hip')
    f.loft('combat',0,[(797,98,69,-11,.4),(828,161,112,-12,.71),(873,182,128,-8),
        (925,182,120,-6),(967,170,116,-1,.65),(989,149,90,4,.48)],n=18,fold=3)
    f.loft('webbing',0,[(916,185,132,-6,.62),(923,190,135,-6),(958,188,130,-4),
        (963,180,126,-3,.78)],20,.85)
    for s in both:
        f.pad('binding',(s*117,939,104),(28,52,12),3,(0,s*.51,0))
        f.pad('plate',(s*158,930,78),(63,93,33),6,(0,s*.88,0))
        f.pad('hard',(s*169,945,88),(65,37,16),3,(0,s*.88,0))
        f.thin('rubber',(s*180,932,97),(16,47,6),(0,s*.88,0))
        f.pad('steel',(s*182,937,99),(15,17,5),2,(0,s*.88,0))
    f.pad('rubber',(0,938,132),(87,46,22),5)
    f.pad('steel',(0,938,145),(53,35,10),4)
    f.pad('seam',(0,938,151),(36,24,4),2)
    f.thin('hard',(0,938,154),(43,5,3))
    f.complete()

def legs(s):
    side=str(s)
    x=s*102
    f=Piece('Thigh · pleated canvas '+side,'thigh'+side)
    f.loft('combat',x,[(475,63,65,10,.46),(504,79,80,10,.75),
        (530,76,76,13,.64),(541,83,85,11),(560,75,77,8,.73),
        (575,84,90,11),(597,78,80,9,.67),(617,87,89,11),
        (639,87,96,10,.8),(700,94,105,6),(762,102,118,0),
        (798,100,119,0,.84,-s*4,.08),(846,104,126,-2,.85,-s*8,.28),
        (885,100,122,-10,.85,-s*10,.55),(937,84,103,-3,.58,-s*12,.84)],n=14,fold=5)
    # Shaped bellows pockets and flap.
    f.loft('field',x+s*91,[(637,13,57,0,.7),(644,24,62,0),
        (724,24,66,0,.94),(757,17,63,0,.8)],10,.5,2.3)
    sideface=(.026,s*pi/2,0)
    f.pad('binding',(s*215,741,0),(129,47,14),6,sideface)
    f.thin('seam',(s*219,694,12),(8,94,4),sideface)
    f.tube('binding',[(s*206,640,56),(s*211,681,61),
        (s*212,710,61),(s*216,739,61)],2.4,5)
    f.tube('plate',[(s*163,599,66),(s*167,637,70),
        (s*173,700,76),(s*177,763,81),(s*173,815,80)],1.85,5)
    for z in (-40,40):
        f.thin('webbing',(s*224,734,z),(18,55,6),sideface)
        f.dome('steel',(s*229,731,z),(3.5,5,5),6,3)
    f.loft('seam',x,[(570,88,89,8,.67),(595,88,91,9)],12,.91,caps=False)
    f.complete()
    f=Piece('Gaiters · greaves and hard shells '+side,'shin'+side)
    f.loft('combat',x,[(190,55,57,0,.56),(216,75,75,-5),(231,68,72,-4,.72),
        (254,77,80,-4),(273,69,69,-3,.74),(322,75,78,-6),(360,80,86,-8),
        (390,79,82,-10),(434,73,78,-9,.75),(476,80,83,-6,.79,0,.11),
        (510,76,78,5,.73,0,.44),(555,68,76,9,.85,0,.9)],n=14,fold=5)
    f.loft('webbing',x,[(405,80,87,-6,.75),(439,81,89,-5)],14,caps=False)
    f.pad('seam',(x,484,75),(125,176,56),27,(-.097,s*.05,s*.033))
    f.pad('rubber',(x,492,101),(127,144,34),24,(-.06,s*.05,s*.033))
    f.pad('hard',(x,494,115),(115,119,24),26,(-.06,s*.05,s*.033))
    for j in (-1,0,1):f.pad('plate',(x,494+23*j,128),(91-abs(j)*16,13,10),4)
    for h in (459,529):
        for u in (-1,1):f.dome('steel',(x+u*46,h,125),(4.1,4.1,3),6,3)
    f.loft('hide',x,[(70,59,72,0,.7),(121,64,70,-2,.93),
        (161,68,75,-1),(177,63,69,0,.64),(202,71,79,0,.94),(213,68,72,-3,.8)],n=12,power=.85,fold=2.1)
    f.loft('seam',x,[(208,72,81,0),(219,74,81,0),(225,68,74,0,.7)],n=12,power=.85,caps=False)
    f.complete()
    f=Piece('Boot · lugged outsole and lacing '+side,'boot'+side)
    def toe(p,a,k):
        u,h,v=p
        return (u+s*(-6*ramp(90,195,v)+3*ramp(58,116,v)),h,v)
    f.loft('rubber',x,[(4,67,143,57,.67),(14,73,146,57),(28,72,145,57),
        (34,70,143,57,.77)],n=16,power=.62,shape=toe)
    f.loft('hide',x,[(32,69,141,55,.7),(46,71,141,54),(72,66,133,53),
        (85,63,116,44),(100,62,93,20),(131,62,73,1,.85,0,.4),
        (166,57,65,0,.7,0,.93)],n=16,power=.72,fold=1.55,shape=toe)
    f.loft('seal',x,[(34,68,65,134,.73),(50,68,67,134),
        (69,65,60,133),(82,55,28,132,.92)],n=14,power=.63,shape=toe)
    for i,z in enumerate([-56,-22,25,59,93,127,160]):
        f.thin('carbon',(x,5,z),(106 if i<6 else 97,10,17),(0,s*.11*(-1)**i,0))
    for i,(h,z) in enumerate([(87,148),(96,123),(105,100),(120,83),(139,80),(159,80),(179,80)]):
        f.tube('wax',[(x-34,h-6,z-8),(x,h,z+1),(x+34,h+6,z-8)],2.7,5)
        f.tube('hide',[(x+34,h-6,z-8),(x,h,z+4),(x-34,h+6,z-8)],2.7,5)
    f.complete()

def torso():
    f=Piece('Tunic · weatherproof smock','chest')
    f.loft('field',0,[(945,172,119,-4,.69,0,.84),(974,181,134,-5,.82,0,.72),
        (989,185,133,-2,1,0,.52),(1003,167,123,0,.65,0,.28),(1029,178,133,3,.93,0,.15),
        (1053,169,127,5,.74),(1084,175,126,6),(1168,179,132,-1,.73),
        (1278,196,140,-3),(1374,221,137,-5,.84),(1448,227,116,-7),
        (1473,211,108,-11),(1495,174,99,-12),(1527,102,74,-4,.65)],n=20,fold=5)
    f.loft('cloth',0,[(1480,91,76),(1571,66,72),(1617,55,61)],14)
    # High collar and rolled hood compress into each other under the jaw.
    f.loft('field',0,[(1444,111,121,-45,.56),(1463,140,152,-52),
        (1478,133,149,-50,.7),(1490,151,153,-47),(1508,144,144,-40,.7),
        (1528,138,141,-33,.96),(1545,122,125,-20,.67),(1553,114,108,-16),
        (1561,98,101,-11,.7)],n=22,power=.96,fold=6,
        shape=lambda p,a,k:(p[0],p[1]-25*cos(a)+3*sin(3*a),p[2]))
    f.tube('binding',[(0,1395,146),(0,1415,139),(0,1436,128),(0,1449,118),
        (0,1478,111),(0,1491,113),(0,1507,113)],9,n=6,flat=.5)
    f.tube('steel',[(0,1395,151),(0,1415,144),(0,1436,133),
        (0,1449,123),(0,1478,116),(0,1491,118),(0,1507,118)],2.1,n=5)
    f.pad('seam',(0,1502,120),(14,15,8),2)
    f.pad('steel',(2,1491,126),(9,27,4),2,(-.07,0,.16))
    f.thin('seam',(3,1485,129),(4,8,2),(-.07,0,.16))
    f.complete()
    f=Piece('Rescue pack · waxed ripstop and belting','chest')
    f.loft('plate',0,[(1054,122,47,-176,.5),(1072,145,83,-172),(1101,161,89,-170),
        (1245,155,105,-171),(1353,158,97,-173),(1402,148,86,-162),
        (1445,119,62,-161)],n=16,power=.5,fold=3)
    f.pad('seam',(0,1248,-256),(252,209,57),22,(0,pi,0))
    f.pad('binding',(0,1248,-285),(235,189,34),23,(0,pi,0))
    f.pad('unit',(0,1337,-302),(183,22,7),4,(0,pi,0))
    f.pad('coord',(0,1240,-306),(94,83,12),9,(0,pi,0))
    f.thin('ivory',(0,1241,-314),(59,16,3))
    f.thin('ivory',(0,1241,-314),(17,59,3))
    for s in both:
        u=s*96
        f.tube('webbing',[(u,1435,-171),(u,1418,-221),(u,1330,-301),(u,1150,-302),(u,1076,-254),(u,1070,-202)],16,6,.38)
        f.pad('rubber',(u,1191,-310),(40,58,12),6,(0,pi,0))
        f.pad('hard',(u,1199,-321),(38,29,13),4,(0,pi,0))
        f.thin('carbon',(u,1199,-328),(21,6,2))
        f.pad('binding',(s*149,1182,-170),(98,164,63),17,(0,pi/2*s,0))
        f.pad('webbing',(s*178,1233,-170),(106,59,15),7,(0,pi/2*s,0))
        f.thin('seam',(s*189,1216,-170),(20,67,7),(0,pi/2*s,0))
        f.tube('trim',[(s*149,1130,-257),(s*149,1221,-267),(s*149,1314,-249)],1.8,5)
    f.tube('rubber',[(-62,1434,-182),(-42,1482,-193),(43,1484,-193),(62,1434,-183)],8,6)
    f.complete()
    f=Piece('Load vest · compression pads and straps','chest')
    f.loft('plate',0,[(1071,166,139,3,.54),(1089,191,149,3,.95),
        (1120,193,149,3),(1271,201,151,0),(1328,214,155,-3),
        (1377,204,150,-2),(1416,164,133,-3,.87)],n=16,power=.77,fold=2)
    for s in both:
        strap=[(s*104,1341,149),(s*115,1418,122),(s*130,1489,91),
             (s*134,1513,58),(s*139,1516,11),(s*132,1512,-61),
             (s*119,1487,-110),(s*98,1404,-172)]
        f.tube('rubber',strap,34,8,.44)
        f.tube('binding',[(x+1,y+4,z+8) for x,y,z in strap],26,6,.42)
        f.pad('seam',(122*s,1419,137),(65,73,19),8,(-.41,.27*s,-.15*s))
        f.pad('hard',(122*s,1417,147),(57,58,13),7,(-.41,.27*s,-.15*s))
        f.pad('unit',(122*s,1417,154),(45,12,5),2,(-.41,.27*s,-.15*s))
        f.thin('binding',(130*s,1456,124),(54,8,10),(-.49,.27*s,-.15*s))
        for h in (1104,1135,1166):
            f.tube('webbing',[(s*16,h,158),(s*80,h,155),(s*150,h,126),
                (s*182,h,85),(s*195,h,2)],10,6,.46,up=(0,1,0))
    # Rolled bindings break up the weave at the upper breast.
    f.pad('seam',(0,1283,148),(245,216,35),22)
    f.pad('binding',(0,1281,163),(226,198,27),21)
    for i in range(3):
        h=1213+i*39
        f.pad('plate',(0,h,177),(207,26,9),5)
        for x in (-72,-36,0,36,72):f.thin('seam',(x,h,182),(3,25,3))
    f.pad('rubber',(1,1350,175),(155,47,10),6)
    f.pad('coord',(-38,1350,182),(55,38,6),3)
    f.thin('ivory',(-38,1350,187),(30,9,3))
    f.thin('ivory',(-38,1350,187),(9,30,3))
    # Woven unit number. Very small elements use straight hems.
    for x,y,w,h in [(10,1350,5,22),(26,1350,5,22),(18,1361,18,5),(18,1339,18,5),
                    (47,1361,19,5),(55,1355,5,11),(47,1350,18,5),(39,1345,5,11),(47,1339,21,5)]:
        f.thin('ivory',(x,y,182),(w,h,3))
    f.complete()
    f=Piece('Vest · pockets, quick release and radio','chest')
    for j,(x,y,z,w,h) in enumerate([(-88,1147,162,94,142),(0,1141,185,79,133),
                                    (84,1147,165,77,162)]):
        theta=.27*(j-1)
        f.pad('seam',(x,y,z),(w,h,60),12,(0,theta,0))
        f.pad('hard',(x+theta*25,y,z+22),(w-5,h-9,32),10,(0,theta,0))
        f.pad('binding',(x+theta*37,y+h*.32,z+37),(w+2,h*.42,15),6,(0,theta,0))
        f.pad('webbing',(x+theta*43,y+5,z+44),(24,h*.77,7),3,(0,theta,0))
        f.pad('rubber',(x+theta*46,y+6,z+47),(31,30,12),4,(0,theta,0))
        f.pad('steel',(x+theta*49,y+9,z+54),(26,12,5),2,(0,theta,0))
    f.pad('rubber',(-128,1305,152),(75,120,52),9,(0,-.31,.08))
    f.pad('plate',(-137,1305,178),(67,107,21),6,(0,-.31,.08))
    f.pad('glass',(-143,1324,189),(41,25,4),3,(0,-.31,.08))
    for j in range(5):f.thin('carbon',(-140,1270+j*6,191),(37,3,3),(0,-.31,.08))
    f.tube('rubber',[(-145,1354,139,7),(-148,1384,138,6),(-157,1482,125,3)],7)
    f.tube('carbon',[(-119,1354,138),(-122,1377,156),(-108,1445,144),
        (-123,1493,114),(-132,1517,68),(-135,1546,52),(-119,1588,41),(-107,1649,41)],4)
    f.complete()

def arms(s):
    side=str(s)
    x=s*233
    f=Piece('Parka sleeve · shoulder yoke '+side,'upper'+side)
    f.loft('field',x,[(1094,51,58,-8,.61),(1117,62,66,-2),
        (1149,62,68,-5,.74),(1176,72,75,-2),(1191,63,67,3,.79),
        (1218,75,79,0),(1249,70,74,0,.85),(1280,73,78,1),(1351,76,87,-2),
        (1391,84,92,-3,1,-s*2,.02),(1440,79,86,-6,1,-s*9,.09),
        (1480,67,71,-7,1,-s*17,.28),(1504,48,56,-7,1,-s*30,.55),
        (1515,23,26,-7,.89,-s*42,.77)],n=14,fold=4.6)
    f.loft('rubber',x,[(1262,75,82,0),(1317,80,91,-1)],n=14,caps=False)
    f.loft('unit',x,[(1273,78,86,0),(1302,81,93,-1)],n=14,caps=False)
    flip=(0,s*pi/2,.08*s)
    f.pad('seam',(s*300,1385,3),(117,111,25),16,flip)
    f.pad('binding',(s*310,1387,3),(107,107,20),12,flip)
    f.pad('plate',(s*322,1391,3),(91,86,11),10,flip)
    f.pad('coord',(s*329,1395,3),(65,61,4),5,flip)
    f.thin('ivory',(s*333,1397,3),(46,13,4),flip)
    f.thin('ivory',(s*333,1397,3),(13,44,4),flip)
    f.complete()
    f=Piece('Parka sleeve · forearm and cuff '+side,'lower'+side)
    f.loft('field',x,[(866,39,38,0,.66),(883,42,42,0),(899,49,46,2),
        (910,54,51,0),(931,49,46,0,.79),(944,57,53,0),(965,53,49,1,.83),
        (995,61,58,1),(1034,59,61,-3),(1050,64,63,-4),(1080,65,65,-3,.85),
        (1106,60,61,-2,.82,0,.14),(1143,62,60,-4,.77,0,.54),
        (1170,57,59,0,.67,0,.87)],n=14,fold=4.6)
    f.loft('rubber',x,[(861,39,42,0,.68),(876,46,45,0),(892,47,47,0),
        (897,45,46,0,.77)],n=13,power=.87)
    f.loft('webbing',x,[(880,48,49,0),(891,49,49,0)],n=14,caps=False)
    f.pad('plate',(x+46*s,883,0),(24,24,16),4,(0,s*pi/2,0))
    f.pad('seam',(x,1043,-57),(91,137,35),20,(0,pi,0))
    f.pad('rubber',(x,1045,-72),(76,118,24),16,(0,pi,0))
    f.tube('binding',[(x+39*s,923,25),(x+44*s,947,30),
        (x+49*s,988,33),(x+51*s,1031,33),(x+56*s,1074,31),
        (x+50*s,1109,30)],2,5)
    if s<0:
        f.loft('webbing',x,[(925,56,57),(953,59,58)],n=12,caps=False)
        f.pad('rubber',(x-55,939,0),(55,53,22),8,(0,-pi/2,0))
        f.pad('glass',(x-67,939,0),(43,44,9),6,(0,-pi/2,0))
        f.thin('unit',(x-73,947,0),(22,4,2),(0,-pi/2,0))
    f.complete()
    f=Piece('Glove · reinforced knuckles '+side,'palm'+side)
    f.loft('rubber',x,[(755,39,24,3,.74),(766,48,30,2),
        (795,47,29,1),(833,39,32,1),(858,34,32,1,.81,0,.27),
        (882,30,30,1,.64,0,.83)],n=12,power=.76,fold=1.1)
    f.pad('binding',(x,802,-28),(78,67,14),13,(0,pi,0))
    f.tube('seal',[(x-28*s,820,10,20),(x-38*s,797,28,17),
        (x-36*s,777,41,13),(x-20*s,774,46,9)],15,8)
    for i in range(4):
        u=x+s*(i-1.5)*21
        f.dome('hard',(u,783,-26),(10,14,8),6,4)
        f.tube('rubber',[(u,779,-7,13),(u,749,-1,12),
                        (u,741,17,11),(u,753,33,10),(u,771,33,8)],10,n=6)
        f.tube('binding',[(u,769,-17),(u,754,-15),(u,742,-5)],5,n=5)
    f.complete()
    # The game scales these two gesture extension groups to zero at rest.
    for prefix in ['fingers','bird']:
        f=Piece('Signals · '+prefix+' '+side,prefix+side)
        for i in (range(4) if prefix=='fingers' else [1]):
            k=(i-1.5)*s
            u=x+k*21
            h=686+4.4*(i-1)**2
            f.tube('rubber',[(u,765,-1,11),(u,739,1,11),(u+k*1.6,719,4,10),
                (u+k*3,h+6,9,9),(u+k*4,h,11,5)],9,n=6)
        f.complete()


# Identity colours live underneath the game's optional crew finishes.
identities = [
    ('Coastguard', 0, {}),
    ('Fire service', -.83, dict(skin='78442d', iris='43291b', hair='1b1512',
        field='3c4146', plate='484238', combat='474741', cloth='825133',
        hard='6b5c46', coord='b83723', trim='ead49c', twill='aa845a')),
    ('Dockworker', .83, dict(skin='daa583', iris='455961', hair='704332',
        field='43556c', combat='45403e', plate='29394a', cloth='5a3029',
        binding='463831', webbing='795538', coord='b67239', twill='855848')),
    ('Medic', -1.66, dict(skin='b27654', iris='40261e', hair='211618',
        field='acada2', combat='495056', plate='3d5955', cloth='849d94',
        binding='485f57', hard='50605a', coord='ba4932', twill='d8dfca')),
    ('Salvage', 1.66, dict(skin='915b39', iris='392d23', hair='372820',
        field='ba732c', combat='5c4e39', plate='36373b', cloth='393736',
        binding='404037', hard='625342', coord='d5942e', glass='715031')),
]

def fire_helmet():
    f=Piece('Fire service · ridged crown and neck brim','head')
    def brim(p,a,k):
        x,h,z=p
        return (x,h+(21*cos(a)-12)*ramp(1810,1710,h),z)
    f.loft('coord',0,[(1716,121,152,0,.76),(1736,115,141,1),
        (1770,106,130,2),(1806,80,96,3),(1824,53,62,2),
        (1831,18,22,2)],22,.92,shape=brim)
    f.loft('rubber',0,[(1701,153,194,-16,.58),(1708,157,196,-16),
        (1714,151,191,-16),(1720,119,146,0)],26,shape=brim)
    f.loft('coord',0,[(1711,156,194,-16),(1715,155,192,-16),
        (1722,119,144,0)],26,shape=brim,caps=False)
    f.loft('carbon',0,[(1721,123,150,-2),(1747,117,143,0)],22,shape=brim,caps=False)
    f.loft('trim',0,[(1728,123,149,0),(1740,121,146,0)],22,shape=brim,caps=False)
    f.tube('coord',[(0,1749,139),(0,1798,106),(0,1834,50),
        (0,1842,0),(0,1832,-53),(0,1805,-103),(0,1731,-143)],16,7)
    for s in both:
        f.tube('oxide',[(s*55,1753,123),(s*60,1795,78),(s*55,1814,4),
            (s*51,1792,-89),(s*46,1750,-126)],6)
        f.pad('ivory',(s*99,1765,58),(37,19,4),2,(0,s*1.08,0))
    f.pad('hide',(0,1770,141),(90,83,19),20,(-.27,0,0))
    f.pad('trim',(0,1770,153),(74,71,7),15,(-.27,0,0))
    f.pad('oxide',(0,1770,158),(64,61,5),14,(-.27,0,0))
    f.thin('ivory',(0,1771,163),(13,37,3),(-.27,0,0))
    f.thin('ivory',(0,1755,167),(31,8,3),(-.27,0,0))
    f.complete()

def watch_cap():
    f=Piece('Dockworker · rib knit wool cap','head')
    def knit(p,a,k):
        x,h,z=p
        return (x+7*ramp(1760,1827,h),h+4*sin(a)+16*cos(a),z-22*ramp(1760,1827,h))
    f.loft('oxide',0,[(1696,98,122,10,.7),(1725,101,125,9),
        (1743,100,124,7,.8),(1766,99,119,5),(1788,95,107),
        (1804,84,87,-5),(1826,49,49,-10),(1833,14,17,-13)],20,fold=3,shape=knit)
    f.loft('cloth',0,[(1693,97,120,10,.6),(1697,107,129,9),
        (1702,107,130,9),(1742,106,128,7),(1747,103,127,7,.84),
        (1748,96,120,7,.62)],24,fold=1,shape=knit,caps=False)
    for i in range(36):
        a=i*tau/36
        f.tube('oxide',[knit((107*sin(a),1701,130*cos(a)+9),a,0),
            knit((106*sin(a),1743,128*cos(a)+7),a,0)],1.6,n=4)
    f.pad('hide',(-38,1734,129),(54,29,7),5,(0,-.4,0))
    for j in (-1,0,1):
        f.thin('twill',(-39+j*11,1734,133+j*4),(5,15,3),(0,-.4,-.28))
    f.complete()

def medic_cap():
    f=Piece('Medic · patched cotton cap','head')
    tilt=lambda p,a,k:(p[0],p[1]+13*cos(a),p[2])
    f.loft('plate',0,[(1699,103,127,10,.68),(1707,104,129,8),
         (1752,101,121,7),(1782,84,99),(1802,53,58,-4),
         (1811,8,11,-4)],22,fold=1.6,shape=tilt)
    f.loft('binding',0,[(1697,104,130,9),(1707,106,130,9)],22,shape=tilt,caps=False)
    f.dome('binding',(0,1810,-3),(12,6,12),8,4)
    for s in both:
        f.tube('seam',[(54*s,1719,119),(53*s,1765,109),(42*s,1790,77),
            (32*s,1800,42),(0,1811,0)],1.9,5)
    # Bent brim with stitched leading edge.
    def curve(p,a,k):
        x,h,z=p
        return (x,h-19*(x/100)**2-.11*(z-135),z)
    f.loft('plate',0,[(1716,96,76,135,.55),(1721,98,77,135),
         (1725,94,75,135)],20,.82,shape=curve)
    f.loft('trim',0,[(1718,99,78,135),(1720,99,78,135)],20,.82,shape=curve,caps=False)
    f.pad('coord',(0,1757,134),(60,47,9),7,(-.28,0,0))
    # Raise the top stitch slightly so the threads do not share a face.
    for w,h,depth in [(35,10,140),(10,35,140.65)]:
        f.thin('ivory',(0,1757,depth),(w,h,3),(-.28,0,0))
    f.dome('hair',(0,1671,-112),(73,62,57),12,6)
    f.dome('hair',(0,1643,-155),(57,59,60),12,6)
    f.tube('webbing',[(0,1660,-122),(0,1656,-138)],52,11)
    f.complete()

def salvage_hood():
    f=Piece('Salvage · storm hood and sealed goggles','head')
    def hood(p,a,k):
        x,h,z=p
        return (x,h+(61*cos(a)-38)*ramp(1817,1711,h),z)
    f.loft('field',0,[(1668,111,138,-1,.65),(1711,117,140,5),
        (1749,115,141,6),(1797,102,120,0),(1823,68,82,-7),(1834,34,37,-11)],
        20,.95,fold=4,shape=hood)
    f.loft('binding',0,[(1672,116,145,3),(1683,120,146,5),(1693,118,142,7)],20,shape=hood,caps=False)
    f.loft('rubber',0,[(1704,122,147,5),(1730,122,146,5)],20,shape=hood,caps=False)
    f.pad('hard',(0,1738,151),(79,34,13),6)
    f.thin('unit',(0,1738,160),(62,9,4))
    for s in both:
        rot=(0,.39*s,0)
        f.pad('rubber',(s*42,1679,110),(98,74,41),20,rot)
        f.pad('steel',(s*51,1679,128),(91,64,11),16,rot)
        f.pad('glass',(s*53,1679,134),(84,57,8),14,rot)
        f.thin('wax',(s*56,1697,139),(54,5,3),rot)
        f.pad('carbon',(s*55,1616,125),(63,66,39),18,rot)
        f.pad('hard',(s*64,1616,146),(59,59,15),17,rot)
        for j in range(-2,3):
            f.thin('carbon',(s*68,1616+j*8,155),(43-abs(j)*4,4,4),rot)
    f.pad('rubber',(0,1614,146),(75,71,38),17)
    f.pad('steel',(0,1614,168),(42,42,8),11)
    f.pad('carbon',(0,1614,172),(33,33,6),9)
    f.complete()

def uniform(number):
    if number==1:
        for s in both:
            f=Piece('Flame resistant · reflective cuffs '+str(s),'lower'+str(s))
            f.loft('trim',s*233,[(968,60,60,1),(1016,64,63,0)],14,caps=False)
            f.loft('coord',s*233,[(979,63,62,1),(1005,65,65,0)],14,caps=False)
            f.complete()
    if number==2:
        f=Piece('Deck sling · harness and clasp','chest')
        path=[(-145,1478,108),(-116,1402,155),(-79,1346,202),
            (4,1255,203),(68,1193,223),(141,1121,210),(179,1064,103)]
        f.tube('hide',path,31,6,.26,up=(1,1,0))
        f.tube('webbing',[(x,y,z+6) for x,y,z in path],25,6,.23,up=(1,1,0))
        f.pad('steel',(-23,1287,217),(65,54,12),5,(0,0,-.79))
        f.pad('hide',(-23,1287,225),(47,36,8),3,(0,0,-.79))
        f.complete()
    if number==3:
        f=Piece('Medic · field trauma pouch','chest')
        f.pad('binding',(0,1192,228),(171,134,45),19)
        f.pad('coord',(0,1192,249),(156,116,23),15)
        for w,h,depth in [(72,20,263),(20,72,263.75)]:
            f.thin('ivory',(0,1192,depth),(w,h,4))
        for s in both:f.thin('trim',(s*55,1192,262),(10,104,3))
        f.complete()
    if number==4:
        f=Piece('Salvage · insulated shoulder harness','chest')
        for s in both:
            f.tube('coord',[(s*146,1501,90),(s*131,1445,136),
                (s*111,1356,174),(s*110,1314,178)],19,6,.59)
            f.pad('hard',(s*106,1321,187),(43,59,16),5)
            f.thin('trim',(s*106,1321,197),(28,10,3))
        f.complete()

def assemble(number):
    global crew,skeleton,identity
    identity=number
    role,offset,dyes=identities[number]
    if number:
        crew=collection(f'{3+number:02d}  /  {role}')
        skeleton=original.copy()
        skeleton.data=original.data.copy()
        skeleton.name=role+' · rig'
        pose.objects.link(skeleton)
    skeleton.location.x=offset
    colors.update({k:srgb(dyes.get(k,v[0])) for k,v in palette.items()})
    face(number)
    headgear(number)
    utility()
    torso()
    for side in both:
        legs(side)
        arms(side)
    uniform(number)
    for obj in crew.objects:
        obj['dt_model']='player'+(str(number) if number else '')
        obj['dt_origin']=(offset,0.,0.)
        if number:obj.name=role+' · '+obj.name
    for bone in skeleton.pose.bones:
        if bone.name.startswith(('bird','fingers')):bone.scale=(.001,)*3


def studio():
    target=Vector((0,0,.97))
    def aim(obj,p):
        obj.rotation_euler=(p-obj.location).to_track_quat('-Z','Y').to_euler()
    def light(label,p,energy,color,size):
        lamp=bpy.data.lights.new(label,type='AREA')
        lamp.shape='DISK'
        lamp.size=size
        lamp.energy=energy
        lamp.color=color
        obj=bpy.data.objects.new(label,lamp)
        stage.objects.link(obj)
        obj.location=p
        aim(obj,target)
        obj.hide_set(True)
    world=scene.world=bpy.data.worlds.new('Overcast')
    world.use_nodes=True
    world.node_tree.nodes.get("Background").inputs[0].default_value=(.026,.041,.054,1)
    scene.render.engine='CYCLES'
    scene.cycles.samples=48
    scene.cycles.max_bounces=3
    scene.cycles.use_denoising=False
    scene.render.resolution_x=2080
    scene.render.resolution_y=1040
    scene.render.resolution_percentage=100
    scene.view_settings.look='AgX - Medium High Contrast'
    light('Key',(1.65,-2.3,2.75),190,(1,.88,.75),1.69)
    light('Fill',(-1.53,-1.74,1.49),95,(.65,.75,1),1.5)
    light('Edge',(-.96,.56,2.24),270,(.66,.83,1),1.26)
    light('Bounce',(.97,.87,2.09),115,(1,.66,.35),1.07)
    cam=bpy.data.objects.new('Survivor / portrait',bpy.data.cameras.new('85 mm'))
    cam.data.lens=85
    cam.location=(.27,-10.24,1.66)
    aim(cam,Vector((0,0,.937)))
    stage.objects.link(cam)
    scene.camera=cam
    cam.hide_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.overlay.show_overlays=False
                space.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
                space.region_3d.view_location=(0,0,.92)
                space.region_3d.view_distance=4.4
                space.region_3d.view_perspective='ORTHO'
                space.shading.color_type='VERTEX'
                space.shading.show_cavity=True
                space.shading.cavity_type='BOTH'
                space.shading.show_specular_highlight=False

if __name__=='__main__':
    original=skeleton
    for number in range(len(identities)):assemble(number)
    studio()
    bpy.context.view_layer.update()
    for name,verts,tris in stats:
        print('%-48s %d points / %d triangles' % (name,verts,tris))
    print('TOTAL',sum(s[1] for s in stats),sum(s[2] for s in stats))
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'survivors.blend'),compress=True)
