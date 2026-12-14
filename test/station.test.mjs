import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply} from '../server/simulation.mjs';

test('lobby customization affects only the sending seat and locks at round start',()=>{
  const g=new Match('SEA001',false,'fortress');
  const host=g.add('a','Captain','flare','tide',4);
  const guest=g.add('b','Scout','rescue','ion',11);
  assert.equal(guest.character,1);
  assert.equal(host.character,4);
  apply(g,guest,{type:'standby',ready:true});
  assert.deepEqual(g.state().ready,['b']);
  apply(g,guest,{type:'customize',id:'a',character:4,finish:'royal',kit:'repair'});
  const snapshot=g.state();
  assert.deepEqual(snapshot.ready,[]);
  assert.deepEqual(snapshot.players.map(p=>[p.character,p.finish,p.kit,p.slot]),[[4,'tide','flare',0],[4,'royal','repair',1]]);
  assert.ok(snapshot.players[1].loadout.every(q=>q.finish==='royal'));
  apply(g,guest,{type:'customize',character:-1,kit:'__proto__',finish:'foo'});
  assert.equal(guest.finish,'royal');
  assert.equal(guest.kit,'repair');
  assert.equal(guest.character,4);
  g.begin(host.id);
  apply(g,guest,{type:'customize',character:2,kit:'battery',finish:'ember'});
  assert.deepEqual([guest.kit,guest.finish,guest.character],['repair','royal',4]);
  assert.equal(g.state().ready,undefined);
  assert.ok(guest.loadout.every(q=>q.finish===guest.finish));
  assert.notEqual(host.x,guest.x);
});

test('the opening Blackpine Wretch grows in health and pursuit pace across five waves',()=>{
  const g=new Match('SEA002',true,'fortress');
  const p=g.add('a','Captain');
  g.begin(p.id);
  const first=[];
  for(let wave=1;wave<=5;wave++){
    g.timer=0;g.step();
    let observed=false;
    for(let i=0;g.phase==='wave'&&i<g.total+5;i++){
      g.next=0;g.step();
      for(const e of g.foes){
        if(!observed&&e.kind==='wretch'&&e.hp>0){
          g.damage(p,e,1);
          assert.equal(e.lock,p.id);
          first.push([wave,e.max,e.pace]);observed=true;
        }
        e.hp=0;
      }
    }
    assert.equal(g.phase,'break');
    assert.ok(observed,'missing Wretch in wave '+wave);
  }
  assert.equal(first[0][1],333);
  assert.equal(first[4][1],1003);
  for(let i=1;i<first.length;i++){
    assert.ok(first[i][1]>first[i-1][1]);
    assert.ok(first[i][2]>first[i-1][2]);
  }
});
