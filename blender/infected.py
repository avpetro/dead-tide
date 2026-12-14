"""Dead Tide • original infected cast, in metres.

Run with Blender 4.3+ from a factory startup.  Each character is an editable
armature with named joints matching actors.js.  Surface coordinates below use
the engine's Y up, +Z forward convention; only vec() changes coordinate frame.
"""
import os, sys, random
from pathlib import Path
from functools import lru_cache
from math import sin, cos, tau, pi, exp, sqrt, atan2, hypot
import bpy
from mathutils import Vector, Quaternion, Euler

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

# Base pigment, clothing dye, trousers, shoulder width / 2, humerus, forearm
CAST = {
    'walker': ('968c78','576364','3b4144',.187,.301,.273),
    'runner': ('918571','6e3930','413e36',.187,.301,.273),
    'sprinter': ('867766','994629','513e36',.187,.301,.273),
    'brute': ('897866','8d6737','313b41',.187,.301,.273),
    'wretch': ('c2bba7','767569','483c37',.192,.480,.483),
    'blister': ('a59573','544733','403932',.322,.325,.290),
    'skitter': ('88675b','463433','383739',.236,.334,.344),
    'reel': ('918084','38484a','35383e',.194,.350,.323),
}
MEAT, VEIN, BONE, BLACK, RAW = '773433','402226','c8b996','201c1b','9a4b42'
LEATHER, TRIM, CLOT = '413831', '787165', '4e2021'
KINDS = list(CAST)
BOTH = (-1,1)
def vec(p): return (p[0],-p[2],p[1])
def sat(x): return min(1.,max(0.,x))
def mix(a,b,t): return a+(b-a)*t
@lru_cache(None)
def swatch(c): return tuple(b/255 for b in bytes.fromhex(c))
def tint(a,b,t):
    a,b=rgb(a),rgb(b)
    return tuple(mix(x,y,sat(t)) for x,y in zip(a,b))
def rgb(c): return swatch(c) if isinstance(c,str) else c
def gain(c,f): return tuple(sat(v*f) for v in rgb(c))
def blend(a,b,w):
    if w<=.008:return a
    if w>=.992:return b
    return (a,b,w)

def anatomy(kind):
    _,_,_,w,u,f=CAST[kind]
    e=1.419-u
    h=e-f
    tx=.118 if kind=='blister' else .089
    knuckles={s:{'wretch':1.84,'blister':1.21,'skitter':1.45,'reel':1.41 if s<0 else 1.1}.get(kind,1) for s in BOTH}
    joints={'hip':(None,(0,.94,0),(0,1.015,0))}
    def joint(name,parent,start,end):
        joints[name]=(parent,start,end)
    for s in BOTH:
        t=str(s);x=s*tx
        joint('thigh'+t,'hip',(x,.94,0),(x,.52,0))
        joint('shin'+t,'thigh'+t,(x,.52,0),(x,.1,0))
        joint('boot'+t,'shin'+t,(x,.1,0),(x,.04,.135))
    joint('chest','hip',(0,1.015,0),(0,1.581,.021))
    if kind=='blister': joint('sacs','chest',(0,1.207,.01),(0,1.207,.315))
    if kind=='reel': joint('siphon','chest',(0,1.282,.17),(0,1.282,.25))
    for s in BOTH:
        x=s*w;t=str(s);k=h-knuckles[s]*.084
        joint('upper'+t,'chest',(x,1.419,0),(x,e,0))
        joint('lower'+t,'upper'+t,(x,e,0),(x,h,0))
        joint('palm'+t,'lower'+t,(x,h,0),(x,k,.008))
        if kind in KINDS[4:]:
            joint('hooks'+t,'palm'+t,(x,k,.008),(x,k-.093*knuckles[s],.038))
    joint('head','chest',(0,1.581,.021),(0,1.765,.021))
    joint('jaw','head',(0,1.656,.055),(0,1.607,.125))
    return joints,knuckles

