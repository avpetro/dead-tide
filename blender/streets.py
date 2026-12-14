"""Street furniture, paving and skyline architecture for Dead Tide.
Run from the game root in Blender 4.3. Distances are metres. Facades face +Z
in the game (-Y in Blender). The street meshes keep painted pigment in Color.
"""
import bpy
from pathlib import Path
from math import cos, sin, pi, exp
from mathutils import Vector
from random import Random

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.name = 'Dead Tide  /  Street department'
rng = Random(63159)
sides = (-1,1)
tau = pi*2
slate, tar, soot, zinc, cream, sand = 0x4c5155,0x242b30,0x313130,0x829598,0xe3dac0,0xbbae97
shale, flint, oak, brick, moss = 0x81796e,0x998b78,0x76523d,0x894936,0x5f6e60
green, copper, brass, ember, enamel = 0x3a615c,0x936544,0xd0a267,0xe68c34,0x50626c
midnight, rust, ivory, soot2 = 0x222932,0x8c5440,0xf0eaca,0x364549
glass = [0x263442,0x364452,0x1c2731,0x475362,0x3a505b,0x2f3d42,0x636769,0xe6ad61]

def colors(c):
    return tuple((((c>>i)&255)/255)**2.2 for i in (16,8,0))

def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

def finish(name,metal,rough,lit=False):
    m = bpy.data.materials.new(name)
    m.use_nodes=True
    tree = m.node_tree
    surface=tree.nodes.get('Principled BSDF')
    surface.inputs['Roughness'].default_value=rough
    surface.inputs['Metallic'].default_value=metal
    def node(kind,x,y):
        n=tree.nodes.new('ShaderNode'+kind)
        n.location=(x,y)
        return n
    wire=tree.links.new
    pigment = node('VertexColor',-750,260)
    pigment.layer_name='Color'
    if lit:
        wire(pigment.outputs['Color'],surface.inputs['Base Color'])
        wire(pigment.outputs['Color'],surface.inputs['Emission Color'])
        surface.inputs['Emission Strength'].default_value=1.5
    else:
        noise=node('TexNoise',-750,0)
        noise.inputs['Scale'].default_value=8 if metal else 3.6
        noise.inputs['Detail'].default_value=6
        noise.inputs['Roughness'].default_value=.73
        tex=node('TexCoord',-970,0)
        wire(tex.outputs['Object'],noise.inputs['Vector'])
        mix=node('MixRGB',-385,255)
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=.38
        wire(pigment.outputs['Color'],mix.inputs[1])
        wire(noise.outputs['Fac'],mix.inputs[2])
        wire(mix.outputs['Color'],surface.inputs['Base Color'])
        bump=node('Bump',-355,-110)
        bump.inputs['Strength'].default_value=.34
        bump.inputs['Distance'].default_value=.02 if metal else .053
        wire(noise.outputs['Fac'],bump.inputs['Height'])
        wire(bump.outputs['Normal'],surface.inputs['Normal'])
    return m

stucco=finish('Mineral wash',0,.87)
steel=finish('Aged cast metal',.38,.52)
light=finish('Frosted lanterns',0,.54,True)
vertices,faces,paint=[],[],[]
yaw=0

def shape(points,indices,color):
    start=len(vertices)
    C,S=cos(yaw),sin(yaw)
    vertices.extend((x*C+z*S,y,z*C-x*S) for x,y,z in points)
    base=colors(color)
    weather=rng.uniform(.88,1.05)
    for face in indices:
        faces.append([i+start for i in face])
        paint.append(tuple(c*weather for c in base))

def extrusion(lo,hi,c):
    n=len(lo)
    loops=[list(reversed(range(n))),list(range(n,2*n))]
    for i in range(n):
        j=(i+1)%n
        loops.append([i,j,j+n,i+n])
    shape(lo+hi,loops,c)

def profile(points,z,d,c):
    extrusion(*[[(x,y,z+s*d*.5) for x,y in points] for s in sides],c)

