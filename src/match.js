import {addBots,botInput,botLimit} from 'tide/bots.js';
import {encodeEnemy} from 'tide/frames.js';
import {quillStep,tickQuills} from 'tide/quill.js';
import {cankerStep} from 'tide/canker.js';
import {saveMatch,restoreMatch} from 'tide/checkpoint.js';
import {swimDepth} from 'tide/moat.js';
import {initBridges,serviceBridges,crankBridge,bridgeState,damageBridge,tickBridges} from 'tide/drawbridges.js';
import {slash} from 'tide/melee.js';
import {useTape} from 'tide/blackpine-tapes.js';
import {orderKeep,leaveKeep,initKeep,serviceField,keepState,tickKeep,keepAction,keepWave,keepTarget} from 'tide/keep.js';
import {defenseTarget,finishDefense,useDefense} from 'tide/defense.js';
import {generatorTarget,maintain,attackCore,coreState} from 'tide/stronghold.js';
import {reelTarget} from 'tide/reel.js';
import {workPost,tickPosts,bankState,resetPosts} from 'tide/holdouts.js';
import {operationAction,operationState,beginEvac,signal,initOperation,tickOperation,lateSpawn,protectedBar} from 'tide/operations.js';
import {roomOptions,resupplySeconds,difficultyInfo,difficulties,hordeSizes,validSwarm} from 'tide/schedule.js';
import {planSwarm,nextSwarm,releaseSwarm,indexCrowd,separate} from 'tide/swarm.js';
import {atStore} from 'tide/stores.js';
import {finishBy} from 'tide/finishes.js';
import {resetRuins,tickRuins,chipStructure} from 'tide/ruins.js';
import {roofStep,roofMount,mountEdge,roofHeight} from 'tide/roofs.js';
import {facadeStep,startLadder,tickWires,strideFactor} from 'tide/climbers.js';
import {wallRoutes,wingTransfer,haulTime,shortcut,intercept} from 'tide/traversal.js';
import {quote,fit} from 'tide/attachments.js';
import {startingCredits,traitPower,boostedDamage,extendBoost} from 'tide/shared.js';
import {freshBag,stockOrder,syncComet} from 'tide/stock.js';
import {initKit,fieldState,refreshKit,restoreAlly,finishRepair,activateKit,buyField,rewardGift} from 'tide/field-actions.js';
import {stageSite,useSite,returnEmbers,rescueReady} from 'tide/site-operation.js';
import {useItem,launchComet,stepItems,attractor,recover} from 'tide/actions.js';
import {planPack,safeEntrance,packPosition} from 'tide/director.js';
import {plan} from 'tide/loadouts.js';
import {deploy,tickSupport,rescueWipe} from 'tide/support.js';
import {advanceEnemy,traceEnemy} from 'tide/precise.js';
import {entries,inspectable,nextLead} from 'tide/trail.js';
import {DT,LIMIT,R,clamp,guns,clear,dist,intersect,move,slide,nearRescue,nearby,arenaFor,solids,stats,tiers,toBox,inside,sameLevel,forgeCosts,armorCosts,armorReduction,speedCosts,speedBoost,prices} from 'tide/shared.js';
import {buildGraph,roofGoal} from 'tide/paths.js';
import {advanceActions,useActions,actionState} from 'tide/action-clock.js';
import {actionEdge} from 'tide/controls.js';
import {mutations,stalk,wakeWretch,headroom,stagger,escapeHold,breakHold,escapeMax,rescuePin,mutationStep,bossStep,onSlain,spawnCue} from 'tide/strains.js';
import {campaign,bossType,mutationSlot,draw,waveSize as countWave,waveBudget,waveCard,twistAt,pressureState,roleAt,difficultyFor,opening,hordeLimit as capacityFor,spawnBeat,scaleQueue} from 'tide/campaign.js';
export function waveSize(n,squad,station=false,hordeSize=1){return countWave(n,squad,station,hordeSize)}
// Only the final step onto freight differs from a normal ground pursuit.
// Keep possible approaches clear of every board, even one rebuilt mid-climb.
const accessPoints=new WeakMap();
function edges(arena,b){
  if(b.kind==='roof')return wallRoutes(arena,b);
  if(accessPoints.has(b))return accessPoints.get(b);
  const obstacles=(arena.fixed.ground||arena.fixed)
    .filter(o=>o!==b&&!(b.kind==='wing'&&b.house===o.house&&b.wing===o.wing)).concat(arena.bars);
  const points=[];
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const width=dx?b.d:b.w,reach=(dx?b.w:b.d)/2,count=Math.max(1,Math.floor(width/1.25));
    for(let i=0;i<count;i++){
      const offset=width*((i+.5)/count-.5);
      const x=b.x+dx*reach+dz*offset,z=b.z+dz*reach+dx*offset;
      const low={x:x+dx*.52,z:z+dz*.52,floor:0};
      const high={x:x-dx*.35,z:z-dz*.35,floor:b.h};
      if(Math.max(Math.abs(low.x),Math.abs(low.z))<LIMIT&&clear(low,high,.36,obstacles))points.push({low,high});
    }
  }
  accessPoints.set(b,points);
  return points;
}
// Only nearby boards can intercept this step. Reject by the expanded
// footprint before doing a distance calculation and a ray intersection.
function blockingBar(game,e){
  const bars=game.arena.bars;
  for(let j=0;j<bars.length;j++){
    const b=bars[j];
    if(!game.bars[j]||e.x<b.x0-.86||e.x>b.x1+.86||e.z<b.z0-.86||e.z>b.z1+.86)continue;
    if(toBox(e,b)<.86&&intersect(e.x,e.z,e.goal.x-e.x,e.goal.z-e.z,b,.315)<=1)return j;
  }
  return -1;
}
function deck(p,arena){
  // A survivor can still stand with their centre just over the lip.
  if(p.floor>=roofHeight)return arena.roofs.find(b=>toBox(p,b)<R);
  if(p.floor)return arena.fixed.platforms.find(b=>p.floor===b.h&&toBox(p,b)<R);
}
function edgeFor(game,b,ground,top){
  const arena=game.arena;
  let score=Infinity,best;
  for(const edge of edges(arena,b)){
    let cost=dist(ground,edge.low)+.68*dist(top,edge.high);
    // Spread arrivals across separate lanes while preserving a fallback
    // when a single lane is the only accessible one.
    if(game.foes.some(q=>q.hp>0&&(q.edge===edge||q.crossing?.ladder===edge)))cost+=4;
    if(cost>=score)continue;
    if(!clear(ground,edge.low,.305,arena.fixed.ground||arena.fixed))cost+=5;
    if(b.kind==='roof'&&!clear(edge.high,top,.305,b.cover))cost+=2;
    if(cost<score){best=edge;score=cost}
  }
  return best;
}
function startClimb(e,edge,up){
  const here={x:e.x,z:e.z,floor:e.floor||0};
  const low=up?here:edge.low,high=up?edge.high:here;
  const rise=Math.max(0,high.floor-low.floor);
  const vault=edge.vault;
  e.crossing={low,high,up,vault,t:0,duration:vault ? .31+.086*dist(low,high)+vault*.075 :
    up?haulTime(e,rise):.13+Math.sqrt(rise/10)};
  e.yaw=Math.atan2(high.x-low.x,high.z-low.z)+(up?0:Math.PI);
  e.speed=0;e.attack=0;e.board=e.victim=null;e.goal=e.edge=e.over=null;e.repath=0;
}
function climbStep(e,dt){
  const c=e.crossing,{low,high}=c;
  const t=c.t=Math.min(1,c.t+dt/c.duration);
  // Keep the torso outside until the hands reach the ledge. Clear the
  // edge first when dropping, then accelerate down to street level.
  const height=high.floor-low.floor,wall=height>3.2;
  const k=c.up?clamp(wall?(t-.71)/.29:(t-.39)/.61,0,1):clamp(1-t/.38,0,1);
  const s=c.vault?t:k*k*(3-2*k);
  e.x=low.x+(high.x-low.x)*s;e.z=low.z+(high.z-low.z)*s;
  if(c.vault){
    const arc=Math.min(1,Math.min(t,1-t)*3.05);
    e.floor=(c.vault+.16)*arc*(2-arc);
  }else if(c.up&&wall){
    const lift=Math.min(1,t/.81);
    e.floor=low.floor+height*(lift-.014*Math.sin(8*Math.PI*lift))+.12*Math.sin(t*Math.PI);
  }
  else if(c.up)e.floor=low.floor+height*(1-Math.max(0,1-t/.76)**2)+.11*Math.sin(t*Math.PI);
  else e.floor=high.floor-height*Math.max(0,(t-.19)/.81)**2+.065*Math.sin(t*Math.PI);
  if(t>=1){Object.assign(e,c.up?high:low);e.crossing=null}
}
const round=n=>Math.round(n*1000)/1000;
function enemyState(e,age,packed){
  // Dedicated rooms only need scalar tuples. Avoid allocating a full named
  // object for every ordinary actor just to immediately throw it away.
  if(packed&&(e.kind==='walker'||e.kind==='runner'||e.kind==='sprinter'||e.kind==='brute')){
    const a=[e.id,e.kind,round(e.x),round(e.z),round((e.floor||0)+(e.air||0)-2.1*(e.rise||0)),
      round(e.yaw),round(e.speed),round(e.hurt),round(e.attack),e.pose?round(e.pose.cycle):undefined,
      e.crossing?round(e.crossing.t)*(e.crossing.up?1:-1):undefined];
    const flags=(e.burn?1:0)|(e.chillUntil>age?2:0);
    if(flags)a.push(flags);
    return a;
  }
  const row={id:e.id,bloom:e.bloom,burning:e.burn?true:undefined,chilled:e.chillUntil>age?true:undefined,act:e.act,prey:e.prey,aimRange:e.act&&e.aimRange?round(e.aimRange):undefined,wind:e.act?round(e.wind):undefined,strain:e.strain,
        floor:round((e.floor||0)+(e.air||0)-2.1*(e.rise||0)),x:round(e.x),z:round(e.z),yaw:round(e.yaw),kind:e.kind,gait:e.pose?round(e.pose.cycle):undefined,climb:e.crossing?round(e.crossing.t)*(e.crossing.up?1:-1):undefined,...(e.kind==='warden'?{hp:Math.ceil(e.hp),max:e.max,duck:e.duck||undefined,charge:round(e.charge),rest:e.rest>0?round(e.rest):undefined}:{}),speed:round(e.speed),hurt:round(e.hurt),attack:round(e.attack)};
  return packed?encodeEnemy(row):row;
}

