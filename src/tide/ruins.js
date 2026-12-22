// Sparse, immutable house records are the only destruction data on the wire.
// Reconstruct collision, access and objectives identically on every peer.
import {arenaFor,storey,inside,toBox,clamp,layers,solids,R} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';
import {buildGraph} from 'tide/paths.js';
import {entries} from 'tide/trail.js';

const cache=new Map(),views=new WeakMap();
const height=2.24;
const disabled=(s,ruins)=>ruins?.[s.house]?.down;
const affectedKinds=new Set(['wall','sill','lintel','barricade','partition','transom','stairwall']);
const belongs=(q,h)=>q.house===h.index||inside(q,h)||h.wings?.some(w=>inside(q,w));
const piece=(b,dx,u,v)=>{
  const p={...b};
  if(dx){p.z0=u;p.z1=v;p.d=v-u;p.z=(u+v)/2}
  else{p.x0=u;p.x1=v;p.w=v-u;p.x=(u+v)/2}
  return p;
};
function cuts(b,c){
  if(b.house!=null&&b.house!==c.house)return false;
  if(b.dx||b.dz?!!b.dx!==!!c.dx:Math.max(b.w,b.d)>.6&&(b.d>b.w)!==!!c.dx)return false;
  const y=b.bottom||0;
  return y<c.floor+3.58&&y+b.h>c.floor&&
    (c.dx?Math.abs(b.x-c.x)<.5&&b.z1>c.z-c.r&&b.z0<c.z+c.r:
          Math.abs(b.z-c.z)<.5&&b.x1>c.x-c.r&&b.x0<c.x+c.r);
}
function split(b,c){
  if(!cuts(b,c))return [b];
  const start=c.dx?b.z0:b.x0,end=c.dx?b.z1:b.x1,mid=c.dx?c.z:c.x;
  const l=Math.max(start,mid-c.r),r=Math.min(end,mid+c.r),out=[];
  if(l-start>.01)out.push(piece(b,c.dx,start,l));
  if(end-r>.01)out.push(piece(b,c.dx,r,end));
  const top=(b.bottom||0)+b.h,base=c.floor+3.58;
  if(top>base+.01)out.push({...piece(b,c.dx,l,r),kind:'lintel',bottom:base,h:top-base});
  return out;
}
function build(base,ruins){
  const lost=base.houses.filter(h=>ruins[h.index]?.down);
  const holes=ruins.flatMap(q=>q&&!q.down?q.holes:[]);
  const rubble=lost.map(h=>{
    const w=h.x1-h.x0,d=h.z1-h.z0;
    return {x:h.x0+w/2,z:h.z0+d/2,w,d,x0:h.x0,x1:h.x1,z0:h.z0,z1:h.z1,
      house:h.index,name:h.name,kind:'rubble',climb:true,h:height,bottom:0};
  });
  const houses=base.houses.filter(h=>!ruins[h.index]?.down);
  const bridges=base.bridges.filter(b=>!b.ends.some(i=>ruins[i]?.down));
  const intact=b=>!b.link||bridges.includes(b.link);
  const roofs=base.roofs.filter(b=>!disabled(b,ruins));
  const ladders=base.ladders.filter(b=>!disabled(b,ruins));
  const rooftop=roofs.flatMap(b=>b.cover);
  const climbs=base.climbs.filter(b=>!lost.some(h=>belongs(b,h))).concat(rubble);
  const bars=base.bars.map(b=>lost.some(h=>belongs(b,h))||holes.some(c=>cuts(b,c))?{...b,disabled:true}:b);
  const fixed=base.fixed.flatMap(b=>{
    if((b.bottom||0)<0)return [b];
    if(!intact(b)||lost.some(h=>belongs(b,h)))return [];
    if(!affectedKinds.has(b.kind))return [b];
    let sub=[b];
    for(const c of holes)if(cuts(b,c))sub=sub.flatMap(v=>split(v,c));
    return sub;
  }).concat(rubble);
  const floors=base.floors.filter(b=>b.bottom<0||intact(b)&&!lost.some(h=>belongs({x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,house:b.house},h)));
  const settle=q=>(q.floor||0)>=0&&lost.some(h=>belongs(q,h))?{...q,floor:lost.some(h=>inside(q,h))?height:0}:q;
  const blocks=fixed.filter(b=>b.kind!=='machine'&&b.kind!=='alarm').concat(bars.filter(b=>!b.disabled));
  const a={...base,pristine:base,houses,bridges,roofs,ladders,rooftop,climbs,bars,blocks,fixed,floors,rubble,
    stations:base.stations.map(settle),sites:base.sites.map(settle),
    mission:{...base.mission,nodes:base.mission.nodes.map(settle),exit:settle(base.mission.exit)},surfaceFind:settle(base.surfaceFind)};
  layers(fixed,houses,climbs,a.ramps,a);
  return a;
}

