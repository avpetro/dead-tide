import {beginMelee} from 'tide/action-clock.js';
import {clear,dist} from 'tide/shared.js';

// One close contact per swing. Test against the host world and resolve
// through the ordinary damage path so rescues, assists and cash stay in sync.
export function slash(g,p,i){
  if(!beginMelee(p,g.age))return;
  const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
  let hit,score=Infinity;
  for(const e of g.foes){
    if(e.hp<=0||e.rise>0||e.gate)continue;
    const y=(e.floor||0)+(e.air||0)-p.floor-p.y;
    if(Math.abs(y)>1.25)continue;
    const r=dist(p,e);
    if(Math.hypot(r,y)>2.25)continue;
    const facing=((e.x-p.x)*fx+(e.z-p.z)*fz)/Math.max(.001,r);
    if((r>.4&&facing<.49)||!clear(p,e,0,g.solid))continue;
    const weight=r-.68*facing-(e.act==='pin'?2:0);
    if(weight<score){score=weight;hit=e}
  }
  if(hit)g.damage(p,hit,94+Math.min(16,Math.max(0,g.wave-1))*12,false,false,'melee');
  g.emit('melee',{id:p.id,seq:i.seq,hit:!!hit,kills:hit&&hit.hp<=0?1:0});
}
