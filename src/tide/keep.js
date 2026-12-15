import {tickAcid} from 'tide/canker.js';
import {aimHeight} from 'tide/moat.js';
// Blackpine's authority lives on the same clock as the horde. Static site
// geometry is shared. Clients only receive occupied slots and radio status.
import {guns,prices,stats} from 'tide/shared.js';
import {keepSites,nearKeep,keepChoices,defenseStats,deliveryFor,wireTiers} from 'tide/keep-sites.js';
import {dronePose} from 'tide/drone-flight.js';
import {postVisible} from 'tide/holdouts.js';
import {stockOrder,syncComet,supplies} from 'tide/stock.js';
import {manifest} from 'tide/field-kits.js';
import {cargoGoods,equipmentOrder,deliverEquipment,bookFlight} from 'tide/radio-orders.js';

const sites=keepSites();
const helipad=sites.find(q=>q.type==='helipad');
const stations=sites.filter(q=>q.type==='roof'||q.type==='field').map(q=>({...q,attractor:true}));
const raiders=new Set(['walker','runner','sprinter','brute']);
const rotation=['breaker','ranger','volt','tempest'];
const round=g=>Math.max(1,g.wave+Number(g.phase==='break'));
const equipment=g=>rotation[(round(g)-1)%rotation.length];
const tell=(g,p,text)=>g.emit('notice',{id:p.id,text});
const credit=(g,u)=>g.players.get(u.owner)||g.players.values().next().value;

export function initKeep(g){
  g.keep=g.arena.id==='fortress'?{
    units:stations.map(()=>null),active:[],pads:[],drones:[],next:0,orderedWave:0,cargo:null,shared:[],
    scan:0,rebuild:new Map()
  }:null;
  if(g.keep){
    for(const p of g.players.values())p.shipment=null;
    keepWave(g);
  }
}
function resetBank(g,q){
  if(q.type!=='roof')return;
  const unit=g.keep.units[q.index];
  g.banks[q.index]={left:unit?unit.limit:0,ready:0};
}
export function keepWave(g){
  if(!g.keep)return;
  g.keep.acid=[];g.keep.nextAcid=0;
  for(const q of stations)resetBank(g,q);
}
// Surviving field sites recover a quarter of their full durability on
// wave clear. No free reinstallation and no changes to roof equipment.
export function serviceField(g){
  if(!g.keep)return;
  for(const q of g.keep.active){
    if(q.type!=='field')continue;
    const u=g.keep.units[q.index];
    if(u.hp<=0)continue;
    u.hp=Math.min(u.max,u.hp+Math.round(u.max/4));
    u.hit=u.strike=undefined;
  }
}
export function keepState(g){
  const k=g.keep;
  if(!k)return;
  const deliveries=[];
  const describe=(id,{at,landed,lines})=>deliveries.push({
    id,eta:landed?0:Math.max(.1,Math.ceil((at-g.age)*10)/10),
    items:lines.map(line=>line.id),names:lines.map(line=>line.name),
    targets:lines.map(line=>line.target||null),goods:cargoGoods(lines)
  });
  for(const p of g.players.values())if(p.shipment)describe(p.id,p.shipment);
  if(k.shared.length)describe(null,k.shared[0]);
  const rebuild=k.rebuild.size?{}:null;
  for(const [i,saved] of k.rebuild)rebuild[i]={...saved};
  return {
    ...(rebuild?{rebuild}:{}),
    ...(g.phase==='wave'&&k.acid?.length?{acid:k.acid.map(q=>q.fx)}:{}),
    ...(k.flight?{flight:{at:k.flight.at}}:{}),
    deliveries,drones:k.drones.map(({slot,launched,frost})=>frost?{slot,launched,frost}:{slot,launched}),
    units:k.units.map(u=>u&&{kind:u.kind,hp:u.hp,max:u.max,level:u.level,
      builder:g.players.get(u.owner)?.slot,...(u.hit>g.age-2?{attacked:true}:{})}),
    ordered:!!k.cargo||k.orderedWave===round(g),
    eta:k.cargo&&!k.cargo.landed?Math.max(.1,Math.ceil((k.cargo.at-g.age)*10)/10):0,
    drop:!!k.cargo?.landed,weapon:guns[k.cargo?.weapon||equipment(g)].name
  };
}
function fullAmmo(p){
  return p.loadout.slice(0,2).every(c=>c.mag===stats(c).mag&&c.stock===stats(c).stock);
}
function refill(p){
  for(const clip of p.loadout.slice(0,2)){
    const {mag,stock}=stats(clip);
    Object.assign(clip,{mag,stock});
  }
  if(p.gun!=='rocket')p.reload=0;
}

