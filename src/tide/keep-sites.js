// Shared survey and prices. Clients submit a site index and a choice ID only.
import {clear,dist} from 'tide/shared.js';
import {atStore,radioDesk} from 'tide/stores.js';
import {roofHeight} from 'tide/roofs.js';

const sites=[];
function add(type,x,z,name,dx=0,dz=1,width=1){
  const floor=type==='roof'||type==='drop'||type==='helipad'?roofHeight:0;
  sites.push({index:sites.length,type,x,z,floor,dx,dz,width,name,house:0,
    place:'Blackpine Station',pitch:-Math.atan2(floor+.47,16)});
}
const sides=[[0,-1,'North'],[1,0,'East'],[0,1,'South'],[-1,0,'West']];
for(const [dx,dz,label] of sides)for(const t of [-6.6,6.6])
  add('roof',dx*12-dz*t,dz*12+dx*t,label+' roof pad',dx,dz,2);
for(const [dx,dz,label] of sides)for(const t of [-19.5,-6.5,6.5,19.5])
  add('field',dx*26-dz*t,dz*26+dx*t,label+' perimeter',dx,dz,12.8);
add('radio',radioDesk.x,radioDesk.z,'Supply radio');
add('drop',4,0,'Roof drop');
add('helipad',0,0,'Drone helipad');
export const keepSites=()=>sites;

// A wire point buys one crossing. A full group takes five fence points
// every half second. The menu quotes this sustained rate for normal packs.
// Wire uses the same strength and release time for simulation and shop cards.
export const wireTiers=[80,83,86,88,90].map((slow,i)=>({slow,pace:(100-slow)/100,tail:2+i*.5}));
const fieldDetail=(kind,max,level=0)=>kind==='wire'?
  max+' crossings · '+wireTiers[level].slow+'% slower · '+wireTiers[level].tail+'s after':
  'Holds a pack for about '+max/10+'s';
function fieldItem(kind,name,cost,upgrades,capacity){
  const max=capacity[0];
  return {name,cost,upgrades,capacity,max,detail:fieldDetail(kind,max)};
}
export const keepCatalog={
  sentry:{name:'Sentry',cost:1450,upgrades:[1100,1800],max:220,detail:'Automatic · Unlimited ammo'},
  minigun:{name:'Minigun',cost:425,upgrades:[325,550],max:280,limit:160,detail:'Mount with P · 160 shots per wave'},
  comet:{name:'Comet',cost:675,upgrades:[500,850],max:250,limit:8,detail:'Mount with P · 8 bursts per wave'},
  wire:fieldItem('wire','Barbed wire',125,[250,500,1000,1900],[45,100,180,300,500]),
  fence:fieldItem('fence','Fence',225,[425,850,1650,3000],[160,320,600,1000,1500])
};
export function defenseStats(kind,level=0){
  const {max,limit=0,capacity}=keepCatalog[kind],power=1+level*.25;
  return {max:capacity?capacity[level]:Math.round(max*(1+level*.5)),limit:limit*power,power};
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
  if(site.type==='drop')return keep.drop||deliveryFor(keep,p)?.eta===0?
    [{id:'collect',name:'Collect supplies',cost:0,detail:'East roof'}]:[];
  if(site.type==='helipad'){
    const n=keep.drones?.length||0;
    return n>=2?[]:[
      {id:'patrol'+(n+1),name:'Strike drone',cost:4500,detail:'High damage · one target at a time'},
      {id:'frost'+(n+1),name:'Patrol drone',cost:4500,detail:'Half damage · slows up to 6 infected'}
    ];
  }
  const unit=keep.units[site.index];
  if(!unit){
    if(site.type==='roof')return roof;
    const saved=keep.rebuild?.[site.index];
    if(!saved)return field;
    return field.map(c=>c.id===saved.kind?{
      ...c,max:c.capacity[saved.level],level:saved.level,name:'Rebuild '+c.name+' · T'+(saved.level+1),
      detail:fieldDetail(c.id,c.capacity[saved.level],saved.level)
    }:c);
  }
  const out=[];
  if(unit.hp<unit.max)out.push({id:'repair',name:'Repair',detail:'Restore full health',
    cost:Math.ceil(keepCatalog[unit.kind].cost*.5*(unit.max-unit.hp)/unit.max)});
  const level=unit.level||0,cost=keepCatalog[unit.kind].upgrades[level];
  if(cost){
    const {max,limit}=defenseStats(unit.kind,level+1);
    const detail=site.type==='field'?fieldDetail(unit.kind,max,level+1)+' · Full repair':
      'Full '+max+' HP · +25% base damage · '+(unit.kind==='sentry'?'Unlimited ammo':
      limit+(unit.kind==='comet'?' charges':' rounds'));
    out.push({id:'upgrade'+(level+1)+'-'+unit.kind,name:'Upgrade to tier '+(level+2),cost,detail});
  }
  out.push({id:'remove',name:'Dismantle',cost:0,detail:'Builder only · no refund'});
  return out;
}
export function nearKeep(p,keep,solid){
  if(!keep||!p||p.hp<=0||p.held||p.post!=null||p.vault||p.shove||(p.y||0)>.1)return;
  let best=2.35,result;
  for(const q of sites){
    if(Math.abs(p.floor-q.floor)>.05)continue;
    if(q.type==='drop'&&!keep.drop&&!keep.eta&&!deliveryFor(keep,p))continue;
    const d=dist(p,q);
    if(d>=best)continue;
    // The shop and the authoritative order handler use the same front
    // and side approach test, even at the outer corners of the desk.
    if(q.type==='radio'?atStore(p,'fortress'):clear(p,q,.02,solid)){best=d;result=q}
  }
  return result;
}