class Body:
    """Continuous weighted lofts, parallel-transport tendons, per-point stains."""
    def __init__(self,kind):
        self.name=kind
        self.p=[];self.f=[];self.c=[];self.w=[];self.panel=[]
        self.joints,self.knuckles=anatomy(kind)
        self.skin,self.suit,self.cargo,self.shoulder,self.upper,self.lower=CAST[kind]
        self.rand=random.Random(215+KINDS.index(kind)*71)
        self.r=self.rand.random
        self.blister=kind=='blister'
        self.wretch=kind=='wretch'
        self.skitter=kind=='skitter'
        self.reel=kind=='reel'
        self.brute=kind=='brute'
        self.special=kind in KINDS[4:]
        self.slender=kind in ['runner','sprinter','wretch','reel']
        self.shirt=kind in ['walker','runner','brute']
        self.side=1 if self.r()<.5 else -1
        self.phase=self.r()*tau

    def point(self,p,c,bone,panel=0):
        x,y,z=p
        frequency=sin(61*x+36*y+3*sin(42*z))+sin(41*z-55*y+sin(x*52))
        shade=(.92+self.r()*.136+frequency*.068)*(.72+.28*sat(y*3.8))
        # Subcutaneous mottling and elongated clotted veins on bare skin.
        R,G,B=rgb(c)
        if R>=G*1.03 and R>.39 and not panel:
            mottled=sin(x*58+z*117+2.8*sin(y*34+x*32))+cos(78*z+y*17+sin(221*x))+.72*sin(218*z+131*x+y*49)
            c=tint(c,'472628',.57*sat((mottled-1.03)*.93))
        # Dry dust at abraded edges, rain streaks and blotches of old blood.
        # Keep the pattern in actor space across seams and split garment pieces.
        v=sin(32*y+7*x+sin(26*z+self.phase))
        grime=.49*sin(31*x+3*v+self.phase)+.26*sin(53*z+14*y)+.34*sin(23*y-17*x+v)
        if panel:
            run=exp(-((x+.102*self.side+.013*sin(21*y))/.055)**2-((y-1.304)/.171)**2)
            stain=sat(.76*run+.32*grime+.18*frequency)
            c=tint(c,'451f1c',stain*.79)
            shade*=.94+.14*grime-.28*stain
        elif y<.84 and not self.special:
            shade*=.98+.15*grime
            c=tint(c,'625141',sat(grime-.27)*.48)
        if y<.36:
            c=tint(c,'483327',.49*sat((.31-y)/.26)*(.94+.5*frequency))
        self.p.append(vec(p))
        self.c.append(gain(c,shade))
        self.w.append(bone(p) if callable(bone) else bone)
        self.panel.append(panel)
        return len(self.p)-1

    def join(self,lo,hi,close=True,skip=None):
        n=len(lo)
        for i in range(n-1+int(close)):
            j=(i+1)%n
            if skip and skip(i):continue
            self.f.append((lo[i],lo[j],hi[j],hi[i]))

    def loft(self,rows,col,bone,N=14,warp=None,arc=None,cap=True,panel=0,tear=None):
        """Loft rows are (height, lateral radius, depth, centre z, centre x)."""
        rings=[]
        for j,row in enumerate(rows):
            y,w,d,*rest=row
            z,x=(rest+[0,0])[:2]
            lo,hi=arc(j,y) if arc else (0,tau)
            ring=[]
            for i in range(N):
                a=mix(lo,hi,i/(N-bool(arc)))
                p=(x+w*sin(a),y,z+d*cos(a))
                c=col(p,a,j,i) if callable(col) else col
                if warp:
                    p,c=warp(p,c,a,j,i)
                ring.append(self.point(p,c,bone,panel))
            if j:
                self.join(rings[-1],ring,not arc,lambda i:tear(j-1,i) if tear else False)
            rings.append(ring)
        if cap and not arc:
            self.f.append(tuple(reversed(rings[0])))
            self.f.append(tuple(rings[-1]))
        return rings

    def strand(self,path,col,bone,n=6,end=None,rough=0,cap=True):
        centers=[Vector(p[:3]) for p in path]
        last=None;u=None
        for j,(p,o) in enumerate(zip(path,centers)):
            tangent=(centers[min(len(path)-1,j+1)]-centers[max(0,j-1)]).normalized()
            if u is None:
                u=tangent.cross(Vector((0,1,0) if abs(tangent.y)<.86 else (0,0,1))).normalized()
            d=u.cross(tangent).normalized()
            u=tangent.cross(d).normalized()
            base=col[j] if isinstance(col,list) else col
            if end:base=tint(base,end,(j/(len(path)-1))**1.5)
            ring=[]
            for i in range(n):
                a=tau*i/n
                w=p[3]*(1+rough*(self.r()-.5))
                v=p[4] if len(p)>4 else w
                pos=o+u*(sin(a)*w)+d*(cos(a)*v)
                ring.append(self.point(pos,gain(base,.88+.13*sin(a)),bone))
            if last is not None:self.join(last,ring)
            elif cap:self.f.append(tuple(reversed(ring)))
            last=ring
        if cap:self.f.append(tuple(last))

    def lesion(self,cx,cy,cz,width,height,depth,target,base,meat=MEAT,scar=False,slant=.18):
        # Radial lip with frayed torn edges and a sunken bed.
        rim=[(1.02,.05,.75),(.81,.59,.67),(.55,.78,.98),(.32,.42,.52),(.12,.23,.24)]
        if scar:rim=[(1,.12,.73),(.69,.7,.75),(.34,.97,.87),(.04,.7,.92)]
        N=12 if width>.045 else 8
        cuts=[self.r() for i in range(N)]
        prev=None
        for j,(r,d,g) in enumerate(rim):
            ring=[]
            for i in range(N):
                q=cuts[i]
                a=tau*i/N
                x=width*r*cos(a)*(.63+.68*q)
                y=height*r*sin(a)*(.74+.39*q)
                z=depth*d*(.76+.41*q)
                c=tint(base,meat,sat(.42*j+q*.38))
                ring.append(self.point((cx+x+slant*y,cy+y,cz+z),gain(c,g),target))
            if prev:self.join(prev,ring)
            prev=ring
        self.f.append(tuple(prev))

    def legs(self):
        b=self.blister;w=self.wretch;k=self.skitter
        bare=w or k
        self.loft([(.788,.066,.082,-.012),(.827,.157,.102,-.008),(.869,.182,.133,-.012),(.938,.166,.131,-.008),(.997,.147,.095)],
                  self.cargo,'hip',18)
        if not b:
            self.loft([(.898,.178,.142,-.011),(.904,.183,.145,-.011),(.935,.177,.143,-.01),(.94,.168,.128,-.011)],
                      LEATHER,'hip',20)
            self.strand([(-.031,.92,.131,.008),(-.026,.92,.134,.022),(.023,.92,.134,.022),(.029,.92,.131,.009)],TRIM,'hip',6)
        for s in BOTH:
            x=(.118 if b else .089)*s;t=str(s)
            thigh='thigh'+t;shin='shin'+t;boot='boot'+t
            def weight(p):
                y=p[1]
                if y<.17:return blend(boot,shin,(y-.081)/.079)
                if y<.63:return blend(shin,thigh,(y-.458)/.124)
                return blend(thigh,'hip',(y-.82)/.15)
            scale=1.34 if b else .90 if bare else 1.08 if self.brute else 1
            def off(rows):
                return [(y,dx*scale,dz*scale,z,x+s*a) for y,dx,dz,z,a in rows]
            if bare:
                leg=off([(.068,.038,.044,-.005,0),(.103,.039,.046,-.005,.001),(.121,.047,.043,0,0),
                    (.151,.035,.039,-.002,.002),(.21,.038,.043,-.007,.003),(.298,.046,.053,-.019,.007),
                    (.34,.057,.065,-.025,.004),(.387,.061,.063,-.022,0),(.435,.052,.049,-.01,-.004),
                    (.478,.05,.053,.003,-.005),(.506,.061,.064,.012,-.006),(.533,.057,.063,.018,-.006),
                    (.581,.067,.071,.011,-.004),(.649,.071,.077,-.002,0),(.732,.082,.10,-.014,0),
                    (.828,.094,.12,-.011,0),(.925,.086,.094,-.005,-.002)])
                def musculature(p,c,a,j,i):
                    x,y,z=p
                    ridge=sin(4*a+2*y)*.05+.07*max(cos(a*2-1.3),0)
                    z+=ridge*.051+.002*self.r()
                    return (x,y,z),gain(c,.96+ridge)
                self.loft(leg,self.skin,weight,13,musculature)
                self.strand([(x-.012*s,.116,.031,.003),(x-.022*s,.214,.033,.006),
                             (x-.023*s,.393,.034,.008),(x-.012*s,.495,.064,.002)],RAW,weight,5,BONE)
                self.lesion(x,.34,.033,.026,.062,.009,weight,self.skin)
                self.loft([(.006,.049,.096,.038,x),(.023,.054,.097,.044,x),
                           (.041,.049,.101,.044,x),(.055,.042,.084,.027,x),
                           (.077,.038,.066,.011,x),(.1,.038,.048,-.002,x)],self.skin,weight,13)
                for a in range(5):
                    xx=x+(a-2)*.021*s;length=.181-.011*a
                    self.strand([(xx*.94,.049,.091,.011),(xx,.035,.129,.014),
                              (xx+.004*s,.021,length,.013-a*.0013),
                              (xx+.005*s,.022,length+.011,.007),(xx+.004*s,.011,length+.027,.0007)],
                              self.skin,boot,6,BLACK)
                rows=leg[10 if k else 13:]
                legwear=[(y,wd+.012,dp+.011,z,xx) for y,wd,dp,z,xx in rows]
            else:
                legwear=off([(.135,.055,.056,-.004,.003),(.15,.065,.069,-.003,0),(.172,.061,.069,-.007,-.002),
                  (.187,.071,.074,-.013,.004),(.206,.062,.063,-.01,.002),(.239,.068,.072,-.009,0),
                  (.255,.061,.066,-.01,.001),(.3,.065,.067,-.018,.004),(.355,.072,.076,-.019,.004),
                  (.418,.069,.07,-.011,0),(.434,.062,.059,-.008,.002),(.448,.068,.062,-.005,.002),
                  (.474,.061,.066,.007,.001),(.495,.068,.076,.012,-.003),(.526,.066,.068,.018,0),
                  (.542,.071,.072,.018,0),(.563,.065,.064,.012,-.002),(.579,.078,.079,.007,-.006),
                  (.618,.071,.073,.004,-.006),(.683,.082,.091,.002,-.003),(.72,.083,.091,-.001,.002),
                  (.78,.091,.106,-.006,.002),(.823,.097,.113,-.011,0),(.866,.097,.112,-.009,-.002),
                  (.907,.084,.11,-.013,-.008),(.962,.069,.096,-.014,-.011)])
            def wrinkled(p,c,a,j,i):
                u,y,z=p
                groove=sin(a*6+y*13+self.phase)*.003
                # Oblique folds compress behind the knee.
                bend=exp(-((y-.484)/.105)**2)
                groove+=bend*.0053*sin(107*y+s*3.1*a+self.phase)
                shade_line=sin(8*a+y*11)
                c=gain(c,.97+.086*shade_line+12*groove)
                rip=self.r()**3 if j==0 else 0
                y+=(.009+.004*cos(y*32))*sin(2*a+y*8*s)+(.006*self.r())+(.13 if bare else .024)*rip
                shade=.94+.08*sin(a*6+y*13)+.17*(self.r()-.5)
                if abs(y-.52)<.06 and cos(a)>.47:
                    c=tint(c,('a18977' if s<0 else CLOT),.15+.5*self.r())
                if self.reel and y<.55:c=tint(c,MEAT,.14+.18*sin(a*2+32*y))
                return (u+sin(a)*groove,y,z+cos(a)*groove),gain(c,shade)
            self.loft(legwear,self.cargo,weight,14,wrinkled,cap=False)
            if bare:continue
            # Weathered double seam on the outside, ragged leather boot & laces.
            seam=[(xc+wd*s,y,z,.0027) for y,wd,dp,z,xc in legwear[1::2]]
            self.strand(seam,gain(self.cargo,1.37),weight,4)
            if self.brute or self.name=='walker':
                self.loft([(y,w,d,-.012,x+s*dx) for y,w,d,dx in [(.644,.012,.056,.076),(.67,.017,.06,.084),(.727,.014,.064,.084),(.742,.018,.06,.087),(.752,.02,.066,.088),(.779,.016,.063,.084)]],gain(self.cargo,1.26),thigh,8)
            shoe=[(.004,.057,.128,.051),(.013,.064,.134,.051),(.028,.066,.133,.051),
                 (.036,.064,.133,.051),(.049,.062,.135,.055),(.062,.058,.125,.047),(.081,.056,.104,.033),
                 (.107,.052,.076,.013),(.139,.052,.066,.006),(.149,.057,.066,.006),(.177,.054,.062,.007)]
            def boot_finish(p,a,j,i):
                return BLACK if j<3 else TRIM if j==3 and self.name=='runner' else LEATHER
            self.loft([(y,wd,dp,z,x) for y,wd,dp,z in shoe],boot_finish,weight,14)
            for i in range(4):
                y=.068+.011*i;z=.16-.022*i
                self.strand([(x-.03,y-.004,z-.013,.004),(x+.002,y+.003,z,.004),(x+.032,y+.005,z-.013,.004)],TRIM,boot,4)

    def arms(self):
        w=self.wretch;b=self.blister;sk=self.skitter;r=self.reel
        shoulder=1.419
        e=shoulder-self.upper; h=e-self.lower
        for s in BOTH:
            t=str(s)
            u,l,palm='upper'+t,'lower'+t,'palm'+t
            hooks='hooks'+t if self.special else palm
            f=self.knuckles[s]
            x=s*self.shoulder
            g=1.64 if b else 1.32 if sk else .81 if w else 1.19 if self.brute else .94 if self.slender else 1
            if self.brute and s<0:g*=1.26
            if r and s<0:g*=1.36
            k=h-.084*f
            def weight(p):
                X,Y,Z=p
                if Y<e-.12:return blend(palm,l,(Y-h+.024)/.051)
                if Y<1.31:return blend(l,u,(Y-e+.043)/.093)
                return blend(u,'chest',sat((Y-1.356)/.204)*sat((.071+(x-X)*s)/.126))
            rows=[
               (h-.029,.026*f,.022*f, .002,0),
               (h-.007,.027*f,.024*f,.002,0),
               (h+.011,.029*f,.024*f,.002,0),
               (h+.031,.028*g+.003*f,.026*g,.002,.002),
               (h+self.lower*.256,.031*g,.029*g,.004,.003),
               (h+self.lower*.42,.037*g,.036*g,.005,.007),
               (h+self.lower*.57,.044*g,.042*g,.007,.01),
               (h+self.lower*.719,.052*g,.051*g,.002,.01),
               (h+self.lower*.817,.052*g,.052*g,-.002,.006),
               (e-.022,.043*g,.044*g,-.005,.004),
               (e,.041*g,.044*g,-.006,.001),
               (e+.029,.041*g,.044*g,-.004,0),
               (e+self.upper*.214,.044*g,.049*g,.002,-.001),
               (e+self.upper*.336,.049*g,.056*g,.003,-.002),
               (e+self.upper*.487,.052*g,.061*g,.005,-.003),
               (e+self.upper*.61,.052*g,.06*g,.003,-.002),
               (1.345,.058*g,.065*g,.001,-.002),
               (1.387,.071*g,.079*g,-.005,-.007),
               (1.42,.074*g,.082*g,-.005,-.01),
               (1.45,.063*g,.073*g,-.005,-.023*g),
               (1.473,.059*g,.067*g,-.006,-.041*g),
               (1.488,.044*g,.051*g,-.009,-.073*g),
               (1.497,.012*g,.026*g,-.01,-.093*g)]
            def striations(p,c,a,j,i):
                X,Y,Z=p
                tendon=.003*sin(4*a+9*Y*s)+.0014*sin(3*a+Y*14)+.0016*(self.r()-.5)
                # Dark hollows either side of the elbow, dry bloody fingers.
                clotted=.53*sat((h+.122-Y)/.17)+.28*sat((.09-abs(e-Y))/.087)
                shade=(.94+14*tendon+.19*(self.r()-.5))*(1.-.28*sat(cos(a+pi*.5*s)))
                if sk or r and s<0:clotted+=.73*sat(.35+.24*cos(a*4+Y*5)+self.r()*.34)
                return (X+tendon*sin(a),Y,Z+tendon*cos(a)),gain(tint(c,MEAT,clotted),shade)
            # Keep flesh under the sleeves even in the raised-arm pose.
            self.loft([(y,dx,dz,z,x+sx*s) for y,dx,dz,z,sx in rows],self.skin,weight,13,striations)
            # Raised cords on both faces of the forearm.
            for i in range(-1,2):
                path=[]
                for m,(y,dx,dz,z,sx) in enumerate(rows[2:12]):
                    a=s*(i*.405-.13+.35*sin(m*.31))
                    path.append((x+sx*s+(dx-.001)*sin(a),y,z+(dz-.001)*cos(a),(.0015+.0035*sin(pi*m/10))*g))
                self.strand(path,RAW if sk or i==0 else tint(self.skin,VEIN,.3),weight,5,
                            BONE if w or sk else self.skin,.24)
            if self.side==s or self.special:
                self.lesion(x+.008*s,e-self.lower*.24,.047*g,.022*g,.048*g,.008*g,weight,self.skin,MEAT,False,.23*s)
            # Sleeves ride along the humerus, with pulled cuffs and irregular tears.
            if self.shirt or (s==-1 and (r or w)):
                if self.name=='walker':
                    start=4 if s==-1 else 10
                elif self.name=='runner':start=13 if s==1 else 14
                else:start=14 if s==-1 else 6
                tr=rows[start:]
                sleeve=[]
                for j,(y,dx,dz,z,sx) in enumerate(tr):
                    amount=.012+.003*sin(j*3.8+s)
                    if j<3:amount+=.005
                    sleeve.append((y,dx+amount,dz+amount,z,x+sx*s))
                def seams(p,c,a,j,i):
                    X,Y,Z=p
                    ripple=.0039*sin(a*8+Y*21*s)+.0032*sin(a*4+Y*31)
                    extra=.086*self.r()**3 if j==0 else 0
                    Y+=.009*sin(2*a+Y*18)+.003*self.r()-extra
                    if self.brute and j in (2,3):c=tint('a69266','bbb795',self.r())
                    c=tint(c,CLOT,min(.9,.73*sat((3-j)/3)*self.r()+extra*6))
                    return (X+sin(a)*ripple,Y,Z+cos(a)*ripple),gain(c,.89+ripple*21+self.r()*.14)
                self.loft(sleeve,self.suit,weight,15,seams,cap=False,panel=1)
            elif self.name=='sprinter' or r:
                # Loose stained linen wraps.
                for n in range(3 if s==1 else 2):
                    y=h+.026*n+.062
                    rad=g*(.036+.005*n)
                    self.loft([(y+t,rad+u,rad+u,0,x+.008*s) for t,u in [(-.024,0),(-.018,.006),(.011,.008),(.016,.005)]],
                        tint('98866e',CLOT,self.r()*.54),weight,11,
                        lambda pp,c,a,j,i:((pp[0],pp[1]+.013*sin(a+n*1.37),pp[2]),c),cap=False)
            if sk or self.brute and s<0:
                for j in range(3):
                    y=e-.052-j*.042
                    self.strand([(x+s*.045*g,y,-.009,.023),(x+s*.071*g,y+.015,-.019,.019),
                            (x+s*(.108+.021*(3-j)),y+.064,-.036,.01),
                            (x+s*(.13+.026*(3-j)),y+.106,-.061,.001)],MEAT,l,6,BLACK,.32)
            self.hand(s,x,h,k,f,palm,hooks,weight)

    def hand(self,s,x,h,k,f,palm,hooks,weight):
        w=self.wretch;sk=self.skitter
        flesh=tint(self.skin,MEAT,.29 if not sk else .65)
        self.loft([(h+f*u,wd*f,dp*f,z*f,x) for u,wd,dp,z in [
            (-.096,.034,.011,.012),(-.084,.044,.017,.01),(-.069,.043,.018,.008),
            (-.049,.039,.022,.006),(-.026,.032,.022,.004),(-.008,.028,.022,.003),(.009,.027,.024,0)]],
            flesh,weight,12)
        # Opposable thumb. Pads, bent proximal joints, and nails are all separate
        # profile stations. The fourth finger curls farther and sits below the rest.
        self.strand([(x-.016*f*s,h-.026*f,.009,.016*f),(x-.034*f*s,h-.048*f,.021*f,.015*f),
                     (x-.047*f*s,h-.063*f,.028*f,.012*f),(x-.057*f*s,h-.079*f,.041*f,.012*f),
                     (x-.058*f*s,h-.094*f,.057*f,.009*f),(x-.054*f*s,h-.101*f,.063*f,.006*f),
                     (x-.045*f*s,h-.105*f,(.101 if self.special else .073)*f,.001)],
                    flesh,palm,7,BLACK if self.special else VEIN,.12)
        for i in range(4):
            a=i-1.5
            xx=x+s*a*.020*f
            # Extensor tendons branch from the wrist to each knuckle.
            self.strand([(x+s*a*.008*f,h-.017*f,-.017*f,.0015*f),
                    (x+s*a*.017*f,h-.054*f,-.013*f,.0036*f),(xx,k,-.005*f,.004*f)],
                    self.skin,palm,5,RAW)
            fan=s*a*f*(.036 if w else .026 if sk else .010)
            L=f*(.129 if w else .112 if sk else .083)*(1-.125*abs(a+.32))
            curl=.3+.115*i+.19*self.r()
            path=[]
            for v,z,wd,spread in [(-.167,.012,.0097,0),(.005,.011,.0116,.05),(.149,.008,.0099,.18),(.36,.006,.0087,.47),(.427,.007,.0104,.58),
                         (.53,.011,.0092,.68),(.708,.022,.0077,.89),(.767,.026,.0088,.96),(.867,.036,.0077,1),(.947,.045,.0068,1.01),(.96,.049,.0039,1.01)]:
                path.append((xx+fan*spread,k-v*L+(z-.012)*curl*f*.37,.009+f*((z-.01)*curl*1.52-.004*sin(pi*v)),wd*f))
            self.strand(path,flesh,hooks,6,VEIN,.077)
            X,Y,Z,D=path[-2]
            nail=(.065 if w else .042 if sk else .029 if self.special else .008)*f
            self.strand([(X,Y-.003*f,Z-.01*f,.007*f),(X,Y-.007*f,Z,.006*f),
                     (X-.06*nail*s*a,Y-.009*f,Z+nail*.5,.0043*f),
                     (X-.079*nail*s*a,Y-.009*f+nail*.47,Z+nail,.0005)],BLACK,hooks,5,BONE)

    def trunk_weight(self,p):
        x,y,z=p
        if self.blister:
            if y<.94:return blend('hip','sacs',sat((y-.77)/.17))
            if y<1.494:return blend('sacs','chest',sat((y-1.244)/.244))
        if y<1.112:return blend('hip','chest',sat((y-.938)/.174))
        if y>1.536:return blend('chest','head',.91*sat((y-1.536)/.087))
        return 'chest'

    def define_torso(self):
        w,b,sk,r=self.wretch,self.blister,self.skitter,self.reel
        width=.84 if w else 1.16 if self.brute else 1.22 if sk else .98 if r else .93 if self.slender else 1.
        self.width=width
        if b:
            self.torso=[(.815,.151,.131,-.017),(.876,.232,.186,.014),(.901,.252,.222,.053),
                    (.924,.276,.257,.074),(.964,.311,.283,.092),(1.014,.332,.301,.099),
                    (1.077,.346,.317,.086),(1.147,.352,.325,.073),(1.205,.349,.319,.059),
                    (1.263,.328,.297,.043),(1.284,.325,.277,.024),(1.301,.318,.254,.011),
                    (1.322,.317,.25,-.009),(1.361,.319,.255,-.004),(1.398,.312,.241,-.012),
                    (1.439,.287,.22,-.017),(1.46,.246,.192,-.026),(1.493,.196,.164,-.026),
                    (1.522,.152,.125,-.026),(1.546,.117,.105,-.019),(1.571,.093,.092,-.006)]
        else:
            self.torso=[]
            for y,a,d,z in [(.891,.162,.108,-.017),(.946,.159,.115,-.002),(.992,.148,.11,.001),
                   (1.035,.143,.104,.002),(1.086,.136,.101,.004),(1.143,.138,.101,.001),
                   (1.185,.147,.105,0),(1.216,.155,.112,.001),(1.25,.164,.118,.002),
                   (1.287,.176,.126,-.001),(1.313,.181,.128,-.002),(1.337,.185,.131,-.002),
                   (1.361,.185,.132,-.003),(1.387,.182,.129,-.004),(1.417,.176,.122,-.006),
                   (1.44,.169,.111,-.007),(1.463,.148,.092,-.013),(1.478,.126,.089,-.014),
                   (1.496,.101,.079,-.012),(1.518,.077,.072,-.01),(1.538,.061,.063,.002)]:
                gain1=width if y>1.19 else mix(1.,width,sat((y-.93)/.26))
                gain2=.87 if w else 1.15 if self.brute else 1.23 if sk else 1.
                if sk and y>1.24:z-=sin((y-1.24)*pi/.326)*.046
                self.torso.append((y,a*gain1,d*gain2,z))
        for y,a,d,z in [(1.558,.056,.059,.008),(1.583,.055,.058,.016),
                       (1.609,.056,.056,.021),(1.637,.052,.052,.022)]:
            if y<=self.torso[-1][0]:continue
            fac=1.19 if b else .85 if w else 1.08 if sk else 1.
            self.torso.append((y,a*fac,d*fac,z))

    def profile(self,y):
        for k,(Y,a,d,z) in enumerate(self.torso):
            if Y>=y and k:
                prev=self.torso[k-1];q=sat((y-prev[0])/(Y-prev[0]))
                return tuple(mix(A,B,q) for A,B in zip(prev[1:],(a,d,z)))
        return self.torso[-1][1:]

    def surface(self,a,y,out=0):
        wd,dp,z=self.profile(y)
        return ((wd+out)*sin(a),y,(dp+out)*cos(a)+z)
    def dz(self,x,y,clearance=0):
        wd,dp,z=self.profile(y)
        return sqrt(max(.02,1-(x/wd)**2))*dp+z+clearance

    def trunk(self):
        self.define_torso()
        w,b,sk,r=self.wretch,self.blister,self.skitter,self.reel
        waist=self.trunk_weight
        def tissue(p,c,a,j,i):
            x,y,z=p
            sx=abs(sin(a));front=cos(a);back=max(-front,0)
            normal=.0021*sin(a*5+y*11)+.0017*(self.r()-.5)
            if b:
                # Shift a recessed navel to the left of centre.
                normal-=.043*exp(-((x+.032)/.037)**2-((y-1.15)/.052)**2)*max(front,0)
                normal+=.008*sin(a*6+y*19)*sin(6*y)
                # Draw the skin inward beneath one suspender and let the
                # lower abdomen droop below the waistband on the other side.
                normal-=.018*exp(-((x-.25)/.022)**2)*sat(front)
                y-=.038*exp(-((y-.957)/.162)**2)*sat(front)*sat(1.-2.1*x)
                normal-=.018*exp(-((y-1.309)/.026)**2)*max(front,0)
                c=tint(c,MEAT,.49*sat(-normal/.026))
                c=tint(c,'615139',.25*sat(.4+.47*sin(a*8+y*13)+self.r()))
            else:
                if 1.181<y<1.458:
                    normal+=.007*cos(163*(y-1.17)+sx*2.8)*max(0,front)
                    normal+=.018*sin(sx*pi)*exp(-((y-1.38)/.047)**2)*front
                if y>1.23:
                    hollow=exp(-((x-.074*self.side)/.057)**2-((y-1.349)/.085)**2)*sat(front)
                    normal-=.012*hollow
                    c=tint(c,VEIN,.72*hollow)
                if 1.27<y<1.487:
                    normal+=back*(.018*(1-sin(2.12*pi*sx)))*(.89 if not sk else 1.42)
                if 1.04<y<1.21:
                    normal-=.015*max(0,front)*max(0,1-sx*2)
                if 1.14<y<1.43 and front>.42:
                    c=tint(c,MEAT,.56*sat((1-sx)*(.9 if w or sk or r else .4)+self.r()*.4))
            if y>1.48:c=tint(c,CLOT,sat(.26*cos(1.9*a+.32)+.18*self.r()+.15))
            shade=.98+.06*sin(y*61+sin(a*5))+normal*4.6-.35*sat((y-1.52)/.113)
            return (x+normal*sin(a),y,z+normal*front), gain(c,shade)
        self.loft(self.torso,self.skin,waist,32 if b else 26,tissue)
        for s in BOTH:
            # Sternocleidomastoid, clavicle and slack skin under the jaw.
            self.strand([(s*.045,1.627,.022,.011),(s*.044,1.587,.049,.011),
                         (s*.031,1.55,.056,.01),(s*.021,1.49,self.dz(s*.021,1.49),.012),
                         (s*.01,1.447,self.dz(s*.01,1.447),.002)],MEAT,waist,7,self.skin)
            self.strand([(*self.surface(s*a,y),r0) for a,y,r0 in [
                  (.007,1.438,.006),(.29,1.448,.012),(.575,1.466,.014),(.973,1.463,.013),
                  (1.395,1.44,.006)]],self.skin,waist,7,BONE)
        if not b and not self.shirt:
            # The first rib on the exposed side is shorter and ends abruptly.
            for s in BOTH:
                for j in range(7):
                    y=1.42-j*.039
                    span=1.36-.23*j/7 if j!=2 or s<0 else .67
                    path=[]
                    for t in range(7):
                        frac=t/6
                        h=y-.047*(1-sin(frac*pi))-.041*frac+.0038*sin(j*4.67+t*.79+s*2)+.014*s*(j/6)
                        ang=s*(.05+.029*j+frac*span)
                        rad=(.008+.006*sin(frac*pi))*(1-.85*frac**5)*(.79+.31*self.r())
                        path.append((*self.surface(ang,h,.003),rad))
                    color=tint(self.skin,BONE,.2+.34*self.r())
                    self.strand(path, [MEAT,tint(color,MEAT,.35),color,color,self.skin,self.skin,VEIN],waist,6,rough=.29)
                for j in range(4):
                    a=s*(.06+.112*j);y=1.435-self.r()*.127
                    length=.196+.132*self.r()
                    self.strand([(*self.surface(a+.047*sin(1.18*m+j),y-length*m/8,.014),
                                (.005+.004*self.r())*(1.-.9*m/8)) for m in range(9)],MEAT,waist,4,VEIN)
            self.strand([(*self.surface(0,1.437-j*.031,.001),.011+.008*self.r()) for j in range(9)],
                      RAW,waist,7,VEIN,.26)
            for j in range(10):
                y=1.005+.048*j
                z=self.surface(pi,y)[2]
                self.strand([(0,y-.025,z+.003,.017),(-.004,y,z-.007,.023),
                    (.004,y+.016,z-.015,.016),(0,y+.03,z+.008,.012)],VEIN,waist,6,self.skin,.14)
        if self.shirt:self.uniform()
        if b:self.bloat()
        if r:self.siphon()
        if w:self.shroud()
        if sk:self.crest()
        if self.name=='sprinter':self.scraps()
        if self.brute:self.brute_wraps()

    def uniform(self):
        # A continuous, open-front work shirt, with free rolled collar edges,
        # sleeve starts hidden under the armpit and a separate stained undershirt.
        runner=self.name=='runner'
        outer=self.suit;vest=self.brute;weight=self.trunk_weight
        N=24
        rows=[(.898,.037),(.949,.027),(.983,.015),(1.02,.016),(1.053,.022),
              (1.081,.013),(1.104,.02),(1.142,.015),(1.183,.012),
              (1.218,.015),(1.259,.014),(1.295,.019),(1.337,.016),(1.376,.015),
              (1.418,.013),(1.455,.018),(1.477,.021),(1.499,.022),(1.519,.009)]
        def layers(h,c):
            a,b,z=self.profile(h)
            return h,a+c,b+c,z
        def smock(p,col,a,j,i):
            x,y,z=p
            fold=.0029*sin(9*a+y*18)*sin(y*4)+.003*sin(13*a+y*12)
            stain=.3*sat((1.39-y)/.21) + .79*sat(1-abs(x+.054)/.08)*sat((y-1.12)/.25)*sat(cos(a))
            if self.r()>.91:stain+=self.r()*.4
            if y>1.42:y-=.077*max(0,cos(a))**6*sat((y-1.42)/.09)
            return (x+sin(a)*fold,y,z+cos(a)*fold),gain(tint(col,VEIN,stain),.92+fold*24+self.r()*.096)
        self.loft([layers(h,o*.62) for h,o in rows[1:18]],
             '686460' if runner else '867e69' if not vest else '35383a',weight,N,smock,cap=False)
        def gap(y):
            return (.41 if runner else .23 if vest else .33)+.16*sin(y*12+.54)+.15*sat((y-1.34)/.1)
        def arc(j,y):
            return gap(y)+.068,tau-gap(y)+.067
        def wrinkles(p,col,a,j,i):
            x,y,z=p
            pinch=exp(-((y-1.121)/.144)**2)*sat(.25+abs(sin(a)))
            wrinkle=.0051*cos(9*a+sin(y*25))+.0057*sin(4*a+y*27)
            wrinkle+=pinch*.0073*cos(74*y+sin(a*3.4)+a*4.3)
            if runner:
                y+=.032*sin(a-.54)-.038
                col=tint(col,'302827',.22*sat(.93*cos(6*a+5*y)))
            if vest:y+=.029*sin(2*a)*sat((1.43-y)/.27)
            rip=.13*self.r()**2 if j==0 else 0
            y+=.013*sin(a*3+y*18)+.009*self.r()-rip
            soil=sat(.75*sin(2*a-1)+.12*self.r())*.5
            stain=sat(.11+.79*self.r()**3+.49*max(0,(1.1-y)/.28)+.29*soil)
            if i in (0,N-1):wrinkle+=.004;col=gain(col,1.26)
            if vest and (j in [5,6,14,15] or i in (3,4,N-5,N-4)):col='ac9978'
            if runner and (i%5==2 or j%4==1):col=gain(col,.41)
            if self.r()>.81:stain+=.34
            return (x+sin(a)*wrinkle,y,z+cos(a)*wrinkle),gain(tint(col,CLOT,stain),.99+wrinkle*21)
        def torn(j,i):
            return (i==1 and j in (2,3,4)) or (i==13 and j in (3,4,5)) or (i==11 and j in (4,5))
        self.loft([layers(h,o+.013) for h,o in rows],outer,weight,N,wrinkles,arc=arc,tear=torn,panel=1)
        for s in BOTH:
            # Stitch-down seams along the front plackets and folded lapels.
            run=[]
            for y,out in rows[1:-1]:
                a=s*(gap(y)+.012)+.068
                run.append((*self.surface(a,y,out+.016),.0041))
            self.strand(run,gain(outer,1.44),weight,4,gain(outer,.81))
            lapels=[]
            for h,gapmod,flap in [(1.278,.006,.012),(1.332,.014,.059),(1.389,.07,.093),
                                  (1.419,.314,.096),(1.465,.24,.056),(1.51,.1,.023),(1.537,.046,.014)]:
                row=[]
                for j in range(4):
                    off=gap(h)+gapmod+0.007+flap*j*1.29
                    row.append(self.point(self.surface(s*off+.068,h+.018*sin(j)*flap,.038+(.017*sin(j*1.2))),
                                          gain(outer,[.65,1.15,1.21,.79][j]),weight,1))
                if lapels:self.join(lapels[-1],row,False)
                lapels.append(row)
            # Crusted streaks along the collar stain.
            for i in range(4):
                a=s*(.09+.072*i); y=1.42-self.r()*.06
                d=.084+.206*self.r()
                self.strand([(*self.surface(a+s*.04*sin(j*1.58),y-d*j/5,.016),.0039*(1-j/5.9)) for j in range(6)],CLOT,weight,4,'642e2c')
        if not vest:
            # Only one breast pocket survived. The curved patch, top flap
            # and frayed lower seam follow the same chest sections as the shirt.
            side=-1 if runner else 1
            def pocket(a,y,out):
                return self.surface(side*(.91+a),y+.059*a*side,out)
            for rows2 in [[(1.205,.14,.039),(1.227,.254,.042),(1.291,.259,.054),
                           (1.342,.242,.044)],[(1.284,.178,.065),(1.302,.256,.062),
                           (1.333,.26,.058),(1.348,.255,.047)]]:
                previous=[]
                for k,(y,wd,out) in enumerate(rows2):
                    line=[]
                    for i in range(7):
                        d=side*(i/3-1)*wd
                        fold=cos(i*2.4+k*.3)*.003
                        pos=pocket(d,y+fold,out+fold)
                        col=tint(outer,LEATHER,.21*sin(i+.38*k)+.14)
                        line.append(self.point(pos,gain(col,.76+fold*45+.18*k),weight,1))
                    if previous:self.join(previous,line,False)
                    previous=line
            self.strand([(*pocket(d,y,.051),.0022) for d,y in
                [(-.241,1.314),(-.24,1.231),(-.12,1.209),(.133,1.209),(.234,1.231),(.234,1.309)]],
                tint(outer,TRIM,.44),weight,4)
            self.strand([(*pocket(0,1.304,t),r) for t,r in
                [(.06,.008),(.068,.008),(.071,.004)]],TRIM,weight,6,LEATHER)
            # Torn strips pulled free of the left hem.
            for i in range(4):
                a=side*(.544+i*.128)
                y=.951+self.r()*.026
                x,_,z=self.surface(a,y,.037)
                length=.121+.083*self.r()
                self.strand([(x,y,z,.008),(x+.009,y-.065,z+.013,.006),
                    (x+.021,y-.104,z+.012,.004),
                    (x+.014,y-length,z+.013,.0007)],outer,weight,4,CLOT)
        # Rough diagonal tears in linen reveal raised pink tissue.
        for i in range(3 if not vest else 2):
            x=(-.024+i*.02)*self.side
            y=1.279+.027*i if not runner else 1.358-.081*i
            self.lesion(x,y,self.dz(x,y,.017),.013,.047*self.r()+.024,.007,
                        weight,VEIN,RAW,False,-.56*self.side)
        if not vest:
            # Metal snaps in the remaining placket.
            for h,out in rows[3:-3:3]:
                a=-gap(h)+.003
                x,y,z=self.surface(a,h,out+.022)
                self.strand([(x,y,z-.006,.007),(x,y,z+.003,.008),(x,y,z+.006,.005)],TRIM,weight,6,BLACK)
        if vest:
            for s in BOTH:
                self.strand([(s*.107,1.447,-.15,.025),(s*.132,1.503,-.091,.036),(s*.135,1.52,.027,.041),
                             (s*.132,1.477,.086,.035),(s*.159,1.335,.129,.036),
                             (s*.141,1.12,.099,.028),(s*.132,.942,.081,.021)],LEATHER,weight,6,TRIM)

    def shroud(self):
        # Torn bias-cut linen, with an irregular split from hip to calf.
        rows=[(.452,.242,.177,-.052),(.655,.238,.174,-.036),(.772,.22,.158,-.028),
              (.846,.216,.153,-.019),(.951,.184,.145,-.016),(1.004,.152,.118,.004),
              (1.061,.137,.106,.005),(1.142,.132,.109,.006),(1.235,.154,.136,-.003),
              (1.351,.188,.146,-.005),(1.442,.196,.127,-.006),(1.485,.139,.109,-.012),
              (1.51,.082,.096,-.003)]
        def shreds(p,c,a,j,i):
            x,y,z=p
            fold=(.012*cos(a*13+.56*sin(5*y))+.006*sin(a*9-y*11))*(1-.5*sat(y-1))
            if j<3:y+=.211*self.r()**1.92/(1+j*1.9)
            else:y+=.014*self.r()
            stain=sat(.1+.79*self.r()**4+.53*sat((.74-y)/.316)+.24*max(0,cos(a)))
            return (x+sin(a)*fold,y,z+cos(a)*fold),gain(tint(c,CLOT,stain),.96+11*fold)
        gaps=[.66,.54,.42,.38,.09,.027,.15,.22,.63,1.06,.79,.53,.35]
        self.loft(rows,self.suit,self.trunk_weight,34,shreds,
                  arc=lambda j,y:(gaps[j]+.28*sin(5*y),tau-gaps[j]+.28*sin(5*y)),
                  panel=1,tear=lambda j,i:(j==0 and i%3==1) or (j==1 and i in (4,12,14,21,23,27,29)))
        for s in BOTH:
            for j in range(4):
                x=s*(.051+j*.038)
                end=.29+.37*self.r()
                self.strand([(x*.8,.928,-.124,.018),(x,.812,-.139,.013),(x+s*.04,.615,-.184,.014),
                            (x+s*.046,end,-.189,.001)],self.suit,'hip',4,CLOT,.24)

    def scraps(self):
        # Remnants of a torn safety shirt hanging one-sided from the waist.
        def distort(p,c,a,j,i):
            x,y,z=p
            y+=.015*sin(3*a)-.014*self.r()-(.176*self.r()**2 if j==0 else 0)
            return (x,y,z),tint(c,VEIN,self.r()*.55)
        self.loft([(.795,.203,.153,-.026),(.879,.199,.154,-.021),(.935,.178,.147,-.012),
                   (.992,.162,.139,.006),(1.053,.159,.127,.006),(1.136,.161,.118,.003),
                   (1.219,.184,.14,.002),(1.321,.213,.148,-.001),(1.423,.202,.134,-.009),
                   (1.487,.126,.085,-.019)],self.suit,self.trunk_weight,29,distort,
                   arc=lambda j,y:(.011+1.58*sat((y-.97)/.33),tau-.07-.69*sat((y-1.08)/.27)),panel=1)

    def bloat(self):
        # Vascular networks cross the distended belly and feed a group of
        # blisters under the left breast; all follow the priming breath.
        for j in range(11):
            direction=(-1)**j
            a=direction*(.15+.09*j)
            y=1.34-.27*self.r()
            d=.13+.11*self.r()
            off=.14+.25*self.r()
            line=[]
            for i in range(7):
                t=i/6
                ang=a+off*t*direction+.065*sin(5*t+3*j)+.036*self.r()
                h=y-d*t+.021*sin(8*t+j)
                line.append((*self.surface(ang,h,.007),.007*(1-t**1.67)+.0006))
            self.strand(line,'5e3d49','sacs',5,VEIN,.24)
        for j in range(23):
            a=self.r()**2*1.38-.83 if j<14 else 2.33+self.r()*1.88
            y=1.21+.13*self.r()-.057*sin(a*5) if j<14 else 1.06+.23*self.r()
            rad=.012+.027*self.r()**2
            start=Vector(self.surface(a,y,.007))
            n=Vector((sin(a),-.14,cos(a))).normalized()
            path=[(*(start+n*rad*d),rad*q) for d,q in [(-.59,1.37),(.02,1.11),(.28,.91),(.55,.67),(.74,.13)]]
            self.strand(path,[VEIN,MEAT,'925130','b38848','c68a62'],'sacs',8,rough=.36)
        for i in range(6):
            x=-.19+.326*self.r()
            y=1.002+.088*self.r()
            self.lesion(x,y,self.dz(x,y,.005),.009+.024*self.r(),.017+self.r()*.044,.008,'sacs',self.skin,MEAT,False,self.r()-.5)
        # Torn denim around the lumbar spine and a bandage over one shoulder.
        self.loft([(.643,.262,.188,-.008),(.775,.254,.17,-.015),(.839,.236,.152,-.023),(.893,.243,.184,.016),(.936,.277,.257,.073)],
                  self.cargo,self.trunk_weight,23,
                  lambda p,c,a,j,i:((p[0],p[1]+(.131*self.r()**2 if not j else .017*self.r()),p[2]),gain(c,.88+self.r()*.19)),
                  cap=False)
        for s in BOTH:
            for j in range(3):
                a=.951+j*.059
                pts=[(*self.surface(s*a,y,.015),.017) for y in (1.058,1.225,1.303,1.361,1.417)]
                pts.extend([(s*(.257-j*.018),1.475,.077,.016),(s*(.231-j*.017),1.498,-.068,.018),
                           (s*(.214-j*.016),1.418,-.18,.018),(s*(.235-j*.017),1.225,-.188,.014)])
                pts.insert(0, (*self.surface(s*a,.897,.011),.015))
                pts.insert(1, (*self.surface(s*a,.974,.011),.015))
                self.strand(pts,gain(LEATHER,.84+self.r()*.56),self.trunk_weight,5)

    def siphon(self):
        # A second muscular rosette opens on the sternum. Coils at the
        # scapula wind over one shoulder, continuous with the back tendons.
        for i in range(3):
            d=.038+.003*i;a=.154+.061*i
            arc=[(-.042,1.243,.174,d*.54),(-a*.89,1.31,.18,d),
                (-a,1.411,.136,d),(-a*1.07,1.529,.114,d*.94),(-a*1.03,1.618+i*.039,.059,d*.9),
                (-a*.93,1.66+i*.041,-.052,d*.94),(-a*.83,1.613+i*.037,-.161,d*.92),
                (-a*.66,1.519,-.189,d),(-a*.5,1.346,-.159,d),(.031,1.17,-.126,d*.44)]
            self.strand(arc,[VEIN,MEAT,MEAT,'603641','75484a','704750','855c61',VEIN,VEIN,RAW],
                        'chest',10,rough=.16)
            for sign in BOTH:
                self.strand([(x-.69*q*sign,y+.49*q,z+q*.72,.0062) for x,y,z,q in arc],VEIN,'chest',5,RAW)
        # Inward-folding, bruised lips with hooks that arc back into the dark.
        prev=None
        for j,(r,z,c) in enumerate([(.089,.077,BLACK),(.133,.104,VEIN),(.141,.162,MEAT),(.132,.203,VEIN),
                    (.104,.229,'94525a'),(.083,.228,'863242'),(.072,.213,'562230'),(.064,.168,BLACK),(.004,.142,'100d10')]):
            ring=[]
            for i in range(42):
                a=tau*i/42; wiggle=1+.092*sin(a*14+j*.28)+.047*self.r()+.093*sin(a*3+.77)
                ring.append(self.point((cos(a)*r*.916*wiggle,1.282+sin(a)*r*1.061*wiggle,z+.005*sin(13*a)),c,'siphon'))
            if prev:self.join(prev,ring)
            prev=ring
        for j in range(21):
            a=tau*j/21+.045*sin(2.47*j)
            points=[]
            for z,rad,t in [(.207,.081,.012),(.224,.079,.012),(.243,.068,.006),(.235,.039+.029*self.r(),.0006)]:
                bend=.058*sin(3*j+1.4) if t<.01 else 0
                points.append((cos(a+bend)*rad*.916,1.282+sin(a+bend)*rad*1.061,z,t))
            self.strand(points,['64272c','978473','d3bf9a',BONE],'siphon',5)
        for j in range(7):
            a=-.25+.088*j
            self.strand([(*self.surface(a+.091*sin(i*.46+j*.54),1.182-.029*i,.009),.012*(1-.09*i))
                          for i in range(9)],MEAT,'chest',5,VEIN,.2)
        for s in BOTH:
            for i in range(4):
                y=1.147+i*.081
                self.strand([(s*.102,y,.131,.009),(s*.159,y+.031,.07,.018),
                       (s*.172,y-.044,.024,.016),(s*.119,y-.091,-.093,.009),
                       (s*.075,y-.004,-.133,.004)],CLOT,'chest',6,RAW)
    def crest(self):
        # Backward-canted osteoderms emphasize the pouncer's crouched outline.
        for j in range(7):
            y=1.113+.062*j
            z=self.surface(pi,y)[2]
            size=.56+.42*j/6
            self.strand([(0,y,z+.045,.074*size),(.003,y+.009,z-.04,.081*size),
                         (.002,y-.008,z-.137*size,.047*size),(.007,y-.044,z-.216*size,.024*size),
                         (-.016,y-.1,z-.268*size,.001)], [MEAT,'633e38','463236','3b2925',BLACK],'chest',8,rough=.33)
            for s in BOTH:
                self.strand([(s*.019,y,z-.086*size,.023*size),(s*.069,y+.021,z-.01,.028*size),
                             (s*.114,y+.028,z+.026,.018*size),(s*.161,y+.041,z+.082,.003)],VEIN,'chest',5,RAW)
        for s in BOTH:
            for i in range(3):
                x=s*(.122+.049*i);y=1.421-i*.023+.014*sin(i+s)
                self.strand([(x,y,.012,.061),(x,y+.077,-.053,.046),
                     (x*1.13,y+.103+.037*sin(i+s),-.139,.029),(x*1.31,y+.127+.038*sin(i+s),-.213,.018),
                     (x*1.45,y+.114,-.249,.0015)],MEAT,'chest',7,BLACK,.28)

    def brute_wraps(self):
        for i in range(6):
            y=1.16+.042*i
            radius=.091+.007*self.r()
            self.loft([(y+dy,radius+dr,radius+dr,0,-.19) for dy,dr in [(-.016,-.003),(.0,.007),(.031,.002)]],
                      tint('98846a',MEAT,self.r()*.46),'upper-1',13,
                      lambda p,c,a,j,k:((p[0],p[1]+.028*sin(a+.31*i),p[2]),c),cap=False)
        for i in range(8):
            x=-.237-.015*self.r()
            z=.063-.016*i
            self.strand([(x,1.444,z,.027),(x-.037,1.458,z,.022),
                         (x-.016,1.49+.031*self.r(),z-.01,.016),(x-.024,1.525+self.r()*.047,z-.018,.001)],VEIN,'upper-1',6,BONE)
    def build(self):
        self.legs()
        self.trunk()
        self.arms()
        return self


