import {initDefense,stageDefense,tickDefense,defenseState} from 'tide/defense.js';
import {DT,dist,clear,sameLevel,toBox,extendBoost} from 'tide/shared.js';
import {storeFor} from 'tide/stores.js';
import {stageSite,siteState,tickSite} from 'tide/site-operation.js';
import {siteTargets} from 'tide/site-rules.js';
import {siteMaps} from 'tide/map-list.js';

export const powers=['lift','lights','shutters'];
export const missions={
  ...Object.fromEntries(Object.entries(siteMaps).map(([id,q])=>[id,[q.name,q.power,q.hint]])),
  evergreen:['Mountain rescue','Tune patrol radios','Connect each relay to slow the infected for seven seconds.'],
  eden:['New growth','Restore irrigation','Turn on each feeder to restore squad health.'],
  ashfield:['Keep the lights on','Defend any porch','Save a house to reinforce nearby boards. The others take damage.'],
  vesper:['Emergency circuit','Route hotel power','At the panel choose 4 Lift, 5 Lights or 6 Shutters. Hold to connect.'],
  pier:['Manifest 13','Bypass cargo gate','Hold the switch to clear a shortcut and collect freight.'],
  blackwater:['Light the channel','Ignite a beacon','Restore visibility and earn a brief freeze.'],
  town:['The last delivery','Move the medicine','Take the case to the next market. A downed courier drops it.']
};
const close=(g,p,q,r=2.7)=>p&&q&&p.hp>0&&!p.held&&!p.vault&&p.y<.85&&sameLevel(p,q)&&dist(p,q)<=r&&clear(p,q,0,g.solid);
const clean=q=>({x:+q.x.toFixed(2),z:+q.z.toFixed(2),floor:+(q.floor||0).toFixed(2)});
const int=x=>Math.max(0,Math.ceil(x));
export function initOperation(g){
  g.extracting=false;
  g.signals=[];
  g.op={wave:-1,index:0,done:0,saved:0,beacons:0,gates:0,power:'',choice:1,status:'idle',progress:0,deadline:0,events:[],votes:new Set(),team:Array.from(g.players.values(),q=>q.name)};
  if(stageSite(g)){g.defense=null;g.holdRoute=null}
  else initDefense(g);
}
function note(g,text){
  const e={at:Math.floor(g.age),wave:g.wave,text};
  g.op.events.push(e);
  if(g.op.events.length>12)g.op.events.shift();
  g.emit('dispatch',{text});
}
function points(g,n){
  for(const q of g.players.values())q.points+=n;
}
function strengthen(g,q,r){
  for(const [i,b] of g.arena.bars.entries()){
    if(g.bars[i]<=0||toBox(q,b)>r)continue;
    g.bars[i]=100;
  }
}
function fail(g){
  const o=g.op;
  o.status='miss';o.carrier='';o.parcel=null;
  if(g.arena.id==='ashfield'){
    for(const [i,b] of g.arena.bars.entries())if(g.bars[i]>0)g.damageBar(i,24);
    note(g,'Porches lost · boards took damage');
  }else note(g,'Contract expired · no bonus');
}
function complete(g,q,idx){
  const o=g.op,id=g.arena.id;
  o.done++;o.status='done';o.progress=1;o.carrier='';o.parcel=null;
  const prize=[180,240,320][o.index];
  points(g,prize);
  let result=q.name;
  if(id==='ashfield'){
    o.saved|=1<<idx;
    strengthen(g,q,17);
    for(const [i,b] of g.arena.bars.entries())if(toBox(q,b)>17&&g.bars[i]>0)g.damageBar(i,21);
    result+=' fortified';
  }else if(id==='vesper'){
    o.power=powers[o.choice];
    if(o.power==='shutters')strengthen(g,q,200);
    if(o.power==='lights')extendBoost(g.buffs,'surge',15);
    result=['Lift connected · J at a panel to ride','Hotel lit · double damage','Shutters reinforced'][o.choice];
  }else if(id==='pier'){
    const gate=g.arena.bars.findIndex(b=>b.gate===o.index);
    o.gates|=1<<o.index;
    if(gate>=0&&g.bars[gate]>0)g.damageBar(gate,1000);
    g.items.push({...clean(q),id:++g.uid,life:30,kind:'ammo'});
    result+=' cleared';
  }else if(id==='evergreen'){
    extendBoost(g.buffs,'freeze',7);
    result+=' connected';
  }else if(id==='blackwater'){
    o.beacons++;extendBoost(g.buffs,'freeze',7);
    result+=' lit';
  }else{
    for(const p of g.players.values())if(p.hp>0)p.hp=100;
    result+=' supplied';
  }
  note(g,result+' · +$'+prize+' each');
}
export function protectedBar(g,j){
  const o=g.op,b=g.arena.bars[j];
  if(!o||!b)return false;
  if(o.power==='shutters'&&g.bars[j])return true;
  return !!o.saved&&g.arena.mission.nodes.some((q,i)=>o.saved&(1<<i)&&toBox(q,b)<17);
}
export function availableObjectives(mission,id,o,viewer){
  if(!mission||!o||id==='fortress')return [];
  if(o.status==='site')return siteTargets(mission,id,o.site,viewer);
  if(o.status==='defend'&&o.defense?.hp)return [o.defense];
  if(o.status==='evac'||o.status==='offer')return [mission.exit];
  if(!['active','brief'].includes(o.status))return [];
  if(id==='ashfield')return mission.nodes.filter((_,i)=>!(o.saved&(1<<i)));
  if(id==='town'&&!o.carrier)return [o.parcel||mission.nodes[o.index]];
  return [id==='town'?mission.nodes[o.index+1]||mission.exit:mission.nodes[o.index]];
}
function setStage(g){
  const o=g.op,w=g.wave,id=g.arena.id;
  if(o.status==='active')fail(g);
  o.wave=w;o.phase=g.phase;o.progress=0;o.deadline=0;o.votes.clear();
  o.status='idle';o.carrier='';o.parcel=null;o.picked=-1;
  const n=g.phase==='break'?w+1:w;
  if(g.holdRoute){stageDefense(g,n);if(g.defense)o.status='defend'}
  if(w===6&&g.phase==='break'&&!g.options.endless){
    o.status='offer';o.deadline=g.age+Math.min(12,g.timer-1);return;
  }
  if(g.holdRoute)return;
  if(![2,4,6].includes(n))return;
  o.index=n/2-1;o.status=g.phase==='break'?'brief':'active';
  if(o.status==='active'){
    o.deadline=g.age+(id==='town'||id==='vesper'?95:id==='ashfield'?65:75);
    g.emit('dispatch',{text:missions[id][1]+' · +$'+[180,240,320][o.index]+' each'});
  }
}
export function beginEvac(g,all,early=false){
  const o=g.op;
  g.phase='wave';g.extracting=true;g.left=0;g.relay=null;
  o.status='evac';o.early=early;o.progress=0;o.deadline=g.age+(early?55:80);
  o.next=g.age+4;o.votes.clear();o.stranded=false;
  g.director=null;
  for(const p of all){if(!p.hp){p.cashAtRisk=null;p.hp=55;p.grace=5;p.revive=0}p.hp=Math.max(p.hp,55)}
  note(g,(early?'Early pickup':'Final pickup')+' · reach '+g.arena.mission.exit.name);
}
function evac(g,alive){
  const o=g.op,q=g.arena.mission.exit;
  const party=alive.filter(p=>close(g,p,q,4.3));
  o.progress=Math.max(0,o.progress+DT*(party.length?(party.length===alive.length?1/5:1/10):-.18));
  if(o.progress>=1-1e-7){
    o.status='win';g.phase='won';g.left=0;g.foes=[];g.extracting=false;
    o.aboard=party.length;
    note(g,party.length+' extracted at '+q.name);return;
  }
  if(g.age>=o.deadline){
    o.stranded=true;g.phase='over';g.extracting=false;note(g,'Last transport departed');return;
  }
  if(!g.director?.count&&o.next-g.age<=1.35&&g.foes.length<6+alive.length*2)g.plan(alive);
  if(g.age>=o.next&&g.foes.length<6+alive.length*2){
    g.left=1;g.spawn(alive);g.left=0;
    o.next=g.age+Math.max(.8,2.25-.28*alive.length);
  }
}
export function tickOperation(g,alive){
  const o=g.op;
  if(!o)return;
  if(g.arena.id==='town'&&o.status==='active'&&o.carrier&&!g.players.get(o.carrier)?.hp){
    const previous=g.players.get(o.carrier);
    o.carrier='';
    if(previous&&!previous.vault&&previous.y<.5)o.parcel=clean(previous);
    else if(!o.parcel||Math.abs(o.parcel.floor)>1)o.parcel=clean(g.arena.mission.nodes[o.index]);
    g.emit('dispatch',{text:'Medicine dropped · pick it up'});
  }
  if(g.signals.length){
    for(let i=g.signals.length-1;i>=0;i--)if(g.signals[i].until<g.age)g.signals.splice(i,1);
  }
  if(g.hunt||g.arena.id==='fortress'||!g.arena.mission)return;
  if(g.extracting){evac(g,alive);return}
  if(o.site){tickSite(g);return}
  if(o.wave!==g.wave||o.phase!==g.phase)setStage(g);
  if(o.status==='offer'){
    if(g.age>=o.deadline)o.status=g.defense?'defend':'idle';
    else if(alive.some(p=>!p.bot)&&alive.every(p=>p.bot||o.votes.has(p.id)))beginEvac(g,[...g.players.values()],true);
    return;
  }
  if(g.holdRoute){tickDefense(g,alive);return}
  if(o.status!=='active')return;
  if(g.age>=o.deadline){fail(g);return}
  const id=g.arena.id,m=g.arena.mission;
  const candidates=availableObjectives(m,id,o);
  let target=candidates[0],held=false;
  if(id==='town'){
    const carrier=g.players.get(o.carrier);
    if(carrier?.hp>0){
      if(!carrier.vault&&carrier.y<.5)o.parcel=clean(carrier);
      held=close(g,carrier,target);
    }else{
      if(o.carrier){o.carrier='';o.parcel=carrier?clean(carrier):o.parcel;return}
      const p=alive.find(p=>close(g,p,target,2.1));
      if(p){o.carrier=p.id;o.parcel=clean(p);note(g,p.name+' picked up the case')}
      return;
    }
  }else{
    const at=candidates.find(q=>alive.some(p=>close(g,p,q)));
    if(at){
      held=true;target=at;
      const idx=m.nodes.indexOf(at);
      if(idx!==o.picked){o.picked=idx;o.progress=0}
    }
  }
  const seconds=id==='town'?2:id==='ashfield'?10:id==='vesper'?6:5;
  o.progress=Math.max(0,o.progress+DT*(held?1/seconds:-.065));
  if(o.progress>=1-1e-6)complete(g,target,m.nodes.indexOf(target));
}
export function operationAction(g,p,m){
  const o=g.op;
  if(!o||!p.hp||g.hunt||g.arena.id==='fortress'||!g.arena.mission||!['break','wave'].includes(g.phase))return;
  if(o.status==='offer'&&!m.choice&&g.age<o.deadline){
    if(o.votes.has(p.id))o.votes.delete(p.id);else o.votes.add(p.id);
    return;
  }
  const nodes=g.arena.mission.nodes;
  if(g.arena.id!=='vesper')return;
  if(powers.includes(m.choice)&&o.status==='active'&&close(g,p,nodes[o.index])){
    o.choice=powers.indexOf(m.choice);return;
  }
  if(o.power!=='lift'||m.choice||p.liftAt>g.age)return;
  const i=nodes.findIndex(q=>close(g,p,q));
  if(i<0)return;
  const target=nodes[(i+1)%3];
  if([...g.players.values(),...g.foes].some(a=>sameLevel(a,target)&&dist(a,target)<.7))return;
  Object.assign(p,clean(target),{y:0,vy:0,vx:0,vz:0,vault:null,liftAt:g.age+3});
  p.grace=Math.max(.65,p.grace);
}
export function operationState(g){
  const o=g.op;
  if(!o||g.hunt||g.arena.id==='fortress'||!g.arena.mission)return null;
  const defense=defenseState(g);
  const lastHold=o.lastHold?.until>g.age&&g.phase==='break'?o.lastHold.text:undefined;
  return {defense,lastHold,...(o.site?{site:siteState(o)}:{}),status:o.status,index:o.index,done:o.done,saved:o.saved,power:o.power,choice:o.choice,beacons:o.beacons,
    gates:o.gates,fog:g.arena.id==='blackwater'&&o.status==='active',picked:o.picked,progress:o.status==='defend'&&defense?defense.hp/100:Math.round(o.progress*100)/100,
    seconds:int(o.deadline-g.age),votes:[...o.votes],carrier:o.carrier||'',parcel:o.carrier?null:o.parcel,
    // "early" denotes a voluntary withdrawal for the original scorebooks.
    // Earning a pickup by completing a Rescue contract is a full win.
    early:!!o.early&&!o.site,...(o.early&&o.site?{rescue:true}:{}),
    aboard:o.aboard||0,stranded:!!o.stranded};
}
// All coordinates originate from authoritative actors and landmarks. A spectator
// may call for help on their own body but cannot mark hidden enemies.
export function signal(g,p){
  if(!g.op||p.markAt>g.age||!['wave','break'].includes(g.phase))return;
  const down=p.hp<=0;
  p.markAt=g.age+(down?8:1.6);
  let mark=p,label=down?'Revive':'Regroup';
  if(!down){
    const dx=-Math.sin(p.yaw),dz=-Math.cos(p.yaw);
    let best=1;
    function test(q,name,rank){
      const d=dist(p,q);
      if(d<.01||d>52||!sameLevel(p,q))return;
      const dot=((q.x-p.x)*dx+(q.z-p.z)*dz)/d;
      const weight=(1-dot)*4+d*.002+rank;
      if(dot<(d<4?.78:.975)||weight>=best||!clear(p,q,0,g.solid))return;
      mark=q;label=name;best=weight;
    }
    for(const q of g.players.values())if(!q.hp)test(q,'Revive',0);
    for(const e of g.foes)test(e,e.kind==='warden'?'Boss':'Danger',.09);
    for(const q of g.items)test(q,'Supplies',.12);
    if(g.op.site)for(const q of availableObjectives(g.arena.mission,g.arena.id,g.op,p.id))test(q,q.name,.12);
    for(const q of [...g.arena.stations,storeFor(g.arena)])test(q,'Supplies',.18);
  }
  const s={...clean(mark),slot:p.slot,label,until:Math.round((g.age+(down?7:5))*10)/10};
  g.signals=g.signals.filter(q=>q.slot!==p.slot);g.signals.push(s);
  g.emit('mark',{slot:p.slot,label});
}
export function lateSpawn(g,p){
  const squad=[...g.players.values()].filter(a=>a!==p&&a.hp>0);
  let best=-Infinity,spot;
  for(const [x,z] of g.arena.starts||[[p.x,p.z]]){
    const at={x,z,floor:0};
    if(squad.some(a=>sameLevel(a,at)&&dist(a,at)<.9))continue;
    const safe=Math.min(20,...g.foes.filter(a=>sameLevel(at,a)).map(a=>dist(a,at)));
    const friends=Math.min(60,...squad.map(a=>dist(a,at)));
    const score=safe*3-friends*.28;
    if(score>best){spot=at;best=score}
  }
  if(spot)Object.assign(p,spot);
  p.grace=5;
}
