import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../server/simulation.mjs';

function setup(map,x,z,d){
  const g=new Match('TEST42',true,map);
  const p=g.add('A','West');
  g.begin(p.id);g.timer=0;g.step();g.next=200;
  Object.assign(p,{x,z:z+d,mobility:3,grace:0});
  const e={kind:'skitter',id:++g.uid,x,z,floor:0,hp:300,max:300,cool:0,attack:0,hurt:0,
    speed:0,pace:8.6,repath:0,focus:p.id,yaw:0};
  g.foes=[e];
  let seq=0;
  function tick(f=0,r=0){
    p.queue.push({seq:++seq,yaw:0,pitch:0,sprint:true,f,r});
    g.step();
  }
  return {g,p,e,tick};
}

// These are unobstructed streets in the actual districts. Start at rest
// and sprint straight away with all movement upgrades during the crouch.
for(const [map,x,z] of [['ashfield',9,-6],['vesper',-19,-22],['pier',15,-22],
    ['town',10,-22],['blackwater',45,-40]]){
  test(map+' Skitter leads and pins a full sprint from 23 m',()=>{
    const {g,p,e,tick}=setup(map,x,z,23);
    let peak=0;
    const states=new Set();
    for(let i=0;i<70&&!p.held;i++){
      tick(-1);
      states.add(e.act);
      peak=Math.max(peak,g.state().enemies[0].floor);
    }
    assert.deepEqual([...states],['crouch','leap','pin']);
    assert.ok(peak>1.5&&e.z-z>32);
    assert.equal(e.air,0);assert.equal(p.held,e.id);assert.equal(e.prey,p.id);
    assert.ok(Math.abs(Math.hypot(p.x-e.x,p.z-e.z)-.58)<.01);
  });
}

test('a Skitter can pounce at melee distance and commits to a dodgeable lane',()=>{
  const near=setup('ashfield',9,-6,1.1);
  for(let i=0;i<30&&!near.p.held;i++)near.tick();
  assert.equal(near.p.held,near.e.id);
  const {p,e,tick}=setup('vesper',-19,-22,17);
  for(let i=0;i<20&&e.act!=='leap';i++)tick();
  assert.equal(e.act,'leap');
  const yaw=e.yaw;
  for(let i=0;i<32;i++)tick(0,1);
  assert.equal(e.act,'rest');assert.equal(e.yaw,yaw);
  assert.equal(p.held,0);assert.equal(p.hp,100);
});

test('a newly closed lane interrupts a leap before the obstacle',()=>{
  const {g,p,e,tick}=setup('ashfield',9,-6,17);
  for(let i=0;i<20;i++)tick();
  assert.equal(e.act,'leap');
  g.solid=[{x:9,z:5,x0:8,x1:10,z0:4.97,z1:5.03}];
  for(let i=0;i<20;i++)tick();
  assert.equal(e.act,'rest');assert.equal(e.air,0);
  assert.ok(e.z<4.97);assert.equal(p.held,0);
});

test('the crouch leads a crossing survivor who can still reverse after takeoff',()=>{
  for(const reverse of [false,true]){
    const {e,p,tick}=setup('blackwater',14,-17,20);
    for(let i=0;i<20&&e.act!=='leap';i++)tick(0,1);
    assert.equal(e.act,'leap');assert.ok(e.yaw>.25);
    for(let i=0;i<36&&!p.held;i++)tick(0,reverse?-1:1);
    assert.equal(e.act,reverse?'rest':'pin');
    assert.equal(p.held,reverse?0:e.id);
  }
});

test('an unobstructed 28 m pounce reaches the victim within 1.1 seconds',()=>{
  const {g,p,e,tick}=setup('blackwater',45,-40,28);
  for(let n=0;n<44&&!p.held;n++)tick();
  assert.equal(p.held,e.id);
  assert.equal(g.state().players[0].pinned,true);
});