def material():
    m=bpy.data.materials.get('Torn linen • old blood')
    if m:return m
    m=bpy.data.materials.new('Torn linen • old blood')
    m.use_nodes=True
    nodes,links=m.node_tree.nodes,m.node_tree.links
    p=nodes.get('Principled BSDF')
    a=nodes.new('ShaderNodeVertexColor');a.layer_name='Color';a.location=(-530,300)
    # Layer physical grime and dried, rusty stains using object coordinates
    # before deformation. The runtime material uses the same two scales.
    coarse=nodes.new('ShaderNodeTexNoise');coarse.location=(-1390,720)
    coarse.inputs['Scale'].default_value=27;coarse.inputs['Roughness'].default_value=.67
    coarse.inputs['Detail'].default_value=8
    palette=nodes.new('ShaderNodeValToRGB');palette.location=(-1130,720)
    links.new(coarse.outputs['Fac'],palette.inputs['Fac'])
    cr=palette.color_ramp.elements
    cr[0].position=.29;cr[0].color=(.08,.013,.015,1)
    cr[1].position=.702;cr[1].color=(1.27,1.31,1.26,1)
    cr.new(.381).color=(.39,.077,.052,1)
    cr.new(.416).color=(.58,.42,.312,1)
    cr.new(.57).color=(1.,.99,.87,1)
    layers=nodes.new('ShaderNodeMixRGB');layers.location=(-477,640)
    layers.blend_type='MULTIPLY';layers.inputs[0].default_value=.96
    links.new(a.outputs['Color'],layers.inputs[1])
    links.new(palette.outputs['Color'],layers.inputs[2])
    links.new(layers.outputs['Color'],p.inputs['Base Color'])
    skin=nodes.new('ShaderNodeAttribute');skin.attribute_name='wet';skin.location=(-735,37)
    rough=nodes.new('ShaderNodeMapRange');rough.location=(-473,43)
    rough.inputs['To Min'].default_value=.81;rough.inputs['To Max'].default_value=.31
    links.new(skin.outputs['Fac'],rough.inputs['Value'])
    links.new(rough.outputs['Result'],p.inputs['Roughness'])
    noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=186
    noise.inputs['Detail'].default_value=4;noise.inputs['Roughness'].default_value=.69;noise.location=(-780,-319)
    bump=nodes.new('ShaderNodeBump');bump.location=(-423,-286)
    bump.inputs['Strength'].default_value=.46;bump.inputs['Distance'].default_value=.0015
    links.new(noise.outputs['Fac'],bump.inputs['Height'])
    links.new(bump.outputs['Normal'],p.inputs['Normal'])
    return m

