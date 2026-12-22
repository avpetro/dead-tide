import {aimHeight} from 'tide/moat.js';
// Both peers derive the same posts from the original survey. IDs stay stable when
// a house falls. Only occupancy, spent charges and scheduled pulses are dynamic.
import {arenaFor,dist,toBox,inside,clear,storey,windowKey} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';
import {keepSites,keepCatalog,defenseStats} from 'tide/keep-sites.js';

const sites={
  aquarium:[[0,3],[1,2]],mesa:[[0,2],[1,3]],abbey:[[1,2],[0,3]],
  evergreen:[[0,3],[2,1]],eden:[[0,3],[3,2]],
  ashfield:[[0,3],[1,4]],vesper:[[1,2],[3,4]],town:[[1,3],[0,2]],
  pier:[[0,3],[1,2]],blackwater:[[1,2],[0,3]]
};
const cache=new Map();
const minigun={kind:'arc',name:'Minigun',limit:160};
// Survey the center of each candidate view once per district. Reject short
// lanes blocked by an annex, a neighbouring house or rooftop equipment.
function exposure(a,p,dx,dz){
  let score=0;
  const dy=1.13-p.floor-1.6;
  for(const range of [8,12,16,20,25]){
    if(segment(p,dx*range,dy,dz*range,a.fixed,1)<.997)continue;
    if(segment(p,dx*range,dy,dz*range,a.floors,1)<.997)continue;
    score+=range<=16?6:4;
  }
  return score||-100;
}
function windowPost(a,h,roof){
  let best=-Infinity,choice;
  for(const w of h.windows){
    if(w.rail||w.bridge||w.covered||w.floor!==storey)continue;
    const {dx,dz}=w;
    const x=w.x-dx*.99,z=w.z-dz*.99,p={x,z,floor:storey};
    if(roof&&dist(roof,p)<5.3)continue;
    if(!inside(p,h)||toBox(p,h.stair)<.8||a.fixed.upper.some(o=>toBox(p,o)<.57))continue;
    if(!a.fixed.upper.some(o=>o.kind==='sill'&&dist(o,w)<.04))continue;
    const score=-(w.x*dx+w.z*dz)-.12*Math.abs(w.x*dz-w.z*dx)+(w.front?6:0)+exposure(a,p,dx,dz);
    if(score<=best)continue;
    best=score;
    choice={...p,dx,dz,key:windowKey(w),...minigun};
  }
  return choice;
}
function roofPost(a,h,window,bell){
  const r=a.roofs[h.index];
  let best=-Infinity,choice;
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    // Ashfield's street pediments sit beyond the playable roof mesh.
    // Neither the decorative gables nor the parapets should fill the view.
    if(a.id==='ashfield'&&dx===-h.sx)continue;
    for(const f of [0,.23,-.23,.34,-.34,.13,-.13]){
      const x=r.x+dx*(r.w*.5-1.2)+dz*f*r.w,z=r.z+dz*(r.d*.5-1.2)+dx*f*r.d;
      const p={x,z,floor:roofHeight};
      if(window&&dist(window,p)<5.3)continue;
      if(r.access.some(l=>dist(l.high,p)<2.1)||r.cover.some(o=>toBox(p,o)<.72))continue;
      if(r.cover.some(o=>o.kind==='parapet'&&toBox(p,o)<1.48))continue;
      const score=-(r.x*dx+r.z*dz)-Math.abs(f)*3+exposure(a,p,dx,dz);
      if(score<=best)continue;
      best=score;choice={...p,dx,dz,...(bell?{kind:'bell',name:'Storm bell',limit:5}:minigun)};
    }
  }
  return choice;
}
// Geometry is fixed. Resolve the variant from the authoritative unit at the
// station, including an inert variant for empty or destroyed pads.
const pads=keepSites().filter(q=>q.type==='roof').map(q=>{
  const variants={empty:{...q,kind:'',limit:0}};
  for(const [id,kind] of [['minigun','arc'],['comet','bell'],['sentry','sentry']]){
    const {name}=keepCatalog[id];
    variants[id]=[0,1,2].map(level=>({...q,name,kind,...defenseStats(id,level)}));
  }
  return variants;
});
function postAt(map,index,keep){
  if(map!=='fortress')return posts(map)[index];
  const u=keep?.units[index];
  return u?pads[index]?.[u.kind]?.[u.level||0]:pads[index]?.empty;
}
export function posts(map,keep){
  if(map==='fortress')return pads.map((_,i)=>postAt(map,i,keep));
  if(cache.has(map))return cache.get(map);
  const a=arenaFor(map),out=[];
  const [windows,bells]=sites[a.id],solid=a.fixed.concat(a.bars);
  // Keep the four original slots first. Each house has a separate
  // supply at its upper window and its roof, even outside the original circuit.
  const put=(index,roof=false)=>{
    const h=a.houses[index];
    const pair=out.find(q=>q.house===index);
    const post=roof?roofPost(a,h,pair,bells.includes(index)):windowPost(a,h,pair);
    if(!post)throw Error('No clear defense post in '+h.name);
    // Open on a visible street location instead of a sill or roof ledge.
    const yaw=Math.atan2(-post.dx,-post.dz);
    const range=[16,12,20,10,25,8,6,30].find(d=>{
      const point={hp:1,x:post.x+post.dx*d,z:post.z+post.dz*d};
      const view={yaw,pitch:-Math.atan2(post.floor+.47,d)};
      return postAim(post,view,[point],solid,a,post.kind==='bell')?.e===point;
    });
    if(!range)throw Error('Obstructed defense post in '+h.name);
    const pitch=-Math.atan2(post.floor+.47,range);
    out.push({...post,index:out.length,house:index,place:h.name,pitch});
  };
  for(const i of windows)put(i);
  for(const i of bells)put(i,true);
  for(const {index:i} of a.houses)if(!bells.includes(i))put(i,true);
  for(const {index:i} of a.houses)if(!windows.includes(i))put(i);
  cache.set(map,out);
  return out;
}
export function postPresent(a,q){
  return !!q&&a.houses.some(h=>h.index===q.house)&&(!q.key||
    a.fixed.upper.some(b=>b.kind==='sill'&&windowKey(b)===q.key));
}
export function boarded(q,wires){
  return q.key&&wires?.some(w=>w.key===q.key&&w.hp>0);
}
function inReach(p,q,a,solid){
  return (q?.kind==='arc'||q?.kind==='bell')&&p.hp>0&&!p.held&&!p.vault&&!p.shove&&(p.y||0)<.1&&
    Math.abs(p.floor-q.floor)<.05&&dist(p,q)<1.46&&
    postPresent(a,q)&&clear(p,q,.31,solid);
}
export function nearPost(p,a,solid,keep){
  return posts(a.id,keep).find(q=>inReach(p,q,a,solid));
}
export function resetPosts(g){
  for(const p of g.players.values())p.post=null;
  g.banks=posts(g.arena.id,g.keep).map(q=>({left:q.limit,ready:0}));
  g.storms=[];
}
export function bankState(g){
  return g.banks?.map(b=>[b.left,Math.max(0,Math.round((b.ready-g.age)*100))])||[];
}
const tell=(g,p,text)=>g.emit('notice',{id:p.id,text});
function enter(g,p){
  const q=nearPost(p,g.arena,g.solid,g.keep);
  if(!q&&g.keep)return tell(g,p,'Use E to build a mount  ·  P beside a Minigun or Comet');
  if(!q)return tell(g,p,'Hold M  ·  M2 upstairs  /  MR or S on the roof');
  if(boarded(q,g.wires))return tell(g,p,'Boards block this window  ·  Try the roof');
  if(!g.banks[q.index].left)return tell(g,p,'Recharges between waves');
  if([...g.players.values()].some(t=>t.hp&&t.post===q.index))return tell(g,p,'Post occupied');
  // Center the camera on the surveyed opening even on a side approach.
  p.post=q.index;p.x=q.x;p.z=q.z;
  p.reload=p.swap=p.vx=p.vz=p.speed=0;
  g.emit('seatPost',{id:p.id,post:q.index});
}

