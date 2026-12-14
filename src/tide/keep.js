// Blackpine's authority lives on the same clock as the horde. Static site
// geometry is shared. Clients only receive occupied slots and radio status.
import {dist,guns,stats} from 'tide/shared.js';
import {keepSites,nearKeep,keepChoices,keepCatalog} from 'tide/keep-sites.js';
import {postVisible} from 'tide/holdouts.js';
import {syncComet,supplies} from 'tide/stock.js';

const sites=keepSites();
const stations=sites.filter(q=>q.type==='roof'||q.type==='field').map(q=>({...q,attractor:true}));
const raiders=new Set(['walker','runner','sprinter','brute']);
const rotation=['breaker','ranger','volt','tempest'];
const round=g=>Math.max(1,g.wave+Number(g.phase==='break'));
const equipment=g=>rotation[(round(g)-1)%rotation.length];
const tell=(g,p,text)=>g.emit('notice',{id:p.id,text});
const credit=(g,u)=>g.players.get(u.owner)||g.players.values().next().value;

export function initKeep(g){
  g.keep=g.arena.id==='fortress'?{
    units:stations.map(()=>null),active:[],pads:[],next:0,orderedWave:0,cargo:null
  }:null;
  if(g.keep)keepWave(g);
}
function resetBank(g,q){
  if(q.type!=='roof')return;
  const unit=g.keep.units[q.index];
  g.banks[q.index]={left:unit?keepCatalog[unit.kind].limit:0,ready:0};
}
export function keepWave(g){
  if(g.keep)for(const q of stations)resetBank(g,q);
}
export function keepState(g){
  const k=g.keep;
  if(!k)return;
  return {
    units:k.units.map(u=>u&&{kind:u.kind,hp:u.hp,max:u.max}),
    ordered:!!k.cargo||k.orderedWave===round(g),
    eta:k.cargo&&!k.cargo.landed?Math.max(.1,Math.ceil((k.cargo.at-g.age)*10)/10):0,
    drop:!!k.cargo?.landed,weapon:guns[k.cargo?.weapon||equipment(g)].name
  };
}
function collect(g,p){
  const {weapon}=g.keep.cargo;
  g.keep.cargo=null;
  if(!p.inventory[weapon])g.awardPrimary(p,weapon);
  else if(p.bag.rocket<supplies.rocket.max){p.bag.rocket++;syncComet(p)}
  for(const ally of g.players.values()){
    if(ally.hp<=0)continue;
    for(const clip of ally.loadout.slice(0,2)){
      const {mag,stock}=stats(clip);
      Object.assign(clip,{mag,stock});
    }
    if(ally.gun!=='rocket')ally.reload=0;
    for(const item of ['med','wire'])ally.bag[item]=Math.min(supplies[item].max,ally.bag[item]+1);
  }
  g.emit('cargo',{id:p.id,action:'collect'});
}
function setStation(g,q,unit){
  const k=g.keep;
  k.units[q.index]=unit;
  k.active=stations.filter(site=>k.units[site.index]);
  k.pads=k.active.filter(site=>site.type==='roof');
  resetBank(g,q);
  if(!unit)for(const p of g.players.values())if(p.post===q.index)p.post=null;
}
export function keepAction(g,p,choice){
  if(!g.keep||g.paused||!['break','wave'].includes(g.phase)||typeof choice!=='string')return;
  const state=keepState(g),q=nearKeep(p,state,g.solid);
  if(!q)return;
  const option=keepChoices(q,state).find(o=>'keep:'+q.index+':'+o.id===choice);
  if(!option)return tell(g,p,'Station updated  ·  Check available options');
  if(p.points<option.cost)return tell(g,p,'Need $'+(option.cost-p.points)+' more');
  const {id}=option;
  if(id==='order'){
    g.keep.cargo={at:g.age+12,weapon:equipment(g),id:p.id,landed:false};
    g.keep.orderedWave=round(g);
    g.emit('cargo',{id:p.id,action:'order'});
    return;
  }
  if(id==='collect')return collect(g,p);
  const unit=g.keep.units[q.index];
  let action=id;
  if(id==='remove'){
    if([...g.players.values()].some(a=>a.post===q.index))return tell(g,p,'Post occupied');
    if(unit.owner!==p.id&&g.players.has(unit.owner))return tell(g,p,'Only the builder can dismantle this');
    setStation(g,q,null);
  }else if(id==='repair')unit.hp=unit.max;
  else{
    action='place';
    const {max}=keepCatalog[id];
    setStation(g,q,{kind:id,owner:p.id,max,hp:max});
  }
  p.points-=option.cost;
  g.emit('build',{id:p.id,post:q.index,kind:unit?.kind||id,action});
}

