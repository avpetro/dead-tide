"""Dead Tide | survey-linked buildings and reusable construction details.

Run 'blender -b --factory-startup --python-exit-code 1 -P blender/architecture.py'
after building server/simulation.mjs. Node reads the same lot survey and part
placements as the game. The 23 buildings are linked assemblies, so editing a
detail once in Edit Mode updates all its instances. Only the masters export.
"""
import json
import math
from pathlib import Path
import random
import subprocess
import bpy
from mathutils import Vector, Matrix

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
rng = random.Random(714)
pi, cos, sin = math.pi, math.cos, math.sin
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'

# Material chips are sRGB. The same bases tint real-world texture scans and
# normal maps from the existing game. The Blender scene is self contained.
ebony, shadow, tar = 0x1b2223, 0x283438, 0x3d4849
slate, zinc, nickel = 0x5c686b, 0x838b87, 0xb2b5aa
grout, sand, pearl = 0x8c8270, 0xc7bda3, 0xeee4cb
oxide, copper, ochre, gold = 0x813e29, 0xb47743, 0xd8953f, 0xe2b56a
timber, chestnut, reed, jade = 0x584237, 0x8c623f, 0x44594d, 0x639489
glass = (0x273c41, 0x394e51, 0x182b32, 0x314546, 0x5b7574)
lamps = (0xe5ac64, 0xfad492, 0xbc834e)
red, green, blue = 0xa64732, 0x345a53, 0x465c66
signs = [-1,1]
chips = {}
def linear(hex_color):
    def convert(c):
        s = c / 255
        return s / 12.92 if s <= .04045 else ((s+.055)/1.055)**2.4
    return tuple(convert((hex_color >> shift)&255) for shift in (16,8,0))+(1,)

def paint(color):
    if color in chips:
        return chips[color]
    token = 'Glass' if color in glass else 'Lamp' if color in lamps else 'Foundry'
    m = bpy.data.materials.new(f'{token} / {color:06X}')
    chips[color] = m
    m.use_nodes = True
    m.diffuse_color = base = linear(color)
    nodes = m.node_tree.nodes
    wire = m.node_tree.links.new
    surface = nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = base
    surface.inputs['Roughness'].default_value = .24 if color in glass else .74
    surface.inputs['Metallic'].default_value = .48 if color in (zinc,nickel,gold,copper,tar) else .05
    if color in lamps:
        surface.inputs['Emission Color'].default_value = base
        surface.inputs['Emission Strength'].default_value = 1.9
        return m
    def node(name, x, y):
        n = nodes.new(name)
        n.location = (x,y)
        return n
    pos = node('ShaderNodeNewGeometry',-1000,30)
    noise = node('ShaderNodeTexNoise',-790,30)
    noise.inputs['Scale'].default_value = 2.8
    noise.inputs['Detail'].default_value = 7
    noise.inputs['Roughness'].default_value = .69
    wire(pos.outputs['Position'],noise.inputs['Vector'])
    patina = node('ShaderNodeValToRGB',-510,50)
    low, high = patina.color_ramp.elements
    low.position, high.position = .26, .57
    low.color = tuple(c*.39 for c in base[:3])+(1,)
    high.color = base
    wire(noise.outputs['Fac'],patina.inputs[0])
    wire(patina.outputs['Color'],surface.inputs['Base Color'])
    bump = node('ShaderNodeBump',-400,-210)
    bump.inputs['Strength'].default_value = .12 if color in glass else .33
    bump.inputs['Distance'].default_value = .024
    wire(noise.outputs['Fac'],bump.inputs['Height'])
    wire(bump.outputs['Normal'],surface.inputs['Normal'])
    return m

def collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(c)
    return c

templates = {}
masters = collection('00   /   MODULES   ·   edit linked meshes here')
masters.hide_render = True
verts, faces, pigments = [], [], []
def prism(bottom, top, color):
    """Parallel polygons wound CCW when viewed from their positive end."""
    start, n = len(verts), len(bottom)
    verts.extend(bottom)
    verts.extend(top)
    a = list(range(start,start+n))
    b = list(range(start+n,start+2*n))
    faces.extend([a[::-1],b])
    for i in range(n):
        j = (i+1)%n
        faces.append([a[i],a[j],b[j],b[i]])
    pigments.extend([color]*(n+2))

def panel(xy,z,d,color):
    prism(*[[(x,y,z+s*d*.5) for x,y in xy] for s in signs],color)

def box(x,y,z,w,h,d,c):
    assert min(w,h,d)>0
    panel([(x+w*i*.5,y+h*j*.5) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],z,d,c)