export function district(id,ruins){
  const a=arenaFor(id);
  if(!ruins?.length)return a;
  const prior=views.get(ruins);
  if(prior?.id===a.id)return prior;
  const key=JSON.stringify(ruins),last=cache.get(a.id);
  const arena=last?.key===key?last.arena:build(a,ruins);
  cache.set(a.id,{key,arena});views.set(ruins,arena);
  return arena;
}

export function resetRuins(game){
  game.ruins=[];game.wear=[];game.lastBreach=new Map();game.arena=arenaFor(game.arena.id);
  game.route=buildGraph(game.arena);game.cases=entries(game.arena);
}
function install(game,states){
  game.ruins=states;
  const a=game.arena=district(game.arena.id,states);
  for(let i=0;i<a.bars.length;i++)if(a.bars[i].disabled){
    game.bars[i]=0;game.repair[i]=0;
  }
  if(game.wires?.length)game.wires=game.wires.filter(w=>a.fixed.upper.some(b=>
    b.kind==='sill'&&Math.abs(b.x-w.x)<.04&&Math.abs(b.z-w.z)<.04));
  game.cases=entries(a);game.solid=solids(a,game.bars,game.wires);game.route=buildGraph(a);
  for(const e of game.foes){e.edge=e.goal=null;e.repath=0}
}

