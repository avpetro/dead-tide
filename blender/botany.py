"""Dead Tide • trees and verge planting. Blender 4.3, no external packages.

Run from the project root using
blender -b --factory-startup --python-exit-code 1 -P blender/botany.py
then bake using blender/export.py -- botany. The same twig atlas is packed
inside this scene and written to src/tide/leaf-atlas.js for offline play.
"""
import bpy
import numpy as np
from mathutils import Vector
from math import sin, cos, pi, sqrt
import random
import base64
import tempfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.name='Dead Tide / Botanical studies'
scene.unit_settings.system='METRIC'
V=Vector
Y=V((0.,1.,0.))
def radial(a):
    return V((cos(a),0.,sin(a)))
def xyz(p):
    return (p[0],-p[2],p[1])
def hue(rgb,f=1):
    return tuple(min(1,x*f/255) for x in rgb)

# Paint four whole boughs from fine lobed leaves. The low-resolution mips
# should keep the branch masses visible between the smaller openings.
def atlas():
    seed=random.Random(1957)
    r=seed.uniform
    width=512
    pixels=np.zeros((width*2,width*2,4),np.float32)
    def mark(start,end,radius,color,leaf=False,bend=0,vein=False):
        x,y=start
        dx,dy=end[0]-x,end[1]-y
        if k<2:
            x=(x-256)*.71+256
            dx*=.71
            y=y*.89+13
            dy*=.89
        else:
            y=y*.90+6
            dy*=.90
        length=sqrt(dx*dx+dy*dy)
        extent=radius+abs(bend)+2
        l=max(4,int(min(x,end[0])-extent))
        b=max(4,int(min(y,end[1])-extent))
        u=min(508,int(max(x,end[0])+extent))
        t=min(508,int(max(y,end[1])+extent))
        if u<=l or t<=b or length<.1:return
        ty,tx=np.ogrid[b:t,l:u]
        along=((tx-x)*dx+(ty-y)*dy)/(length*length)
        across=((tx-x)*dy-(ty-y)*dx)/length-bend*np.sin(along*pi)
        shape=1-along*.58
        light=1.
        if leaf:
            shape=np.sin(np.clip(along,0,1)*pi)**.73*(1.28-.56*along)
            if vein:
                shape*=1+.075*np.sin(35*along+.5*np.sign(across))
                light=np.where(np.abs(across)<.61,1.37,np.where(across<0,1.12,.83))
        mask=(along>=0)&(along<=1)&(np.abs(across)<radius*shape)
        part=tile[b:t,l:u]
        part[mask,:3]=np.clip(np.array(color)*(light[mask,None] if vein else light),0,255)/255
        part[mask,3]=1
    def twig(x,y,a,l,d,c):
        q=x+sin(a)*l,y+cos(a)*l
        mark((x,y),q,d,c)
        return q
    for k in range(4):
        tile=pixels[width*(k//2):width*(1+k//2),width*(k%2):width*(1+k%2)]
        if k<2:
            wood=(93,72,46)
            def shoot(x,y,a,L,n):
                xx,yy=twig(x,y,a,L,n*1.55+1,wood)
                if n>0:
                    for i in [-1,1,0]:
                        f=r(.48,.87) if i else .94
                        shoot(x+(xx-x)*f,y+(yy-y)*f,max(-1.58,min(1.58,a+i*r(.59,.91)+r(-.22,.22))),L*r(.64,.82),n-1)
                else:
                    tint=r(.61,1.18)*(1+(.12 if k else .05)*yy/512)
                    for j in range(11):
                        q=j/11
                        cx=x+(xx-x)*q
                        cy=y+(yy-y)*q
                        b=a+(-1)**j*r(.52,1.84)
                        length=r(28,48) if k==0 else r(24,43)
                        point=cx+length*sin(b),cy+length*cos(b)
                        tone=np.array((131,150,75) if k==0 else (123,149,86))*tint*r(.66,1.28)
                        mark((cx,cy),point,length*(.31 if not k else .245),tone,True,r(-5,5),True)
            for a in [-.81,-.42,.05,.48,.83]:
                shoot(256,6,a,134 if abs(a)<.5 else 98,3)
        elif k==2:
            twig(256,4,0,475,6,(108,80,46))
            for j in range(45):
                f=j/45
                y=41+425*f
                a=(-1)**j*r(.74,1.21)
                L=(.84-.71*f)*r(183,302)
                twig(256,y,a,L,2.6,(93,93,56))
                for m in range(54):
                    t=m/54
                    x0,y0=256+sin(a)*t*L,y+cos(a)*t*L
                    b=a+(-1)**m*r(.33,1.34)
                    length=36*(1.4-t*.7)*r(.45,1.56)
                    shade=np.array((93,128,80))*r(.7,1.27)*(.72+t*.38)
                    mark((x0,y0),(x0+sin(b)*length,y0+cos(b)*length),r(2,7),shade,True,r(-3,3))
        else:
            twig(256,4,0,482,6,(142,160,74))
            for j in range(59):
                q=j/59
                y=55+417*q
                a=(-1)**j*r(.74,1.23)
                L=(.42+.6*sin(pi*(q+.05)**.58))*r(190,260)
                point=(256+sin(a)*L,y+cos(a)*L)
                mark((256,y),point,r(6,13),np.array((108,151,69))*r(.64,1.18),True,r(-15,15),True)
    atlas=bpy.data.images.new('Branches / broadleaf, elm, fir, palm',width*2,width*2,alpha=True)
    atlas.pixels.foreach_set(pixels.ravel())
    atlas.update()
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'leaf.webp'
        atlas.filepath_raw=str(path)
        atlas.file_format='WEBP'
        atlas.save()
        payload=path.read_bytes()
        atlas.pack(data=payload,data_len=len(payload))
        atlas.filepath_raw='//boughs.webp'
    (HERE.parent/'src/tide/leaf-atlas.js').write_text(
        '// Generated with the four UV studies in blender/botany.py.\n'
        "export const leafAtlas='data:image/webp;base64,"+base64.b64encode(payload).decode('ascii')+"';\n")
    return atlas

image=atlas()
def material(label,leaves):
    m=bpy.data.materials.new(label)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    links=m.node_tree.links
    bsdf=nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=.91
    color=nodes.new('ShaderNodeVertexColor')
    color.layer_name='Color'
    color.location=(-750,50)
    tex=nodes.new('ShaderNodeTexImage')
    tex.location=(-750,370)
    tex.image=image if leaves else bark_image
    if leaves:
        links.new(tex.outputs['Alpha'],bsdf.inputs['Alpha'])
    mix=nodes.new('ShaderNodeMixRGB')
    mix.blend_type='MULTIPLY'
    mix.location=(-400,160)
    mix.inputs['Fac'].default_value=1.
    links.new(color.outputs['Color'],mix.inputs[1])
    links.new(tex.outputs['Color'],mix.inputs[2])
    links.new(mix.outputs[0],bsdf.inputs['Base Color'])
    return m

bark_image=bpy.data.images.load(str(HERE.parent/'assets/textures/jolcham_oak_bark_01.jpg'))
bark_image.pack()
bark_image.filepath_raw='//../assets/textures/jolcham_oak_bark_01.jpg'
wood=material('Ash bark / ridges',False)
leaves=material('Branchlets / atlas',True)

class Mesh:
    def __init__(self):
        self.points=[]
        self.colors=[]
        self.uv=[]
        self.faces=[]
        self.normals=[]
    def v(self,p,c,uv,n=None):
        self.points.append(xyz(p))
        self.colors.append(c)
        self.uv.append(uv)
        if n is not None:self.normals.append(xyz(n.normalized()))
        return len(self.points)-1
    def place(self,group,name,pivot,leaf):
        if not self.points:return
        geo=bpy.data.meshes.new(name)
        geo.from_pydata(self.points,[],self.faces)
        geo.materials.append(leaves if leaf else wood)
        geo.update()
        attr=geo.color_attributes.new('Color','BYTE_COLOR','POINT')
        for i,c in enumerate(self.colors):attr.data[i].color_srgb=(*c,1.)
        uv=geo.uv_layers.new(name='Branch atlas' if leaf else 'Bark')
        for loop in geo.loops:uv.data[loop.index].uv=self.uv[loop.vertex_index]
        for face in geo.polygons:face.use_smooth=True
        if self.normals:geo.normals_split_custom_set_from_vertices(self.normals)
        obj=bpy.data.objects.new(name,geo)
        group.objects.link(obj)
        obj.location=pivot
        obj['dt_model']='botany-'+name
        obj['dt_origin']=pivot
        print(name,len(geo.vertices),'vertices,',sum(len(f)-2 for f in self.faces),'tris')
    def twig(self,knots,sides):
        # Parallel transport keeps ridges aligned around the bends in the bark.
        ridge=None
        length=0
        wobble=[r(.86,1.14) for i in range(sides)]
        for i,(mid,radius) in enumerate(knots):
            nxt=knots[min(i+1,len(knots)-1)][0]
            prev=knots[max(0,i-1)][0]
            p=(nxt-prev).normalized()
            if ridge is None:ridge=p.orthogonal().normalized()
            else:ridge=(ridge-p*ridge.dot(p)).normalized()
            side=p.cross(ridge)
            if i:length+=(mid-prev).length
            ring=[]
            for j in range(sides+1):
                angle=2*pi*j/sides
                n=cos(angle)*ridge+sin(angle)*side
                bump=wobble[j%sides]
                c=hue((218,210,197),bump*min(1,.72+mid.y*.41)*r(.97,1.03))
                ring.append(self.v(mid+n*radius*bump,c,(j/sides,length*.67),n))
            if i:
                for j in range(sides):
                    self.faces.append((last[j],last[j+1],ring[j+1],ring[j]))
            last=ring
        self.faces.append(tuple(last[:-1]))

    def spray(self,base,dir,width,atlas,bend,color,low=False,roll=0):
        # A bowed strip along an actual branch. Edge veins catch the sky,
        # darker roots shade each branch's junction with the parent.
        along=dir.normalized()
        axis=along.cross(Y)
        if axis.length<.02:axis=radial(roll)
        axis.normalize()
        vertical=axis.cross(along)
        span=cos(roll)*axis+sin(roll)*vertical
        n=span.cross(along)
        if n.y<0:n=-n
        amount=1 if low else (5 if atlas==3 else 2)
        steps=1 if low else 2
        for i in range(amount+1):
            t=i/amount
            mid=base+dir*t+Y*(bend*t*t)
            row=[]
            for j in range(steps+1):
                q=j/steps
                px=mid+width*(q-.5)*span
                if not low:px.y-=width*(.05+.09*t)*(q-.5)**2*4
                tint=hue(color,(.78+.22*t)*(.96+.04*cos(q*pi)))
                uv=(.5*(atlas%2+.006+q*.988),.5*(atlas//2+.006+t*.988))
                normal=(Y*.64+n*.58+(q-.5)*span*.77+along*t*.32)
                row.append(self.v(px,tint,uv,normal))
            if i:
                for j in range(steps):self.faces.append((last[j],last[j+1],row[j+1],row[j]))
            last=row

def broad(elm=False,bare=False):
    # A low live oak and a taller arching elm, both pollarded above foot traffic.
    bias=radial(r(-pi,pi))*(.67 if elm else 1.02)
    trunk=[(Y*h+bias*q,rad) for h,q,rad in [(-.21,0,.52),(.31,.03,.359),(1.86,-.05,.295),
            (2.92,.07,.264),(3.75,.28,.215),(5.04,.48,.159),(6.32,.82,.073),(7.17,1,.022)]]
    if low:trunk=trunk[::2]+[trunk[-1]]
    bole.twig(trunk,5 if low else 12)
    if not low:
        for i in range(7):
            a=radial(.88*i+r(0,.22))
            bole.twig([(Y*.68+a*.12,.191),(Y*.17+a*.38,.156),(-.05*Y+a*r(.73,1.24),.041)],5)
    def stem(h):
        for (p,_),(q,_) in zip(trunk,trunk[1:]):
            if p.y<=h<=q.y:return p.lerp(q,(h-p.y)/(q.y-p.y))
        return trunk[-1][0]
    count=9 if low else 12
    for i in range(count):
        angle=2.39996*i+r(-.37,.37)
        a=radial(angle)
        b=radial(angle+pi/2)
        q=i/count
        limb=stem(2.6+4.22*q)
        L=r(1.9,2.9)*(1-.51*q)*(.74 if elm else 1)
        thickness=.142-.084*q
        fork=limb+a*L*.49+Y*r(.34,1.06)+b*r(-.28,.31)
        tip=fork+a*L*.51+Y*r(.68,1.33)+b*r(-.39,.41)
        if elm:tip+=Y*.7
        bole.twig([(limb,thickness),(fork,thickness*.62),(tip if bare else fork.lerp(tip,.86),.018)],3 if low else 6)
        if not bare:
            # Tips use radial, rising and drooping sprays to stay full in profile.
            for j in range(4 if low else 6):
                turn=angle+2.39996*j
                v=radial(turn)*r(.73,1.47)
                dy=(-.72,.99,.28,1.26)[j%4]
                base=tip.lerp(fork,.42)
                scale=1.34 if low else 1.
                leafy.spray(base,(v+Y*dy)*scale,r(1.78,2.74)*scale,
                    int(elm or i%4==1),-.14,hue8((246,252,239),(.81+.19*q)*r(.84,1.05)),
                    low,j*1.51+.6)
        for j in [-1,1]:
            delta=radial(angle+r(.54,1.14)*j)*r(.76,1.4)
            mid=fork+delta*.7+Y*r(.05,.47)
            end=mid+delta*.3+Y*r(.35,1.28)
            if not low:bole.twig([(fork,thickness*.54),(mid,.041),(end if bare else mid.lerp(end,.57),.012)],4)
            if bare:
                for side in [-1,1]:
                    q0=end
                    q1=end+Y*r(.43,1.05)+side*b*r(.12,.58)+a*r(.06,.33)
                    q2=q1+Y*r(.15,.49)+a*r(-.26,.4)
                    bole.twig([(q0,.028),(q1,.011),(q2,.002)],3)
                    bole.twig([(q1,.014),(q1+b*r(-.28,.23)+a*.24+Y*.26,.001)],3)
            elif not low:
                for side in [-1,1]:
                    leafy.spray(mid,delta*.63+b*.51*side+Y*r(.66,1.54),r(1.33,2.11),int(elm),
                        -.17,hue8((246,252,239),(.83+.17*q)*r(.89,1.06)),False,r(-1.51,1.51))

def conifer(swamp=False):
    axis=radial(1.65)
    trunk=[(Y*h+axis*s,w) for h,s,w in [(-.25,0,.54),(.4,.03,.39),(1.57,.07,.302),(3.3,0,.25),
        (5.5,.16,.19),(7.79,.11,.123),(9,.24,.055),(9.95,.34,.012)]]
    bole.twig(trunk,5 if low else 10)
    if not low:
        for i in range(8):
            d=radial(i*.8)
            bole.twig([(Y*r(1,1.7),.167),(d*.355+Y*.23,.119),(d*r(.51,.85)-Y*.17,.053)],4)
    count=32 if low else 53
    for i in range(count):
        f=i/count
        d=radial(i*2.3999+r(-.21,.21))
        h=3.+6.72*f
        p=Y*h+axis*(.05+.22*f)
        span=r(2.15,2.99)*(1-.85*f**1.59)
        if swamp:span*=1.17
        tip=d*span+Y*(.36-f*.28+r(-.19,.28))
        if not low:bole.twig([(p,.061-.03*f),(p+.34*tip-Y*.09,.028),(p+.59*tip-Y*.102,.005)],4)
        for j in range(2 if low else 3):
            reach=tip+radial(i*2.3999+pi/2)*(j-.5)*.42+Y*j*.29
            leafy.spray(p,reach,max(.76,span*.87),2 if not swamp else 1,
                        -.29,hue8((205,228,211) if not swamp else (188,196,156),r(.83,1.1)),low,1.27*j-.61)
    leafy.spray(trunk[-2][0],Y*1.37,.83,2,-.08,(210,225,193),low,0)

def palm():
    bole.twig([(V((0,0,0)),.099),(.32*Y,.087),(.82*Y,.054)],9)
    for i in range(18):
        q=i/18
        axis=radial(2.4*i)
        L=r(1.22,1.69)
        top=Y*.78
        tip=axis*(.48+q*.58)*L+Y*(1.31-q*.91)*L
        leafy.spray(top,tip,r(.52,.83),3,-L*(.37+.61*q),hue8((212,228,198),1.1-.29*q),False,r(-.34,.34))

def reeds():
    for i in range(15):
        d=radial(i*2.4)
        h=r(.39,.96)
        leafy.spray(d*r(.01,.27),d*r(.14,.51)+Y*h,.21,3,-.11,hue8((226,208,128),r(.86,1.14)),True,r(-1.1,1.1))

def hue8(rgb,f):return tuple(min(255,x*f) for x in rgb)
for i,(name,make) in enumerate([('oak',broad),('elm',lambda:broad(True)),('snag',lambda:broad(bare=True)),
        ('cypress',lambda:conifer(True)),('fir',conifer),('palm',palm),('reeds',reeds)]):
    group=bpy.data.collections.new(name.title())
    scene.collection.children.link(group)
    for low in ([False,True] if name in ('oak','elm','fir') else [False]):
        r=random.Random(193+17*i).uniform
        bole,leafy=Mesh(),Mesh()
        make()
        offset=((i-3)*10,14*int(low),0.)
        key=name+('-far' if low else '')
        bole.place(group,key+'-wood',offset,False)
        leafy.place(group,key+'-leaves',offset,True)
scene.world=bpy.data.worlds.new('Overcast')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.36,.46,.57,1)
sun=bpy.data.lights.new('Morning light','SUN')
sun.energy=3.4
sun.angle=.09
o=bpy.data.objects.new('Morning light',sun)
scene.collection.objects.link(o)
o.rotation_euler=(.61,-.39,-.63)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type!='VIEW_3D':continue
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.type='MATERIAL'
        space.region_3d.view_location=(-8,2,4)
        space.region_3d.view_distance=33
        space.region_3d.view_rotation=(V((-8,2,4))-V((-3,-62,13))).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'botany.blend'),compress=True)
