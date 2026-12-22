import {siteMaps} from 'tide/map-list.js';
import {chairAt,ride} from 'tide/chairlift.js';
import {blueprint} from 'tide/blueprints.js';
import {roofHeight,survey,ladderPlan,ladderStep,platformHeight,roofSlabs} from 'tide/roofs.js';
import {dig,depth} from 'tide/underground.js';
// The browser predicts motion with the same fixed step and geometry as the host.
export const DT=.025, LIMIT=51.5, R=.36;
export const guns={
  spark:{name:'Courier',desc:'Sidearm',mag:14,stock:98,delay:.235,reload:1.2,power:38,spread:0},
  ripper:{name:'Jackal',desc:'Compact automatic',mag:36,stock:216,delay:.095,reload:1.55,power:26,spread:.015},
  breaker:{name:'Timber',desc:'Shotgun',mag:8,stock:56,delay:.65,reload:1.85,power:29,pellets:9,spread:.115},
  ranger:{name:'Ranger',desc:'Automatic rifle · 2×',zoom:2,mag:30,stock:210,delay:.13,reload:1.45,power:61,spread:.009},
  volt:{name:'Ridge',desc:'Marksman rifle · 4×',zoom:4,mag:10,stock:80,delay:.48,reload:1.72,power:225,spread:0},
  tempest:{name:'Badger',desc:'Heavy automatic',mag:78,stock:312,delay:.10,reload:2.45,power:50,spread:.019},
  ember:{name:'Forge',desc:'Incendiary rifle · burn',mag:28,stock:168,delay:.15,reload:1.7,power:55,spread:.012,burn:true},
  frost:{name:'Briar',desc:'Heavy rifle · slows groups',mag:16,stock:112,delay:.32,reload:1.95,power:138,spread:.006,chill:true},
  pulse:{name:'Scout',desc:'Compact automatic',mag:24,stock:192,delay:.075,reload:1.6,power:23,spread:.016},
  echo:{name:'Bison',desc:'Heavy carbine',mag:6,stock:60,delay:.55,reload:1.65,power:193,spread:.006},
  nova:{name:'Kestrel',desc:'Burst rifle',mag:18,stock:144,delay:.225,reload:1.85,power:37,pellets:3,spread:.027},
  halo:{name:'Watchman',desc:'Scout rifle · 2×',zoom:2,mag:12,stock:108,delay:.35,reload:2,power:178,spread:.002},
  rocket:{name:'Comet',desc:'Rocket launcher',special:true,mag:1,stock:1,delay:.94,reload:1.85,power:430,spread:0}
};
// Passive bonuses are resolved for direct contacts only. Blast, sentry
// and damage-over-time effects keep the value set by their own systems.
export const traits={
  spark:'Last stand · +35% below 40 HP',
  ripper:'Pursuit · +20% against runners and sprinters',
  breaker:'Stagger · brief slow on impact',
  ranger:'Focus · +15% against recently hit infected',
  volt:'Titan · +20% against brutes and bosses',
  tempest:'Momentum · +20% in the last third of each magazine',
  ember:'Burn · 4 ticks of lingering damage',
  frost:'Suppression · slows infected within 3.4 m',
  pulse:'Mobile · +25% while moving',
  echo:'Follow-up · +35% on repeat hits within 1.5s',
  nova:'Pursuit · +40% against burning or slowed targets',
  halo:'Spotter · +20% squad hit damage on this target for 3s',
  rocket:'Heavy blast · dedicated third slot'
};
export function traitPower(p,e,g,age,buffs){
  // Watchman boosts subsequent direct hits only. Timers belong to the infected
  // and cost no additional network fields or per-frame processing.
  const power=g.power*((e.haloUntil||0)>age?1.2:1);
  switch(p.gun){
    case 'pulse': return power*(p.speed>1?1.25:1);
    case 'echo': {
      const ringing=(e.echoUntil||0)>age;
      e.echoUntil=age+1.5;
      return power*(ringing?1.35:1);
    }
    case 'nova': return power*(e.burn||e.chillUntil>age||e.slowUntil>age||buffs?.freeze>0?1.4:1);
    case 'halo': e.haloUntil=age+3;break;
    case 'spark': return power*(p.hp<40?1.35:1);
    case 'ripper': return power*(e.kind==='runner'||e.kind==='sprinter'?1.2:1);
    case 'breaker':
      if(e.kind!=='warden')e.chillUntil=Math.max(e.chillUntil||0,age+.36);
      break;
    case 'ranger': return power*(e.hurt>0?1.15:1);
    case 'volt': return power*(e.kind==='brute'||e.kind==='warden'?1.2:1);
    case 'tempest': return power*(p.inventory.tempest.mag<g.mag/3?1.2:1);
  }
  return power;
}
export const forgeCosts=[550,1100,1750,2550,3600];
export const startingCredits=(hunt,map)=>map==='fortress'?2000:hunt?1800:750;
export const prices={spark:0,ripper:0,breaker:1100,ranger:1650,volt:2250,tempest:3100,ember:3800,frost:4400,pulse:1450,echo:2050,nova:3350,halo:5100,ammo:85};
export const colors=['#58E9FF','#FFE26A','#B0F56B','#EEA3FF','#A2B6FF'];
export const drops={
  surge:{name:'Overdrive',color:'#ffa04e',desc:'Double damage',icon:'×2',duration:20},
  freeze:{name:'Deep freeze',color:'#7be6ff',desc:'Slows the horde',icon:'❄',duration:9},
  ammo:{name:'Full supply',color:'#ecdc8d',desc:'Ammo refilled',icon:'▰'},
  heal:{name:'Second wind',color:'#72ffaf',desc:'Squad healed',icon:'✚'}
};
// A second pickup buys more combat time for the squad. Keep the strength
// constant so two nearby drops cannot multiply a boss hit indefinitely.
export function extendBoost(buffs,kind,seconds=drops[kind].duration){
  buffs[kind]=Math.min(3*drops[kind].duration,buffs[kind]+seconds);
}
// Apply once, after the permanent rating and any target-specific bonuses.
export function boostedDamage(power,buffs){
  return buffs?.surge>0?power*2:power;
}
export const dist=(a,b)=>{const x=a.x-b.x,z=a.z-b.z;return Math.sqrt(x*x+z*z)};
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const storey=3.8;
export const inside=(a,b)=>a.x>=b.x0&&a.x<=b.x1&&a.z>=b.z0&&a.z<=b.z1;
export const blisterRadius=9;
export const sameLevel=(a,b)=>Math.abs((a.floor||0)-(b.floor||0))<1.1;
// A walker crossing the suspended galleries still belongs to the upper
// level. Ground traffic directly below keeps its own route and collision.
export const bridgeAt=(p,a)=>p.floor===storey&&a.bridges?.find(b=>inside(p,b));
export function houseAt(p,solid){
  if(p.floor<0||p.floor>=roofHeight)return;
  const home=solid.houses?.find(h=>inside(p,h));
  if(home)return home;
  const span=bridgeAt(p,solid);
  if(span)return solid.houses.find(h=>h.index===span.ends[+(p.z>span.z)]);
}
export function linkedRooms(h,a){
  const span=h&&a.bridges?.find(b=>b.ends.includes(h.index));
  return span?a.houses.filter(q=>span.ends.includes(q.index)):[h];
}
export function layer(a,solid){
  if(!solid.ground)return solid;
  if(!a.floor)return solid.ground;
  if(a.floor>roofHeight)return solid.rooftop.filter(b=>!b.climb||platformHeight(b,a)>a.floor+.02);
  if(a.floor===roofHeight)return solid.rooftop;
  if(a.floor<0)return a.floor < -depth/2?solid.below:solid.ground;
  // A seat or crate may straddle an open doorway. On its exact walking
  // surface the deck, not the house footprint, determines clearance.
  if(solid.decks.has(a.floor)&&solid.platforms.some(b=>b.h===a.floor&&toBox(a,b)<R))return solid.decks.get(a.floor);
  const h=houseAt(a,solid);
  if(h)return a.floor>storey/2?solid.upper:solid.ground;
  return solid.decks.get(a.floor)||solid.ground;
}