def box(x,y,z,w,h,d,c):
    profile([(x+w*i*.5,y+h*j*.5) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],z,d,c)

def face(x,y,z,w,h,c):
    # Inset glazing and thin paintwork only need the exterior surface.
    shape([(x+w*i*.5,y+h*j*.5,z) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],[[0,1,2,3]],c)

def beam(start,end,w,d,c,n=4):
    a,b=Vector(start),Vector(end)
    f=(b-a).normalized()
    u=f.cross(Vector((0,0,1)) if abs(f.z)<.94 else Vector((1,0,0))).normalized()
    v=f.cross(u)
    ring=[u*(w*i*.5)+v*(d*j*.5) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    if n!=4:ring=[u*(w*cos(tau*i/n)*.5)+v*(d*sin(tau*i/n)*.5) for i in range(n)]
    extrusion(*[[p+delta for delta in ring] for p in (a,b)],c)

def drum(x,y,z,r,h,c,n=12,top=None):
    extrusion(*[[(x+rad*cos(tau*i/n),Y,z-rad*sin(tau*i/n)) for i in range(n)]
                 for rad,Y in [(r,y-h/2),(r if top is None else top,y+h/2)]],c)

def bake(key,name,loc,material=stucco):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y,z in vertices],[],faces)
    mesh.update()
    assert not mesh.validate(verbose=True)
    mesh.materials.append(material)
    colour=mesh.color_attributes.new(name='Color',domain='CORNER',type='FLOAT_COLOR')
    # Patchy lower walls, stained edges, and soot beneath the eaves.
    for face,c in zip(mesh.polygons,paint):
        for i in face.loop_indices:
            x,y,z=vertices[mesh.loops[i].vertex_index]
            f=1+.095*sin(x*3.5+y+z)*cos(z*2.3+y*.49)+.049*sin(y*11+x)
            if wall: f*=1-.31*exp(-.9*max(0,y))
            colour.data[i].color=(*[v*f for v in c],1)
    obj=bpy.data.objects.new(name,mesh)
    group.objects.link(obj)
    obj.location=(loc[0],-loc[2],loc[1])
    obj['dt_origin']=tuple(obj.location)
    obj['dt_model']='street-'+key
    vertices.clear();faces.clear();paint.clear()
    return obj

def sash(x,y,z,w,h,shutters=False,night=False):
    face(x,y,z+.012,w+.25,h+.25,soot)
    face(x,y,z+.022,w+.13,h+.14,cream)
    face(x,y,z+.034,w-.09,h-.09,glass[-1] if night else rng.choice(glass[:7]))
    face(x,y+.19*h,z+.056,w-.03,.079,sand)
    face(x,y,z+.066,.066,h-.04,ivory)
    if shutters:
        for s in sides:
            ux=x+s*(w*.5+.304)
            face(ux,y,z+.021,.39,h+.14,green)
            for step in (-1,0,1):
                face(ux,y+.21*h*step,z+.04,.35,.072,tar)
    box(x,y-h*.5-.112,z+.114,w+.36,.15,.279,sand)

def chimney(x,h,z):
    box(x,h-1.94,z,.87,3.88,.98,brick)
    box(x,h-.189,z,.957,.142,1.06,flint)
    box(x,h,z,1.03,.136,1.15,tar)
    for s in sides:drum(x+s*.18,h+.189,z,.139,.267,brick,7,.17)

def gable(x,h,z,w,d,rise,plaster,roof):
    profile([(x-w*.5,h-.04),(x+w*.5,h-.04),(x,h+rise)],z,d,plaster)
    for s in sides:
        beam((x+s*(w*.5+.37),h-.37*rise*2/w,z),(x,h+rise,z),.23,d+.76,roof)
        for j in sides:
            beam((x+s*(w*.5+.37),h-.37*rise*2/w,z+j*(d*.5+.38)),
                 (x,h+rise,z+j*(d*.5+.38)),.225,.105,sand)
        box(x+s*(w*.5+.34),h-.19,z,.15,.17,d+.65,soot)
    box(x,h+rise+.093,z,.235,.152,d+.94,roof)

