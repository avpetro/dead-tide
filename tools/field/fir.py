"""Bake radial crown slices from Poly Haven's full resolution Douglas fir.
Usage: python3 tools/field/fir.py CACHE (numpy, Pillow, scipy)."""
import sys, hashlib, json, urllib.request
from pathlib import Path
from PIL import Image
from scipy.ndimage import maximum_filter
import numpy as np

cache=Path(sys.argv[1])
target=Path(__file__).resolve().parents[2]/'assets/field'
spec=json.loads((target/'manifest.json').read_text())['fir']
def read(key):
    path=cache/key
    path.parent.mkdir(exist_ok=True,parents=True)
    link=spec['sources'][key]
    if not path.exists():
        urllib.request.urlretrieve(link['url'],path)
    assert hashlib.md5(path.read_bytes()).hexdigest()==link['md5']
    return path
g=json.loads(read('fir.gltf').read_text())
shape=read('fir_tree_01.bin')
def data(attr):
    a=g['accessors'][attr]
    v=g['bufferViews'][a['bufferView']]
    cols={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
    return np.memmap(shape, dtype={5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']], mode='r',
                     offset=v.get('byteOffset',0)+a.get('byteOffset',0), shape=(a['count'],cols))

# Orthographic coverage for eight wedges of the actual crown. Keep slender
# limbs connected to the trunk. The runtime uses the same radii and azimuths.
def bake():
    diffuse=np.asarray(Image.open(read('textures/fir_tree_01_twig_diff_1k.jpg')).convert('RGB'))
    mask=np.asarray(Image.open(read('alpha.jpg')).convert('L'))
    W,H=1024,2048
    out=np.zeros((H,W*4,4),dtype=np.uint8)
    for prim in g['meshes'][0]['primitives']:
        mat=prim['material']
        if mat==1:continue # Keep the game's solid trunk.
        twig=mat==2
        pos=data(prim['attributes']['POSITION'])
        tex=data(prim['attributes']['TEXCOORD_0'])
        face=data(prim['indices']).reshape(-1,3)
        for start in range(0,len(face),60000):
            ids=face[start:start+60000]
            xyz=pos[ids]
            uv=tex[ids]
            # Integrate area samples within the original triangles.
            steps=3 if twig else 30
            for i in range(steps):
                a=1-np.sqrt((i+.5)/steps)
                b=(1-a)*((.5+.618033989*i)%1)
                w=np.array([a,b,1-a-b],dtype=np.float32)
                x,y,z=(xyz*w[None,:,None]).sum(axis=1).T
                # The scanned stem leans 54 cm toward its tip.
                x-=.009*y+.003*np.maximum(y-7,0)**1.65
                z+=.0043*np.maximum(y-7,0)**2
                radius=np.sqrt(x*x+z*z)
                angle=np.rint(np.arctan2(z,x)*4/np.pi).astype(int)%8
                col=np.clip((W*(.5+np.where(angle<4,1,-1)*radius/8)).astype(int),1,W-2)+(angle%4)*W
                row=np.clip(((19.1-y)*H/18.).astype(int),1,H-2)
                if twig:
                    u,v=(((uv*w[None,:,None]).sum(axis=1)%1)*1024).astype(int).T
                    valid=mask[v%1024,u%1024]>95
                    light=np.clip(.49+.26*radius+.17*y/19,.49,1.5)
                    rgb=diffuse[v%1024,u%1024]*light[:,None]*np.array([.85,1.,1.02])
                    out[row[valid],col[valid],:3]=np.clip(rgb[valid],0,255)
                    out[row[valid],col[valid],3]=255
                else:out[row,col]=[66,55,40,255]
    # Prefilter for the alpha test and dilate colour under transparent texels.
    out=maximum_filter(out,size=(2,2,1))
    result=np.array(Image.fromarray(out).resize((2048,1024),Image.Resampling.LANCZOS))
    result[:,:,3]=np.clip(result[:,:,3]*1.24,0,255)
    clear=result[:,:,3]<16
    result[clear,:3]=maximum_filter(result[:,:,:3],size=(3,3,1))[clear]
    Image.fromarray(result).save(target/'silver-fir.webp',quality=88,method=5)
bake()