// Axis sweeps change only one coordinate at a time. Even if resolving
// penetration pushes the actor a long way, the perpendicular coordinate
// remains fixed. Index that axis and keep every candidate in map order.
const wallStrips=new WeakMap();
// Two-metre bands cover the playable district and entrance approaches.
// A small tolerance covers tangencies at the one-metre query limit.
const band=x=>Math.floor(x*.5)+32;
const pad=1.001;
function indexWalls(walls){
  if(walls.length<48)return;
  const x=Array.from({length:64},()=>[]),z=x.map(()=>[]);
  // Copy only the numeric bounds. The original pieces include many
  // unrelated layouts. Each rebuilt layer gets fresh, immutable strips.
  for(const {x:cx,z:cz,x0,x1,z0,z1} of walls){
    const b={x:cx,z:cz,x0,x1,z0,z1};
    for(let i=Math.max(0,band(x0-pad));i<=Math.min(63,band(x1+pad));i++)x[i].push(b);
    for(let i=Math.max(0,band(z0-pad));i<=Math.min(63,band(z1+pad));i++)z[i].push(b);
  }
  wallStrips.set(walls,{x,z});
}
const outdoorPlatforms=new Set(['container','market','bench','sofa','counter','pump','tank']);
export function layers(all,houses,climbs,ramps,survey={}){
  all.roofs=survey.roofs||[];all.ladders=survey.ladders||[];all.rooftop=survey.rooftop||[];
  all.ramps=ramps;
  all.below=all.filter(b=>b.bottom===-depth);
  all.climbs=climbs;
  all.vaults=all.filter(b=>b.kind==='sill'||b.kind==='stairrail'||b.kind==='barricade'&&!b.openInitially&&!b.glass);

  all.ground=all.filter(b=>!b.bottom);
  all.upper=all.filter(b=>b.bottom===storey);
  indexWalls(all.ground);indexWalls(all.below);indexWalls(all.upper);
  // Keep the door lintels solid for someone crossing a low annex roof.
  all.outside=all.ground.concat(all.filter(b=>b.kind==='lintel'&&b.bottom>2&&b.bottom<storey&&b.wing==null));
  all.houses=houses;all.bridges=survey.bridges||[];
  // Double stacks can be reached from a lower deck or a rooftop leap.
  // Keep the original street-accessible set for the level generator.
  all.wings=houses.flatMap(h=>h.wings||[]);
  all.platforms=climbs.concat(all.wings,all.ground.filter(b=>b.kind==='set'&&outdoorPlatforms.has(b.detail)));
  for(const b of all.platforms)b.climb=true;
  all.decks=new Map();
  for(const b of all.platforms)if(!all.decks.has(b.h)){
    all.decks.set(b.h,all.ground.filter(o=>!o.climb||o.h>b.h+.01));
  }
  return all;
}
function elevation(p,solid){
  if(p.floor<=0||!p.floor){
    for(const r of solid.ramps)if(inside(p,r)){
      return -depth*(r.dir>0?r.z1-p.z:p.z-r.z0)/(r.z1-r.z0);
    }
    if(p.floor<0)return p.floor < -depth/2?-depth:0;
  }
  if(p.floor>=roofHeight)return solid.roofs.some(b=>inside(p,b))?roofHeight:0;
  const houses=solid.houses;
  for(const h of houses)if(inside(p,h)){
    const a=h.stair;
    if(inside(p,a))return storey*(a.dir>0?p.z-a.z0:a.z1-p.z)/(a.z1-a.z0);
    return p.floor>storey/2?storey:0;
  }
  return bridgeAt(p,solid)?storey:0;
}
export function slide(p,dx,dz,r=R,solid=pierSolids){
  const walls=layer(p,solid),bands=r<=1?wallStrips.get(walls):null;
  p.x=clamp(p.x+dx,-LIMIT,LIMIT);
  const row=bands?.z[band(p.z)]||walls;
  for(const b of row)if(p.z>b.z0-r&&p.z<b.z1+r&&p.x>b.x0-r&&p.x<b.x1+r)p.x=p.x<b.x?b.x0-r:b.x1+r;
  p.z=clamp(p.z+dz,-LIMIT,LIMIT);
  const column=bands?.x[band(p.x)]||walls;
  for(const b of column)if(p.x>b.x0-r&&p.x<b.x1+r&&p.z>b.z0-r&&p.z<b.z1+r)p.z=p.z<b.z?b.z0-r:b.z1+r;
  if(solid.houses)p.floor=elevation(p,solid);
}
// Reserve the slab and the standing camera's full clearance.
const stairHeadroom=storey-.2-1.82;
const stairDepth=(p,a)=>a.dir>0?p.z-a.z0:a.z1-p.z;
// A survivor slides around corners with a circular footprint. The horde
// retains a conservative rectangular sweep matching the navigation graph.
function walk(p,dx,dz,solid){
  const oldFloor=p.floor||0,feet=oldFloor+p.y;
  const indoors=oldFloor>0&&houseAt(p,solid);
  // A running jump down the stairs can outpace the fall. Treat the low
  // edge of the gallery as a wall only while the head is above its soffit.
  // Keep gravity and sideways movement live until the body can pass under.
  if(p.y>0&&feet>stairHeadroom&&indoors?.stair&&inside(p,indoors.stair)){
    const a=indoors.stair,room=Math.max(0,stairDepth(p,a)-R);
    if(dz*a.dir< -room)dz=-a.dir*room;
  }
  const high=feet>=roofHeight-.001;
  const slope=oldFloor>roofHeight&&!p.y&&solid.rooftop.find(b=>b.slope&&
    toBox(p,b)<R&&Math.abs(oldFloor-platformHeight(b,p))<.015);
  const walls=high?solid.rooftop:indoors||oldFloor<0?layer(p,solid):feet>1.8&&solid.outside||solid.ground||solid;
  p.x=clamp(p.x+dx,-LIMIT,LIMIT);p.z=clamp(p.z+dz,-LIMIT,LIMIT);
  for(let pass=0;pass<2;pass++){
    let any=false;
    for(const b of walls){
      if(p.x<=b.x0-R||p.z<=b.z0-R||p.x>=b.x1+R||p.z>=b.z1+R)continue;
      if(b.climb&&(b===slope||feet>=platformHeight(b,p)-.001))continue;
      const x=p.x-clamp(p.x,b.x0,b.x1),z=p.z-clamp(p.z,b.z0,b.z1),dd=x*x+z*z;
      if(dd>=R*R)continue;
      if(dd<1e-10){
        if(Math.abs(p.x-b.x)-b.w/2>Math.abs(p.z-b.z)-b.d/2)p.x=p.x<b.x?b.x0-R:b.x1+R;
        else p.z=p.z<b.z?b.z0-R:b.z1+R;
      }else{
        const push=R/Math.sqrt(dd)-1;
        p.x+=x*push;p.z+=z*push;
      }
      any=true;
    }
    if(!any)break;
  }
  if(!solid.houses)return;
  if(high){
    const roof=solid.roofs.find(o=>toBox(p,o)<R-.003);
    let top=roof?roofHeight:0;
    if(roof)for(const b of roof.cover){
      if(!b.climb||toBox(p,b)>=R-.003)continue;
      const h=platformHeight(b,p);
      if(b===slope||feet>=h-.001)top=Math.max(top,h);
    }
    p.floor=top;
    p.y=slope&&top>roofHeight&&toBox(p,slope)<R-.003?0:Math.max(0,feet-top);
    return;
  }
  if(oldFloor<0||oldFloor===0&&(!feet||solid.ramps.some(r=>inside(p,r)))){
    p.floor=elevation(p,solid);
    if(p.y>0)p.y=Math.max(0,feet-p.floor);
    return;
  }
  if(indoors||houseAt(p,solid)){
    // A raised outdoor surface must never select an interior's second floor.
    if(!indoors){p.y=feet;p.floor=0}
    p.floor=elevation(p,solid);
    if(p.y>0||!p.floor&&oldFloor===storey)p.y=Math.max(0,feet-p.floor);
    return;
  }
  // A step down preserves world height and horizontal momentum. Only catch
  // the next roof when the player actually lands on it.
  let top=0;
  if(feet>0)for(const b of solid.platforms){
    if(b.h>top&&feet>=b.h-.001&&toBox(p,b)<R-.003)top=b.h;
  }
  p.floor=top;
  p.y=Math.max(0,feet-top);
}

