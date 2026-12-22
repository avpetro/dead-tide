// Original landmark objectives. A client only presses its usual E button.
// Seat, location, timing, hits and rewards all come from the running Match.
import {clear,dist,stats} from 'tide/shared.js';
import {restoreAlly} from 'tide/field-actions.js';
import {breakHold} from 'tide/strains.js';
import {siteMaps} from 'tide/map-list.js';
import {rescueGoal,sitePrize,siteIndex,washFront,liveEdge,edges,travel,returnWindow,linkWindow,fenceTime,triangleTime,pealTime,pealRadius} from 'tide/site-rules.js';

const clock=t=>Math.round(t*1000)/1000;
function set(s,stage,time,seconds=0){
  s.stage=stage;s.at=clock(time);s.until=seconds?clock(time+seconds):0;
}
export function stageSite(g){
  const id=g.arena.id;
  if(!Object.hasOwn(siteMaps,id)||g.hunt)return false;
  g.op.status='site';
  g.op.site={stage:'ready',mask:0,at:clock(g.age),until:0,awarded:false};
  if(id==='abbey')g.op.site.carry=['',''];
  return true;
}
export function siteState(o){
  if(!o.site||o.status!=='site')return;
  const {stage,mask,at,until,awarded,from,backAt,carry}=o.site;
  return {stage,at,until,mask,awarded,from,backAt,carry:carry?.slice()};
}
export function rescueReady(g){
  return !!g.op?.site&&g.op.done>=rescueGoal&&!g.options.endless;
}
function award(g,s,text){
  if(s.awarded)return;
  s.awarded=true;g.op.done++;
  for(const p of g.players.values()){
    p.points+=sitePrize;
    for(const c of p.loadout.slice(0,2)){
      const limits=stats(c);
      c.stock=Math.min(limits.stock,c.stock+limits.mag);
    }
  }
  // The shortcut stays clear until rematch. Use the normal barricade pathway
  // so collision, prediction, debris and repair kits agree even after a fall.
  if(g.op.done===1){
    g.op.gates|=1;
    g.arena.bars.forEach((b,j)=>{if(b.gate===0&&g.bars[j])g.damageBar(j,1000)});
    text+=' · '+siteMaps[g.arena.id].route+' open';
  }
  text+=' · +$'+sitePrize+' & ammo each';
  if(rescueReady(g))text+=' · extract after this wave';
  g.op.events.push({wave:g.wave,at:Math.floor(g.age),text});
  if(g.op.events.length>12)g.op.events.shift();
  g.emit('dispatch',{text});
}
function expire(g,s){
  if(!s.until||g.age<s.until-1e-6)return;
  if(s.awarded){set(s,'done',g.age);return}
  s.mask=0;
  if(s.stage==='recharge')set(s,'ready',g.age);
  else set(s,'recharge',g.age,6);
}
function cue(g,p,i,kind){
  g.emit('site',{id:p.id,node:i,kind});
}
function pump(g,p,s,i){
  if(s.stage==='ready'){
    set(s,'sweep',g.age,returnWindow);
    s.mask=1<<i;s.from=i;s.owner=p.id;
    cue(g,p,i,'wash');
  }else if(s.stage==='sweep'&&i!==s.from){
    s.stage='backwash';s.mask=3;s.returner=p.id;
    s.backAt=clock(Math.max(g.age,s.at+travel));
    s.until=clock(s.backAt+travel);
    award(g,s,'Backwash armed');
  }
}
function pylon(g,p,s,i){
  const bit=1<<i;
  if(s.mask&bit)return;
  s.mask|=bit;s.owner=p.id;
  if(s.stage==='ready'){
    set(s,'prime',g.age,linkWindow);
    cue(g,p,i,'prime');
  }else if(s.stage==='prime'){
    set(s,'fence',g.age,fenceTime);s.tick=g.age;
    cue(g,p,i,'link');
  }else if(s.stage==='fence'){
    set(s,'triangle',g.age,triangleTime);
    cue(g,p,i,'triangle');
    award(g,s,'Circuit closed');
  }
}
export function returnEmbers(g,id){
  const s=g.op?.site;
  if(!s?.carry?.includes(id))return;
  s.carry=s.carry.map(owner=>owner===id?'':owner);
  g.emit('dispatch',{text:'Dropped embers returned to their braziers'});
}
function ember(g,p,s,i){
  if(i<2){
    if(s.carry[i]||(s.mask&(1<<i)))return;
    s.carry[i]=p.id;
    cue(g,p,i,'ember');
    return;
  }
  if(!s.carry.includes(p.id))return;
  for(let j=0;j<2;j++)if(s.carry[j]===p.id){s.mask|=1<<j;s.carry[j]=''}
  if(s.mask!==3){cue(g,p,i,'deposit');return}
  set(s,'peal',g.age,pealTime);
  for(const q of g.players.values()){
    if(q.held)breakHold(g,q);
    if(q.hp<=0)restoreAlly(g,p,q,65,'bell');
    else q.hp=Math.min(100,q.hp+40);
  }
  const bell=g.arena.mission.nodes[2];
  for(const e of g.foes)if(onGround(e)&&dist(e,bell)<=pealRadius)stun(e,g.age,4);
  cue(g,p,i,'peal');
  award(g,s,'Bell rung');
}
export function useSite(g,p){
  const s=g.op?.site;
  if(!s||g.extracting||g.paused||g.shopping||g.op.status!=='site'||g.players.get(p.id)!==p)return false;
  const id=g.arena.id,i=siteIndex(p,id,g.arena.mission,g.solid);
  if(i<0)return false;
  if(g.phase!=='wave')return true;
  expire(g,s);
  if(s.awarded||s.stage==='recharge')return true;
  if(id==='aquarium')pump(g,p,s,i);
  else if(id==='mesa')pylon(g,p,s,i);
  else ember(g,p,s,i);
  return true;
}
function onGround(e){
  return e.hp>0&&!e.rise&&!e.gate&&!e.crossing&&Math.abs(e.floor||0)<.8&&(e.air||0)<1.8;
}
function stun(e,age,seconds){
  // Leave boss attacks, holds, airborne enemies and climbing paths intact.
  // The existing block/chill timers also drive motion in the guest renderer.
  if(e.kind==='warden')return;
  e.chillUntil=Math.max(e.chillUntil||0,age+seconds);
  e.blockedUntil=Math.max(e.blockedUntil||0,age+seconds);
  if(e.spit)e.spit.interrupted=true;
}
function wash(g,s){
  const {mission:m}=g.arena;
  const front=washFront(m,s,clock(g.age));
  if(!front)return;
  const owner=g.players.get(front.back?s.returner:s.owner)||g.players.get(g.host);
  if(!owner)return;
  if(front.back&&!s.returnCue){s.returnCue=true;cue(g,owner,s.from^1,'backwash')}
  for(const e of g.foes){
    if(e.washedAt===front.at||Math.abs(e.x-m.tunnel.x)>m.tunnel.half||
       Math.abs(e.z-front.z)>1.02||!onGround(e))continue;
    e.washedAt=front.at;
    g.damage(owner,e,front.back?175:85,false,true,'backwash');
    if(e.hp<=0||e.kind==='warden'||e.act)continue;
    const to={x:e.x,z:e.z+(front.back?1.6:.85)*front.dir,floor:e.floor};
    if(clear(e,to,.38,g.solid))e.z=to.z;
    e.repath=0;stun(e,g.age,front.back?2:1.15);
  }
}
function nearLine(e,a,b){
  const x=b.x-a.x,z=b.z-a.z,xx=e.x-a.x,zz=e.z-a.z;
  const k=Math.max(0,Math.min(1,(xx*x+zz*z)/(x*x+z*z)));
  return (xx-x*k)**2+(zz-z*k)**2<=.86**2;
}
function shock(g,s){
  if(g.age+1e-6<s.tick)return;
  s.tick=g.age+.075;
  const owner=g.players.get(s.owner)||g.players.get(g.host);
  if(!owner)return;
  const tips=g.arena.mission.tips;
  for(const [i,j] of edges){
    if(!liveEdge(s,i,j))continue;
    for(const e of g.foes){
      if(!onGround(e)||g.age<e.arcAt||!nearLine(e,tips[i],tips[j]))continue;
      // Shared across wires, so a target at a junction is hit only once.
      e.arcAt=g.age+1.7;
      g.damage(owner,e,s.stage==='triangle'?125:80,false,true,'circuit');
      if(e.hp>0)stun(e,g.age,.54);
    }
  }
}
export function tickSite(g){
  const s=g.op.site;
  if(g.phase!=='wave')return;
  expire(g,s);
  if(s.stage==='sweep'||s.stage==='backwash')wash(g,s);
  if(s.stage==='fence'||s.stage==='triangle')shock(g,s);
  if(s.carry)for(const id of s.carry)if(id&&!g.players.get(id)?.hp)returnEmbers(g,id);
}
