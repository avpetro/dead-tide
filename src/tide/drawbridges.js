// Integrity uses the common 0–100 scale for collision, map and replay.
// Each handwheel keeps its own reinforcement through a breach.
import {DT,solids,gateOccupied,nearbyGate} from 'tide/shared.js';

const raiseTime=2.5,repairTime=1.5,fallTime=.42,relief=4;
const tiers=[
  null,
  {label:'I',seconds:20,cost:150},
  {label:'II',seconds:40,cost:600},
  {label:'III',seconds:75,cost:1200},
  {label:'IV',seconds:125,cost:2300},
  {label:'V',seconds:180,cost:4000}
];
const capacity=b=>tiers[b.tier].seconds*5;
const price=hp=>hp?Math.ceil((100-hp)/25)*15:tiers[1].cost;
const pressured=(g,j)=>g.phase==='wave'&&g.age-g.lastHit[j]<relief;

export function initBridges(g){
  g.drawbridges=g.arena.id==='fortress'?g.arena.bars.map(()=>({tier:1,operator:null,breach:null})):null;
}
// Keep fractional wear on the host. A pristine 100 also signals a full
// rebuild by a teammate's kit. Reserve it for completely undamaged decks.
function remaining(g,j){
  const b=g.drawbridges[j];
  return g.bars[j]===100?capacity(b):b.strength??capacity(b)*g.bars[j]/100;
}
function restore(g,j,quarter){
  const b=g.drawbridges[j],max=capacity(b);
  b.strength=quarter?Math.min(max,remaining(g,j)+max*.25):max;
  g.bars[j]=b.strength===max?100:Math.min(99,Math.ceil(100*b.strength/max));
}
function releaseWheel(g,j){
  // Latch everyone already pressing E. An ally processed earlier this tick
  // must not start a second paid turn when the operator finishes.
  for(const ally of g.players.values()){
    if(ally.input?.use&&nearbyGate(ally,g.arena,g.bars)?.bar===j)ally.crankLatch=true;
  }
  g.repair[j]=0;
}
export function serviceBridges(g){
  if(!g.drawbridges)return;
  for(const [j,b] of g.drawbridges.entries()){
    if(!g.bars[j]||b.breach!=null)continue;
    if(g.repair[j])releaseWheel(g,j);
    restore(g,j,true);
    b.patched=false;
    g.lastHit[j]=-5;
  }
}
function meleeWear(b,amount,elapsed){
  // Four or more ordinary attackers exhaust five points per second.
  // Extra strength (brutes, bosses, brittle timber) has its own allowance
  // so a heavy hit always matters, regardless of crowd iteration order.
  const normal=Math.min(5,(b.normal??5)+5*elapsed);
  const extra=Math.min(3.75,(b.extra??3.75)+3.75*elapsed);
  const hit=Math.min(normal,Math.min(amount,25)*.05);
  const bonus=Math.min(extra,Math.max(0,amount-25)*.05);
  b.normal=normal-hit;b.extra=extra-bonus;
  return hit+bonus;
}
export function damageBridge(g,j,amount,source){
  const b=g.drawbridges[j];
  if(!g.bars[j]||b.breach!=null||amount<=0)return;
  const elapsed=g.age-g.lastHit[j];
  if(source==='melee')amount=meleeWear(b,amount,elapsed);
  if(source==='shock'){
    if(g.age-b.shock<.8)return;
    b.shock=g.age;amount=18;
  }
  if(amount<=0)return;
  if(!pressured(g,j))b.patched=false;
  g.lastHit[j]=g.age;
  b.strength=Math.max(0,remaining(g,j)-amount);
  if(b.strength>1e-6)g.bars[j]=Math.min(99,Math.ceil(100*b.strength/capacity(b)));
  else{
    if(g.repair[j])releaseWheel(g,j);
    b.breach=g.age;
  }
  if(b.breach!=null||b.sound==null||g.age-b.sound>=.25-1e-6){
    b.sound=g.age;
    g.emit('wood',{bar:j,broken:b.breach!=null});
  }
}
export function tickBridges(g){
  // The last strut stays in the shared solid list until the deck lands.
  // Flipping bars to zero on this tick also releases client prediction
  // and remote-motion clipping together, without a separate map rebuild.
  let opened=false;
  for(let j=0;j<g.drawbridges.length;j++){
    const bridge=g.drawbridges[j];
    if(bridge.breach==null||g.age-bridge.breach<fallTime)continue;
    bridge.breach=null;g.bars[j]=0;opened=true;
  }
  if(opened)g.solid=solids(g.arena,g.bars,g.wires);
}
export function crankBridge(g,p,j,held){
  const b=g.drawbridges[j],hp=g.bars[j];
  if(held.has(j)||p.crankLatch||b.breach!=null||hp===100)return;
  // The operator keeps the wheel regardless of player iteration order.
  // Releasing E clears work at tick end. A hit never resets this progress.
  if(g.repair[j]&&b.operator!==p.id)return;
  const active=hp>0&&pressured(g,j);
  if(active&&b.patched)return;
  if(!hp&&gateOccupied(g.arena.bars[j],[...g.players.values()],g.foes))return;
  // Offer one emergency patch per continuing attack. Keep the price at
  // $15 for the entire turn even when the last attacker dies midway.
  const patch=active||!!(g.repair[j]&&b.patch);
  const cost=patch?15:price(hp);
  if(p.points<cost)return;
  held.add(j);
  b.patch=patch;
  if(!g.repair[j]){
    b.operator=p.id;
    g.emit('bridge',{id:p.id,bar:j,action:'turn',cost:0});
  }
  g.repair[j]+=DT;
  if(g.repair[j]+1e-6<(hp?repairTime:raiseTime))return;
  releaseWheel(g,j);
  restore(g,j,patch);
  b.patched=patch;
  p.points-=cost;p.buys++;
  if(hp)p.repairs++;
  else g.solid=solids(g.arena,g.bars,g.wires);
  g.emit('bridge',{id:p.id,bar:j,action:hp?'repair':'raise',cost});
}
export function reinforceBridge(g,p,j){
  const b=g.drawbridges[j],next=tiers[b.tier+1];
  if(b.breach!=null)return 'Drawbridge breached';
  if(!g.bars[j])return 'Hold E at the wheel to raise the drawbridge';
  if(g.repair[j])return 'Wheel in use';
  if(!next)return 'Drawbridge fully reinforced';
  if(g.age-b.upgraded<.46)return 'Drawbridge just reinforced';
  const {cost}=next;
  if(p.points<cost)return 'Need $'+(cost-p.points)+' more';
  p.points-=cost;p.buys++;b.tier++;b.upgraded=g.age;
  restore(g,j,false);
  g.emit('bridge',{id:p.id,bar:j,action:'upgrade',cost,tier:b.tier});
}
export function bridgeState(g){
  return g.drawbridges?.map((b,j)=>{
    const info={tier:b.tier};
    if(g.repair[j]){
      info.work=Math.round(100*g.repair[j]/(g.bars[j]?repairTime:raiseTime));
      info.operator=b.operator;
    }
    if(b.breach!=null)info.fall=Math.min(1,(g.age-b.breach)/fallTime);
    else if(g.bars[j]&&(pressured(g,j)||g.repair[j]&&b.patch))info.patch=b.patched?'used':'ready';
    return info;
  });
}
export function bridgeHint(s,p,j,a){
  const {tier=1,work=0,operator,fall,patch}=s.drawbridges?.[j]||{};
  const hp=s.bars[j],cost=patch?15:price(hp),next=tiers[tier+1];
  const status='Drawbridge '+tiers[tier].label+(hp?'  ·  '+hp+'% intact':'  ·  Open');
  if(fall!=null)return 'Drawbridge breached';
  if(!hp&&gateOccupied(a.bars[j],s.players,s.enemies))return 'Clear the drawbridge before raising it';
  const upgrade=next?'<kbd>K</kbd>Tier '+next.label+'  /  $'+next.cost+'  ·  ~'+next.seconds+'s vs. a crowd':'';
  if(hp===100)return status+'<small>'+(upgrade||'Fully reinforced')+'</small>';
  const action=work&&operator!==p.id?'Teammate turning wheel':patch==='used'?'Patch used  ·  Clear attackers for 4s':
    '<kbd>E</kbd>Hold to '+(patch?'patch up to 25%':hp?'repair':'raise')+'  /  $'+cost;
  const progress=work?'<span class="progress" style="width:'+work+'%"></span>':'';
  const offer=hp&&!work&&next?'  ·  '+upgrade:'';
  const need=cost>p.points&&patch!=='used'?'  ·  Need $'+(cost-p.points)+' more':'';
  return action+'<small>'+status+need+offer+'</small>'+progress;
}
