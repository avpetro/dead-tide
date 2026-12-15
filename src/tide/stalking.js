// A calm Wretch follows a circuit of verified street entrances and drains.
// These destinations are independent of survivors, the pack and the alarm.
// Use the normal routing graph so a basement spawn walks up a real ramp.
import {DT,clear,dist,sameLevel,slide,clamp} from 'tide/shared.js';
import {draw} from 'tide/campaign.js';

const circuits=new WeakMap();
export function landmarks(arena){
  if(!circuits.has(arena)){
    const points=(arena.id==='fortress'?[[0,-17],[17,0],[0,17],[-17,0],...arena.starts]:
      [...arena.breaches,...arena.pads,...arena.starts]).map(([x,z])=>({x,z,floor:0}));
    circuits.set(arena,points);
  }
  return circuits.get(arena);
}

function choose(g,e){
  const points=landmarks(g.arena),n=points.length;
  const start=Math.floor(n*draw(g,47+(e.order??e.id),e.turns=(e.turns||0)+1));
  let best,score=Infinity;
  // Rotate through short and long legs. Avoid immediately retracing a leg.
  // An impassable barrier triggers another choice, never a passive attack.
  for(let i=0;i<n;i++){
    const q=points[(start+i)%n],d=dist(q,e);
    if(d<8||q===e.walkTo||q===e.previous)continue;
    const value=Math.abs(d-(e.turns%3?22:38))+.63*i+.48*Math.hypot(q.x,q.z);
    if(value<score){score=value;best=q}
  }
  e.previous=e.walkTo;
  e.walkTo=best||points[start];
  e.stuck=0;e.repath=0;e.goal=null;
}
export function roam(g,e,dt){
  e.act='roam';e.wind=0;e.prey=e.victim=e.board=undefined;
  e.attack=0;
  if(!e.walkTo||e.stuck>1.1||sameLevel(e,e.walkTo)&&dist(e,e.walkTo)<.72)choose(g,e);
  if(!e.goal||e.repath<=0||dist(e,e.goal)<.2){
    e.goal=g.route(e,e.walkTo);e.repath=.72;
  }
  const dx=e.goal.x-e.x,dz=e.goal.z-e.z,len=Math.hypot(dx,dz);
  const turn=Math.atan2(dx,dz)-e.yaw;
  e.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-3.4*dt,3.4*dt);
  const stride=(.86+.093*Math.sin(g.age*1.9+e.id))*dt;
  const x=e.x,z=e.z;
  if(len>.01)slide(e,dx*stride/len,dz*stride/len,.31,g.solid);
  const moved=Math.hypot(x-e.x,z-e.z);
  e.speed=Math.min(1,moved/DT);
  e.stuck=moved<stride*.18?e.stuck+dt:0;
}
export function intruder(g,e){
  let closest,range=Infinity;
  for(const p of g.players.values()){
    if(p.hp<=0||!sameLevel(p,e))continue;
    const d=dist(p,e);
    // Crouching lets a quiet survivor slip past. Sprinting or vaulting
    // close by carries further, but never through a closed wall.
    const radius=p.crouch>.5?2.4:p.speed>6.8||p.vault?7:4.8;
    if(d<radius&&d<range&&clear(e,p,0,g.solid)){
      closest=p;range=d;
    }
  }
  return closest;
}