function requestSquad(g,p){
  if(g.keep.cargo||g.keep.orderedWave===round(g))return tell(g,p,'Team crate already requested');
  const at=bookFlight(g);
  g.keep.cargo={at,weapon:equipment(g),id:p.id,landed:false};
  g.keep.orderedWave=round(g);
  g.emit('cargo',{id:p.id,action:'order',eta:Math.ceil(at-g.age)});
}

// Match.buy verifies radio range. A paused solo break still accepts
// multiple lines, but the helicopter waits until the player leaves the menu.
export function orderKeep(g,p,id){
  if(!g.keep)return false;
  const reject=text=>{tell(g,p,text);return true};
  if(id==='airdrop'){requestSquad(g,p);return true}
  const ammo=id==='ammo',deal=id.startsWith('deal:');
  const weapon=!ammo&&Object.hasOwn(prices,id)&&Object.hasOwn(guns,id)&&!p.inventory[id];
  const pod=p.shipment,lines=pod?.lines||[];
  const gear=equipmentOrder(p,id,lines);
  if(gear?.blocked)return reject(gear.blocked);
  if(!gear&&!weapon&&!ammo&&!deal&&!Object.hasOwn(supplies,id))return false;
  if(pod?.landed||pod&&pod.at<=g.age+1e-6)return reject('Collect your order on the roof first');
  if(weapon&&lines.some(l=>l.pair?.includes(id)))return reject('Already included in your loadout');
  const bag={...p.bag};
  for(const line of pod?.lines||[]){
    if((weapon||ammo)&&line.id===id)return reject('Already on the way to the roof');
    for(const [key,n] of Object.entries(line.goods||{}))bag[key]+=n;
  }
  const line={id};
  if(gear)Object.assign(line,gear);
  else if(deal){
    const wave=round(g);
    if((id!=='deal:'+wave+':0'&&id!=='deal:'+wave+':1')||p.dealWave===wave)return true;
    const offers=manifest(wave),offer=offers[Number(id.slice(-1))];
    line.cost=offers[2];line.name=offer.name;line.goods={...offer.goods};
    for(const [key,n] of Object.entries(line.goods)){
      if(key==='plate'&&bag.plate<supplies.plate.max)line.goods.plate=supplies.plate.max-bag.plate;
      else if(bag[key]+n>supplies[key].max)return reject('Make space for '+supplies[key].name);
    }
  }else if(ammo||weapon){
    if(ammo&&fullAmmo(p))return reject('Ammo full');
    line.cost=prices[id];line.name=ammo?'Ammo':guns[id].name;
  }else{
    const kit=stockOrder({bag,loadout:p.loadout},id);
    if(kit.blocked)return reject(kit.blocked);
    line.cost=kit.cost;line.name=supplies[id].name;line.goods={[id]:kit.count-bag[id]};
  }
  if(p.points<line.cost)return reject('Need $'+(line.cost-p.points)+' more');
  p.points-=line.cost;p.buys++;
  if(deal)p.dealWave=round(g);
  if(line.trade)p.cargo='';
  p.shipment??={at:bookFlight(g),landed:false,lines:[]};
  p.shipment.lines.push(line);
  if(!pod)g.emit('cargo',{id:p.id,action:'order',paid:true,eta:Math.ceil(p.shipment.at-g.age)});
  tell(g,p,line.name+' ordered  ·  Roof in '+Math.ceil(p.shipment.at-g.age)+'s');
  return true;
}
// A reconnect receives a new player ID. Release abandoned orders to the
// squad, preserving the arrival time, without trusting names or slot numbers.
export function leaveKeep(g,p){
  if(!g.keep||!p?.shipment)return;
  const queue=g.keep.shared;
  queue.push(p.shipment);
  queue.sort((a,b)=>a.at-b.at);
  p.shipment=null;
}
function claim(g,p,shared){
  const pod=shared?g.keep.shared[0]:p.shipment;
  if(!pod?.landed)return;
  if(shared)g.keep.shared.shift();
  else p.shipment=null;
  let refund=0;
  const remaining=[];
  function unfilled(line){
    if(shared)remaining.push(line);
    else refund+=line.cost;
  }
  // Reconcile against pickups, free radio drops and emergency refills made
  // in flight. Refund any line that no longer fits instead of losing stock.
  for(const line of pod.lines){
    const {id}=line;
    let goods=line.goods;
    if(goods){
      // A field repair or Carapace can restore plate while the order flies.
      // Standalone plate is priced per point. Bundles promise a full plate
      // on pickup, even if the buyer took more damage on the way upstairs.
      if(goods.plate&&p.bag.plate<supplies.plate.max){
        const missing=supplies.plate.max-p.bag.plate;
        if(id.startsWith('deal:'))goods={...goods,plate:missing};
        else if(!shared&&goods.plate>missing){
          refund+=line.cost-stockOrder(p,'plate').cost;
          goods={plate:missing};
        }
      }
      if(Object.entries(goods).some(([k,n])=>p.bag[k]+n>supplies[k].max)){
        unfilled(line);continue;
      }
      for(const [k,n] of Object.entries(goods))p.bag[k]+=n;
      if(goods.rocket)syncComet(p);
    }else if(id==='ammo'){
      if(fullAmmo(p))unfilled(line);
      else refill(p);
    }else{
      const applied=deliverEquipment(g,p,line,shared);
      if(applied===false||applied==null&&p.inventory[id])unfilled(line);
      else if(applied==null)g.awardPrimary(p,id);
    }
  }
  // A teammate can collect leftover stock, never cash out someone else's purchase.
  if(remaining.length){
    // Rotate among crates already on the roof without putting one behind
    // the next helicopter. Someone else may have room for it right now.
    const queue=g.keep.shared,inbound=queue.findIndex(q=>!q.landed);
    queue.splice(inbound<0?queue.length:inbound,0,{...pod,lines:remaining});
  }
  p.points+=refund;
  if(remaining.length<pod.lines.length)g.emit('cargo',{id:p.id,action:'collect',paid:true,refund});
  if(remaining.length)tell(g,p,'Shared supplies left on the roof  ·  Inventory full');
  if(refund)tell(g,p,'Already supplied  ·  $'+refund+' refunded');
}
function collect(g,p){
  const {weapon}=g.keep.cargo;
  g.keep.cargo=null;
  if(!p.inventory[weapon])g.awardPrimary(p,weapon);
  else if(p.bag.rocket<supplies.rocket.max){p.bag.rocket++;syncComet(p)}
  for(const ally of g.players.values()){
    if(ally.hp<=0)continue;
    refill(ally);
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
  const option=keepChoices(q,state,p).find(o=>'keep:'+q.index+':'+o.id===choice);
  if(!option)return tell(g,p,'Station updated  ·  Check available options');
  if(p.points<option.cost)return tell(g,p,'Need $'+(option.cost-p.points)+' more');
  const {id}=option;
  if(id==='order')return requestSquad(g,p);
  if(id==='collect'){
    // Open a single crate in one interaction. Apply the free team stock
    // first so redundant paid items can be refunded to their buyer.
    if(state.drop)collect(g,p);
    const pod=deliveryFor(state,p);
    if(pod?.eta===0)claim(g,p,pod.id===null);
    return;
  }
  if(q===helipad){
    const drones=g.keep.drones,slot=drones.length;
    const launched=slot?Math.max(g.age,drones[0].launched+1.75):g.age;
    const frost=id.startsWith('frost');
    drones.push({slot,launched,frost,owner:p.id,ready:launched+4});
    p.points-=option.cost;p.buys++;
    g.emit('patrol',{id:p.id,slot,frost});
    return;
  }
  const unit=g.keep.units[q.index];
  let action=id;
  if(id==='remove'){
    if([...g.players.values()].some(a=>a.post===q.index))return tell(g,p,'Post occupied');
    if(unit.owner!==p.id&&g.players.has(unit.owner))return tell(g,p,'Only the builder can dismantle this');
    setStation(g,q,null);
  }else if(id==='repair')unit.hp=unit.max;
  else if(id.startsWith('upgrade')){
    if([...g.players.values()].some(a=>a.post===q.index))return tell(g,p,'Post occupied');
    action='upgrade';
    const level=unit.level+1,next=defenseStats(unit.kind,level);
    // Only manual posts have charges. Never reset spent rounds or cooldowns.
    if(next.limit)g.banks[q.index].left+=next.limit-unit.limit;
    Object.assign(unit,next,{level,hp:next.max});
  }else{
    action='place';
    const level=option.level||0,stats=defenseStats(id,level);
    setStation(g,q,{kind:id,owner:p.id,...stats,hp:stats.max,level});
    g.keep.rebuild.delete(q.index);
  }
  p.points-=option.cost;
  if(option.cost)p.buys++;
  if(action==='repair')p.repairs++;
  g.emit('build',{id:p.id,post:q.index,kind:unit?.kind||id,action});
}

// Three in ten regular attackers raid the roof. Four chase survivors and
// the remaining three threaten the generator. Two of the raiders turn to
// fight nearby players earlier. Keep the same pad through a climb.
export function keepTarget(g,e,t,d){
  const role=e.order%10;
  if(!g.keep?.pads.length||(role!==1&&role!==4&&role!==6)||d<=(role===1?1.6:6)||t.attractor||g.alarm>0||
    !raiders.has(e.kind))return null;
  if(g.keep.units[e.siegePad])return stations[e.siegePad];
  let target,best=Infinity;
  for(const q of g.keep.pads){
    const unit=g.keep.units[q.index];
    const weight=unit.kind==='sentry'?.68:g.banks[q.index].left>0?1:1.35;
    const r=((q.x-e.x)**2+(q.z-e.z)**2)*weight;
    if(r<best){target=q;best=r}
  }
  e.siegePad=target.index;
  e.repath=0;
  return target;
}

function dormant(e){
  return e.hp<=0||e.gate||e.rise>0||e.kind==='wretch'&&!e.awake;
}
function pulse(g,q,u){
  const bank=g.banks[q.index];
  // Automatic sentries share the station cooldown clock but spend no charges.
  if(bank.ready>g.age)return;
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
  bank.ready=g.age+.29;
  g.emit('assist',{device:'pad'+q.index,post:q.index,x:q.x,z:q.z,floor:q.floor,
    point:[target.x,aimHeight(target)+(target.floor||0)+(target.air||0),target.z]});
  g.damage(owner,target,Math.round((27+Math.min(25,g.wave*2))*u.power),false,true,'sentry');
}
// Keep AI scans independent of frame rate. Ignore unspawned foes and quiet
// Wretches. Verify the ray from the belly lamp so tree cover still matters.
function patrol(g,drone){
  if(drone.ready>g.age+1e-6)return;
  const {x,y,z}=dronePose(drone,g.age),source={x,z,floor:y-.44-1.6};
  let target,best=21*21;
  for(const e of g.foes){
    if(dormant(e))continue;
    const d=(e.x-x)**2+(e.z-z)**2;
    if(d>=best||!postVisible(source,e,g.solid,g.arena))continue;
    target=e;best=d;
  }
  const owner=credit(g,drone);
  if(!target||!owner){drone.ready=g.age+.2;return}
  drone.ready=g.age+.4;
  const frost=drone.frost,damage=96+Math.min(84,g.wave*6);
  if(frost){
    // Reuse the existing chill effect. Spread outwards from the actual
    // impact, respecting cover, height, dormancy and longer freezes.
    const height=(target.floor||0)+(target.air||0);
    const center={x:target.x,z:target.z,floor:height+aimHeight(target)-1.6};
    const until=g.age+1.65;
    target.chillUntil=Math.max(target.chillUntil||0,until);
    let left=5;
    for(const e of g.foes){
      if(e===target||dormant(e)||e.chillUntil>=until)continue;
      const d=(target.x-e.x)**2+(target.z-e.z)**2+(height-(e.floor||0)-(e.air||0))**2;
      if(d>4.8**2||!postVisible(center,e,g.solid,g.arena))continue;
      e.chillUntil=until;
      if(!--left)break;
    }
  }
  g.emit('assist',{device:'drone'+drone.slot,post:helipad.index,drone:drone.slot,frost,x,z,floor:y-.44-1.08,
    point:[target.x,aimHeight(target)+(target.floor||0)+(target.air||0),target.z]});
  g.damage(owner,target,frost?damage/2:damage,false,true,'drone');
}
function destroy(g,q,u){
  // Save only the paid tier of a destroyed segment, scoped to this run.
  // Dismantling deliberately never comes through this path.
  if(q.type==='field'&&u.level)g.keep.rebuild.set(q.index,{kind:u.kind,level:u.level});
  setStation(g,q,null);
  g.emit('build',{id:u.owner,post:q.index,kind:u.kind,action:'destroy'});
}
function canReach(q,e){
  return !dormant(e)&&!e.crossing&&Math.abs((e.floor||0)+(e.air||0)-q.floor)<=1.1;
}
function raid(g,q,u,e){
  if(!canReach(q,e))return;
  const dx=e.x-q.x,dz=e.z-q.z;
  if(dx*dx+dz*dz>2.05**2||e.nextSiege>g.age)return;
  e.nextSiege=g.age+(g.buffs.freeze>0?1.5:.76);
  if(!e.act&&!e.victim&&e.kind!=='warden')e.attack=.4;
  damageStation(g,q.index,e.kind==='warden'?120:e.kind==='brute'?53:24);
}
function damageStation(g,index,loss){
  const q=stations[index],u=g.keep.units[index];
  if(!u)return;
  u.hp-=loss;
  if(u.hp>0&&!(u.hit>g.age-3)&&!(g.keep.warn>g.age)){
    g.emit('build',{id:u.owner,post:q.index,kind:u.kind,action:'attack'});
    g.keep.warn=g.age+1.5;
  }
  u.hit=g.age;
  if(u.hp<=0)destroy(g,q,u);
}
// Don't leave the last one or two walkers stuck outside a high-tier fence
// for minutes. After three seconds of pressure use the ordinary vault arc.
function climbOut(g,q,e,normal){
  if(g.left||g.foes.length>2){e.vaultAt=undefined;return false}
  if(!(e.blockedUntil>=g.age)||e.vaultAt==null)e.vaultAt=g.age+3;
  if(g.age+1e-6<e.vaultAt)return false;
  const low={x:e.x,z:e.z,floor:0},across=normal+(normal<0?-1.28:1.28);
  const high={x:e.x-across*q.dx,z:e.z-across*q.dz,floor:0};
  e.crossing={low,high,up:true,vault:1.54,t:0,duration:.86};
  e.yaw=Math.atan2(high.x-low.x,high.z-low.z);
  e.speed=e.attack=e.repath=e.blockedUntil=0;
  e.vaultAt=e.board=e.victim=e.goal=e.edge=e.over=null;
  return true;
}
function perimeter(g,q,u){
  const scan=g.keep.scan,wire=u.kind==='wire',strike=!(u.strike>g.age+1e-6);
  let count=0,heavy=0;
  for(const e of g.foes){
    if(!canReach(q,e))continue;
    const dx=e.x-q.x,dz=e.z-q.z,normal=dx*q.dx+dz*q.dz;
    if(Math.abs(normal)>1.16||Math.abs(dz*q.dx-dx*q.dz)>q.width*.5+.12)continue;
    if(wire){
      // An uninterrupted crossing spends one point even if the infected
      // stops, turns around or touches the seam of two adjacent strips.
      if(e.wireScan===scan)continue;
      const tier=wireTiers[u.level||0];
      e.slowUntil=g.age+tier.tail;
      e.wirePace=tier.pace;
      const entering=e.wireScan!==scan-1;
      e.wireScan=scan;
      if(entering){
        u.hit=g.age;
        if(--u.hp<=0){destroy(g,q,u);return}
      }
      continue;
    }
    if(e.fenceScan===scan)continue;
    e.fenceScan=scan;
    if(!e.act&&e.kind!=='warden'){
      if(climbOut(g,q,e,normal))continue;
      e.blockedUntil=g.age+.13;
      if(strike&&!e.victim)e.attack=.4;
    }
    if(strike){
      count++;
      heavy+=e.kind==='warden'?5:e.kind==='brute'?1:0;
    }
  }
  if(!count)return;
  // A segment has room for four attackers to hit side by side. Rotating
  // fresh infected through the crowd cannot reset its impact cadence.
  u.strike=g.age+(g.buffs.freeze>0?1:.5);
  u.hit=g.age;
  u.hp-=Math.min(5,count+1)+Math.min(5,heavy);
  if(u.hp<=0)destroy(g,q,u);
}
export function tickKeep(g){
  const k=g.keep;
  if(!k||g.paused)return;
  if(k.flight&&g.age+1e-6>=k.flight.at+5){
    k.flight=k.nextFlight||null;k.nextFlight=null;
  }
  // A flight can include more than one disconnected player's order.
  // Make all of them available on the same tick with a single landing cue.
  let arrived=false;
  for(let i=k.shared.length-1;i>=0&&!k.shared[i].landed;i--){
    if(k.shared[i].at<=g.age+1e-6){
      k.shared[i].landed=true;
      arrived=true;
    }
  }
  if(arrived)g.emit('cargo',{id:null,action:'land',paid:true});
  for(const p of g.players.values()){
    const pod=p.shipment;
    if(pod&&!pod.landed&&pod.at<=g.age+1e-6){
      pod.landed=true;
      g.emit('cargo',{id:p.id,action:'land',paid:true});
    }
  }
  if(k.cargo&&!k.cargo.landed&&k.cargo.at<=g.age+1e-6){
    k.cargo.landed=true;
    g.emit('cargo',{id:k.cargo.id,action:'land'});
  }
  if(g.phase==='wave')tickAcid(g,damageStation);
  else if(k.acid?.length)k.acid.length=0;
  // Run local contact checks at 10 Hz over built stations only. Even a fast
  // runner crosses a field strip in several checks. No path grid rebuilds.
  if(g.phase!=='wave'||g.age+1e-6<k.next)return;
  k.next=g.age+.1;k.scan++;
  for(const drone of k.drones)patrol(g,drone);
  for(const q of k.active){
    const unit=k.units[q.index];
    if(q.type==='field'){perimeter(g,q,unit);continue}
    if(unit.kind==='sentry')pulse(g,q,unit);
    for(const e of g.foes){
      raid(g,q,unit,e);
      if(unit.hp<=0)break;
    }
  }
}