def porch(x,y,z,w):
    box(x,.27,z+.95,w,.64,2.14,slate)
    box(x,.59,z+.94,w+.16,.124,2.23,flint)
    box(x,.18,z+2.35,w-.35,.41,.66,flint)
    box(x,.072,z+2.81,w-.77,.18,.46,sand)
    for s in sides:
        u=x+s*(w*.5-.17)
        box(u,y*.5+.31,z+1.869,.21,y-.41,.197,cream)
        box(u,1.1,z+1.869,.329,.88,.31,moss)
        box(u,y-.24,z+1.869,.324,.135,.31,cream)
        beam((u,y-.72,z+1.87),(u-s*.66,y-.095,z+1.87),.114,.155,oak)
    box(x,y,z+.894,w+.223,.267,2.74,cream)
    for s in sides:
        beam((x+s*(w*.5+.09),y+.64,z-.18),(x+s*(w*.5+.09),y+.18,z+2.3),.12,.16,slate)
    # Sloped canopy with a visible lip and lead flashing.
    extrusion(*[[(x-w*.5-.16,y+.14+lift,z+2.31),(x+w*.5+.16,y+.14+lift,z+2.31),
                  (x+w*.5+.16,y+.62+lift,z-.13),(x-w*.5-.16,y+.62+lift,z-.13)] for lift in (0,.144)],slate)

def house(style):
    global yaw
    w,h,z=[(13.3,6.84,4.85),(15,4.71,4.35),(12.3,7.47,4.65)][style]
    c=[0xc1c4ae,0x8ba5a1,0xcf9b80][style]
    box(0,h/2,0,w,h,2*z,c)
    box(0,.338,0,w+.15,.85,2*z+.12,shale)
    for j in sides:
        for s in sides:box(w*.5*j,h*.51,z*s,.144,h*.98,.171,cream)
        box(0,h-.18,z*j,w+.183,.17,.209,cream)
        box(w*.5*j,h-.33,0,.19,.261,2*z+.114,cream)
        box(w*.5*j+.19*j,h*.5,z-.11,.14,h,.165,slate)
    gable(0,h,0,w,2*z,[3.54,3.88,3.93][style],c,[slate,tar,0x73483a][style])
    chimney(4.18,h+3.21,-1.64)
    for angle in range(4):
        yaw=angle*pi/2
        d=z if not angle%2 else w/2
        if angle==0:
            box(0,1.77,d+.121,1.671,2.66,.28,cream)
            face(0,1.762,d+.271,1.39,2.467,[green,brick,midnight][style])
            for u in sides:
                face(u*.292,2.349,d+.28,.43,.68,0x798274)
            porch(0,3.42,d,4.1 if style!=2 else 8.47)
        if angle!=2:
            count=1 if angle else 2
            for j in sides:
                for n in range(count):
                    x=(2.71+n*2.47)*j
                    sash(x,2.19,d,1.44,1.61,n==0,style==0 and j==-1 and not n)
                    if h>6:sash(x,5.11,d,1.49,1.77,not angle and n==1,style==2 and j==1)
        if angle==0 and h>6:sash(0,5.11,d,1.34,1.82,True)
        if angle==0:
            if style!=2:
                sash(0,h+1.257,z,1.17,1.18)
            else:
                for u in sides:sash(1.05*u,h+1.1,z,1.04,1.075)
    yaw=0
    if style==1:
        # Glazed bay and an awning on the single-storey house.
        box(-3.97,1.881,z+.71,3.41,3.762,1.88,cream)
        gable(-3.97,3.76,z+.71,3.41,1.88,1.42,cream,slate)
        for u in (-1,0,1):sash(-3.97+u*.99,2.01,z+1.65,.82,1.89,False,u==1)
    if style==2:
        for s in sides:
            u=s*2.77
            box(u,1.424,z+1.89,2.66,.12,.14,cream)
            for i in range(7):box(u+(i-3)*.367,1.032,z+1.89,.07,.757,.09,cream)

