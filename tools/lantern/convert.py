"""Convert the original scene and props outside the game. See README.md."""
import sys, json, os, glob, subprocess, hashlib
from pathlib import Path
import numpy as np
import collada, DracoPy
from PIL import Image, ImageDraw
from scipy import ndimage

root=Path(__file__).resolve().parents[2]
os.chdir(sys.argv[1])
b=json.load(open("Bistro.gltf"))
blob=Path("Bistro.bin").read_bytes()
out=root/"assets/field"
parts=[]
layers={}
files={}
wall=Image.new('L',(400,400))
pen=ImageDraw.Draw(wall)
height=np.zeros((400,400),np.float32)
def track(file):
    if str(file) not in files: files[str(file)]=hashlib.sha256(Path(file).read_bytes()).hexdigest()
def layer(file,alpha=False):
    if file: track(file)
    return layers.setdefault((file,alpha),len(layers))
def emit(key,p,n,u,tri,tex,glow,ratio,detail,masked=False):
    # Keep positions, normals, UV and indices separate during simplification.
    meta=[key,len(p),tri.size,tex,glow,ratio,detail,masked]
    with open('source.bin','ab') as f:
        for a in [p,n,u]: a.astype('<f').tofile(f)
        tri.astype('<u4').tofile(f)
    parts.append(meta)
def gate(p,n,u,tri):
    # Cut a walkable opening in the south perimeter wall, including its
    # cornice, without changing the UVs on either side of the breach.
    a=p[tri]
    lo,hi=a.min(1),a.max(1)
    cut=(hi[:,0]>53)&(lo[:,0]<62)&(hi[:,2]>51)&(lo[:,2]<75)
    rows=np.column_stack([p,n,u])
    extra=[]
    faces=[]
    for f in tri[cut]:
        for side,x in [(-1,53),(1,62)]:
            poly=[]
            for i,j in zip(f,np.roll(f,-1)):
                v,w=rows[i],rows[j]
                if (v[0]-x)*side>=0:poly.append(i)
                if (v[0]-x)*(w[0]-x)<0:
                    poly.append(len(rows)+len(extra))
                    extra.append(v+(w-v)*((x-v[0])/(w[0]-v[0])))
            for j in range(2,len(poly)): faces.append([poly[0],poly[j-1],poly[j]])
    r=np.vstack([rows,extra])
    return r[:,:3],r[:,3:6],r[:,6:],np.vstack([tri[~cut],faces])

def bistro():
    track('Bistro.bin');track('Bistro.gltf')
    for i in (0,2,4,7):
        for prim in b["meshes"][i]["primitives"]:
            j=prim["material"]
            mat=b["materials"][j]
            ext=prim['extensions']['KHR_draco_mesh_compression']
            v=b['bufferViews'][ext['bufferView']]
            start=v.get('byteOffset',0)
            geo=DracoPy.decode(blob[start:start+v['byteLength']])
            atts={t['unique_id']:t['data'] for t in geo.attributes}
            attr={k:atts[n] for k,n in ext["attributes"].items()}
            p=attr['POSITION'].copy()
            p[:,1]-=.208
            n=attr['NORMAL']
            u=attr['TEXCOORD_0']
            tri=geo.faces.astype('i')
            if j in (53,111):p,n,u,tri=gate(p,n,u,tri)
            # Keep kerbs low enough to step onto. Bottom out just above
            # the terrain while retaining vertical separation of decals.
            p[:,1]=p[:,1]-.125*np.clip((p[:,1]-.015)/.19,0,1)
            pbr=mat['pbrMetallicRoughness']
            path=None
            if 'baseColorTexture' in pbr:
                ix=b['textures'][pbr['baseColorTexture']['index']]['extensions']['EXT_texture_avif']['source']
                path=b["images"][ix]["uri"]
            leaf=j in (1,6,7,10,11,82,83)
            # Rasterize actual geometry where a standing body can touch
            # it. Ignore foliage, small trim and hanging signs.
            if not leaf and j not in (8,12,13,14,16,17,18,21,27,86,101,115):
                vtx=p[tri]
                lo=vtx[:,:,1].min(1);hi=vtx[:,:,1].max(1)
                cells=np.rint(2*(vtx[(lo<1.75)&(hi>.8)][:,:,[0,2]]+90)).astype('i')
                for face in cells:
                    pen.polygon(face.ravel().tolist(),fill=1)
                x,y,z=p.T
                np.maximum.at(height,((2*z+180).astype(int).clip(0,399),(2*x+180).astype(int).clip(0,399)),y)
            detail=leaf or j in (0,2,3,4,5,8,9,12,13,14,15,19,20,22,27,32,74,75,81,84,85,86,89,91,92,93,94,95,96,97,98,99,113,114,115,116,117,118,119,120,121,122)
            ratio=.075 if j==82 else .24 if leaf else .20 if j in (8,12,13,14,112) else .43 if len(tri)>2400 else .78
            # Surface categories used for window light, wet cobbles and lamps.
            glow=1 if j in (27,32,47,98,99,114,122,123) else .76 if j in (30,42,49,65) else .5 if j in (41,62) else .25 if 102<=j<=110 else 0
            emit('row',p,n,u,tri,layer(path,mat.get('alphaMode')=='MASK'),glow,ratio,detail,mat.get('alphaMode')=='MASK')
    height[:]=ndimage.maximum_filter(height,size=4)
    ndimage.gaussian_filter(height,sigma=4).astype('<f').tofile("height.bin")
    # Merge collinear cells into boxes for the shared collision grid.
    grid=ndimage.binary_fill_holes(np.asarray(wall)>0).copy()
    boxes=[]
    for j,i in np.argwhere(grid):
        if not grid[j,i]:continue
        x=i+1
        while x<400 and grid[j,x]: x+=1
        z=j+1
        while z<400 and grid[z,i:x].all():z+=1
        boxes.append([(i+x-1)/4-90,(j+z-1)/4-90,(x-i)/2,(z-j)/2,round(float(max(1.1,min(32,height[j:z,i:x].max()))),1)])
        grid[j:z,i:x]=False
    (root/'src/tide/row-bounds.js').write_text('// Generated by tools/lantern/convert.py from the street mesh.\nexport const rowBounds='+json.dumps(boxes,separators=(',',':'))+';\n')

    print(len(boxes),'collision strips')

