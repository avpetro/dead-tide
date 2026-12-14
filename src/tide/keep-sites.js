// Shared survey and prices. Clients submit a site index and a choice ID only.
import {clear,dist} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';

const sites=[];
function add(type,x,z,name,dx=0,dz=1,width=1){
  const floor=type==='roof'||type==='drop'||type==='delivery'||type==='helipad'?roofHeight:0;
  sites.push({index:sites.length,type,x,z,floor,dx,dz,width,name,house:0,
    place:'Blackpine Station',pitch:-Math.atan2(floor+.47,16)});
}
const sides=[[0,-1,'North'],[1,0,'East'],[0,1,'South'],[-1,0,'West']];
for(const [dx,dz,label] of sides)for(const t of [-6.6,6.6])
  add('roof',dx*12-dz*t,dz*12+dx*t,label+' roof pad',dx,dz,2);
for(const [dx,dz,label] of sides)for(const t of [-19.5,-6.5,6.5,19.5])
  add('field',dx*26-dz*t,dz*26+dx*t,label+' perimeter',dx,dz,12.8);
add('radio',4,-6,'Supply radio');
add('drop',4,0,'Roof drop');
add('delivery',-4,0,'Trader delivery');
add('helipad',0,0,'Drone helipad');
export const keepSites=()=>sites;

export const keepCatalog={
  sentry:{name:'Sentry',cost:1450,upgrades:[1100,1800],max:220,limit:120,detail:'Automatic · 120 pulses per wave'},
  minigun:{name:'Minigun',cost:425,upgrades:[325,550],max:280,limit:160,detail:'Mount with P · 160 shots per wave'},
  comet:{name:'Comet',cost:675,upgrades:[500,850],max:250,limit:8,detail:'Mount with P · 8 bursts per wave'},
  wire:{name:'Barbed wire',cost:125,upgrades:[100,175],max:145,detail:'Slows and hurts infected passing through'},
  fence:{name:'Fence',cost:225,upgrades:[175,300],max:385,detail:'Holds infected back until it breaks'}
};
// Gain a fixed fraction of the base stats at each tier, avoiding compounded
// rounding and keeping both the menu and the wave reset on the same formula.
export function defenseStats(kind,level=0){
  const {max,limit=0}=keepCatalog[kind],power=1+level*.25;
  return {max:Math.round(max*(1+level*.5)),limit:limit*power,power};
}
const choices=ids=>ids.map(id=>({id,...keepCatalog[id]}));
const roof=choices(['sentry','minigun','comet']),field=choices(['wire','fence']);
export function deliveryFor(keep,p){
  const own=keep?.deliveries?.find(d=>d.id===p?.id);
  if(own?.eta===0)return own;
  const shared=keep?.deliveries?.find(d=>d.id===null);
  return shared?.eta===0?shared:own||shared;
}
export function keepChoices(site,keep,p){
  if(!keep||!site)return [];
  if(site.type==='radio')return keep.ordered||keep.drop||keep.eta>0?[]:
    [{id:'order',name:'Request airdrop',cost:0,detail:'Roof in 12s · one order per wave'}];
  if(site.type==='drop')return keep.drop?
    [{id:'collect',name:'Collect '+keep.weapon,cost:0,detail:'Team ammo, medkits and boards'}]:[];
  if(site.type==='delivery'){
    const pod=deliveryFor(keep,p);
    return pod?.eta===0?[{id:'claim',name:'Collect order',cost:0,detail:'Already paid'}]:[];
  }
  if(site.type==='helipad'){
    const n=keep.drones?.length||0;
    return n>=2?[]:[
      {id:'patrol'+(n+1),name:'Arc drone',cost:4500,detail:'High damage · one target at a time'},
      {id:'frost'+(n+1),name:'Frost drone',cost:4500,detail:'Half damage · slows up to 6 infected'}
    ];
  }
  const unit=keep.units[site.index];
  if(!unit)return site.type==='roof'?roof:field;
  const out=[];
  if(unit.hp<unit.max)out.push({id:'repair',name:'Repair',detail:'Restore full health',
    cost:Math.ceil(keepCatalog[unit.kind].cost*.5*(unit.max-unit.hp)/unit.max)});
  const level=unit.level||0,cost=keepCatalog[unit.kind].upgrades[level];
  if(cost){
    const {max,limit}=defenseStats(unit.kind,level+1);
    const detail=limit?limit+' charges · +25% base damage':
      unit.kind==='wire'?'+25% base damage and slow time':'Blocks '+10*(level+1)+'% of damage';
    out.push({id:'upgrade'+(level+1)+'-'+unit.kind,name:'Upgrade to tier '+(level+2),cost,
      detail:'Full '+max+' HP · '+detail});
  }
  out.push({id:'remove',name:'Dismantle',cost:0,detail:'Builder only · no refund'});
  return out;
}
export function nearKeep(p,keep,solid){
  if(!keep||!p||p.hp<=0||p.held||p.post!=null||p.vault||p.shove||(p.y||0)>.1)return;
  let best=2.35,result;
  for(const q of sites){
    if(Math.abs(p.floor-q.floor)>.05||q.type==='drop'&&!keep.drop)continue;
    if(q.type==='delivery'&&!deliveryFor(keep,p))continue;
    const d=dist(p,q);
    if(d>=best)continue;
    // The radio has its own collider, so test up to the edge of the desk.
    const end=q.type==='radio'&&d>.85?{x:q.x+(p.x-q.x)*.85/d,z:q.z+(p.z-q.z)*.85/d}:q;
    if((q.type==='radio'&&d<=.85)||clear(p,end,.02,solid)){best=d;result=q}
  }
  return result;
}