def town(style):
    global yaw
    n=style+2
    h=4+n*2.88
    c=[0xba7554,0xc3a98e,0x9daca4][style]
    box(0,h/2,0,12.58,h,9.6,c)
    box(0,1.964,0,12.71,4,9.73,shale)
    gable(0,h,0,12.6,9.64,2.02,c,0x945344)
    chimney(-4.57,h+2.95,-1.29)
    for y in (.391,3.94,h-.27):
        box(0,y,0,12.91,.236,9.91,sand)
    for i in range(n):
        for j in range(-2,3):
            sash(j*2.43,5.48+2.88*i,4.8,1.081,1.79,i==n-1,rng.random()>.84)
        if i%2==style%2:
            box(0,4.516+2.88*i,5.26,4.32,.168,.927,soot)
            for j in (-2,-1,0,1,2):
                box(j*.99,4.95+2.88*i,5.663,.047,.961,.066,tar)
            box(0,5.418+2.88*i,5.663,4.31,.073,.073,tar)
    for j in sides:
        x=j*3.17
        face(x,1.86,4.883,5.72,3.3,midnight)
        for s in (-1,0,1):
            face(x+s*1.677,1.86,4.921,1.54,2.83,0x5e625d)
            face(x+s*1.677,2.57,4.98,1.54,.083,sand)
        box(x,3.21,5.4,5.68,.31,1.31,[green,brick,soot2][style])
        yaw=j*pi/2
        for i in range(n):
            for u in sides:sash(u*2.05,5.48+2.88*i,6.29,1.18,1.66)
        yaw=0
    sash(0,h+.71,4.821,.74,.819)

def industrial(flooded):
    global yaw
    w,h,d=(19,12,18) if flooded else (14,24,12)
    box(0,h/2,0,w,h,d,0x855443 if flooded else 0x7e8a89)
    box(0,.461,0,w+1.3,2.71,d+1.3,shale)
    if flooded:
        for m in (-1,0,1):
            x=m*w/3
            profile([(x-w/6,h-.16),(x+w/6,h-.16),(x+w/6,h+2.8)],0,d,0xb2ada2)
            beam((x-w/6,h,0),(x+w/6,h+2.91,0),.23,d+.63,tar)
        chimney(-7.14,h+2.92,-5)
        for x in (-7,-2):
            drum(x,15.4,0,.937,14.6,brick,14,.71)
            for y in (17,19,21,22.7):drum(x,y,0,.874,.478,cream)
    else:
        box(1,h+1,1,7,2,5,slate)
        box(1,h+2.16,1,7.5,.32,5.5,cream)
        box(3,h+3.5,1,.21,5.5,.21,tar)
    for side in range(4):
        yaw=side*pi/2
        width,z=(d,w/2) if side%2 else (w,d/2)
        for level in range(3 if flooded else 7):
            y=3.5+level*(3.15 if flooded else 3.02)
            face(0,y,z+.041,width-.65,1.79,midnight)
            for j in range(7):
                face((j-3)*width*.133,y,z+.073,width*.118,1.57,rng.choice(glass))
            box(0,y-.91,z+.087,width,.161,.32,shale)
        for s in sides:box(s*(width/2-.32),h/2,z+.124,.548,h,.461,flint)
    yaw=0