// Clip a visual effect to the nearest visible surface. Height matters at sills
// and on roofs. The same query drives the local preview and the room clock.
function segment(p,dx,dy,dz,blocks,end){
  const x=p.x,y=p.floor+1.6-.58*(p.crouch||0),z=p.z;
  const u=1/(dx||1e-9),v=1/(dy||1e-9),w=1/(dz||1e-9);
  for(const b of blocks){
    const x1=(b.x0-x)*u,x2=(b.x1-x)*u;
    if(Math.min(x1,x2)>end||Math.max(x1,x2)<0)continue;
    const z1=(b.z0-z)*w,z2=(b.z1-z)*w;
    let lo=Math.max(0,Math.min(x1,x2),Math.min(z1,z2));
    let hi=Math.min(end,Math.max(x1,x2),Math.max(z1,z2));
    if(lo>hi)continue;
    const y1=((b.bottom||0)-y)*v,y2=y1+b.h*v;
    lo=Math.max(lo,Math.min(y1,y2));
    if(lo<=Math.min(hi,Math.max(y1,y2)))end=lo;
  }
  return end;
}
export function postVisible(p,e,solid,a){
  const dx=e.x-p.x,dz=e.z-p.z,dy=(e.floor||0)+(e.air||0)+aimHeight(e)-p.floor-1.6;
  return segment(p,dx,dy,dz,solid,1)>=.997&&segment(p,dx,dy,dz,a.floors,1)>=.997;
}
export function postAim(p,view,foes,solid,a,bell){
  const y=p.floor+1.6-.58*(p.crouch||0),h=Math.cos(view.pitch);
  const dx=-Math.sin(view.yaw)*h,dz=-Math.cos(view.yaw)*h,dy=Math.sin(view.pitch);
  const cap=bell?40:34;
  let end=dy<0?Math.min(cap,-y/dy):cap;
  end=segment(p,dx,dy,dz,a.floors,segment(p,dx,dy,dz,solid,end));
  let hit,score=1;
  for(const e of foes){
    if(e.hp<=0)continue;
    const ox=e.x-p.x,oz=e.z-p.z,big=e.kind==='warden';
    const base=(e.floor||0)+(e.air||0);
    const eye=base+aimHeight(e,big?2:e.kind==='skitter'?.73:1.13),oy=eye-y;
    const along=ox*dx+oz*dz+oy*dy;
    if(along<0||along>cap||along>end+(big?1.2:.65))continue;
    const wet=e.swim||0,radius=along*(.034-.017*wet)+(big?1.36:.49);
    const lateral=ox*dz-oz*dx,vertical=Math.max(0,Math.abs(oy-dy*along)-(big?1.2-.55*wet:.61-.48*wet));
    const next=(lateral*lateral+vertical*vertical)/(radius*radius)+along*.005;
    if(next>=score)continue;
    if(segment(p,ox,oy,oz,solid,1)<.997||segment(p,ox,oy,oz,a.floors,1)<.997)continue;
    score=next;hit={e,x:e.x,z:e.z,y:bell?base:eye};
  }
  if(hit)return hit;
  if(bell&&(end>=cap||end<2.4||dy>=0))return null;
  return {x:p.x+dx*end,y:Math.max(0,y+dy*end),z:p.z+dz*end};
}
export function workPost(g,p,i){
  if(i.item==='post'){
    if(p.post!=null)p.post=null;
    else enter(g,p);
    return true;
  }
  if(p.post==null)return false;
  const q=postAt(g.arena.id,p.post,g.keep),bank=g.banks[p.post];
  if(i.f||i.r||i.jump||i.slot||i.use||i.item||!inReach(p,q,g.arena,g.solid)||boarded(q,g.wires)){
    p.post=null;return false;
  }
  if(!i.fire||g.phase!=='wave'||bank.ready>g.age||!bank.left)return true;
  const bell=q.kind==='bell',aim=postAim(p,p,g.foes,g.solid,g.arena,bell);
  if(!aim){
    if(i.tap)tell(g,p,'Move the marker onto a nearby surface');
    return true;
  }
  const {x,y,z,e}=aim;
  bank.ready=g.age+(bell?1.58:.049);bank.left--;
  const fx={id:p.id,post:q.index,x,y,z};
  if(bell)g.storms.push({...fx,at:g.age+.76,power:q.power});
  else if(e)g.damage(p,e,52*(q.power||1),false,false,'arc');
  g.emit('postPulse',{...fx,bell,hit:!!e});
  if(!bank.left){
    tell(g,p,'Post depleted  ·  Recharges between waves');
    p.post=null;
  }
  return true;
}
export function tickPosts(g){
  for(const p of g.players.values())if(p.post!=null){
    const q=postAt(g.arena.id,p.post,g.keep);
    if(!inReach(p,q,g.arena,g.solid)||boarded(q,g.wires))p.post=null;
  }
  for(let j=g.storms.length-1;j>=0;j--){
    const q=g.storms[j];
    if(q.at>g.age)continue;
    g.storms.splice(j,1);
    const p=g.players.get(q.id);
    if(!p||!postPresent(g.arena,postAt(g.arena.id,q.post,g.keep)))continue;
    let count=0;
    for(const e of g.foes){
      const d=dist(e,q);
      if(d>4.4||e.hp<=0||Math.abs((e.floor||0)+(e.air||0)-q.y)>2.3)continue;
      if(!clear({x:q.x,z:q.z,floor:e.floor},e,0,g.solid))continue;
      g.damage(p,e,Math.round((248-25*d)*(q.power||1)),false,false,'storm');count++;
    }
    g.emit('storm',{id:q.id,x:q.x,y:q.y,z:q.z,count});
  }
}
