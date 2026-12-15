import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Match,apply,directFrame,restoreFrame} from '../server/simulation.mjs';
import {weekly,resupplySeconds} from '../src/tide/schedule.js';
import {packFrame,unpackFrame} from '../src/tide/wire.js';
import {records,startLog,summary} from '../src/tide/ledger.js';

const change=(g,p,difficulty)=>apply(g,p,{type:'difficulty',difficulty});
function squad(map='fortress',settings={}){
  const g=new Match('LEVELS',false,map);
  g.configure(settings);
  const host=g.add('host','Leader'),guest=g.add('guest','Scout');
  return {g,host,guest};
}

test('Only the current leader can set a valid tier in an active game, and Weekly is fixed',()=>{
  const {g,host,guest}=squad();
  assert.equal(change(g,host,'easy'),false);
  g.begin(host.id);
  for(const tier of ['easy',['easy'],'__proto__',null,'bad'])assert.equal(change(g,guest,tier),false);
  for(const tier of [['easy'],'__proto__',null,'bad','survival'])assert.equal(change(g,host,tier),false);
  assert.equal(change(g,{...host},'easy'),false);
  assert.equal(change(g,host,'siege'),true);
  assert.equal(g.timer,30);
  assert.equal(g.options.recordDifficulty,undefined);
  g.startWave(2);
  g.remove(host.id);
  assert.equal(change(g,host,'easy'),false);
  assert.equal(change(g,guest,'easy'),true);
  g.phase='over';
  assert.equal(change(g,guest,'nightmare'),false);
  const w=weekly(),weeklyRoom=squad(w.map,{weekly:w.id}).g;
  weeklyRoom.begin('host');
  assert.equal(change(weeklyRoom,weeklyRoom.players.get('host'),'easy'),false);
  assert.equal(weeklyRoom.options.difficulty,w.difficulty);
});

test('Easing a live wave immediately reduces incoming damage and pressure without changing foes or progress',()=>{
  const {g,host,guest}=squad('fortress',{difficulty:'nightmare',protectGenerator:false});
  g.begin(host.id);g.startWave(2);g.spawn([host,guest]);
  const e=g.foes[0],wave=[g.wave,g.total,g.left,g.spawned,e.hp,e.max],before=g.state();
  host.grace=guest.grace=0;
  g.hit(guest,e,20);
  assert.equal(guest.hp,74);
  assert.ok(change(g,host,'easy'));
  g.hit(host,e,20);
  assert.equal(host.hp,86);
  assert.ok(g.state().pressure.cap<before.pressure.cap);
  assert.deepEqual([g.wave,g.total,g.left,g.spawned,e.hp,e.max],wave);
  assert.equal(g.options.seed,before.options.seed);
  assert.equal(g.options.protectGenerator,false);
  assert.equal(g.options.endless,true);
  assert.equal(before.options.difficulty,'nightmare');
  g.foes=[];g.left=0;g.step();
  assert.equal(g.timer,105);
  assert.equal(resupplySeconds('town','easy'),90);
  assert.ok(change(g,host,'survival'));
  assert.equal(g.timer,105,'never cut short or refill a running break');
});

test('Difficulty changes survive a packed delta and checkpoint, scoring the easiest tier until rematch',()=>{
  const {g,host}=squad('pier',{difficulty:'siege'});
  g.begin(host.id);g.startWave(2);
  const before={...g.state(),round:1,frame:95};
  change(g,host,'easy');
  const now={...g.state(),round:1,frame:96};
  const message=directFrame(before,now);
  assert.equal(message.type,'delta');
  const restored=restoreFrame(before,unpackFrame(packFrame(message)));
  assert.equal(restored.options.difficulty,'easy');
  assert.ok(restored.events.some(e=>e.type==='dispatch'&&e.text.includes('Easy')));
  const rejoined=Match.restore(structuredClone(g.checkpoint()));
  assert.deepEqual(rejoined.state().options,now.options);
  assert.ok(change(rejoined,rejoined.players.get(host.id),'nightmare'));
  const s=rejoined.state();
  assert.equal(s.options.recordDifficulty,'easy');
  assert.equal(s.options.difficulty,'nightmare');
  startLog(s,false);
  summary({...s,phase:'won'},host.id);
  assert.equal(records('pier','easy').wins,1);
  assert.equal(records('pier','nightmare').runs,0);
  assert.ok(!records('pier','easy').badges.includes('Night watch'));
  rejoined.phase='over';rejoined.begin(host.id);
  assert.equal(rejoined.options.difficulty,'nightmare');
  assert.equal(rejoined.options.recordDifficulty,undefined);
});

