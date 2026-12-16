// Keep UV seams and material boundaries. Order triangles by visible street
// cell, then quantize once. An index references only vertices in its model.
import {MeshoptSimplifier as simplify} from '../field/node_modules/meshoptimizer/index.js';
import {readFileSync as read,writeFileSync as write} from 'node:fs';
import {gzipSync} from 'node:zlib';
await simplify.ready;
const parts=JSON.parse(read('parts.json')),src=read('source.bin'),height=new Float32Array(read('height.bin').buffer);
let offset=src.byteOffset;
function take(T,n){const view=new T(src.buffer,offset,n);offset+=4*n;return view}
const chunks=[],models={};
let layers=0;
const clip=(n,min,max)=>Math.min(max,Math.max(min,n));
for(const key of new Set(parts.map(p=>p[0]))){
  let count=0,indexCount=0;
  const out=Buffer.alloc(parts.reduce((n,p)=>n+(p[0]===key?p[1]*16:0),0)),buckets=new Map();
  for(const [name,v,i,tex,light,ratio,detail,masked] of parts){
    if(name!==key)continue;
    layers=Math.max(layers,tex+1);
    const p=take(Float32Array,v*3),n=take(Float32Array,v*3),u=take(Float32Array,v*2);
    let t=take(Uint32Array,i);
    if(i>2800){
      [t]=simplify.simplifyWithAttributes(t,p,3,u,2,[.06,.06],null,Math.floor(i*ratio/3)*3,detail?.065:.009,['Prune','Permissive']);
    }
    const table=new Uint32Array(v);
    function vertex(a){
      if(table[a])return table[a]-1;
      const at=count++*16,x=p[a*3],y=p[a*3+1],z=p[a*3+2];
      for(let k=0;k<3;k++){
        out.writeInt16LE(Math.round(clip(p[a*3+k]*256,-32768,32767)),at+k*2);
        out.writeInt8(Math.round(clip(n[a*3+k],-1,1)*127),at+10+k);
      }
      for(let k=0;k<2;k++)out.writeInt16LE(Math.round(clip(u[a*2+k]*256,-32768,32767)),at+6+k*2);
      out[at+13]=tex;
      const overhead=height[Math.floor(2*x+180)+400*Math.floor(2*z+180)]||0;
      out[at+14]=255*(name==='row'?1-.44*clip((overhead-y)/16,0,1):.75+clip(y,0,1)*.25);
      out[at+15]=255*light;
      table[a]=count;return count-1;
    }
    // Group before simplifying a second time. Both detail tiers use
    // the same box and switch as a unit with identical boundary vertices.
    for(let j=0;j<t.length;j+=3){
      const a=t[j],b=t[j+1],c=t[j+2],x=p[a*3]+p[b*3]+p[c*3],z=p[a*3+2]+p[b*3+2]+p[c*3+2];
      const y=p[a*3+1]+p[b*3+1]+p[c*3+1];
      const id=name==='row'?[Math.floor(x/27),Math.floor(z/27),Math.floor(y/30),detail,masked].join('/'):0;
      if(!buckets.has(id))buckets.set(id,{indices:[],box:[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity],detail,masked});
      const {indices,box}=buckets.get(id);
      for(const vi of [a,b,c]){
        for(let k=0;k<3;k++){
          box[k]=Math.min(box[k],p[vi*3+k]);box[3+k]=Math.max(box[3+k],p[vi*3+k]);
        }
        indices.push(vertex(vi));
      }
    }
  }
  chunks.push(out.subarray(0,count*16));
  const tiles=[];
  let coarseCount=0;
  for(const {indices,box,detail,masked} of buckets.values()){
    const high=new Uint32Array(indices);
    let low=high;
    if(key==='row'&&indices.length>=540){
      const unique=[...new Set(indices)],table=new Map(unique.map((id,i)=>[id,i]));
      const local=high.map(id=>table.get(id));
      const p=new Float32Array(3*unique.length),uv=new Float32Array(3*unique.length);
      for(const [i,id] of unique.entries()){
        for(let k=0;k<3;k++)p[3*i+k]=out.readInt16LE(id*16+k*2)/256;
        uv[i*3]=out.readInt16LE(id*16+6)/256;
        uv[i*3+1]=out.readInt16LE(id*16+8)/256;
        uv[i*3+2]=out[id*16+13];
      }
      const [coarse]=simplify.simplifyWithAttributes(local,p,3,uv,3,[.016,.016,1],null,
        Math.floor(indices.length*.25/3)*3,.006,['Permissive','LockBorder']);
      if(coarse.length<.85*high.length)low=coarse.map(i=>unique[i]);
    }
    tiles.push([indexCount,high.length,low.length,detail,masked,...box.map(v=>+v.toFixed(2))]);
    chunks.push(Buffer.from(high.buffer));
    indexCount+=high.length;coarseCount+=low.length;
    if(low!==high){chunks.push(Buffer.from(low.buffer));indexCount+=low.length}
  }
  if(key==='row')console.log('distance',coarseCount/3);
  models[key]={count,indexCount,tiles};
  console.log(key,count,indexCount/3,tiles.length);
}
const header=Buffer.from(JSON.stringify({models,layers})),size=Buffer.alloc(4);
size.writeUInt32LE(header.length);
const payload=gzipSync(Buffer.concat([size,header,...chunks]),{level:9});
console.log(payload.length);
write(new URL('../../assets/field/arcade.bin',import.meta.url),payload);
