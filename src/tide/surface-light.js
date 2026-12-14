// One packed, mipmapped texture per district. RG is seamless dry pigment
// and grit in local metres. BA is a separate world-space image of contacts
// and a low-cost directional shadow for machines without shadow maps.
import * as T from 'three';
import {clamp,seed} from 'tide/scenery.js';

const size=512,span=128,scale=size/span;
let pattern;
function weather(){
  if(pattern)return pattern;
  const random=seed(940177),clouds=new Float32Array(size*size);
  for(let n=8;n<=256;n*=2){
    const data=Float32Array.from({length:n*n},()=>random()-.5);
    const gain=74/Math.pow(n/8,.28);
    for(let j=0;j<size;j++){
      const y=j*n/size,z=Math.floor(y),a=z*n,b=((z+1)%n)*n;
      const ty=y-z,v=ty*ty*(3-2*ty);
      for(let i=0;i<size;i++){
        const x=i*n/size,l=Math.floor(x),r=(l+1)%n;
        const tx=x-l,u=tx*tx*(3-2*tx);
        const top=data[a+l]*(1-u)+data[a+r]*u;
        const bottom=data[b+l]*(1-u)+data[b+r]*u;
        clouds[j*size+i]+=(top*(1-v)+bottom*v)*gain;
      }
    }
  }
  pattern=new Uint8Array(size*size*4);
  for(let i=0;i<clouds.length;i++){
    pattern[4*i]=clamp(128+clouds[i]+30*(random()-.5),0,255);
    pattern[4*i+1]=random()*255;
  }
  return pattern;
}
export function surfaceLight(arena,sun){
  const raw=weather().slice();
  const bound=x=>clamp(Math.floor((x+span*.5)*scale),0,size-1);
  function footprint(b,dx,dz,channel,r,intensity){
    const x0=b.x0+dx,x1=b.x1+dx,z0=b.z0+dz,z1=b.z1+dz;
    const left=bound(x0-r),right=bound(x1+r),top=bound(z0-r),bottom=bound(z1+r);
    for(let j=top;j<=bottom;j++){
      const z=(j+.5)/scale-span*.5,ez=Math.max(z0-z,0,z-z1);
      for(let i=left;i<=right;i++){
        const x=(i+.5)/scale-span*.5,ex=Math.max(x0-x,0,x-x1);
        const t=clamp(1-Math.sqrt(ex*ex+ez*ez)/r),k=(j*size+i)*4+channel;
        raw[k]=Math.max(raw[k],intensity*t*t*(3-2*t));
      }
    }
  }
  for(const b of arena.fixed){
    if(b.bottom||!b.h||b.h<.1||b.detail==='basin')continue;
    footprint(b,0,0,2,.48,249);
  }
  // Only permanent props. A collapsed building must never leave a false
  // projected shadow across the street. Foliage uses a softer crown.
  if(arena.id!=='vesper')for(const b of arena.props){
    if(b.detail==='basin')continue;
    const tree=b.detail==='tree',narrow=tree||b.detail==='lamp'||b.detail==='fence';
    const dx=-sun.x*b.h/sun.y,dz=-sun.z*b.h/sun.y;
    const count=Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))*3);
    for(let i=0;i<=count;i++){
      const t=i/Math.max(1,count);
      footprint(b,t*dx,t*dz,3,.31+.44*t,(narrow?91:228)*(1-.24*t));
    }
    if(tree)footprint(b,dx,dz,3,2.86,143);
  }
  const map=new T.DataTexture(raw,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