// A stair vault clears the near rail, then drops down the open well to
// the foot of the stairs. Never jump out through a side wall or the slab.
const stairLift=1.35,stairFall=Math.sqrt((storey+stairLift)/8);
function stairVault(p,dx,dz,rail,solid){
  if(p.floor!==storey||toBox(p,rail)>1.45)return;
  const h=solid.houses.find(o=>o.index===rail.house);
  if(!h?.stair||!inside(p,h)||inside(p,h.stair))return;
  const a=h.stair,dir=a.dir,side=rail.w<rail.d;
  const center=(a.x0+a.x1)*.5,low=dir>0?a.z0:a.z1;
  const inward=side?Math.sign(center-rail.x):dir;
  if((side?dx:dz)*inward<.4||(side?rail.x-p.x:rail.z-p.z)*inward<=0)return;
  const hit=intersect(p.x,p.z,dx,dz,rail,.008);
  if(hit>1.62)return;
  const midX=clamp(p.x+dx*(hit+.8),a.x0+.54,a.x1-.54);
  const midZ=low+dir*clamp((p.z+dz*hit-low)*dir-.85,1.6,a.z1-a.z0-.6);
  const tx=center,tz=low-dir*.1;
  if(solid.upper.some(o=>o!==rail&&intersect(p.x,p.z,midX-p.x,midZ-p.z,o,R-.015)<=1)||
     solid.ground.some(o=>intersect(midX,midZ,tx-midX,tz-midZ,o,R+.02)<=1))return;
  const rise=clamp(.26+Math.hypot(midX-p.x,midZ-p.z)*.064,.32,.465);
  return {stair:true,house:h.index,x:p.x,z:p.z,y:p.y||0,midX,midZ,tx,tz,t:0,len:rise+stairFall};
}
function stairStep(p,v,t){
  const rise=v.len-stairFall;
  if(t<rise){
    // Lift the feet before carrying the player across the rail.
    const u=t/rise,w=clamp((u-.32)/.68,0,1),k=w*w*(3-2*w);
    p.x=v.x+(v.midX-v.x)*k;p.z=v.z+(v.midZ-v.z)*k;
    p.floor=storey;p.y=v.y+(stairLift-v.y)*(1-(1-u)**4);
  }else{
    // Stay inside the opening until the head has cleared the upper floor.
    const q=(t-rise)/stairFall,k=q*(1-(1-q)*1.6/Math.abs(v.midZ-v.tz));
    p.x=v.midX+(v.tx-v.midX)*k;p.z=v.midZ+(v.tz-v.midZ)*k;
    p.floor=0;p.y=(storey+stairLift)*(1-q*q);p.vy=-16*(t-rise);
  }
}
// Every playable sill has a stable ID in the shared map survey.
export const windowKey=q=>Math.round(q.x*1000)+','+Math.round(q.z*1000);
// Both client prediction and host simulation commit to the same short vault.
// For sills and repairable boards, check the clear
// width, the departure segment and the street-side landing before takeoff.
export function vaultPlan(p,dx,dz,solid){
  if(p.vault||p.y>1.42||p.vy< -2.8||!solid.vaults)return;
  for(const b of solid.vaults){
    if(b.kind==='stairrail'){
      const hop=stairVault(p,dx,dz,b,solid);
      if(hop)return hop;
      continue;
    }
    const window=b.kind==='sill';
    const inbound=window&&p.floor>=2.5&&p.floor<storey&&b.bottom===storey&&
      solid.wings.some(w=>w.house===b.house&&Math.abs(p.floor-w.h)<.01&&toBox(p,w)<R);
    if(!inbound&&Math.abs((p.floor||0)-(b.bottom||0))>.01)continue;
    const alongX=b.w<b.d,offset=alongX?b.x-p.x:b.z-p.z;
    const sign=Math.sign(offset),extent=(alongX?b.w:b.d)*.5;
    if(Math.abs(offset)>extent+1.45||sign*(alongX?dx:dz)<.32)continue;
    if(window&&solid.windowBoards?.some(w=>w.hp>0&&w.key===windowKey(b)))continue;
    const lateral=alongX?p.z:p.x;
    const aim=clamp(lateral,(alongX?b.z0:b.x0)+.45,(alongX?b.z1:b.x1)-.45);
    if(Math.abs(aim-lateral)>.24)continue;
    for(const reach of [1.08,.66,.4]){
      const tx=alongX?b.x+sign*(extent+reach):aim,tz=alongX?aim:b.z+sign*(extent+reach);
      if(Math.max(Math.abs(tx),Math.abs(tz))>LIMIT)continue;
      const landing={x:tx,z:tz};
      if(inbound){
        const house=solid.houses.find(h=>h.index===b.house&&inside(landing,h));
        if(!house||toBox(landing,house.stair)<R+.06)continue;
        if(solid.upper.some(o=>o!==b&&(toBox(landing,o)<R+.02||
          intersect(p.x,p.z,tx-p.x,tz-p.z,o,R-.06)<1)))continue;
        return {climb:'window',house:b.house,x:p.x,z:p.z,y:p.y,tx,tz,top:storey,t:0,len:.49};
      }
      if((solid.ground||solid).some(o=>o!==b&&!(o.wing!=null&&window)&&toBox(landing,o)<R+.02))continue;
      if(layer(p,solid).some(o=>o!==b&&intersect(p.x,p.z,tx-p.x,tz-p.z,o,R-.06)<1))continue;
      // A running approach already has forward momentum at takeoff.
      const length=dist(p,landing),len=clamp(length/6.8,.31,.49);
      const entry=clamp(((p.vx||0)*(tx-p.x)+(p.vz||0)*(tz-p.z))*len/(length*length),0,.9);
      return {window,x:p.x,z:p.z,y:p.y,tx,tz,t:0,len,entry};
    }
  }
}
// Aim along the movement direction. Reject the climb if another obstacle
// stands between the player and the grip or blocks the landing.
export function climbPlan(p,dx,dz,solid){
  if(!solid.climbs||p.floor<0||p.vault||p.vy< -4.6||houseAt(p,solid))return;
  const n=Math.hypot(dx,dz);
  if(n<.01)return;
  dx/=n;dz/=n;
  const base=p.floor||0,feet=base+p.y,high=feet>=roofHeight-.001;
  const walls=high?solid.rooftop:solid.ground;
  let nearest=1.48,result;
  for(const b of high?solid.rooftop:solid.platforms||solid.climbs){
    // A jump clears a parapet in one arc. No forced stop on its thin lip.
    if(!b.climb||b.kind==='parapet'||toBox(p,b)>nearest)continue;
    const reach=intersect(p.x,p.z,dx,dz,b,.07);
    if(reach>nearest)continue;
    const ix=Math.min(.72,b.w*.5),iz=Math.min(.72,b.d*.5);
    const tx=clamp(p.x+dx*reach,b.x0+ix,b.x1-ix);
    const tz=clamp(p.z+dz*reach,b.z0+iz,b.z1-iz);
    const landing={x:tx,z:tz},top=platformHeight(b,landing);
    if(top<=feet+.02||top-feet>(high?3.3:2.95))continue;
    if(high&&b.slope&&base>roofHeight&&toBox(p,b)<R)continue;
    if(b.kind==='wing'&&inside(p,b))continue;
    if(walls.some(o=>o!==b&&!(b.kind==='wing'&&b.house===o.house&&b.wing===o.wing)&&!(o.climb&&platformHeight(o,p)<=feet+.015)&&(
      toBox(landing,o)<R+.02||intersect(p.x,p.z,tx-p.x,tz-p.z,o,R-.04)<1)))continue;
    nearest=reach;
    result={climb:b.slope?'ridge':b.detail||b.kind,house:b.house,x:p.x,z:p.z,y:p.y,tx,tz,top,t:0,
      len:clamp(.21+(top-feet)*.141+reach*.057,.3,.70)};
  }
  return result;
}
export function traversalPlan(p,dx,dz,solid){
  return ladderPlan(p,dx,dz,solid)||vaultPlan(p,dx,dz,solid)||climbPlan(p,dx,dz,solid);
}
function vaultStep(p,dt,dx,dz,speed){
  const v=p.vault,t=Math.min(v.len,v.t+dt),u=t/v.len;
  p.vx=p.vz=p.speed=p.vy=0;
  if(v.lift){
    ride(p,v,t);
    if(t<v.len){p.vault={...v,t};return}
  }else if(v.stair){
    stairStep(p,v,t);
    if(t<v.len){p.vault={...v,t};return}
    p.x=v.tx;p.z=v.tz;p.floor=p.y=p.vy=0;
  }else if(v.climb==='ladder'){
    ladderStep(p,v,u);
    if(t<v.len){p.vault={...v,t};return}
    p.floor=v.top??roofHeight;p.y=0;
  }else if(v.climb){
    // Close the gap, pull up along the face, then move onto the deck.
    const ease=x=>x*x*(3-2*x);
    const inlet=v.climb==='window';
    const approach=inlet?0:clamp((Math.hypot(v.tx-v.x,v.tz-v.z)-1.06)/2.3,0,.49);
    const k=approach*ease(Math.min(1,u/.52))+(1-approach)*ease(clamp((u-.46)/.54,0,1));
    p.x=v.x+(v.tx-v.x)*k;p.z=v.z+(v.tz-v.z)*k;
    p.y=v.y+(v.top-p.floor-v.y)*ease(Math.min(1,u/(inlet?.48:.84)))+
      (inlet?1.01:.14)*Math.sin(Math.PI*u);
    if(t<v.len){p.vault={...v,t};return}
    p.floor=v.top;p.y=0;
  }else{
    // Blend the approach speed through the sill and release into gravity.
    const k=u*(u*(2-u)+(v.entry||0)*(1-u)*(1-u));
    p.x=v.x+(v.tx-v.x)*k;p.z=v.z+(v.tz-v.z)*k;
    const peak=v.window?1.14:1.36;
    p.y=v.y+(peak-v.y)*Math.sin(u*1.77);
    p.speed=5.2;
    if(t<v.len){p.vault={...v,t};return}
    p.y+=p.floor||0;p.floor=0;p.vy=-1.4;
  }
  p.vault=null;
  // Carry a held direction into the next stride. Releasing the keys still
  // leaves both feet on the narrowest landing.
  const exit=p.hp>0?speed*(v.climb?.48:.88):0;
  p.vx=dx*exit;p.vz=dz*exit;p.speed=Math.hypot(p.vx,p.vz);
}
// Integrate through the instant the target velocity is reached. Rendering
// a partial tick follows the same curve as the 40 Hz host simulation.
function stride(p,dx,dz,speed,boost,solid,dt){
  const vx=p.vx||0,vz=p.vz||0;
  const ax=dx*speed-vx,az=dz*speed-vz;
  const changing=vx*ax+vz*az<0;
  // Brisk ground braking, a longer run-up and limited steering in the air.
  // Releasing movement at the lip no longer kills the rest of the jump.
  const rate=p.y>0?(dx||dz?15.6:1.9):changing?103:speed>6.5*boost?56:68;
  const time=Math.hypot(ax,az)/(rate*boost);
  const fraction=time<=dt?1:dt/time;
  const average=time<=dt?1-time/(2*dt):fraction*.5;
  const sx=(vx+ax*average)*dt,sz=(vz+az*average)*dt;
  const x=p.x,z=p.z;
  walk(p,sx,sz,solid);
  p.vx=vx+ax*fraction;p.vz=vz+az*fraction;
  // Remove only the velocity into a wall. Keep the tangential component so
  // brushing a door frame will not kill a run or store a burst of speed.
  const nx=p.x-x-sx,nz=p.z-z-sz,d2=nx*nx+nz*nz;
  if(d2>1e-12){
    const inward=Math.min(0,(nx*p.vx+nz*p.vz)/d2);
    p.vx-=nx*inward;p.vz-=nz*inward;
  }
  p.speed=Math.hypot(p.vx,p.vz);
}
export function displace(p,dx,dz,solid){
  if(!p.vault&&p.hp>0)walk(p,dx,dz,solid);
}
export function move(p,i,solid=pierSolids,dt=DT){
  // A confirmed hold owns the entire trajectory, including any lift.
  // Prediction must wait for the server to confirm escape or rescue.
  if(p.held&&p.hp>0)return;
  if(dt<=0||p.hp<=0&&!p.vault&&!p.y)return;
  const s=Math.sin(i.yaw),c=Math.cos(i.yaw),n=Math.hypot(i.f,i.r);
  const dx=(i.r*c-i.f*s)/Math.max(1,n),dz=(-i.f*c-i.r*s)/Math.max(1,n);
  const boost=1+(speedBoost[p.mobility]??0);
  const low=i.crouch&&!p.vault&&p.hp>0;
  p.crouch=clamp((p.crouch||0)+(low?1:-1)*dt/.17,0,1);
  const pace=low?(i.aim?1.88:2.42):i.sprint&&!i.aim&&!i.fire?7.45:i.aim?3.25:5.15;
  const speed=pace*boost;
  // A tap just before landing is spent once on the next supported step.
  p.queuedJump=i.jump?.11:Math.max(0,(p.queuedJump||0)-dt);
  const jump=i.jump||p.queuedJump>0&&!p.y;
  // A forward stride into the rungs starts an ascent. Passing the ladder
  // sideways, backing up and walking over a hatch remain ordinary steps.
  if(!jump&&!p.vault&&p.hp>0&&!p.y&&i.f>0&&p.floor!==roofHeight){
    p.vault=ladderPlan(p,dx,dz,solid,true)||null;
  }
  if(!p.vault&&(jump||p.y>0&&p.vy> -4.6)){
    // Honor the on-screen prompt when Space is pressed while strafing.
    // A deliberate backwards jump should still move away from the ledge.
    p.vault=(n&&traversalPlan(p,dx,dz,solid))||
      (jump&&i.f>=0&&traversalPlan(p,-s,-c,solid))||
      // A running leap can reach a window after the key is released.
      (!n&&p.y>0&&p.speed>3&&vaultPlan(p,p.vx/p.speed,p.vz/p.speed,solid))||null;
  }
  if(p.vault){p.queuedJump=p.ledge=0;vaultStep(p,dt,dx,dz,speed);return}
  const standing=p.y===0;
  stride(p,dx,dz,speed,boost,solid,dt);
  // Accept Space on the last step and briefly after walking off a roof.
  // Spend that grace once to avoid giving a second jump in the air.
  p.ledge=standing&&p.y>0?.09:Math.max(0,(p.ledge||0)-dt);
  if(jump&&(standing||p.ledge>0)){
    p.vy=6.45;p.queuedJump=p.ledge=0;
  }
  const rising=p.vy>0;
  p.y=Math.max(0,p.y+(p.vy-8*dt)*dt);p.vy=p.y?p.vy-16*dt:0;
  // A jump from a lower tread may still be rising after it clears the
  // edge. Stop the ascent against the underside, without losing the run.
  if(rising&&p.floor<stairHeadroom&&p.floor+p.y>stairHeadroom){
    const a=houseAt(p,solid)?.stair;
    if(a&&(!inside(p,a)||stairDepth(p,a)<R-1e-6)){
      p.y=stairHeadroom-p.floor;p.vy=0;
    }
  }
  // A low annex has .16 m of roof and needs 1.82 m of standing
  // clearance, including the camera's step and landing motion.
  if(!p.floor&&p.y>0&&solid.wings){
    const wing=solid.wings.find(w=>inside(p,w));
    if(wing&&p.y>wing.h-1.98){
      p.y=wing.h-1.98;p.vy=Math.min(0,p.vy);
    }
  }
}
// Parametric segment against an expanded rectangle. Used for line of sight and collision.
export function intersect(x,z,dx,dz,b,r=0){
  const u=1/(dx||1e-10),v=1/(dz||1e-10);
  const a=(b.x0-r-x)*u,c=(b.x1+r-x)*u,d=(b.z0-r-z)*v,e=(b.z1+r-z)*v;
  const start=Math.max(0,Math.min(a,c),Math.min(d,e)), end=Math.min(Math.max(a,c),Math.max(d,e));
  return end>=start?start:Infinity;
}
export function clear(a,b,r=.34,solid=pierSolids){
  let walls=layer(a,solid);
  const bands=wallStrips.get(walls),dx=b.x-a.x,dz=b.z-a.z;
  // All cells include one metre of padding. Short clearances fit inside
  // a row or column even when the endpoints straddle a cell boundary.
  if(bands){
    if(Math.abs(dx)*.5+r<=1)walls=bands.x[band(a.x+.5*dx)]||walls;
    else if(Math.abs(dz)*.5+r<=1)walls=bands.z[band(a.z+.5*dz)]||walls;
  }
  for(const o of walls)if(intersect(a.x,a.z,dx,dz,o,r)<1)return false;
  return true;
}
export const toBox=(p,b)=>Math.hypot(p.x-clamp(p.x,b.x0,b.x1),p.z-clamp(p.z,b.z0,b.z1));
function arena(id,name){
  const layout=blueprint(id),hall=layout.hall;
  const under=dig(id,layout),ramps=under.ramps;
  const {blocks,stations,pads,houses=[]}=layout;
  for(const st of stations)if(Object.hasOwn(prices,st.id))st.cost=prices[st.id];
  else if(st.id==='forge')st.cost=forgeCosts[0];
  const floors=under.tiles.map(t=>({...t,bottom:-.18,h:.18}));
  if(layout.lids)floors.push(...layout.lids);
  const climbs=blocks.filter(b=>
    b.kind==='bin'&&b.h<3||b.kind==='crate'&&b.h<2||b.kind==='drum'||
    b.kind==='switchgear'||b.kind==='pump'||b.kind==='van'||
    b.kind==='catch'&&(b.x===4.28||b.x===-25));
  for(const b of climbs)b.climb=true;
  for(const h of houses){
    for(const w of h.wings)floors.push({x0:w.x0,x1:w.x1,z0:w.z0,z1:w.z1,house:h.index,wing:w.wing,bottom:w.h-.16,h:.16});
    const a=h.stair,x=(a.x0+a.x1)/2;
    a.low={x,z:(a.dir===1?a.z0:a.z1)-a.dir*.88,floor:0};
    a.high={x,z:(a.dir===1?a.z1:a.z0)+a.dir*.88,floor:storey};
    const slab=(x0,x1,z0,z1)=>floors.push({x0,x1,z0,z1,house:h.index,h:.18,bottom:storey-.18});
    slab(h.x0,a.x0,h.z0,h.z1);slab(a.x1,h.x1,h.z0,h.z1);
    slab(a.x0,a.x1,h.z0,a.z0);slab(a.x0,a.x1,a.z1,h.z1);
    if(h.hatch){
      const cut=h.hatch;
      const tile=(x0,x1,z0,z1)=>floors.push({x0,x1,z0,z1,house:h.index,bottom:storey*2,h:.22});
      tile(h.x0,cut.x0,h.z0,h.z1);tile(cut.x1,h.x1,h.z0,h.z1);
      tile(cut.x0,cut.x1,h.z0,cut.z0);tile(cut.x0,cut.x1,cut.z1,h.z1);
    }else floors.push({...h,house:h.index,bottom:storey*2,h:.22});
  }
  const alarm=layout.alarm;
  Object.assign(alarm,{id:'alarm',cost:150});
  Object.assign(alarm.target,{attractor:true,floor:0});
  const bars=blocks.filter(b=>b.kind==='barricade');
  const machines=stations.filter(s=>s.id==='forge').map(({x,z})=>({kind:'machine',x,z,w:1.3,d:1.3,h:2.25,x0:x-.65,x1:x+.65,z0:z-.65,z1:z+.65}));
  machines.push({kind:'alarm',x:alarm.x,z:alarm.z,w:.66,d:.66,h:1.48,x0:alarm.x-.33,x1:alarm.x+.33,z0:alarm.z-.33,z1:alarm.z+.33});
  const fixed=[...blocks.filter(b=>b.kind!=='barricade'),...machines];
  for(const b of fixed)if(b.kind==='stairrail')b.walkOnly=true;
  const decks=survey(id,houses,fixed,stations);
  decks.bridges=layout.bridges||[];
  for(const link of decks.bridges)floors.push({...link,link,h:.18,bottom:storey-.18});
  floors.push(...decks.rooftop.flatMap(roofSlabs));
  layers(fixed,houses,climbs,ramps,decks);
  // Find the widest clear patch of each upper room, away from stairs.
  const lofts=houses.filter(h=>h.outer).map(h=>{
    let best=-1,site;
    for(let x=h.x0+2;x<h.x1-2;x++)for(let z=h.z0+2;z<h.z1-2;z++){
      const p={x,z,floor:storey,name:h.name};
      let r=toBox(p,h.stair);
      for(const b of fixed.upper)r=Math.min(r,toBox(p,b));
      if(r>best){site=p;best=r}
    }
    return site;
  });
  const bunkers=under.rooms.map(r=>({x:r.x,z:r.z,name:r.name,floor:-depth}));
  const [x,z]=layout.goal;
  const street={name:hall.name,x,z,floor:0};
  const side=bunkers.length?bunkers:fixed.wings.map(w=>({x:w.x,z:w.z,name:w.name,floor:0}));
  const sites=id==='fortress'?[street]:[lofts[2],side[0],lofts[1],street,side[1],lofts[0],side[side.length-1],lofts[3]];
  const {starts,mission,props,strips,breaches}=layout;
  return {...decks,id,name,hall,blocks,stations,pads,bars,fixed,houses,floors,alarm,climbs,under,ramps,sites,breaches,
    starts,mission,props,strips,streetFinds:layout.streetFinds,echo:layout.echo,surfaceFind:layout.surfaceFind};
}
export const arenas={town:arena('town','Old Town'),pier:arena('pier','Pier 13'),blackwater:arena('blackwater','Blackwater'),
  ashfield:arena('ashfield','Ashfield'),vesper:arena('vesper','The Vesper'),
  evergreen:arena('evergreen','Evergreen Ski Resort'),eden:arena('eden','Eden Botanical Gardens'),
  aquarium:arena('aquarium',siteMaps.aquarium.name),
  mesa:arena('mesa',siteMaps.mesa.name),
  abbey:arena('abbey',siteMaps.abbey.name)};
