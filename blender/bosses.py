"""Dead Tide / Undertow. Generate the three boss rigs in Blender 4.3.
Run blender -b --factory-startup -t 2 --python-exit-code 1 -P blender/bosses.py
The editable meshes are in metres in the same rest pose as tide/warden.js.
"""
import bpy
from math import sin, cos, pi
from mathutils import Vector, noise
import numpy as np
import random
import os
from pathlib import Path

DEST = Path(__file__).resolve().with_suffix('.blend')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.cycles.samples=36
scene.cycles.max_bounces=3
scene.cycles.use_denoising=False
scene.render.resolution_x=2100
scene.render.resolution_y=960
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new("Storm")
scene.world.color=(.014,.020,.024)
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
noise.seed_set(5)
def xyz(v):
    return v[0], -v[2], v[1]
def clamp(t):
    return min(1.,max(0.,t))
def smooth(t):
    k=clamp(t)
    return k*k*(3-2*k)
def band(x,lo,hi):
    return smooth((x-lo)/(hi-lo))
def pigment(h):
    return Vector([((int(h[j:j+2],16)/255+.055)/1.055)**2.4 for j in (0,2,4)])
red=pigment('723134')
blood=pigment('4b191e')
sinew=pigment('a66356')
lip=pigment('8a3e39')
recess=pigment('201014')
nail=pigment('544139')
dead=pigment('6e6c5e')
bone=pigment('c2aa85')
ivory=pigment('e5d0aa')
ash=pigment('524947')
grey=pigment('4c4846')
fabric=pigment('394046')
hair=pigment('251f1f')
both=(-1,1)
def weights(a,b,amount):
    t=clamp(amount)
    return [(a,1-t),(b,t)]

# Surface nets for an uninterrupted organic skin. Sampling density can be
# varied independently across the face, arms, and torso before retopology.
class Volume:
    def __init__(self,lo,hi,delta):
        self.lo=np.array(lo)
        self.delta=delta
        shp=np.ceil((np.array(hi)-self.lo)/delta).astype(int)+1
        self.f=np.full(shp,2.,np.float32)
        self.axis=[np.arange(n,dtype=np.float32)*delta+l for n,l in zip(shp,lo)]
    def box(self,a,b):
        sl=tuple(slice(max(0,int((ll-x)/self.delta)),int((hh-x)/self.delta)+2)
                  for ll,hh,x in zip(a,b,self.lo))
        return self.f[sl], np.ix_(*(v[s] for v,s in zip(self.axis,sl)))
    def blend(self,arr,d,k,cut):
        if cut: arr*=-1
        if k:
            arr[:]=np.minimum(arr,d)-(.25/k)*np.maximum(k-np.abs(d-arr),0)**2
        else:
            np.minimum(arr,d,out=arr)
        if cut: arr*=-1
    def egg(self,x,y,z,a,b,c,k=.03,cut=False,tilt=0):
        p=np.array([x,y,z])
        ext=np.array([a+b*abs(sin(tilt)),b+a*abs(sin(tilt)),c])
        pad=ext*(1+(k+2*self.delta)/min(a,b,c))
        arr,(X,Y,Z)=self.box(p-pad,p+pad)
        u,v=X-x,Y-y
        if tilt:
            u,v=cos(tilt)*u+sin(tilt)*v,cos(tilt)*v-sin(tilt)*u
        d=np.sqrt((u/a)**2+(v/b)**2+((Z-z)/c)**2)
        self.blend(arr,(d-1)*min(a,b,c),k,cut)
    def mass(self,a,b,k=.03,cut=False):
        p,q=np.array(a[:3]),np.array(b[:3])
        r,t=a[3],b[3]
        d=q-p
        ext=max(r,t)+k+2*self.delta
        arr,(X,Y,Z)=self.box(np.minimum(p,q)-ext,np.maximum(p,q)+ext)
        x,y,z=X-p[0],Y-p[1],Z-p[2]
        l=np.clip((x*d[0]+y*d[1]+z*d[2])/max(1.e-7,d@d),0.,1.)
        dist=np.sqrt((x-l*d[0])**2+(y-l*d[1])**2+(z-l*d[2])**2)
        self.blend(arr,dist-(r+(t-r)*l),k,cut)
    def chain(self,pts,k=.023,cut=False):
        for a,b in zip(pts,pts[1:]): self.mass(a,b,k,cut)
    def polygonize(self,budget):
        f=self.f
        inside=f<0
        # Avoid self-crossings where only diagonally opposed corners of
        # a cell face fall inside the iso-surface. Fill the nearer corner.
        for _ in range(8):
            changed=False
            for axis in range(3):
                a=np.moveaxis(inside,axis,0)
                b=np.moveaxis(f,axis,0)
                u,v,w,x=a[:,:-1,:-1],a[:,1:,:-1],a[:,:-1,1:],a[:,1:,1:]
                for i,j,k in np.argwhere((u==x)&(v==w)&(u!=v)):
                    pair=[(i,j+1,k),(i,j,k+1)] if u[i,j,k] else [(i,j,k),(i,j+1,k+1)]
                    q=min(pair,key=lambda y:b[y])
                    a[q]=True
                    b[q]=-self.delta*.17
                    changed=True
            if not changed:break
        # Empty outside margin matters when the outline wraps a shoulder.
        assert not any(np.take(inside,[0,-1],axis=i).any() for i in range(3)), "Sculpt touches field limits"
        idx=np.arange(f.size).reshape(f.shape)
        acc=np.zeros((f.size,4),np.float32)
        sections=[]
        for axis in range(3):
            a,b,c=axis,(axis+1)%3,(axis+2)%3
            p=np.argwhere(inside!=np.roll(inside,-1,axis=axis))
            q=p.copy()
            q[:,a]+=1
            fp,fq=f[tuple(p.T)],f[tuple(q.T)]
            r=p.astype(np.float32)
            r[:,a]+=fp/(fp-fq)
            ids=[]
            for db,dc in [(0,0),(1,0),(1,1),(0,1)]:
                s=p.copy()
                s[:,b]-=db
                s[:,c]-=dc
                i=idx[tuple(s.T)]
                ids.append(i)
                acc[i,:3]+=r
                acc[i,3]+=1
            face=np.stack(ids,axis=1)
            face[fp>0]=face[fp>0][:,::-1]
            sections.append(face)
        mask=acc[:,3]>0
        vertices=acc[mask,:3]/acc[mask,3,None]*self.delta+self.lo
        faces=(np.cumsum(mask)-1)[np.concatenate(sections)]
        # Collapse on the actual triangulated surface, retaining more
        # points on lip edges, joints and folds than on flat planes.
        mesh=bpy.data.meshes.new('Clay')
        mesh.from_pydata(vertices.tolist(),[],faces.tolist())
        obj=bpy.data.objects.new('Clay',mesh)
        scene.collection.objects.link(obj)
        m=obj.modifiers.new("Polish",'SMOOTH')
        m.iterations=2
        m.factor=.51
        m=obj.modifiers.new("Adaptive retopology",'DECIMATE')
        m.ratio=min(1,budget/(2*len(faces)))
        m.use_collapse_triangulate=True
        deps=bpy.context.evaluated_depsgraph_get()
        simple=obj.evaluated_get(deps).data
        verts=[v.co.copy() for v in simple.vertices]
        triangles=[tuple(t.vertices) for t in simple.loop_triangles]
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.meshes.remove(mesh)
        return verts,triangles