def tower():
    for s in sides:
        for j in sides:
            beam((s*3.22,0,j*3.22),(s*2.23,16.86,j*2.23),.348,.348,green)
            for i in range(4):
                a,b=3.22-i*.244,3.22-(i+1)*.244
                beam((s*a,i*4.12,j*a),(-s*b,(i+1)*4.12,j*b),.089,.099,zinc)
                beam((s*a,i*4.12,j*a),(s*b,(i+1)*4.12,-j*b),.089,.099,zinc)
                box(0,i*4.12,j*a,a*2,.246,.277,soot2) if s>0 else box(j*a,i*4.12,0,.277,.246,a*2,soot2)
    drum(0,9,0,.511,19,green)
    drum(0,16.62,0,.88,2.778,soot2,20,4.4)
    drum(0,20.99,0,4.4,6.27,0x978774,20)
    drum(0,22.01,0,4.419,1.41,brick,20)
    for y in (18.02,21.3,22.72,24.18):drum(0,y,0,4.47,.16,zinc,20)
    drum(0,24.98,0,4.74,1.61,green,20,.411)
    drum(0,25.877,0,.465,.63,tar)
    drum(0,26.3,0,.711,.279,green,12,.2)
    for i in range(16):
        def at(idx,y):
            u=tau*idx/16
            return (4.89*cos(u),y,4.89*sin(u))
        beam(at(i,17.57),at(i,18.78),.069,.069,soot2)
        beam(at(i,18.74),at(i+1,18.74),.095,.087,soot2)
    drum(0,17.67,0,5.04,.268,soot2,24)
    for j in sides:box(.31*j,8.88,3.47,.09,17.76,.09,tar)
    for y in range(1,34):box(0,.51*y,3.47,.648,.064,.069,tar)

wall=True
group=collection('01   /   Ashfield ridge')
for i in range(3):
    house(i)
    bake('house'+str(i),['Juniper Cottage','Glass Bay','Orchard House'][i],((i-1)*19,0,0))
group=collection('02   /   Old Town terraces')
for i in range(3):
    town(i)
    bake('row'+str(i),['Grocer','Cloth Merchant','Foundry Row'][i],((i-1)*17,0,-19))
group=collection('03   /   Industrial shore')
industrial(True);bake('works','Blackwater paper mill',(-20,0,-39))
industrial(False);bake('office','Pier administration block',(0,0,-39))
tower();bake('tower','Riveted water tank',(19,0,-39))

