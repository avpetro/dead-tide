"""Offline DEM importer. Run with the path to a terrain tile cache.
Requires numpy, scipy and Pillow. The output is scenery beyond the county.
"""
from hashlib import sha256
from pathlib import Path
import sys, json, urllib.request
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

assets = Path(__file__).resolve().parents[2] / "assets/field"
cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True, parents=True)
meta = json.loads((assets / 'manifest.json').read_text())
tiles = []
def tile(x, y):
    url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{x}/{y}.png"
    path = cache / f"{x}-{y}.png"
    if not path.exists():
        urllib.request.urlretrieve(url, path)
    tiles.append(dict(url=url, sha256=sha256(path.read_bytes()).hexdigest()))
    rgb = np.asarray(Image.open(path), dtype=np.float32)
    return rgb[:,:,0]*256 + rgb[:,:,1] + rgb[:,:,2]/256 - 32768

h = np.block([[tile(x,y) for x in range(333,337)] for y in range(707,711)])
meta['relief'] = dict(region='North Cascades, Washington, USA', provider='Mapzen terrain tiles',
    attribution='United States 3DEP (formerly NED) and global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey.',
    license='US public domain elevation data', terms='https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
    processing='Terrarium elevation resampled and scaled to fit the distant scenery. Derived slope and sky visibility maps.', sources=tiles)
(assets / 'manifest.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False)+'\n')
# Keep the walkable land unchanged. Compress the survey around an open basin.
z,x = np.mgrid[-1:1:1024j,-1:1:1024j]
radius = np.maximum(abs(x),abs(z))
blend = np.clip((radius-.234)/.27,0,1)
blend = blend*blend*(3-2*blend)
height = -38 + blend*(38 + np.maximum(0,h-285)*.195)
# High frequency slope survives the geometry reduction. Blue holds ambient
# occlusion integrated over several scales, not a fixed sun direction.
nz,nx = np.gradient(gaussian_filter(height, .88), 3.7)
length = np.sqrt(1+nx*nx+nz*nz)
occlusion = sum(np.maximum(0,gaussian_filter(height,s)-height)/s for s in (3,9,28))
shade = np.stack([.5-.5*nx/length, .5-.5*nz/length, np.exp(-.28*occlusion)],axis=2)
Image.fromarray(np.clip(shade*255+.5,0,255).astype('uint8')).save(assets/'cascades.webp',quality=94,method=6)
coords = np.mgrid[0:1023:193j,0:1023:193j]
lo = map_coordinates(gaussian_filter(height,1.45),coords,order=1)
np.rint(lo*48).astype('<i2').tofile(assets/'cascades.bin')
