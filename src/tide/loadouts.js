import {moatDepth} from 'tide/moat.js';
// One source of prices and eligibility for the shop, local host and co-op.
import {storeFor} from 'tide/stores.js';
import {depth} from 'tide/underground.js';
import {roofHeight,roofMount} from 'tide/roofs.js';
import {guns,prices,inside,storey,dist,layer,clear,sameLevel,toBox,LIMIT} from 'tide/shared.js';

export const perks={
  medic:{name:'First responder',cost:250,desc:'Recover health after 2s and revive teammates twice as fast.'},
  salvage:{name:'Scavenger',cost:350,desc:'Earn an extra $5 per personal kill and $3 per assist.'},
  engineer:{name:'Engineer',cost:400,desc:'Support lasts 50% longer. Rebuild boards twice as fast.'},
  chance:{name:'Second wind',cost:1050,desc:'Survive one fatal hit per wave with 35 health and brief protection.'}
};
export const devices={
  sentry:{name:'Minigun sentry',cost:510,life:20,reach:14,desc:'5s of overdrive at first contact, then sustained cover. Battery resets overdrive once.'},
  rescue:{name:'Rescue drone',cost:350,life:24,reach:5,desc:'Flies in, heals the squad and revives downed allies nearby.'},
  cache:{name:'Supply cache',cost:200,life:28,reach:4,desc:'Replenishes both ammo reserves for nearby allies every 4s.'}
};
export const defaults=[
  {name:'Holdout',code:'kit:spark,ripper,sentry'},
  {name:'Rescue',code:'kit:ripper,spark,rescue,medic'},
  {name:'Salvage',code:'kit:breaker,ripper,cache,salvage,engineer'}
];
export function kitOf(p){
  return 'kit:'+[...p.loadout.slice(0,2).map(g=>g.id),p.cargo||'-',...p.perks].join(',');
}
export function parseKit(code){
  if(typeof code!=='string'||code.length>92||!code.startsWith('kit:'))return;
  const [a,b,cargo,...list]=code.slice(4).split(',');
  if(a===b||!Object.hasOwn(guns,a)||!Object.hasOwn(guns,b)||guns[a].special||guns[b].special)return;
  if(cargo!=='-'&&!Object.hasOwn(devices,cargo))return;
  if(list.length>2||new Set(list).size!==list.length||list.some(k=>!Object.hasOwn(perks,k)))return;
  return {pair:[a,b],cargo:cargo==='-'?'':cargo,list};
}
export const lifetime=(id,p)=>devices[id].life*(p.perks.includes('engineer')?1.5:1);
export function plan(p,code){
  if(typeof code!=='string'||code.length>92)return;
  let cargo=p.cargo,list=p.perks.slice(),pair=null,text;
  if(code.startsWith('kit:')){
    const q=parseKit(code);if(!q)return;
    ({cargo,list,pair}=q);text='Loadout equipped';
  }else if(Object.hasOwn(perks,code)){
    if(list.includes(code))list=list.filter(k=>k!==code);
    else if(list.length===2)return {blocked:'Unequip a perk first'};
    else list.push(code);
    text=perks[code].name+(list.includes(code)?' active':' stored');
  }else if(Object.hasOwn(devices,code)){
    cargo=cargo===code?'':code;text=cargo?devices[cargo].name+' ready  ·  Press V to deploy':'Support returned';
  }else return;
  // An undeployed charge is tradeable at face value. Deployed assets have
  // already consumed it. Purchases and saved combinations settle atomically.
  let cost=(devices[cargo]?.cost??0)-(devices[p.cargo]?.cost??0);
  for(const k of list)if(!p.licenses.includes(k))cost+=perks[k].cost;
  if(pair)for(const k of pair)if(!(p.owned?.includes(k)||p.inventory?.[k]))cost+=prices[k];
  return {list,cargo,pair,cost,text};
}

// Find a usable footprint on the survivor's actual level. The same
// test drives the preview as well as the host placement check.
export function footprint(p,a,solid,placed,yaw=p.yaw){
  if(p.vault||p.y>.025||!p.hp)return;
  const floor=p.floor||0;
  const house=floor===storey?(a.houses.find(h=>inside(p,h))||a.bridges?.find(b=>inside(p,b))):null;
  const roof=floor>=roofHeight&&a.roofs?.find(b=>inside(p,b));
  const deck=roof?(floor>roofHeight?roofMount(roof,p):roof):
    floor>0&&!house&&solid.platforms.find(b=>b.h===floor&&inside(p,b));
  if(deck?.slope)return;
  if(floor!==0&&floor!==-depth&&!house&&!deck)return;
  const edges=house||deck;
  const walls=layer(p,solid);
  for(const l of [2.2,1.7,1.2,.88]){
    const q={x:p.x-l*Math.sin(yaw),z:p.z-l*Math.cos(yaw),floor};
    // Keep the outer edge of a deployed support off the water as well.
    if(!floor&&a.id==='fortress'&&(moatDepth(q.x,q.z)>0||
      moatDepth(q.x-.43,q.z)>0||moatDepth(q.x+.43,q.z)>0||
      moatDepth(q.x,q.z-.43)>0||moatDepth(q.x,q.z+.43)>0))continue;
    // Beside a counter the support is slightly wider than the survivor.
    // Nudge it onto the clear side of that edge, then check the full
    // footprint and the line of sight as usual on both client and host.
    const post=storeFor(a),counter=post?.body;
    if(counter?.kind==='vendor'&&floor===0&&toBox(q,counter)<.45){
      const normal=(q.x-counter.x)*post.dx+(q.z-counter.z)*post.dz;
      const edge=(post.dx?counter.w:counter.d)/2;
      if(normal>=edge+.27){
        const pad=edge+.46-normal;
        q.x+=post.dx*pad;q.z+=post.dz*pad;
      }
    }
    if(Math.max(Math.abs(q.x),Math.abs(q.z))>LIMIT-.48)continue;
    if(edges&&(q.x<edges.x0+.45||q.x>edges.x1-.45||q.z<edges.z0+.45||q.z>edges.z1-.45))continue;
    if(a.ramps.some(b=>toBox(q,b)<.54)||a.houses.some(h=>floor>=0&&toBox(q,h.stair)<.54))continue;
    if(floor<0&&!a.under.tiles.some(b=>inside(q,b)))continue;
    if(placed.some(b=>sameLevel(q,b)&&dist(q,b)<1.05))continue;
    if(a.stations.some(b=>sameLevel(q,b)&&dist(q,b)<1))continue;
    if(walls.some(b=>toBox(q,b)<.45)||!clear(p,q,.09,walls))continue;
    return q;
  }
}
