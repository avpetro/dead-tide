import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {serialize,deserialize} from 'node:v8';
import {Match,apply} from '../server/simulation.mjs';

const hook=registerHooks({
  resolve(id,ctx,next){
    return id.startsWith('tide/')?{url:new URL('../src/'+id,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {damageStructure}=await import('tide/ruins.js');
const {keepSites}=await import('tide/keep-sites.js');
hook.deregister();

function squad(map,n=2){
  const g=new Match('SAVE13',false,map,false,4);
  g.dedicated=true;g.configure({difficulty:'nightmare'});g.options.seed=42;
  for(let i=0;i<n;i++)g.add('p'+i,'Player '+i,'repair');
  g.begin('p0');
  return g;
}

function recover(g){
  const events=g.events.length,saved=g.checkpoint();
  assert.equal(g.events.length,events);
  assert.ok(!('events' in saved.state));
  const bytes=serialize(structuredClone(saved));
  assert.ok(bytes.byteLength<100*1024,'checkpoint bytes: '+bytes.byteLength);
  const next=Match.restore(deserialize(bytes));
  assert.notEqual(next.players,g.players);
  assert.deepEqual(next.state(),{...g.state(),events:[]});
  return next;
}

function comparePlay(g,next,ticks=20){
  for(let seq=1;seq<=ticks;seq++){
    for(const game of [g,next]){
      for(const p of game.players.values())apply(game,p,{type:'input',seq,yaw:seq*.02+p.slot,f:1});
      game.step();
    }
    assert.deepEqual(next.state(),g.state());
  }
}

for(const [i,map] of ['town','pier','fortress','blackwater','ashfield','vesper','evergreen','eden','aquarium','mesa','abbey'].entries()){
  test('boss, vitals and loadout survive a room restart in '+map,()=>{
    const g=squad(map),p=g.players.get('p0');
    g.wave=[3,5,8][i%3]-1;g.startWave(2);
    g.spawned=g.run.bossAt;g.left=g.total-g.spawned;
    g.spawn([...g.players.values()]);g.next=10;g.step();
    assert.equal(g.foes[0].kind,'warden');
    p.hp=67.2;p.points=1234;p.armor=17;
    g.foes[0].goal=p;
    const next=recover(g),q=next.players.get('p0');
    assert.equal(q.hp,67.2);
    assert.equal(q.loadout[0],q.inventory[q.loadout[0].id]);
    assert.equal(next.foes[0].goal,q);
    assert.ok(next.foes[0].pose.step instanceof Float32Array);
    comparePlay(g,next);
    next.emitAction('test',{});
    assert.equal(next.events.length,1);
    assert.equal(g.events.length,0);
  });
}

test('co-op rescue still works after restarting during a pin',()=>{
  const g=squad('ashfield'),[a,p]=g.players.values();
  g.timer=0;g.step();g.next=500;
  Object.assign(a,{x:-3.2,z:21,grace:0});Object.assign(p,{x:-5,z:21,grace:0});
  const e={kind:'skitter',id:++g.uid,x:p.x,z:p.z-8,floor:0,yaw:0,hp:230,max:230,
    pace:8.6,speed:0,hurt:0,attack:0,cool:0,repath:0,focus:p.id};
  g.foes.push(e);
  for(let i=0;i<50&&!p.held;i++)g.step();
  assert.equal(e.act,'pin');
  const next=recover(g);
  for(let seq=1;seq<=31;seq++){
    apply(next,next.players.get(a.id),{type:'input',seq,use:true});
    next.step();
  }
  assert.equal(next.players.get(p.id).held,0);
  assert.equal(p.held,e.id);
});

test('a breached district rebuilds its collision and completes a pending collapse',()=>{
  const g=squad('town'),h=g.arena.houses[0];
  for(let i=0;i<3;i++){
    const b=g.solid.filter(b=>b.house===h.index&&b.kind==='wall'&&b.wing==null&&b.bottom===0)
      .sort((a,b)=>Math.max(b.w,b.d)-Math.max(a.w,a.d))[0];
    assert.ok(damageStructure(g,b.x,1.3,b.z,2,'p0'));
  }
  assert.ok(g.ruins[h.index].fall);
  const b=g.solid.find(b=>b.kind==='wall'&&b.house!==h.index);
  g.wear.push({b,x:b.x,z:b.z,wear:70});
  const next=recover(g);
  assert.ok(next.solid.includes(next.wear[0].b));
  comparePlay(g,next,150);
  assert.ok(next.ruins[h.index].down);
  assert.ok(!next.arena.houses.some(q=>q.index===h.index));
  comparePlay(next,recover(next));
});

test('a fortified four-player station and a full horde fit in one checkpoint',()=>{
  const g=squad('fortress',4),p=g.players.get('p0');
  p.points=1000000;
  for(const q of keepSites()){
    const kind=q.type==='roof'?'sentry':q.type==='field'?'fence':null;
    if(!kind)continue;
    Object.assign(p,{x:q.x,z:q.z,floor:q.floor,y:0});
    apply(g,p,{type:'interact',choice:'keep:'+q.index+':'+kind});
  }
  assert.equal(g.keep.active.length,24);
  g.core.hp=713;g.wave=51;g.startWave(4);
  const all=[...g.players.values()];
  for(let i=0;i<100&&g.foes.length<64;i++)g.spawn(all);
  assert.equal(g.foes.length,64);
  g.step();
  const next=recover(g);
  assert.ok(next.keep.active.includes(next.keep.pads[0]));
  assert.equal(next.core.hp,g.core.hp);
  comparePlay(g,next);
});

test('saves preserve cycles, isolate attempts and reject incompatible versions',()=>{
  const g=squad('pier');
  g.breakReady.add('p0');
  g.testCycle={owner:g};g.testCycle.self=g.testCycle;
  const data=g.checkpoint(),a=Match.restore(data);
  a.breakReady.clear();
  const b=Match.restore(data);
  assert.equal(b.testCycle.owner,b);
  assert.equal(b.testCycle.self,b.testCycle);
  assert.ok(b.breakReady.has('p0'));
  assert.throws(()=>Match.restore({...data,version:0}),/checkpoint/);
  assert.throws(()=>Match.restore({...data,map:'missing'}),/checkpoint/);
});
