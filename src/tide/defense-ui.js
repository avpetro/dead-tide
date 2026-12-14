import {atCache,needsAmmo} from 'tide/defense.js';
import {dist,prices,sameLevel} from 'tide/shared.js';

export function defenseHint(s,p,solid){
  const d=s.operation?.defense;
  if(!d?.hp||!atCache(p,d,solid))return '';
  if(!needsAmmo(p))return 'Ammo full';
  if(!d.used.includes(p.id))return 'E   /   Refill both weapons   ·   Free this wave';
  return 'E   /   Refill both weapons   ·   $'+prices.ammo;
}

// One instanced draw for the cache. Move it, including its shadow, when the
// next building is assigned. The HUD can import this module without WebGL.
const caches=new WeakMap();
function makeCache(T){
  const parts=[],box=(x,y,z,w,h,d,c)=>parts.push([x,y,z,w,h,d,c]);
  const steel=0x424d45,edge=0x89907a,lid=0x727c50,paint=0xffcf67,dark=0x191f20;
  box(0,.032,0,1.46,.032,.88,dark);
  box(0,.27,0,1.34,.46,.74,steel);
  box(0,.49,0,1.35,.04,.75,dark);
  box(0,.56,0,1.4,.108,.8,lid);
  for(const end of [-1,1]){
    box(end*.524,.325,0,.089,.601,.82,edge);
    box(end*.61,.082,0,.173,.134,.78,dark);
    box(end*.69,.32,0,.055,.094,.29,dark);
    for(const face of [-1,1]){
      box(end*.406,.47,face*.404,.097,.145,.05,dark);
      box(end*.406,.47,face*.431,.052,.092,.018,edge);
    }
    for(const col of [-1,0,1]){
      box(col*.114,.28,end*.377,.064,.195,.015,paint);
      box(col*.114,.619,end*.077,.064,.015,.138,paint);
    }
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.77,metalness:.28}),parts.length);
  const matrix=new T.Matrix4(),color=new T.Color();
  parts.forEach(([x,y,z,w,h,d,c],i)=>{
    mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));mesh.setColorAt(i,color.setHex(c));
  });
  mesh.receiveShadow=true;mesh.castShadow=true;
  return mesh;
}
export function drawDefense(scene,s,p,label,T){
  const d=s.operation?.defense;
  let cache=caches.get(scene);
  if(!d?.hp){if(cache)cache.visible=false;return}
  if(!cache){cache=makeCache(T);caches.set(scene,cache);scene.add(cache)}
  cache.position.set(d.x,.01,d.z);cache.visible=true;
  if(sameLevel(p,d)&&dist(p,d)<3.25)
    label('defense',d.x,.89,d.z,'AMMO   /   '+(d.used.includes(p.id)?'$'+prices.ammo:'FREE'),'#ffdd89');
}
