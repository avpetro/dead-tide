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
    const {goal,help}=assignment(g,p,all);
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
