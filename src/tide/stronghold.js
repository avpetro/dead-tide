// Ground-floor objective. Approach the nearest service face, never the solid
// centre of the generator. The crowd can spread over four independent routes.
import {dist,clear} from 'tide/shared.js';

const faces=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,z])=>({x:x*1.61,z:z*1.61,floor:0,core:true,attractor:true}));
const faceOf=p=>faces[Math.abs(p.x)>Math.abs(p.z)?p.x>0?0:1:p.z>0?2:3];
const inReach=p=>Math.abs(p.floor||0)<.5&&Math.max(Math.abs(p.x),Math.abs(p.z))<=2.65&&
  Math.hypot(p.x,p.z)<=3.1;

export function generatorTarget(g,e,t,d){
  // Keep one determined attacker per ten. The other two break away
  // sooner, so defenders can draw them out of the generator hall.
  const lane=e.order%10;
  if(!g.core||t.attractor||![0,3,8].includes(lane)||d<=(lane===0?1.6:lane===3?4:6)||
    !['walker','runner','brute','sprinter'].includes(e.kind))return;
  return faceOf(e);
}
export function attackCore(g,e,t){
  const c=g.core;
  if(!c||e.crossing||!inReach(e)||!clear(e,t,0,g.solid))return false;
  e.speed=0;e.yaw=Math.atan2(-e.x,-e.z);
  if(e.cool>0)return true;
  e.attack=.42;e.cool=g.buffs.freeze>0?2.2:1.25;e.victim=null;
  const loss=(e.kind==='brute'?30:12)+Math.min(14,Math.floor(g.wave/2));
  damageCore(g,loss);
  return true;
}
export function damageCore(g,loss){
  const c=g.core;
  if(!c||c.hp<=0)return;
  c.hp=Math.max(0,c.hp-loss);c.hit=g.age;
  if(g.age-c.warning>5){
    c.warning=g.age;g.emit('breachCore',{hp:c.hp});
  }
}
export function coreState(g){
  if(g.core)return {hp:g.core.hp,underAttack:g.age-g.core.hit<2};
}
export function canMendCore(p,core){
  return core&&core.hp<1000&&p.hp&&!p.held&&!p.vault&&p.post==null&&p.y<.6&&inReach(p);
}
export function maintain(g,p){
  if(!canMendCore(p,g.core))return false;
  const c=g.core;
  if(p.points<100)g.emit('notice',{id:p.id,text:'Need $'+(100-p.points)+' more'});
  else{
    p.points-=100;c.hp=Math.min(1000,c.hp+180);
    g.emit('mendedCore',{id:p.id,hp:c.hp});
  }
  return true;
}
