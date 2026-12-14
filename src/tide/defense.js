// District defense is a squad objective. Only the room simulation awards it.
// Reserve the old landmark contracts for the rotating weekly expeditions.
import {DT,clear,dist,inside,prices,sameLevel,stats,toBox} from 'tide/shared.js';

function cacheSite(g,h){
  // Pick a clear patch straight through a real doorway. This also guarantees
  // the navigation target is connected to the street, even in a divided room.
  const avoid=[...g.arena.stations,g.arena.alarm,...g.cases];
  let best=-Infinity,site;
  for(const door of h.doors){
    if(door.board)continue;
    const {x,z,dx,dz}=door;
    const entry={x:x-dx*.6,z:z-dz*.6,floor:0};
    for(const depth of [3.8,2.8,4.8,2,5.8])for(const side of [1.6,-1.6,0,2.8,-2.8]){
      const at={x:+(x-dx*depth+dz*side).toFixed(2),z:+(z-dz*depth-dx*side).toFixed(2),floor:0};
      if(!inside(at,h)||toBox(at,h.stair)<1.6||!clear(at,at,.94,g.solid)||!clear(entry,at,.32,g.solid))continue;
      const margin=Math.min(5,...avoid.filter(q=>sameLevel(at,q)).map(q=>dist(q,at)));
      const score=margin-.28*Math.abs(depth-3.8)-(side===0?.35:0)-dist(at,h)*.025;
      if(score>best){site=at;best=score}
    }
  }
  return site;
}
export function initDefense(g){
  g.defense=null;g.holdRoute=null;
  if(g.hunt||g.options.weekly||!g.arena.mission||g.arena.id==='fortress')return;
  // Give players a short run from spawn and a route through every building
  // before the first repeat. The preview and actual wave share the same site.
  const [x,z]=g.arena.starts[0];
  let last={x,z};
  const remaining=g.arena.houses.slice();
  g.holdRoute=[];
  while(remaining.length){
    remaining.sort((a,b)=>dist(last,a)-dist(last,b));
    last=remaining.shift();
    const site=cacheSite(g,last);
    if(site)g.holdRoute.push({...site,index:last.index,name:last.name});
  }
  stageDefense(g,1);
}
export function stageDefense(g,wave){
  if(!g.holdRoute)return;
  const previous=g.defense;
  if(previous?.wave===wave&&location(g,previous))return;
  const available=g.holdRoute.filter(q=>g.arena.houses.some(h=>h.index===q.index)&&!g.ruins?.[q.index]?.fall);
  // Collapse removes only that stop. Preserve the order of the other stops.
  const start=g.holdRoute.indexOf(previous?.site);
  const site=g.holdRoute.slice(start+1).find(q=>available.includes(q))||available[0];
  g.defense=site?{site,wave,hp:100,ticks:0,held:0,inside:0,invaders:0,used:new Set(),
    prize:Math.min(500,175+25*wave),target:{...site,attractor:true}}:null;
  if(previous?.wave===wave&&g.defense)g.defense.used=previous.used;
  g.op.status=site?'defend':'idle';
}
function onSite(p,h){
  return p.hp>0&&p.floor>=0&&(inside(p,h)||h.wings.some(w=>inside(p,w)));
}
function location(g,d){
  return g.arena.houses.find(h=>h.index===d.site.index);
}
function lose(g,d){
  d.hp=0;
  g.emit('dispatch',{text:d.site.name+' lost · no hold bonus'});
}
export function tickDefense(g,alive){
  const d=g.defense;
  if(!d||d.hp<=0)return;
  const h=location(g,d);
  if(!h){
    // A building can collapse while the squad is moving to it. Reassign the
    // preview, but never erase the consequences of a mid-wave collapse.
    if(g.phase==='break')stageDefense(g,d.wave);
    else lose(g,d);
    return;
  }
  d.inside=alive.filter(p=>onSite(p,h)).length;
  if(g.phase!=='wave'||g.wave!==d.wave)return;
  d.ticks++;
  if(d.inside)d.held++;
  d.invaders=0;
  for(const e of g.foes)if(!e.rise&&onSite(e,h))d.invaders++;
  // Empty buildings lose integrity even if the squad kites the whole pack.
  // A staffed building resists a few intruders, but can't ignore a breach.
  const drain=d.inside?Math.min(6,Math.max(0,d.invaders-2*d.inside)*.8):3+Math.min(8,d.invaders*1.5);
  d.hp-=drain*DT;
  if(d.hp<=0)lose(g,d);
}
export function defenseTarget(g,e,t,distance){
  const d=g.defense;
  if(!d||d.inside||!d.hp||g.phase!=='wave'||g.extracting||d.wave!==g.wave||t.attractor||distance<6)return;
  // Split a pack. Specials still hunt their victims. Never override a lure.
  if(e.kind==='walker'||e.kind==='brute'||e.kind==='runner'&&e.id%2===0)return d.target;
}
export function finishDefense(g){
  const d=g.defense;
  if(!d||d.wave!==g.wave||g.extracting||g.left||g.foes.length)return;
  const h=location(g,d);
  // Recheck survivors after the final combat tick, before the break revives
  // anyone. A last-second visit can't make up for abandoning most of a wave.
  const won=d.hp>0&&h&&d.ticks>0&&3*d.held>=2*d.ticks&&
    [...g.players.values()].some(p=>onSite(p,h));
  if(won){
    g.op.done++;
    for(const p of g.players.values())p.points+=d.prize;
  }
  const text=d.site.name+(won?' held · +$'+d.prize+' each':' lost · no hold bonus');
  g.op.lastHold={text,until:g.age+4};
  g.op.events.push({at:Math.floor(g.age),wave:g.wave,text});
  if(g.op.events.length>12)g.op.events.shift();
  if(d.hp>0)g.emit('dispatch',{text});
  if(g.wave===8&&!g.options.endless)g.defense=null;
  else stageDefense(g,g.wave+1);
}
export function defenseState(g){
  const d=g.defense;
  if(!d||g.extracting)return;
  return {...d.site,wave:d.wave,hp:Math.ceil(d.hp),inside:d.inside,invaders:d.invaders,
    control:d.ticks?Math.floor(100*d.held/d.ticks):0,qualified:d.ticks>0&&3*d.held>=2*d.ticks,
    prize:d.prize,used:[...d.used]};
}

export function atCache(p,q,solid){
  return q&&p.hp>0&&!p.held&&!p.vault&&p.post==null&&p.y<.8&&sameLevel(p,q)&&dist(p,q)<2.25&&clear(p,q,0,solid);
}
export function needsAmmo(p){
  return p.loadout.slice(0,2).some(c=>c.mag<stats(c).mag||c.stock<stats(c).stock);
}
export function useDefense(g,p,refill){
  const d=g.defense;
  if(!d?.hp||g.extracting||!['wave','break'].includes(g.phase)||!atCache(p,d.site,g.solid))return false;
  const cost=d.used.has(p.id)?prices.ammo:0;
  let text;
  if(!needsAmmo(p))text='Ammo full';
  else if(p.points<cost)text='Need $'+(cost-p.points)+' more';
  else{
    p.points-=cost;d.used.add(p.id);refill(p);
    text='Ammo refilled · '+(cost?'−$'+cost:'free this wave');
  }
  g.emit('notice',{id:p.id,text});
  return true;
}
