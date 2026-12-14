// Match-owned winches. Integrity stays on the common 0–100 scale for
// collision, map, damage and replay. Reinforcement survives each breach.
import {DT,solids,gateOccupied,nearbyGate} from 'tide/shared.js';

const raiseTime=2.5,repairTime=1.5,fallTime=.42;
const upgradeCosts=[0,400,700];
const price=hp=>hp?Math.ceil((100-hp)/25)*15:150;

export function initBridges(g){
  g.drawbridges=g.arena.id==='fortress'?g.arena.bars.map(()=>({tier:1,operator:null,breach:null})):null;
}
export function damageBridge(g,j,amount){
  const bridge=g.drawbridges[j];
  if(bridge.breach!=null)return;
  // Keep the raw strength for fractional percentages, so a tier III
  // deck takes twelve ordinary hits, while the map still shows integers.
  if(g.bars[j]===100||bridge.strength==null)bridge.strength=g.bars[j]*bridge.tier;
  bridge.strength=Math.max(0,bridge.strength-amount);
  g.lastHit[j]=g.age;g.repair[j]=0;
  if(bridge.strength)g.bars[j]=Math.ceil(bridge.strength/bridge.tier);
  else bridge.breach=g.age;
  g.emit('wood',{bar:j,broken:!bridge.strength});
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
  const b=g.drawbridges[j],hp=g.bars[j],cost=price(hp);
  if(held.has(j)){
    if(hp===100)p.crankLatch=true;
    return;
  }
  // The operator keeps the wheel regardless of player iteration order.
  // A missed turn clears repair at tick end. A waiting ally can then start
  // from zero without having to release E.
  if(g.repair[j]&&b.operator!==p.id)return;
  if(p.crankLatch||b.breach!=null||hp>=100||p.points<cost||g.age-g.lastHit[j]<fallTime)return;
  if(!hp&&gateOccupied(g.arena.bars[j],[...g.players.values()],g.foes))return;
  // Neither overlapping operators nor packet replay can turn the crank
  // twice per simulation step. Leaving the wheel releases its tension.
  held.add(j);
  if(!g.repair[j]){
    b.operator=p.id;g.repair[j]=0;
    g.emit('bridge',{id:p.id,bar:j,action:'turn',cost:0});
  }
  g.repair[j]+=DT;
  if(g.repair[j]+1e-6<(hp?repairTime:raiseTime))return;
  // Also latch allies processed before the operator this tick, so no one
  // can accidentally pay for the next repair by continuing to hold E.
  for(const ally of g.players.values()){
    if(ally.input?.use&&nearbyGate(ally,g.arena,g.bars)?.bar===j)ally.crankLatch=true;
  }
  p.crankLatch=true;g.repair[j]=0;g.bars[j]=100;
  p.points-=cost;p.buys++;
  if(hp)p.repairs++;
  else g.solid=solids(g.arena,g.bars,g.wires);
  g.emit('bridge',{id:p.id,bar:j,action:hp?'repair':'raise',cost});
}
export function reinforceBridge(g,p,j){
  if(g.drawbridges[j].breach!=null)return 'Drawbridge breached';
  if(!g.bars[j])return 'Hold E at the wheel to raise the drawbridge';
  if(g.bars[j]<100)return 'Hold E to repair before reinforcing';
  const b=g.drawbridges[j],cost=upgradeCosts[b.tier];
  if(!cost)return 'Drawbridge fully reinforced';
  if(g.age-b.upgraded<.46)return 'Drawbridge just reinforced';
  if(p.points<cost)return 'Need $'+(cost-p.points)+' more';
  p.points-=cost;p.buys++;b.tier++;b.upgraded=g.age;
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
    return info;
  });
}
export function bridgeHint(s,p,j,a){
  const {tier=1,work=0,operator,fall}=s.drawbridges?.[j]||{};
  const hp=s.bars[j],cost=price(hp),upgrade=upgradeCosts[tier];
  const status='Drawbridge '+['','I','II','III'][tier]+(hp?'  ·  '+Math.ceil(hp)+'% intact':'  ·  Open');
  if(fall!=null)return 'Drawbridge breached';
  if(!hp&&gateOccupied(a.bars[j],s.players,s.enemies))return 'Clear the drawbridge before raising it';
  if(hp===100)return status+'<small>'+(upgrade?'<kbd>K</kbd>Reinforce to '+(tier+1)+'× strength  /  $'+upgrade:'Fully reinforced')+'</small>';
  const action=work&&operator!==p.id?'Teammate turning wheel':'<kbd>E</kbd>Hold to '+(hp?'repair':'raise')+'  /  $'+cost;
  const progress=work?'<span class="progress" style="width:'+work+'%"></span>':'';
  return action+'<small>'+status+(cost>p.points?'  ·  Need $'+(cost-p.points)+' more':'')+'</small>'+progress;
}
