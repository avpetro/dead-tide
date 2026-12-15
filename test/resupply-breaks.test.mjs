import {test} from 'node:test';
import assert from 'node:assert/strict';
import {apply,Match,DT} from '../server/simulation.mjs';
import {breakClock,resupplySeconds} from '../src/tide/schedule.js';

function setup(map,solo=false,difficulty='survival',hunt=false){
  const g=new Match('PREP',solo,map,hunt);
  g.configure({difficulty});
  const p=g.add('a','First'),other=solo?null:g.add('b','Second');
  g.begin(p.id);
  return {g,p,other};
}
function clearWave(g){
  if(g.phase==='break')g.startWave(g.players.size);
  g.left=0;g.foes.length=0;
  g.step();
  assert.equal(g.phase,'break');
}

test('Every district and the station honor the displayed break times',()=>{
  for(const map of ['town','blackwater','pier','ashfield','vesper','fortress']){
    for(const [difficulty,base] of [['easy',90],['survival',75],['siege',60],['nightmare',45],['impossible',45]]){
      const {g}=setup(map,true,difficulty);
      assert.equal(g.timer,map==='fortress'?30:15);
      clearWave(g);
      assert.equal(g.timer,base+(map==='fortress'?15:0));
      assert.equal(g.timer,resupplySeconds(map,difficulty));
    }
  }
  assert.deepEqual([90,75,60,59.9,8.4,0,-1].map(breakClock),['01:30','01:15','01:00','01:00','00:09','00:00','00:00']);
});
test('Solo can skip, while shopping and Boss Hunt cannot be skipped',()=>{
  const {g,p}=setup('town',true);
  clearWave(g);
  g.shopping=true;
  apply(g,p,{type:'ready'});g.step();
  assert.equal(g.timer,75);
  g.shopping=false;
  apply(g,p,{type:'ready'});g.step();
  assert.equal(g.phase,'wave');assert.equal(g.wave,2);
  const hunt=setup('town',true,'survival',true);
  apply(hunt.g,hunt.p,{type:'ready'});
  assert.equal(hunt.g.timer,7);
});
test('Only a unanimous vote ends a squad break early, with a countdown and no carryover',()=>{
  const {g,p,other}=setup('fortress');
  const vote=(who,ready,wave=g.wave)=>apply(g,who,{type:'ready',wave,ready});
  clearWave(g);
  vote(p,true);vote(p,true);vote(other,true,0);g.step();
  assert.deepEqual(g.state().breakReady,[p.id]);
  assert.ok(g.timer>89);
  vote(p,false);g.step();
  assert.deepEqual(g.state().breakReady,[]);
  const late=g.add('c','Third');
  vote(p,true);vote(other,true);g.step();
  assert.ok(g.timer>89);
  g.remove(other.id);g.step();
  assert.deepEqual(g.state().breakReady,[p.id]);
  vote(late,true);g.step();
  assert.equal(g.timer,3-DT);
  for(let i=0;i<=3/DT;i++)g.step();
  assert.equal(g.phase,'wave');assert.equal(g.wave,2);
  assert.equal(g.state().breakReady,undefined);
  clearWave(g);
  vote(late,true,1);g.step();
  assert.deepEqual(g.state().breakReady,[]);
  assert.ok(g.timer>89);
});
test('An unready squad gets the entire break and the next wave starts automatically',()=>{
  const {g,p}=setup('blackwater');
  clearWave(g);
  apply(g,p,{type:'ready',wave:g.wave,ready:true});
  for(let i=0;i<75/DT-1;i++)g.step();
  assert.equal(g.phase,'break');
  assert.equal(g.foes.length,0);
  g.step();g.step();
  assert.equal(g.phase,'wave');assert.equal(g.wave,2);
});