// Only geometry owned by a destructible building participates. Long spans
// keep local damage in bounded clusters, never in the per-frame payload.
function ownerOf(a,b){
  if(!b||!affectedKinds.has(b.kind))return;
  return a.houses.find(h=>h.index===b.house||h.pieces.includes(b)||
    (b.house==null&&belongs(b,h)));
}
const capacity=72;
export function chipStructure(game,p,b,point,power,pellets){
  if(game.arena.id==='fortress'||!Number.isFinite(power)||!point||point[1]<0)return;
  const h=ownerOf(game.arena,b);
  if(!h||game.ruins[h.index]?.fall||b.kind==='barricade')return;
  const [x,,z]=point,areas=game.wear??=[];
  let cell=areas.find(q=>q.b===b&&Math.hypot(q.x-x,q.z-z)<1.35);
  if(!cell){
    if(areas.length>=capacity)areas.shift();
    cell={b,x,z,wear:0};
    areas.push(cell);
  }
  const threshold=b.kind==='partition'||b.wing!=null?720:1100;
  const prev=cell.wear;
  cell.wear+=Math.min(205,power*Math.sqrt(pellets));
  if(cell.wear>=threshold){
    game.wear=areas.filter(q=>q.b!==b);
    breach(game,h,b,x,z,.99,p.id);
  }else if(prev<threshold*.58&&cell.wear>=threshold*.58){
    game.emit('notice',{id:p.id,text:h.name+'  ·  Wall cracking'});
  }
}
// A direct hit always uses the struck face, even inside an annex or a
// stairwell. A blast in open space cannot excavate a distant facade.
export function damageStructure(game,x,y,z,amount=1,owner){
  if(game.arena.id==='fortress'||y<-.1||y>8.1||!Number.isFinite(x+y+z+amount)||amount<=0)return false;
  let chosen,best=amount>1?.93:1.36;
  for(const b of game.solid){
    if(!affectedKinds.has(b.kind))continue;
    const bottom=b.bottom||0;
    const d=Math.hypot(toBox({x,z},b),y-clamp(y,bottom,bottom+b.h));
    if(d>=best)continue;
    const h=ownerOf(game.arena,b);
    if(!h||game.ruins[h.index]?.fall)continue;
    chosen={h,b};best=d;
  }
  if(!chosen)return false;
  return breach(game,chosen.h,chosen.b,x,z,amount>1?1.7:1.29,owner);
}
function breach(game,h,b,x,z,r,owner){
  const {index:i,name}=h,previous=game.ruins[i];
  if(previous?.fall)return false;
  const hits=(previous?.hits||0)+1;
  const floor=(b.bottom||0)>=storey-.01?storey:0;
  const vertical=b.dx||b.dz?!!b.dx:b.d>b.w;
  const round=n=>Math.round(n*1000)/1000;
  const hole={dx:vertical?(b.dx||1):0,dz:vertical?0:(b.dz||1),floor,r,
    x:round(vertical?b.x:clamp(x,b.x0,b.x1)),z:round(vertical?clamp(z,b.z0,b.z1):b.z),
    house:i};
  const states=game.ruins.slice();
  const fall=hits>=3?+(game.age+3.6).toFixed(3):0;
  states[i]={hits,holes:[...(previous?.holes||[]),hole],fall,down:false};
  if(owner)(game.lastBreach??=new Map()).set(i,owner);
  install(game,states);
  game.emit('breachWall',{x:hole.x,z:hole.z,floor,name,house:i,hits});
  if(fall)game.emit('crumble',{x:hole.x,z:hole.z,floor,name,house:i,fall});
  return true;
}
function collapse(game,h){
  const {index:i,name}=h,states=game.ruins.slice();
  const span=game.arena.bridges.find(b=>b.ends.includes(i));
  states[i]={...states[i],down:true,holes:[]};install(game,states);
  const b=game.arena.rubble.find(q=>q.house===i);
  const on=q=>q&&(q.floor||0)>=0&&(belongs(q,h)||q.floor>=roofHeight&&toBox(q,h)<R);
  const credit=game.players.get(game.lastBreach?.get(i));
  let eliminated=0,lost=0;
  function land(q){
    if(!inside(q,h)&&h.wings?.some(w=>inside(q,w))){q.floor=0;return}
    q.x=clamp(q.x,h.x0+.5,h.x1-.5);q.z=clamp(q.z,h.z0+.5,h.z1-.5);
    q.floor=b.h;
  }
  // Keep the wave playable if the building was a current or future target.
  if(on(game.relay)){game.relay={...game.relay};land(game.relay)}
  for(const p of game.players.values())if(on(p)||p.vault?.house===i){
    land(p);p.vault=null;p.y=p.vy=p.ledge=p.revive=0;
    if(p.hp>0){
      game.downPlayer(p);lost++;
      game.emit('notice',{id:p.id,text:'Caught in the collapse  ·  '+name});
    }
  }
  for(const e of game.foes)if(on(e)||on(e.crossing?.high)||on(e.crossing?.low)){
    // Reset routes which led into a lost storey. A walker outside the
    // footprint must not die merely because its destination disappeared.
    const crushed=on(e);
    if(crushed)land(e);
    else if(e.crossing)e.floor=0;
    e.crossing=e.edge=e.goal=e.targetMount=e.targetDeck=null;e.repath=e.attack=0;e.board=null;
    if(crushed&&e.hp>0){
      e.gate=null;
      if(credit)game.damage(credit,e,e.hp,false,true,'collapse');
      else{
        e.hp=0;
        if(e.kind==='warden'){game.bossDefeated=true;game.emit('vanquish',{strain:e.strain})}
      }
      eliminated++;
    }
  }
  game.foes=game.foes.filter(e=>e.hp>0);
  game.wear=(game.wear||[]).filter(c=>!belongs(c.b,h));
  for(const q of [...game.items,...(game.lures||[])])if(on(q))land(q);
  game.supports=game.supports.filter(q=>!on(q));
  if(span){
    const falling=q=>q.floor===storey&&inside(q,span);
    for(const p of game.players.values())if(falling(p)){
      p.floor=0;p.y=(p.y||0)+storey;p.vault=null;p.vy=Math.min(p.vy||0,0);p.ledge=0;
    }
    for(const q of [...game.foes,...game.items,...(game.lures||[])])if(falling(q))q.floor=0;
    game.supports=game.supports.filter(q=>!falling(q));
  }
  game.emit('collapse',{x:b.x,z:b.z,floor:0,name,house:i,eliminated,lost});
}
export function tickRuins(game){
  if(!game.ruins.length)return;
  for(const h of game.arena.houses){
    const d=game.ruins[h.index];
    if(d?.fall&&game.age+1e-6>=d.fall)collapse(game,h);
  }
}