test('The paused solo link confirms difficulty changes without waiting for an animation tick',async t=>{
  const hooks=registerHooks({resolve(id,ctx,next){
    if(id==='match'||id.startsWith('tide/'))return {shortCircuit:true,url:new URL('../src/'+id+(id==='match'?'.js':''),import.meta.url).href};
    return next(id,ctx);
  }});
  t.after(()=>hooks.deregister());
  const {createLink}=await import('../src/link.js');
  const socket=createLink(),send=m=>socket.send(JSON.stringify(m));
  t.after(()=>socket.close());
  let current;
  socket.onmessage=({data})=>{current=JSON.parse(data)};
  send({type:'enter',map:'fortress',mode:'solo',difficulty:'easy'});
  assert.equal(current.options.difficulty,'easy');
  send({type:'pause',on:true});
  send({type:'difficulty',difficulty:'survival'});
  assert.equal(current.options.difficulty,'survival');
  assert.equal(current.paused,true);
  assert.equal(current.age,0);
  send({type:'pause',on:false});
  const resumed=socket.advance();
  assert.ok(resumed.age>0);
  assert.equal(resumed.options.difficulty,'survival');
});

test('Impossible doubles life and incoming damage immediately and preserves the wounded across repeated changes',()=>{
  const {g,host,guest}=squad('fortress',{difficulty:'easy'});
  g.begin(host.id);g.startWave(2);g.spawn([host,guest]);
  const e=g.foes[0],first=e.max;
  e.hp=17;
  const boss={kind:'warden',hp:1300,max:6500,stage:3,charge:.41};
  g.foes.push(boss);
  const same=g.left;
  assert.ok(change(g,host,'impossible'));
  assert.deepEqual([e.hp,e.max,boss.hp,boss.max,boss.charge,g.left],[34,2*first,2600,13000,.41,same]);
  guest.grace=0;
  g.hit(guest,e,20);
  assert.equal(guest.hp,60);
  g.damage(host,e,33);
  for(let i=0;i<10;i++){
    assert.ok(change(g,host,'easy'));
    assert.equal(e.hp,.5);
    assert.ok(change(g,host,'impossible'));
    assert.equal(e.hp,1);
  }
  assert.equal(g.options.recordDifficulty,'easy');
  assert.equal(host.kills,0);
  assert.equal(boss.hp/boss.max,.2);
  const saved=Match.restore(structuredClone(g.checkpoint()));
  assert.equal(saved.options.difficulty,'impossible');
  assert.equal(saved.foes[0].hp,1);
});

// Impossible can open with any of these three variants. Test each starting
// health and chase speed deterministically instead of assuming a walker.
for(const [seed,kind,hp] of [[0,'walker',140],[2,'runner',112],[4,'sprinter',112]])
test('Impossible starts with a '+kind+' and speeds up a live chase without changing the queue',()=>{
  const {g,host,guest}=squad('fortress',{difficulty:'impossible',protectGenerator:false});
  g.options.seed=seed;
  g.begin(host.id);g.startWave(2);g.spawn([host,guest]);
  const e=g.foes[0];
  assert.equal(e.kind,kind);
  assert.equal(e.max,hp);
  assert.equal(g.total,59);
  Object.assign(host,{x:2,z:5,floor:0});
  Object.assign(guest,{x:2,z:5,floor:0});
  function speed(){
    Object.assign(e,{x:2,z:10,floor:0,gate:null,repath:0,focus:host.id,goal:null,order:1});
    g.chase(e,[host,guest]);
    return e.speed;
  }
  const frenzy=speed();
  assert.ok(change(g,host,'survival'));
  const normal=speed();
  assert.ok(normal>0);
  assert.ok(Math.abs(frenzy/normal-1.3)<1e-5);
  assert.ok(change(g,host,'easy'));
  assert.ok(Math.abs(speed()/normal-.85)<1e-5);
  assert.equal(g.total,59);
});
