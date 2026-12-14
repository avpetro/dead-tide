// Shared survey and prices. Clients submit a site index and a choice ID only.
import {clear,dist} from 'tide/shared.js';
import {roofHeight} from 'tide/roofs.js';

const sites=[];
function add(type,x,z,name,dx=0,dz=1,width=1){
  const floor=type==='roof'||type==='drop'?roofHeight:0;
  sites.push({index:sites.length,type,x,z,floor,dx,dz,width,name,house:0,
    place:'Blackpine Keep',pitch:-Math.atan2(floor+.47,16)});
}
const sides=[[0,-1,'North'],[1,0,'East'],[0,1,'South'],[-1,0,'West']];
for(const [dx,dz,label] of sides)for(const t of [-7.5,7.5])
  add('roof',dx*14-dz*t,dz*14+dx*t,label+' roof pad',dx,dz,2);
for(const [dx,dz,label] of sides)for(const t of [-19.5,-6.5,6.5,19.5])
  add('field',dx*26-dz*t,dz*26+dx*t,label+' perimeter',dx,dz,12.8);
add('radio',4,-6,'Supply radio');
add('drop',0,0,'Roof drop');
export const keepSites=()=>sites;

export const keepCatalog={
  sentry:{name:'Sentry',cost:850,max:220,limit:120,detail:'Automatic · 120 pulses per wave'},
  minigun:{name:'Minigun',cost:425,max:280,limit:160,detail:'Mount with P · 160 shots per wave'},
  comet:{name:'Comet',cost:675,max:250,limit:8,detail:'Mount with P · 8 bursts per wave'},
  wire:{name:'Barbed wire',cost:125,max:145,detail:'Slows and hurts infected passing through'},
  fence:{name:'Fence',cost:225,max:385,detail:'Holds infected back until it breaks'}
};
const choices=ids=>ids.map(id=>({id,...keepCatalog[id]}));
const roof=choices(['sentry','minigun','comet']),field=choices(['wire','fence']);
export function keepChoices(site,keep){
  if(!keep||!site)return [];
  if(site.type==='radio')return keep.ordered||keep.drop||keep.eta>0?[]:
    [{id:'order',name:'Request airdrop',cost:0,detail:'Roof in 12s · one order per wave'}];
  if(site.type==='drop')return keep.drop?
    [{id:'collect',name:'Collect '+keep.weapon,cost:0,detail:'Team ammo, medkits and boards'}]:[];
  const unit=keep.units[site.index];
  if(!unit)return site.type==='roof'?roof:field;
  const out=[];
  if(unit.hp<unit.max)out.push({id:'repair',name:'Repair',detail:'Restore full health',
    cost:Math.ceil(keepCatalog[unit.kind].cost*.5*(unit.max-unit.hp)/unit.max)});
  out.push({id:'remove',name:'Dismantle',cost:0,detail:'Builder only · no refund'});
  return out;
}
export function nearKeep(p,keep,solid){
  if(!keep||!p||p.hp<=0||p.held||p.post!=null||p.vault||p.shove||(p.y||0)>.1)return;
  let best=2.35,result;
  for(const q of sites){
    if(Math.abs(p.floor-q.floor)>.05||q.type==='drop'&&!keep.drop)continue;
    const d=dist(p,q);
    if(d>=best)continue;
    // The radio has its own collider, so test up to the edge of the desk.
    const end=q.type==='radio'&&d>.85?{x:q.x+(p.x-q.x)*.85/d,z:q.z+(p.z-q.z)*.85/d}:q;
    if((q.type==='radio'&&d<=.85)||clear(p,end,.02,solid)){best=d;result=q}
  }
  return result;
}
