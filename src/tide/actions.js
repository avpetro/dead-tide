import {DT,dist,clamp,sameLevel,inside,clear} from 'tide/shared.js';
import {supplies} from 'tide/stock.js';
import {damageStructure} from 'tide/ruins.js';
import {boardWindow} from 'tide/climbers.js';
import {platformHeight,roofHeight} from 'tide/roofs.js';

function notice(g,p,text){g.emit('notice',{id:p.id,text})}
function projectile(g,p,kind,flare=false){
  const rocket=kind==='rocket',speed=rocket?39:kind==='lure'?13:17;
  const forward=speed*Math.cos(p.pitch);
  const q={id:++g.uid,owner:p.id,kind,flare,x:p.x,z:p.z,y:p.floor+p.y+1.6-.58*(p.crouch||0),
    vx:-Math.sin(p.yaw)*forward,vz:-Math.cos(p.yaw)*forward,
    vy:Math.sin(p.pitch)*speed+(rocket?0:2.45),life:3.35};
  g.flying.push(q);
  return q;
}
// useActions has already spent the charge. The same event ID is used by
// client prediction, so the locally played cue never repeats on confirmation.
export function launchComet(g,p){
  projectile(g,p,'rocket');
  g.emit('shot',{id:p.id,gun:'rocket',seq:p.ack,held:false});
}
export function useItem(g,p,kind,flare=false){
  if(kind==='rocket')return;
  if(!p.hp||p.vault||p.itemDelay>g.age||!Object.hasOwn(supplies,kind)||supplies[kind].key==='Auto')return;
  if(kind==='wire'){
    const error=boardWindow(g,p);
    if(error)return notice(g,p,error);
    p.itemDelay=g.age+.46;
    return;
  }
  if(!flare&&!p.bag[kind])return notice(g,p,(g.keep?'Use the radio for ':'Visit the trader for ')+supplies[kind].name.toLowerCase()+'  ·  B to locate');
  if(kind==='med'){
    if(p.hp>=100)return notice(g,p,'Health full  ·  Medkit kept');
    p.hp=Math.min(100,p.hp+60);
    notice(g,p,'Medkit used  ·  '+Math.ceil(p.hp)+' health');
  }else{
    const q=projectile(g,p,kind,flare);
    g.emit('cast',{id:p.id,x:q.x,z:q.z,floor:q.y,kind});
  }
  if(!flare)p.bag[kind]--;
  p.itemDelay=g.age+.46;
}

// Sweep a whole game tick, including thin window frames and horizontal slabs.
// Cheap x/z bounds reject distant blocks before any division.
function fraction(q,dx,dy,dz,box,best){
  if(box.x0>q.x+Math.max(0,dx)||box.x1<q.x+Math.min(0,dx)||
     box.z0>q.z+Math.max(0,dz)||box.z1<q.z+Math.min(0,dz))return best;
  const low=box.bottom||0,high=low+box.h;
  if(low>q.y+Math.max(0,dy)||high<q.y+Math.min(0,dy))return best;
  let a=0,b=best;
  if(dx){const x=(box.x0-q.x)/dx,X=(box.x1-q.x)/dx;a=Math.max(a,Math.min(x,X));b=Math.min(b,Math.max(x,X))}
  if(dz){const z=(box.z0-q.z)/dz,Z=(box.z1-q.z)/dz;a=Math.max(a,Math.min(z,Z));b=Math.min(b,Math.max(z,Z))}
  if(dy){const y=(low-q.y)/dy,Y=(high-q.y)/dy;a=Math.max(a,Math.min(y,Y));b=Math.min(b,Math.max(y,Y))}
  return a<=b?a:best;
}
function sceneHit(g,q,x,y,z,best){
  for(const boxes of [g.solid,g.arena.floors])
    for(const b of boxes)best=fraction(q,x,y,z,b,best);
  return best;
}
function impact(g,q){
  const owner=g.players.get(q.owner);
  if(q.kind==='lure'){
    if(!owner)return;
    const deck=g.solid.platforms.find(b=>inside(q,b)&&q.y>=b.h-.03);
    const mount=q.y>roofHeight&&g.solid.rooftop.find(b=>b.climb&&inside(q,b)&&q.y>=platformHeight(b,q)-.2);
    const house=g.arena.houses.find(h=>inside(q,h));
    const floor=q.y<-.2?-4:mount?platformHeight(mount,q):deck?deck.h:!house?0:q.y>7.7?roofHeight:q.y>3.65?3.8:0;
    const lure={id:q.id,x:q.x,z:q.z,floor,life:q.flare?14:9,flare:q.flare,attractor:true};
    // Put the sound source in walkable space, away from the impact plane.
    if(!clear(lure,lure,.32,g.solid)){
      lure.x=q.backX;lure.z=q.backZ;
      if(floor>0&&!inside(lure,deck||house))lure.floor=0;
    }
    g.lures=g.lures.filter(b=>b.owner!==q.owner);
    g.lures.push({...lure,owner:q.owner});
    g.emit('beacon',{...lure});return;
  }
  const heavy=q.kind==='rocket',r=heavy?6.4:4.9;
  let count=0;
  if(owner)for(const e of g.foes){
    if(e.hp<=0||e.rise||e.gate)continue;
    const x=e.x-q.x,z=e.z-q.z,y=e.floor+1-q.y;
    const d=Math.hypot(x,y,z);
    if(d>r||sceneHit(g,q,x,y,z,1)<.99)continue;
    g.damage(owner,e,(heavy?430:232)*(1-.75*d/r),false,false);
    count++;
  }
  g.emit('detonate',{id:q.owner,x:q.x,z:q.z,floor:q.y,kind:q.kind,count});
  damageStructure(g,q.x,q.y,q.z,heavy?2:1,q.owner);
}