def assemble(kind,offset):
    a=Body(kind).build()
    label=kind.title()
    coll=bpy.data.collections.new(label)
    bpy.context.scene.collection.children.link(coll)
    skel=bpy.data.armatures.new(label+' • motion')
    rig=bpy.data.objects.new(label+' • joints',skel)
    coll.objects.link(rig)
    rig.location=offset
    rig['dt_origin']=offset
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    for key,(parent,origin,end) in a.joints.items():
        bone=skel.edit_bones.new(key)
        bone.head=vec(origin);bone.tail=vec(end)
        if parent:bone.parent=skel.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    skel.display_type='STICK'
    mesh=bpy.data.meshes.new(label+' • anatomy')
    mesh.from_pydata(a.p,[],a.f)
    mesh.update()
    mesh.validate(verbose=True)
    obj=bpy.data.objects.new(label+' • body',mesh);coll.objects.link(obj)
    obj['dt_model']=kind;obj['dt_origin']=offset
    obj.location=offset
    attr=mesh.color_attributes.new('Color','FLOAT_COLOR','POINT')
    attr.data.foreach_set('color_srgb',[v for c in a.c for v in (*c,1.)])
    mesh.attributes.new('panel','INT','POINT').data.foreach_set('value',a.panel)
    wet=[min(.97,.16+1.69*sat(r-g-.061)+.34*sat(.62-g)) if not k else .025 for (r,g,b),k in zip(a.c,a.panel)]
    mesh.attributes.new('wet','FLOAT','POINT').data.foreach_set('value',wet)
    mesh.materials.append(material())
    for f in mesh.polygons:f.use_smooth=True
    groups={key:obj.vertex_groups.new(name=key) for key in a.joints}
    for i,b in enumerate(a.w):
        if isinstance(b,str):
            groups[b].add([i],1.,'REPLACE')
        else:
            u,v,f=b
            groups[u].add([i],1.-f,'REPLACE')
            groups[v].add([i],f,'REPLACE')
    mod=obj.modifiers.new('Motion','ARMATURE')
    mod.object=rig
    mesh.calc_loop_triangles()
    from heads import add_head
    face=add_head(kind,rig,offset)
    face.data.calc_loop_triangles()
    print(f"{label:10} {len(a.p):5} points • {len(mesh.loop_triangles):5} body + {len(face.data.loop_triangles):5} head triangles")
    return rig

