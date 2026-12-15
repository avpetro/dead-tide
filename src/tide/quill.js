import {clearArc} from 'tide/canker.js';

// A Quill commits to one point during its wind-up. Once released, a spine
// stays in flight even when the Quill dies or the target disconnects.
function finish(e,until){
  e.volley=e.act=e.prey=e.aimRange=undefined;
  e.wind=e.repath=0;e.ready=until;
}
export function quillStep(g,e,t){
  if(e.volley){
    const q=e.volley;
    e.speed=0;e.wind=Math.min(1,Math.max(0,1-(q.release-g.age)/1.15));
    if(e.hurt>0||g.buffs.freeze>0){finish(e,g.age+2);return true}
    if(g.age+1e-6<q.release)return true;
    if(clearArc(g,q)){
      g.quills.push(q);
      g.emit('horror',{kind:'quill',act:'release',id:e.id,x:e.x,z:e.z,floor:e.floor,prey:e.prey});
    }
    finish(e,g.age+4);
    return true;
  }
  if(e.crossing||e.ready>g.age||e.hurt>0||e.attack>0||g.buffs.freeze>0||e.swim>.4||
    !t.hp||t.held||t.vault||!g.players.has(t.id))return false;
  const distance=Math.hypot(t.x-e.x,t.z-e.z);
  if(distance<7||distance>38)return false;
  e.ready=g.age+.25;
  const release=g.age+1.15;
  const shot={id:e.id,x:e.x,y:e.floor+1.55,z:e.z,tx:t.x,ty:t.floor+1,tz:t.z,
    arc:0,release,impact:release+Math.max(.28,distance/34)};
  if(!clearArc(g,shot))return false;
  e.volley=shot;e.act='charge';e.wind=e.speed=0;e.prey=t.id;e.aimRange=distance;
  e.yaw=Math.atan2(t.x-e.x,t.z-e.z);
  e.goal=e.over=e.board=e.victim=null;
  g.emit('horror',{kind:'quill',act:'charge',id:e.id,x:e.x,z:e.z,floor:e.floor,prey:t.id});
  return true;
}

export function tickQuills(g){
  for(let i=g.quills.length-1;i>=0;i--){
    const q=g.quills[i];
    if(g.age+1e-6<q.impact)continue;
    g.quills.splice(i,1);
    if(!clearArc(g,q))continue;
    for(const p of g.players.values()){
      if(!p.hp||Math.abs(p.floor+p.y+1-q.ty)>.88||(p.x-q.tx)**2+(p.z-q.tz)**2>.8**2)continue;
      if(clearArc(g,{x:q.tx,y:q.ty,z:q.tz,tx:p.x,ty:p.floor+p.y+1,tz:p.z,arc:0}))g.hit(p,q,15);
    }
  }
}
