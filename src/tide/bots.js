import {windows,nearbyWindow} from 'tide/climbers.js';
import {devices,footprint} from 'tide/loadouts.js';
// The room drives these survivors through the same controls as a human.
// Only the host can fill seats, and a public room keeps a second human seat.
import {DT,dist,sameLevel,clear,clamp,stats,toBox} from 'tide/shared.js';
import {kitLeft} from 'tide/field-kits.js';
import {roofHeight} from 'tide/roofs.js';
import {roofGoal} from 'tide/paths.js';
import {aimHeight} from 'tide/moat.js';

export function botLimit(solo,map,capacity){
  const seats=map==='fortress'||(!solo&&capacity!==5)?4:5;
  return seats-(solo?1:2);
}
const crew=[['Nova','rescue'],['Atlas','battery'],['Echo','rescue'],['Juno','battery']];
export function addBots(g,count){
  const used=new Set([...g.players.values()].map(q=>q.character));
  for(let n=0;n<count;n++){
    const [name,kit]=crew[n],character=[0,1,2,3,4].find(k=>!used.has(k));
    used.add(character);
    const p=g.add('bot-'+n,'Bot '+name,kit,'field',character);
    if(!p)break;
    p.bot=true;p.ready=true;
  }
}

// Keep the nearest few candidates, then check cover. Never run a ray test
// for every member of a swarm. Scans are staggered across the squad.
function threat(g,p){
  const choices=[],scores=[];
  let cutoff=34*34;
  for(const e of g.foes){
    if(e.hp<=0||e.rise>.5||e.kind==='wretch'&&!e.awake||!sameLevel(p,e))continue;
    const dx=p.x-e.x,dz=p.z-e.z;
    const score=dx*dx+dz*dz;
    if(score>=cutoff)continue;
    let j=choices.length;
    while(j&&scores[j-1]>score)j--;
    scores.splice(j,0,score);choices.splice(j,0,e);
    if(choices.length>=8){choices.length=scores.length=8;cutoff=scores[7]}
  }
  return choices.find(q=>clear(p,q,0,g.solid));
}