class Giant:
    def __init__(self,strain,offset):
        self.name=strain
        self.br=strain=='breaker'
        self.bm=strain=='brood'
        self.mw=strain=='maw'
        self.title={'breaker':'The Breaker','maw':'The Maw','brood':'Broodmother'}[strain]
        self.tone=pigment({'breaker':'a18a7a','maw':'776b70','brood':'a59f8a'}[strain])
        self.flare=pigment({'breaker':'ffa756','maw':'e15b50','brood':'d2daa3'}[strain])
        self.col=bpy.data.collections.new(self.title)
        scene.collection.children.link(self.col)
        self.offset=offset
        self.verts=[]
        self.tris=[]
        self.color=[]
        self.glow=[]
        self.wet=[]
        self.bones={}
        self.influence=[]
        self.random=random.Random(731+int(offset*10))
        self.r=self.random.uniform
        self.bone('hips',None,(0,1.242,0),(0,1.402,0))
        self.bone('chest','hips',(0,1.402,0),(0,2.337,.048))
        self.bone('head','chest',(0,2.337,.048),(0,2.82,.151))
        self.bone('jaw','head',(0,2.412,.169),(0,2.293,.375))
        self.elbow=1.345 if self.mw else 1.522
        self.wrist=.627 if self.mw else (.858 if self.br else 1.018)
        self.ax=.722 if self.br else (.523 if self.bm else .592)
        for s in both:
            t=str(s)
            x=self.ax*s
            self.bone('thigh'+t,'hips',(.265*s,1.242,0),(.265*s,.702,0))
            self.bone('shin'+t,'thigh'+t,(.265*s,.702,0),(.265*s,.162,0))
            self.bone('boot'+t,'shin'+t,(.265*s,.162,0),(.265*s,.071,.31))
            self.bone('upper'+t,'chest',(x,2.065,0),(x,self.elbow,0))
            self.bone('fore'+t,'upper'+t,(x,self.elbow,0),(x,self.wrist,0))
            self.bone('palm'+t,'fore'+t,(x,self.wrist,0),(x,self.wrist-.2,.04))
    def bone(self,name,parent,pt,end):
        self.bones[name]=(parent,xyz(pt),xyz(end))
    def v(self,p,col,joint,wet=.4,glow=0):
        self.verts.append(xyz(p))
        self.color.append((*col,1.))
        self.glow.append(glow)
        self.wet.append(wet)
        self.influence.append(joint if type(joint)!=str else [(joint,1.)])
    def clay(self,volume,budget,paint):
        points,faces=volume.polygonize(budget)
        first=len(self.verts)
        for p in points:
            # Pronounced blue-grey mottling under the surface. The game
            # adds the pore scale in the resting frame to avoid sliding.
            joint,tone,wet,glow=paint(*p)
            v=noise.noise(p*8)
            h=noise.noise(p*24)
            n=noise.noise(p*4+Vector((2,4,9)))
            col=tone.lerp(blood,.87*band(.8*v+.45*h+.49*n,.121,.616))
            col=col.lerp(recess,.58*band(p.y,.157,-.01))
            col=col.lerp(recess,.44*band(v+.53*h,-.32,-.59))
            col=col.lerp(ash,.73*band(n,-.02,-.43))*max(.08,.82+.51*h+.31*n+self.r(-.121,.107))
            self.v(p,col,joint,wet,glow)
        self.tris.extend(tuple(first+a for a in f) for f in faces)
    def tube(self,joint,col,knots,n=6,wet=.44,glow=0,end=None,rough=.034,flat=1.,caps=True):
        """A transported ring sweep. The 5th knot item can override bone weights."""
        base=len(self.verts)
        pts=[Vector(p[:3]) for p in knots]
        v=Vector((0,0,1))
        for i,(p,k) in enumerate(zip(pts,knots)):
            tangent=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
            if abs(tangent.dot(v))>.975: v=Vector((1,0,0)) if abs(tangent.x)<.9 else Vector((0,1,0))
            v=(v-tangent.dot(v)*tangent).normalized()
            u=tangent.cross(v)
            for j in range(n):
                phi=j*2*pi/n
                r=k[3]*(1+self.r(-rough,rough))
                d=cos(phi)*v*flat+sin(phi)*u
                c=col if end is None else col.lerp(end,i/(len(pts)-1))
                self.v(p+d*r,c*(.885+.15*d.y+self.r(-.09,.09)),k[4] if len(k)>4 else joint,wet,glow)
                if i:
                    a=base+i*n+j
                    b=base+i*n+(j+1)%n
                    self.tris.extend(((a-n,b-n,a),(b-n,b,a)))
        if not caps:
            end=base+(len(pts)-1)*n
            for j in range(n):
                k=(j+1)%n
                self.tris.extend(((end+j,end+k,base+j),(end+k,base+k,base+j)))
        if caps:
            tail=base+(len(pts)-1)*n
            for j in range(1,n-1):
                self.tris.extend(((base,base+j+1,base+j),(tail,tail+j,tail+j+1)))
    def bud(self,joint,col,p,r,n=7,wet=.45,glow=0,rough=.028):
        a,b,c=r if type(r)==tuple else (r,r,r)
        start=len(self.verts)
        k=4 if n<9 else 6
        for i in range(k+1):
            lat=i*pi/k
            for j in range(1 if i==0 or i==k else n):
                phi=2*pi*j/n
                scale=1+self.r(-rough,rough)
                d=Vector((a*sin(lat)*sin(phi),b*cos(lat),c*sin(lat)*cos(phi)))
                self.v(Vector(p)+scale*d,col*(.91+.19*cos(lat)+self.r(-.09,.09)),joint,wet,glow)
                if i==k:
                    t=len(self.verts)-1
                    for u in range(n): self.tris.append((t,t-n+(u+1)%n,t-n+u))
                elif i:
                    x=start+1+(i-1)*n+j
                    y=start+1+(i-1)*n+(j+1)%n
                    if i==1:self.tris.append((start,x,y))
                    else:self.tris.extend(((x-n,x,y),(x-n,y,y-n)))
    def barb(self,joint,a,b,r,bend=.012,col=None,n=5,wet=.27):
        if col is None:col=bone
        p,q=Vector(a),Vector(b)
        d=Vector((0,0,bend))
        self.tube(joint,col*.53,[(*p,r),(*p.lerp(q,.36)+d,.83*r),
              (*p.lerp(q,.8)+d*.72,.36*r),(*q,.0015)],n,wet,end=col)
    def torso(self):
        k=self.ax/.722
        big=self.br
        base=self.tone
        vol=Volume((-1.25,-.26,-1.),(1.25,3.15,1.),.022)
        m,e=vol.mass,vol.egg
        # Pelvic girdle, abdominal core, latissimus and trapezius.
        e(0,1.24,0,.414*k+.045,.243,.28,.065)
        e(0,1.577,-.012,.39*k,.473,.298*k,.12)
        e(0,1.932,-.067,.593*k,.512,.373*k,.124)
        e(0,2.139,-.143,.738*k,.209,.336*k,.071)
        m((0,2.19,-.137,.271*k),(0,2.48,.121,.219*k),.104)
        for s in both:
            def ob(a,b,c=.04):
                m((s*k*a[0],a[1],a[2]*k,k*a[3]),(s*k*b[0],b[1],b[2]*k,k*b[3]),c)
            ob((.327,1.6,-.143,.112),(.524,2.05,-.158,.209),.083)
            ob((.092,2.331,-.203,.166),(.643,2.113,-.11,.139),.062)
            ob((.46,2.18,.159,.062),(.114,2.26,.14,.074),.062)
            ob((.138,2.403,.075,.105),(.245,2.164,.169,.089))
            e(s*.29*k,2.053,.21*k,.333*k,.168,.212*k,.064,False,.22*s)
            e(s*.293*k,2.14,-.35*k,.235*k,.195,.146*k,.055,False,.26*s)
            ob((.288,1.426,.08,.09),(.372,1.821,.09,.109))
            for j in range(4):
                y=1.52+.116*j
                e(s*.128*k,y,(.265+.019*j)*k,.121*k,.078,.065*k,.035)
                ob((.224,y+.02,.217,.064),(.414+.033*j,y+.166,.057,.044),.021)
            ob((.107,1.253,-.186,.129),(.181,1.983,-.35,.109))
        if self.mw: # cavity sunk into the breastbone
            e(0,1.858,.425,.273,.412,.338,.038,True)
        if self.bm:
            e(0,1.76,.407,.338,.325,.252,.033,True)
        # Ruptured denim and sinew running into asymmetrical calves.
        for s in both:
            x=.265*s
            a=1.025 if big else .84 if self.mw else .759
            m((x,1.233,-.067,.228*a),(x,.718,.012,.13*a),.051)
            e(x+.057*s,1.092,.046,.16*a,.288,.17*a,.04,False,-.14*s)
            m((x-.056*s,1.184,.137,.115*a),(x-.056*s,.831,.118,.096*a),.039)
            m((x,.714,-.01,.128*a),(x,.167,-.036,.079*a),.035)
            e(x,.723,.102,.11*a,.126,.109*a,.033)
            m((x+.033*s,.588,-.068,.144*a),(x,.24,-.09,.057*a),.032)
            m((x+.013*s,.63,.105,.048*a),(x-.01*s,.169,.028,.037*a),.035)
            e(x,.105,.076,.128*a,.111,.244,.044)
            e(x,.078,.24,.153*a,.088,.149,.034)
        def paint(x,y,z):
            c=base; p='chest'; wet=.32
            if y>2.272: p=weights('chest','head',band(y,2.31,2.54))
            elif y>1.242: p=weights('hips','chest',band(y,1.31,1.55))
            else:
                i='1' if x>0 else '-1'
                if y<.34: p=weights('boot'+i,'shin'+i,band(y,.133,.231))
                elif y<.91: p=weights('shin'+i,'thigh'+i,band(y,.62,.814))
                else:p=weights('thigh'+i,'hips',band(y,1.058,1.283))
            t=abs(x)
            if y<.259:c=dead
            if .62<y<1.35:
                edge=.871+.09*sin(x*13)+.038*sin(z*43)+.057*sin(x*80)
                c=base.lerp((fabric if not self.bm else ash),band(y,edge-.04,edge+.026))
                wet=.18
            elif y>1.35:
                ax=t/k
                incision=band(z,.11,.24)*band(abs(ax-.26)+.075*sin(y*25+x),.143,.019)*band(y,2.21,2.)
                c=base.lerp(red,incision*.77)
                if z<0: c=c*.76
                if self.mw and z>0 and (x/.3)**2+((y-1.874)/.43)**2<1:
                    c=blood*.35
                if big and x<-.31: c=c.lerp(sinew,.54*band(-x,.31,.69))
            if .7<y<.8 and z>.134:c=lip
            return p,c,wet,0
        self.clay(vol,5800,paint)
        for s in both:
            t=str(s)
            x=s*.265
            a=1.025 if big else .84 if self.mw else .759
            for i in range(4):
                u=x+s*(i-1.62)*.071*a
                z=.357-.019*i
                self.tube('boot'+t,dead,[(u,.103,.215,.054*a),(u,.074,z,.052*a),(u+s*.012,.056,z+.061,.036*a)],6)
                self.barb('boot'+t,(u,.069,z+.032),(u+s*.018,.026,z+.115),.031*a,.012,nail)
            # Tendons and shin ridges
            self.tube('shin'+t,dead,[(x,.203,.039,.024),(x+s*.042,.394,.064*a,.036),
                    (x+s*.045,.565,.113*a,.038),(x,.711,.139*a,.028)],6,end=bone)
            self.tube('shin'+t,red,[(x-.072*s,.461,.063,.009),(x-.094*s,.55,.071,.017),
                    (x-.062*s,.672,.104,.008)],5)
            # Clavicle, sternocleidomastoid and torn serratus.
            self.tube('chest',base,[(s*.492*k,2.198,.214*k,.035),(s*.27*k,2.216,.279*k,.047),(s*.139*k,2.265,.205*k,.036),(s*.174*k,2.457,.132*k,.043)],8,end=sinew)
            for i in range(4):
                f=1.53+.097*i
                q=s*k
                near=(.248 if not big else .168)
                self.tube('chest',sinew if i%2 else dead,[(q*(.367+.052*i),f+.144,-.066*k,.038),
                   (q*(.414+.046*i),f+.079,.089*k,.046),(q*(.362+.023*i),f,.226*k,.038),
                   (q*(near+.014*i),f-.016,.296*k,.018)],6,end=bone if not big else red)
            # Tendrils of the old shirt hang from the belt.
            for i in range(5):
                xx=s*(.068+.069*i)*k
                z=.284-.043*(i/4)**2
                d=self.r(.17,.44)
                self.tube('hips',fabric if not self.bm else grey,[(xx,1.326,z-.054,.061),
                    (xx+s*.017,1.18,z,.059),(xx-s*.019,1.089,z+.005,.051),
                    (xx-.037*s,1.28-d,z+.038,self.r(.004,.032))],5,wet=.13,flat=.268,end=blood*.55)
        for i in range(7):
            y=1.525+i*.135
            z=-k*(.297+.175*sin(i*.4))
            self.bud('chest',dead,(0,y,z),(.069,.082,.068),6)
            self.barb('chest',(0,y,z),(.021*sin(i*1.7),y+.092,z-.141-.012*i),.056,-.031,col=nail)
    def arm(self,s):
        x=self.ax*s
        big=self.br
        scale=(1.35 if s<0 else 1.025) if big else .814 if self.mw else .717
        mass=scale
        el,w=self.elbow,self.wrist
        t=str(s)
        upper,fore,palm='upper'+t,'fore'+t,'palm'+t
        vol=Volume((x-.82,w-.938,-.805),(x+.82,2.935,.838),.017)
        e,m=vol.egg,vol.mass
        def limb(a,b,k=.03):
            m((x+s*a[0]*mass,a[1],a[2]*mass,a[3]*mass),(x+s*b[0]*mass,b[1],b[2]*mass,b[3]*mass),k*mass)
        # Deltoids and the clavicular origin blend into the shoulder.
        e(x+.034*s,2.025,-.04,.241*mass,.198+.067*mass,.241*mass,.092)
        limb((-.18,2.139,-.082,.151),(.085,2.135,-.065,.175),.049)
        limb((.007,2.03,-.038,.157),(.018,el,-.047,.121),.072)
        limb((.024,1.961,.063,.146),(.019,el+.135,.103,.108))
        limb((.16,1.915,-.093,.114),(.121,el+.174,-.126,.089))
        limb((.053,1.919,-.169,.132),(.022,el+.114,-.119,.09))
        limb((-.045,1.91,.159,.082),(-.02,el+.04,.099,.058),.033)
        limb((.038,el-.052,-.018,.163),(.017,w,.016,.086))
        limb((.047,el+.159,-.03,.117),(.005,el,-.057,.159),.05)
        limb((.17,el-.105,.033,.106),(.103,w+.196,.012,.056))
        limb((.069,el-.151,.118,.099),(.027,w+.083,.104,.031))
        limb((-.019,el-.074,-.136,.097),(-.01,w+.081,-.079,.035))
        if big and s<0:
            limb((.167,el-.124,.019,.21),(.169,w+.067,.006,.156))
            limb((.071,el-.223,.188,.158),(.047,w+.158,.153,.117))
            limb((.071,el-.112,-.168,.146),(.093,w+.157,-.127,.124))
            limb((.321,el-.227,-.081,.153),(.202,w+.161,-.083,.144))
            e(x+.187*s,2.148,-.112,.279,.327,.251,.078)
        # Broad palm and flexor tendons. Four lengths plus opposed thumb.
        hand=1.33 if big and s<0 else (1.10 if big else .887)
        e(x+s*.039,w-.099,0,.116*hand,.18,.186*hand,.04)
        e(x+s*.041,w-.174,0,.105*hand,.079,.211*hand,.028)
        m((x,w+.076,0,.089*mass),(x+s*.047,w-.124,0,.108*hand),.037)
        pts=[]
        for i in range(4):
            z=(1.51-i)*hand*.098
            u=x+s*hand*.078
            length=(.225 if big else .283 if self.bm else .335)*(1-.074*(i-1)**2)
            y=w-.187+.009*(i-1)**2
            r=hand*(.043 if big else .035)
            finger=[(x+.035*s,y+.029,z,r*1.31),(u,y-.026,z*1.068,r*1.19),
                      (u+s*.031,y-.38*length,z*1.229,r*.923),
                      (u+s*.019,y-.515*length,z*1.268,r),
                      (u-s*.017,y-.705*length,z*1.303,r*.78),
                      (u-s*.046*hand,y-.853*length,z*1.331,r*.83),
                      (u-s*.097*hand,y-length,z*1.394,r*.57)]
            vol.chain(finger,.011)
            pts.append((finger,r))
        thumb=[(x,w-.058,.087*hand,.074*hand),(x-s*.061*hand,w-.117,.152*hand,.071*hand),
               (x-s*.128*hand,w-.157,.206*hand,.055*hand),
               (x-s*.162*hand,w-.204,.252*hand,.052*hand),(x-s*.179*hand,w-.273,.255*hand,.033*hand)]
        vol.chain(thumb,.016)
        tone=self.tone
        def paint(a,y,z):
            i=weights(upper,'chest',band((x-a)*s/mass,.044,.245)) if y>el+.18 else (
                weights(fore,upper,band(y,el-.133,el+.121)) if y>w+.172 else weights(palm,fore,band(y,w-.062,w+.114)))
            c=tone
            tissue=band(abs((a-x)*s-.062-.066*sin(y*4+s))+.33*abs(z),.18,.083)
            c=c.lerp(red,.91*tissue*band(z,.001,.09)*band(y,w+.094,w+.214))
            if y<w:
                c=c.lerp(ash,.69*band(y,w,w-.36))
            if big and s<0:
                c=c.lerp(red,.6*band((a-x)*s,.087,.45))
            return i,c,.42,0
        self.clay(vol,2750 if big else 2450,paint)
        for j,(finger,r) in enumerate(pts):
            u,y,z,_=finger[-1]
            self.barb(palm,(u+s*r*.58,y+.024,z),(u-s*(.082 if big else .159),y+(.044 if big else -.052),z*1.062),r*.78,-.013,nail if big else bone)
            self.tube(palm,dead,[(x+.078*s,w-.017,.31*z,.009),(x+.132*hand*s,w-.097,.57*z,.018),
                          (x+.133*hand*s,w-.17,.73*z,.014),(*finger[1][:3],.029*hand)],5,end=bone*.45)
        u,y,z,_=thumb[-1]
        self.barb(palm,(u,y+.031,z),(u+s*.027,y-.123,z-.072),.037*hand,.017,nail)
        for i in range(3):
            q=(i-1)*.086*mass
            self.tube(fore,tone*.72,[(x+s*(q+.056),el+.065,.104*mass,.019),
               (x+s*(q+.079),el-.124,.189*mass,.028*mass),
               (x+s*(q+.081),el-.29,.154*mass,.019*mass),(x+s*(q*.6+.054),w+.08,.109*mass,.011)],6,end=bone*.55)
        # Two lines of fragmented osteophytes grow from the swollen radius.
        if big:
            for n in range(5 if s<0 else 2):
                sign=1 if n%2 else -1
                base=x+(.212 if s<0 else .058)*mass*s
                y=w+.107+.094*n
                hh=.123+.264*self.r(.18,1.)*(1 if s<0 else .45)
                edge=base+(.211 if s<0 else .084)*s
                self.tube(fore,red,[(base,y,sign*.056,.089),(edge,y+.062,sign*(.172 if s<0 else .08),(.117 if s<0 else .069)),
                          (edge+s*.059,y+.109,sign*.103,(.099 if s<0 else .066)),
                          (edge+s*.107,y+.119+.64*hh,sign*.111,.052),
                          (edge+s*.119,y+.109+hh,sign*.094,.011)],7,.31,end=bone,rough=.157,flat=.67)
            # Broken, eroded cluster with irregular tips over one shoulder.
            for i in range(8 if s<0 else 3):
                phi=i*1.437
                x0=x+s*mass*(.059+.114*sin(phi))
                z=-.102+.132*cos(phi)
                y=2.161+.023*cos(i)
                top=self.r(.263,.606) if s<0 else self.r(.135,.271)
                d=self.r(.122,.387)
                r=self.r(.057,.093)*mass
                tip=(.297 if i%2 else .071)*r
                self.tube(upper,tone*.48,[(x0,y,z,r*1.25),(x0+s*d*.31,y+.29*top,z*1.22,r),
                      (x0+s*d*.68,y+.573*top,z*1.29-.061,.84*r),
                      (x0+s*d*.84,y+.83*top,z*1.31-.126,.52*r),
                      (x0+s*d,y+top,z*1.44-.146,tip)],7,.22,end=bone,rough=.41,flat=.694)
                if i%2:
                    for n in range(2):
                        self.barb(upper,(x0+s*d*.87,y+.879*top,z*1.31-.126),
                               (x0+s*(d+.066-.056*n),y+top+.043*n,z*1.39-.152-.054*n),
                               .317*r,.019,bone)
                for j in range(2 if s<0 else 1):
                    y1=y+top*(.234+.212*j)
                    x1=x0+s*d*(.26+.28*j)
                    self.barb(upper,(x1,y1,z-.032),(x1+s*(.043+.129*j),y1+.133,z+.048-.073*j),.47*r,.012,dead)
                self.bud(upper,red,(x0,y+.03,z),(.125*mass,.103,.132*mass),7,.64,0,.18)
            if s<0:
                # scars through the impact callus catch light at windup
                for i in range(4):
                    y=el-.135-.089*i
                    self.tube(fore,blood,[(x-s*.007,y+.04,.216,.01),(x+s*.124,y+.015,.406,.017),
                          (x+s*.223,y+.062,.347,.012),(x+s*.315,y+.036,.117,.008)],5,.62,.094)
        else:
            self.barb(fore,(x+s*.033,el,-.102),(x+s*.149,el+.188,-.337),.078,.043,nail)
    def skull(self):
        # Brow vault, temples, zygomatic arches, remaining maxilla and
        # a ragged, hinged mandible. All three retain the shared hit centre.
        br,bm,mw=self.br,self.bm,self.mw
        k=1.075 if br else .846 if bm else .943
        eye_y=2.674 if not mw else 2.757
        lip_y=2.458 if br else 2.49 if bm else 2.614
        lower=2.329 if br else 2.254 if bm else 2.232
        kx=.142 if bm else .176 if br else .203
        vol=Volume((-.62,1.97,-.55),(.62,3.226,.821),.009)
        e,m=vol.egg,vol.mass
        e(0,2.687,.11,.256*k,.294,.287,.036)
        if mw:
            e(0,2.811,.085,.273,.228,.328,.045)
            # A sagittal blade grows from occiput and splits the forehead.
            m((.017,2.841,.421,.081),(-.037,3.047,.123,.098),.048)
            m((-.034,3.041,.137,.096),(.013,3.006,-.264,.055),.042)
            for s in both:
                m((.012,2.795,.386,.089),(.22*s,2.905,.109,.149),.052)
                m((.22*s,2.899,.116,.118),(.343*s,2.994,-.217,.076),.048)
                m((.342*s,2.988,-.217,.075),(.314*s,3.11,-.404,.011),.028)
        e(0,2.584,.255,.237*k,.226,.18,.042)
        e(0,2.45,.122,.225*k,.178,.193,.041)
        e(0,lip_y+.084,.35,kx+.034,.112,.133,.038)
        e(.006,lower-.022,.32,kx+.036,.069,.13,.019)
        e(-.008,lower-.034,.438,kx*.69,.073,.072,.023)
        for s in both:
            u=k*s
            m((u*.207,2.496,.218,.076),(u*.177,lower+.046,.255,.068),.036)
            m((u*.177,lower+.046,.255,.067),(u*.086,lower-.031,.418,.061),.021)
            m((u*.196,2.524,.313,.071),(u*.221,2.626,.231,.047),.024)
            m((u*.188,2.562,.326,.064),(u*.071,lip_y+.057,.396,.043),.017)
            if not mw:
                e(u*.242,2.61,.131,.036,.093,.064,.014)
                e(u*.256,2.618,.157,.036,.064,.035,.008,True)
            # crease above brow and sockets leaning downwards
            m((u*.032,eye_y+.036,.409,.045),(u*.174,eye_y+.064,.342,.067),.028)
            e(u*.112,eye_y,.413,.11*k,.057,.093,.012,True,.25*s)
            if br:
                m((u*.022,eye_y+.011,.431,.032),(u*.172,eye_y+.062,.371,.046),.022)
                if s<0:
                    m((-.183,2.86,.241,.069),(-.065,2.615,.427,.046),.01,True)
                    m((-.143,2.776,.356,.049),(-.111,2.569,.412,.038),.01,True)
                    m((-.185,2.682,.259,.053),(-.211,2.742,.133,.068),.024)
            if not mw:
                m((u*.015,2.674,.399,.054),(u*.02,2.562,.466,.039),.021)
                e(u*.04,2.56,.468,.024,.039,.065,.008,True,-.25*s)
                e(u*.164,2.498,.39,.05,.092,.052,.015,True,.51*s)
        # Faces of the upper/lower gums pulled apart by the mandible.
        h=(lower+lip_y)*.5
        e(0,h,.517,kx+.022,(lip_y-lower)*.5+.01,.234,.015,True)
        if mw:
            for s in both:
                e(s*.209,h,.407,.084,.212,.099,.016,True)
        def paint(x,y,z):
            a=abs(x)
            w=band(y,h+.047,h-.089)*band(z,.08,.253)
            j=weights('head','jaw',w)
            c=self.tone
            eye=(a-.108*k)**2/.009+(y-eye_y-.21*(a-.108*k))**2/.005
            if z>.31: c=c.lerp(recess,band(eye,1.92,.27))
            c=c.lerp(dead,band(y,eye_y+.051,eye_y+.188)*.57)
            if z>.281 and y<lip_y+.092:
                c=c.lerp(blood,.87*band(abs(y-h),h-lower+.089,h-lower+.012))
                if z<.405:c=c.lerp(recess,.83*band(abs(y-h),h-lower+.032,h-lower))
            scar=band(abs((x-.14)-.049*sin(y*23)),.034,.006)*band(z,.24,.373)*band(y,2.506,2.696)
            c=c.lerp(red,.88*scar)
            if br:
                split=abs((x+.141)+.347*(y-2.737))
                lesion=band(split,.09,.015)*band(z,.202,.314)*band(y,2.471,2.738)
                c=c.lerp(blood,.95*lesion)
            return j,c,.4,0
        self.clay(vol,3830,paint)
        # Jaw cavity is lined with a flexible inner oral membrane.
        self.bud('head',recess*.6,(0,h,.315),(kx+.017,h-lower+.044,.119),12,.83)
        self.bud('jaw',blood,(.019,lower+.015,.392),(kx*.64,.047,.092),9,.8)
        for s in both:
            u=s*k
            fy=eye_y-.006-.008*s
            z=.39
            # Broken capillaries collecting under the eyes and eyelids.
            self.bud('head',recess,(.107*u,fy,z),(.082*k,.049,.043),9,.31)
            if s==1 or bm:
                self.bud('head',dead if bm or s<0 else self.flare,(.101*u,fy-.003,z+.028),
                         (.022,.016,.017),8,.71,.47)
                self.bud('head',recess,(.099*u,fy-.002,z+.046),(.004,.005,.003),6,.84)
                self.bud('head',ivory,(.099*u-.005,fy+.009,z+.045),.004,6,.82,.8)
            self.tube('head',blood,[(.044*u,fy-.011,.428,.006),(.079*u,fy-.025,.431,.011),
                (.129*u,fy-.024,.42,.012),(.184*u,fy-.001,.398,.008)],5,.53,end=ash)
            if not mw:
                self.bud('head',recess,(u*.034,2.568,.44),(.027,.032,.026),7)
            # Peel back one cheek. Fibres stretch with the lower jaw.
            for i in range(2 if br else 4):
                y=lip_y+.091-.012*i
                x=s*(kx+.006+i*.011)
                self.tube('head',red,[(x,y,.386-.022*i,.018),
                  (x+.018*s,y-.087,.411-.012*i,.013),
                  (x+.009*s,h,.393-.014*i,.009,weights('head','jaw',.52)),
                  (x-.017*s,lower+.012,.388-.009*i,.017,'jaw')],5,.67,end=sinew)
            if br:
                # Ear to cheek fracture, then horn-like periosteal regrowth.
                self.tube('head',ash,[(u*.053,2.519,.457,.023),(u*.176,2.58,.354,.047),
                      (u*.237,2.634,.274,.052),(u*.245,2.703,.145,.017)],7,end=bone)
                if s<0:
                    # Exposed orbital rim below the cracked temple.
                    self.tube('head',blood,[(-.186,2.865,.189,.037),(-.171,2.768,.36,.039),
                        (-.108,2.683,.438,.025),(-.116,2.617,.44,.024),
                        (-.068,2.548,.443,.009),(-.091,2.504,.432,.003)],7,.73,end=lip,rough=.25)
                    self.tube('head',ash,[(-.236,2.765,.202,.017),(-.193,2.729,.349,.031),
                        (-.156,2.696,.427,.021),(-.123,2.666,.458,.009)],6,end=bone,rough=.22)
                    self.tube('head',blood,[(-.144,2.708,.414,.019),(-.167,2.672,.429,.012),
                         (-.183,2.624,.39,.01),(-.172,2.542,.397,.006)],5,.78,end=red)
                for i in range(4 if s<0 else 0):
                    a=.152+.023*i
                    self.tube('head',dead,[(u*a,2.745,.252-.068*i,.073),
                          (u*(a+.044),2.88,.187-.073*i,.061),
                          (u*(a+.086),2.886,.143-.072*i,.043),
                          (u*(a+.103+.023*i),2.888+self.r(-.034,.115),.117-.073*i,.014)],7,rough=.17,end=bone)
            if bm:
                # A matted mass at the temples splits into individual wisps.
                for i in range(13):
                    angle=.41+2.21*(i/12)
                    z=.121+.261*cos(angle)
                    x=u*(.261*sin(angle))
                    d=self.r(.531,.882)
                    w=self.r(.009,.033)
                    self.tube('head',hair,[(x*.77,2.882,z*.78,w),(x,2.813,z,w*1.31),
                     (x+s*.056,2.654,z+.041,w),(x+s*.084,2.491,z+.032,w*.86),
                     (x+s*.116,2.325,z+.069,w*.61),(x+s*.075,2.834-d,z+.096,.002)],4,.26,end=ash)
                # A second, less developed row of milky eyes in one temple.
                if s<0:
                    for i in range(5):
                        x=-.035-i*.023
                        self.tube('head',hair,[(x,2.915,.24,.016),(x*.75,2.83,.411,.022),
                            (x-.009,2.693,.467,.019),(x-.051,2.486,.517,.011),
                            (x-.098,2.336-.057*i,.549,.002)],4,.57,end=ash)
                    for i in range(3):
                        self.bud('head',recess,(u*(.166+.044*i),fy+.084+.024*i,.34-.044*i),.039,7)
                        self.bud('head',self.flare,(u*(.166+.044*i),fy+.084+.024*i,.369-.044*i),.019,7,.67,.31)
        # Strands of saliva tether the two dental arches during the bite.
        for a in (-.72,.49,.86):
            z=.496-.076*a*a
            x=a*kx
            self.tube('head',sinew,[(x,lip_y+.003,z,.008),
               (x-.014,h,z+.017,.003,weights('head','jaw',.63)),
               (x-.009,lower-.001,z-.013,.009,'jaw')],4,.96,end=bone*.52)
        for d,j in [(-1,'head'),(1,'jaw')]:
            y0=lip_y if d<0 else lower
            # Narrowed gaps, double canines and crooked chipped incisors.
            for i in range(-6,7):
                if not mw and (i==3 or d<0 and i==-4 or i*d==-6):continue
                a=i/6
                x=a*kx
                y=y0+.017*a*a*d+self.r(-.012,.012)
                z=.489-.076*a*a
                self.bud(j,lip,(x,y-d*.017,z-.018),(.029,.035,.029),6,.74)
                f=.058 if br else .068 if bm else .133
                l=f*self.r(.41,1.05)*(1.34 if abs(i)==5 else .85)
                if mw:
                    self.barb(j,(x,y-d*.012,z),(x*.75,y+d*l,z+.032),.019,.018,col=ivory)
                else:
                    self.tube(j,bone*.53,[(x,y-d*.013,z,.0135),(x,y+.008*d,z+.005,.015),
                        (x+self.r(-.009,.009),y+d*l,z+.015,.009 if abs(i)<3 else .004)],5,.46,end=ivory)
    def fracture(self):
        # Sunken industrial harness with rusted rings bites into his back.
        # Light remains visible through a Y-shaped wound as the slam charges.
        for s in both:
            q=s
            self.tube('chest',blood,[(q*.027,1.562,.311,.018),
               (q*.04,1.812,.374,.041),(q*.06,1.941,.396,.047),
               (q*.21,2.033,.427,.034),(q*.332,2.116,.43,.019),
               (q*.478,2.213,.329,.009)],7,.68,end=lip)
            self.tube('chest',sinew,[(q*.023,1.586,.33,.008),
               (q*.047,1.84,.405,.011),(q*.073,1.944,.438,.014),
               (q*.221,2.046,.462,.009),(q*.363,2.127,.441,.004)],5,.71,.34)
            for i in range(3):
                y=1.55+.119*i
                self.tube('chest',bone*.54,[(q*(.391+.056*i),y+.088,.106,.053),
                    (q*(.362+.051*i),y,.226,.048),(q*.271,y-.046,.319,.031),
                    (q*.139,y+.064,.457,.008)],6,.41,end=bone,rough=.135)
            for i in range(3 if s<0 else 1):
                x=q*(.267+.127*i)
                self.barb('chest',(x,2.214,-.271),(x+q*.135,2.535-.084*i,-.487),.102,.027,dead)
        # Rusted chain with alternating planes. Flat links carried on sternum.
        pts=[(-.437,2.205,.266),(-.343,2.154,.384),(-.238,2.081,.443),
             (-.135,2.01,.436),(-.041,1.953,.437),(.055,1.887,.433),
             (.14,1.827,.402),(.237,1.772,.363),(.337,1.742,.302),(.443,1.723,.205)]
        for i,p in enumerate(pts):
            x,y,z=p
            knots=[]
            for j in range(8):
                angle=j*pi/4
                r=.085*cos(angle)
                h=.037*sin(angle)
                knots.append((x+r*.82+h*.41,y-r*.52+h*(.23 if i%2 else .79),z+h*(.9 if i%2 else .22),.012))
            self.tube('chest',nail*.66,knots,5,.33,end=ash,caps=False)
    def nest(self):
        self.bone('clutch','chest',(0,1.63,.28),(0,1.709,.599))
        self.bud('clutch',blood,(0,1.65,.266),(.357,.379,.311),14,.69)
        def sac(j,x,y,z,r,front=1):
            p=(x,y,z)
            self.bud(j,pigment('816046'),p,(r,r*1.12,r),9 if r>.176 else 7,.76,.051,.089)
            self.bud(j,pigment('a79469'),(x-.062*r,y+.047*r,z+.51*r*front),
               (r*.749,r*.798,r*.567),7,.82,.111,.058)
            # Embedded, discoloured comma-shaped bodies, capillary threads.
            phase=self.r(0.,6.28)
            if r>.151:
                line=[]
                for a in (.18,.94,1.62,2.63,3.18):
                    h=.32*cos(a+phase); v=.397*sin(a+phase)
                    line.append((x+h*r,y+v*r,z+front*r*(.978+.041*sin(a)),r*(.017+.139*a/4)))
                self.tube(j,pigment('632734'),line,4,.61,end=pigment('544330'))
            for n in range(3 if r>.188 else 1 if r<.148 else 2):
                a=phase+n*2.24+self.r(-.38,.38)
                points=[]
                for i in range(5):
                    u=i*.334+.203
                    phi=a+.208*sin(.31+i*2.24)
                    points.append((x+r*cos(u)*cos(phi),y+1.12*r*cos(u)*sin(phi),z+front*r*1.051*sin(u),r*(.086-.018*i)))
                self.tube(j,blood,points,4,.65,end=sinew)
        for x,y,z,r in [(-.023,1.605,.482,.247),(.175,1.847,.385,.142),
                           (-.211,1.806,.412,.129),(-.253,1.53,.377,.099),(.193,1.413,.346,.103)]:
            sac('clutch',x,y,z,r)
        for s in both:
            name=str(s)
            j='sacs'+name
            self.bone(j,'chest',(s*.38,2.01,-.254),(s*.597,2.454,-.403))
            f=1.032 if s<0 else .73
            self.bud(j,ash,(s*.43,2.26,-.336),(.41*f,.518*f,.386*f),10)
            self.tube(j,blood,[(s*.38,2.37,-.26,.125),(s*.514,2.464,-.241,.113),
                            (s*.67,2.379,-.196,.092),(s*.68,2.209,-.119,.087)],7,end=red)
            for i in range(7 if s<0 else 5):
                a=i*2.39
                sac(j,s*(.492+.291*f*cos(a)),2.273+f*(.14+.307*sin(a)),(-.437+.213*cos(a))*f,self.r(.139,.225)*f,-1)
            for x,y,z,r in [(.715,2.247,-.061,.168),(.583,2.436,-.119,.134),
                            (.4,2.551,-.178,.111)]:
                sac(j,s*x,y-.197*(1-f),z,r*f)
            # Back legs: a smooth carpal club and a bone sickle.
            a,h='spur'+name,'hook'+name
            self.bone(a,'chest',(s*.51,2,-.28),(s*1.344,2.534,-.112))
            self.bone(h,a,(s*1.344,2.534,-.112),(s*1.62,2.041,.337))
            self.tube(a,blood,[(s*.433,2.004,-.275,.174),(s*.671,2.123,-.313,.117),
                (s*.923,2.19,-.284,.082),(s*1.14,2.317,-.202,.064),
                (s*1.303,2.476,-.141,.085),(s*1.344,2.534,-.112,.065)],9,.39,end=dead)
            self.tube(a,bone*.58,[(s*.568,2.093,-.281,.069),(s*.907,2.241,-.233,.059),
                (s*1.106,2.394,-.191,.033),(s*1.316,2.531,-.154,.017)],6,end=bone)
            self.barb(a,(s*1.29,2.468,-.14),(s*1.446,2.774,-.173),.083,.011,dead)
            self.tube(h,ash,[(s*1.307,2.477,-.128,.069),(s*1.378,2.537,-.083,.089),
                (s*1.476,2.475,-.01,.091),(s*1.548,2.38,.092,.071),(s*1.609,2.237,.262,.056),
                (s*1.622,2.061,.431,.049),(s*1.58,1.941,.574,.033),(s*1.458,1.822,.651,.004)],8,.32,end=bone)
            for i in range(3):
                self.barb(h,(s*(1.52+.041*i),2.412-.098*i,.043+.122*i),
                               (s*(1.4+.042*i),2.274-.098*i,.224+.121*i),.044,.028)
            for i in range(3):
                y=1.45+.179*i
                self.tube('clutch',dead,[(s*.272,y+.138,.173,.057),(s*.303,y+.061,.316,.043),
                      (s*.277,y,.436,.031),(s*.18,y-.066,.502,.003)],6,end=bone)
            for i in range(4):
                x=s*(.266+.112*i)
                self.barb(j,(x,2.376,-.303),(x+s*.178,2.689+(.281-.05*i)*f,-.355),.078,-.022,nail)
    def throat(self):
        # An inner throat recedes into a second aperture in the chest.
        self.bud('chest',recess*.5,(0,1.848,.217),(.229,.396,.099),13,.84)
        for s in both:
            points=[]
            for i in range(15):
                t=i/14
                y=1.456+t*.799
                q=sin(pi*t)
                x=s*(.016+.216*q**.72)
                z=.324+.098*q
                points.append((x,y,z,.054+.015*q))
                if i==0 or i==14:continue
                self.barb('chest',(x,y,z+.026),(x*self.r(.3,.72),y+self.r(-.067,.043),
                       z+.024+self.r(.019,.067)),self.r(.021,.033),.034,col=ivory)
                self.barb('chest',(x*.803,y,z-.063),(x*.291,y-.031,z-.1),.019,.039,col=bone*.8)
            self.tube('chest',lip,points,8,.76,.027,end=red,rough=.118)
            self.tube('chest',sinew,[(x-s*.027,y,z+.048,r*.189) for x,y,z,r in points],5,.76,.034,end=red)
            for i in range(5):
                x=s*(.236+.013*i)
                y=1.624+.104*i
                self.tube('chest',red,[(x,y,.377,.033),(x+s*.066,y+.022,.262,.048),
                   (x+s*.117,y+.031,.146,.041),(x+s*.167,y+.035,.003,.011)],7,.46,end=dead)
            # Two independently jointed feeding tendrils per side.
            for i in range(2):
                x=s*(.427+.092*i)
                y=2.15-.23*i
                z=-.346
                j='whip'+str(s)+'_'+str(i)
                q=j+'Tip'
                mid=(x+s*.77,y+.379,z+.199)
                self.bone(j,'chest',(x,y,z),mid)
                self.bone(q,j,mid,(x+s*1.038,y+.151,z+.622))
                self.tube(j,blood,[(x*.57,y-.16,z+.177,.169),(x,y,z,.126),
                    (x+s*.224,y+.117,z-.032,.103),(x+s*.415,y+.263,z-.033,.086),
                    (x+s*.568,y+.339,z+.021,.068),(x+s*.681,y+.383,z+.091,.058),
                    (*mid,.057,weights(j,q,.42)),(x+s*.866,y+.347,z+.291,.06,q),
                    (x+s*.964,y+.285,z+.376,.068,q),(x+s*1.038,y+.151,z+.622,.052,q),
                    (x+s*1.061,y-.03,z+.852,.041,q),(x+s*1.037,y-.167,z+.99,.036,q),
                    (x+s*1.002,y-.241,z+1.087,.031,q),(x+s*.929,y-.275,z+1.297,.022,q),
                    (x+s*.911,y-.197,z+1.45,.002,q)],9,.61,end=sinew,rough=.063)
                for n in range(4):
                    u=x+s*(1.027+.027*sin(n))
                    v=y+.104-n*.109
                    w=z+.642+n*.137
                    self.barb(q,(u,v,w),(u-s*.122,v-.081,w+.074),.038,.027)
                    self.bud(q,lip,(u,v,w),.05,6,.64,.146)
            for i in range(3):
                a=(s*(.164+i*.034),2.613-i*.07,.323)
                b=(s*(.247+i*.031),2.549-i*.096,.456)
                c=(s*(.262+i*.049),2.424-i*.121,.573)
                d=(s*(.186+i*.086),2.322-i*.117,.62)
                self.tube('head',dead,[(*a,.066),(*b,.051),(*c,.03),(*d,.005)],7,.45,end=bone)
            for i in range(3):
                self.tube('head',lip,[(s*.067,2.847+.036*i,.418-.059*i,.033),
                     (s*.149,2.844+.031*i,.338-.031*i,.038),
                     (s*.244,2.867+.056*i,.245-.027*i,.042),
                     (s*.309,2.921+.041*i,.061-.057*i,.025),
                     (s*.333,3.038+.019*i,-.235-.048*i,.009)],6,.59,end=dead)
                y=1.781+.136*i
                self.tube('chest',red,[(s*.23,y,.374,.022),(s*.279,y+.11,.316,.026),
                     (s*.364,y+.181,.242,.025),(s*.417,y+.196,.13,.016)],6,.71,end=lip)
            self.tube('jaw',sinew,[(s*.132,2.214,.417,.015),
                (s*.155,2.063,.496,.006,weights('jaw','chest',.541)),
                (s*.188,2.001,.427,.013,'chest')],5,.92,end=lip)
    def material(self):
        mat=bpy.data.materials.new(self.title+' / brine')
        mat.use_nodes=True
        mat.diffuse_color=(*self.tone,1)
        graph=mat.node_tree
        bs=graph.nodes.get('Principled BSDF')
        def attr(name,x,y):
            a=graph.nodes.new('ShaderNodeAttribute')
            a.attribute_name=name
            a.location=x,y
            return a
        def connect(dst,name,n,src):
            graph.links.new(n.outputs[src],dst.inputs[name])
        def calc(src,mode,a,b,x,y):
            node=graph.nodes.new('ShaderNodeMath')
            node.operation=mode
            node.location=x,y
            connect(node,0,src,'Fac')
            node.inputs[1].default_value=a
            node.inputs[2].default_value=b
            return node
        def rgb(n):
            return (*n,1)
        color=attr('Color',-476,413)
        wet=attr('wet',-760,183)
        glow=attr('glow',-768,-328)
        rough=calc(wet,'MULTIPLY_ADD',-.523,.733,-458,191)
        emission=calc(glow,'MULTIPLY',1.31,0,-460,-376)
        bump=graph.nodes.new('ShaderNodeBump');bump.location=-431,-59
        bump.inputs['Strength'].default_value=.37
        bump.inputs['Distance'].default_value=.004
        pores=graph.nodes.new('ShaderNodeTexNoise');pores.location=-780,-41
        pores.inputs['Scale'].default_value=149
        pores.inputs['Detail'].default_value=4
        connect(bump,'Height',pores,'Fac')
        connect(bs,'Base Color',color,'Color')
        connect(bs,'Roughness',rough,'Value')
        connect(bs,'Normal',bump,'Normal')
        bs.inputs['Emission Color'].default_value=rgb(self.flare)
        connect(bs,'Emission Strength',emission,'Value')
        return mat
    def bake(self):
        self.torso()
        self.skull()
        for s in both:self.arm(s)
        if self.bm:self.nest()
        if self.mw:self.throat()
        if self.br:self.fracture()
        arm=bpy.data.armatures.new(self.title+' / anatomy')
        rig=bpy.data.objects.new(self.title+' / pose',arm)
        self.col.objects.link(rig)
        rig.location.x=self.offset
        rig.data.display_type='STICK'
        rig.show_in_front=False
        bpy.context.view_layer.objects.active=rig
        bpy.ops.object.mode_set(mode='EDIT')
        for name,(parent,a,b) in self.bones.items():
            bone=arm.edit_bones.new(name)
            bone.head=a
            bone.tail=b
            if parent: bone.parent=arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        mesh=bpy.data.meshes.new(self.title+' / skin')
        mesh.from_pydata(self.verts,[],self.tris)
        mesh.validate(verbose=False)
        mesh.update()
        obj=bpy.data.objects.new(self.title,mesh)
        self.col.objects.link(obj)
        obj['dt_model']=self.name
        obj['dt_origin']=(self.offset,0.,0.)
        obj.parent=rig
        obj.modifiers.new('Muscle and bone','ARMATURE').object=rig
        mesh.materials.append(self.material())
        for bone in self.bones:obj.vertex_groups.new(name=bone)
        assert len(self.influence)==len(mesh.vertices)
        for i,weights in enumerate(self.influence):
            for name,w in weights:
                if w>0:obj.vertex_groups[name].add([i],w,'REPLACE')
        mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT').data.foreach_set(
            'color',np.array(self.color,np.float32).ravel())
        for name,data in [('wet',self.wet),('glow',self.glow)]:
            mesh.attributes.new(name,'FLOAT','POINT').data.foreach_set('value',np.array(data,np.float32))
        mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
        mesh.update()
        print(self.title,len(mesh.vertices),'points',len(mesh.loop_triangles),'tris',len(arm.bones),'bones',flush=True)
        return obj