export const idle={f:0,r:0,yaw:0,pitch:0,aim:false,fire:false,sprint:false,jump:false,seq:0};
function gunState(id,finish,level=0){
  const {mag,stock}=stats({id,level});
  return {id,mag,stock,level,finish}
}
function restock(g){
  const {mag,stock}=stats(g);
  Object.assign(g,{mag,stock});
}
function refill(p){for(const g of p.loadout.slice(0,2))restock(g);if(p.gun!=='rocket')p.reload=0}
function storedMags(p){
  let mods;
  for(const g of Object.values(p.inventory)){
    if(g.magType&&g.magType!=='standard'&&!p.loadout.includes(g)){
      mods??={};mods[g.id]=g.magType;
    }
  }
  return mods;
}
// All slots reference the inventory. Switching preserves each item's
// ammo, upgrades and recovery time, even if it went back on the rack.
function equip(p,id){
  if(p.gun===id)return;
  if(!p.loadout.some(g=>g.id===id)){
    if(id==='rocket')return;
    const slot=(p.primarySlot||1)-1;
    p.loadout[slot]=p.inventory[id]??=gunState(id,p.finish);
  }
  if(id!=='rocket')p.primarySlot=p.loadout.findIndex(g=>g.id===id)+1;
  p.gun=id;p.reload=0;p.swap=.175;
}
function init(p,hunt,arena){
  const [x,z]=arena.starts[p.slot];
  p.markAt=p.liftAt=p.crouch=p.emoteAt=p.nextEmote=p.splatterUntil=0;
  p.emote='';p.crankLatch=false;
  Object.assign(p,{x,y:0,z,floor:0,vx:0,vy:0,vz:0,ledge:0,queuedJump:0,gaps:0,yaw:0,pitch:0,hp:100,speed:0,
    primarySlot:hunt?2:1,gun:hunt?'ripper':'spark',loadout:[gunState('spark',p.finish),gunState('ripper',p.finish)],readyAt:{},reload:0,reloadSeq:0,
    bag:freshBag(),cacheWave:0,itemDelay:0,recover:0,perks:[],licenses:[],cargo:'',savedWave:-1,
    meleeUntil:0,points:startingCredits(hunt,arena.id),squadCash:0,cashAtRisk:null,held:0,pinned:false,rescue:0,escape:0,shove:null,safeUntil:0,vault:null,kills:0,grace:3,since:0,armor:0,mobility:0,
    inventory:{},queue:[],input:{...idle},aimHeld:false,ack:0,revive:0,swap:0,missed:0});
  for(const clip of p.loadout)p.inventory[clip.id]=clip;
  initKit(p);
  if(p.bot)p.brain=null;
}
export class Match{
  checkpoint(){return saveMatch(this)}
  static restore(data){
    const g=restoreMatch(Match,data);
    // Rebind reserved climb lanes to this instance's lazily built edges.
    // The crowd and ladder checks compare route objects by identity.
    for(const e of g.foes){
      const old=e.edge||e.crossing?.ladder;
      if(!old||e.targetMount||old.transfer)continue;
      const platform=e.crossing?e.targetDeck:deck(e,g.arena)||e.targetDeck;
      if(!platform)continue;
      const edge=edges(g.arena,platform).find(q=>q.low.x===old.low.x&&q.low.z===old.low.z&&
        q.high.x===old.high.x&&q.high.z===old.high.z);
      if(!edge||edge===old)continue;
      if(e.goal===old.low)e.goal=edge.low;
      if(e.goal===old.high)e.goal=edge.high;
      if(e.edge)e.edge=edge;
      else Object.assign(e.crossing,{ladder:edge,low:edge.low,high:edge.high});
    }
    return g;
  }
  constructor(code,solo=false,map='pier',hunt=false,capacity=5){
    this.capacity=solo?1:map==='fortress'||capacity===4?4:5;
    this.arena=arenaFor(map);this.hunt=map!=='fortress'&&hunt===true;
    this.cases=entries(this.arena);this.found=0;this.lead=-1;
    this.route=buildGraph(this.arena);this.restoreBars();
    this.emitAction=(type,fields)=>this.emit(type,fields);
    this.code=code;this.solo=solo;this.players=new Map;this.host=null;this.phase='lobby';this.wave=0;this.paused=false;
    this.ruins=[];this.wires=[];this.flying=[];this.quills=[];this.lures=[];this.supports=[];
    this.options=roomOptions({},this.arena.id,this.hunt,0);
    this.run=campaign(this);
    this.timer=0;this.left=0;this.age=0;this.uid=0;this.foes=[];this.items=[];this.events=[];this.buffs={surge:0,freeze:0};
  }
  restoreBars(){
    this.bars=this.arena.bars.map(b=>b.openInitially?0:100);
    this.repair=this.bars.map(()=>0);
    initBridges(this);
    this.lastHit=this.bars.map(()=>-5);
    this.solid=solids(this.arena,this.bars,this.wires);
  }
  damageBar(j,amount,source){
    if(!this.bars[j])return;
    if(this.drawbridges)return damageBridge(this,j,amount,source);
    if(this.arena.bars[j].glass&&source==='melee')amount=100;
    if(amount<100&&protectedBar(this,j))amount*=.45;
    this.bars[j]=Math.max(0,this.bars[j]-amount);
    this.lastHit[j]=this.age;this.repair[j]=0;
    if(!this.bars[j])this.solid=solids(this.arena,this.bars,this.wires);
    this.emit('wood',{bar:j,broken:!this.bars[j]});
  }
  mend(p,held){
    const st=nearby(p,[...this.players.values()],this.arena,this.bars,this.solid);
    if(st?.id==='gate')return crankBridge(this,p,st.bar,held);
    if(st?.id!=='repair'||held.has(st.bar))return;
    const j=st.bar,b=this.arena.bars[j];
    if(b.gate!=null&&(this.op?.gates&(1<<b.gate)))return;
    if(this.age-this.lastHit[j]<.75)return;
    if(!this.bars[j]&&([...this.players.values(),...this.foes].some(a=>sameLevel(a,b)&&toBox(a,b)<.47)))return;
    held.add(j);this.repair[j]+=DT*(p.perks.includes('engineer')?2:1);
    if(this.repair[j]>=1.6)finishRepair(this,p,j);
  }
  prepareSquad(){
    for(const p of this.players.values()){
      p.squadCash=0;
      refreshKit(p,this.wave);
    }
  }
  get humans(){
    let count=0;
    for(const p of this.players.values())if(!p.bot)count++;
    return count;
  }
  configure(m){
    this.options=roomOptions(m,this.arena.id,this.hunt);
    if(this.players.size||this.phase!=='lobby')return;
    const limit=botLimit(this.solo,this.arena.id,this.capacity);
    this.botSeats=Number.isInteger(m.bots)?clamp(m.bots,0,limit):0;
    if(this.solo)this.capacity=1+this.botSeats;
  }
  changeDifficulty(p,difficulty){
    const opts=this.options;
    if(p.id!==this.host||this.players.get(p.id)!==p||opts.weekly||
       !['wave','break'].includes(this.phase)||!difficulties.includes(difficulty)||
       difficulty===opts.difficulty)return false;
    // Keep the same health fraction for every survivor of a difficulty
    // change. Multiply by exact powers of two so toggling cannot heal,
    // kill or round away a partially damaged enemy, even at one HP.
    const lowest=opts.recordDifficulty||opts.difficulty;
    const previous=difficultyFor(this);
    this.options={...opts,difficulty};
    const scale=difficultyFor(this).health/previous.health;
    if(scale!==1)for(const e of this.foes)if(e.hp>0){
      e.hp*=scale;e.max*=scale;
    }
    if(this.wave>0)this.options.recordDifficulty=
      difficulties.indexOf(difficulty)<difficulties.indexOf(lowest)?difficulty:lowest;
    this.emit('dispatch',{text:'Difficulty changed to '+difficultyInfo[difficulty][0]});
    return true;
  }
  changeSwarm(p,swarm){
    const last=this.options.swarm;
    if(!last||!validSwarm(swarm)||p.id!==this.host||this.players.get(p.id)!==p||
       this.options.weekly||this.hunt||this.extracting||!['lobby','wave','break'].includes(this.phase)||
       last.amount===swarm.amount&&last.density===swarm.density)return false;
    const {amount,density}=swarm;
    this.options={...this.options,swarm:{amount,density}};
    this.director=null;
    if(this.phase==='wave'){
      const run=this.run;
      const target=waveBudget(this,this.wave);
      // Never remove active actors, erase kills, or skip an unspawned boss.
      const reserve=run.bossAt&&!run.bossSpawned?1:0;
      const previous=this.left;
      this.left=Math.max(reserve,target-this.spawned);
      this.total+=this.left-previous;
      run.base=this.left+this.spawned;
      run.progress=this.spawned/run.base;
      run.half=Math.ceil(run.base/2);
      if(reserve)run.bossAt=Math.min(run.half,run.base-1);
      run.topUp=Math.max(0,Math.min(this.left,Math.min(target,density)-this.spawned));
    }
    this.emit('dispatch',{text:'Swarm density · '+density+' at once'});
    return true;
  }
  changeHordeSize(p,hordeSize){
    const opts=this.options,current=opts.hordeSize??1;
    if(p.id!==this.host||this.players.get(p.id)!==p||opts.swarm||opts.weekly||this.hunt||this.extracting||
       !['lobby','wave','break'].includes(this.phase)||!hordeSizes.includes(hordeSize)||
       hordeSize===current)return false;
    this.options={...opts,hordeSize};
    if(this.wave>0)this.options.recordHordeSize=Math.min(opts.recordHordeSize??current,hordeSize);
    if(this.phase==='wave')scaleQueue(this,this.players.size,true);
    this.emit('dispatch',{text:'Horde size changed to '+hordeSize+'×'});
    return true;
  }
  emote(p,kind){
    if(!['wave','break'].includes(this.phase)||this.paused||this.shopping||p.hp<=0||p.held||p.nextEmote>this.age)return;
    if(!['wave','laugh','flip','moon','dance','salute','heart','panic'].includes(kind))return;
    p.emote=kind;p.emoteAt=this.age;p.nextEmote=this.age+2.8;
  }
  mark(p){signal(this,p)}
  awardPrimary(p,id){equip(p,id)}
  interact(p,m){
    if(p.held||!p.hp||this.paused||this.shopping||!['wave','break'].includes(this.phase))return;
    if(typeof m.choice==='string'&&m.choice.startsWith('keep:')){
      if(this.keep)keepAction(this,p,m.choice);
      return;
    }
    operationAction(this,p,m);
  }
  finishOperation(all){beginEvac(this,all,this.wave<8&&rescueReady(this))}
  returnEmbers(id){returnEmbers(this,id)}
  add(id,name,kit,finish,character){
    if(this.players.size>=this.capacity)return false;
    const slot=[0,1,2,3,4].find(i=>![...this.players.values()].some(p=>p.slot===i));
    const p={id,name,slot,character:Number.isInteger(character)&&character>=0&&character<5?character:slot,finish:finishBy(finish).id,kit:['repair','rescue','flare','battery'].includes(kit)?kit:'rescue'};init(p,this.hunt,this.arena);this.players.set(id,p);this.host??=id;
    if(this.players.size===1&&this.botSeats)addBots(this,this.botSeats);
    if(['wave','break'].includes(this.phase)){
      lateSpawn(this,p);this.op?.team.push(name);
    }
    return p;
  }
  // The socket supplies the player. A packet can never edit another seat.
  customize(p,m){
    if(this.phase!=='lobby'||this.players.get(p.id)!==p)return false;
    if(m.type==='standby'){
      if(p.id===this.host||typeof m.ready!=='boolean'||p.ready===m.ready)return false;
      p.ready=m.ready;
      return true;
    }
    let changed=false;
    if(Number.isInteger(m.character)&&m.character>=0&&m.character<5&&m.character!==p.character){
      p.character=m.character;changed=true;
    }
    if(m.finish!==p.finish&&finishBy(m.finish).id===m.finish){
      p.finish=m.finish;changed=true;
      for(const g of p.loadout)g.finish=p.finish;
    }
    if(m.kit!==p.kit&&['repair','rescue','flare','battery'].includes(m.kit)){
      p.kit=m.kit;changed=true;
    }
    if(changed)p.ready=false;
    return changed;
  }
  remove(id){
    if(this.storms)this.storms=this.storms.filter(q=>q.id!==id);
    this.supports=this.supports.filter(s=>s.owner!==id);
    this.flying=this.flying.filter(s=>s.owner!==id);
    this.lures=this.lures.filter(s=>s.owner!==id);
    if(this.signals)this.signals=this.signals.filter(q=>q.slot!==this.players.get(id)?.slot);
    // Remember the actual spot, never the slot a new player could inherit.
    const leaving=this.players.get(id);
    if(leaving&&this.keep)leaveKeep(this,leaving);
    if(leaving){this.returnEmbers(id);breakHold(this,leaving)}
    if(leaving)for(const e of this.foes)if(e.kind==='wretch'&&e.lock===id){
      e.abandoned={x:leaving.x,z:leaving.z,floor:leaving.floor,hp:0};
      e.victim=null;e.repath=0;
    }
    this.breakReady?.delete(id);
    this.players.delete(id);if(this.host===id)this.host=[...this.players.values()].find(q=>!q.bot)?.id??null;
    if(this.phase==='wave'){
      const all=[...this.players.values()];
      if(this.keep)this.stopDefense(all);
      else if(!all.some(p=>p.hp>0)){
        // The last standing player can leave before the next simulation
        // tick. Resolve the remaining squad's rescue fields first.
        rescueWipe(this,all);
        if(!all.some(p=>p.hp>0||p.bag.life))this.phase='over';
      }
    }
  }
  // The station falls with its active generator or its last survivor. Return
  // early during an automatic recovery so a wave clear cannot skip it.
  stopDefense(all){
    if(this.core&&this.core.hp<=0){
      this.defeat='generator';this.emit('blackout');
    }else{
      if(all.some(p=>p.hp>0))return false;
      rescueWipe(this,all);
      if(all.some(p=>p.hp>0))return false;
      if(all.some(p=>p.bag.life))return true;
      this.defeat='squad';
    }
    this.phase='over';
    return true;
  }
  emit(type,data={}){this.events.push({type,...data})}
  begin(id){
    if(id!==this.host||!['lobby','over','won'].includes(this.phase))return;
    for(const p of this.players.values())init(p,this.hunt,this.arena);
    resetRuins(this);
    this.wires=[];this.flying=[];this.quills=[];this.lures=[];this.supports=[];this.director=null;
    // A rematch starts at the last selected setting with a fresh record.
    if(this.options.recordDifficulty||this.options.recordHordeSize){
      this.options={...this.options};
      delete this.options.recordDifficulty;
      delete this.options.recordHordeSize;
    }
    if(this.phase!=='lobby'&&!this.options.weekly){
      this.options={...this.options,seed:(this.options.seed+0x9e3779b9)>>>0};
    }
    if(this.hunt)this.huntIndex=this.huntIndex==null?this.options.seed%3:(this.huntIndex+1)%3;
    this.breakReady=new Set();
    this.run=campaign(this);this.spawned=0;this.rush=0;
    this.relay=null;this.waveTitle='';this.total=0;
    this.found=0;this.lead=this.hunt||this.arena.id==='fortress'?-1:nextLead(0);this.echoAt=undefined;
    this.nextDrop=0;
    this.restoreBars();this.bossDefeated=false;this.phase='break';this.timer=this.hunt?7:this.arena.id==='fortress'?30:15;this.shopping=false;this.alarm=0;this.alarmUsed=false;this.foes=[];this.wave=0;this.left=0;this.items=[];this.age=0;this.buffs={surge:0,freeze:0};this.paused=false;
    this.record=null;initOperation(this);resetPosts(this);initKeep(this);this.tapes=0;
    this.defeat=undefined;
    // Keep all station systems independent of the optional objective.
    this.core=this.keep&&this.options.protectGenerator!==false?{hp:1000,hit:-20,warning:-20}:null;
    this.emit('start');
  }
  skip(p,m){
    if(this.hunt||this.paused||this.shopping||this.phase!=='break')return;
    if(this.solo){this.timer=Math.min(this.timer,DT);return}
    // Votes belong to the sender and the current break. Replayed requests
    // cannot toggle a player twice or carry a vote across waves.
    if(this.timer<=3||m?.wave!==this.wave||typeof m.ready!=='boolean'||this.players.get(p.id)!==p)return;
    if(m.ready)this.breakReady.add(p.id);
    else this.breakReady.delete(p.id);
  }
  use(p){
    const st=nearby(p,[...this.players.values()],this.arena,this.bars,this.solid);
    if(st?.id==='revive')return;
    if(st?.id==='chair'){
      p.vault={lift:true,x:p.x,z:p.z,tx:st.x,start:st.z,tz:-st.z,len:9.35,t:0};
      return;
    }
    if(this.keep&&useTape(this,p))return;
    if(maintain(this,p)||useDefense(this,p,refill))return;
    const clue=!this.hunt&&inspectable(p,this.cases,this.found,this.solid);
    if(clue){
      this.found|=1<<clue.index;this.lead=nextLead(this.found);
      const bonus=this.lead===-1?500:100;
      for(const player of this.players.values())player.points+=bonus;
      this.emit('found',{index:clue.index,bonus,id:p.id});
      return;
    }
    if(this.op?.site&&useSite(this,p))return;
    if(!st||st.id==='repair'||st.id==='gate')return;
    if(st.id==='alarm'){
      if(this.phase!=='wave'||this.alarmUsed||p.points<st.cost){
        const text=this.phase!=='wave'?'Available during a wave':this.alarmUsed?'Recharges next wave':'Need $'+(st.cost-p.points)+' more';
        this.emit('notice',{id:p.id,text});return
      }
      this.alarm=11;this.alarmUsed=true;p.points-=st.cost;
      for(const e of this.foes)e.repath=0;
      this.emit('ring',{start:true});return
    }
    if(this.keep&&st.id==='ammo'){
      // One emergency top-up across both cases per survivor per wave.
      const wave=this.wave+Number(this.phase==='break');
      if(p.cacheWave===wave)return this.emit('notice',{id:p.id,text:'Emergency ammo recharges next wave'});
      const clips=p.loadout.slice(0,2);
      if(clips.every(c=>c.stock>=stats(c).stock))return this.emit('notice',{id:p.id,text:'Reserves full'});
      for(const c of clips)c.stock=Math.min(stats(c).stock,c.stock+stats(c).mag);
      p.cacheWave=wave;
      this.emit('notice',{id:p.id,text:'Emergency ammo  ·  +1 reserve magazine per slot'});
      return;
    }
    this.purchase(p,st.id);
  }
  shop(p,open){
    if(!this.solo||this.phase!=='break')return;
    this.shopping=open===true&&atStore(p,this.arena);p.queue=[];
  }
  buy(p,item){
    if(typeof item!=='string'||!['break','wave'].includes(this.phase)||!p.hp||p.held||this.paused)return;
    if(item==='gift:0'||item==='gift:1')return buyField(this,p,item);
    if(!atStore(p,this.arena)){
      this.emit('notice',{id:p.id,text:this.keep?'Reach the supply radio  ·  B to locate':'Reach the trader first  ·  B to locate'});return
    }
    if(this.keep&&orderKeep(this,p,item))return;
    this.purchase(p,item);
  }
  purchase(p,item){
    const before=p.points;
    this.settleOrder(p,item);
    if(p.points<before)p.buys++;
  }
  applyLoadout(p,order){
    p.perks=order.list;
    p.licenses=[...new Set([...p.licenses,...p.perks])];p.cargo=order.cargo;
    if(order.pair){
      p.loadout=order.pair.map(k=>p.inventory[k]??=gunState(k,p.finish));
      if(p.inventory.rocket)p.loadout.push(p.inventory.rocket);
      p.primarySlot=1;p.gun=order.pair[0];p.swap=.175;p.reload=0;
    }
  }
  settleOrder(p,item){
    if(item.startsWith('field:')||item.startsWith('deal:')||item.startsWith('recall:'))return buyField(this,p,item);
    const mod=quote(p,item);
    if(mod){
      if(fit(p,mod))this.emit('notice',{id:p.id,text:guns[mod.clip.id].name+'  ·  '+mod.part.name+' equipped'});
      else if(!mod.equipped)this.emit('notice',{id:p.id,text:'Need $'+(mod.cost-p.points)+' more'});
      return;
    }
    if(item==='select:rocket'){
      if(p.loadout[2])equip(p,'rocket');
      return;
    }
    const kit=stockOrder(p,item);
    if(kit){
      if(kit.blocked||p.points<kit.cost){
        this.emit('notice',{id:p.id,text:kit.blocked||'Need $'+(kit.cost-p.points)+' more'});return
      }
      p.points-=kit.cost;p.bag[item]=kit.count;
      if(item==='rocket')syncComet(p);
      this.emit('notice',{id:p.id,text:kit.text});return
    }
    const order=plan(p,item);
    if(order){
      if(order.blocked||p.points<order.cost){
        this.emit('notice',{id:p.id,text:order.blocked||'Need $'+(order.cost-p.points)+' more'});return
      }
      p.points-=order.cost;
      this.applyLoadout(p,order);
      this.emit('notice',{id:p.id,text:order.text});return
    }
    const current=p.inventory[p.gun];
    if(item==='forge'&&p.gun==='rocket'){
      this.emit('notice',{id:p.id,text:'Choose slot 1 or 2 to upgrade'});return
    }
    const cost=item==='forge'?forgeCosts[current.level]:item==='armor'?armorCosts[p.armor]:item==='speed'?speedCosts[p.mobility]:
      Object.hasOwn(prices,item)?(p.inventory[item]?0:prices[item]):undefined;
    if(cost===undefined)return;
    if(p.points<cost){this.emit('notice',{id:p.id,text:'Need $'+(cost-p.points)+' more'});return}
    let text;
    if(item==='forge'){
      const level=current.level+1;
      current.level=level;restock(current);
      p.reload=0;p.swap=.22;p.points-=cost;
      this.emit('forged',{id:p.id,gun:p.gun,text:guns[p.gun].name+' upgraded to level '+level,level});
      return;
    }
    if(item==='armor'){
      p.armor++;text='Armor '+tiers[p.armor]+'  •  '+Math.round(100*armorReduction[p.armor])+'% protection';
    }else if(item==='speed'){
      p.mobility++;text='Speed '+tiers[p.mobility]+'  •  +'+Math.round(100*speedBoost[p.mobility])+'% movement';
    }else if(item==='ammo'){
      if(p.loadout.slice(0,2).every(g=>g.stock===stats(g).stock&&g.mag===stats(g).mag)){this.emit('notice',{id:p.id,text:'Ammo full'});return}
      refill(p);text='Ammo refilled';
    }else{
      if(p.gun===item)return;
      equip(p,item);text=guns[item].name+' equipped';
    }
    p.points-=cost;this.emit('notice',{id:p.id,text});
  }
  act(p,i){
    p.yaw=i.yaw;p.pitch=i.pitch;
    if(p.held)return;
    if(p.meleeUntil>this.age+.0001||i.item==='melee'&&p.post!=null||workPost(this,p,i))return;
    if(i.item==='melee'){slash(this,p,i);return}
    if(i.deploy)deploy(this,p);
    if(i.item==='kit')activateKit(this,p);
    else if(i.item)useItem(this,p,i.item);
    if((i.slot===1||i.slot===2||i.slot===3)&&p.loadout[i.slot-1])equip(p,p.loadout[i.slot-1].id);
    else if(i.switch)equip(p,p.loadout.find(g=>g.id!==p.gun).id);
    if(i.buy)this.use(p);
    const spec=useActions(p,i,this.age-p.missed*DT,this.emitAction);
    if(spec?.special)launchComet(this,p);
    else if(spec)this.fire(p,spec,i.aim);
  }
  damage(p,e,raw,head=false,assisted=false,cause){
    if(e.hp<=0)return 0;
    if(this.players.size>1&&!assisted){
      e.contributors??=new Map();
      e.contributors.set(p.id,this.age);
    }
    if(e.strain==='breaker'&&e.rest>0)raw*=1.42;
    const dealt=boostedDamage(raw*(head?(e.kind==='warden'||e.kind==='wretch'?1.75:2.45):1),this.buffs);
    e.hp-=dealt;e.hurt=.18;
    if(head&&e.spit&&dealt>0)e.spit.interrupted=true;
    if(e.kind==='wretch'&&raw>0)wakeWretch(this,e,p);
    if(e.hp<=0){
      onSlain(this,e,p);
      p.kills++;
      rewardGift(this,p,e);
      const boss=e.kind==='warden',special=!!mutations[e.kind];
      const base=boss?750:special?(head?100:80):head?45:30;
      const bonus=base+(!assisted&&p.perks.includes('salvage')?5:0);
      p.points+=bonus;
      // The team earns cash immediately, including from automatic defenses.
      // Cap only passive income so long waves still reward active players.
      for(const ally of this.players.values()){
        if(ally===p)continue;
        const paid=ally.squadCash??0;
        const share=boss?350:Math.min(special?20:10,1000-paid);
        if(!boss)ally.squadCash=paid+share;
        ally.points+=share;
        const time=e.contributors?.get(ally.id);
        if(time!=null&&this.age-time<=8){
          const assist=ally.perks.includes('salvage')?18:15;
          ally.points+=assist;ally.assists++;
          this.emit('helped',{id:ally.id,bonus:assist+share});
        }
      }
      if(boss){this.emit('blast',{x:e.x,z:e.z,floor:e.floor});this.emit('vanquish',{strain:e.strain});this.bossDefeated=true}
      this.emit('kill',{id:p.id,e:e.id,x:e.x,z:e.z,kind:e.kind,bloom:e.bloom,strain:e.strain,head,bonus,assisted,cause});
      // A squad shares one drop budget. Extra players no longer trigger
      // a flurry of guaranteed pickups on their individual third kills.
      if(boss||(!this.items.length&&this.age>=this.nextDrop&&draw(this,6,e.order??e.id)<.05)){
        this.nextDrop=this.age+12;
        const kind=['surge','freeze','heal','ammo'][Math.floor(draw(this,7,e.order??e.id)*4)];
        // Drop at a reachable endpoint, never suspended against a wall.
        const drop=e.gate||(e.crossing?(e.floor>e.crossing.high.floor/2?e.crossing.high:e.crossing.low):e);
        this.items.push({x:drop.x,z:drop.z,floor:drop.floor||0,id:++this.uid,kind,life:19});
      }
    }
    return dealt;
  }
  statusHit(p,e,g){
    // Refresh the duration, keeping the next tick. Rapid hits cannot
    // postpone a burn indefinitely, or stack unlimited damage over time.
    if(g.burn&&e.hp>0){
      e.burn={owner:p.id,damage:Math.round(g.power*.32),left:4,next:e.burn?.next??this.age+.3};
    }
    if(g.chill){
      for(const q of this.foes){
        if(q.hp>0&&(q===e||sameLevel(e,q)&&dist(e,q)<3.4&&clear(e,q,0,this.solid)))
          q.chillUntil=Math.max(q.chillUntil||0,this.age+(q===e?2.3:1.25));
      }
    }
  }
  tickBurns(){
    for(const e of this.foes){
      const b=e.burn;
      if(!b||b.next>this.age+.0001||e.hp<=0)continue;
      const owner=this.players.get(b.owner);
      if(owner)this.damage(owner,e,b.damage);
      b.next+=.3;
      if(!owner||!--b.left)e.burn=null;
    }
  }
  fire(p,g,aim){
    const pellets=g.pellets||1,spread=g.spread*(aim?.48:1),y0=1.6-.58*(p.crouch||0)+p.y+p.floor;
    let hit=false,critical=false,kills=0,total=0,point,surface;
    const damage=(e,raw,head=false)=>{
      if(e.hp<=0)return;
      hit=true;critical||=head;
      total+=this.damage(p,e,raw,head);
      if(e.hp<=0)kills++;
    };
    for(let k=0;k<pellets;k++){
      const jitter=pellets>1&&k===0?0:spread;
      const yaw=p.yaw+(Math.random()*2-1)*jitter,pitch=p.pitch+(Math.random()*2-1)*jitter;
      const dx=-Math.sin(yaw),dz=-Math.cos(yaw),slope=Math.tan(pitch);
      let best=slope<0?Math.min(100,((this.keep?0:-4)-y0)/slope):100,target,contactBox,head=false;
      // Clip against full 3D volumes, including lintels, sills and the slabs around a stairwell.
      for(const blocks of [this.solid,this.arena.floors])for(const b of blocks){
        const t=intersect(p.x,p.z,dx,dz,b);
        if(t>=best)continue;
        const bottom=b.bottom||0,top=bottom+b.h,y=y0+t*slope;
        if(y>=bottom&&y<=top){best=t;contactBox=b;continue}
        const cross=((y<bottom?bottom:top)-y0)/slope;
        if(cross>t&&cross<best&&inside({x:p.x+cross*dx,z:p.z+cross*dz},b)){best=cross;contactBox=b}
      }
      for(const e of this.foes){
        if(e.hp<=0)continue;
        const contact=traceEnemy(e,this.age,p,y0,dx,slope,dz,best);
        if(!contact)continue;
        target=e;best=contact.t;head=contact.head;
      }
      if(k===0){
        point=[p.x+dx*best,y0+best*slope,p.z+dz*best];
        if(!target&&contactBox)surface=contactBox;
      }
      if(target){
        damage(target,traitPower(p,target,g,this.age,this.buffs),head);
        if(g.burn||g.chill)this.statusHit(p,target,g);
      }
    }
    // Sum only confirmed contacts. A burst produces one number, including
    // any finishing hit's full value, irrespective of the target's health.
    this.emit('shot',{id:p.id,gun:p.gun,seq:p.ack,held:!p.input.tap,hit,critical,kills,
      damage:hit?Math.round(total):undefined,point,surface:surface?true:undefined});
    // Finish this action against one snapshot before changing the geometry.
    if(surface)chipStructure(this,p,surface,point,g.power,pellets);
  }
  startWave(size){
    this.breakReady.clear();
    this.phase='wave';this.wave++;keepWave(this);
    if(this.op?.site)stageSite(this);
    this.total=this.left=waveBudget(this,this.wave,size);
    this.run.bossAt=opening(this,this.wave,size);this.run.bossSpawned=false;
    this.run.size=size;this.run.cankers=0;this.run.warned=false;this.run.progress=0;
    this.run.base=this.total;this.run.half=Math.ceil(this.total/2);
    this.run.lastBurst=this.run.topUp=0;
    this.bossDefeated=false;
    const card=waveCard(this,this.wave),twist=this.run.twists[this.wave];
    this.waveTitle=card.name;
    this.spawned=0;this.rush=0;
    // Skipping resupply never skips the warning for the first entrance.
    this.next=Math.max(0,1.35+((this.director?.announced??this.age)-this.age));
    this.prepareSquad();
    this.emit('wave',{wave:this.wave,title:this.waveTitle,hint:card.hint,twist:twist?.name,detail:twist?.hint});
  }
  hordeLimit(){return capacityFor(this)}
  breachState(){
    const d=this.director,preview=this.phase==='break';
    if(!d||d.count<=0||d.wave!==this.wave+(preview?1:0))return null;
    if(preview?this.timer>2.4:this.phase!=='wave'||(!this.extracting&&this.left<=0)||this.foes.length>=this.hordeLimit())return null;
    const {x,z,floor,name,kind}=d.site;
    const fronts=d.fronts&&[...d.fronts,...d.hatches].map(({x,z,floor})=>({x,z,floor}));
    return {x,z,floor,name,kind,fronts,count:d.count,seconds:round(Math.max(0,preview?this.timer:this.extracting?this.op.next-this.age:this.next))};
  }
  plan(alive,wave=this.wave){
    const left=this.extracting?1:wave===this.wave?this.left:waveBudget(this,wave);
    const halfway=wave===this.wave?this.run.half-this.spawned:Math.ceil(left/2);
    const untilRush=wave>1&&!this.hunt&&halfway>0?halfway:left;
    const room=wave===this.wave?this.hordeLimit()-this.foes.length:left;
    const d=this.director=this.options.swarm&&!this.extracting?
      planSwarm(this,alive,wave,wave===this.wave?nextSwarm(this):Math.min(left,this.options.swarm.density)):
      planPack(this,alive,wave,Math.min(untilRush,Math.max(1,room)));
    if(!d)return;
    const {x,z,floor,name,kind}=d.site;
    this.emit('breach',{x,z,floor,name,kind,count:d.count});
  }
  spawn(alive){
    if(this.director?.wave!==this.wave||!this.director.count)this.plan(alive);
    const pack=this.director;
    if(!pack){this.next=1.5;return}
    if(pack.fronts){
      if(releaseSwarm(this,alive,pack))this.director=null;
      else this.plan(alive);
      this.next=1.35;
      return;
    }
    // Protect players being revived too. Occupied doors cancel the file
    // and give the squad a new cue before any actor is created.
    if(!safeEntrance(pack.site,[...this.players.values()],this.foes)){
      this.plan(alive);this.next=1.5;return;
    }
    const boss=this.addInfected(packPosition(pack),pack.focus);
    pack.count--;
    if(this.spawned===this.run.half&&!this.hunt&&this.wave>1&&!this.extracting)pack.count=0;
    if(!this.left)return;
    if(this.foes.length>=this.hordeLimit()){pack.count=0;this.next=1.45;return}
    this.next=spawnBeat(this,pack,boss);
    if(!pack.count)this.plan(alive);
  }
  addInfected(position,focus,kind=roleAt(this,this.wave,this.spawned)){
    const boss=kind==='warden';
    const quick=kind==='runner'||kind==='sprinter',brute=kind==='brute';
    const level=difficultyFor(this);
    // Impossible scales the entire baseline, including bosses and specials.
    const rank=level.health===2?0:level.rank;
    // Once the active limit plateaus, increase health gradually
    // as the reserve queue continues to grow.
    const endurance=this.keep?Math.max(0,this.wave-17):0;
    const vitality=70+Math.min(this.wave-1,16)*12+Math.min(35,endurance)*2+Math.round(35*Math.log1p(endurance*.2));
    const mutation=mutations[kind],strain=boss?bossType(this,this.wave):undefined;
    // Ease into a full-strength Wretch over the first five Station waves.
    const resilience=this.keep&&kind==='wretch'?.56+.11*clamp(this.wave-1,0,4):1;
    const hp=level.health*(boss?Math.round((this.hunt?3950:Math.min(9700,3080+this.wave*345))*
      (1+.68*(this.players.size-1))*(1+.08*rank)):
      Math.round(vitality*resilience*(mutation?mutation.hp*(1+(this.players.size-1)*(kind==='wretch'?.26:.12)):(brute?3.6:quick?.8:1))));
    const growth=Math.min((this.wave-1)*.264,2.72);
    const pace=boss?(strain==='breaker'?2.91:strain==='brood'?2.55:3.19)+rank*.13:
      (mutation?.pace??(quick?3.42:brute?1.37:1.46))+
      growth*(quick||kind==='skitter'?.78:1)+draw(this,8)*.23+(kind==='sprinter'?.48:0)+rank*.1;
    if(boss){this.run.bossSpawned=true;this.emit('warden',{strain})}
    if(mutation&&kind!=='quill'){
      this.run.specialWave=this.wave;
      this.run.lastSlot=mutationSlot(this,this.wave,this.spawned);
    }
    const foe={id:++this.uid,...position,focus,order:this.spawned,
      hp,max:hp,charge:0,rest:0,shock:2.5,stage:boss?1:0,kind,strain,pace,attack:0,speed:0,hurt:0,cool:0,repath:0};
    if(kind==='canker'){
      // In the late game alternate wider blasts with the original lob.
      if(this.wave>=7&&(this.run.cankers||0)%2===0)foe.bloom=true;
      this.run.cankers=(this.run.cankers||0)+1;
    }
    this.foes.push(foe);spawnCue(this,foe);
    this.left--;this.spawned++;
    if(!this.extracting)this.run.progress+=1/this.run.base;
    if(!this.extracting&&this.spawned===this.run.half&&!this.hunt&&this.wave>1){
      this.rush=Math.min(this.left,3+this.players.size);
      this.emit('surge',{boss:this.run.bossAt===this.spawned});
    }else if(this.rush>0)this.rush--;
    return boss;
  }
  hit(p,e,amount){
    if(!p||p.hp<=0||p.grace>0)return;
    const hurt=Math.round(amount*difficultyFor(this).damage*(1+Math.min(.9,Math.max(0,this.wave-1)*.042))*(1-armorReduction[p.armor]));
    if(p.hp-hurt<45||p.held)this.run.quietUntil=this.age+3.25;
    const absorbed=Math.min(hurt,p.bag.plate);
    p.bag.plate-=absorbed;p.hp=Math.max(0,p.hp-hurt+absorbed);p.grace=.48;p.since=0;
    if(absorbed&&!p.bag.plate)this.emit('notice',{id:p.id,text:'Plate broken'});
    if(!p.hp&&p.perks.includes('chance')&&p.savedWave!==this.wave){
      p.savedWave=this.wave;p.hp=35;p.grace=1.65;
      this.emit('notice',{id:p.id,text:'Second wind  ·  35 health restored'});
    }
    this.emit('hurt',{id:p.id,x:e.x,z:e.z});
    if(!p.hp)this.downPlayer(p);
  }
  downPlayer(p){
    // Reserve the loss once, against money actually held at the knockout.
    // New team earnings and already-paid orders are never taxed retroactively.
    if(p.cashAtRisk!=null)return;
    this.returnEmbers(p.id);
    p.cashAtRisk=Math.round(p.points*.75);
    p.points-=p.cashAtRisk;
    breakHold(this,p);p.post=null;p.splatterUntil=0;
    p.hp=0;p.shove=null;p.held=0;p.emote='';p.crouch=0;p.queue=[];p.missed=p.gaps=0;p.vx=p.vz=p.speed=p.queuedJump=p.ledge=0;p.input={...idle};p.aimHeld=false;this.emit('down',{id:p.id,name:p.name,loss:p.cashAtRisk});
  }
  special(e,alive,t,d){return bossStep(this,e,alive,t,d)}
  chase(e,alive){
    // Keep the current depth on the same tick as the pose and hit volumes.
    // Re-sample after movement, including leaps, stunned enemies and exits.
    const drag=this.keep?1-.24*(e.swim??swimDepth(e)):1;
    this.pursue(e,alive,drag);
    if(this.keep)e.swim=swimDepth(e);
  }
  pursue(e,alive,drag){
    if(e.hp<=0)return;
    if(e.rise>0){
      e.rise=Math.max(0,e.rise-DT/1.1);e.hurt=Math.max(0,e.hurt-DT);
      e.yaw=Math.atan2(alive[0].x-e.x,alive[0].z-e.z);return;
    }
    const wretch=e.kind==='wretch';
    if(e.blockedUntil>this.age&&!e.act&&!e.crossing&&e.kind!=='warden'){
      e.speed=0;e.attack=Math.max(0,e.attack-DT);e.hurt=Math.max(0,e.hurt-DT);return;
    }
    const wire=e.slowUntil>this.age?(e.wirePace??.2):1;
    const pace=wire*(this.buffs.freeze>0?.22:e.chillUntil>this.age?(e.kind==='warden'?.8:.48):1);
    if(wretch&&e.awake&&e.wind<1){stalk(this,e,DT*pace);return}
    if(e.strain)headroom(this,e);
    if(e.gate&&Math.max(Math.abs(e.x),Math.abs(e.z))<=LIMIT)e.gate=null;
    if(e.gate){
      const x=e.gate.x-e.x,z=e.gate.z-e.z,d=Math.hypot(x,z);
      e.speed=wretch&&!e.awake?.94:Math.min(6,3.85+this.wave*.24);e.hurt=Math.max(0,e.hurt-DT);
      if(d>DT*e.speed){e.x+=x*DT*e.speed/d;e.z+=z*DT*e.speed/d;return}
      e.x=e.gate.x;e.z=e.gate.z;e.gate=null;
    }
    let t,d;
    if(wretch){
      if(stalk(this,e,DT*pace*drag))return;
      // Keep the same target through a down and revive. If the owner leaves,
      // haunt the last known position instead of choosing another survivor.
      t=e.abandoned||this.players.get(e.lock);
      if(!t){e.speed=0;return}
      d=dist(e,t)+(sameLevel(e,t)?0:20);
    }else{
      t=alive[0];d=Infinity;for(const q of alive){const l=dist(q,e)+(sameLevel(q,e)?0:20);if(l<d){d=l;t=q}}
      // A pack fans out toward its assigned survivor. Switch immediately
      // for close targets, a major detour, a downed player or a new floor.
      if(d>6&&e.focus!==t.id){
        const q=alive.find(p=>p.id===e.focus);
        if(q&&sameLevel(q,e)&&dist(q,e)<d+8){t=q;d=dist(q,e)}
      }
      // Bosses ignore alarms.
      const beacon=this.lures.length&&d>2.2&&attractor(this,e);
      if(beacon){t=beacon;d=dist(t,e)}
      else if(this.alarm>0&&e.kind!=='warden'&&d>2.2){
        t=this.arena.alarm.target;d=dist(t,e)+(sameLevel(t,e)?0:20);
      }
      const target=this.keep?(keepTarget(this,e,t,d)||generatorTarget(this,e,t,d)):defenseTarget(this,e,t,d);
      if(target){t=target;d=dist(e,t)+(sameLevel(e,t)?0:20)}
    }
    if(e.distracted!==!!t.attractor){e.distracted=!!t.attractor;e.repath=0}
    e.attack=Math.max(0,e.attack-DT);e.hurt=Math.max(0,e.hurt-DT);e.cool-=DT;e.repath-=DT;
    // Commit the impact at the contacting pose, never at the beginning
    // of a wind-up. A killed attacker leaves no delayed sound behind.
    if(e.board!=null&&e.attack<=.21){
      const j=e.board;e.board=null;
      if(this.bars[j]&&toBox(e,this.arena.bars[j])<.98&&sameLevel(e,this.arena.bars[j])){
        const impact=e.kind==='warden'?100:e.kind==='brute'?50:25;
        this.damageBar(j,impact*(twistAt(this)==='Brittle timber'?2:1),'melee');
      }
    }
    if(t.core&&attackCore(this,e,t))return;
    if(e.kind==='quill'&&quillStep(this,e,t))return;
    if(e.kind==='canker'&&cankerStep(this,e))return;
    if(mutationStep(this,e,t,d,DT*pace))return;
    if(e.kind==='reel'&&!e.crossing){
      const perch=reelTarget(this,e,t,d);
      if(perch){t=perch;d=Math.max(2,dist(e,t))}
    }
    const climbTime=DT*pace;
    if(facadeStep(this,e,t,climbTime))return;
    if(e.crossing){climbStep(e,climbTime);return}
    if(e.kind==='warden'&&this.special(e,alive,t,d))return;
    const home=deck(e,this.arena),goal=deck(t,this.arena);
    const on=home?.kind==='roof'?roofMount(home,e):undefined;
    const next=home===goal&&home?.kind==='roof'?roofMount(home,t):undefined;
    const mount=on!==next?(on||next):undefined;
    if(e.targetDeck!==goal||e.targetMount!==mount){
      e.targetDeck=goal;e.targetMount=mount;e.edge=null;e.repath=0;
    }
    let destination=t;
    if(mount){
      e.edge??=mountEdge(home,mount,on?t:e,on?e:t);
      if(e.edge){
        destination=on?e.edge.high:e.edge.low;
        if(dist(e,destination)<.32){
          startClimb(e,e.edge,!on);climbStep(e,climbTime);return;
        }
      }
    }else if(home!==goal){
      // Commit to one clear approach instead of oscillating between corners
      // every time the survivor moves on top of the same container.
      e.edge??=wingTransfer(this.arena,home,goal,e,t)||wingTransfer(this.arena,goal,home,t,e)||
        (home?edgeFor(this,home,t,e):edgeFor(this,goal,e,t));
      if(e.edge){
        const up=!home||!!e.edge.transfer&&home.kind==='wing';
        destination=up?e.edge.low:e.edge.high;
        if(e.floor===destination.floor&&dist(e,destination)<.32&&clear(e,destination,0,this.solid)){
          if(!home&&goal.kind==='roof'){startLadder(this,e,climbTime);return}
          if(e.edge.transfer&&up)this.emit('scramble',{x:e.x,z:e.z,floor:roofHeight});
          startClimb(e,e.edge,up);climbStep(e,climbTime);return;
        }
      }
    }
    // Shortcuts are replanned alongside the ordinary street route. A
    // moving target, a changed wall or a blocked takeoff cancels a run-up.
    if(e.over&&(home||goal||e.floor||t.floor||e.over.solid!==this.solid||
        e.over.until<this.age||Math.hypot(e.over.tx-t.x,e.over.tz-t.z)>3.4)){
      if(e.over.until<this.age)e.cooldownOver=this.age+1.5;
      e.over=null;e.repath=0;
    }
    if(e.repath<=0||!e.goal||(e.goal!==t&&dist(e.goal,e)<.24)){
      if(e.over&&!clear(e,e.over.low,.305,this.solid))e.over=null;
      e.repath=.3+draw(this,9,e.order??e.id)*.17;
      if(!home&&!goal&&!e.over)e.over=shortcut(this,e,t);
      e.goal=e.over?e.over.low:!on&&home?.kind==='roof'?roofGoal(home,e,destination):
        home?destination:this.route(e,destination);
      if(!home&&!goal&&e.goal===t){
        e.goal=intercept(this,e,t,d);
        if(e.goal!==t)e.repath=.21;
      }
    }
    if(e.over&&dist(e,e.over.low)<.24){
      e.cooldownOver=this.age+1.35;
      startClimb(e,e.over,true);climbStep(e,climbTime);return;
    }
    const reach=t.core?.82:e.kind==='warden'?2.7:(mutations[e.kind]?.reach??1.48);
    const wall=home||Math.abs(e.floor)>1.25?-1:blockingBar(this,e);
    if(wall>=0&&!(d<reach&&clear(e,t,0,this.solid))){
      e.speed=0;e.yaw=Math.atan2(e.goal.x-e.x,e.goal.z-e.z);
      if(e.cool<=0){
        e.cool=this.buffs.freeze>0?1.7:.84;e.attack=.42;e.victim=null;
        e.board=wall;
      }
      return
    }
    if(home===goal&&!mount&&d<reach&&clear(e,t,0,this.solid)){
      e.speed=0;e.yaw=Math.atan2(t.x-e.x,t.z-e.z);
      if((!wretch||t.hp>0)&&!t.attractor&&e.cool<=0&&t.grace<=0){e.cool=wretch?.87:1.3;e.attack=wretch?.325:.42;e.victim=t.id}
    }else{
      const a=e.goal;e.yaw=Math.atan2(a.x-e.x,a.z-e.z);
      // Close the long gaps on the larger streets, ease back into melee range.
      const closing=!this.hunt&&!this.left&&this.foes.length<=2;
      // Maintain the early shamble on approach. A late runner can overtake
      // a walking survivor, but a full sprint still creates space.
      const travel=closing?6.0:Math.min(6.6,3.45+.38*this.wave);
      const speed=e.pace+clamp((d-11)/(closing?9:22),0,1)*Math.max(0,travel-e.pace);
      if(e.kind==='walker'&&e.hurt>0&&twistAt(this)==='Second wind')e.sprintTo=this.age+1.6;
      const boost=e.stage===3?1.41:e.stage===2?1.16:e.sprintTo>this.age?1.62:1;
      e.speed=speed*drag*difficultyFor(this).pursuit*strideFactor(e,this.age)*boost*pace*(e.hurt>0?e.awake?.93:mutations[e.kind]?.82:.52:1);
    }
    if(e.attack>0&&e.attack<.21&&e.victim){
      const p=this.players.get(e.victim);e.victim=null;
      if(p&&(!wretch||!e.abandoned&&p.id===e.lock)&&home===deck(p,this.arena)&&sameLevel(p,e)&&p.y<1.1&&dist(p,e)<reach+.34&&clear(e,p,0,this.solid))this.hit(p,e,e.kind==='warden'?42:e.kind==='brute'?39:e.kind==='wretch'?(this.keep?Math.min(39,24+3*this.wave):39):21);
    }
    // Limit ground speed as well as the pack pressure behind a snared
    // runner. A fast enemy can still leap over the strip without contact.
    const limit=wire<1?6*wire:Infinity;
    e.speed=Math.min(e.speed,limit);
    let dx=Math.sin(e.yaw)*e.speed,dz=Math.cos(e.yaw)*e.speed;
    if(this.options.swarm&&!this.extracting)[dx,dz]=separate(this,e,dx,dz,wire);
    else for(const other of this.foes){
      // Reject distant neighbors before reading their height and depth.
      const x=e.x-other.x;if(x*x>.86||e===other)continue;
      const z=e.z-other.z,s=x*x+z*z;if(s>.86||!sameLevel(e,other))continue;
      const l=Math.sqrt(s)||.001,force=(.93-l)*3.3*wire/l;
      dx+=x*force;dz+=z*force;
    }
    if(wire<1&&dx*dx+dz*dz>limit*limit){
      const scale=limit/Math.hypot(dx,dz);
      dx*=scale;dz*=scale;
    }
    if(home?.kind==='roof')roofStep(e,dx*DT,dz*DT,home,on);
    else if(home){
      e.x=clamp(e.x+dx*DT,home.x0+.18,home.x1-.18);
      e.z=clamp(e.z+dz*DT,home.z0+.18,home.z1-.18);
    }else slide(e,dx*DT,dz*DT,.31,this.solid);
  }
  step(){
    if(this.phase==='over'||this.phase==='won'||this.phase==='lobby'||this.paused||this.shopping)return;
    if(this.alarm>0){
      const left=this.alarm;
      this.alarm=Math.max(0,left-DT);
      if(left>7.5&&this.alarm<=7.5||left>4&&this.alarm<=4)this.emit('ring');
    }
    this.age+=DT;
    // A drop collected at the end of a wave should last into the next one.
    if(this.phase==='wave')for(const key in this.buffs){
      if(this.buffs[key]>0)this.buffs[key]=Math.max(0,round(this.buffs[key]-DT));
    }
    if(this.drawbridges)tickBridges(this);
    tickRuins(this);
    if(this.banks)tickPosts(this);
    if(this.keep)tickKeep(this);
    if(this.wires.length)tickWires(this);
    const all=[...this.players.values()];
    const waiting=recover(this,all);
    if(this.keep&&this.stopDefense(all))return;
    const alive=all.filter(p=>p.hp>0);
    if(!alive.length){
      rescueWipe(this,all);
      alive.push(...all.filter(p=>p.hp>0));
      if(!alive.length){if(!waiting)this.phase='over';return}
    }
    // A downed teammate must land somewhere reachable for a revive.
    for(const p of all)if(!p.hp&&(p.vault||p.y>0))move(p,idle,this.solid);
    const revivers=new Set,rescues=new Set,repairs=new Set;
    for(const p of alive){
      // The roster predates this tick's actions. Another player's Blister
      // burst can down a survivor before their own turn starts.
      if(!p.hp)continue;
      p.grace-=DT;p.since+=DT;
      if(p.since>(p.perks.includes('medic')?2:5)+(twistAt(this)==='Fever'?4:0))p.hp=Math.min(100,p.hp+DT*8);
      // A delayed input can spend one previously unused host tick. The
      // clock for this guest is age - missed * DT. It never exceeds room
      // time and never takes its timing from a client-supplied sequence.
      const remote=!p.bot&&!this.solo&&(this.dedicated||p.id!==this.host);
      let ticks=1;
      if(remote&&!p.vault&&!p.y&&!p.queuedJump){
        if(!p.queue.length){
          if(!p.ack){
            // The first relay poll can already contain a small batch.
            if(p.gaps<4){p.missed++;ticks=0}
          }else if(p.gaps<10&&p.missed<10){p.missed++;ticks=0}
          else if(p.missed){p.missed--;ticks=2}
        }else if(p.missed&&p.queue.length>1){
          // Spend only time actually held back on a missing tick. If the
          // earlier trigger or reload has a cue, preserve its own sequence
          // and cooldown before advancing the next one. Never double-count
          // revives, repairs, device commands, jumps, or an item purchase.
          const older=p.queue[0];
          const replay=this.dedicated&&!older.jump&&!older.slot&&!older.switch&&
            !older.item&&!older.buy&&!older.deploy;
          const walk=!older.fire&&!actionEdge(older);
          if((walk||replay)&&!older.use&&!!older.crouch===!!p.input.crouch){
            p.queue.shift();
            advanceActions(p,this.emitAction);
            p.input=older;p.ack=older.seq;
            move(p,older,this.solid);
            if(older.fire||older.load)this.act(p,older);
            if(!p.hp)continue; // downPlayer already cleared the catch-up clock
            p.missed--;
          }
        }
      }
      for(let n=0;n<ticks;n++)advanceActions(p,this.emitAction);
      const inp=p.bot?botInput(this,p,all):p.queue.shift();
      if(inp){p.input=inp;p.ack=inp.seq;p.aimHeld=!!inp.aim}
      else {
        // Brief packet gaps should not cancel a teammate's revive or repair.
        // An explicit release still takes effect on its own tick.
        const use=remote&&p.gaps<4&&!!p.input.use;
        p.input={...idle,yaw:p.yaw,pitch:p.pitch,use,crouch:!!p.input.crouch};
      }
      const i=p.input;
      if(!i.use)p.crankLatch=false;
      escapeHold(this,p,i);
      const jumping=p.vault,falling=p.vy< -4;
      // A late packet is different from releasing a key. Never invent
      // ground travel, but don't restart a sprint for one missed tick.
      if(inp||p.vault||p.y>0||p.queuedJump){
        p.gaps=0;move(p,i,this.solid);
      }else if(++p.gaps>3){
        p.vx=p.vz=p.speed=0;
      }
      if(p.shove)stagger(this,p);
      if(!jumping&&p.vault)this.emit('vault',{id:p.id});
      if(falling&&p.y===0)this.emit('land',{id:p.id});
      // A single shared cue, even when two players enter in the same tick.
      // Never trigger from above, from the floor below or after a collapse.
      const echo=this.arena.echo;
      if(echo&&this.echoAt==null&&p.floor===echo.floor&&inside(p,echo)&&
          (echo.house==null||!this.ruins[echo.house]?.down)){
        this.echoAt=this.age;
        this.emit('echo',{...echo.source,floor:echo.floor,cue:echo.cue});
      }
      const pinned=i.use&&nearRescue(p,all,this.solid);
      if(pinned){
        // Rescue takes priority over trading, repairing and collecting clues.
        i.buy=i.fire=false;
        if(!rescues.has(pinned.id)){
          rescues.add(pinned.id);
          rescuePin(this,p,pinned);
        }
      }
      this.act(p,i);
      i.deploy=i.buy=i.switch=i.load=i.jump=false;
      i.slot=0;i.item='';
      if(!p.hp||p.held)continue;
      if(i.use&&!pinned&&!p.vault&&p.y<.8){
        const victim=all.find(q=>q.hp<=0&&sameLevel(p,q)&&dist(q,p)<2.65&&clear(p,q,0,this.solid));
        if(!victim)this.mend(p,repairs);
        if(victim&&!revivers.has(victim.id)){
          revivers.add(victim.id);
          const last=alive.length===1?1.45:1;
          victim.revive+=DT*last*(p.perks.includes('medic')?2:1);
          if(victim.revive>=1.999)restoreAlly(this,p,victim,80);
        }
      }
      for(const q of this.items)if(!p.vault&&p.y<1.4&&q.life>0&&sameLevel(p,q)&&dist(p,q)<1.8&&clear(p,q,0,this.solid)){
        if(q.kind==='heal'){for(const x of alive)if(x.hp>0)x.hp=100}
        else if(q.kind==='ammo'){for(const x of all)refill(x)}
        else extendBoost(this.buffs,q.kind);
        q.life=0;this.emit('buff',{kind:q.kind});
      }
    }
    this.repair.forEach((_,i)=>{if(!repairs.has(i))this.repair[i]=0});
    for(const p of all){
      if(!revivers.has(p.id))p.revive=0;
      if(!rescues.has(p.id))p.rescue=0;
    }
    this.items=this.items.filter(q=>(q.life-=DT)>0);
    stepItems(this);
    this.tickBurns();
    if(this.supports.length)tickSupport(this,all);
    if(this.quills.length)tickQuills(this);
    tickOperation(this,alive);
    if(this.phase==='won')for(const p of all)breakHold(this,p);
    this.foes=this.foes.filter(e=>e.hp>0);
    if(this.phase==='break'&&!this.solo&&this.botSeats)for(const p of all)if(p.bot)this.breakReady.add(p.id);
    if(this.phase==='break'&&this.timer>3&&this.breakReady.size===all.length)this.timer=3;
    if(this.phase==='break'&&this.timer<=2.4&&this.director?.wave!==this.wave+1)this.plan(alive,this.wave+1);
    if(this.phase==='break'&&(this.timer-=DT)<=0){
      this.startWave(all.length);
    }
    if(this.hunt&&this.bossDefeated){for(const p of all)breakHold(this,p);this.phase='won';this.left=0;this.foes=[];return}
    if(this.phase==='wave'&&this.extracting){
      if(!this.director?.count&&this.op.next-this.age<1.85&&this.foes.length<6+alive.length*2)this.plan(alive);
      for(const e of this.foes){this.chase(e,alive);advanceEnemy(e,DT)}
      if(this.foes.some(e=>e.hp<=0))this.foes=this.foes.filter(e=>e.hp>0);
      return;
    }
    if(this.phase==='wave'){
      scaleQueue(this,all.length);
      const warning=this.run.twists[this.wave+1];
      if(warning&&!this.run.warned&&this.run.progress>=.65-1e-7){
        this.run.warned=true;this.emit('forecast',{wave:this.wave+1,title:warning.name,hint:warning.hint});
      }
      if(this.left>0&&(this.options.swarm?nextSwarm(this):this.foes.length<this.hordeLimit())){
        if(!this.director?.count||this.director.wave!==this.wave)this.plan(alive);
        if((this.next-=DT)<=0)this.spawn(alive);
      }
      if(this.options.swarm)indexCrowd(this);
      for(const e of this.foes){this.chase(e,alive);advanceEnemy(e,DT)}
      if(this.foes.some(e=>e.hp<=0))this.foes=this.foes.filter(e=>e.hp>0);
      if(this.keep&&this.stopDefense(all))return;
      if(!this.left&&!this.foes.length){
        this.quills=[];finishDefense(this);
        if((this.wave===8||rescueReady(this))&&!this.keep&&!this.options.endless){
          this.director=null;this.rush=0;
          if(this.finishOperation)this.finishOperation(all);
          else this.phase='won';
          return;
        }
        // A single maintenance pass at the transition, regardless of team size.
        if(this.keep){serviceBridges(this);serviceField(this)}
        resetPosts(this);this.supports=[];this.lures=[];this.phase='break';this.timer=resupplySeconds(this.arena.id,this.options.difficulty);this.alarm=0;this.alarmUsed=false;
        if(this.op?.site)stageSite(this);
        const bonus=this.keep?Math.min(1000,500+50*this.wave):350;
        const shares=all.length>1?Object.fromEntries(all.map(p=>[p.slot,p.squadCash??0])):undefined;
        const losses=Object.fromEntries(all.filter(p=>p.cashAtRisk).map(p=>[p.slot,p.cashAtRisk]));
        this.emit('clear',{wave:this.wave,bonus,shares,losses});
        for(const p of all){p.cashAtRisk=null;p.hp=100;p.points+=bonus;p.revive=0;p.grace=3;
          if(p.bot)refill(p);
          else for(const g of p.loadout.slice(0,2))g.stock=Math.min(stats(g).stock,g.stock+stats(g).mag)}
      }
    }
  }
  state(packed=false){
    return {type:'state',defeat:this.defeat,tapes:this.keep?this.tapes:undefined,
      breakReady:this.phase==='break'&&!this.solo&&!this.hunt?[...this.breakReady]:undefined,
      ready:this.phase==='lobby'?[...this.players.values()].filter(q=>q.ready).map(q=>q.id):undefined,keep:keepState(this),core:coreState(this),options:this.options,operation:operationState(this),signals:this.signals||[],
      ...(['over','won'].includes(this.phase)?{record:this.record||null,log:this.op?.events||[]}:{}),found:this.found,lead:this.lead,capacity:this.capacity,solo:this.solo,alarm:round(this.alarm||0),alarmUsed:!!this.alarmUsed,map:this.arena.id,hunt:this.hunt,bars:this.bars.slice(),drawbridges:bridgeState(this),repair:this.repair.map(round),host:this.host,phase:this.phase,wave:this.wave,timer:round(Math.max(0,this.timer)),paused:this.paused,
      echoAt:this.age-this.echoAt<4.8?round(this.echoAt):undefined,
      banks:bankState(this),storms:this.storms?.map(q=>({...q}))||[],
      breach:this.breachState(),ruins:this.ruins,wires:this.wires.map(w=>({...w})),
      quills:this.quills.slice(),
      flying:this.flying.map(q=>({id:q.id,kind:q.kind,x:round(q.x),y:round(q.y),z:round(q.z),vx:round(q.vx),vy:round(q.vy),vz:round(q.vz)})),
      lures:this.lures.map(q=>({id:q.id,x:round(q.x),z:round(q.z),floor:q.floor,life:round(q.life)})),
      supports:this.supports.map(s=>({...s,life:round(s.life),arrive:round(s.arrive)})),
      title:this.waveTitle,total:this.total,relay:null,pressure:pressureState(this),
      left:this.foes.length+this.left,age:round(this.age),buffs:{...this.buffs},items:this.items,
      players:[...this.players.values()].map(p=>({id:p.id,...(p.bot?{bot:true}:{}),post:p.hp?p.post??null:null,held:p.held,pinned:p.pinned,escape:p.escape,escapeMax:escapeMax(this,p),splatter:round(Math.max(0,(p.splatterUntil||0)-this.age)),rescue:round(p.rescue),name:p.name,slot:p.slot,character:p.character,finish:p.finish,vault:p.vault,aim:!p.held&&p.hp>0&&p.gaps<10&&!!p.aimHeld,crouch:round(p.crouch||0),emote:this.age<p.nextEmote?p.emote:'',emoteAt:this.age<p.nextEmote?round(p.emoteAt):0,armor:p.armor,mobility:p.mobility,...(this.keep?{cacheWave:p.cacheWave}:{}),bag:{...p.bag},...fieldState(p),recover:round(p.recover),perks:p.perks.slice(),licenses:p.licenses.slice(),cargo:p.cargo,savedWave:p.savedWave,owned:Object.keys(p.inventory),storedMags:storedMags(p),levels:Object.fromEntries(Object.values(p.inventory).map(g=>[g.id,g.level])),floor:round(p.floor),x:round(p.x),y:round(p.y),z:round(p.z),vx:round(p.vx),vy:round(p.vy),vz:round(p.vz),queuedJump:round(p.queuedJump),ledge:round(p.ledge||0),yaw:round(p.yaw),pitch:round(p.pitch),speed:round(p.speed),hp:Math.ceil(p.hp),gun:p.gun,loadout:p.loadout.map(g=>({...g})),...actionState(p,this.age-p.missed*DT),points:p.points,cashAtRisk:p.cashAtRisk||0,kills:p.kills,ack:p.ack,revive:round(p.revive)})),
      enemies:this.foes.map(e=>enemyState(e,this.age,packed)),
      events:this.events.splice(0)};
  }
}