# Each lamp family has one weathered cast-iron shell and its own removable
# light source. In the renderer their respective materials batch all lamps.
wall=False
group=collection('04   /   Lighting department')
def lamp(style):
    loc=((style-1)*2.49,0,11.5)
    name=['Willow Lane','Carriage lantern','Quayside beacon'][style]
    key=['swan','coach','cage'][style]
    paint=[0x5a746c,0x343940,0x65757a][style]
    collar=[zinc,brass,ember][style]
    drum(0,.083,0,.273,.196,shale,10,.251)
    for y,r,top,color,h in [
        (.181,.216,.181,paint,.107),(.241,.176,.135,paint,.526),
        (.734,.163,.138,collar,.067),(.789,.14,.096,paint,.172),
        (.948,.095,.067,paint,2.151),(2.49,.089,.091,collar,.096),
        (3.052,.094,.082,paint,.077),(3.119,.106,.106,collar,.046)]:
        drum(0,y+h/2,0,r,h,color,10,top)
    for s in sides:
        for j in sides:drum(s*.158,.191,j*.107,.026,.064,soot,6)
    for i in range(8):
        a=tau*i/8
        beam((.159*cos(a),.31,.159*sin(a)),(.132*cos(a),.741,.132*sin(a)),.025,.034,paint)
    box(0,.524,.16,.14,.289,.038,tar)
    box(0,.53,.184,.115,.24,.023,paint)
    for u in (-1,0,1):box(0,.55+u*.041,.196,.08,.01,.013,soot)
    if style==0:
        drum(0,3.346,0,.067,.542,paint,10)
        for i in range(8):
            def p(j):
                a=(j/8)*pi*.88
                return (.691-.691*cos(a),3.59+.691*sin(a),0)
            beam(p(i),p(i+1),.117,.117,paint,8)
        beam((0,3.19,0),(.674,4.247,0),.057,.068,paint,6)
        drum(1.329,3.827,0,.129,.16,paint,10,.085)
        drum(1.329,3.698,0,.29,.167,paint,14,.126)
        drum(1.329,3.623,0,.326,.04,collar,16)
        for s in sides:box(1.329+s*.132,3.5,0,.024,.23,.04,zinc)
        drum(1.329,3.381,0,.096,.062,paint,8,.175)
        bake(key,name,loc,steel)
        drum(1.329,3.506,0,.146,.212,0xffe0ae,12,.182)
    if style==1:
        drum(0,3.247,0,.082,.246,paint,10,.322)
        drum(0,3.361,0,.33,.078,collar,8)
        for i in range(6):
            a=tau*i/6
            x,z=cos(a),sin(a)
            beam((x*.259,3.398,z*.259),(x*.357,4.04,z*.357),.049,.039,paint)
        for j in sides:
            path=[(0,2.964,0),(.304*j,3.092,0),(.44*j,3.207,0),(.416*j,3.293,0),(.361*j,3.275,0)]
            for a,b in zip(path,path[1:]):beam(a,b,.044,.046,paint)
        drum(0,4.059,0,.42,.122,paint,6)
        drum(0,4.156,0,.45,.109,collar,6,.304)
        drum(0,4.264,0,.329,.155,paint,6,.084)
        drum(0,4.374,0,.071,.067,brass,9,.091)
        drum(0,4.453,0,.091,.101,brass,9,.01)
        bake(key,name,loc,steel)
        drum(0,3.71,0,.254,.634,0xffbd67,6,.352)
    if style==2:
        drum(0,3.189,0,.102,.111,tar)
        drum(0,3.335,0,.127,.224,paint,12,.242)
        drum(0,3.456,0,.276,.072,collar,12)
        for i in range(8):
            a=tau*i/8
            drum(.231*cos(a),3.737,.231*sin(a),.018,.526,tar,5)
        for y in (3.565,3.78,3.947):drum(0,y,0,.249,.024,paint)
        drum(0,4.04,0,.417,.06,tar,14)
        drum(0,4.145,0,.4,.161,paint,14,.117)
        drum(0,4.226,0,.146,.058,collar)
        drum(0,4.318,0,.065,.136,paint)
        box(0,1.35,.13,.18,.318,.086,paint)
        box(0,1.35,.182,.143,.205,.027,ember)
        for i in range(3):box(0,1.301+i*.054,.203,.143,.022,.025,soot)
        bake(key,name,loc,steel)
        drum(0,3.75,0,.203,.518,0xf8d096,12)
    bake(key+'-lit',name+'  /  Frosted glass',loc,light)
for i in range(3):lamp(i)

# Decorative Vesper balcony doors sit on the inaccessible upper gallery.
group=collection('05   /   Vesper balcony entrance')
for s in sides:
    box(s*1.612,1.563,.083,.211,3.126,.195,copper)
    box(s*.749,1.494,.08,1.496,2.988,.11,oak)
    box(s*.749,1.924,.144,1.328,1.851,.061,0x475066)
    for x in (-1,1):box(s*.749+x*.231,1.924,.19,.044,1.86,.057,brass)
    for y in (1.48,2.31):box(s*.749,y,.191,1.331,.047,.046,brass)
    box(s*.143,1.241,.218,.068,.572,.067,brass)
    box(s*.749,.531,.187,1.105,.603,.117,copper)
    box(s*.749,.531,.248,.986,.497,.055,oak)
    box(2.31*s,1.876,.122,.253,1.357,.199,tar)
    for y in (1.423,2.31):drum(s*2.306,y,.256,.198,.11,brass,8)
box(0,3.061,.19,3.544,.191,.373,brass)
for s in sides:beam((s*1.789,3.145,.188),(0,3.567,.188),.136,.39,cream)
bake('gallery','Fanlight suite doors',(6,0,11.5))
for s in sides:drum(s*2.306,1.866,.256,.154,.797,0xffaf57,8)
bake('gallery-lit','Suite sconces',(6,0,11.5),light)