def props():
    for group,items in {
        'small-warehouse':'ShelfD ClutteringA ClutteringC ClutteringD PalletJackB TrashCanC DeskC',
        'bookstore':'Bicycle InfoDesk BookshelfC',
        'hospital':'nursesstation',
        'small-house':'Sofa Bed ChairD CoffeeTable KitchenCabinet Refrigerator NightStand ReadingDesk'
    }.items():
        for name in items.split():
            folder=next(Path('aws-robomaker-'+group+'-world-ros1/models').glob('*_'+name+'_01'))
            dae=next((folder/'meshes').glob('*visual.*[Ee]'))
            track(dae)
            doc=collada.Collada(str(dae))
            parts0=[]
            for g in doc.scene.objects('geometry'):
                for prim in g.primitives():
                    if prim.vertex is None:continue
                    if hasattr(prim,'triangleset'):prim=prim.triangleset()
                    if prim.vertex is None:continue
                    diff=prim.material.effect.diffuse
                    path=os.path.normpath(dae.parent/diff.sampler.surface.image.path) if hasattr(diff,'sampler') else None
                    uv=prim.texcoordset[0][prim.texcoord_indexset[0]].reshape(-1,2).copy()
                    uv[:,1]=1-uv[:,1]
                    p=prim.vertex[prim.vertex_index].reshape(-1,3)
                    n=prim.normal[prim.normal_index].reshape(-1,3)
                    if doc.assetInfo.upaxis=='Z_UP':
                        p=p[:,[0,2,1]]*[1,1,-1];n=n[:,[0,2,1]]*[1,1,-1]
                    verts,index=np.unique(np.c_[p,n,uv].round(5),axis=0,return_inverse=True)
                    parts0.append((verts,index.reshape(-1,3),layer(path)))
            vertices=np.concatenate([a[:,:3] for a,_,_ in parts0])
            low=vertices.min(0);hi=vertices.max(0)
            center=(low+hi)/2;center[1]=low[1]
            print(name,(np.ptp(vertices,0)/(hi[1]-low[1])).round(2),sum(len(t) for _,t,_ in parts0))
            for a,tri,tex in parts0:
                emit(name,(a[:,:3]-center)/(hi[1]-low[1]),a[:,3:6],a[:,6:8],tri,tex,0,min(.85,2400/len(tri)),False)

Path('source.bin').write_bytes(b'')
bistro()
props()
json.dump(parts,open('parts.json','w'))
json.dump(files,open(root/'tools/lantern/checksums.json','w'),indent=1)
width=320
atlas=Image.new('RGBA',(width*12,width*((len(layers)+11)//12)),'white')
for (file,alpha),k in layers.items():
    if not file:continue
    tex=Image.open(file).convert('RGBA' if alpha else 'RGB').resize((width,width),Image.Resampling.LANCZOS)
    atlas.paste(tex,(width*(k%12),width*(k//12)))
print('layers',len(layers),flush=True)
atlas.save(out/'arcade.webp',quality=90,method=5)
subprocess.run(['node',str(root/'tools/lantern/pack.mjs')],check=True)
