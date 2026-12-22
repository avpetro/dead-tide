import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../server/simulation.mjs';

function squad(map='ashfield',size=1,options={},hunt=false){
  const game=new Match('TESTME',size===1,map,hunt,4);
  Object.assign(game.options,{seed:8762,...options});
  for(let i=1;i<=size;i++)game.add(i,'Player '+i,'repair');
  game.begin(1);
  return game;
}

test('every district has eight escalating waves, two forecasts and a final pickup',()=>{
  for(const map of ['ashfield','pier','town','blackwater','vesper','evergreen','eden','aquarium','mesa','abbey']){
    const g=squad(map);
    const names=new Set(),twists=new Set(),forecast=[],bosses=[];
    let previous=0;
    for(let w=1;w<=8;w++){
      assert.equal(g.phase,'break');
      const preview=g.state().pressure;
      assert.equal(preview.number,w);
      names.add(preview.name);
      if(preview.twist)twists.add(preview.twist);
      g.timer=0;g.step();
      assert.equal(g.wave,w);
      assert.equal(g.waveTitle,preview.name);
      assert.ok(g.total>previous);
      previous=g.total;
      // Advance the spawn queue without waiting for the entire 20-minute
      // schedule. Leave the normal admission, spawn and clear logic intact.
      for(let i=0;g.phase==='wave'&&!g.extracting&&i<g.total+10;i++){
        for(const e of g.foes){
          assert.ok(Number.isFinite(e.x+e.z+e.hp));
          if(e.kind==='warden')bosses.push([w,e.strain]);
          e.hp=0;
        }
        g.next=0;g.step();
      }
      forecast.push(...g.events.filter(e=>e.type==='forecast').map(e=>e.title));
    }
    assert.equal(names.size,8);
    assert.equal(twists.size,2);
    assert.deepEqual([...twists],forecast);
    assert.deepEqual(bosses,[[3,'breaker'],[5,'brood'],[8,'maw']]);
    assert.equal(g.extracting,true);
    assert.ok(g.arena.mission.exit.name);
  }
});

test('a crowded entrance gets rerouted with a fresh warning',()=>{
  const g=squad('vesper',4);
  g.timer=2;g.step();
  const first=g.breachState();
  assert.ok(first&&first.seconds>1);
  Object.assign(g.players.get(3),{x:first.x,z:first.z});
  for(let i=0;i<110&&g.director.index===0;i++)g.step();
  const second=g.breachState();
  assert.equal(g.foes.length,0);
  assert.ok(second&&second.seconds>=1.3);
  assert.notDeepEqual([first.x,first.z],[second.x,second.z]);
  const inbound=g.left;
  for(let i=0;i<75&&g.left===inbound;i++)g.step();
  assert.equal(g.left,inbound-1);
  for(const p of g.players.values()){
    const q=g.foes[0].gate||g.foes[0];
    assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>=12);
  }
});

test('seeded routes repeat and squad size expands the available fronts',()=>{
  const first=g=>{
    g.timer=2;g.step();
    const {pressure,breach}=g.state();
    return {pressure,breach,twists:g.run.twists};
  };
  const route=first(squad('town',4));
  assert.deepEqual(first(squad('town',4)),route);
  const solo=first(squad('town',1));
  assert.ok(route.pressure.lanes>solo.pressure.lanes);
  assert.ok(route.pressure.cap>solo.pressure.cap);
});

test('difficulty adjusts danger and resupply, endless can pass wave eight',()=>{
  const timers=[],damage=[];
  for(const difficulty of ['survival','siege','nightmare']){
    const g=squad('pier',1,{difficulty,endless:true});
    g.wave=7;g.timer=0;g.step();
    const p=g.players.get(1);p.grace=0;
    g.hit(p,{x:0,z:0},30);damage.push(100-p.hp);
    g.foes=[];g.left=0;g.step();
    assert.equal(g.phase,'break');
    timers.push(g.timer);
    g.timer=0;g.step();
    assert.equal(g.wave,9);
    assert.equal(g.extracting,false);
  }
  assert.deepEqual(timers,[75,60,45]);
  assert.ok(damage[0]<damage[1]&&damage[1]<damage[2]);
});

test('the Hunt uses three phases with a delayed second shock in phase III',()=>{
  const g=squad('blackwater',1,{},true);
  for(let i=0;i<310;i++)g.step();
  const boss=g.foes.find(e=>e.kind==='warden'),p=g.players.get(1);
  assert.equal(boss.stage,1);
  Object.assign(boss,{x:p.x,z:p.z,gate:null,hp:boss.max*.60});
  g.special(boss,[p],p,0);
  assert.equal(boss.stage,2);
  Object.assign(boss,{shock:0,hp:boss.max*.25});
  p.grace=10;
  for(let i=0;i<150;i++)g.special(boss,[p],p,0);
  assert.equal(boss.stage,3);
  assert.equal(g.events.filter(e=>e.type==='windup').length,2);
  assert.equal(g.events.filter(e=>e.type==='shock').length,2);
});

test('disconnects rescale only the unspent queue and rejoining restores it',()=>{
  const g=squad('town',4);
  g.wave=7;g.timer=0;g.step();
  for(let i=0;i<12;i++){g.next=0;g.step()}
  const left=g.left,count=g.foes.length,half=g.run.half;
  assert.ok(count>0);
  g.remove(4);g.step();
  assert.ok(g.left<left);
  assert.equal(g.foes.length,count);
  g.add(4,'Returning','flare');g.step();
  assert.equal(g.left,left);
  assert.equal(g.run.half,half);
  assert.equal(g.run.bossAt,half);
});

test('a normal rematch changes the draw and a weekly retry preserves it',()=>{
  for(const weekly of ['', '2026-12-07']){
    const g=squad('pier',2,{weekly});
    const seed=g.run.seed;
    g.phase='over';
    g.begin(1);
    assert.equal(g.run.seed===seed,!!weekly);
  }
});