def beam(a,b,w,d,c):
    a,b = Vector(a), Vector(b)
    along = (b-a).normalized()
    ref = Vector((0,0,1)) if abs(along.z)<.94 else Vector((0,1,0))
    u = along.cross(ref).normalized()
    v = along.cross(u)
    ends = [p+u*(i*w*.5)+v*(j*d*.5) for p in (a,b)
            for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    prism(ends[:4],ends[4:],c)

def drum(x,y,z,r,h,c,n=16,top=None):
    top = r if top is None else top
    def loop(level,radius):
        return [(x+radius*cos(2*pi*i/n),level,z-radius*sin(2*pi*i/n)) for i in range(n)]
    prism(loop(y-h*.5,r),loop(y+h*.5,top),c)

def ring(x,y,z,r,s,h,c,n=18):
    for i in range(n):
        a,b = i*2*pi/n,(i+1)*2*pi/n
        beam((x+r*cos(a),y,z+r*sin(a)),(x+r*cos(b),y,z+r*sin(b)),s,h,c)

def finish(name, size=(1,1,1), parent=None, pos=(0,0,0), tag=True):
    # Game-space vertices are converted to Blender's Z-up convention.
    data = bpy.data.meshes.new(name)
    coords = [(x/size[0],-z/size[2],y/size[1]) for x,y,z in verts]
    data.from_pydata(coords,[],faces)
    slots = {c:i for i,c in enumerate(dict.fromkeys(pigments))}
    for c in slots:
        data.materials.append(paint(c))
    data.polygons.foreach_set('material_index',[slots[c] for c in pigments])
    data.update()
    assert not data.validate(verbose=True), name
    o = bpy.data.objects.new(name,data)
    (parent or masters).objects.link(o)
    if tag:
        idx = len(templates)
        o.location = ((idx%8-3.5)*14,82+(idx//8)*11,0)
        o['dt_origin'] = tuple(o.location)
        o['dt_model'] = 'kit-'+name
        o['Dimensions at placement (m)'] = size
        templates[name] = o
    else:
        o.location = pos
    verts.clear()
    faces.clear()
    pigments.clear()
    return o

# Exterior profiles. The outside of a facade is +Z. Recesses are modelled
# in relief to avoid changing the collision shell or blocking real windows.
def details():
    panel([(-.5,0),(.5,0),(.5,1),(-.5,1)],.012,.026,0xf8f6ed)
    for y,h,c in [(.026,.052,0xaca79d),(.066,.028,0xd6d4ca),(.966,.066,0xd3d0c7)]:
        box(0,y,.026,1,h,.008,c)
    finish('course')
    for name in ['hood','crown','channel','stool']:
        decor = name=='crown'
        if name=='stool':
            box(0,.145,.084,1,.114,.243,sand)
            box(0,.072,.078,.965,.054,.152,grout)
            box(0,.225,.13,1.01,.053,.305,pearl)
            for s in signs:box(.4*s,.028,.07,.079,.137,.124,sand)
        elif name=='channel':
            box(0,.14,.058,1,.26,.085,slate)
            for y in [.04,.25]:box(0,y,.113,1.02,.047,.256,zinc)
            for i in range(5):
                box((i-2)*.225,.14,.11,.024,.18,.124,tar)
        else:
            for y,d,w,h,c in [
                (.056,.15,.979,.088,copper if decor else sand),
                (.149,.128,.956,.137,tar if decor else pearl),
                (.228,.18,.988,.039,gold if decor else sand),
                (.276,.238,1,.061,copper if decor else pearl),
                (.321,.252,1.015,.032,green if decor else zinc)]:
                box(0,y,d*.42,w,h,d,c)
            if decor:
                for i in range(-6,7):
                    box(i*.072,.138,.14,.031,.098,.064,gold)
        finish(name)
    for name in ('reed','jamb'):
        h=3.3 if name=='jamb' else 3.75
        box(0,h/2,.068,.236,h,.178,0x483933)
        for x in (-.093,.093):
            box(x,h/2,.182,.027,h,.066,copper)
        box(0,h/2,.163,.081,h-.24,.034,green)
        for y,w,height,c in [(.223,.31,.43,tar),(.462,.324,.056,gold),
                             (h-.23,.29,.115,copper),(h-.133,.35,.071,gold),(h-.053,.39,.063,tar)]:
            box(0,y,.117,w,height,.266,c)
        for i in range(-2,3):
            height = .68-abs(i)*.133
            box(i*.055,h-.26-height/2,.225,.025,height,.03,gold)
        finish(name)
    for i in range(10):
        w=.401 if i%2 else .497
        box(.201-w/2,.19+i*.38,.032,w,.363,.11,sand if i%3 else grout)
        box(.201-w/2,.338+i*.38,.093,w-.012,.03,.028,pearl)
    finish('quoin')
    for x,c,r in [(-.109,oxide,.073),(.112,zinc,.048)]:
        drum(x,1.9,.12,r,3.8,c,8)
        for y in [.32,3.29]:
            drum(x,y,.12,r+.037,.101,tar,8)
            box(x,y,.026,.204,.119,.115,zinc)
    box(0,.71,.097,.432,.394,.156,tar)
    box(0,.712,.188,.39,.344,.049,slate)
    box(0,.77,.222,.265,.069,.022,ochre)
    finish('riser')
    box(0,1.162,.033,.136,2.304,.112,slate)
    for y in [.14,1.18,2.16]:
        box(0,y,.123,.174,.161,.084,tar)
        box(0,y,.186,.065,.065,.073,zinc)
    finish('brace')
    box(0,1.17,.055,.451,2.34,.091,reed)
    for side in signs:box(.2*side,1.17,.114,.063,2.34,.068,green)
    for i in range(12):box(0,.139+i*.189,.112,.343,.146,.079,green if i%3 else reed)
    for y in [.28,2.02]:box(0,y,.166,.427,.049,.035,tar)
    finish('shutter')

def sashes():
    for kind in ['sash','shut','mill']:
        mill=kind=='mill'
        w=2.23 if mill else 1.78
        h=1.89
        frame = zinc if mill else sand
        nx,nv = (5,3) if mill else (3,4)
        box(0,h/2,.032,w+.153,h+.166,.079,ebony)
        for i in range(nx):
            for j in range(nv):
                x,y = ((i+.5)/nx-.5)*w,(j+.5)*h/nv
                c = rng.choice(glass if rng.random()>.12 else lamps)
                if j==0 and not mill:c = glass[2]
                box(x,y,.073,w/nx-.012,h/nv-.011,.021,c)
        for i in range(nx+1):
            outer=i in (0,nx)
            box((i/nx-.5)*w,h/2,.105,.088 if outer else .033,h+.121,.13 if outer else .058,frame if outer else tar)
        for i in range(nv+1):
            outer=i in (0,nv)
            box(0,i*h/nv,.121,w+.083,.086 if outer else .047,.094 if outer else .049,frame if outer or i==2 else tar)
        for y,c,d in [(-.09,grout,.337),(h+.09,frame,.229),(h+.163,tar,.28)]:
            box(0,y,d*.4,w+.364,.101,d,c)
        if not mill:
            for s in signs:
                x=s*(w/2+.177)
                box(x,h/2,.046,.235,h+.069,.093,green)
                for y in [.19,h-.18]:box(x,y,.104,.227,.07,.045,tar)
        if kind=='shut':
            for i,(l,r) in enumerate([(.07,.68),(1.38,.26),(1.16,1.47)]):
                z=.192+i*.058
                beam((-1.08,l,z),(1.04,r,z),.225,.055,[timber,chestnut,grout][i])
                for j in [-1,1]:box(j*.934,(l+r)/2+j*(r-l)*.44,z+.034,.047,.047,.021,tar)
        finish(kind)

# Each roof is authored at full size and normalized for placement by
# roof.cover. Keep the ridge, vault, twin peaks and lip heights on survey.
def skylights():
    for name,w,h,d in [('gable',8,2.75,11),('market',11.02,1.65,4.2),
                       ('terminal',8.21,2.68,6.64),('lights',8.98,1.87,5)]:
        church=name=='gable'
        if church: profile=[(-w/2,.37),(0,h+.04),(w/2,.37)]
        elif name=='terminal':profile=[(w*i/24,h-1.72*(i/12)**2) for i in range(-12,13)]
        elif name=='market':profile=[(i*w/4,h if i%2 else .41) for i in range(-2,3)]
        else:profile=[(-w/2,h-.24),(w/2,h-.24)]
        panel([(-w/2,0),(w/2,0)]+list(reversed(profile)),0,d,tar if not church else zinc)
        for i,((x,y),(u,v)) in enumerate(zip(profile,profile[1:])):
            zmax=d/2+.122
            c = slate if church else (blue if i%2 else green)
            # Standing seams and a protruding fascia on both end caps.
            beam((x,y-.064,0),(u,v-.064,0),.133,d+.232,c)
            for side in signs:
                z = side*zmax
                beam((x,y-.056,z),(u,v-.056,z),.172,.109,pearl if church else nickel)
            for j in range(round(d/.96)+1):
                z=(j/round(d/.96)-.5)*d
                beam((x,y+.016,z),(u,v+.016,z),.056,.061,zinc if not church else tar)
        if church:
            box(0,h+.057,0,.204,.115,d+.41,tar)
            for s in signs:
                z=s*(d/2+.053)
                for x in range(-3,4):
                    top=h-(h-.33)*abs(x)*2/w-.19
                    box(x,top*.5,z,.062,top,.091,sand)
                box(0,1.36,z+s*.08,1.48,1.09,.111,ebony)
                for i in range(6):
                    box(0,.921+.171*i,z+s*.15,1.359,.089,.179,sand)
                for x in [-.737,.737]:box(x,1.36,z+s*.18,.11,1.22,.152,pearl)
        else:
            for s in signs:
                z=s*(d/2+.022)
                n=round(w/.78)
                for i in range(n):
                    x=w*((i+.5)/n-.5)
                    top=next(y+(v-y)*(x-t)/(u-t) for (t,y),(u,v) in zip(profile,profile[1:]) if t<=x<=u)
                    height=top-.48
                    if height<.14:continue
                    tint=rng.choice(glass+lamps[:1])
                    box(x,.205+height/2,z,w/n-.082,height,.036,tint)
                    if height>1.12:box(x,.92,z+s*.028,w/n,.054,.072,tar)
                box(0,.15,z,w+.045,.246,.123,jade)
            if name=='lights':
                for x in (-2.2,0,2.2):
                    beam((x-1.4,h-.224,0),(x+.31,h-.026,0),.088,d-.55,slate)
                    box(x+.245,h-.141,0,.124,.274,d-.56,glass[1])
            if name=='market':
                for x in [-w/4,w/4]:box(x,h,0,.162,.096,d+.31,zinc)
        finish(name,(w,h,d))

    box(0,1.403,0,1.16,2.806,1.469,0xd5bda6)
    for y,h,w in [(.19,.36,1.23),(2.36,.12,1.198),(2.57,.26,1.24),(2.736,.099,1.34)]:
        box(0,y,0,w,h,w+.318,0xb8ada0)
    for s in signs:
        drum(0,2.91,.38*s,.219,.255,0xaa5437,14,.26)
        drum(0,3.041,.38*s,.19,.013,ebony,14)
    finish('flue',(1.21,3.04,1.51))

def condenser(name,w,h,d,rows,cols):
    box(0,h*.465,0,w-.08,h*.88,d-.09,zinc)
    for y,p,c in [(.068,.136,tar),(h*.144,.074,nickel),(h*.863,.081,tar),(h*.92,.094,nickel)]:
        box(0,y,0,w,p,d,c)
    # Recessed coil packs, slatted rail, service panel and top fan grilles.
    n=round(w/1.82)
    for s in signs:
        z=s*(d/2-.008)
        for i in range(n):
            x=w*((i+.5)/n-.5)
            box(x,h*.504,z,w/n-.126,h*.58,.056,shadow)
            for j in range(6):
                box(x,h*(.252+j*.102),z+s*.039,w/n-.163,h*.037,.084,slate)
        x=s*w/2
        for j in range(2):
            box(x,h*.492,d*(j-.5)*.471,.093,h*.614,d*.438,tar)
            box(x+s*.039,h*.492,d*(j-.5)*.471,.044,h*.558,d*.412,zinc)
        box(x+s*.086,h*.59,0,.05,.13,.28,ochre)
        for z in [-d*.39,d*.39]:box(x+s*.082,h*.51,z,.035,.24,.053,ebony)
    r=min(d/rows,w/cols)*.396
    for row in range(rows):
        for col in range(cols):
            x=(col+.5-cols/2)*w/cols
            z=(row+.5-rows/2)*d/rows
            drum(x,h*.966,z,r,.045,shadow,20)
            for j in range(6):
                a=pi*j/3
                beam((x,h*.971,z),(x+r*cos(a),h*.971,z+r*sin(a)),.048,.055,slate)
            for f in [.59,.98]:ring(x,h*.983,z,r*f,.029,.036,nickel,12)
            drum(x,h*.991,z,r*.246,.046,zinc,8)
    finish(name,(w,h,d))

def stackwork():
    for name,h,r,offsets in [('stack',6.6,1.18,[0]),('stoves',3.56,.42,[-.85,.85]),('filter',3.84,2.824,[0])]:
        tank=name=='filter'
        for x in offsets:
            top=1 if tank else .75
            drum(x,h*.48,0,r,h*.96,zinc if tank else oxide,24,r*top)
            for t,q,c in [(.04,.08,tar),(.184,.023,slate),(.69,.018,tar),
                          (.788,.084,green if tank else pearl),(.925,.018,tar),(.968,.048,zinc)]:
                a=r*(1-t*(1-top))
                drum(x,t*h,0,a*1.054,h*q,c,24)
            if tank:
                drum(x,.974*h,0,r*.99,.174,nickel,28,r*.91)
                drum(x,h,0,.92,.071,slate,20)
                # Inspection ports with cast flange and bolts.
                for s in signs:
                    bx=x+s*r*.575
                    bz=r*.85
                    for z,c,d in [(bz,tar,.413),(bz+.18,nickel,.159),(bz+.261,green,.062)]:
                        points=[(bx+.387*cos(i*pi/8),1.73+.387*sin(i*pi/8)) for i in range(16)]
                        panel(points,z,d,c)
                    for i in range(8):
                        a=i*pi*.25
                        box(bx+.31*cos(a),1.73+.31*sin(a),bz+.312,.063,.063,.077,nickel)
                for i in range(20):
                    a=i*pi*.1
                    drum(x+r*cos(a),1.56,r*sin(a),.036,2.64,slate,6)
            else:
                drum(x,h*.998,0,r*.668,.034,ebony,24)
                if name=='stack':
                    for i in range(9):
                        a=i*pi*2/9
                        beam((x+r*cos(a),.22,r*sin(a)),(x+r*top*cos(a),h*.915,r*top*sin(a)),.041,.037,timber)
        finish(name,{'stack':(2.43,h,2.43),'filter':(5.73,h,5.73),'stoves':(2.59,h,.88)}[name])

def towers():
    # Venetian belfry. Lofted cap tapers to the summit of the survey box.
    box(0,2.69,0,3.466,5.38,3.466,0xb79f83)
    box(0,5.99,0,3.068,1.86,3.068,shadow)
    for s in signs:
        for t in signs:
            box(s*1.596,3.48,t*1.596,.399,6.96,.399,sand)
            box(s*1.712,5.959,t*1.712,.109,1.724,.109,grout)
        for axis in range(2):
            def face(x,y,z,w,h,d,col):
                if axis:box(z*s,y,x,d,h,w,col)
                else:box(x,y,z*s,w,h,d,col)
            for x in [-.923,0,.923]:
                face(x,2.52,1.741,.511,3.484,.118,grout)
                face(x,2.52,1.804,.352,3.334,.033,slate)
                face(x,2.52,1.83,.272,3.142,.04,glass[0])
                for y in [1.85,3.22]:face(x,y,1.84,.344,.039,.072,sand)
            for i in range(9):face(0,5.41+.166*i,1.575,2.92,.087,.163,copper)
            for x in [-.51,.51]:face(x,6.08,1.681,.12,1.782,.143,sand)
    for y,w,h,c in [(.189,3.87,.38,slate),(4.731,3.763,.124,sand),
                    (4.986,3.916,.371,grout),(5.209,3.989,.141,sand),
                    (6.976,3.874,.23,sand),(7.151,3.969,.155,green)]:
        box(0,y,0,w,h,w,c)
    def square(r,y):return [(i*r,y,j*r) for i,j in [(-1,1),(1,1),(1,-1),(-1,-1)]]
    prism(square(1.932,7.228),square(.733,8.16),green)
    prism(square(.733,8.16),square(.35,8.713),jade)
    for p,q in zip(square(1.906,7.246),square(.751,8.177)):beam(p,q,.051,.059,copper)
    box(0,8.731,0,.753,.124,.753,gold)
    finish('belfry',(3.92,8.79,3.92))

    for name,w,h,d,n in [('watch',4.36,4.55,4.36,3),('salon',10.44,3.24,10.44,7)]:
        watch=name=='watch'
        box(0,h*.394,0,w-.47,h*.782,d-.47,red if watch else sand)
        for s in signs:
            for axis in range(2):
                def front(x,y,z,sx,sy,sz,c):
                    if axis:box(z*s,y,x,sz,sy,sx,c)
                    else:box(x,y,z*s,sx,sy,sz,c)
                for i in range(n):
                    x=((i+.5)/n-.5)*(w-.7)
                    face=w*.5-.219
                    width=(w-.7)/n-.26
                    front(x,.553*h,face,width,.306*h,.061,ebony)
                    front(x,.553*h,face+.046,width-.129,.272*h,.05,rng.choice(lamps+glass[:2]))
                    front(x,.607*h,face+.092,width,.048,.058,tar)
                    front(x,.554*h,face+.09,.048,h*.276,.071,tar)
                    front(x,.387*h,face+.043,width+.113,.083,.252,pearl)
                for i in range(n+1):
                    x=(i/n-.5)*(w-.7)
                    front(x,h*.38,w*.5-.169,.167,h*.726,.223,sand if watch else grout)
        for y,f,sy,c in [(.066,1,.112,slate),(.327,.969,.042,grout),(.362,.993,.028,pearl),
                         (.755,.989,.068,sand),(.8,1,.033,green),(.851,.913,.084,slate),
                         (.915,.79,.056,green),(.969,.71,.062,tar)]:
            box(0,y*h,0,w*f,h*sy,d*f,c)
        finish(name,(w,h,d))

    # Signal light, including the narrow gallery around the lantern.
    drum(0,2.16,0,1.157,4.32,pearl,24,.795)
    for y,r,h,c,tip in [(.27,1.218,.54,tar,1.217),(.736,1.15,.144,red,1.15),
                        (2.209,1.027,.671,red,.962),(4.021,.869,.252,red,.87),
                        (4.238,.908,.248,shadow,1.2),(4.412,1.235,.12,nickel,1.235),
                        (5.174,.723,1.44,lamps[1],12*.06025),(5.896,.963,.154,tar,.963),
                        (6.177,.935,.437,red,.206)]:
        drum(0,y,0,r,h,c,24,tip)
    for i in range(12):
        a=2*pi*i/12
        drum(.752*cos(a),5.209,.752*sin(a),.045,1.432,tar,7)
        drum(1.167*cos(a),4.913,1.167*sin(a),.026,.904,shadow,6)
    ring(0,5.362,0,1.167,.038,.044,shadow)
    for y in [5.014,5.5]:drum(0,y,0,.763,.058,tar,18)
    finish('beacon',(2.48,6.4,2.48))

def gantries():
    for s in signs:
        box(0,.14,3.056*s,.61,.28,.43,tar)
        beam((0,.17,3.061*s),(0,4.53,0),.323,.36,ochre)
        beam((0,1.2,1.78*s),(0,2.912,0),.128,.17,copper)
        box(0,.718,1.479*s,.373,.143,2.924,ochre)
    box(0,2.371,0,.436,4.738,.381,ochre)
    for y in [.246,.52,.79,4.51]:box(0,y,0,.543,.143,.486,tar)
    finish('davit',(.62,4.74,6.55))
    box(0,4.816,0,11.226,.477,.596,ochre)
    for y in [4.582,5.066]:box(0,y,0,11.27,.068,.756,copper)
    for i in range(-9,10):box(.59*i,4.876,0,.048,.489,.72,oxide)
    for s in signs:
        beam((s*4.3,2.968,0),(s*2.565,4.666,0),.18,.273,ochre)
        box(s*5.433,4.823,0,.188,.576,.778,tar)
    box(.58,4.38,0,1.124,.388,.492,tar)
    for side in signs:box(.58+.222*side,3.794,0,.04,.981,.043,ebony)
    box(.58,3.308,0,.617,.206,.32,ochre)
    finish('derrick')
    box(0,1.911,0,.13,3.814,.287,zinc)
    for s in signs:box(s*.117,1.91,0,.062,3.82,.35,slate)
    for y in [.173,.316,3.66]:box(0,y,0,.37,.089,.403,tar)
    finish('buspost',(.3,3.82,.35))
    for s in signs:
        z=s*3.91
        box(0,3.763,z,11.08,.243,.261,slate)
        for y in [3.64,3.893]:box(0,y,z,11.123,.083,.405,zinc)
        for x in [-3.1,0,3.1]:
            drum(x,4.346,z,.147,.906,nickel,10)
            for i in range(5):drum(x,4.06+i*.157,z,.278,.092,green,12,.191)
            drum(x,4.809,z,.181,.135,copper,10)
    for x in [-3.1,0,3.1]:box(x,4.823,0,.106,.114,7.817,copper)
    finish('busbar')

details()
sashes()
skylights()
condenser('condenser',3.25,1.31,2.36,1,2)
condenser('duct',1.91,1.55,4.58,2,1)
condenser('freezer',13.585,2.06,4.39,1,4)
towers()
gantries()
stackwork()
print('Created',len(templates),'modules,',sum(len(p.vertices)-2 for t in templates.values() for p in t.data.polygons),'triangles')
# Build linked examples from the actual, deterministic level surveys. Execute
# only districtPlan; its runtime dependency on the Three.js loader is removed.
plan_source = """
import {readFileSync} from 'node:fs';
import {Match} from './server/simulation.mjs';
const source=readFileSync('src/tide/district-kit.js','utf8').replace(/^import .*$/gm,'');
const {districtPlan}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const out={};
for(const id of ['ashfield','vesper','town','pier','blackwater']){
  const a=new Match('ABC234',false,id,false,4).arena;
  out[id]=a.houses.map(h=>{
    const {name,x,z,w,d,style,stair,doors,windows}=h;
    const wings=h.wings.map(({x,z,w,d,h})=>({x,z,w,d,h}));
    const panels=h.pieces.filter(b=>['wall','partition','sill','lintel','transom','stairwall','stairrail'].includes(b.kind));
    const {cover,access}=a.roofs[h.index];
    return {name,x,z,w,d,style,stair,doors,windows,wings,panels,cover,access,parts:districtPlan(a,h)};
  });
}
console.log(JSON.stringify(out));
"""
lots = json.loads(subprocess.check_output(['node','--input-type=module','-e',plan_source],cwd=ROOT,text=True))
examples = collection('01   /   SURVEY   ·   23 playable structures')
studio = collection('02   /   LIGHT   ·   preview rig')
built = {}
colors = {
    'ashfield':[0xc8c0a5,0xbfc3ba,0xe3c687,0x90a9a6,0xad765a,0xbba781],
    'vesper':[0xd9be98,0xc5987e,0xdfb59d,0x8fa4a1,0xdaa472],
    'town':[oxide,green,timber,0x764e41],
    'pier':[red,blue,0x768c83,slate],
    'blackwater':[oxide,0x847650,0x526a78,0x447169]
}
placed = 0
tints = set()
def build_lot(group,district,lot,offset):
    global placed
    name=lot['name']
    c=collection(name,group)
    pivot=bpy.data.objects.new(name,None)
    pivot.empty_display_type='PLAIN_AXES'
    pivot.empty_display_size=1.5
    c.objects.link(pivot)
    pivot.location=offset
    built[name]=Vector(offset)
    x,z,w,d=[lot[k] for k in ('x','z','w','d')]
    primary=colors[district][lot['style']]
    accent=pearl if district=='ashfield' else copper if district=='vesper' else tar
    # Shell, true stair void, stairs and wings. Openings remain open at
    # exactly the points used for wall jumps, doors, vaults and breaches.
    for b in lot['panels']:
        width,depth,height=b['w'],b['d'],b['h']
        if min(width,depth,height)<=.001:continue
        outer=b['kind'] in ('wall','sill','lintel')
        material=primary if outer else grout
        if b.get('rail'):
            box(b['x'],b['bottom']+.454,b['z'],width,.896,depth,accent)
            continue
        box(b['x'],b['bottom']+height*.5,b['z'],width,height,depth,material)
        if b['kind']=='wall':
            sy=.194 if district=='ashfield' else 1.14
            box(b['x'],b['bottom']+sy*.5,b['z'],width+.064,sy,depth+.064,accent)
            box(b['x'],b['bottom']+sy,b['z'],width+.068,.066,depth+.068,nickel)
    box(x,-.092,z,w+.081,.184,d+.081,grout)
    box(x,7.805,z,w+.194,.462,d+.194,slate)
    for level in [3.827,7.66]:
        for side in signs:
            for y,s,h,color in [(-.099,.17,.209,accent),(.041,.229,.081,nickel)]:
                box(x,level+y,z+side*d*.5,w+2*s,h,s*2,color)
                box(x+side*w*.5,level+y,z,s*2,h*.968,d,color)
    for q in lot['doors']+lot['windows']:
        win='floor' in q and q['floor']>0 and q in lot['windows']
        y=q.get('floor',0)
        dx,dz=q['dx'],q['dz']
        across=q['width']
        def opening(u,j,depth,length,height,thickness,color):
            box(q['x']+u*dz+dx*depth,y+j,q['z']-u*dx+dz*depth,
                length if dz else thickness,height,thickness if dz else length,color)
        for side in signs:
            opening(side*(across*.5+.035),2.03 if win else 1.61,0,.104,2.486 if win else 3.22,.484,accent)
        opening(0,3.242,0,across+.156,.143,.483,accent)
        if not win:
            opening(0,3.16,.196,across*.6,.078,.137,lamps[0])
    a=lot['stair']
    def landing(l,r,n,f):
        if r-l>.01 and f-n>.01:box((l+r)/2,3.702,(n+f)/2,r-l,.196,f-n,grout)
    landing(x-w*.5,a['x0'],z-d*.5,z+d*.5)
    landing(a['x1'],x+w*.5,z-d*.5,z+d*.5)
    landing(a['x0'],a['x1'],z-d*.5,a['z0'])
    landing(a['x0'],a['x1'],a['z1'],z+d*.5)
    for i in range(21):
        sy=(i+1)*3.8/21
        sz=a['z']+a['d']*a['dir']*((i+.5)/21-.5)
        box(a['x'],sy-.111,sz,a['w'],.222,a['d']/21+.024,timber)
        box(a['x'],sy-.036,sz-a['dir']*a['d']/42,a['w'],.072,.05,sand)
    for b in lot['wings']:
        box(b['x'],b['h']-.101,b['z'],b['w']+.213,.202,b['d']+.213,slate)
        box(b['x'],b['h']-.211,b['z'],b['w']+.37,.094,b['d']+.37,accent)
    for b in lot['cover']:
        if b['kind']=='equipment':continue
        box(b['x'],8.04+b['h']/2,b['z'],b['w'],b['h'],b['d'],zinc)
        box(b['x'],8.04+b['h']-.062,b['z'],b['w']+.072,.124,b['d']+.072,tar)
    for ladder in lot['access']:
        dx,dz=ladder['dx'],ladder['dz']
        lx,lz=ladder['x']+.111*dx,ladder['z']+.111*dz
        for side in signs:drum(lx+side*.42*dz,4.53,lz-side*.42*dx,.051,8.72,tar,8)
        for i in range(23):box(lx,.34+i*.342,lz,.83 if dz else .07,.062,.83 if dx else .07,copper)
    shell=finish(name+' / Cut shell',parent=c,pos=(-x,z,0),tag=False)
    shell.parent=pivot
    for part,px,py,pz,sx,sy,sz,yaw,finish_key,tint in lot['parts']:
        assert all(math.isfinite(n) for n in (px,py,pz,sx,sy,sz,yaw)) and min(sx,sy,sz)>0
        t=templates[part]
        inst=bpy.data.objects.new(name+' / '+part,t.data)
        c.objects.link(inst)
        inst.parent=pivot
        inst.location=(px-x,z-pz,py)
        inst.rotation_euler.z=yaw
        inst.scale=(sx,sz,sy)
        inst['Game finish']=finish_key
        if tint!=0xffffff:
            inst.material_slots[0].link='OBJECT'
            inst.material_slots[0].material=paint(tint)
        tints.add(part)
        placed+=1

for j,(id,homes) in enumerate(lots.items()):
    area=collection(f'{j+1:02d}  {id.title()}',examples)
    for i,lot in enumerate(homes):
        build_lot(area,id,lot,((i+.5-len(homes)/2)*37,(j-2)*38,0))
assert set(templates)==tints and len(built)==23
print('Placed',placed,'linked details across',len(built),'buildings')
box(0,-.34,0,254,.308,246,slate)
for j,homes in enumerate(lots.values()):
    for i,lot in enumerate(homes):
        px,py,pz=built[lot['name']]
        box(px,-.202,-py,33.2,.101,34.2,grout)
        for z in [-16.72,16.72]:
            for n in range(-6,7):
                box(px+n*2.55,-.156,-py+z,2.52,.052,.55,sand)
finish('Preview / paving',parent=studio,tag=False)
scene.world = bpy.data.worlds.new('North coast / overcast')
scene.world.use_nodes=True
background=scene.world.node_tree.nodes['Background']
background.inputs['Color'].default_value=(.4,.515,.61,1)
background.inputs['Strength'].default_value=.55
def sun(name,direction,power,color):
    data=bpy.data.lights.new(name,'SUN')
    data.energy=power
    data.color=color
    data.angle=.112
    obj=bpy.data.objects.new(name,data)
    studio.objects.link(obj)
    obj.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler()
sun('Sun / shore',(-1,.41,-.82),2.42,(1,.83,.66))
sun('Sky / rim',(.39,-1,-.48),1.12,(.56,.728,1))
def camera(label,building,relative,height):
    data=bpy.data.cameras.new(label)
    data.lens=38
    obj=bpy.data.objects.new(label,data)
    studio.objects.link(obj)
    target=built[building]
    obj.location=target+Vector(relative)
    obj.rotation_euler=(target+Vector((0,0,height))-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj

for name in ['Pine Lodge','Ivory Wing','Fire Hall','Fish Market','Grand Hotel','Cold Store',
             'Signal House','Ferry Hall','Boiler House','Workshop','Water Lab','Bell Court']:
    scene.camera=camera('Inspect / '+name,name,(26,-29,19),5.4)
scene.render.engine='CYCLES'
scene.cycles.samples=20
scene.cycles.use_denoising=False
scene.render.resolution_x=1600
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
if bpy.context.screen:
    for area in bpy.context.screen.areas:
        if area.type!='VIEW_3D':continue
        view=area.spaces.active
        view.clip_end=1400
        view.shading.color_type='MATERIAL'
        view.shading.show_cavity=True
        view.shading.cavity_type='BOTH'
        view.shading.show_shadows=True
        view.overlay.show_overlays=False
        view.region_3d.view_distance=41
        view.region_3d.view_location=built['Bell Court']+Vector((0,0,5))
        view.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
        view.region_3d.view_perspective='PERSP'
notes=bpy.data.texts.new('README / District kit')
notes.write("""DEAD TIDE     /     ARCHITECTURE
00     The masters are linked to each demonstration building. Enter Edit
       Mode on any linked part to propagate a mesh change to every use.
       The master dt_model and dt_origin custom properties define export.
01     Twenty-three building surveys, grouped by map. Select the parent
       empty to move an assembly. Cut shells, stairs, fixed rails and
       ladders illustrate openings and traversal. They remain procedural
       in the live game to keep collision and demolition in agreement.
02     Preview cameras, lights and paving are for inspection only.
       Runtime materials use the game's existing scanned textures.
Save the scene and run blender/export.py -- architecture in background
mode to rebake hand edits, then rebuild the game. Running architecture.py
again regenerates this file and replaces manual edits.
""")
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'architecture.blend'),compress=True)
