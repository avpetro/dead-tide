import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Match,apply,directFrame,restoreFrame} from '../server/simulation.mjs';
import {hordeSizes,weekly} from '../src/tide/schedule.js';
import {packFrame,unpackFrame} from '../src/tide/wire.js';
import {records,startLog,summary} from '../src/tide/ledger.js';

const resize=(g,p,hordeSize)=>apply(g,p,{type:'hordeSize',hordeSize});
function room(map='fortress',settings={},hunt=false){
  const g=new Match('HORDES',false,map,hunt);
  g.configure(settings);
  if(!g.options.weekly)g.options.seed=8762;
  const host=g.add('host','Leader');
  return {g,host};
}

test('Only the current leader may choose a supported numeric horde size',()=>{
  assert.deepEqual(hordeSizes,[.5,1,1.5,2,3]);
  const {g,host}=room('pier',{hordeSize:'3'});
  const guest=g.add('guest','Scout');
  assert.equal(g.options.hordeSize,1);
  assert.equal(resize(g,guest,2),false);
  assert.equal(resize(g,host,2),true);
  g.begin(host.id);
  for(const size of [undefined,null,'3',[3],false,0,-1,.99,1.2,4,NaN,Infinity,2]){
    assert.equal(resize(g,host,size),false);
  }
  assert.equal(resize(g,{...host},3),false);
  assert.equal(resize(g,guest,3),false);
  assert.equal(g.options.hordeSize,2);
  g.remove(host.id);
  assert.equal(resize(g,host,3),false);
  assert.equal(resize(g,guest,3),true);
  g.wave=7;g.startWave(1);g.left=0;g.step();
  assert.equal(g.extracting,true);
  assert.equal(resize(g,guest,1),false);
  g.extracting=false;
  for(const phase of ['won','over']){
    g.phase=phase;
    assert.equal(resize(g,guest,1),false);
  }
});

test('Weekly and Boss Hunt ignore custom horde sizes at launch and during play',()=>{
  const w=weekly();
  for(const {g,host} of [room(w.map,{weekly:w.id,hordeSize:3}),room('town',{hordeSize:.5},true)]){
    assert.equal(resize(g,host,2),false);
    g.begin(host.id);
    assert.equal(g.options.hordeSize??1,1);
    assert.equal(resize(g,host,.5),false);
    g.startWave(1);
    assert.equal(resize(g,host,3),false);
    assert.equal(g.total,g.hunt?9:34);
  }
});

test('The resupply preview matches the actual queue across maps, sizes and odd co-op counts',()=>{
  for(const [map,base] of [['fortress',59],['town',53]]){
    for(const size of hordeSizes){
      const {g,host}=room(map,{hordeSize:size});
      g.add('guest','Scout');
      g.begin(host.id);
      const count=Math.ceil(base*size);
      assert.equal(g.options.hordeSize,size);
      assert.equal(g.state().pressure.incoming,count);
      g.timer=0;g.step();
      assert.equal(g.total,count);
      assert.equal(g.left,count);
      assert.equal(g.foes.length,0);
    }
  }
});

test('Resizing preserves fractional progress, active enemies and the live cap across squad changes',()=>{
  const {g,host}=room('fortress',{difficulty:'impossible',protectGenerator:false});
  g.begin(host.id);g.startWave(1);
  g.spawn([host]);g.spawn([host]);g.foes[0].hp=7;
  const foes=structuredClone(g.foes),cap=g.hordeLimit(),progress=g.run.progress;
  const entrance=g.breachState();
  assert.ok(entrance?.seconds>0);
  for(let i=0;i<5;i++)for(const size of [.5,1.5,3,1]){
    assert.ok(resize(g,host,size));
    assert.equal(g.left,36*size);
    assert.equal(g.total,g.left+2);
    assert.equal(g.run.progress,progress);
    assert.equal(g.hordeLimit(),cap);
    assert.deepEqual(g.foes,foes);
    assert.deepEqual(g.breachState(),entrance,'toggling sizes must not postpone a breach');
  }
  assert.ok(resize(g,host,2));
  g.add('guest','Scout');g.step();
  assert.equal(g.left,Math.ceil((1-progress)*118));
  g.remove('guest');g.step();
  assert.equal(g.left,72);
  assert.equal(g.options.difficulty,'impossible');
  assert.equal(g.options.protectGenerator,false);
});

