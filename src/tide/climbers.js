// Window anchors come from the remaining sills in this particular match.
// Compute them once per immutable layout, including the two original shops.
import {DT,storey,clear,dist,inside,clamp,slide,toBox,windowKey,intersect,nearbyGate,syncWindowPanels} from 'tide/shared.js';
import {reinforceBridge} from 'tide/drawbridges.js';
import {nimble,haulTime} from 'tide/traversal.js';
import {ladderStep} from 'tide/roofs.js';
import {twistAt,difficultyFor} from 'tide/campaign.js';

const layouts=new WeakMap();
export function windows(a){
  if(layouts.has(a))return layouts.get(a);
  const result=new Map(),byHouse=new Map();
  const lower=a.fixed.ground.concat(a.bars);
  for(const b of a.fixed.upper){
    if(b.kind!=='sill')continue;
    const h=a.houses.find(q=>inside(b,q));
    if(!h)continue;
    const vertical=b.w<b.d,dx=vertical?Math.sign(2*b.x-h.x0-h.x1):0;
    const dz=vertical?0:Math.sign(2*b.z-h.z0-h.z1);
    const width=Math.max(b.w,b.d);
    const key=windowKey(b);
    const pane={key,x:b.x,z:b.z,floor:storey,width,dx,dz,house:h.index??a.houses.indexOf(h)};
    const anchors=[];
    for(const offset of [0,-.54,.54,-1,1]){
      if(Math.abs(offset)>width/2-.4)continue;
      const x=b.x+offset*dz,z=b.z+offset*dx;
      const low={x:x+.84*dx,z:z+.84*dz,floor:0};
      const high={x:x-.81*dx,z:z-.81*dz,floor:storey};
      if(toBox(high,h.stair)<.42||lower.some(o=>toBox(low,o)<.37)||a.ramps.some(o=>toBox(low,o)<.38))continue;
      if(a.fixed.wings.some(o=>toBox(low,o)<.35)||a.fixed.upper.some(o=>toBox(high,o)<.36))continue;
      anchors.push({low,high,key,dx,dz});
    }
    const slot={pane,anchors,box:b};
    result.set(key,slot);
    if(!byHouse.has(h))byHouse.set(h,[]);
    byHouse.get(h).push(slot);
  }
  const all={result,byHouse};
  layouts.set(a,all);return all;
}
export function nearbyWindow(p,a,wires=[]){
  if(!(p.hp>0)||p.vault||p.y>.12||Math.abs((p.floor||0)-storey)>.01)return null;
  const house=a.houses.find(h=>inside(p,h));
  if(!house)return null;
  let best=1.94,found;
  for(const {pane,box} of windows(a).byHouse.get(house)||[]){
    const d=toBox(p,box);
    if(d>=best)continue;
    const x=clamp(p.x,box.x0,box.x1)-.25*pane.dx;
    const z=clamp(p.z,box.z0,box.z1)-.25*pane.dz;
    if(!clear(p,{x,z},0,a.fixed.upper))continue;
    best=d;found=pane;
  }
  if(!found)return null;
  const board=wires.find(w=>w.key===found.key);
  return {...found,hp:board?.hp||0,braceable:a.id==='fortress',reinforced:!!board?.reinforced};
}
// Retain wire as the short inventory / network key in existing saves and
// delta frames. One prepaid kit fits an entire window. Patch only the missing
// planks on damaged windows, keeping the kit for the next empty opening.
export const plankHealth=25;
export const plankCount=w=>Math.ceil(w.hp/plankHealth);
export function windowQuote(p,w){
  if(w.hp===100&&w.braceable&&!w.reinforced)return {kit:false,cost:250,upgrade:true};
  const kit=!w.hp&&p.bag?.wire>0;
  return {kit,cost:w.hp?Math.ceil((100-w.hp)/plankHealth)*15:kit?0:100};
}
function mendWindow(game,p,w,cost=0,kit=false,upgrade=false){
  const repaired=w.hp>0&&!upgrade;
  if(upgrade)w.reinforced=true;
  if(repaired)p.repairs++;
  w.hp=100;
  if(w.braceable){w.built=game.age;syncWindowPanels(game.solid,game.wires)}
  game.emit('wire',{x:w.x,z:w.z,floor:storey,id:p.id,install:true,repaired,cost,kit,upgrade});
}
export function boardWindow(game,p){
  const gate=nearbyGate(p,game.arena,game.bars);
  if(gate)return reinforceBridge(game,p,gate.bar);
  const w=nearbyWindow(p,game.arena,game.wires);
  if(!w)return game.arena.id==='fortress'?'Stand beside a crank wheel or upstairs window':'Stand beside an upstairs window';
  const {cost,kit,upgrade}=windowQuote(p,w);
  if(w.hp===100&&!upgrade)return 'All four planks are intact';
  const old=game.wires.find(q=>q.key===w.key);
  // Two allies pressing K to board the same opening must not also
  // purchase an upgrade the second player was never offered.
  if(upgrade&&game.age-old.built<.46)return 'Window just boarded';
  const {box}=windows(game.arena).result.get(w.key);
  for(const q of game.players.values()){
    const v=q.vault;
    if((v?.window||v?.climb==='window')&&intersect(v.x,v.z,v.tx-v.x,v.tz-v.z,box,.3)<=1)return 'Window in use';
  }
  if(game.foes.some(e=>e.hp>0&&e.crossing?.key===w.key&&e.crossing.t>.7))return 'Clear the window first';
  if(p.points<cost)return 'Need $'+(cost-p.points)+' more';
  if(kit)p.bag.wire--;
  else{p.points-=cost;p.buys++;}
  if(!old)game.wires.push(w);
  mendWindow(game,p,old||w,cost,kit,upgrade);
}
export function patchWindows(game,p){
  if(p.floor!==storey)return 0;
  let n=0;
  const {result}=windows(game.arena);
  for(const w of game.wires){
    if(!w.hp||w.hp>=100||dist(p,w)>7||!result.has(w.key))continue;
    const side={x:w.x-.24*w.dx,z:w.z-.24*w.dz};
    if(!clear(p,side,0,game.solid))continue;
    mendWindow(game,p,w);n++;
  }
  return n;
}
export function tickWires(game){
  if(!game.wires.length)return;
  const {result}=windows(game.arena);
  for(let i=game.wires.length-1;i>=0;i--){
    const w=game.wires[i];
    if(w.hp<=0||!result.has(w.key))game.wires.splice(i,1);
  }
}

