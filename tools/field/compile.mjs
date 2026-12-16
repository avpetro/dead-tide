// Offline asset build. No glTF parser or geometry compressor in the game.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {NodeIO} from '@gltf-transform/core';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
import {Box3,Vector3,Matrix4,DataUtils,FloatType} from 'three';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import sharp from 'sharp';

const out=path.resolve(import.meta.dirname,'../../assets/field');
const manifest=JSON.parse(fs.readFileSync(path.join(out,'manifest.json')));
const cache=path.resolve(process.argv[2]||'.cache');
fs.mkdirSync(cache,{recursive:true});
process.chdir(cache);
await Promise.all([MeshoptSimplifier.ready,MeshoptEncoder.ready]);
const io=new NodeIO();
for(const [id,asset] of Object.entries(manifest.assets)){
  for(const [key,{url,md5}] of Object.entries(asset.sources)){
    const name=id+'/'+key;
    if(!fs.existsSync(name)){
      fs.mkdirSync(path.dirname(name),{recursive:true});
      const res=await fetch(url,{headers:{'User-Agent':'DeadTide-AssetBuild/2.3'}});
      if(!res.ok)throw Error(url+' '+res.status);
      fs.writeFileSync(name,new Uint8Array(await res.arrayBuffer()));
    }
    if(createHash('md5').update(fs.readFileSync(name)).digest('hex')!==md5)throw Error('Unexpected checksum '+name);
  }
}
const write=(name,b)=>fs.writeFileSync(path.join(out,name),b);
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const compress=(name,img,q=87)=>img.webp({quality:q,effort:5,smartSubsample:true}).toFile(path.join(out,name+'.webp'));
async function surfaces(id,spec){
  const paths=Object.keys(spec.sources);
  const pick=match=>paths.find(x=>match.test(x)&&(!spec.surface||x.startsWith('textures/'+spec.surface+'_')));
  const img=(p,scale=1)=>sharp(id+'/'+p).resize(Math.floor(spec.size*scale),Math.floor(spec.size*scale),{fit:'fill'});
  let color=img(pick(/Diffuse|_diff_/));
  if(spec.mask){
    const alpha=await img('Alpha.jpg').greyscale().raw().toBuffer();
    color=color.joinChannel(alpha,{raw:{width:spec.size,height:spec.size,channels:1}});
  }
  await compress(id,color,88);
  if(pick(/emissive/))await compress(id+'-lit',img(pick(/emissive/)),91);
  const scale=spec.size>=1024?.75:1;
  const normal=img(pick(/nor_gl/),scale);
  // Height in the blue channel, tangent-space Z is reconstructed on the GPU.
  // Store as lossless WebP to avoid YUV cross-talk between slopes and height.
  const height=pick(/Displacement/);
  const {data,info}=await normal.removeAlpha().raw().toBuffer({resolveWithObject:true});
  const h=height&&await img(height,scale).greyscale().raw().toBuffer();
  for(let i=0;i<data.length;i+=3){
    data[i]&=252;data[i+1]&=252;data[i+2]=h?h[i/3]&252:128;
  }
  await sharp(data,{raw:info}).webp({lossless:true,effort:5}).toFile(path.join(out,id+'-nh.webp'));
  const arm=pick(/arm/);
  if(arm)await compress(id+'-arm',img(arm,.5),91);
  else{
    const rough=await img(pick(/rough/),.5).greyscale().raw().toBuffer();
    const packed=Buffer.alloc(3*rough.length);
    for(let i=0;i<rough.length;i++){packed[3*i]=255;packed[3*i+1]=rough[i]}
    await compress(id+'-arm',sharp(packed,{raw:{width:spec.size/2,height:spec.size/2,channels:3}}),90);
  }
}
const chunks=[],entries={};
function mesh(id,nodes,budget,material){
  const pos=[],normal=[],uv=[],idx=[],v=new Vector3(),bounds=new Box3();
  for(const node of nodes){
    const m=new Matrix4().fromArray(node.getWorldMatrix());
    for(const primitive of node.getMesh().listPrimitives()){
      if(material&&primitive.getMaterial()?.getName()!==material)continue;
      const start=pos.length/3;
      for(const index of primitive.getIndices().getArray())idx.push(start+index);
      const p=primitive.getAttribute('POSITION'),n=primitive.getAttribute('NORMAL'),t=primitive.getAttribute('TEXCOORD_0');
      for(let i=0;i<p.getCount();i++){
        v.fromArray(p.getElement(i,[])).applyMatrix4(m);
        bounds.expandByPoint(v);pos.push(...v.toArray());
        normal.push(...v.fromArray(n.getElement(i,[])).transformDirection(m).toArray());
        uv.push(...t.getElement(i,[]));
      }
    }
  }
  if(!idx.length)throw Error('No triangles for '+id);
  const pivot=bounds.getCenter(v);pivot.y=bounds.min.y;
  // One world metre is one modelling metre. Re-centre the selected variant
  // and keep the assembled parts of the crate in the same coordinate frame.
  for(let i=0;i<pos.length;i+=3){
    pos[i]-=pivot.x;pos[i+1]-=pivot.y;pos[i+2]-=pivot.z;
  }
  let indices=Uint32Array.from(idx);
  if(indices.length>budget*3){
    [indices]=MeshoptSimplifier.simplifyWithAttributes(indices,Float32Array.from(pos),3,
      Float32Array.from(uv),2,[.065,.065],null,budget*3,.12,['Prune']);
  }
  // Scans with thousands of short UV islands can stop simplifying at
  // the very first seam. Allow seam collapse only on over-budget pieces.
  if(indices.length>budget*6){
    [indices]=MeshoptSimplifier.simplifyWithAttributes(indices,Float32Array.from(pos),3,
      Float32Array.from(uv),2,[.015,.015],null,budget*3,.21,['Prune','Permissive']);
    if(indices.length>budget*6){
      [indices]=MeshoptSimplifier.simplifySloppy(indices,Float32Array.from(pos),3,null,budget*3,.08);
    }
  }
  const [remap,count]=MeshoptEncoder.reorderMesh(indices,true,true);
  if(count>65535)throw Error('Index capacity '+id);
  const attrib=new Int16Array(count*8);
  for(let i=0;i<remap.length;i++){
    const j=remap[i];
    if(j>=count)continue;
    const pack=(k,value)=>{
      if(Math.abs(value)>32767)throw Error('Bounds '+id+' '+value);
      attrib[j*8+k]=Math.round(value);
    };
    for(let k=0;k<3;k++){pack(k,pos[i*3+k]*4096);pack(3+k,normal[i*3+k]*32767)}
    for(let k=0;k<2;k++)pack(6+k,uv[i*2+k]*4096);
  }
  // Simplification can remove the original ground vertex. Rebase the
  // retained, quantized mesh so it still rests on the contact plane.
  let foot=32767;
  for(let i=1;i<attrib.length;i+=8)foot=Math.min(foot,attrib[i]);
  for(let i=1;i<attrib.length;i+=8)attrib[i]-=foot;
  const faces=Uint16Array.from(indices);
  entries[id]=[count,faces.length];
  chunks.push(bytes(attrib),bytes(faces));
  console.log(id,idx.length/3,'->',indices.length/3);
}
for(const [id,spec] of Object.entries(manifest.assets)){
  if(!spec.size)continue;
  await surfaces(id,spec);
  if(!spec.models)continue;
  const root=(await io.read(id+'/'+id+'.gltf')).getRoot();
  for(const [name,[pick,budget]] of Object.entries(spec.models)){
    const nodes=root.listNodes().filter((_,i)=>pick==='all'||pick.includes(i));
    mesh(name,nodes,budget,spec.surface);
  }
}
const header=Buffer.from(JSON.stringify(entries));
const prefix=Buffer.alloc(4);prefix.writeUInt32LE(header.length);
write('models.bin',Buffer.concat([prefix,header,...chunks]));
function radiance(file){
  const source=fs.readFileSync(file);
  const tex=new HDRLoader().setDataType(FloatType).parse(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength));
  return tex;
}
// Retain linear HDR for diffuse bounce and roughness-prefiltered reflections.
const env=radiance('farm_field/1k.hdr'),half=new Uint16Array(512*256*4);
let exposure=0,peak=0;
for(let y=0;y<256;y++)for(let x=0;x<512;x++){
  const start=8*(x+y*env.width),i=4*(x+512*y);
  for(let c=0;c<3;c++){
    let sum=0;
    for(const step of [0,4,4*env.width,4*env.width+4])sum+=env.data[start+c+step];
    const val=sum*.25;peak=Math.max(peak,val);exposure+=val/(512*256*3);
    // Direct sun uses a shadowed light. Clip only the solar core for IBL.
    half[i+c]=DataUtils.toHalfFloat(Math.min(14,val));
  }
  half[i+3]=15360;
}
write('farm.bin',bytes(half));
console.log('HDR mean',exposure,'peak',peak);
const sky=radiance('farm_field_puresky/2k.hdr');
const hdr=Buffer.alloc(sky.width*sky.height*3);
for(let i=0;i<hdr.length;i++){
  const x=sky.data[4*Math.floor(i/3)+i%3];
  // Reinhard encoding, decoded by the sky shader.
  hdr[i]=Math.round(255*Math.sqrt(x/(1+x)));
}
await compress('clouds',sharp(hdr,{raw:{width:sky.width,height:sky.height,channels:3}}),94);
