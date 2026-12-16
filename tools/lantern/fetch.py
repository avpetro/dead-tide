"""Fetch only the pinned original files needed by convert.py."""
from concurrent.futures import ThreadPoolExecutor
import hashlib, json, subprocess, sys
from pathlib import Path
from urllib.parse import quote

folder=Path(sys.argv[1]).resolve()
here=Path(__file__).resolve().parent
sources=json.loads((here.parent.parent/'assets/field/manifest.json').read_text())['district']
checks=json.loads((here/'checksums.json').read_text())
aws={s['repo'].split('/')[-1]+'-ros1':s for s in sources[1:]}

def fetch(name):
    out=folder/name
    valid=lambda p: p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest()==checks[name]
    if valid(out):return
    if name.startswith('aws-'):
        top,local=name.split('/',1)
        source=aws[top]
        host='raw.githubusercontent.com'
    else:
        source=sources[0]
        host='raw.githubusercontent.com' if name.endswith('.gltf') else 'media.githubusercontent.com/media'
        local='variants/web/'+name
    url='https://'+host+'/'+source['repo']+'/'+source['commit']+'/'+quote(local,safe='/%')
    out.parent.mkdir(parents=True,exist_ok=True)
    temp=out.with_suffix(out.suffix+'.part')
    subprocess.run(['curl','-fsSL','--retry','3',url,'-o',str(temp)],check=True)
    if not valid(temp):raise ValueError('Wrong source digest for '+name)
    temp.replace(out)

with ThreadPoolExecutor(5) as pool:list(pool.map(fetch,checks))
print('Verified',len(checks),'district inputs')
