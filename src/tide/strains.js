import {stationLimit,difficultyFor} from 'tide/campaign.js';
import {pounceStep} from 'tide/pounce.js';
import {reelStep,releaseReel} from 'tide/reel.js';
import {roam,intruder} from 'tide/stalking.js';
// Actions are simulated here for solo, peer rooms and the dedicated host.
// A late sidestep can beat a committed attack. Only the host resolves a hold.
import {DT,LIMIT,clamp,clear,dist,inside,sameLevel,displace,slamRadius,toBox,blisterRadius} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';

export const mutations={
  quill:{hp:2.15,pace:2.7,reach:1.46},
  canker:{hp:3.65,pace:2.65,reach:1.55},
  blister:{hp:3.65,pace:3.85,reach:1.6},
  wretch:{hp:8.5,pace:1.53,reach:2.36},
  reel:{hp:3.25,pace:4.35,reach:1.62},
  skitter:{hp:3.1,pace:11.45,reach:1.5}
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
function free(g,p){
  p.held=0;p.pinned=false;p.escape=p.rescue=p.ledge=0;
  p.safeUntil=g.age+2.65;
  p.grace=Math.max(p.grace,.64);
}
function release(g,e){
  const p=g.players.get(e.prey);
  if(!p?.held||p.held!==e.id)return;
  if(e.kind==='reel')releaseReel(g,e,p);
  free(g,p);
}
function recover(g,e,wait=.72){
  release(g,e);
  e.air=0;e.aimRange=undefined;e.pounce=null;
  e.ready=g.age+(e.kind==='skitter'?1.85:4.3);
  e.cool=wait+.08;action(g,e,'rest',wait);
}
function captor(g,p){
  return p.held&&g.foes.find(q=>q.id===p.held&&q.hp>0&&q.prey===p.id&&
    q.act===(p.pinned?'pin':'pull'));
}
export function breakHold(g,p){
  if(!p.held)return;
  const e=captor(g,p);
  if(e)recover(g,e,1.42);
  else free(g,p);
}
// A nearby teammate is still the quickest rescue. Anyone pinned can
// struggle with individual click edges or Space, even with a living squad.
export function escapeMax(g,p){
  return !p.held?0:p.pinned?6:5;
}
export function escapeHold(g,p,i){
  if(!p.held)return;
  if(!captor(g,p)){free(g,p);return}
  const count=escapeMax(g,p);
  // Lose one beat after a pause. Holding the button is not repeated input.
  if(p.pinned&&p.escape&&g.age>=p.fadeAt){
    p.escape--;p.fadeAt=g.age+.28;
  }
  const click=p.pinned&&i.tap;
  if(!i.jump&&!click)return;
  i.jump=false;
  if(click)i.fire=i.tap=false;
  if(p.escapeAt>g.age)return;
  p.escapeAt=g.age+(click?.08:.12);
  p.fadeAt=g.age+.52;
  if(++p.escape<count)return;
  breakHold(g,p);
  g.emit('notice',{id:p.id,text:'Broke free'});
}
export function rescuePin(g,ally,p){
  if(!p.pinned||!captor(g,p))return;
  p.rescue+=DT/.75;
  if(p.rescue<.99999)return;
  breakHold(g,p);
  ally.rescues++;
  g.emit('notice',{id:p.id,text:ally.name+' pulled the Skitter off you'});
  g.emit('notice',{id:ally.id,text:'Freed '+p.name});
}
function vulnerable(g,p){
  return p?.hp>0&&!p.vault&&p.y<.68&&p.grace<=0&&!p.held&&!(p.safeUntil>g.age);
}
function grab(g,e,p,act){
  if(!vulnerable(g,p))return recover(g,e);
  const pin=act==='pin';
  action(g,e,act,pin?1:5.5,p);
  p.held=e.id;p.pinned=pin;p.post=null;p.shove=null;p.emote='';p.aimHeld=false;
  p.escape=p.rescue=p.escapeAt=p.crouch=p.reload=p.ledge=0;
  p.vx=p.vy=p.vz=p.y=p.queuedJump=p.speed=0;
  g.hit(p,e,pin?15:9);
}
function haul(g,e,p,speed){
  const d=dist(e,p);
  if(d<=1.03||p.vault||p.held)return false;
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
    Math.max(0,1-Math.hypot(e.x-q.x,e.z-q.z,e.floor-q.floor-(q.y||0))/blisterRadius);
  for(const p of g.players.values()){
    const f=reach(p);
    if(!f||!p.hp)continue;
    // The host places residue only on exposed survivors. Overlapping
    // splashes refresh the strongest remaining smear, never stack forever.
    p.splatterUntil=Math.max(p.splatterUntil||0,g.age+1.55+2.65*f);
    g.hit(p,e,20+64*f);
  }
  for(const other of g.foes){
    if(other.hp<=0||other.gate||other.rise)continue;
    const f=reach(other);if(!f)continue;
    const amount=95+Math.max(270,e.max*1.08)*f;
    if(owner)g.damage(owner,other,amount,false,true,'burst');
    else if(other.kind==='warden')other.hp=Math.max(1,other.hp-amount);
    else{
      other.hp-=amount;other.hurt=.18;
      if(other.hp<=0)onSlain(g,other);
    }
  }
}
export function onSlain(g,e,p){
  const freed=g.players.get(e.prey);
  if(p&&freed&&freed!==p&&freed.held===e.id)p.rescues++;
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
  const opening=g.keep?Math.max(0,5-g.wave):0;
  e.pace=Math.min(12.25,10.8+.18*g.wave)-.53*opening;
  e.walkTo=e.previous=null;
  action(g,e,'rage',.57+.08*opening,p);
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
const moves={action,advance,grab,recover,vulnerable};
export function mutationStep(g,e,t,d,dt){
  if(e.crossing||!mutations[e.kind]||e.kind==='wretch'||e.kind==='quill'||e.kind==='canker')return false;
  if(e.act==='rest'){
    if(advance(e,dt)){e.act=undefined;e.wind=0}
    return true;
  }
  if(e.kind==='reel')return reelStep(g,e,t,d,dt,moves);
  if(e.act==='pin'){
    const p=g.players.get(e.prey);
    if(!p?.hp||p.held!==e.id||!onPlane(g,e,p)||dist(e,p)>1.55){
      recover(g,e);return true;
    }
    // Wind is the repeating attack pose. A completed cycle deals damage,
    // never an automatic release.
    if(advance(e,dt)){
      e.timer=e.wind=0;
      g.hit(p,e,12);
    }
    return true;
  }
  if(e.kind==='skitter')return pounceStep(g,e,t,d,dt,moves);
  if(e.act==='prime'){
    if(advance(e,dt))burst(g,e);
    return true;
  }
  if(e.attack<=0&&!t.attractor&&t.hp>0&&d<4.65&&onPlane(g,e,t)){
    action(g,e,'prime',.76,t);return true;
  }
  return false;
}
// Spawn at the Broodmother, never at the victim. A finite clutch and a
// hard population cap keep a protracted fight winnable and bounded.
function hatch(g,e,alive){
  if(e.clutches>=3||g.foes.length>=(g.keep?stationLimit(g.wave,alive.length)-1:38)||e.floor!==0&&e.floor!==-4)return;
  let count=0;
  for(let j=0;j<10&&count<(e.stage>1?2:1);j++){
    const a=e.yaw+Math.PI+j*2.4;
    const q={x:e.x+Math.sin(a)*2.2,z:e.z+Math.cos(a)*2.2,floor:e.floor};
    if(Math.max(Math.abs(q.x),Math.abs(q.z))>LIMIT-.6||!clear(e,q,.33,g.solid)||
       g.arena.ramps.some(r=>inside(q,r))||alive.some(p=>dist(q,p)<4)||
       g.foes.some(p=>dist(q,p)<1))continue;
    const hp=difficultyFor(g).health*(count?82+g.wave*7:Math.round((70+g.wave*9)*2.2));
    const child={...q,id:++g.uid,kind:count?'runner':'skitter',hp,max:hp,rise:1,yaw:a,pace:count?4.45:mutations.skitter.pace,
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
    g.arena.bars.forEach((b,i)=>{if(sameLevel(e,b)&&toBox(e,b)<slamRadius&&clear(e,b,0,g.arena.fixed))g.damageBar(i,100,'shock')});
    // Blackpine's full-height decks shield survivors until the deck lands.
    // A shock can still damage the deck itself and pass over low barricades.
    const cover=g.drawbridges?g.solid:g.arena.fixed;
    for(const p of alive)if(sameLevel(p,e)&&dist(p,e)<slamRadius&&p.y<.43&&clear(e,p,0,cover)){
      if(!maw&&!brood&&p.hp>0&&p.grace<=0){
        const k=13/Math.max(.01,dist(e,p));
        p.shove={x:(p.x-e.x)*k,z:(p.z-e.z)*k,life:.32};
      }
      g.hit(p,e,brood?30:maw?42:51);
    }
  }
  return true;
}