export const arenaFor=id=>Object.hasOwn(arenas,id)?arenas[id]:arenas.pier;
// The journal, weekly rotation and extraction surveys enumerate districts.
// Keep the endless arena addressable separately, and lazy on both hosts.
let keepArena;
Object.defineProperty(arenas,'fortress',{get:()=>keepArena??=arena('fortress','Blackpine Station')});
export function solids(a,hp,windowBoards=[]){
  const bars=a.bars.filter((b,i)=>!b.disabled&&(hp?.[i]??(b.openInitially?0:100))>0);
  const solid=layers(a.fixed.concat(bars),a.houses,a.climbs,a.ramps,a);
  // Walking, navigation and vaults use their own full-height layers.
  // 3D traces use this flat list plus arena.floors, including real steps.
  for(let i=solid.length-1;i>=0;i--)if(solid[i].walkOnly)solid.splice(i,1);
  if(a.id==='fortress')solid.windowBase=solid.length;
  syncWindowPanels(solid,windowBoards);
  return solid;
}
// The sill already blocks walking. Add narrow upper-storey panels to
// 3D traces only, so a missing board opens exactly that firing slit.
// Order is bottom, top, upper middle, lower middle (last removed first).
export const windowBands=[1.13,2.93,2.33,1.73];
export const windowInset=.23;
export function syncWindowPanels(solid,wires){
  solid.windowBoards=wires;
  if(solid.windowBase==null)return;
  const key=wires.map(w=>w.key+'@'+Math.ceil(w.hp/25)).join(';');
  if(key===solid.panelKey)return;
  solid.panelKey=key;
  solid.length=solid.windowBase;
  for(const w of wires){
    const x=w.x-windowInset*w.dx,z=w.z-windowInset*w.dz;
    const width=w.dx?.08:w.width,depth=w.dz?.08:w.width;
    for(let i=0;i<4&&w.hp>25*i;i++)solid.push({kind:'plank',x,z,w:width,d:depth,
      x0:x-width/2,x1:x+width/2,z0:z-depth/2,z1:z+depth/2,bottom:storey+windowBands[i]-.3,h:.6});
  }
}
// Compatibility exports for the portable editor. Matches read the selected arena.
export const blocks=arenas.pier.blocks,stations=arenas.pier.stations,starts=arenas.pier.starts;
const pierSolids=solids(arenas.pier);
export const slamRadius=7;
export const tiers=['','I','II','III','IV','V'];
export const armorCosts=[250,550,1050,1800],armorReduction=[0,.15,.28,.4,.5];
export const speedCosts=[300,700,1350],speedBoost=[0,.08,.16,.25];
// Each tier keeps every earlier benefit. The rating is relative to the
// original profile, even after returning a primary to the rack.
const tierPower=[1,1.4,1.8,2.3,3,4];
export const benefits=tierPower.slice(1).map((factor,i)=>factor+'× damage'+
  ['',' · larger magazine & faster reload',' · faster fire',' · double capacity',' · fastest reload'][i]);
