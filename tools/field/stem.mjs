// After fir.py, reduce the solid trunk independently of the twig atlas.
import fs from 'node:fs';
import path from 'node:path';
import {MeshoptSimplifier as simplify,MeshoptEncoder} from 'meshoptimizer';
await Promise.all([simplify.ready,MeshoptEncoder.ready]);
const cache=process.argv[2],scene=JSON.parse(fs.readFileSync(path.join(cache,'fir.gltf')));
const file=fs.openSync(path.join(cache,'fir_tree_01.bin'),'r');
const part=scene.meshes[0].primitives.find(p=>scene.materials[p.material].name==='fir_tree_01_trunk_a');
function read(k){
  const a=scene.accessors[k],b=scene.bufferViews[a.bufferView];
  const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  const raw=new Type(b.byteLength/Type.BYTES_PER_ELEMENT);
  fs.readSync(file,raw,0,raw.byteLength,b.byteOffset);
  return raw;
}
const xyz=read(part.attributes.POSITION),norm=read(part.attributes.NORMAL);
const [indices]=simplify.simplify(Uint32Array.from(read(part.indices)),xyz,3,285*3,.097,['Permissive','Prune']);
const [order,n]=MeshoptEncoder.reorderMesh(indices,true,true);
const verts=new Int16Array(n*6);
for(const [i,j] of order.entries())if(j<n)for(let axis=0;axis<3;axis++){
  verts[j*6+axis]=Math.round(xyz[3*i+axis]*1024);
  verts[j*6+3+axis]=Math.round(norm[3*i+axis]*32767);
}
if(n>65535)throw Error('Stem too large');
const bytes=Buffer.concat([new Uint16Array([n]),verts,Uint16Array.from(indices)].map(a=>Buffer.from(a.buffer)));
fs.writeFileSync(path.resolve(import.meta.dirname,'../../assets/field/stem.bin'),bytes);
console.log('trunk',n,indices.length/3);
