import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,apply} from '../server/simulation.mjs';

function team(bots=1,map='ashfield',solo=true,capacity=5){
  const g=new Match('BOT234',solo,map,false,capacity);
  g.configure({bots,swarm:{amount:50,density:50}});
  const p=g.add('me','Player','rescue','field',1);
  g.begin(p.id);
  return {g,p,b:[...g.players.values()].slice(1)};
}
function step(g,count){
  for(let n=0;n<count;n++)g.step();
}
function quietWave(g){
  g.timer=0;g.step();g.next=500;
}

test('bots are opt-in, use real seats, and public squads always have space for a guest',()=>{
  for(const invalid of [0,-1,'3',1.5,NaN,Infinity])assert.equal(team(invalid).g.players.size,1);
  for(const [map,solo,cap,size] of [['ashfield',true,5,4],['fortress',true,5,3],['pier',false,5,3],['town',false,4,2],['fortress',false,5,2]]){
    const {g,p,b}=team(200,map,solo,cap);
    assert.equal(b.length,size);assert.equal(g.host,p.id);assert.equal(g.humans,1);
    assert.ok(b.every(q=>q.bot&&q.name.startsWith('Bot ')));
    assert.equal(new Set(g.state().players.map(q=>q.character)).size,size+1);
    const guest=g.add('friend','Guest');
    assert.equal(!!guest,!solo);
    if(!solo){
      assert.equal(g.players.size,g.capacity);assert.equal(g.humans,2);
      g.remove(p.id);assert.equal(g.host,'friend');
    }
  }
});

test('bots follow, use the station stairs and roof hatch, and freeze during solo pause',()=>{
  const {g,p,b}=team(3,'fortress');
  g.timer=80;
  Object.assign(p,{x:2,z:-4,floor:8.04});
  step(g,650);
  for(const q of b){
    assert.equal(q.floor,p.floor);
    assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<5);
  }
  apply(g,p,{type:'pause',on:true});
  const frozen=g.state();
  step(g,20);
  assert.deepEqual(g.state().players,frozen.players);
  assert.equal(g.state().age,frozen.age);
  apply(g,p,{type:'pause',on:false});
  Object.assign(p,{x:0,z:4.5,floor:0});
  step(g,650);
  assert.ok(b.every(q=>q.floor===0&&Math.hypot(q.x,q.z-p.z)<5));
});

test('bots follow the player on every map and help clear a wave without player input',()=>{
  for(const map of ['fortress','town','pier','vesper','blackwater','ashfield','evergreen','eden','aquarium','mesa','abbey']){
    const {g,p,b}=team(4,map);
    step(g,120);
    assert.ok(b.every(q=>Math.hypot(q.x-p.x,q.z-p.z)<5),map);
    g.timer=0;
    step(g,880);
    assert.ok(b.some(q=>q.kills>0),map);
    assert.ok(g.events.some(e=>e.type==='shot'&&b.some(q=>q.id===e.id)),map);
    assert.equal(p.kills,0);
    assert.ok(b.every(q=>Number.isFinite(q.yaw+q.pitch+q.x+q.z)));
  }
});

test('bot revives the human with a rescue charge then with an uninterrupted manual revive',()=>{
  const {g,p,b:[ally]}=team();
  quietWave(g);
  Object.assign(ally,{x:p.x+1.7,z:p.z});
  g.downPlayer(p);step(g,8);
  assert.equal(ally.kitSpent,1);assert.ok(p.hp>0);
  g.downPlayer(p);step(g,24);
  assert.equal(p.hp,0);assert.ok(p.revive>0);
  step(g,70);
  assert.ok(p.hp>0);assert.equal(ally.rescues,2);
  assert.equal(g.phase,'wave');
});

test('bots do not block skip votes or extraction and survive server restarts and rematches',()=>{
  const {g,p,b}=team(2,'ashfield',false,4);
  g.dedicated=true;
  apply(g,p,{type:'ready',wave:0,ready:true});step(g,1);
  assert.ok(g.timer<=3);assert.equal(g.state().breakReady.length,3);
  const resumed=Match.restore(structuredClone(g.checkpoint()));
  step(resumed,12);
  assert.equal(resumed.humans,1);
  assert.equal(resumed.state().players.filter(q=>q.bot&&q.ack>1).length,b.length);
  resumed.wave=6;resumed.timer=15;resumed.step();
  assert.equal(resumed.op.status,'offer');
  resumed.op.votes.add(p.id);resumed.step();
  assert.equal(resumed.extracting,true);
  resumed.phase='over';resumed.begin(p.id);step(resumed,12);
  assert.equal(resumed.players.size,3);assert.equal(resumed.state().players.filter(q=>q.bot).length,2);
  assert.ok(resumed.state().players.every(q=>q.hp===100&&!q.kills));
});

test('a bot pulls a Skitter off a pinned player using the shared rescue timer',()=>{
  const {g,p,b:[ally]}=team();
  quietWave(g);
  Object.assign(ally,{x:p.x+1.9,z:p.z});
  const e={kind:'skitter',id:++g.uid,x:p.x,z:p.z-.8,floor:0,yaw:0,hp:230,max:230,
    pace:8.6,speed:0,hurt:0,attack:0,cool:0,repath:0,focus:p.id,prey:p.id,act:'pin',timer:0,wind:0};
  g.foes.push(e);
  Object.assign(p,{held:e.id,pinned:true});
  step(g,15);
  assert.ok(p.pinned&&p.rescue>0&&p.rescue<1);
  step(g,30);
  assert.equal(p.held,0);assert.equal(p.pinned,false);assert.equal(ally.rescues,1);
});

test('bots leave formation, purchase their own sentries, mend damaged walls and board windows',t=>{
  let seed=1;
  t.mock.method(Math,'random',()=>((seed=1664525*seed+1013904223>>>0)/4294967296));
  const {g,p,b}=team(4);
  g.timer=0;g.step();
  for(const q of b)q.points=1400;
  // A downed player drops cash, which is unrelated to the bot purchases.
  p.grace=100;
  const initial=p.points;
  g.damageBar(0,100);
  let deployed=false,separated=false;
  for(let i=0;i<1050;i++){
    const before=p.points;
    g.step();
    if(g.supports.some(s=>s.kind==='sentry'&&b.some(q=>q.id===s.owner)))deployed=true;
    if(b.some(q=>Math.hypot(q.x-p.x,q.z-p.z)>12))separated=true;
    assert.ok(p.points>=before);
  }
  assert.ok(deployed);assert.ok(separated);
  assert.ok(b.some(q=>q.repairs>0));
  assert.ok(g.wires.length>0);
  assert.ok(p.points>=initial);
});