// Put one teammate on a rescue and leave the rest covering the squad.
// Prioritize a human in trouble, then a bot.
function assignment(g,p,all){
  let rescue,cost=Infinity;
  for(const q of all){
    if(q===p||q.hp&&!q.pinned)continue;
    const distance=a=>dist(a,q)+(sameLevel(a,q)?0:10);
    const d=distance(p);
    if(all.some(a=>a!==p&&a.bot&&a.hp&&!a.held&&
      (distance(a)<d-.15||Math.abs(distance(a)-d)<=.15&&a.slot<p.slot)))continue;
    const score=d+(q.bot?1000:0);
    if(score<cost){cost=score;rescue=q}
  }
  const humans=all.filter(q=>!q.bot);
  const lead=humans.find(q=>q.id===g.host&&q.hp)||humans.find(q=>q.hp)||humans[0];
  if(rescue)return {goal:rescue,help:true};
  if(!lead)return {};
  if(g.extracting&&dist(lead,g.arena.mission.exit)<6)return {goal:g.arena.mission.exit};
  if(!lead.hp||lead.pinned)return {goal:lead};
  // Rally during the initial briefing. In combat, reserve distinct work
  // sites and reconsider them on every threat scan. A rescue always wins.
  if(g.phase==='wave'||g.phase==='break'&&g.wave>0){
    const brain=p.brain;
    const claimed=key=>all.some(q=>q!==p&&q.bot&&q.hp&&q.brain?.order===key);
    const pick=(goal,order,work)=>({goal,order,work});
    const danger=brain.enemy;
    if(danger&&dist(p,danger)<4)return pick(null,'cover');
    if(g.arena.id!=='fortress'){
      let job,score=35;
      for(const [j,b] of g.arena.bars.entries()){
        if(b.disabled||b.glass||b.gate!=null||g.bars[j]>=100||claimed('bar'+j)||g.age-g.lastHit[j]<.75)continue;
        const d=dist(p,b);
        if(d>=score||!Number.isFinite(d))continue;
        const side=b.w<b.d?Math.sign(p.x-b.x)||1:0;
        const at={x:b.x+side*1.2,z:b.z+(side?0:Math.sign(p.z-b.z)||1)*1.2,floor:0};
        if(!clear(at,at,.38,g.solid))continue;
        score=d;job=pick(at,'bar'+j,'repair');
      }
      if(job)return job;
    }
    const engineer=p.slot%2===0||!all.some(q=>q.bot&&q.hp&&q.slot%2===0);
    if(engineer&&(p.points>=100||p.bag.wire)&&(!danger||dist(p,danger)>8)&&!g.extracting){
      let job,score=34;
      for(const {pane,anchors} of windows(g.arena).result.values()){
        if(!anchors.length||claimed(pane.key)||g.wires.some(w=>w.key===pane.key&&w.hp>=100))continue;
        const goal=anchors[0].high,d=dist(p,goal)+(sameLevel(p,goal)?0:5);
        if(d<score){score=d;job=pick(goal,pane.key,'window')}
      }
      if(job)return job;
    }
    if(danger)return pick(dist(p,danger)>7?danger:null,'hunt');
    if(g.defense?.hp&&p.slot%2)return pick({...g.defense.site,floor:0},'defend');
    const target=g.foes.find(e=>e.hp>0&&!claimed('hunt'+e.id)&&dist(p,e)<44);
    if(target)return pick(target,'hunt'+target.id);
    const patrol=g.arena.stations;
    if(patrol.length)return pick(patrol[(p.slot+Math.floor(g.age/11))%patrol.length],'patrol');
  }
  // Stay off the player's crosshair. Fall back to the leader's actual
  // position if the formation would put us on the other side of a wall.
  // Two on the flanks, two behind. Looking around while stationary
  // shouldn't cause the whole team to circle the player.
  const side=(p.slot%2?-1:1)*(p.slot<=2?2.2:1.7),back=p.slot<=2?-2.8:2.9;
  if(p.brain.heading==null||lead.speed>1)p.brain.heading=lead.yaw;
  const c=Math.cos(p.brain.heading),s=Math.sin(p.brain.heading);
  const at={x:lead.x+side*c+back*s,z:lead.z-side*s+back*c,floor:lead.floor};
  const open=Math.max(Math.abs(at.x),Math.abs(at.z))<51&&clear(lead,at,.41,g.solid);
  return {goal:open?at:lead};
}

function waypoint(g,p,goal){
  // The street graph connects rooms, ramps and stairs. Roof access uses
  // survivor ladders, including the two-way hatch at Blackpine Station.
  const roof=q=>q.floor>=roofHeight&&g.arena.roofs.find(b=>toBox(q,b)<.4);
  const from=roof(p),to=roof(goal);
  if(from&&from===to)return roofGoal(from,p,goal);
  if(from||to){
    const hatch=g.arena.houses.find(h=>h.hatch)?.hatch;
    if(hatch){
      const end={...hatch,floor:from?roofHeight:hatch.floor};
      if(sameLevel(p,end)&&dist(p,end)<1.25)return {...end,jump:true};
      return from?roofGoal(from,p,end):g.route(p,end);
    }
    if(from){
      const exit=from.access[0];
      if(exit)return dist(p,exit.high)<1.1?exit.low:roofGoal(from,p,exit.high);
    }
    if(to){
      const entry=to.access.reduce((best,q)=>!best||dist(p,q.low)<dist(p,best.low)?q:best,null);
      if(entry){
        if(!p.floor&&dist(p,entry.low)<.65)return {...entry.high,jump:true};
        return g.route(p,entry.low);
      }
    }
  }
  if(sameLevel(p,goal)&&clear(p,goal,.38,g.solid))return goal;
  return g.route(p,goal);
}