def light(name,x,y,z,power,col,size=3):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.energy=power
    lamp.shape='DISK'
    lamp.size=size
    lamp.color=col
    ob=bpy.data.objects.new(name,lamp)
    stage.objects.link(ob)
    ob.location=(x,y,z)
    ob.rotation_euler=(Vector((x,0,1.62))-ob.location).to_track_quat('-Z','Y').to_euler()
def frame(loc,target,width):
    cam.location=loc
    cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=width
    cam.data.type='ORTHO'

if __name__=='__main__':
    giants=[]
    for strain,x in [('breaker',-4.3),('brood',0.),('maw',4.3)]:
        giants.append(Giant(strain,x).bake())
    stage=bpy.data.collections.new("Preview lights")
    scene.collection.children.link(stage)
    camera=bpy.data.cameras.new("Field guide")
    cam=bpy.data.objects.new("Field guide",camera)
    stage.objects.link(cam)
    scene.camera=cam
    frame((1.42,-17.62,3.9),(0,0,1.55),12.3)
    for g in giants:
        x=g.parent.location.x
        light('Window',x+1.76,-1.92,4.3,197,(.94,.91,.82),2.7)
        light('Edge',x-1.6,1.6,3.45,389,(.45,.74,1),2)
        light('Bounce',x-2.16,-1.85,.68,45,(1,.61,.443),2.4)
    scene.render.resolution_y=683
    bpy.context.view_layer.update()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                sp=area.spaces.active
                sp.shading.color_type='VERTEX'
                sp.shading.light='STUDIO'
                sp.shading.show_cavity=True
                sp.shading.cavity_type='WORLD'
                sp.overlay.show_overlays=False
                sp.region_3d.view_location=(0.,0.,1.53)
                sp.region_3d.view_distance=9.8
                sp.region_3d.view_perspective='ORTHO'
                sp.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(DEST),compress=True)
    if os.getenv('BOSS_RENDER'):
        scene.render.filepath=os.environ['BOSS_RENDER']
        bpy.ops.render.render(write_still=True)