def gallery_pose(rig,kind):
    # Relax the elbows and spine for turntable inspection. Rest animation and
    # the DTM exporter still see the original, unmodified joint transforms.
    i=KINDS.index(kind)
    frame=Quaternion((1,0,0),pi/2)
    def turn(name,x=0,y=0,z=0):
        bone=rig.pose.bones[name]
        q=bone.bone.matrix_local.to_quaternion()
        rot=Euler((x,y,z),'ZYX').to_quaternion()
        bone.rotation_quaternion=q.inverted() @ frame @ rot @ frame.inverted() @ q
    bent=[.204,.296,.19,.121,.115,-.05,.506,.14][i]
    tilt=[-.07,.125,.105,-.063,.21,.103,.09,-.16][i]
    turn('chest',bent,.035,tilt*.32)
    turn('head',-.78*bent,(-1)**i*.082,tilt)
    turn('jaw',.078)
    for s in BOTH:
        side=str(s)
        f=-.22-.15*sin(i+s*2)
        turn('upper'+side,f,-.23*s,(.117+.024*cos(i+s))*s)
        turn('lower'+side,-.32-.15*s,-.16*s)
        turn('palm'+side,.272,-.74*s,.095*s)
        turn('thigh'+side,-.083+s*.087,0,.064*s)
        turn('shin'+side,.156)
        turn('boot'+side,-.076-s*.087,.032*s,-.063*s)
        if kind in KINDS[4:]:turn('hooks'+side,-.27)

def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    for i,k in enumerate(KINDS):
        gallery_pose(assemble(k,((i-3.5)*1.11,0,0)),k)
    bpy.context.view_layer.objects.active=None
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.type='SOLID';space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            view=space.region_3d
            view.view_location=(0,0,.91)
            view.view_distance=7
            view.view_rotation=(.707107,.707107,0,0)
            view.view_perspective='ORTHO'
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'infected.blend'),compress=True)
if __name__=='__main__':scene()
