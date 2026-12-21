// Offline, static meshes from Blender. DTM1 fields are written by blender/export.py.
// Shared geometry is decoded once per model. Only the pose belongs to an instance.
import {relief} from 'tide/park-reliefs.js';
import * as T from 'three';

const library=new Map(),decoded=new Map();
async function unpack(base64){
  let buffer;
  if(Uint8Array.fromBase64)buffer=Uint8Array.fromBase64(base64);
  else{
    const raw=atob(base64);
    buffer=new Uint8Array(raw.length);
    for(let i=0;i<buffer.length;i++)buffer[i]=raw.charCodeAt(i);
  }
  const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buf=await new Response(stream).arrayBuffer(),data=new DataView(buf);
  const headerSize=data.getUint32(0,true);
  const index=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,headerSize)));
  for(const [id,[offset,count,size,joints]] of Object.entries(index)){
    if(library.has(id))throw Error('Duplicate Blender model '+id);
    const rig=joints.map(([name,parent,x,y,z])=>({name,parent,x,y,z}));
    library.set(id,{data,start:offset+headerSize+4,count,size,rig});
  }
}
await Promise.all((/*@DTM@*/[]).map(unpack));
export const sculptNames=[...library.keys()].sort();
const linear=Float32Array.from({length:256},(_,i)=>T.ColorManagement.colorSpaceToWorking(
  new T.Color(i/255,0,0),T.SRGBColorSpace).r);

function decode(id) {
  if(decoded.has(id))return decoded.get(id);
  if(!library.has(id)) throw Error('Missing Blender model '+id);
  const {data,start,count,size,rig}=library.get(id),skin=rig.length>0;
  const pos=new Float32Array(count*3),col=new Float32Array(count*3);
  const norm=new Float32Array(count*3),uv=skin?null:new Float32Array(count*2);
  const joints=skin&&new Uint16Array(count*4),weights=skin&&new Float32Array(count*4);
  const masks=skin&&new Uint8Array(count*3);
  let p=start;
  for(let i=0;i<count;i++){
    for(let j=0;j<3;j++){
      pos[i*3+j]=data.getInt16(p+2*j,true)/(skin?8000:1000);
      norm[i*3+j]=data.getInt8(p+6+j)/127;
      col[i*3+j]=linear[data.getUint8(p+9+j)];
    }
    p+=12;
    if(skin){
      for(let j=0;j<4;j++){
        joints[i*4+j]=data.getUint8(p+j);
        weights[i*4+j]=data.getUint8(p+4+j)/255;
      }
      for(let j=0;j<3;j++)masks[i*3+j]=data.getUint8(p+8+j);
      p+=11;
    }else{
      uv[i*2]=T.DataUtils.fromHalfFloat(data.getUint16(p,true));
      uv[i*2+1]=T.DataUtils.fromHalfFloat(data.getUint16(p+2,true));
      p+=4;
    }
  }
  const index=count>65535?new Uint32Array(size):new Uint16Array(size);
  for(let j=0;j<size;j++,p+=index.BYTES_PER_ELEMENT)
    index[j]=count>65535?data.getUint32(p,true):data.getUint16(p,true);
  const geo=new T.BufferGeometry();
  geo.name='Blender / '+id;geo.userData.sculpt=id;
  geo.setIndex(new T.BufferAttribute(index,1));
  const attr=(key,a,n)=>geo.setAttribute(key,new T.BufferAttribute(a,n));
  attr('position',pos,3);attr('color',col,3);attr('normal',norm,3);
  if(skin){attr('skinIndex',joints,4);attr('skinWeight',weights,4)}
  else attr('uv',uv,2);
  geo.computeBoundingBox();geo.computeBoundingSphere();
  const model={geo,rig,masks};
  decoded.set(id,model);
  return model;
}
export function districtMesh(id){
  if(id.startsWith('kit-bay-')&&!library.has(id))return relief(id);
  return library.has(id)&&!library.get(id).rig.length?decode(id).geo:null;
}
export function bossSculpt(id,pigment){
  const {geo,rig,masks}=decode(id);
  const tissue=new Float32Array(masks.length);
  for(let i=0;i<masks.length;i+=3){
    tissue[i]=masks[i]/255;
    tissue[i+1]=.68-.43*masks[i+1]/255;
    tissue[i+2]=masks[i+2]/255;
  }
  geo.setAttribute('tissue',new T.BufferAttribute(tissue,3));
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,1.56,0),3.6);
  return {geo,rig,pigment};
}