const ratings={};
for(const [id,g] of Object.entries(guns)){
  ratings[id]=tiers.map((_,level)=>({...g,
    mag:Math.ceil(g.mag*(level>=4?2:level>=2?1.5:1)),
    stock:Math.ceil(g.stock*(level>=4?2:level>=2?1.5:1)),
    reload:g.reload*(level>=5?.52:level>=2?.68:1),
    // Never sell a faster cycle that rounds to the same 25 ms tick.
    delay:level>=3?Math.min(g.delay*.82,g.delay-DT):g.delay,
    power:Math.round(g.power*tierPower[level])
  }));
}
// Magazine changes redistribute a fixed supply. Switching back and forth
// cannot generate ammo or discard rounds. Cache each variant for prediction.
const magazines={
  quick:{size:.85,reload:.76},extended:{size:1.4,reload:1.15},
  ion:{size:.72,reload:1.12,power:1.2},
  surge:{size:.8,reload:1.18,delay:.8},dense:{size:1.75,reload:1.37,delay:1.1}
};
for(const mod of Object.values(magazines))mod.cache=new Map();
export function stats(clip){
  if(clip.id==='rocket')return guns.rocket;
  const base=ratings[clip.id][clip.level||0];
  if(!Object.hasOwn(magazines,clip.magType))return base;
  const mod=magazines[clip.magType],cache=mod.cache;
  if(!cache.has(base)){
    const mag=Math.round(base.mag*mod.size);
    // A cycle change must be perceptible after rounding to 25 ms ticks,
    // even for the fastest fully upgraded profiles.
    const delay=!mod.delay?base.delay:mod.delay<1?
      Math.max(DT,Math.min(base.delay-DT,base.delay*mod.delay)):
      Math.max(base.delay+DT,base.delay*mod.delay);
    cache.set(base,{...base,mag,stock:base.stock+base.mag-mag,
      power:Math.round((mod.power||1)*base.power),reload:base.reload*mod.reload,delay});
  }
  return cache.get(base);
}
export function nearRescue(p,players,solid){
  if(!p.hp||p.held||p.vault||p.y>=.8)return;
  let nearest,range=2.5;
  for(const q of players){
    if(!q.pinned||!q.hp||q.id===p.id||!sameLevel(p,q))continue;
    const d=dist(p,q);
    if(d<range&&clear(p,q,0,solid)){nearest=q;range=d}
  }
  return nearest;
}
// A single winch shaft passes through the right jamb. The inside and
// outside handwheels share a price, operator and physical coordinates.
export const crankOffset=2.34;
export function nearbyGate(p,a,hp){
  if(a.id!=='fortress'||!(p.hp>0)||p.floor||p.held||p.vault||p.post!=null||p.y>.12)return;
  const bar=a.bars.findIndex(b=>{
    if(!b.openInitially||b.disabled)return false;
    const side=(p.x-b.x)*b.dx+(p.z-b.z)*b.dz<0?-.33:.33;
    const wheel={x:b.x-b.dz*crankOffset+b.dx*side,z:b.z+b.dx*crankOffset+b.dz*side};
    return dist(p,wheel)<1.62&&clear(p,wheel,0,a.fixed);
  });
  if(bar>=0)return {id:'gate',bar,hp:hp?.[bar]||0};
}
export function gateOccupied(b,players,enemies){
  // Keep the entire moving deck clear. Also cover the threshold and
  // incoming landings so no player is trapped inside a new solid.
  const sweep={x0:b.x0+Math.min(0,b.dx*b.h),x1:b.x1+Math.max(0,b.dx*b.h),
    z0:b.z0+Math.min(0,b.dz*b.h),z1:b.z1+Math.max(0,b.dz*b.h)};
  const inWay=q=>sameLevel(q,b)&&(toBox(q,sweep)<R+.02||q.vault&&
    intersect(q.x,q.z,q.vault.tx-q.x,q.vault.tz-q.z,sweep,R)<=1);
  return players.some(inWay)||enemies.some(q=>q.hp!==0&&inWay(q));
}
export function nearby(p,players,a=arenas.pier,hp,solid=solids(a,hp)){
  const near=players.find(q=>q.id!==p.id&&q.hp<=0&&sameLevel(p,q)&&dist(q,p)<2.65&&clear(p,q,0,solid));
  if(near)return {id:'revive',target:near.id,name:near.name,cost:0};
  if(p.y>1.5||p.vault)return;
  if(a.id==='evergreen'){
    const chair=chairAt(p);
    if(chair)return chair;
  }
  if(sameLevel(p,a.alarm)&&dist(p,a.alarm)<2.2&&clear(p,a.alarm,0,layer(p,solid).filter(o=>o.kind!=='alarm')))return a.alarm;
  const st=a.stations.filter(q=>sameLevel(p,q)&&dist(p,q)<2.45&&clear(p,q,0,q.id==='forge'?layer(p,solid).filter(o=>o.x!==q.x||o.z!==q.z):solid)).sort((u,v)=>dist(p,u)-dist(p,v))[0];
  if(st){
    if(st.id==='forge'){
      const level=p.loadout.find(g=>g.id===p.gun).level||0;
      return {...st,level,cost:forgeCosts[level]??0};
    }
    if(p.loadout.some(g=>g.id===st.id))return {...st,id:'ammo',cost:prices.ammo};
    return p.inventory?.[st.id]||p.owned?.includes(st.id)?{...st,cost:0}:st;
  }
  if(Math.abs(p.floor)>1.25)return;
  if(a.id==='fortress')return nearbyGate(p,a,hp);
  const bar=a.bars.findIndex((b,j)=>!b.disabled&&!b.glass&&b.gate===undefined&&hp?.[j]<100&&toBox(p,b)<1.92&&clear(p,b,0,a.fixed));
  if(bar>=0)return {id:'repair',bar,hp:hp[bar],cost:0};
}
