import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply} from '../server/simulation.mjs';

function squad(map='fortress'){
  const g=new Match('CREW01',false,map);
  g.dedicated=true;
  const host=g.add('a','Host'),guest=g.add('b','Guest');
  g.begin(host.id);
  g.startWave(2);
  g.next=500;
  return {g,host,guest};
}

function blister(g,p){
  const e={kind:'blister',id:++g.uid,x:p.x,z:p.z-1.75,floor:0,yaw:0,hp:1,max:190,
    pace:2,attack:0,hurt:0,cool:0,speed:0,repath:0};
  g.foes.push(e);
  return e;
}

test('A rematch clears remaining Blister residue after the generator falls',()=>{
  const {g,host}=squad();
  g.age=200;
  g.damage(host,blister(g,host),5);
  g.core.hp=0;
  g.step();
  const end=g.state();
  assert.equal(end.phase,'over');
  assert.ok(end.players.every(q=>q.hp&&q.splatter>0&&q.splatter<5));
  g.begin(host.id);
  assert.deepEqual(g.state().players.map(q=>q.splatter),[0,0]);
});

test('When a district host leaves, the final teammate can still recover in their own rescue field',()=>{
  for(const active of [true,false]){
    const {g,host,guest}=squad('ashfield');
    g.supports.push({id:++g.uid,x:guest.x,z:guest.z,floor:guest.floor,
      kind:'rescue',owner:guest.id,arrive:0,life:active?5:0,pulse:0});
    g.downPlayer(guest);
    g.remove(host.id);
    assert.equal(g.host,guest.id);
    assert.equal(g.phase,active?'wave':'over');
    assert.equal(guest.hp,active?50:0);
    assert.equal(g.events.filter(e=>e.type==='revived').length,Number(active));
  }
});

test('A Blister down stops the current turn, including a guest catch-up tick',()=>{
  for(const replay of [false,true]){
    const {g,host,guest}=squad();
    const p=replay?guest:host;
    p.grace=0;p.hp=6;
    blister(g,p);
    g.items.push({id:++g.uid,kind:'heal',x:p.x,z:p.z,floor:0,life:10});
    // A late guest can replay one earlier action before its next input.
    if(replay)p.missed=1;
    apply(g,p,{type:'input',seq:1,tap:true,fire:true,pitch:-.23});
    if(replay)apply(g,p,{type:'input',seq:2});
    g.step();
    assert.ok(g.events.some(e=>e.type==='down'&&e.id===p.id));
    assert.equal(p.missed,0);
    assert.equal(p.hp,0);
    assert.equal(g.items.length,1);
    assert.equal(g.events.some(e=>e.type==='buff'),false);
  }
});

test('Only standing teammates can collect or benefit from a heal in the same tick as a down',()=>{
  for(const guestDown of [true,false]){
    const {g,host,guest}=squad();
    const victim=guestDown?guest:host;
    victim.grace=0;victim.hp=6;
    if(!guestDown)guest.hp=50;
    blister(g,host);
    g.items.push({id:++g.uid,kind:'heal',x:guest.x,z:guest.z,floor:0,life:10});
    apply(g,host,{type:'input',seq:1,tap:true,fire:true,pitch:-.23});
    g.step();
    assert.ok(g.events.some(e=>e.type==='down'&&e.id===victim.id));
    assert.equal(guest.hp,guestDown?0:100);
    assert.equal(g.items.length,guestDown?1:0);
    assert.equal(victim.hp,0);
  }
});
