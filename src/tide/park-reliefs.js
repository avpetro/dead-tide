// Painted timber fretwork and conservatory tracery. Bake the slats into
// indexed geometry once so every matching bay shares its vertex buffers.
import * as T from 'three';
const designs=['summit','patrol','skis','chalet','fern','seed','wings','trellis'];
const cache=new Map();
export function relief(id){
  const n=designs.indexOf(id.slice(8));
  if(n<0)return null;
  if(cache.has(n))return cache.get(n);
  const xyz=[],rgb=[],uv=[],index=[],cube=new T.BoxGeometry(),p=new T.Vector3();
  const dark=n<4?0x3b2015:0x16433a,trim=n<4?0xf9dbc1:0xe7b64e;
  function slat(x,y,w,h,depth,c,angle=0,z=0){
    const base=xyz.length/3,color=new T.Color(c),cs=Math.cos(angle),sn=Math.sin(angle);
    for(let i=0;i<24;i++){
      p.fromBufferAttribute(cube.attributes.position,i);
      xyz.push(x+p.x*w*cs-p.y*h*sn,y+p.x*w*sn+p.y*h*cs,z+p.z*depth);
      rgb.push(color.r,color.g,color.b);uv.push(p.x+.5,p.y+.5);
    }
    for(const j of cube.index.array)index.push(base+j);
  }
  slat(0,1,4.22,1.9,.12,n<4?0x6d3021:0x3e806d);
  for(const y of [.08,1.96])slat(0,y,4.48,.14,.25,dark);
  for(const x of [-2.1,2.1])slat(x,1,.14,2.04,.21,trim);
  const bar=(x,y,w,h,r=0,c=trim)=>slat(x,y,w,h,.12,c,r,.132);
  for(const s of [-1,1]){
    if(n===0||n===3){
      bar(s*.78,1,2,.15,-s*.68);
      if(n===3)for(let i=0;i<4;i++)bar(s*(.21+i*.35),.78-i*.12,.09,1-i*.24);
      else bar(s*1.45,1.18,1.24,.13,-s*.73);
    }else if(n===1){
      bar(s*1.43,.98,.72,1.38,0,dark);bar(s*1.43,1,.57,.13);
    }else if(n===2){
      for(const x of [-1,1])bar(x,.99,.13,1.87,s*.59);
    }else if(n===4){
      for(let i=0;i<4;i++)bar(s*(.7-i*.13),.51+i*.36,1.48-i*.24,.097,.39*s);
    }else if(n===5||n===6){
      for(const f of [-1,1])for(let j=0;j<10;j++){
        const a=j*Math.PI/5,rx=n===6?(f>0?.78:.46):.38;
        bar(s*(rx+.08+rx*Math.cos(a)),1+(n===6?.39*f:.0)+(n===6?.37:.78)*Math.sin(a),.084,n===6?.38:.44,a);
      }
    }else for(const x of [-1,0,1])bar(x,1.02,.096,1.98,s*.48);
  }
  if(n===1){bar(0,1,1.33,.42);bar(0,1,.42,1.33)}
  if(n===4||n===6)bar(0,1,.09,1.63);
  const g=new T.BufferGeometry();
  for(const [key,data,size] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,size));
  g.setIndex(index);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  g.name=id;g.userData.sculpt=id;cache.set(n,g);return g;
}