export function botInput(g,p,all){
  const i={seq:p.ack+1,yaw:p.yaw,pitch:0,f:0,r:0};
  if(p.held){i.jump=i.seq%7===0;return i}
  if(p.vault)return i;
  const b=p.brain??={};
  if(!b.next||g.age>=b.next){
    b.next=g.age+DT*(b.next?7:3+p.slot);
    b.enemy=threat(g,p);
    const {goal,help,order,work}=assignment(g,p,all);
    b.order=order;b.work=work;b.goal=goal;
    if(!help&&g.phase==='wave'&&b.enemy&&!g.supports.some(s=>s.owner===p.id)){
      if(!p.cargo&&p.points>=devices.sentry.cost&&p.sentryWave!==g.wave){
        g.purchase(p,'sentry');p.sentryWave=g.wave;
      }
      if(p.cargo==='sentry'&&footprint(p,g.arena,g.solid,g.supports))i.deploy=true;
    }
    b.help=help?goal:null;
    b.walk=goal&&(!sameLevel(p,goal)||dist(p,goal)>(help?1.65:.85)||!clear(p,goal,0,g.solid));
    b.point=b.walk?waypoint(g,p,goal):null;
    const stuck=b.walk&&b.last&&dist(p,b.last)<.08&&!p.y;
    b.stuck=stuck?(b.stuck||0)+1:0;
    b.last={x:p.x,z:p.z};
  }
  const q=b.help,enemy=b.enemy?.hp>0?b.enemy:null;
  const near=q&&(!q.hp||q.pinned)&&sameLevel(p,q)&&dist(p,q)<2.3&&clear(p,q,0,g.solid);
  const point=!near&&b.point;
  let dx=0,dz=0;
  if(point){
    dx=point.x-p.x;dz=point.z-p.z;
    const length=Math.hypot(dx,dz);
    if(length>.08){dx/=length;dz/=length}
    else if(point.jump){dx=0;dz=-1}
    else dx=dz=0;
    i.jump=!!point.jump||b.stuck>=3&&i.seq%21===0;
    i.sprint=!!q||length>6;
  }
  if(near)i.use=true;
  if(!q&&b.goal&&sameLevel(p,b.goal)&&dist(p,b.goal)<1.04){
    if(b.work==='repair')i.use=true;
    if(b.work==='window'&&p.itemDelay<=g.age){
      const w=nearbyWindow(p,g.arena,g.wires);
      if(w&&w.hp<100)i.item='wire';
    }
  }
  if(g.phase==='wave'&&p.itemDelay<=g.age&&kitLeft(p,g.wave)>0){
    if(p.kit==='rescue'&&q&&!q.hp&&!q.y&&!q.vault&&sameLevel(p,q)&&dist(p,q)<4.8&&clear(p,q,0,g.solid))i.item='kit';
    if(p.kit==='battery'&&p.loadout.some(a=>a.stock<stats(a).stock*.5))i.item='kit';
  }
  const clip=p.inventory[p.gun],empty=!clip.mag&&!clip.stock;
  const other=p.loadout.findIndex(a=>a!==clip&&(a.mag||a.stock));
  if(empty&&other>=0)i.slot=other+1;
  if(!enemy&&clip.stock&&clip.mag<stats(clip).mag*.5)i.load=true;
  if(enemy&&!near&&!i.jump&&(!q||dist(p,enemy)<4)){
    const d=dist(p,enemy);
    i.yaw=Math.atan2(p.x-enemy.x,p.z-enemy.z);
    const height=aimHeight(enemy,enemy.kind==='warden'?1.65:enemy.kind==='skitter'?.65:1.05);
    i.pitch=clamp(Math.atan2(enemy.floor+(enemy.air||0)+height-p.floor-p.y-1.6,d),-1.42,1.42);
    i.fire=!empty;i.aim=d>7;
    if(empty&&other<0&&d<1.8)i.item='melee';
  }else if(dx||dz)i.yaw=Math.atan2(-dx,-dz);
  const c=Math.cos(i.yaw),s=Math.sin(i.yaw);
  i.f=-dx*s-dz*c;i.r=dx*c-dz*s;
  return i;
}