// Only the designated attackers abandon a distant player to climb to a pad.
// Close targets and diversion effects retain priority.
export function keepTarget(g,e,t,d){
  if(!g.keep?.pads.length||e.order%5!==1||d<=2.2||t.attractor||g.alarm>0||
    !raiders.has(e.kind))return null;
  let target,best=Infinity;
  for(const q of g.keep.pads){
    const r=(q.x-e.x)**2+(q.z-e.z)**2;
    if(r<best){target=q;best=r}
  }
  return target;
}

function dormant(e){
  return e.hp<=0||e.gate||e.rise>0||e.kind==='wretch'&&!e.awake;
}
function pulse(g,q,u){
  const bank=g.banks[q.index];
  if(!bank.left||bank.ready>g.age)return;
  let target,best=31*31;
  for(const e of g.foes){
    if(dormant(e))continue;
    const dx=e.x-q.x,dz=e.z-q.z,dy=(e.floor||0)+(e.air||0)-q.floor;
    const r=dx*dx+dz*dz+dy*dy;
    if(r>=best||dy< -1.6&&dx*q.dx+dz*q.dz<.4)continue;
    if(!postVisible(q,e,g.solid,g.arena))continue;
    target=e;best=r;
  }
  const owner=credit(g,u);
  if(!target||!owner)return;
  bank.left--;bank.ready=g.age+.29;
  g.emit('assist',{device:'pad'+q.index,post:q.index,x:q.x,z:q.z,floor:q.floor,
    point:[target.x,1.08+(target.floor||0)+(target.air||0),target.z]});
  g.damage(owner,target,27+Math.min(25,g.wave*2),false,true,'sentry');
}
function contact(g,q,u,e){
  if(dormant(e)||e.crossing||Math.abs((e.floor||0)+(e.air||0)-q.floor)>1.1)return;
  const dx=e.x-q.x,dz=e.z-q.z;
  if(q.type==='field'){
    if(Math.abs(dx*q.dx+dz*q.dz)>1.16||Math.abs(dz*q.dx-dx*q.dz)>q.width*.5+.12)return;
    if(u.kind==='wire')e.slowUntil=g.age+.45;
    else if(e.kind!=='warden'&&!e.act)e.blockedUntil=g.age+.13;
  }else if(dx*dx+dz*dz>2.05**2)return;
  if(e.nextSiege>g.age)return;
  e.nextSiege=g.age+(g.buffs.freeze>0?1.5:.76);
  if(!e.act&&!e.victim&&e.kind!=='warden')e.attack=.4;
  const impact=e.kind==='warden'?120:e.kind==='brute'?53:24;
  u.hp-=impact;
  if(u.kind==='wire'){
    const owner=credit(g,u);
    if(owner)g.damage(owner,e,22+Math.min(24,2*g.wave),false,true,'wire');
  }
  if(u.hp<=0){
    setStation(g,q,null);
    g.emit('build',{id:u.owner,post:q.index,kind:u.kind,action:'destroy'});
  }
}
export function tickKeep(g){
  const k=g.keep;
  if(!k||g.paused)return;
  if(k.cargo&&!k.cargo.landed&&k.cargo.at<=g.age+1e-6){
    k.cargo.landed=true;
    g.emit('cargo',{id:k.cargo.id,action:'land'});
  }
  // Run local contact checks at 10 Hz over built stations only. Even a fast
  // runner crosses a field strip in several checks. No path grid rebuilds.
  if(g.phase!=='wave'||g.age+1e-6<k.next)return;
  k.next=g.age+.1;
  for(const q of k.active){
    const unit=k.units[q.index];
    if(unit.kind==='sentry')pulse(g,q,unit);
    for(const e of g.foes){
      contact(g,q,unit,e);
      if(unit.hp<=0)break;
    }
  }
}