export function stepItems(g){
  if(g.lures.length)g.lures=g.lures.filter(b=>(b.life-=DT)>0);
  if(!g.flying.length)return;
  for(let i=g.flying.length-1;i>=0;i--){
    const q=g.flying[i];
    if(q.kind!=='rocket')q.vy-=DT*17;
    const dx=q.vx*DT,dy=q.vy*DT,dz=q.vz*DT;
    let hit=sceneHit(g,q,dx,dy,dz,2);
    const ground=q.y<0?-4:0;
    if(dy<0&&q.y+dy<=ground){
      const t=(ground-q.y)/dy;
      if(ground<0||!g.arena.ramps.some(b=>inside({x:q.x+t*dx,z:q.z+t*dz},b)))hit=Math.min(hit,t);
    }
    if(q.kind!=='lure')for(const e of g.foes){
      if(e.hp<=0||e.rise||e.gate||Math.abs(q.x-e.x)>2||Math.abs(q.z-e.z)>2)continue;
      const r=e.kind==='warden'?1.04:e.kind==='blister'?.58:.35;
      const height=e.kind==='warden'?4.32:e.kind==='wretch'?2.3:e.kind==='skitter'?1.47:1.82;
      const h=height+((e.kind==='warden'?1.8:.5)-height)*(e.swim||0);
      hit=fraction(q,dx,dy,dz,{x0:e.x-r,x1:e.x+r,z0:e.z-r,z1:e.z+r,bottom:e.floor+(e.air||0),h},hit);
    }
    const t=clamp(hit-.012,0,1);
    q.x+=dx*t;q.z+=dz*t;q.y+=dy*t;q.life-=DT;
    if(Math.max(Math.abs(q.x),Math.abs(q.z))>51.45||q.life<=0){g.flying.splice(i,1);continue}
    if(hit<=1){
      const k=.57/Math.max(.1,Math.hypot(q.vx,q.vz));
      q.backX=q.x-q.vx*k;q.backZ=q.z-q.vz*k;
      impact(g,q);g.flying.splice(i,1);
    }
  }
}

export function attractor(g,e){
  if(e.kind==='warden')return;
  let best=Infinity,target;
  for(const q of g.lures){
    const d=dist(q,e);
    if(sameLevel(e,q)&&d<best&&d<(q.flare?27:19)){best=d;target=q}
  }
  return target;
}
// Only actual revives reclaim the wallet, never automatic wave respawns.
export function saveWallet(p){
  const saved=p.cashAtRisk||0;
  if(saved)p.points+=saved;
  p.cashAtRisk=null;
  return saved;
}
export function recover(g,all){
  let waiting=false;
  for(const p of all){
    if(p.hp>0){p.recover=0;continue}
    if(!p.bag.life)continue;
    p.recover+=DT;
    if(p.recover>=1.999){
      p.bag.life--;p.grace=2;p.recover=0;p.revive=0;p.hp=60;p.since=0;
      g.emit('revived',{name:p.name,id:p.id,self:true,saved:saveWallet(p)});
    }else waiting=true;
  }
  return waiting;
}
