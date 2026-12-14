import {roam,intruder} from 'tide/stalking.js';
// Actions are simulated here for solo, peer rooms and the dedicated host.
// Windups lock their line at the first cue. A dodge must work at any ping.
import {DT,LIMIT,clamp,clear,dist,sameLevel,displace,slamRadius,toBox,inside,storey} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';

export const mutations={
  blister:{hp:1.94,pace:1.74,reach:1.6},
  wretch:{hp:2.56,pace:1.53,reach:2.36},
  reel:{hp:1.54,pace:2.62,reach:1.62},
  skitter:{hp:1.18,pace:4.04,reach:1.5}
};
const floorAt=(p,y)=>Math.abs(p.floor-y)<.04;
const onPlane=(g,a,b)=>floorAt(a,b.floor)&&!b.vault&&clear(a,b,.03,g.solid);
function cue(g,e,act=e.act){
  g.emit('horror',{id:e.id,kind:e.kind,act,strain:e.strain,x:e.x,z:e.z,floor:e.floor,prey:e.prey});
}
function action(g,e,act,duration,p){
  e.act=act;e.wind=0;e.timer=0;e.span=duration;e.prey=p?.id;
  e.goal=null;e.over=null;e.windowGoal=null;e.edge=null;e.repath=0;
  e.speed=e.attack=0;e.victim=e.board=null;
  if(p){e.yaw=Math.atan2(p.x-e.x,p.z-e.z);e.aimRange=dist(e,p)}
  if(act!=='rest')cue(g,e);
}
function advance(e,dt){
  e.timer+=dt;e.wind=Math.min(1,e.timer/e.span);
  return e.wind>=.99999;
}
function release(g,e){
  const p=g.players.get(e.prey);
  if(p&&p.held&&p.held===e.id){
    p.held=0;p.safeUntil=g.age+2.65;
    p.grace=Math.max(p.grace,.44);
  }
}
function recover(g,e,wait=.72){
  release(g,e);
  e.air=0;e.aimRange=undefined;e.ready=g.age+4.3;
  e.cool=wait+.08;action(g,e,'rest',wait);
}
export function escapeHold(g,p,i){
  if(!p.held)return;
  const e=g.foes.find(q=>q.id===p.held&&q.hp>0&&q.prey===p.id);
  if(!e){p.held=0;return}
  if(i.jump){
    i.jump=false;recover(g,e,1.16);
    g.emit('notice',{id:p.id,text:'Broke free'});
  }
}
function vulnerable(g,p){
  return !!p?.hp&&!p.vault&&p.y<.68&&p.grace<=0&&!p.held&&!(p.safeUntil>g.age);
}
function grab(g,e,p,act){
  if(!vulnerable(g,p))return recover(g,e);
  action(g,e,act,act==='pin'?2.35:1.85,p);
  p.held=e.id;p.vx=p.vz=p.queuedJump=p.speed=0;
  e.nextBite=.74;
  g.hit(p,e,act==='pin'?14:8);
}
function haul(g,e,p,speed){
  const d=dist(e,p);
  if(d<=1.03||p.vault)return false;
  const scale=Math.min(d-1,speed*DT)/d;
  displace(p,(e.x-p.x)*scale,(e.z-p.z)*scale,g.solid);
  return dist(e,p)<d-.001;
}
// Ordinary cover blocks the burst. Killing one at range can set off a chain.
// Mark the source spent before visiting neighbors so a chain is strictly finite.
function burst(g,e,owner){
  if(e.spent)return;
  e.spent=true;e.hp=0;
  cue(g,e,'burst');
  const reach=q=>!sameLevel(e,q)||!clear(e,q,0,g.solid)?0:
    Math.max(0,1-Math.hypot(e.x-q.x,e.z-q.z,e.floor-q.floor-(q.y||0))/4.8);
  for(const p of g.players.values()){
    const f=reach(p);if(f>0)g.hit(p,e,14+41*f);
  }
  for(const other of g.foes){
    if(other.hp<=0||other.gate||other.rise)continue;
    const f=reach(other);if(!f)continue;
    const amount=80+236*f;
    if(owner)g.damage(owner,other,amount,false,true,'burst');
    else if(other.kind==='warden')other.hp=Math.max(1,other.hp-amount);
    else{
      other.hp-=amount;other.hurt=.18;
      if(other.hp<=0)onSlain(g,other);
    }
  }
}
export function onSlain(g,e,p){
  release(g,e);
  if(e.kind==='blister')burst(g,e,p);
  if(e.kind==='wretch')cue(g,e,'hush');
}
export function spawnCue(g,e){
  if(e.kind==='wretch'){e.act='roam';e.wind=0;e.focus=undefined}
  if(mutations[e.kind]||e.strain)cue(g,e,'spawn');
}
// Resolve this at the first hit, before the next player input is processed.
// Repeated hits, lures and a change of nearest player cannot steal the lock.
export function wakeWretch(g,e,p){
  if(e.awake||e.hp<=0||!p)return;
  e.awake=true;e.lock=e.focus=p.id;
  e.walkTo=e.previous=null;
  action(g,e,'rage',.78,p);
}
export function stalk(g,e,dt){
  if(!e.awake)wakeWretch(g,e,intruder(g,e));
  if(!e.awake){
    e.hurt=Math.max(0,e.hurt-DT);e.repath-=DT;
    roam(g,e,dt);
    return true;
  }
  if(e.wind<1){
    e.hurt=Math.max(0,e.hurt-DT);
    advance(e,DT);
    return true;
  }
  return false;
}
function landing(g,e,q){
  // Don't leap into the void, over stairwells or across a roof boundary.
  if(e.floor===roofHeight)return clear(e,q,.31,g.solid)&&g.arena.roofs.some(r=>inside(e,r)&&inside(q,r));
  if(e.floor!==0&&e.floor!==storey&&e.floor!==-4)return false;
  if(!clear(e,q,.309,g.solid))return false;
  if(e.floor<=0&&g.arena.ramps.some(r=>inside(q,r)))return false;
  return e.floor!==storey||g.arena.houses.some(h=>inside(e,h)&&inside(q,h)&&toBox(q,h.stair)>.34);
}
function leap(g,e,p,dt){
  const complete=advance(e,dt);
  const sx=e.start.x,sz=e.start.z;
  const q={x:sx+(e.end.x-sx)*e.wind,z:sz+(e.end.z-sz)*e.wind,floor:e.floor};
  if(!landing(g,e,q)){recover(g,e);return}
  e.x=q.x;e.z=q.z;e.air=4*e.wind*(1-e.wind)*1.16;
  if(e.wind>.45&&p&&dist(e,p)<1.18&&vulnerable(g,p)&&onPlane(g,e,p)){
    e.air=0;grab(g,e,p,'pin');return;
  }
  if(complete)recover(g,e,.92);
}
function launch(g,e,p){
  const length=Math.max(.9,e.aimRange-.68);
  const end={x:e.x+Math.sin(e.yaw)*length,z:e.z+Math.cos(e.yaw)*length,floor:e.floor};
  if(!p||!landing(g,e,end))return recover(g,e);
  e.start={x:e.x,z:e.z};e.end=end;
  const yaw=e.yaw;
  action(g,e,'leap',.19+length/18,p);
  e.yaw=yaw;e.aimRange=length;
}
export function mutationStep(g,e,t,d,dt){
  if(e.crossing||!mutations[e.kind])return false;
  if(e.kind==='wretch')return false; // handled before target selection
  const p=g.players.get(e.prey);
  switch(e.act){
    case 'rest':
      if(advance(e,dt)){e.act=undefined;e.wind=0}
      return true;
    case 'prime':
      if(advance(e,dt))burst(g,e);
      return true;
    case 'crouch':
      if(advance(e,dt))launch(g,e,p);
      return true;
    case 'leap':
      leap(g,e,p,dt);return true;
    case 'cast':{
      if(!advance(e,dt))return true;
      if(!p||!onPlane(g,e,p)) {recover(g,e);return true}
      const dx=p.x-e.x,dz=p.z-e.z,x=Math.sin(e.yaw),z=Math.cos(e.yaw);
      const along=dx*x+dz*z;
      if(along>1&&along<14.25&&Math.abs(dx*z-dz*x)<.82)grab(g,e,p,'pull');
      else recover(g,e,.95);
      return true;
    }
    case 'pin':case 'pull':{
      if(!p?.hp||p.held!==e.id||!onPlane(g,e,p)||advance(e,DT)){
        recover(g,e);return true;
      }
      e.yaw=Math.atan2(p.x-e.x,p.z-e.z);
      if(e.act==='pull'&&!haul(g,e,p,6.65)){
        if(dist(e,p)<1.55)g.hit(p,e,20);
        recover(g,e,.54);
      }else if(e.act==='pin'&&e.timer>=e.nextBite){
        e.nextBite+=.75;g.hit(p,e,11);
      }
      return true;
    }
  }
  if(e.ready>g.age||e.attack>0||t.attractor||!t.hp||d>14||!onPlane(g,e,t))return false;
  if(e.kind==='blister'&&d<3.15){action(g,e,'prime',.95,t);return true}
  if(!vulnerable(g,t)||d<2.65||g.foes.some(q=>q.prey===t.id&&
      (q.act==='crouch'||q.act==='leap'||q.act==='cast')))return false;
  if(e.kind==='skitter'&&d<10.3&&landing(g,e,t)){
    action(g,e,'crouch',.58,t);return true;
  }
  if(e.kind==='reel'){action(g,e,'cast',.84,t);return true}
  return false;
}
// Spawn at the Broodmother, never at the victim. A finite clutch and a
// hard population cap keep a protracted fight winnable and bounded.
function hatch(g,e,alive){
  if(e.clutches>=3||g.foes.length>=38||e.floor!==0&&e.floor!==-4)return;
  let count=0;
  for(let j=0;j<10&&count<(e.stage>1?2:1);j++){
    const a=e.yaw+Math.PI+j*2.4;
    const q={x:e.x+Math.sin(a)*2.2,z:e.z+Math.cos(a)*2.2,floor:e.floor};
    if(Math.max(Math.abs(q.x),Math.abs(q.z))>LIMIT-.6||!clear(e,q,.33,g.solid)||
       g.arena.ramps.some(r=>inside(q,r))||alive.some(p=>dist(q,p)<4)||
       g.foes.some(p=>dist(q,p)<1))continue;
    const hp=82+g.wave*7;
    const child={...q,id:++g.uid,kind:count?'runner':'skitter',hp,max:hp,rise:1,yaw:a,pace:4.45,
      speed:0,hurt:0,attack:0,cool:0,repath:0,focus:e.focus,order:g.spawned+j};
    g.foes.push(child);g.total++;count++;spawnCue(g,child);
  }
  if(count)e.clutches=(e.clutches||0)+1;
}
// A short, decaying impulse uses the survivor collision sweep each tick.
// It can knock you off a ledge, but never moves a player through a wall.
export function stagger(g,p){
  const impulse=p.shove;
  if(!impulse)return;
  if(!p.hp||p.vault||p.held||impulse.life<=0){p.shove=null;return}
  const amount=DT*impulse.life/.32;
  displace(p,impulse.x*amount,impulse.z*amount,g.solid);
  impulse.life-=DT;
}
// Tip the skull forward and bend the knees before a giant reaches a low
// ceiling. Measure the footprint ahead of the body, including wing roofs.
export function headroom(g,e){
  let duck=e.floor<0?.64:0;
  if(e.floor>=0&&e.floor<roofHeight&&!e.crossing){
    const nose={x:e.x+.86*Math.sin(e.yaw),z:e.z+.86*Math.cos(e.yaw)};
    for(const h of g.arena.houses){
      const gap=Math.min(toBox(e,h),toBox(nose,h));
      duck=Math.max(duck,.74*clamp(1.58-gap*.7,0,1));
    }
    for(const b of g.arena.fixed.wings)if(e.floor<b.h-.04){
      const gap=Math.min(toBox(e,b),toBox(nose,b));
      duck=Math.max(duck,clamp(1.64-gap*.75,0,1));
    }
  }
  // Send a single nibble with the existing status flags. Ease both the
  // authoritative bones and the visible rig toward that posture.
  e.duck=Math.round(duck*15);
}
export function bossStep(g,e,alive,t,d){
  const brood=e.strain==='brood',maw=e.strain==='maw';
  const stage=e.hp/e.max<=.33?3:e.hp/e.max<=.67?2:1;
  if(stage>(e.stage||1)){
    g.emit('stage',{stage,strain:e.strain});
    if(stage===2&&g.left){
      g.rush=Math.max(g.rush,Math.min(g.left,2+g.players.size));
      g.next=Math.min(g.next,1.7);
    }
    e.shock=Math.min(1.15,e.shock);
  }
  e.stage=stage;e.shock-=DT;e.rest-=DT;
  if(e.rest>0){e.speed=0;return true}
  const zone=maw?11:brood&&!(e.clutches>=3)?13:slamRadius-.25;
  const event={id:e.id,x:e.x,z:e.z,floor:e.floor,strain:e.strain};
  if(!e.charge&&e.shock<=0&&(e.echo||sameLevel(e,t)&&d<zone&&clear(e,t,0,g.arena.fixed))){
    g.emit('windup',event);e.charge=.001;e.victim=null;e.attack=0;e.goal=null;e.windowGoal=null;
  }
  if(!e.charge)return false;
  e.speed=0;e.charge+=DT/(e.echo?1.25:maw?2.05:1.6);
  if(maw&&e.charge<.86){
    for(const p of alive)if(p.hp>0&&p.y<.32&&dist(p,e)<11&&onPlane(g,e,p))
      haul(g,e,p,3.6+stage*.78);
  }
  if(e.charge>=1){
    const first=!e.echo;
    e.echo=stage===3&&first;
    e.charge=0;e.shock=e.echo?.36:stage===1?5.6:4.15;e.rest=e.echo?.36:.91;e.cool=1.12;
    g.emit('shock',event);
    if(brood&&first)hatch(g,e,alive);
    g.arena.bars.forEach((b,i)=>{if(sameLevel(e,b)&&toBox(e,b)<slamRadius&&clear(e,b,0,g.arena.fixed))g.damageBar(i,100)});
    for(const p of alive)if(sameLevel(p,e)&&dist(p,e)<slamRadius&&p.y<.43&&clear(e,p,0,g.arena.fixed)){
      if(!maw&&!brood&&p.hp>0&&p.grace<=0){
        const k=13/Math.max(.01,dist(e,p));
        p.shove={x:(p.x-e.x)*k,z:(p.z-e.z)*k,life:.32};
      }
      g.hit(p,e,brood?30:maw?42:51);
    }
  }
  return true;
}
