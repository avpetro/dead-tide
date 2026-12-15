import {clamp} from 'tide/shared.js';
import {damageCore} from 'tide/stronghold.js';

// Intersect the flight's horizontal path with each solid's footprint. Over
// that interval the low point is at an end and the high point may be the
// apex. Require sight of the target too, even if the arc clears a low wall.
export function clearArc(g,{x,y,z,tx,ty,tz,arc}){
  const u=1/(tx-x||1e-9),v=1/(tz-z||1e-9),dy=ty-y;
  const apex=arc?clamp(.5+dy/(8*arc),0,1):0;
  const height=t=>y+dy*t+4*arc*t*(1-t);
  for(const blocks of [g.solid,g.arena.floors])for(const b of blocks){
    const a=(b.x0-x)*u,c=(b.x1-x)*u;
    if(Math.min(a,c)>1||Math.max(a,c)<0)continue;
    const d=(b.z0-z)*v,f=(b.z1-z)*v;
    const lo=Math.max(0,Math.min(a,c),Math.min(d,f)),hi=Math.min(1,Math.max(a,c),Math.max(d,f));
    if(lo>hi)continue;
    const bottom=b.bottom||0,top=bottom+b.h;
    if(y+dy*(dy>=0?lo:hi)>top)continue;
    if(y+dy*(dy>=0?hi:lo)>=bottom)return false;
    if(height(clamp(apex,lo,hi))>=bottom&&Math.min(height(lo),height(hi))<=top)return false;
  }
  return true;
}

function select(g,e){
  const {x,z}=e,y=(e.floor||0)+1.52,wide=!!e.bloom;
  const volley=g.keep.acid||[];
  let best=Infinity,pick;
  function consider(tx,ty,tz,kind,weight,post,prey){
    const distance=Math.hypot(tx-x,tz-z),score=distance+weight;
    if(score>=best||distance<5||distance>(kind==='player'?27:40))return;
    if(volley.some(q=>Math.hypot(q.fx.tx-tx,q.fx.tz-tz)<4&&Math.abs(q.fx.ty-ty)<2))return;
    // Use a flatter toss through an open doorway or under a low ceiling.
    const indoor=(a,b,h)=>h<8&&Math.max(Math.abs(a),Math.abs(b))<13;
    const arc=indoor(tx,tz,ty)||indoor(x,z,y)?.85:clamp(distance*.105,1.1,4.2);
    const release=g.age+(wide?1.9:1.55);
    const fx={id:e.id,x,y,z,tx,ty,tz,release,impact:release+clamp(distance/23,.65,1.65),
      arc,wide,kind,post,prey};
    if(!clearArc(g,fx))return;
    best=score;pick=fx;
  }
  for(const q of g.keep.active){
    const u=g.keep.units[q.index];
    if(!u||u.kind==='wire')continue;
    const priority=u.kind==='sentry'?0:q.type==='roof'?8:23;
    consider(q.x,q.floor+1,q.z,u.kind,priority,q.index);
  }
  // Aim just outside the solid generator cabinet. Closed bridges, floors
  // and partitions are real cover. Generator-off rooms have no target.
  const side=Math.max(Math.abs(x),Math.abs(z));
  if(g.core?.hp>0&&side>6&&side<26)consider(1.22*x/side,1,1.22*z/side,'core',28);
  for(const p of g.players.values())if(p.hp>0&&!p.held&&!p.vault){
    consider(p.x,p.floor+1,p.z,'player',e.volleys%3===2?-20:40,undefined,p.id);
  }
  return pick;
}

function finish(e,ready){
  e.spit=e.act=e.prey=e.aimRange=undefined;
  e.ready=ready;e.wind=e.repath=0;
}

// The spot is fixed at the first warning. A critical hit interrupts the
// charge, while a released shot has independent life even if its owner dies.
export function cankerStep(g,e){
  if(!g.keep||g.wave<3||g.phase!=='wave'||e.crossing||e.gate||e.rise>0)return false;
  if(e.spit){
    const {fx,start}=e.spit;
    e.speed=0;
    e.wind=clamp((g.age-start)/(fx.release-start),0,1);
    if(!e.spit.interrupted&&g.age+1e-6<fx.release)return true;
    if(e.spit.interrupted||!clearArc(g,fx)){
      cancel(g,e.spit);
      finish(e,g.age+3);
      return true;
    }
    e.spit.launched=true;
    e.volleys=(e.volleys||0)+1;
    g.emit('acid',{...fx,action:'release'});
    finish(e,g.age+(fx.wide?7.5:6));
    return true;
  }
  if(e.ready>g.age||e.attack>0||e.swim>.4||g.buffs.freeze>0||g.keep.nextAcid>g.age)return false;
  e.ready=g.age+.375;
  const fx=select(g,e);
  if(!fx)return false;
  e.spit={fx,start:g.age,unit:g.keep.units[fx.post]};
  (g.keep.acid??=[]).push(e.spit);
  g.keep.nextAcid=g.age+1.35;
  e.act='spit';e.wind=e.attack=e.speed=0;
  e.prey=fx.prey;e.aimRange=Math.hypot(fx.tx-e.x,fx.tz-e.z);
  e.yaw=Math.atan2(fx.tx-e.x,fx.tz-e.z);
  e.goal=e.over=e.board=e.victim=null;
  g.emit('acid',{...fx,action:'aim'});
  return true;
}

function cancel(g,q){
  g.keep.acid.splice(g.keep.acid.indexOf(q),1);
  g.emit('acid',{...q.fx,action:'cancel'});
}

function splash(g,fx,damageStation){
  const {tx:x,ty:y,tz:z,wide}=fx;
  if(fx.post!=null)damageStation(g,fx.post,(wide?22:30)+Math.min(14,g.wave));
  if(fx.kind==='core')damageCore(g,(wide?16:20)+Math.min(12,g.wave));
  for(const p of g.players.values()){
    const dy=p.floor+p.y+1-y;
    if(p.hp<=0||Math.abs(dy)>1.55||Math.hypot(p.x-x,p.z-z)>(wide?3.4:1.8))continue;
    if(clearArc(g,{x,y,z,tx:p.x,ty:y+dy,tz:p.z,arc:0}))g.hit(p,fx,wide?13:18);
  }
  g.emit('acid',{...fx,action:'impact'});
}

export function tickAcid(g,damageStation){
  const active=g.keep.acid;
  if(!active?.length)return;
  for(let i=active.length-1;i>=0;i--){
    const q=active[i],{fx}=q;
    // Object identity prevents a dismantled defense's pending attack from
    // damaging a new purchase in the same slot, including after a restore.
    const gone=q.unit&&g.keep.units[fx.post]!==q.unit;
    if(!q.launched){
      const e=g.foes.find(f=>f.spit===q&&f.hp>0);
      if(!e||gone||q.interrupted){
        if(e)finish(e,g.age+3);
        cancel(g,q);
      }
      continue;
    }
    if(gone){cancel(g,q);continue}
    if(g.age+1e-6<fx.impact)continue;
    if(!clearArc(g,fx)){cancel(g,q);continue}
    active.splice(i,1);
    splash(g,fx,damageStation);
  }
}
