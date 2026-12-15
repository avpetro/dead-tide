import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply} from '../server/simulation.mjs';
import {records,resultTitle,startLog,summary} from '../src/tide/ledger.js';
import {storeFor} from '../src/tide/stores.js';

test('Only an explicit opt-out changes Blackpine, including for legacy hosts',()=>{
  const g=new Match('KEEP',true,'fortress');
  assert.equal(g.state().options.protectGenerator,true);
  for(const protectGenerator of [undefined,null,0,'false',true]){
    g.configure({protectGenerator});
    assert.equal(g.state().options.protectGenerator,true);
  }
  const p=g.add('p','Player');
  g.begin(p.id);
  assert.equal(g.state().core.hp,1000);
  const district=new Match('PIER',true,'pier');
  district.configure({protectGenerator:false});
  assert.equal(district.options.protectGenerator,undefined);
  assert.equal(district.options.endless,false);
});

test('With protection off, generator attackers pursue the player and no repair or warning fires',()=>{
  const g=new Match('KEEP',true,'fortress');
  g.configure({protectGenerator:false});
  const p=g.add('p','Player');
  g.begin(p.id);
  Object.assign(p,{x:0,z:2.2});
  const cash=p.points;
  g.use(p);
  assert.equal(p.points,cash);
  g.startWave(1);
  Object.assign(p,{x:0,z:9,grace:0});
  for(const order of [0,3,8]){
    const e={order,id:++g.uid,x:0,z:2.2,floor:0,hp:70,max:70,kind:'walker',
      pace:1.6,attack:0,cool:0,speed:0,hurt:0,repath:0};
    const hp=p.hp;
    for(let i=0;i<200&&p.hp===hp;i++)g.chase(e,[p]);
    assert.ok(p.hp<hp,'Lane '+order+' should leave the generator and attack the player');
    p.grace=0;
  }
  const s=g.state();
  assert.equal(s.core,undefined);
  assert.ok(!s.events.some(e=>['breachCore','mendedCore','blackout'].includes(e.type)));
  g.left=0;p.bag.life=1;g.downPlayer(p);
  for(let i=0;i<80;i++)g.step();
  assert.ok(p.hp>0);
  assert.equal(g.phase,'break');
  g.startWave(1);g.downPlayer(p);g.step();
  assert.equal(g.state().defeat,'squad');
});

test('The host’s generator setting persists through co-op host transfer, squad loss and rematch',()=>{
  const g=new Match('KEEP',false,'fortress');
  g.configure({protectGenerator:false,difficulty:'siege'});
  const p=g.add('host','Host'),q=g.add('guest','Guest');
  apply(g,q,{type:'customize',protectGenerator:true});
  assert.equal(g.state().options.protectGenerator,false);
  apply(g,p,{type:'start'});
  const {x,z}=storeFor(g.arena);
  Object.assign(p,{x,z});
  apply(g,p,{type:'buy',item:'airdrop'});
  const s=g.state();
  assert.equal(s.keep.ordered,true);
  assert.ok(s.drawbridges.length);
  assert.equal(s.core,undefined);
  assert.equal(s.options.difficulty,'siege');
  assert.equal(s.options.endless,true);
  g.startWave(2);
  g.downPlayer(p);g.step();
  assert.equal(g.phase,'wave');
  g.remove(p.id);g.step();
  assert.equal(g.host,q.id);
  assert.equal(g.phase,'wave');
  g.downPlayer(q);g.step();
  assert.equal(g.phase,'over');
  assert.equal(g.defeat,'squad');
  apply(g,q,{type:'start'});
  const restart=g.state();
  assert.equal(restart.options.protectGenerator,false);
  assert.equal(restart.phase,'break');
  assert.equal(restart.core,undefined);
  assert.equal(restart.keep.ordered,false);
});

test('Generator-free runs keep their own best wave and never report a destroyed generator',()=>{
  const s={map:'fortress',phase:'over',age:100,wave:6,solo:true,
    players:[{id:'a',hp:0,kills:8}],core:{hp:0},options:{}};
  startLog(s,false);
  assert.equal(resultTitle(s),'Generator destroyed');
  assert.match(summary(s,'a'),/Generator 0%/);
  s.options.protectGenerator=false;
  s.wave=17;
  delete s.core;
  startLog(s,false);
  assert.equal(resultTitle(s),'You died');
  const text=summary(s,'a');
  assert.doesNotMatch(text,/Generator [0-9]/);
  assert.match(text,/Wave 17 · 1 run/);
  assert.equal(records('fortress').wave,6);
  assert.equal(records('fortress','survival',false,false).wave,17);
});
