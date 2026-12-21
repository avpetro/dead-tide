import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply,DT} from '../server/simulation.mjs';
import {weekly} from '../src/tide/schedule.js';

function open(map,size=1,settings={}){
  const g=new Match('TESTER',size===1,map,false,4);
  g.configure(settings);
  for(let i=0;i<size;i++)g.add('slot'+i,'Player '+i,['repair','flare','battery','rescue'][i]);
  g.begin('slot0');return g;
}
// Weekly rooms retain landmark contracts. Pin the calendar to the matching
// district so this always exercises the server's real preset validator.
function openWeekly(t,map){
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2027,2,1)});
  const event=Array.from({length:7},(_,i)=>weekly(-i)).find(w=>w.map===map);
  t.mock.timers.setTime(Date.parse(event.id));
  return open(map,2,{weekly:event.id});
}
function step(g,t){for(let i=0;i<Math.ceil(t/DT);i++)g.step()}
function prepare(g,n){
  g.phase='break';g.timer=9;g.wave=n-1;g.step();
  assert.equal(g.state().operation.status,'brief');
  g.startWave(g.players.size);g.next=1000;g.step();
  assert.equal(g.state().operation.status,'active');
}
for(const id of ['ashfield','vesper','town','pier','blackwater','evergreen','eden']){
  test(id+' weekly contracts reward the squad once and the final transport can be boarded',t=>{
    const g=openWeekly(t,id),p=g.players.get('slot0'),other=g.players.get('slot1');
    const mission=g.arena.mission;
    for(let i=0;i<3;i++){
      prepare(g,i*2+2);
      const start=other.points;
      Object.assign(p,mission.nodes[i]);
      g.step();
      if(id==='vesper')apply(g,p,{type:'interact',choice:['lift','lights','shutters'][i]});
      if(id==='town'){
        assert.equal(g.op.carrier,p.id);
        Object.assign(p,mission.nodes[i+1]||mission.exit);
      }
      step(g,10.5);
      assert.equal(g.op.done,i+1);
      assert.equal(g.op.status,'done');
      assert.equal(other.points-start,[180,240,320][i]);
      if(id==='blackwater')assert.equal(g.op.beacons,i+1);
      if(id==='pier')assert.equal(g.bars[g.arena.bars.findIndex(b=>b.gate===i)],0);
      if(id==='vesper')assert.equal(g.op.power,['lift','lights','shutters'][i]);
      if(id==='ashfield')assert.equal(g.op.saved,(1<<(i+1))-1);
    }
    g.wave=8;g.foes=[];g.left=0;g.step();
    assert.equal(g.extracting,true);
    Object.assign(p,mission.exit);Object.assign(other,mission.exit);
    step(g,5.5);
    assert.equal(g.phase,'won');assert.equal(g.state().operation.aboard,2);
    g.begin(p.id);g.step();
    assert.equal(g.phase,'break');assert.equal(g.op.done,0);assert.equal(g.op.beacons,0);
    assert.equal(g.state().signals.length,0);assert.equal(p.kit,'repair');
  });
}
test('a lone early vote never ends a multiplayer run',()=>{
  const g=open('pier',2);
  g.wave=6;g.timer=20;g.step();
  assert.equal(g.op.status,'offer');
  const players=[...g.players.values()];
  apply(g,players[0],{type:'interact'});step(g,1);
  assert.equal(g.extracting,false);
  apply(g,players[1],{type:'interact'});g.step();
  assert.equal(g.extracting,true);assert.equal(g.op.early,true);
  g.op.deadline=g.age;g.step();
  assert.equal(g.phase,'over');assert.equal(g.op.stranded,true);
});
test('a dropped case can be recovered and a downed player may only mark their own location',t=>{
  const g=openWeekly(t,'town'),[a,b]=g.players.values();
  prepare(g,2);Object.assign(a,g.arena.mission.nodes[0]);g.step();
  a.hp=0;g.step();assert.equal(g.op.carrier,'');
  apply(g,a,{type:'mark',x:800,z:800,label:'Danger'});
  assert.equal(g.signals.length,1);
  assert.equal(g.signals[0].label,'Revive');assert.equal(g.signals[0].x,a.x);
  apply(g,a,{type:'mark'});assert.equal(g.signals.length,1);
  Object.assign(b,g.arena.mission.nodes[0]);g.step();
  assert.equal(g.op.carrier,b.id);
  step(g,7.2);assert.equal(g.signals.length,0);
});
test('weekly presets are validated against the map and recomputed by the room',()=>{
  for(let i=0;i>-4;i--){
    const w=weekly(i),opts={weekly:w.id,seed:-100,difficulty:'spoof',endless:true};
    const g=open(w.map,1,opts),h=open(w.map,1,opts);
    assert.deepEqual(g.options,{weekly:w.id,seed:w.seed,difficulty:w.difficulty,endless:false});
    assert.deepEqual(h.run.twists,g.run.twists);
    assert.equal(open(w.map==='town'?'ashfield':'town',1,opts).options.weekly,'');
  }
});
test('a late arrival is protected and avoids an occupied start',()=>{
  const g=open('ashfield',2),at=g.arena.starts[2];
  g.startWave(2);g.foes=[{x:at[0],z:at[1],floor:0}];
  const p=g.add('late','Late','invalid');
  assert.ok(p.grace>=5);assert.equal(p.kit,'rescue');
  assert.notDeepEqual([p.x,p.z],at);
});
