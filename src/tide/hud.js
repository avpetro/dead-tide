import {bindings,keyHints,keyLabel} from 'tide/bindings.js';
import {showHit,resetHurt,updateHurt} from 'tide/hurt.js';
import {breakClock} from 'tide/schedule.js';
import {moatDepth} from 'tide/moat.js';
import {bridgeHint} from 'tide/drawbridges.js';
import {damageText,upgradeText,forgedText,boostText} from 'tide/power-readout.js';
import {impactFeedback} from 'tide/impact.js';
import {keepHint} from 'tide/keep-ui.js';
import {tapeHint,playTape} from 'tide/tapes-sound.js';
import {defenseHint} from 'tide/defense-ui.js';
import {canMendCore} from 'tide/stronghold.js';
import {posts,nearPost,boarded,postPresent} from 'tide/holdouts.js';
import {recovery} from 'tide/spectator.js';
import {availableObjectives} from 'tide/operations.js';
import {siteColor,siteHint} from 'tide/site-ui.js';
import {storeFor,atStore} from 'tide/stores.js';
import {supplyWaypoint} from 'tide/station-guide.js';
import {district} from 'tide/ruins.js';
import {roofHeight} from 'tide/roofs.js';
import {nearbyWindow,windowQuote,plankCount} from 'tide/climbers.js';
import {supplies} from 'tide/stock.js';
import {devices,perks} from 'tide/loadouts.js';
import {fieldKits,windfalls,gifts,kitLeft,waveFor,recallCost} from 'tide/field-kits.js';
import {entries,inspectable,countFound} from 'tide/trail.js';
import {squadMap} from 'tide/squad-map.js';
import {parts} from 'tide/attachments.js';
import {arenaFor,colors,drops,dist,nearby,nearRescue,guns,clamp,stats,tiers,benefits,slamRadius,blisterRadius,clear,toBox,armorReduction,speedBoost,inside,houseAt,bridgeAt,linkedRooms,sameLevel,traversalPlan,forgeCosts} from 'tide/shared.js';
import {sound,setEnvironment,warnWave} from 'tide/audio.js';
const $=id=>document.getElementById(id),cache=new Map;
let revision;
function set(i,v){
  if(revision!==bindings.revision){revision=bindings.revision;cache.clear()}
  if(cache.get(i)===v)return;
  cache.set(i,v);$(i).innerHTML=typeof v==='string'&&v.includes('<kbd>')?keyHints(v):v
}
const bossName=id=>id==='brood'?'Broodmother':id==='maw'?'The Maw':'The Breaker';
const pigment={quill:'#e9a3ff',canker:'#c7ff42',reel:'#98ecff',blister:'#ffd246',skitter:'#ff8671',wretch:'#e5bae8'};
const dots=$('map').getContext('2d'),tau=2*Math.PI;
let rumbleCycle=-1,noticeUntil=0,bannerUntil=0,step=0;
let reloadKey=null,reloadFill=0,heel=1;
[...$('cross').querySelectorAll('i')].forEach((el,i)=>el.style.setProperty('--a',i*90+'deg'));
function radar(p,s,yaw,locate){
  const arena=district(s.map,s.ruins);
  const c=dots,{fixed,stations,bars,houses,alarm,under,ramps,ladders,roofs}=arena,below=p.floor<-.1;
  c.clearRect(0,0,360,360);c.save();c.translate(180,180);c.scale(5.35,5.35);c.rotate(yaw);
  const ox=p.x,oz=p.z;c.translate(-ox,-oz);
  c.fillStyle='#354f55a1';
  if(below){
    c.fillStyle='#67828cb5';
    for(const b of under.tiles)c.fillRect(b.x0,b.z0,b.w,b.d);
  }else{
    c.fillRect(-52,-52,104,104);
    c.strokeStyle='#becfd384';c.lineWidth=.3;c.strokeRect(-52,-52,104,104);
  }
  for(const r of ramps){
    c.fillStyle='#3ff2c192';c.fillRect(r.x0,r.z0,4,8);
    c.fillStyle='#9affef';
    for(let j=1;j<=5;j++)c.fillRect(r.x0,r.z0+j*1.3,4,.34)
  }
  if(!below)for(const h of houses){
    const a=h.stair;
    c.fillStyle='#ffb47072';c.fillRect(a.x0,a.z0,a.x1-a.x0,a.z1-a.z0);
    c.fillStyle='#ffdf9d';
    for(let j=0;j<6;j++)c.fillRect(a.x0,a.z0+.47+j*1.11,a.x1-a.x0,.29)
  }
  const upstairs=p.floor>1.9&&houseAt(p,fixed);
  const section=upstairs?linkedRooms(upstairs,fixed):null;
  if(!below)for(const link of fixed.bridges){
    c.fillStyle=upstairs&&link.ends.includes(upstairs.index)?'#64c7b895':'#c9e4eb3d';
    c.fillRect(link.x0,link.z0,link.w,link.d);
  }
  for(const b of below?fixed.below:[...fixed.ground,...bars,...(upstairs?fixed.upper:[])]){
    if(b.disabled||Math.abs(b.x-p.x)>34+b.w/2||Math.abs(b.z-p.z)>34+b.d/2)continue;
    if(upstairs&&section.some(h=>inside(b,h))!==(b.bottom===3.8))continue;
    c.fillStyle=b.kind==='barricade'?(s.bars[bars.indexOf(b)]?'#ffc057':'#6a5a4f'):b.climb?'#65d8caad':'#9bb3b891';
    c.fillRect(b.x0,b.z0,b.w,b.d);
  }
  if(!below){
    c.fillStyle=s.alarmUsed?'#6c5751':'#ff7338';
    c.fillRect(alarm.x-.92,alarm.z-.92,1.84,1.84);
    if(s.alarm>0)dot(alarm.target,2+Math.sin(5*s.age)*.9,'#ff814fc9',true);
  }
  if(!below){
    const shop=locate?supplyWaypoint(arena,p):storeFor(s.map);
    dot(shop,locate?2.28+.47*Math.sin(7*s.age):1.95,'#45fc9f',true);
    dot(shop,1.1,'#074631',true);
    for(const q of ladders||[]){
      c.fillStyle='#f5d64f';c.fillRect(q.x-.45,q.z-1,.9,2);
    }
    for(const q of s.wires||[])if(q.hp)dot(q,1.04,q.hp===100?'#74e4bd':q.hp<=25?'#ff764d':'#ffbd69');
  }
  // Show usable miniguns behind the horde blips. Prefer the player's
  // level when the markers for a roof and its window would overlap.
  if(!below){
    const visible=[];
    for(const same of [true,false])for(const q of posts(s.map,s.keep)){
      if(q.kind!=='arc'||sameLevel(p,q)!==same||dist(p,q)>31||!s.banks?.[q.index]?.[0]||
        !postPresent(arena,q)||boarded(q,s.wires)||visible.some(o=>dist(o,q)<5))continue;
      visible.push(q);
      c.save();c.translate(q.x,q.z);c.rotate(-yaw);
      c.fillStyle='#05191b';c.fillRect(-2.54,-2.04,5.08,4.08);
      c.fillStyle=same?'#bcfff4':'#8bf8e3';
      c.font='bold 3.12px sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText(q.key?'M2':'MR',0,.1);
      c.restore();
    }
  }
  for(const lure of s.lures||[])if(sameLevel(p,lure))dot(lure,1.45,'#ff8a54');
  for(const q of stations){
    if(!sameLevel(p,q))continue;
    if(q.id==='forge'){c.fillStyle='#e198ff';c.fillRect(q.x-1.2,q.z-1.2,2.4,2.4);continue}
    c.fillStyle=q.id==='ammo'?'#ffd677':'#49d8ee';c.fillRect(q.x-.72,q.z-.72,1.44,1.44)}
  function dot(e,r,col,edge=false){
    const k=edge?Math.min(1,31/Math.hypot(e.x-ox,e.z-oz)):1;
    c.beginPath();c.arc(ox+(e.x-ox)*k,oz+(e.z-oz)*k,r,0,tau);c.fillStyle=col;c.fill();
  }
  const b=s.breach;
  for(const front of b?.fronts||[b])if(front&&below===(front.floor<0)){
    dot(front,1.95+.56*Math.sin(s.age*11),'#ff5d35cc',true);
    dot(front,.88,'#fff1d3',true);
  }
  for(const q of s.lures||[])if(sameLevel(q,p)){
    dot(q,1.45+.35*Math.sin(12*s.age),'#ffc450',true);
    dot(q,.61,'#6d4221',true);
  }
  for(const q of s.supports||[])if(sameLevel(q,p)){
    dot(q,1.2,'#8bffe5',true);dot(q,.65,'#133432',true)
  }
  const role=s.pressure?.role,unit=role&&role!=='walker'?(role==='warden'?bossName(s.pressure.boss):role)+' · ':'';
  const warning=b&&below===(b.floor<0)?(b.fronts?'Swarm':b.name)+' · '+unit+b.count+' in '+b.seconds.toFixed(1)+'s':'';
  if($('incoming').textContent!==warning)$('incoming').textContent=warning;
  for(const e of s.enemies){
    if(below!==(e.floor<-.1)&&e.kind!=='warden'){
      if(s.left<=2)dot(e,1.16,'#ff926f',true);
      continue
    }
    if(e.kind==='warden'){
      if(e.charge)dot(e,slamRadius,'#ff602c66');
      dot(e,2,'#ffeeae',true);dot(e,1.5,'#ff2f08',true)
    }else if(pigment[e.kind]){
      dot(e,1.43,e.bloom?'#ff793d':pigment[e.kind],true);dot(e,.74,'#351219',true);
    }else if(e.kind==='brute'){
      dot(e,1.68,'#ffe4bf',true);dot(e,1.19,'#c51c0f',true);
    }else if(e.kind==='sprinter'){
      dot(e,1.4,'#ff7650',true);dot(e,.66,'#fff5c8',true);
    }else dot(e,e.kind==='runner'?1.02:.83,e.kind==='runner'?'#ff9147':'#ff5136',true)
  }
  if(!s.hunt)for(const q of entries(arena)){
    if(!(s.found&(1<<q.index))&&sameLevel(p,q)&&dist(p,q)<12){
      dot(q,1.65,'#132625');dot(q,1.15,'#92ffcd');
    }
  }
  for(const e of s.items)if(sameLevel(e,p))dot(e,1,drops[e.kind].color);
  if(p.floor>=roofHeight){
    const roof=roofs?.find(q=>inside(p,q));
    for(const q of roof?.access||[]){
      if(!s.enemies.some(e=>e.climb>0&&e.floor<roofHeight&&dist(e,q.low)<1))continue;
      dot(q,3.35+.55*Math.sin(7*s.age),'#ff684a99');
      dot(q,2.15,'#981e10');dot(q,1.12,'#ffeed1');
    }
  }
  // Keep task markers legible against enemy blips. On another floor the
  // nearest useful access ramp becomes the next step, with a floor arrow.
  function waypoint(q,color,signal){
    if(!q)return;
    const crossed=below!==(q.floor<-.1);
    const site=crossed&&ramps.length?ramps.reduce((a,b)=>
      dist(a,p)+dist(a,q)<dist(b,p)+dist(b,q)?a:b):q;
    const k=Math.min(1,30.4/Math.max(.1,dist(site,p)));
    c.save();
    c.translate(ox+(site.x-ox)*k,oz+(site.z-oz)*k);c.rotate(-yaw);
    c.strokeStyle=color;c.lineWidth=.31;
    c.beginPath();c.arc(0,0,2.66+.4*Math.sin(s.age*6),0,tau);c.stroke();
    c.fillStyle='#08202a';
    c.beginPath();c.arc(0,0,2.05,0,tau);c.fill();
    c.fillStyle=color;
    if(signal){
      c.textAlign='center';c.textBaseline='middle';
      c.font='bold 3.65px sans-serif';
      c.fillText(q.label==='Revive'?'+':String(q.slot+1),0,.12);
    }else{
      c.beginPath();c.moveTo(0,-1.68);c.lineTo(1.54,0);c.lineTo(0,1.68);c.lineTo(-1.54,0);c.fill();
    }
    if(!sameLevel(q,p)){
      const dy=(q.floor||0)>p.floor?-1:1;
      c.beginPath();c.moveTo(-1.4,3.34*dy);c.lineTo(0,4.66*dy);c.lineTo(1.4,3.34*dy);c.fill();
    }
    c.restore();
  }
  const goalColor=s.operation?.status==='evac'?'#77ffda':'#ffdb82';
  for(const q of availableObjectives(arena.mission,s.map,s.operation,p.id))waypoint(q,s.operation?.site?siteColor[s.map]:goalColor,false);
  for(const q of s.signals||[])waypoint(q,colors[q.slot],true);
  c.translate(p.x,p.z);c.rotate(-yaw);
  c.beginPath();c.moveTo(0,0);c.arc(0,0,10,-2.25,-.89);c.fillStyle='#fff2';c.fill();
  c.restore();
  squadMap(c,s.players,p,{center:180,unit:5.35,radar:true,yaw});
  c.beginPath();c.moveTo(180,163);c.lineTo(168,192);c.lineTo(180,187);c.lineTo(192,192);c.closePath();
  c.strokeStyle='#071618';c.lineWidth=7;c.lineJoin='round';c.stroke();
  c.fillStyle='#fff';c.fill();
}
function wayTo(p,q,yaw){
  const bearing=Math.atan2(q.x-p.x,p.z-q.z)+yaw;
  return ['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(8*bearing/tau)%8+8)%8];
}
// Only show imminent, actionable warnings. A grab outranks incoming hits.
function danger(s,p,yaw,solid){
  const bar=$('danger-cue');
  // A hold is authoritative even between enemy updates. Count only
  // acknowledged taps and actual squad progress, never predicted jumps.
  const held=!!(p.hp&&p.held&&s.phase==='wave');
  bar.classList.toggle('held',held);
  bar.classList.toggle('struggling',held&&p.pinned&&!p.rescue);
  if(held){
    const taps=p.escape||0,total=p.escapeMax||0,help=p.rescue||0;
    bar.hidden=false;
    bar.firstElementChild.textContent=p.pinned?'Pinned':'Snared';
    bar.children[1].textContent=help?'Being rescued  ·  '+Math.round(help*100)+'%':
      (p.pinned?'Click fast or tap ':'Tap ')+keyLabel('Space')+'  ·  '+taps+' / '+total;
    bar.style.setProperty('--left',Math.round(100*(help||(total?taps/total:p.hp/100)))+'%');
    return;
  }
  let picked,priority=0,label,tip;
  function choose(e,score,a,b){
    if(score<=priority)return;
    picked=e;priority=score;label=a;tip=b;
  }
  if(p.hp>0&&s.phase==='wave')for(const e of s.enemies){
    if(!e.act)continue;
    if(e.act==='prime'&&sameLevel(p,e)&&dist(p,e)<blisterRadius+.8&&clear(p,e,0,solid))
      choose(e,4,'Blister','Get back');
    if(e.prey!==p.id)continue;
    if(e.act==='charge'&&e.kind==='quill')choose(e,4,'Quill','Sidestep');
    if(e.act==='cast')choose(e,3,'Reel','Find cover');
    if(e.act==='crouch'||e.act==='leap')choose(e,3,'Skitter','Dodge sideways');
    if(e.act==='rage')choose(e,2,'Wretch',e.wind<1?'Run':'Hunting you');
  }
  // The point on the floor stays locked after launch. Show the warning
  // only if the survivor is actually standing in the splash area.
  if(p.hp>0&&s.phase==='wave')for(const q of s.keep?.acid||[]){
    if(Math.abs(p.floor+1-q.ty)>1.55||Math.hypot(p.x-q.tx,p.z-q.tz)>(q.wide?3.4:1.8)+.45)continue;
    const time=q.impact-s.age;
    if(time>0)choose({...q,wind:1-clamp(time/(q.impact-q.release+(q.wide?1.9:1.55)),0,1)},
      time<1?5:3,q.wide?'Bloom':'Canker','Leave the acid ring');
  }
  bar.hidden=!picked;
  if(!picked)return;
  bar.firstElementChild.textContent=wayTo(p,picked,yaw)+'  '+label;
  bar.children[1].textContent=tip;
  bar.style.setProperty('--left',Math.round(100*(1-picked.wind))+'%');
}
function displayName(name){
  return String(name).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function squadRow(q,p,yaw,me){
  const low=q.hp<30,down=!q.hp;
  const progress=clamp(Math.round(50*Math.max(q.revive||0,q.recover||0)),0,100);
  const status=down?(progress?progress+'%':'DOWN'):q.pinned?'PINNED':q.held?'SNARED':q.hp;
  const range=Math.round(Math.hypot(q.x-p.x,q.z-p.z,(q.floor||0)-(p.floor||0)));
  const dir=dist(p,q)<.35?'·':wayTo(p,q,yaw);
  return '<div class="mate'+(down?' down':q.held?' trapped':low?' low':'')+'" style="--ally:'+colors[q.slot]+';--fill:'+(down?progress:clamp(q.hp,0,100))+'%">'+
    '<strong class="crew-id">'+(q.slot+1)+'</strong><span class="mate-name">'+displayName(q.name)+(q.id===me.id?' · YOU':'')+'</span>'+
    '<span class="mate-life">'+status+'</span><span class="mate-range"><em>'+dir+'</em>'+range+'m</span></div>';
}
export function notice(text,duration=1800){$('notices').textContent=text;noticeUntil=performance.now()+duration}
function banner(text,duration=1900){$('banner').textContent=text;bannerUntil=performance.now()+duration}
export function rows(state,id,score=false){
  if(score&&(state.phase==='wave'||state.phase==='break'))return state.players.map(p=>{
    const kit=fieldKits[p.kit],left=kitLeft(p,waveFor(state));
    const label=kit?kit.name.toUpperCase()+(left?' ×'+left:' USED'):'';
    return '<div class="person"><strong class="crew-id" style="--ally:'+colors[p.slot]+'">'+(p.slot+1)+'</strong>'+
      '<span style="text-align:left">'+displayName(p.name)+(p.id===id?' (you)':'')+
      '<small style="display:block;color:'+colors[p.slot]+'">'+label+'</small></span>'+
      '<small style="text-align:right;line-height:1.5">'+p.kills+' KILLS · $'+p.points+'<br>'+
      (p.assists||0)+' ASSISTS · '+(p.rescues||0)+' SAVES</small></div>';
  }).join('');
  return state.players.map(p=>'<div class="person"><strong class="crew-id" style="--ally:'+colors[p.slot]+'">'+(p.slot+1)+'</strong><span>'+displayName(p.name)+(p.id===id?'  (you)':'')+'</span><small>'+(score?p.kills+' KILLS   ·   $'+p.points:p.id===state.host?'HOST':'READY')+'</small></div>').join('')
}
// Keep separate clocks for simultaneous attacks on opposite sides. The
// first hit is immediate. Clustered hits share one of the recorded blows.
const lastGateSound=[];
function gateFeedback(e,b,p,s,pan){
  const d=dist(p,b),now=s.age||0,last=lastGateSound[e.bar]??-Infinity;
  const hp=s.bars?.[e.bar]??100,stressed=hp<=45;
  const side=b.dx?b.dx>0?'East':'West':b.dz>0?'South':'North';
  if(e.broken)notice(side+' drawbridge down',1500);
  if(d>=50||(!e.broken&&now>=last&&now-last<(stressed?.76:.57)))return;
  lastGateSound[e.bar]=now;
  const level=Math.min(1.12,(e.broken?1.4:1.12)*(1-d/50));
  sound(e.broken?'gateBreach':stressed?'gateStress':'gateHit',level,pan(b)*.85);
}
export function feedback(e,p,s,me=p){
  if(e.type==='tape'){notice(playTape(e),6000);return}
  impactFeedback(e,p,s,me);
  if(e.type==='build'){
    if(e.action==='attack'){
      const side=['North','East','South','West'][Math.floor(e.post/2)];
      if(side)notice(side+' roof defense under attack',1900);
      else if(e.id===me.id)notice('Field defenses under attack',1800);
    }
    else if(e.action==='destroy'){notice(e.post<8?'Rooftop defense destroyed':'Perimeter breached',2100);sound('shock',.44)}
    else if(e.id===me.id)sound(e.action==='repair'?'mend':'pickup',.7);
  }
  if(e.type==='acid'&&e.action==='aim'&&e.kind!=='player'){
    const target=e.kind==='core'?'Generator':e.kind==='fence'?'Perimeter fence':
      ['North','East','South','West'][Math.floor(e.post/2)]+' '+(e.kind==='sentry'?'sentry':'roof post');
    notice(target+' targeted   ·   '+(e.wide?'Bloom':'Canker')+' '+wayTo(p,e,p.yaw),e.wide?1900:1550);
  }
  if(e.type==='cargo'){
    if(e.paid&&e.id&&e.id!==me.id)return;
    const phase=e.paid?{order:'Helicopter inbound  ·  East roof in '+e.eta+'s',land:'Your delivery is on the roof  ·  E to collect',collect:'Delivery collected'}:{order:'Team supplies  ·  East roof in '+e.eta+'s',land:'Supplies landed on the roof',collect:'Squad resupplied'};
    // A paid upgrade arrives before its cargo receipt in the same snapshot.
    // Preserve the actual new ratings, even after switching slots in flight.
    const upgrades=e.action==='collect'&&s.events?.filter(q=>q.id===me.id&&q.type==='forged');
    notice(upgrades?.length?upgrades.map(q=>forgedText(q,me,s.buffs)).join('  /  '):phase[e.action],2400);
    if(e.action!=='order'&&(!e.paid||!s.events?.some(q=>q.type==='cargo'&&!q.paid&&q.action===e.action)))
      sound(e.action==='collect'?'pickup':'beacon',.78);
  }
  if(s.core){
    if(e.type==='breachCore'){notice('Generator under attack  ·  1F',2700);sound('klaxon',.9)}
    if(e.type==='mendedCore'){notice('Generator repaired  ·  '+Math.ceil(e.hp/10)+'%');sound('mend')}
    if(e.type==='blackout')sound('shock');
  }
  const pan=q=>clamp(((q.x-p.x)*Math.cos(p.yaw)-(q.z-p.z)*Math.sin(p.yaw))/Math.max(1,dist(p,q)),-1,1);
  if(e.type==='site'){
    const q=district(s.map,s.ruins).mission?.nodes[e.node];
    if(q)sound('site-'+e.kind,Math.max(.19,.88-dist(p,q)/100),pan(q)*.75);
    if(e.id===me.id&&e.kind==='ember')notice('Ember collected · Carry it to the bell',1850);
    if(e.kind==='deposit')notice('One ember at the bell · Bring the other',1850);
  }
  if(e.type==='start'){lastGateSound.length=0;rumbleCycle=-1;resetHurt();step=0;noticeUntil=bannerUntil=0;reloadKey=null}
  if(e.type==='horror'&&e.kind==='wretch'&&e.act==='rage'){
    const who=s.players.find(q=>q.id===e.prey);
    notice(e.prey===me.id?'You startled the Wretch':(who?.name||'A survivor')+' startled the Wretch',3100);
  }
  if(e.type==='horror'&&e.act==='pin'&&e.prey!==me.id&&me.hp){
    const ally=s.players.find(q=>q.id===e.prey);
    if(ally?.pinned)notice(ally.name+' pinned  ·  Kill the Skitter or hold E nearby',2400);
  }
  if(e.type==='seatPost'&&e.id===p.id)sound('beacon',.45);
  if(e.type==='postPulse'||e.type==='storm'){
    const near=dist(p,e),echo=e.type==='storm';
    if(echo&&near<48)sound('shock',.76*(1-near/48),pan(e));
    if(!echo&&!e.bell){
      const mount=posts(s.map,s.keep)[e.post];
      if(mount){
        const self=e.id===p.id,d=dist(p,mount);
        if(self||d<38)sound('assist',self?.63:.49*(1-d/38),self?0:pan(mount),1,'post'+e.post);
      }
    }
    if(e.id===p.id){
      if(!echo&&e.bell)sound('beacon',.66);
      if(e.count>=3)notice((s.keep?'Comet':'Storm bell')+'  ·  '+e.count+' infected caught',1050);
    }
  }
  if(e.type==='found'){
    const q=entries(district(s.map,s.ruins))[e.index];
    if(s.map==='vesper'&&e.index===3)sound('register',.78,pan(q),s.players.length);
    if(s.map==='ashfield'&&e.index===3)sound('brakes',.71,pan({x:0,z:-8.3}));
    if(q){notice(q.name+'  ·  '+countFound(s.found)+'/4   ·   +$'+e.bonus+' each',3300);sound(s.found===15?'clear':'pickup')}
  }
  if(['cast','scramble','wire','beacon','detonate','breachWall','crumble','collapse'].includes(e.type)){
    const cue=e.type==='cast'?(e.kind==='rocket'?'launch':'toss'):e.type==='detonate'?'blast':
      e.type==='collapse'?'rubble':e.type==='wire'?(e.install?'mend':e.broken?'collapse':'plank'):e.type;
    const radius=['collapse','detonate','crumble'].includes(e.type)?67:26;
    const distance=dist(p,e);
    if(distance<radius)sound(cue,clamp(1.16-distance/radius,.08,1),pan(e));
    if(e.type==='collapse'&&distance<30)notice(e.name+' collapsed'+(e.eliminated?'  ·  '+e.eliminated+' infected crushed':'')+(e.lost?'  ·  '+e.lost+' down':''),2300);
    if(e.type==='wire'){
      if(e.install&&e.id===me.id){
        const spent=e.kit?'  ·  Kit used':e.cost?'  ·  −$'+e.cost:'';
        notice((e.upgrade?'Window braced':e.repaired?'Window repaired':'Window boarded')+spent,1300);
      }else if(!e.install&&distance<12&&(e.broken||e.left===1)){
        notice(e.broken?'Window breached':'One plank left',1200);
      }
    }
  }
  if(e.type==='echo'){
    const u=1-dist(p,e)/28;
    if(u>0)sound(e.cue,u*(sameLevel(p,e)?.75:.25),pan(e));
  }
  if(e.type==='breach')sound(s.map==='vesper'&&e.kind==='gate'?'lift':'breach',clamp(.91-dist(p,e)/78,.17,.8),pan(e));
  if(e.type==='assist'&&dist(p,e)<29)sound('assist',.67*(1-dist(p,e)/30),pan(e),1,e.device);
  if(e.type==='deployed'){
    if(dist(p,e)<18)sound('deployed',.76*(1-dist(p,e)/20),pan(e));
    if(e.id===me.id)notice(devices[e.kind].name+(e.kind==='rescue'?' inbound':' deployed'),1400);
  }
  if(e.type==='warden'){sound('boss');banner(bossName(e.strain),1700)}
  if(e.type==='stage'){
    sound('boss',.64);
    notice(e.stage===2?'Phase II  •  '+bossName(e.strain)+' quickens':'Phase III  •  Watch for a second shockwave',3050);
  }
  if(e.type==='forecast'){notice('Wave '+e.wave+'  •  '+e.title+'  •  '+e.hint,4200);sound('wave',.36)}
  if(e.type==='vanquish'){sound('clear');banner(bossName(e.strain)+' defeated')}
  if(e.type==='windup')sound('windup',.86);
  if(e.type==='blast'||e.type==='shock')sound(e.type,clamp(1.3-dist(p,e)/36,.1,1),pan(e));
  if(e.type==='ring'){
    const a=district(s.map,s.ruins).alarm;
    sound(a.cue,clamp(1.15-dist(p,a.target)/64,.25,1),pan(a.target));
    if(e.start)notice(a.name+' active  •  Drawing the horde for 11s',2100)
  }
  if(e.type==='patrol'){
    sound('pickup',.82);
    notice((e.frost?'Patrol':'Strike')+' drone '+(e.slot+1)+'  ·  Forest patrol online',1900);
  }
  if(e.type==='bridge'){
    const b=district(s.map,s.ruins).bars[e.bar];
    if(b&&dist(p,b)<22)sound(e.action==='turn'?'winch':'bridgeLock',1-dist(p,b)/24,pan(b));
    if(e.id===me.id&&e.cost){
      const verb=e.action==='raise'?'raised':e.action==='repair'?'repaired':'reinforced';
      notice('Drawbridge '+verb+'  ·  −$'+e.cost,1450);
    }
  }
  if(e.type==='wood'){
    const b=district(s.map,s.ruins).bars[e.bar];
    if(b?.openInitially&&s.map==='fortress')gateFeedback(e,b,p,s,pan);
    else if(b?.glass&&e.broken&&dist(p,b)<38)sound('glass',1-dist(p,b)/40,pan(b));
    else if(b&&dist(p,b)<24)sound(e.broken?'collapse':'plank',clamp(1-dist(p,b)/26,.12,1)*(e.broken?1:.87),pan(b))
  }
  if(e.type==='wave')warnWave(e.wave);
  if(e.type==='wave'&&!s.hunt){
    banner(e.title||'Wave '+String(e.wave).padStart(2,'0'),1720);
    if(e.twist)notice(e.twist+'  •  '+e.detail,3900);
    else if(e.hint)notice(e.hint,3200);
  }
  if(e.type==='surge'){notice(e.boss?bossName(s.pressure?.boss)+' approaching':'Reinforcements incoming',2050);sound('wave',.53)}
  if(e.type==='clear'){
    const share=e.shares?.[me.slot],loss=e.losses?.[me.slot];
    banner('Wave cleared');
    notice('+$'+(e.bonus??150)+' each   •   '+(loss?'Death cost you $'+loss:share?'Squad kills earned you $'+share:'Squad restored'),3000);
    sound('clear');
  }
  if(e.type==='buff'){
    const b=drops[e.kind],left=Math.ceil(s.buffs[e.kind]||0);
    const detail=e.kind==='surge'?boostText(s):b.desc+(left?' · '+left+'s':'');
    notice(b.name+'   /   '+(detail||b.desc),2300);sound('pickup');
  }
  if(e.type==='down'){
    sound('down');
    const recall=me.hp>0&&e.id!==me.id&&me.points>=recallCost&&me.recallWave!==s.wave;
    if(s.keep&&me.hp>0&&s.players.filter(q=>q.hp>0).length===1)
      notice('Last survivor  ·  Hold '+keyLabel('E')+' near a teammate to revive',3100);
    else notice(e.name+' is down'+(recall?(s.keep?' · Revive or call the radio for $':' · Revive or recall at trader for $')+recallCost:''));
  }
  if(e.type==='revived'){
    sound('pickup');
    const bonus=me.id===e.helper&&e.bonus?' · +$'+e.bonus:
      me.id===e.id&&e.saved?' · $'+e.saved+' saved':'';
    notice(e.name+(e.reason==='recall'?(s.keep?' recalled to radio':' recalled to trader'):' is back up')+bonus);
  }
  if(e.type==='shot'&&e.id!==p.id){
    const q=s.players.find(o=>o.id===e.id);if(q&&Object.hasOwn(guns,e.gun))sound(e.gun==='rocket'?'launch':e.gun,Math.max(.06,.52-dist(q,p)/60),pan(q))
  }
  if(['load','release','seat','lock'].includes(e.type)){
    const owner=e.id===p.id?p:s.players.find(q=>q.id===e.id);
    if(owner&&!(owner===p&&e.alreadyPlayed)&&dist(p,owner)<12){
      const rate=({spark:1.14,breaker:.87,ripper:1.08,ranger:.97,volt:.94,tempest:.81,ember:1.12,frost:.83,pulse:1.24,echo:.74,nova:1.05,halo:.91,rocket:.82})[e.gun]??1;
      sound(e.type,owner===p?1:.35*(1-dist(p,owner)/12),owner===p?0:pan(owner),rate);
    }
  }
  if(e.id!==p.id)return;
  if(e.type==='vault'||e.type==='land')sound(e.type,.65);
  if(e.type==='shot'){
    if(!e.alreadyPlayed&&Object.hasOwn(guns,e.gun))sound(e.gun==='rocket'?'launch':e.gun);
  }
  if(p.id!==me.id){if(e.type==='hurt')sound('hurt',.6);return}
  if(e.type==='forged'){notice(forgedText(e,p,s.buffs));sound('forge')}
  if(e.type==='mended'){notice((e.rebuilt?'Barricade rebuilt':'Barricade repaired')+(e.bonus?' · +$'+e.bonus:''));sound('mend')}
  if(e.type==='hurt'){showHit(p,e);sound('hurt')}
  if(e.type==='notice'){notice(e.text);sound('pickup',.65)}
}
// The camera owns spatial information. This strip and the scoreboard always
// identify the local survivor, including during an automatic camera handoff.
function observerStrip(s,me,p,clip,board){
  const down=me.hp<=0,watch=down&&p.id!==me.id;
  $('hud').classList.toggle('dt-watching',watch);
  const bar=$('downed');
  bar.hidden=!!board;
  if(!down){set('downed','');return}
  const status=recovery(s,me)+(me.cashAtRisk?' · Revive saves $'+me.cashAtRisk:'');
  if(!watch){set('downed',status);return}
  const more=s.players.some(q=>q.id!==p.id&&q.hp>0);
  const help=s.signals?.some(q=>q.slot===me.slot&&q.label==='Revive')?'Help requested':'<kbd>Y</kbd> Call for help';
  const next=more?'<kbd>←</kbd><kbd>→</kbd> or <kbd>J</kbd> Switch':'Last survivor';
  const ammo=p.reload>0?'Reloading':clip.mag+' / '+clip.stock;
  bar.style.setProperty('--watch',colors[p.slot]);
  set('downed','<div class="dt-live"><i></i>Spectating <b>'+(p.slot+1)+' · '+displayName(p.name)+
    '</b><span>✚ '+p.hp+'</span><span>'+guns[p.gun].name+' '+ammo+'</span></div>'+
    '<div class="dt-return"><strong>You’re down</strong> · '+status+'</div>'+
    '<div class="dt-watchkeys">'+next+' <em></em> '+help+'</div>');
}
// Resolve material once per stride. Later strips cover earlier ones in the
// scenery pass, while a roof or raised platform owns its own surface.
const groundType={aquarium:'tile',mesa:'gravel',abbey:'stone',evergreen:'snow',eden:'grass',ashfield:'grass',vesper:'tile',town:'tile',pier:'gravel',blackwater:'water'};
const floorType={piste:'snow',planks:'wood',ice:'tile',mosaic:'tile',limestone:'stone',boardwalk:'wood',brick:'tile',rail:'metal',road:'stone'};
export function stepMaterial(a,p,house,span,roof,wing,atHall){
  if(p.floor<0){
    const wet=a.id==='blackwater'||a.id==='ashfield'&&p.floor===-4&&(
      Math.abs(p.x+4)<1.07&&Math.abs(p.z+24)<17||Math.abs(p.x-4.5)<1.15&&Math.abs(p.z-23.25)<17.25||
      Math.abs(p.z+7.34)<.84&&Math.abs(p.x+19)<17.92||Math.abs(p.z-7.36)<.89&&Math.abs(p.x-19.74)<16.82||
      Math.abs(p.x)<8.425&&Math.abs(p.z)<4.94);
    return wet?'water':'stone';
  }
  if(roof)return p.floor>roofHeight?'metal':'stone';
  if(span)return 'carpet';
  if(a.id==='fortress'&&p.floor===0){
    if(moatDepth(p.x,p.z)>0)return 'water';
    if(house)return 'stone';
    if(a.bars.some(b=>toBox(p,b)<=b.h&&Math.abs((p.x-b.x)*b.dz-(p.z-b.z)*b.dx)<1.9))return 'wood';
  }
  if(house||wing&&p.floor<wing.h)return a.id==='vesper'?'carpet':a.id==='pier'?'stone':'wood';
  if(p.floor>.05){
    const b=a.fixed.platforms?.find(q=>Math.abs(q.h-p.floor)<.02&&toBox(p,q)<.36);
    if(b?.detail==='sofa')return 'carpet';
    if(['crate','bench','market','counter'].includes(b?.detail))return 'wood';
    return 'metal';
  }
  if(atHall&&a.id!=='vesper')return a.id==='blackwater'||a.id==='evergreen'?'wood':'stone';
  for(let i=a.strips.length-1;i>=0;i--){
    const q=a.strips[i];
    if(inside(p,q)&&!(a.id==='fortress'&&q.kind==='moat'))return floorType[q.detail]||q.detail;
  }
  return groundType[a.id]||'stone';
}
export function hud(dt,s,p,i,solo,collisions){
  const me=i.observer||p;
  const now=performance.now(),clip=p.loadout.find(g=>g.id===p.gun);
  radar(p,s,i.yaw,i.locate>now);
  const a=district(s.map,s.ruins),boss=s.enemies.find(e=>e.kind==='warden'),spec=stats(clip);
  const house=houseAt(p,a),span=bridgeAt(p,a),above=p.floor>.01&&!house;
  const below=p.floor<-.1,room=below&&a.under.rooms.find(b=>inside(p,b));
  const atHall=!below&&(!s.keep||p.floor<7.5)&&inside(p,a.hall);
  setEnvironment(s.map,p.floor< -1.2,!!house||atHall||s.map==='vesper');
  if(s.map==='vesper'&&s.age%38.6>=19.35&&s.age%38.6<19.89&&rumbleCycle!==Math.floor(s.age/38.6)){
    rumbleCycle=Math.floor(s.age/38.6);
    sound('thunder',below?.194:.561,-.25);
  }
  const roof=a.roofs?.find(q=>p.floor>=roofHeight&&inside(p,q));
  const wing=!below&&a.fixed.wings.find(w=>inside(p,w));
  const roomName=house?.rooms?.find(q=>q.floor===p.floor&&inside(p,q))?.name;
  const place=wing?wing.name+(p.floor>=wing.h?'  /  ROOF':'  /  1F'):span?span.name+'  /  2F':roof?roof.name+'  /  ROOF':below?'B1  /  '+(room?.name||'Tunnels'):house?(roomName||house.name)+'  /  '+(p.floor>=3.79?'2F':p.floor>.01?'STAIRS':'1F'):above?'High ground':atHall?a.hall.name:a.name;
  $('maptext').textContent=place.toUpperCase();
  danger(s,p,i.yaw,collisions);
  $('boss').hidden=!boss;
  if(boss){
    const percent=clamp(Math.ceil(100*boss.hp/boss.max),0,100),risk=boss.charge&&sameLevel(p,boss)&&dist(p,boss)<=slamRadius&&clear(p,boss,0,a.fixed);
    $('bosslife').style.width=percent+'%';$('percent').textContent=percent+'%';
    $('boss').querySelector('.bossline span').textContent=bossName(boss.strain).toUpperCase();
    const pull=boss.strain==='maw',brood=boss.strain==='brood';
    const drawn=pull&&boss.charge&&sameLevel(p,boss)&&dist(p,boss)<11&&clear(p,boss,0,collisions);
    $('threat').classList.toggle('warn',!!(risk||drawn));
    const phase=s.pressure?.stage||1,echo=s.pressure?.echo;
    $('threat').textContent=boss.charge?
      risk&&boss.charge>.73?'JUMP NOW':drawn?'Pull  •  Break line of sight':risk?'Slam  •  Leave the circle':
      brood&&!echo?'Clutch stirring':'Shockwave charging':
      !pull&&!brood&&boss.rest>0&&!echo?'Exposed  •  Strike now':echo?'Jump again  •  Second shockwave':phase===3?'III  •  Twin shockwaves':
      (phase===2?'II  •  ':'I  •  ')+(pull?'Undertow':brood?'Hatching':phase===2?'Pursuit':'Ground slam');
  }
  $('wave').querySelector('.small').textContent=s.hunt?'Hunt':'Wave';
  const dir=s.pressure,preview=s.phase==='break',evac=s.operation?.status==='evac';
  $('mission').hidden=!(s.phase==='wave'||preview)||s.hunt;
  if(!$('mission').hidden&&dir){
    const swarm=!evac&&s.options?.swarm;
    const tag=$('wavekind'),peak=swarm?s.enemies.length/Math.max(1,s.total):dir.threat/Math.max(1,dir.cap);
    const compact=innerWidth<840;
    const title=swarm?(dir.twist||dir.name)+'   ·   '+(preview?Math.min(dir.incoming,swarm.density)+' at once':
      s.enemies.length+' active'+(s.left>s.enemies.length?' · '+(s.left-s.enemies.length)+' incoming':'')):
      preview?(compact?'':'Next  /  ')+dir.name+'   ·   '+dir.lanes+(dir.lanes===1?' front':' fronts'):
      (dir.twist||dir.name)+'   ·   '+(compact?'':'Threat ')+dir.threat+'/'+dir.cap;
    if(tag.textContent!==title)tag.textContent=title;
    const color=peak>.82?'#ff693d':peak>.57?'#ffd060':'#62e0c3';
    const pct=Math.min(100,Math.round(100*peak));
    const meter=preview?'':color+pct;
    if(tag.dataset.meter!==meter){
      tag.dataset.meter=meter;
      tag.style.cssText=preview?'':'padding-bottom:4px;background:linear-gradient(to right,'+color+' '+pct+'%,#c4ded635 '+pct+'%) left bottom / 100% 2px no-repeat';
    }
  }
  $('number').hidden=!!s.hunt;
  $('number').textContent=String(s.phase==='break'?s.wave+1:s.wave).padStart(2,'0');
  const count=preview?dir?.incoming:s.phase==='wave'?s.left:undefined;
  set('enemies',count!=null?'<svg><use href="#skull"></use></svg>'+count.toLocaleString('en-US'):'');
  $('enemies').hidden=count==null;
  $('banner').style.opacity=now<bannerUntil?1:0;
  $('notices').hidden=now>noticeUntil;
  const brief=innerWidth<840||innerHeight<550;
  const upcoming=brief?dir?.twist||'Resupply':dir?.twist?dir.twist+'   •   '+dir.hint:dir?.hint||'Resupply';
  const exit=evac&&a.mission?.exit;
  let shortcut='';
  if(preview&&!s.hunt){
    if(solo)shortcut=keyLabel('N')+' Skip';
    else if(s.breakReady&&s.timer>3){
      const mine=s.breakReady.includes(p.id);
      shortcut=keyLabel('N')+(mine?' Undo':' Ready')+'  '+s.breakReady.length+'/'+s.players.length;
    }
  }
  $('hint').textContent=preview?(s.hunt?bossName(dir?.boss)+' arrives in '+Math.ceil(s.timer)+'s':
    [upcoming,breakClock(s.timer),shortcut].filter(Boolean).join('   ·   ')):
    exit?wayTo(p,exit,i.yaw)+'   '+exit.name+'   ·   '+Math.round(dist(p,exit))+' m':
    !boss&&dir?.warning?'Next wave   /   '+dir.warning:'';
  if(!evac&&!boss&&s.phase==='wave'&&s.left===1&&s.enemies.length===1){
    const last=s.enemies[0],d=dist(p,last);
    if(d>8||!sameLevel(last,p)||last.act==='roam'){
      const place=last.floor<-.1?'B1':last.floor>8?'Roof':last.floor>1.9&&houseAt(last,a)?'2F':last.floor>1?'High ground':'Street';
      $('hint').textContent=(last.act==='roam'?'Roaming Wretch  ':'Last infected  ')+wayTo(p,last,i.yaw)+'  •  '+place+'  •  '+Math.round(d)+' m';
    }
  }
  $('cross').hidden=p.hp<=0||!!p.held;$('cross').style.setProperty('--gap',(i.aim?4:p.gun==='breaker'?14:7)+p.speed*.55+'px');
  for(const el of $('cross').querySelectorAll('i'))el.style.opacity=i.aim?.35:1;
  updateHurt(p.id===me.id?me.hp:0,now);
  $('life').style.width=p.hp+'%';$('life').style.backgroundColor=p.hp<30?'#ff5032':'';$('life').style.backgroundImage=p.hp<30?'none':'';
  $('health').style.setProperty('--ally',solo?'#f4f4e9':colors[p.slot]);
  const trading=atStore(p,a);
  const lead=$('trailhead');
  lead.hidden=trading||!!p.held||!p.hp||!(i.locate>now||!s.keep&&s.phase==='break');
  if(!lead.hidden){
    const vendor=supplyWaypoint(a,p),distance=Math.round(dist(p,vendor));
    const title=s.keep?(vendor.radio?'Supply radio · 1F':'Radio · '+vendor.name):vendor.name+' · Trader';
    set('trailhead','<b>'+wayTo(p,vendor,i.yaw)+'</b> '+title+'  '+distance+' m'+(below?' · Street level':''));
  }
  const warning=$('structural');
  let structure,near=21;
  for(const [j,q] of (s.ruins||[]).entries()){
    if(!q||q.down)continue;
    const h=arenaFor(s.map).houses[j],d=Math.min(toBox(p,h),...(h.wings||[]).map(w=>toBox(p,w)));
    if(!below&&(q.fall?d<21&&(!structure?.q.fall||d<near):!structure?.q.fall&&d<Math.min(near,6))){near=d;structure={h,q}}
  }
  warning.hidden=!structure;
  if(structure){
    const {q,h}=structure;
    warning.classList.toggle('critical',!!q.fall);
    set('structural',h.name+'  ·  '+(q.fall?'LETHAL COLLAPSE · GET OUT  '+Math.max(0,q.fall-s.age).toFixed(1)+'s':(q.hits===2?'Unstable · 1 breach to collapse':'Structure  '+(3-q.hits)+'/3')));
  }
  const bag=p.bag;
  if(bag){
    const w=waveFor(s),ready=kitLeft(p,w),field=fieldKits[p.kit];
    const choices=!s.hunt&&s.phase==='break'&&p.giftWave!==w?gifts(w):[];
    let fieldName=field?'<span style="color:'+(ready?'#9cf3ce':'#b2bbb8')+'"><kbd>T</kbd> '+field.name+(ready?' ×'+ready:' · used')+'</span>':'';
    if(p.giftWave===w&&windfalls[p.gift])fieldName+='<span style="color:#fbd688">'+windfalls[p.gift].name+'</span>';
    if(choices.length)fieldName+='<span style="color:#fbd688;width:100%">Wave '+w+' · Take one free boon</span>'+
      choices.map((id,i)=>'<span style="white-space:normal;width:100%"><kbd>'+(7+i)+'</kbd> '+windfalls[id].name+' · '+
        ({heart:'+4 HP per kill',snap:'Chill on 3rd kill',shell:'+16 plate per 4 kills',reserve:'Extra kit charge'})[id]+'</span>').join('');
    set('bag',fieldName+['med','wire','grenade','lure'].filter(k=>bag[k]).map(k=>'<span><kbd>'+supplies[k].key+'</kbd> '+(k==='lure'?'Lure':supplies[k].name)+' ×'+bag[k]+'</span>').join(''));
  }
  const upgrades=[];
  if(bag?.plate)upgrades.push('Plate +'+bag.plate);
  if(bag?.life)upgrades.push('Self-revive');
  if(p.armor)upgrades.push('Armor '+tiers[p.armor]+'  '+Math.round(100*armorReduction[p.armor])+'%');
  if(p.mobility)upgrades.push('Speed +'+Math.round(100*speedBoost[p.mobility])+'%');
  set('armor',upgrades.join('  ·  '));
  const active=(s.supports||[]).find(q=>q.owner===p.id);
  const equipped=(p.perks||[]).map(k=>perks[k].name+(k==='chance'&&p.savedWave===s.wave&&s.phase==='wave'?' (used)':'')).join(' · ');
  const cargo=!p.cargo?'':active?'<b>Ready next · '+devices[p.cargo].name+'</b>':
    p.placement===false?'<b>Find open ground</b>':'<b><kbd>V</kbd> Deploy '+devices[p.cargo].name+'</b>';
  const burst=active?.boost>0?(active.primed?' · Armed':' · Boost '+Math.ceil(active.boost)+'s'):'';
  set('gearstatus',equipped+(active?'<b>'+devices[active.kind].name+' · '+Math.ceil(active.life)+'s'+burst+'</b>':'')+cargo);
  set('hp','<span>✚</span>'+p.hp);$('credits').textContent='$'+p.points.toLocaleString();
  const mounted=p.post!=null&&posts(s.map,s.keep)[p.post];
  $('cross').dataset.post=mounted?.kind||'';
  if(mounted){
    const [left,delay]=s.banks[p.post];
    const bell=mounted.kind==='bell';
    set('slots','<span class="equipped"><kbd>P</kbd>'+mounted.name+'</span>');
    set('ammo',left+' <small>/ '+mounted.limit+'</small>');
    const base=s.keep?.units[p.post];
    $('ammo').style.color=left<=mounted.limit*.15?'#ff854f':bell?'#ffc36c':'#f4e9d2';
    $('reloading').hidden=true;
    set('gun',s.phase!=='wave'?'Charging until wave starts':delay>0&&bell?'Charging  /  '+(delay/100).toFixed(1)+' s':
      bell?(s.keep?'Click  /  Launch Comet':'Click  /  Call storm'):'Hold click or F to fire');
    const condition=base?(base.attacked?'Under attack · ':'')+Math.ceil(100*base.hp/base.max)+'% intact  ·  ':'';
    set('upgrade','<span'+(base&&(base.attacked||base.hp/base.max<=.25)?' class="post-alert"':'')+'>'+condition+'P to leave</span>');
  }else{
  set('ammo',clip.mag+' <small>/ '+clip.stock+'</small>');$('ammo').style.color=clip.mag<Math.min(4,spec.mag)?'#ff854f':'';
  $('reloading').hidden=!(p.hp&&p.reload>0);
  if(p.hp&&p.reload>0){
    const fill=clamp(1-p.reload/spec.reload,0,1);
    const key=!solo&&(s.dedicated||s.host!==p.id)&&p.reloadSeq!=null?p.id+':'+p.gun+':'+p.reloadSeq:null;
    reloadFill=key!==null&&key===reloadKey?Math.max(reloadFill,fill):fill;
    reloadKey=key;
    $('reloadbar').style.transform='scaleX('+reloadFill+')';
  }else reloadKey=null;
  set('slots',p.loadout.map((q,n)=>'<span class="'+(p.gun===q.id?'equipped':'')+'"><kbd>'+(n+1)+'</kbd>'+guns[q.id].name+(q.id===p.gun?'':' <b>'+(q.id==='rocket'?q.mag+q.stock:q.mag)+'</b>')+'</span>').join(''));
  const sight=clip.sight!=='standard'&&parts.sight[clip.sight]?.name;
  const mag=clip.magType!=='standard'&&parts.magType[clip.magType]?.name;
  const kit=[sight,mag&&mag+' mag'].filter(Boolean).join('  ·  ');
  const desc=sight?spec.desc.replace(/\s*·\s*\d+×$/,''):spec.desc;
  const output=damageText(spec,s.buffs)+(spec.special?' MAX DMG':' DMG');
  set('gun',desc+'  /  '+(s.buffs.surge>0?'<span style="color:#ffad70">'+output+'</span>':output)+
    (kit?'<small class="fitted">'+kit+'</small>':''));
  const price=forgeCosts[clip.level];
  set('upgrade',spec.special?'<span>SLOT 3  •  '+keyLabel('B')+'  •  SUPPLIES</span>':forgeCosts.map((_,j)=>'<i class="'+(j<clip.level?'full':'')+'"></i>').join('')+
    '<span>'+(price?'LV '+clip.level+'   •   $'+price.toLocaleString()+'   •   '+keyLabel('B')+'  '+(s.keep?'Radio':'Trader'):'MAX LEVEL')+'</span>');
  }
  $('stride').textContent=p.vault?.lift?'Chairlift':p.vault?.climb?'Climbing':p.vault?'Vaulting':p.speed>6.8&&p.hp?'» Sprint':'';
  const hop=p.y<.05&&traversalPlan(p,-Math.sin(i.yaw),-Math.cos(i.yaw),collisions);
  const st=nearby(p,s.players,a,s.bars,collisions);
  $('prompt').dataset.kind=st?.id||'';
  const clue=!s.hunt&&inspectable(p,entries(a),s.found,collisions);
  const site=s.operation?.site&&siteHint(s,p,a.mission,collisions);
  let hint='';
  if(st?.id==='revive'){
    const v=s.players.find(q=>q.id===st.target),pct=clamp(Math.round((v.revive||0)*50),0,100);
    hint='<kbd>E</kbd>Hold to revive '+displayName(st.name)+(pct?'  '+pct+'%<span class="progress" style="width:'+pct+'%"></span>':'');
  }
  else if(clue){
    $('prompt').dataset.kind='journal';
    hint='<kbd>E</kbd>Recover '+clue.name+'<small>Field journal  ·  +$'+(countFound(s.found)===3?500:100)+' each</small>';
  }
  else if(site){hint=site;$('prompt').dataset.kind='site'}
  else if(hop?.climb){
    const surface=hop.climb==='ladder'&&hop.top===3.8?'down to 2F':({ladder:'roof ladder',wing:'annex roof',window:'through window',ridge:'roof ridge',equipment:'roof unit',service:'service deck',market:'market stall',rubble:'rubble',bin:'container',crate:'crate',catch:'crate',van:'van',drum:'drums',pump:'pump',switchgear:'switchgear'})[hop.climb]||hop.climb;
    hint=(hop.climb==='ladder'&&hop.top>p.floor?'<kbd>W</kbd> or ':'')+'<kbd>Space</kbd>Climb '+surface;$('prompt').dataset.kind='vault';
    if(st&&st.id!=='repair'&&st.id!=='gate')hint+='   ·   E '+(st.id==='forge'?'Upgrade':st.id==='ammo'?'Refill':st.id==='alarm'||st.id==='chair'?st.name:guns[st.id].name);
  }
  else if(hop?.stair){hint='<kbd>Space</kbd>Vault stair rail';$('prompt').dataset.kind='vault'}
  else if(hop?.window){
    hint='<kbd>Space</kbd>Jump through window';$('prompt').dataset.kind='vault';
  }
  else if(st?.id==='alarm'){
    hint=s.phase!=='wave'?st.name+'  •  Available during a wave':s.alarmUsed?st.name+'  •  Recharges next wave':
      '<kbd>E</kbd>Sound '+st.name.toLowerCase()+'  /  $150<small>Draw zombies to the orange marker for 11 seconds</small>';
  }
  else if(st?.id==='forge'){
    hint=spec.special?'Choose slot 1 or 2 to upgrade':st.level===tiers.length-1?spec.name+'  /  Fully upgraded':'<kbd>E</kbd>Upgrade '+spec.name+' to level '+(st.level+1)+'  /  $'+st.cost+'<small>'+upgradeText(clip,st.level+1,s.buffs)+'  ·  '+benefits[st.level]+(p.points<st.cost?'  •  Need $'+(st.cost-p.points):'')+'</small>';
  }
  else if(st?.id==='repair'){
    const percent=Math.floor(s.repair[st.bar]/1.6*100);
    const blocked=!st.hp&&[...s.players,...s.enemies].some(q=>sameLevel(q,a.bars[st.bar])&&toBox(q,a.bars[st.bar])<.47);
    hint=blocked?'Clear the opening to repair':'<kbd>E</kbd>Hold to '+(st.hp?'repair  •  '+st.hp+'% intact':'rebuild')+(hop?'   /   '+keyLabel('Space')+' to vault':'')+(percent?'<span class="progress" style="width:'+percent+'%"></span>':'');
  }
  else if(s.keep&&st?.id==='ammo'){
    hint=p.cacheWave===s.wave+Number(s.phase==='break')?'Emergency ammo  ·  Recharges next wave':
      '<kbd>E</kbd>Emergency ammo  ·  Free<small>One reserve magazine per slot  ·  Once per wave</small>';
  }
  else if(st?.id==='chair')hint='<kbd>E</kbd>'+st.name+'  ·  Shoot while riding';
  else if(st&&st.id!=='gate')hint='<kbd>E</kbd>'+(st.id==='ammo'?'Refill slots 1 and 2  /  $'+st.cost:
    guns[st.id].name+'  /  '+(st.cost?'$'+st.cost:'Owned')+'<small>Replaces '+guns[p.loadout[(p.primarySlot||1)-1].id].name+' in slot '+(p.primarySlot||1)+'  ·  Q to switch slots</small>');
  else if(hop)hint='<kbd>Space</kbd>Vault barricade';
  else if(p.reload>0)hint='';
  else if(!clip.mag&&!clip.stock)hint='<kbd>Q</kbd>Switch weapon'+(spec.special?'<small>Comet empty · '+keyLabel('B')+' for supplies</small>':'');
  else if(clip.mag<spec.mag&&clip.mag<=Math.max(2,spec.mag*.2)&&clip.stock)hint='<kbd>R</kbd>Reload';
  const windowSlot=nearbyWindow(p,a,s.wires);
  if(st?.id==='gate')hint=bridgeHint(s,p,st.bar,a);
  else if(windowSlot&&st?.id!=='revive'&&!clue){
    const {cost,kit,upgrade}=windowQuote(p,windowSlot);
    const vault=hop?.window||hop?.climb==='window',count=plankCount(windowSlot);
    const status=count?(windowSlot.reinforced?'Braced  ·  ':'')+count+'/4 planks':'Open window';
    const action=upgrade?'Brace for 2× strength':windowSlot.hp<100?count?'Repair':'Board up':'';
    hint=(vault?'<kbd>Space</kbd>Vault  ·  ':'')+status;
    if(action)hint+='  ·  <kbd>K</kbd>'+action+'  /  '+(kit?'1 kit':'$'+cost);
    if(cost>p.points)hint+='<small>Need $'+(cost-p.points)+' more</small>';
  }
  const post=!s.keep&&nearPost(p,a,collisions),rescue=nearRescue(p,s.players,collisions);
  if(rescue){
    const pct=clamp(Math.round((rescue.rescue||0)*100),0,100);
    $('prompt').dataset.kind='revive';
    hint='<kbd>E</kbd>Hold to free '+displayName(rescue.name)+(pct?'  '+pct+'%<span class="progress" style="width:'+pct+'%"></span>':'');
  }
  else if(mounted)hint='';
  else if(post&&st?.id!=='revive'&&!clue&&!trading){
    const left=s.banks?.[post.index]?.[0]??0;
    const busy=s.players.some(q=>q.post===post.index);
    const status=boarded(post,s.wires)?'Blocked by planks':busy?'In use':!left?'Recharges next wave':
      '<kbd>P</kbd>Mount  ·  '+left+' charges';
    const warning=windowSlot&&!windowSlot.hp&&post.key===windowSlot.key?' · Blocks minigun':'';
    const other=windowSlot?'<small>'+hint.replaceAll(/<\/?small>/g,' ')+warning+'</small>':'';
    hint=post.name+'  /  '+status+other;
    $('prompt').dataset.kind=post.kind;
  }
  if(!rescue&&!mounted&&st?.id!=='revive'){
    hint=defenseHint(s,p,collisions)||hint;
    if(s.keep)hint=tapeHint(s,p,collisions)||hint;
    if(canMendCore(p,s.core))hint='<kbd>E</kbd>Repair generator  /  $100<small>Restore up to 18%  ·  '+Math.ceil(s.core.hp/10)+'% intact</small>';
  }
  const construction=keepHint(s,me,collisions,!!(rescue||st?.id==='revive'||trading||i.board));
  if(construction!=null){hint=construction;$('prompt').dataset.kind='keep'}
  set('prompt',me.hp&&!p.held&&!p.vault&&(!trading||rescue||st?.id==='revive')?hint:'');
  const suppressHelp=construction!=null||mounted||p.held||post||rescue||s.keep&&(s.age<7||s.age>14||hint);
  $('help').textContent=suppressHelp?'':s.age<15?keyLabel('X')+'  Melee   ·   '+keyLabel('B')+'  '+(s.keep?'Radio':'Trader')+'   ·   '+keyLabel('E')+'  Interact   ·   '+keyLabel('M')+'  Map':
    s.age<32?'Miniguns   ·   Hold '+keyLabel('M')+' for windows and roofs   ·   '+keyLabel('P')+' to mount':'';
  observerStrip(s,me,p,clip,i.board);
  const effects=[];
  if(s.alarm>0)effects.push(a.alarm.name+' '+Math.ceil(s.alarm)+'s');
  if(s.buffs.surge>0)effects.push('<span style="color:#ffad70">'+boostText(s)+'</span>');
  if(s.buffs.freeze>0)effects.push(drops.freeze.name+' '+Math.ceil(s.buffs.freeze)+'s'+(preview?' saved':''));
  set('effects',effects.join('<br>'));
  set('team',s.players.filter(q=>q.id!==p.id).map(q=>squadRow(q,p,i.yaw,me)).join(''));
  $('board').hidden=!i.board;if(i.board)set('board','<h3>Squad</h3>'+rows(s,me.id,true));
  if(p.speed>0&&p.hp>0&&p.y===0&&!p.vault){
    step+=p.speed*dt;
    const length=p.crouch>.5?1.42:p.speed>6.8?2.45:1.99;
    if(step>length){
      const material=stepMaterial(a,p,house,span,roof,wing,atHall);
      const level=Math.min(.78,.47+p.speed*.043)*(1-.61*(p.crouch||0));
      heel=-heel;
      sound(material==='water'?'wade':'step',level,heel*.065,material);step%=length;
    }
  }

}
