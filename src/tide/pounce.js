import {DT,LIMIT,clamp,clear,dist,inside,intersect,storey} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';
import {depth} from 'tide/underground.js';

const windup=13*DT,reach=24,contact=1.22,offset=.58;
const flight=length=>Math.max(8,Math.ceil(length/(31.5*DT)))*DT;

// Never skip the lip of a roof, cross a stair cutout, or land in an
// unloaded layer. Use the same sweep for takeoff and each airborne step
// so a newly repaired barricade can still interrupt the jump.
function lane(g,a,b){
  if(a.floor!==b.floor||!clear(a,b,.3,g.solid))return false;
  const crosses=box=>intersect(a.x,a.z,b.x-a.x,b.z-a.z,box,.1)<=1;
  if(a.floor===roofHeight)return g.arena.roofs.some(r=>inside(a,r)&&inside(b,r));
  if(a.floor===storey)return g.arena.houses.some(h=>inside(a,h)&&inside(b,h)&&!crosses(h.stair));
  if(a.floor===0||a.floor===-depth)return !g.arena.ramps.some(crosses)&&
    (a.floor<0||!g.arena.houses.some(h=>crosses(h.stair)));
  return g.arena.fixed.platforms.some(q=>q.h===a.floor&&inside(a,q)&&inside(b,q));
}

// Estimate arrival from observed velocity and flight time. Don't lead
// through a wall or off a roof when a runner is about to hit a corner.
function aim(g,e,p,delay){
  let length=dist(e,p),x,z;
  for(let i=0;i<5;i++){
    const seconds=delay+flight(length);
    x=clamp(p.x+(p.vx||0)*seconds,-LIMIT,LIMIT);
    z=clamp(p.z+(p.vz||0)*seconds,-LIMIT,LIMIT);
    length=clamp(Math.hypot(x-e.x,z-e.z)-offset,0,38);
  }
  const q={x,z,floor:e.floor};
  if((x!==p.x||z!==p.z)&&(!lane(g,p,q)||!lane(g,e,q))){
    let low=0,high=1;
    for(let i=0;i<5;i++){
      const f=(low+high)/2;
      q.x=p.x+(x-p.x)*f;q.z=p.z+(z-p.z)*f;
      if(lane(g,p,q)&&lane(g,e,q))low=f;
      else high=f;
    }
    q.x=p.x+(x-p.x)*low;q.z=p.z+(z-p.z)*low;
  }
  e.yaw=Math.atan2(q.x-e.x,q.z-e.z);
  e.aimRange=clamp(dist(e,q)-offset,.01,38);
}

// Sweep in relative coordinates. Both bodies move during a tick, and
// a guest can spend two queued movement frames in the same host tick.
function touches(a,b,p,arc){
  const x=a.x-arc.px,z=a.z-arc.pz;
  const dx=b.x-p.x-x,dz=b.z-p.z-z;
  const t=clamp(-(x*dx+z*dz)/(dx*dx+dz*dz||1),0,1);
  return Math.hypot(x+t*dx,z+t*dz)<=contact;
}

export function pounceStep(g,e,t,d,dt,{action,advance,grab,recover,vulnerable}){
  const arc=e.pounce,p=g.players.get(e.prey);
  if(e.act==='crouch'){
    if(!p?.hp||p.held||!arc){recover(g,e);return true}
    const done=advance(e,dt);
    // Sample once more early in the crouch to catch acceleration from
    // a standing start. The rest of the warning and flight stay locked.
    if(!arc.locked&&e.timer>=5*DT){
      arc.locked=true;
      if(dist(p,arc)<1.4&&lane(g,e,p))aim(g,e,p,windup-e.timer);
    }
    if(!done)return true;
    const {yaw,aimRange}=e;
    action(g,e,'leap',flight(aimRange),p);
    e.yaw=yaw;e.aimRange=aimRange;
    e.pounce={x:e.x,z:e.z,dx:Math.sin(yaw)*aimRange,dz:Math.cos(yaw)*aimRange,
      peak:Math.min(1.94,.76+aimRange*.056),px:p.x,pz:p.z};
    return true;
  }
  if(e.act==='leap'){
    if(!arc){recover(g,e);return true}
    const done=advance(e,dt),u=e.wind;
    const q={x:arc.x+u*arc.dx,z:arc.z+u*arc.dz,floor:e.floor};
    if(!lane(g,e,q)){recover(g,e);return true}
    e.air=4*u*(1-u)*arc.peak;
    if(u>=.55&&e.air<=.96&&vulnerable(g,p)&&dist(q,p)<1.8&&
       touches(e,q,p,arc)&&lane(g,q,p)){
      // Settle the shoulders above the victim without moving the player.
      const angle=dist(e,p)>.05?Math.atan2(p.x-e.x,p.z-e.z):e.yaw;
      const at={x:p.x-offset*Math.sin(angle),z:p.z-offset*Math.cos(angle),floor:p.floor};
      const fit=Math.max(Math.abs(at.x),Math.abs(at.z))<=LIMIT&&lane(g,e,at)&&lane(g,at,p);
      Object.assign(e,fit?at:q);
      e.air=0;e.pounce=null;grab(g,e,p,'pin');
      return true;
    }
    Object.assign(e,q);
    if(p){arc.px=p.x;arc.pz=p.z}
    if(done){e.pounce=null;recover(g,e,.95)}
    return true;
  }
  if(e.ready>g.age||e.attack>0||d>reach||t.attractor||!vulnerable(g,t)||
     g.foes.some(q=>q.prey===t.id&&(q.act==='cast'||q.act==='crouch'||q.act==='leap'))||
     !lane(g,e,t))return false;
  action(g,e,'crouch',windup,t);
  e.pounce={x:t.x,z:t.z};
  aim(g,e,t,windup);
  return true;
}