# Thin, unit-sized modules scale to clipped street runs. A bevel catches
# raking light, with the surface kept within 4 cm of the walkable plane.
group=collection('06   /   Walkway units')
def slab(x,z,w,d,c,top=.028,bevel=.013):
    def outline(y,gap):
        a,b=w*.5-gap,d*.5-gap
        t=min(bevel,a*.32,b*.32)
        return [(u+x,y,v+z) for u,v in [(a-t,b),(a,b-t),(a,-b+t),(a-t,-b),(-a+t,-b),(-a,-b+t),(-a,b-t),(-a+t,b)]]
    extrusion(outline(-.037,0),outline(top-.008,0),c)
    # Only the upper band and cap. The lower loop shares the slab boundary.
    lo,hi=outline(top-.008,0),outline(top,bevel*.53)
    loops=[[i,(i+1)%8,(i+1)%8+8,i+8] for i in range(8)]
    shape(lo+hi,loops+[list(range(8,16))],c)
for i,name in enumerate(['curb','stone','grate','timber','brass']):
    if i<3:
        slab(0,.056,.995,.876,[0xe7e0d7,0xbbb49e,0xced0bd][i],.022)
        slab(0,-.441,.987,.112,[0xcbc3ad,0x8a847e,0xe29847][i],.042,.011)
        if i==1:
            for side in sides:box(0,.024,.038+side*.236,.982,.004,.013,0x766e65)
            box(.092,.024,.038,.012,.004,.471,0x766e65)
        if i==2:
            box(0,.026,-.153,.644,.012,.289,tar)
            for n in range(-6,7):box(.049*n,.039,-.153,.022,.015,.261,zinc)
            for side in sides:box(0,.039,-.153+side*.132,.651,.015,.025,soot)
    if i==3:
        box(0,-.024,0,.996,.081,.974,0xcfa27a)
        for s in sides:
            box(s*.428,.02,0,.083,.015,.974,0x533e30)
            for j in sides:drum(s*.428,.032,.281*j,.02,.016,0xa59573,6)
    if i==4:
        for s in sides:
            beam((.247*s,.014,0),(0,.014,.263),.037,.016,brass)
            beam((.247*s,.014,0),(0,.014,-.263),.037,.016,brass)
        box(0,.014,0,.099,.017,.099,brass)
    bake(name,['Willow paver','Market stones','Storm drain','Dock strap','Runner inlay'][i],(1.25*i-2,0,14.3))

def setup():
    scene.world=bpy.data.worlds.new('Grey morning')
    scene.world.color=(.34,.38,.4)
    sun=bpy.data.lights.new('Harbor dawn','SUN')
    sun.energy=3.1
    sun.angle=.092
    o=bpy.data.objects.new('Harbor dawn',sun)
    scene.collection.objects.link(o)
    o.rotation_euler=(.47,-.51,-.288)
    camera=bpy.data.cameras.new('Overview')
    camera.type='ORTHO'
    camera.ortho_scale=81
    o=bpy.data.objects.new('Overview',camera)
    scene.collection.objects.link(o)
    scene.camera=o
    o.location=(31,-74,51)
    o.rotation_euler=(Vector((0,11,5))-o.location).to_track_quat('-Z','Y').to_euler()
    scene.render.resolution_x=1550
    scene.render.resolution_y=1050
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                view=area.spaces.active
                view.overlay.show_overlays=False
                view.shading.color_type='VERTEX'
                view.shading.show_cavity=True
                view.shading.cavity_type='BOTH'
                view.region_3d.view_location=(0,11,6)
                view.region_3d.view_rotation=o.rotation_euler.to_quaternion()
                view.region_3d.view_perspective='ORTHO'
                view.region_3d.view_distance=63
setup()
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_suffix('.blend')),compress=True)