// Different dye lots, complexions and facial proportions across the crowd.
// Preserve both the named jaw joint and the simulation's eye position.
const dyes=[[1,1,1],[.71,.47,.34],[.53,.66,.74],[1.17,1.07,.81]];
export function actorSculpt(id,variant,team){
  const player=id==='player';
  const design=player&&variant?'player'+variant:id;
  const {geo:base,rig,masks}=decode(design);
  const g=new T.BufferGeometry();
  g.name=base.name;g.userData.sculpt=design;g.setIndex(base.index);
  for(const [key,attr] of Object.entries(base.attributes))g.setAttribute(key,attr);
  const rgb=g.attributes.color.clone(),pos=g.attributes.position.clone();
  const lamps=new Float32Array(rgb.count*3),surface=new Float32Array(rgb.count);
  const panels=player&&new Uint8Array(rgb.count*2);
  const dye=dyes[variant%4],shift=[1,.945,1.055,.979][variant%4];
  for(let i=0;i<rgb.count;i++){
    const v=3*i,tag=masks[v],wet=masks[v+1]/255,light=masks[v+2]/255;
    const bone=rig[g.attributes.skinIndex.getX(i)].name;
    const face=bone==='head'||bone==='jaw';
    surface[i]=wet;
    if(player){
      if(tag===11){
        const k=Math.min(1,.31+rgb.getY(i)*1.63);
        for(let c=0;c<3;c++){rgb.array[v+c]=team[c]*k;lamps[v+c]=team[c]*.16}
      }else panels[2*i]=tag;
      panels[i*2+1]=Math.min(222,105+220*rgb.getY(i));
    }else{
      if(tag===1)for(let c=0;c<3;c++)rgb.array[v+c]*=dye[c];
      if(face&&variant){
        pos.array[v]*=shift;
        pos.array[v+1]+=(pos.getY(i)-1.675)*(1-shift)*.61;
        rgb.array[v]*=1.04-.083*variant;
        rgb.array[v+1]*=1.02-.064*variant;
        rgb.array[v+2]*=1.04-.062*variant;
      }
      for(let c=0;c<3;c++)lamps[v+c]=light*rgb.array[v+c];
    }
  }
  g.setAttribute('color',rgb);g.setAttribute('position',pos);
  g.setAttribute('lamp',new T.BufferAttribute(lamps,3));
  g.setAttribute('surface',new T.BufferAttribute(surface,1));
  if(player)g.setAttribute('panel',new T.BufferAttribute(panels,2));
  g.boundingSphere=new T.Sphere(new T.Vector3(0,.89,0),1.65);
  return {geometry:g,rig};
}

// Weld a distant horde into small spatial cells in bind space. Joint boundaries
// keep an elbow, a finger and the torso separate even when their cells touch.
export function distantSkin(src){
  const {position:p,skinIndex:b}=src.attributes;
  const table=new Map(),refs=new Uint32Array(p.count),picks=[];
  for(let i=0;i<p.count;i++){
    const x=Math.round(p.getX(i)*39),y=Math.round(p.getY(i)*39),z=Math.round(p.getZ(i)*39);
    const key=b.getX(i)*16777216+x*65536+y*256+z;
    let ref=table.get(key);
    if(ref===undefined){ref=picks.length;picks.push(i);table.set(key,ref)}
    refs[i]=ref;
  }
  const idx=src.index.array,tris=[];
  for(let i=0;i<idx.length;i+=3){
    const a=refs[idx[i]],b=refs[idx[i+1]],c=refs[idx[i+2]];
    if(a!==b&&b!==c&&a!==c)tris.push(a,b,c);
  }
  const g=new T.BufferGeometry();
  g.name=src.name+' / crowd';g.userData.sculpt=src.userData.sculpt;
  g.setIndex(tris);
  for(const [k,{array,itemSize:n}] of Object.entries(src.attributes)){
    const values=new array.constructor(picks.length*n);
    for(let i=0;i<picks.length;i++)for(let j=0;j<n;j++)values[i*n+j]=array[picks[i]*n+j];
    g.setAttribute(k,new T.BufferAttribute(values,n));
  }
  g.boundingSphere=src.boundingSphere;
  return g;
}
