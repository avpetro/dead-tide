// The host prices the order when it is placed. Only the landing grants
// inventory. Bind purchases to a weapon ID, never the currently held slot.
import {armorCosts,speedCosts,forgeCosts,stats,guns} from 'tide/shared.js';
import {quote,fit} from 'tide/attachments.js';
import {devices,perks,plan} from 'tide/loadouts.js';

export function cargoGoods(lines){
  const goods={};
  for(const line of lines)for(const [key,n] of Object.entries(line.goods||{}))goods[key]=(goods[key]||0)+n;
  return goods;
}

// All requests received during the approach share one flight and timestamp.
// No wall clock or per-client timers. The aircraft leaves five seconds later.
export function bookFlight(g){
  const k=g.keep;
  if(!k.flight||g.age+1e-6>=k.flight.at+5)k.flight={at:g.age+12};
  if(g.age+1e-6<k.flight.at)return k.flight.at;
  // Let the previous helicopter depart before the next approach starts.
  // Requests during fly-out join the next load without interrupting audio.
  k.nextFlight??={at:k.flight.at+17};
  return k.nextFlight.at;
}

export function equipmentOrder(p,id,lines){
  const duplicate={blocked:'Already aboard this flight'};
  if(id==='armor'||id==='speed'){
    if(lines.some(l=>l.id===id))return duplicate;
    const armor=id==='armor',stat=armor?'armor':'mobility',level=p[stat];
    const cost=(armor?armorCosts:speedCosts)[level];
    return cost==null?{blocked:'Maximum level'}:{cost,stat,level,name:(armor?'Armor':'Speed')+' · Lv '+(level+1)};
  }
  if(id==='forge'){
    const target=p.gun,clip=p.inventory[target];
    if(!clip||target==='rocket')return {blocked:'Choose slot 1 or 2 to upgrade'};
    if(lines.some(l=>l.id===id&&l.target===target))return duplicate;
    const cost=forgeCosts[clip.level];
    return cost==null?{blocked:'Maximum level'}:{cost,target,level:clip.level,name:guns[target].name+' · Lv '+(clip.level+1)};
  }
  const mod=quote(p,id);
  if(mod){
    if(!mod.cost||mod.equipped)return;
    const target=mod.clip.id;
    if(lines.some(l=>l.target===target&&l.part===mod.key))return {blocked:'One part per slot per flight'};
    return {cost:mod.cost,target,part:mod.key,name:guns[target].name+' · '+mod.part.name};
  }
  const loadout=plan(p,id);
  if(!loadout)return;
  if(loadout.blocked)return {blocked:loadout.blocked};
  const kit=!!loadout.pair,device=Object.hasOwn(devices,id),perk=Object.hasOwn(perks,id);
  if(lines.some(l=>l.kit||kit&&(l.device||l.perk)||l.device&&device))
    return {blocked:'Collect the pending loadout first'};
  if(kit&&lines.some(l=>loadout.pair.includes(l.id)))return {blocked:'A weapon in this kit is already inbound'};
  if(perk){
    const booked=lines.filter(l=>l.perk);
    if(booked.some(l=>l.id===id))return duplicate;
    if(booked.length+loadout.list.length>2)return {blocked:'Two perk slots already reserved'};
  }
  // Existing unlocks, returning equipment and switching slots stay instant.
  // A kit can still include new stock after an unused charge was traded in.
  const trade=!perk&&p.cargo!==loadout.cargo?p.cargo:'';
  const newStock=loadout.cost+(devices[trade]?.cost||0)>0;
  if(!newStock)return;
  return {cost:loadout.cost,trade:kit?p.cargo:trade,kit,perk,device,pair:loadout.pair,
    name:kit?'Saved loadout':device?devices[id].name:perks[id].name};
}

// The owner may be using another slot or have received a free unlock by
// touchdown. Never spend the balance again or lose an inapplicable line.
export function deliverEquipment(g,p,line,shared){
  const {id,stat,level,target}=line;
  if(stat){
    if(p[stat]!==level)return false;
    p[stat]++;
    return true;
  }
  if(id==='forge'){
    const clip=p.inventory[target];
    if(!clip||clip.level!==level)return false;
    clip.level++;
    const {mag,stock}=stats(clip);
    Object.assign(clip,{mag,stock});
    if(p.gun===target)p.reload=0;
    g.emit('forged',{id:p.id,gun:target,text:guns[target].name+' upgraded to level '+clip.level,level:clip.level});
    return true;
  }
  if(line.part){
    const clip=p.inventory[target];
    if(!clip)return false;
    const mod=quote({loadout:[clip]},id);
    if(!mod?.cost||mod.equipped)return false;
    return fit(p,{...mod,cost:0});
  }
  if(line.perk||line.device||line.kit){
    if(line.perk&&p.licenses.includes(id)||line.device&&p.cargo)return false;
    const order=plan(p,id);
    if(!order||order.blocked)return false;
    // An abandoned loadout cannot charge the collector for items the
    // original owner had already unlocked, or consume their support.
    if(shared&&(order.cost>line.cost+(devices[line.trade]?.cost||0)||line.kit&&p.cargo))return false;
    const paid=line.cost+(devices[line.trade]?.cost||0);
    if(!shared&&paid>order.cost)p.points+=paid-order.cost;
    g.applyLoadout(p,order);
    return true;
  }
  return null;
}