// Each fourth-wave pack has a chance of fielding a sprinter. By wave
// eight every third runner can surge. Stagger their acceleration phases.
export function enhancedPace(game,kind,pace){
  if(kind!=='runner'||game.wave<4)return {kind,pace};
  const which=(game.spawned*7+game.wave*3)%13;
  return which<Math.min(7,2+Math.floor((game.wave-4)/2))?{kind:'sprinter',pace:pace+.48}:{kind,pace};
}
export function strideFactor(e,age){
  if(e.kind!=='sprinter')return 1;
  const cycle=(age+e.id*1.181)%3.4;
  const t=clamp((cycle-.66)/1.35,0,1);
  return .92+.51*Math.sin(Math.PI*t)**2;
}

const ramp=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function release(e,point){
  Object.assign(e,point);
  e.crossing=null;e.goal=e.edge=e.over=e.targetDeck=null;e.speed=0;e.repath=0;
}
// Wait at street level until the previous climber has moved clear. This
// check is local to the match and naturally frees the rungs on a kill.
export function startLadder(game,e,dt){
  const ladder=e.edge,{low,high,dx,dz}=ladder;
  e.yaw=Math.atan2(-dx,-dz);
  e.speed=e.attack=e.repath=0;e.board=e.victim=e.goal=null;
  if(game.foes.some(q=>q.hp>0&&q.crossing?.ladder===ladder&&q.crossing.t<.34))return;
  e.crossing={ladder,low,high,up:true,t:0,duration:haulTime(e,high.floor),x:e.x,z:e.z,y:0,
    midX:low.x,midZ:low.z,tx:high.x,tz:high.z};
  e.edge=null;
  game.emit('scramble',{x:low.x,z:low.z,floor:high.floor});
  ascendLadder(game,e,dt);
}
function ascendLadder(game,e,dt){
  const c=e.crossing;
  let t=Math.min(1,c.t+dt/c.duration);
  // A slow effect can catch the lead climber after the next one starts.
  for(const q of game.foes){
    const ahead=q.crossing;
    if(ahead?.ladder===c.ladder&&q.hp>0&&ahead.t>c.t)t=Math.min(t,ahead.t-.26);
  }
  c.t=Math.max(c.t,t);
  ladderStep(e,c,c.t,'floor');
  if(c.t===1)release(e,c.high);
}
function ascend(game,e,dt){
  const c=e.crossing,{high,low}=c;
  if(!windows(game.arena).result.has(c.key)){
    release(e,low);return;
  }
  // Hold on the exterior face. A climber visibly draws back, lunges,
  // breaks a single plank, then winds up again. Freeze slows that clock.
  const boards=c.t>=.63&&c.t<=.7&&game.wires.find(w=>w.key===c.key&&w.hp>0);
  if(boards){
    const rate=twistAt(game)==='Brittle timber'?2:1;
    c.beat=(c.beat??.55)+dt*rate;
    const wind=clamp((c.beat-.62)/.38,0,1);
    const reach=Math.sin(Math.PI*wind);
    c.t=.66-.029*reach+.035*wind;
    e.x=low.x+(wind*.16-reach*.09)*(high.x-low.x);
    e.z=low.z+(wind*.16-reach*.09)*(high.z-low.z);
    const lip=4.14-.12*reach+.23*wind;
    e.floor=clamp(lip,e.floor-dt*4,e.floor+dt*4);
    e.attack=wind*.31;
    if(c.beat>=1){
      boards.hp=Math.max(0,boards.hp-plankHealth/(boards.reinforced?2:1));
      if(boards.braceable)syncWindowPanels(game.solid,game.wires);
      game.emit('wire',{x:boards.x,z:boards.z,floor:storey,install:false,
        broken:boards.hp===0,left:plankCount(boards)});
      c.beat=-.18;
    }
    return;
  }
  const t=c.t=Math.min(1,c.t+dt/c.duration);
  // Reach the lip, tuck beneath the lintel and land on the far side.
  const climb=Math.min(1,t/.81);
  const travel=ramp(.758,.944,t);
  const pulse=Math.sin(8*Math.PI*climb);
  const rise=climb-.021*pulse;
  const height=4.69*rise-.89*ramp(.91,1,t);
  e.floor=c.beat!=null&&t<.81?Math.max(height,e.floor):height;
  e.x=low.x+(high.x-low.x)*travel;
  e.z=low.z+(high.z-low.z)*travel;
  if(t===1)release(e,high);
}
function routeToWindow(game,e,house,target){
  // Do one cheap candidate search at intervals, using the ordinary
  // pursuit graph until a window has an unobstructed exterior approach.
  let best=null,score=Infinity;
  for(const {anchors} of windows(game.arena).byHouse.get(house)||[]){
    for(const a of anchors){
      const d=dist(e,a.low);
      if(d>17)continue;
      const cost=d+.42*dist(a.high,target);
      if(cost>=score||!clear(e,a.low,.314,game.solid))continue;
      if(game.foes.some(q=>q!==e&&q.hp>0&&(q.crossing?.key===a.key||q.windowGoal?.key===a.key)))break;
      best=a;score=cost;
    }
  }
  return best;
}
export function facadeStep(game,e,target,dt){
  if(e.crossing?.ladder){ascendLadder(game,e,dt);return true}
  if(e.crossing?.facade){ascend(game,e,dt);return true}
  if(e.wallDelay>0){e.wallDelay-=dt;return false}
  const agile=nimble(e);
  if(e.crossing||e.floor||target.floor!==storey||target.attractor||!game.wave||
      !(agile||e.kind==='walker'&&(e.id+game.wave)%4<Math.min(3,1+Math.floor(game.wave/3)))){
    e.windowGoal=null;return false;
  }
  const house=game.arena.houses.find(h=>inside(target,h));
  if(!house||inside(e,house)||e.attack>0){e.windowGoal=null;return false}
  if(e.windowGoal&&(!inside(e.windowGoal.high,house)||!windows(game.arena).result.has(e.windowGoal.key)))e.windowGoal=null;
  if(!e.windowGoal){
    if(e.wallCheck>0){e.wallCheck-=dt;return false}
    e.wallCheck=.35;
    e.windowGoal=routeToWindow(game,e,house,target);
    if(!e.windowGoal)return false;
  }
  const edge=e.windowGoal,{low,dx,dz}=edge;
  const d=dist(e,low);
  if(d<.11){
    e.crossing={...edge,facade:true,t:0,up:true,duration:haulTime(e,4.69)+.14};
    e.yaw=Math.atan2(-dx,-dz);
    e.speed=e.attack=e.repath=0;e.board=e.victim=e.goal=e.edge=e.over=e.windowGoal=null;
    game.emit('scramble',{x:low.x,z:low.z,floor:storey});
    ascend(game,e,dt);return true;
  }
  e.yaw=Math.atan2(low.x-e.x,low.z-e.z);
  const pace=e.pace*difficultyFor(game).pursuit*strideFactor(e,game.age)*(e.hurt>0?e.awake?.93:.52:1);
  e.speed=pace*(dt/DT);
  const step=Math.min(d,dt*pace);
  slide(e,(low.x-e.x)*step/d,(low.z-e.z)*step/d,.31,game.solid);
  if(dist(e,low)>=d-.0001||e.floor){e.windowGoal=null;e.wallDelay=.8}
  return true;
}
