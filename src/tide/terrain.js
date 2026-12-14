// Map surfaces stay in the same coordinate system as collision and the stair mesh.
import * as T from 'three';
import {openings,pads} from 'tide/underground.js';

export const groundSize=108;

export function overOpening(x,z,margin=.35){
  return openings.some(r=>x>r.x0-margin&&x<r.x1+margin&&z>r.z0-margin&&z<r.z1+margin);
}

// Input is an unrotated XY plane. Preserve its full texture extent and winding
// while splitting it precisely at the edges of the rectangular apertures.
export function cutGround(geometry){
  const {width,height}=geometry.parameters;
  const cuts=(span,axis)=>[...new Set([-span/2,span/2,...openings.flatMap(r=>[r[axis+'0'],r[axis+'1']])])].sort((a,b)=>a-b);
  const xs=cuts(width,'x'),zs=cuts(height,'z'),stride=xs.length;
  const surface=new T.PlaneGeometry(width,height,stride-1,zs.length-1);
  const {position,uv}=surface.attributes,indices=[];
  for(let j=0;j<zs.length;j++)for(let i=0;i<stride;i++){
    const x=xs[i],z=zs[j],a=j*stride+i,b=a+stride;
    position.setXYZ(a,x,-z,0);
    uv.setXY(a,x/width+.5,.5-z/height);
    if(i<stride-1&&j<zs.length-1&&!overOpening((x+xs[i+1])*.5,(z+zs[j+1])*.5,0)){
      indices.push(a,b,a+1,b,b+1,a+1);
    }
  }
  surface.setIndex(indices);
  geometry.dispose();
  return surface;
}

// Perimeter walls are built in local X, in north/east/south/west order.
export function entrances(side){
  const axis=side%2,direction=side<2?1:-1;
  return pads.filter(p=>p[1-axis]===(axis?51:-51)*direction)
    .map(p=>p[axis]*direction).sort((a,b)=>a-b);
}
