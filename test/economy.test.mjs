import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply} from '../server/simulation.mjs';

function squad(map='fortress',size=3,hunt=false){
  const g=new Match('FUNDS',size===1,map,hunt,4);
  for(let i=0;i<size;i++)g.add('p'+i,'Player '+i);
  g.begin('p0');
  return g;
}
const cash=g=>g.state().players.map(p=>p.points);
const foe=(g,kind='walker')=>({id:++g.uid,x:25,z:25,floor:0,hp:50,kind});
function clearWave(g){
  g.left=0;
  g.step();
  assert.equal(g.phase,'break');
  return g.state().events.find(e=>e.type==='clear');
}

test('Blackpine starting cash covers a rooftop sentry and a delivered first weapon upgrade',()=>{
  const g=squad(),p=g.players.get('p0');
  assert.deepEqual(cash(g),[2000,2000,2000]);
  Object.assign(p,{x:-6.6,z:-12,floor:8.04});
  apply(g,p,{type:'interact',choice:'keep:0:sentry'});
  assert.equal(g.keep.units[0].kind,'sentry');
  assert.equal(p.points,550);
  Object.assign(p,{x:-5.5,z:6.65,floor:0});
  apply(g,p,{type:'buy',item:'forge'});
  assert.equal(p.points,0);
  assert.equal(p.inventory.spark.level,0);
  g.age=12;
  g.step();
  Object.assign(p,{x:4,z:0,floor:8.04});
  apply(g,p,{type:'interact',choice:'keep:25:collect'});
  assert.equal(p.inventory.spark.level,1);
  assert.deepEqual(cash(g),[0,2000,2000]);
});

test('three survivors share defense kills immediately and the clear recap does not pay them twice',()=>{
  const g=squad(),[a,b,c]=g.players.values();
  g.startWave(3);
  g.damage(a,foe(g),50,false,true,'sentry');
  assert.deepEqual(cash(g),[2030,2010,2010]);
  g.damage(b,foe(g,'skitter'),50,false,true,'drone');
  g.damage(a,foe(g),50,true);
  assert.deepEqual(cash(g),[2095,2100,2040]);
  assert.equal(c.kills,0);
  assert.equal(c.assists,0);
  c.hp=0;
  const recap=clearWave(g);
  assert.equal(recap.bonus,550);
  assert.deepEqual(recap.shares,{0:20,1:20,2:40});
  assert.deepEqual(cash(g),[2645,2650,2590]);
  assert.equal(c.hp,100);
  g.step();
  assert.deepEqual(cash(g),[2645,2650,2590]);
});

test('only passive shares stop at $1,000, even across a restart, and each wave renews them',()=>{
  const g=squad();
  g.startWave(3);
  for(let i=0;i<99;i++)g.damage(g.players.get('p0'),foe(g),50);
  const next=Match.restore(structuredClone(g.checkpoint()));
  const [a,b,c]=next.players.values();
  assert.deepEqual(cash(next),[4970,2990,2990]);
  assert.deepEqual(next.state().events,[]);
  next.damage(a,foe(next,'skitter'),50);
  assert.deepEqual(cash(next),[5050,3000,3000]);
  const enemy=foe(next);
  next.damage(b,enemy,5);
  next.damage(a,enemy,50);
  next.damage(a,enemy,50);
  assert.deepEqual(cash(next),[5080,3015,3000]);
  assert.equal(b.assists,1);
  assert.equal(c.assists,0);
  next.damage(a,foe(next,'warden'),50);
  assert.deepEqual(cash(next),[5830,3365,3350]);
  assert.deepEqual(clearWave(next).shares,{0:0,1:1000,2:1000});
  next.startWave(3);
  next.damage(a,foe(next),50);
  assert.deepEqual(cash(next),[6410,3925,3910]);
  const recap=clearWave(next);
  assert.equal(recap.bonus,600);
  assert.deepEqual(recap.shares,{0:0,1:10,2:10});
});

test('solo Blackpine clear bonus caps at $1,000 and district and Hunt funds remain distinct',()=>{
  const g=squad('fortress',1);
  g.wave=11;g.startWave(1);
  const recap=clearWave(g);
  assert.equal(recap.bonus,1000);
  assert.equal(recap.shares,undefined);
  assert.deepEqual(cash(g),[3000]);
  const town=squad('town',1);
  assert.deepEqual(cash(town),[750]);
  town.startWave(1);
  assert.equal(clearWave(town).bonus,350);
  assert.deepEqual(cash(town),[1100]);
  assert.deepEqual(cash(squad('town',1,true)),[1800]);
});