test('Wave three moves the boss warning with the queue and cannot duplicate or refill a cleared wave',()=>{
  const {g,host}=room('pier');
  g.begin(host.id);g.wave=2;g.startWave(1);
  // Clear each entrance immediately, but retain the real spawn and surge logic.
  const spawn=()=>{
    g.foes=[];g.spawn([host]);
    assert.equal(g.foes.length,1);
    return g.foes[0];
  };
  for(let i=0;i<8;i++)spawn();
  assert.ok(resize(g,host,.5));
  assert.equal(g.left,28);
  for(let i=0;i<12;i++)assert.notEqual(spawn().kind,'warden');
  assert.equal(g.state().pressure.role,'warden');
  assert.equal(spawn().kind,'warden');
  assert.ok(resize(g,host,2));
  assert.equal(g.left,60);
  for(let i=0;i<60;i++)assert.notEqual(spawn().kind,'warden');
  assert.equal(g.left,0);
  assert.ok(resize(g,host,3));
  assert.equal(g.left,0);
  assert.equal(g.foes.length,1);
  g.foes=[];g.step();
  assert.equal(g.phase,'break');
  assert.equal(g.state().pressure.incoming,84*3);
});

test('Packed co-op changes and checkpoint recovery retain the lowest size used since wave one',()=>{
  const {g,host}=room('pier',{hordeSize:.5,difficulty:'siege'});
  g.begin(host.id);
  const timer=g.timer;
  assert.ok(resize(g,host,3));
  assert.equal(g.timer,timer);
  assert.equal(g.options.recordHordeSize,undefined);
  assert.equal(g.state().pressure.incoming,102);
  g.startWave(1);
  const before={...g.state(),round:1,frame:10};
  assert.ok(resize(g,host,1.5));
  const after={...g.state(),round:1,frame:11};
  const message=directFrame(before,after);
  assert.equal(message.type,'delta');
  const restored=restoreFrame(before,unpackFrame(packFrame(message)));
  assert.equal(before.options.hordeSize,3);
  assert.equal(restored.options.hordeSize,1.5);
  assert.equal(restored.left,51);
  const resumed=Match.restore(structuredClone(g.checkpoint()));
  assert.ok(resize(resumed,resumed.players.get(host.id),2));
  const s=resumed.state();
  assert.equal(s.options.hordeSize,2);
  assert.equal(s.options.recordHordeSize,1.5);
  startLog(s,false);
  summary({...s,phase:'won'},host.id);
  assert.equal(records('pier','siege',false,true,1.5).wins,1);
  assert.equal(records('pier','siege',false,true,2).runs,0);
  assert.equal(records('pier','siege').runs,0);
  resumed.phase='won';resumed.begin(host.id);
  assert.equal(resumed.options.hordeSize,2);
  assert.equal(resumed.options.recordHordeSize,undefined);
});

test('Paused solo changes the preview immediately without advancing time',async t=>{
  const hooks=registerHooks({resolve(id,ctx,next){
    if(id==='match'||id.startsWith('tide/'))return {shortCircuit:true,url:new URL('../src/'+id+(id==='match'?'.js':''),import.meta.url).href};
    return next(id,ctx);
  }});
  t.after(()=>hooks.deregister());
  const {createLink}=await import('../src/link.js');
  const socket=createLink(),send=m=>socket.send(JSON.stringify(m));
  t.after(()=>socket.close());
  let state;
  socket.onmessage=({data})=>{state=JSON.parse(data)};
  send({type:'enter',mode:'solo',map:'fortress',hordeSize:2});
  assert.equal(state.pressure.incoming,76);
  send({type:'pause',on:true});
  send({type:'hordeSize',hordeSize:.5});
  assert.equal(state.options.hordeSize,.5);
  assert.equal(state.pressure.incoming,19);
  assert.equal(state.paused,true);
  assert.equal(state.age,0);
  send({type:'pause',on:false});
  assert.equal(socket.advance().options.hordeSize,.5);
});
