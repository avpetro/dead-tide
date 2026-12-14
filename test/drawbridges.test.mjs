import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Match,DT,apply,directFrame} from '../server/simulation.mjs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {arenaFor,crankOffset,solids,storey,vaultPlan}=await import('tide/shared.js');
const {restoreFrame}=await import('tide/frames.js');
const {packFrame,unpackFrame}=await import('tide/wire.js');
const {buildStations}=await import('tide/stations.js');
const {bridgeHint}=await import('tide/drawbridges.js');
const {buildWire}=await import('tide/razor.js');
const {Scene,Vector3}=await import('three');
hook.deregister();

function start(size=1){
  const g=new Match('KEEP22',size===1,'fortress');
  const squad=Array.from({length:size},(_,i)=>g.add('p'+i,'Player '+i));
  g.begin(squad[0].id);
  for(const p of squad)p.points=2000;
  return {g,squad,p:squad[0]};
}
function wheel(p,b){
  Object.assign(p,{x:b.x-b.dx-b.dz*crankOffset,z:b.z-b.dz+b.dx*crankOffset,floor:0});
}
function turn(g,squad,n,use=true){
  for(let i=0;i<n;i++){
    for(const p of squad)apply(g,p,{type:'input',seq:p.ack+1,use});
    g.step();
  }
}
function upgrade(g,p){g.act(p,{item:'wire',yaw:0,pitch:0})}
const enemy=(x,z)=>({id:101,order:0,x,z,floor:0,kind:'runner',hp:120,max:120,hurt:0,
  pace:4.2,cool:0,repath:0,speed:0,attack:0});

test('co-op turns one wheel at normal speed, charges once and cannot stack purchases in one tick',()=>{
  const {g,squad,p}=start(4);
  for(const q of squad)wheel(q,g.arena.bars[0]);
  turn(g,squad,50);
  const initial={...g.state(),frame:1,round:1};
  assert.equal(initial.drawbridges[0].work,50);
  assert.equal(initial.events.filter(e=>e.action==='turn').length,1);
  turn(g,squad,50);
  const next={...g.state(),frame:2,round:1};
  const packet=JSON.parse(JSON.stringify(packFrame(directFrame(initial,next))));
  const restored=restoreFrame(initial,unpackFrame(packet));
  assert.equal(restored.bars[0],100);
  assert.deepEqual(restored.drawbridges[0],{tier:1});
  assert.deepEqual(squad.map(q=>q.points),[1850,2000,2000,2000]);
  for(const q of squad)upgrade(g,q);
  assert.equal(g.drawbridges[0].tier,2);assert.equal(p.points,1250);
  assert.ok(squad.slice(1).every(q=>q.points===2000));
  turn(g,squad,20,false);upgrade(g,p);assert.equal(p.points,50);
  for(let i=0;i<14;i++)g.damageBar(0,25);
  assert.ok(g.bars[0]>0);
  g.damageBar(0,25);turn(g,squad,17,false);assert.equal(g.bars[0],0);
  p.points+=150;turn(g,[p],120);assert.equal(g.bars[0],100);
  assert.equal(g.drawbridges[0].tier,3);
  g.phase='over';g.begin(p.id);
  assert.equal(g.drawbridges[0].tier,1);assert.equal(g.bars[0],0);
});
test('one emergency patch can finish under sustained attacks. No double charge or continuous tanking',()=>{
  const {g,p,squad}=start(2);
  for(const q of squad)wheel(q,g.arena.bars[0]);
  turn(g,squad,100);turn(g,squad,1,false);
  Object.assign(g,{wave:1,phase:'wave',left:0,foes:[{...enemy(42,32),blockedUntil:200}]});
  g.damageBar(0,50);g.state();
  for(let i=0;i<60;i++){
    if(i%10===0)g.damageBar(0,25,'melee');
    turn(g,squad,1);
  }
  assert.ok(g.bars[0]>65&&g.bars[0]<75);
  assert.equal(g.repair[0],0);
  assert.equal(p.points,1835);assert.equal(squad[1].points,2000);
  assert.equal(g.events.filter(e=>e.action==='turn').length,1);
  assert.equal(g.events.filter(e=>e.action==='repair').length,1);
  assert.match(bridgeHint(g.state(),p,0,g.arena),/Patch used/);
  turn(g,squad,1,false);
  for(let i=0;i<170;i++){
    if(i%8===0)g.damageBar(0,25,'melee');
    turn(g,squad,1);
  }
  assert.equal(p.points,1835);assert.equal(squad[1].points,2000);
  turn(g,squad,161,false);
  const hp=g.bars[0];
  turn(g,squad,60);assert.equal(g.bars[0],100);
  assert.equal(p.points,1835-Math.ceil((100-hp)/25)*15);
});
test('K restores damaged decks in a single upgrade, including the two premium tiers',()=>{
  const {g,p,squad}=start();
  wheel(p,g.arena.bars[0]);turn(g,squad,100);
  p.points=8100;
  for(const [i,price] of [600,1200,2300,4000].entries()){
    g.damageBar(0,35);turn(g,squad,20,false);
    assert.ok(g.bars[0]<100);
    assert.ok(bridgeHint(g.state(),p,0,g.arena).includes('$'+price));
    const before=p.points;
    upgrade(g,p);
    assert.equal(g.drawbridges[0].tier,i+2);
    assert.equal(g.bars[0],100);
    assert.equal(p.points,before-price);
  }
  assert.match(bridgeHint(g.state(),p,0,g.arena),/Drawbridge V.*Fully reinforced/);
  p.points=9999;turn(g,squad,21,false);upgrade(g,p);assert.equal(p.points,9999);
});
test('ordinary pressure stays bounded per bridge through all five tiers and heavy enemies still hit harder',()=>{
  function breach(tier,count,kind='walker'){
    const {g,p,squad}=start(),b=g.arena.bars[0];
    wheel(p,b);turn(g,squad,100);
    Object.assign(g,{wave:5,phase:'wave',left:0});
    g.drawbridges[0].tier=tier;
    Object.assign(p,{x:0,z:0,floor:8.04});
    g.foes=Array.from({length:count},(_,i)=>({
      ...enemy(b.x+(i-(count-1)/2)*.4,b.z-.71),id:101+i,kind
    }));
    const startTime=g.age;
    for(let i=0;i<8000&&g.bars[0];i++)g.step();
    assert.equal(g.bars[0],0,'gate must eventually open');
    return g.age-startTime;
  }
  for(const [i,seconds] of [20,40,75,125,180].entries()){
    assert.ok(Math.abs(breach(i+1,4)-seconds)<1,'tier '+(i+1)+' pressure');
  }
  assert.ok(Math.abs(breach(1,8)-20)<1);
  const single=breach(1,1),heavy=breach(1,1,'brute');
  assert.ok(single>50&&heavy<single&&heavy>20);
});
test('wave upkeep restores one quarter without rebuilding downed gates or cancelling a breach',()=>{
  const {g,p,squad}=start();g.timer=90;
  for(let j=0;j<3;j++){
    wheel(p,g.arena.bars[j]);turn(g,squad,100);turn(g,squad,1,false);
  }
  g.drawbridges[0].tier=5;
  g.damageBar(0,450);g.damageBar(1,3);g.damageBar(2,100);
  Object.assign(g,{phase:'wave',wave:2,left:0});
  g.step();assert.equal(g.phase,'break');
  assert.deepEqual(g.bars,[75,100,100,0]);
  assert.equal(g.drawbridges[0].tier,5);
  turn(g,squad,17,false);assert.deepEqual(g.bars,[75,100,0,0]);
  assert.equal(p.points,1700,'no charge on top of the three raises and $150 wave bonus');
});
test('throttle simultaneous impacts independently on each gate. Always emit the final breach',()=>{
  const {g,p,squad}=start();
  for(let j=0;j<2;j++){
    wheel(p,g.arena.bars[j]);turn(g,squad,100);turn(g,squad,1,false);
  }
  g.state();
  for(let k=0;k<40;k++){
    for(let j=0;j<2;j++)g.damageBar(j,25,'melee');
    g.age+=DT;
  }
  g.damageBar(1,1000);
  const wood=g.events.filter(e=>e.type==='wood');
  for(let j=0;j<2;j++)assert.equal(wood.filter(e=>e.bar===j&&!e.broken).length,4);
  assert.equal(wood.filter(e=>e.bar===1&&e.broken).length,1);
});
test('an infected reaching each sealed entrance must tear it down to reach the generator',()=>{
  for(const [j,b] of arenaFor('fortress').bars.entries()){
    const {g,p,squad}=start();
    wheel(p,b);turn(g,squad,100);
    Object.assign(g,{wave:3,phase:'wave',left:0});
    Object.assign(p,{x:0,z:0,floor:8.04});
    const e=enemy(b.dx*18,b.dz*18);
    g.foes=[e];
    const intact=g.core.hp,hp=new Set([g.bars[j]]);
    for(let i=0;i<3400&&g.core.hp===intact;i++){
      g.step();hp.add(g.bars[j]);
      if(g.bars[j])assert.ok(e.x*b.dx+e.z*b.dz>=13);
    }
    assert.ok(hp.size>60&&hp.has(0));
    assert.ok(g.core.hp<intact);
  }
});
test('braced upstairs windows lose one full-width plank every two hits and then admit the climber',()=>{
  const {g,squad,p}=start(2),w=g.arena.hall.windows[1];
  const scene=new Scene(),draw=buildWire(scene,g.arena);
  for(const q of squad)Object.assign(q,{x:w.x-w.dx,z:w.z-w.dz,floor:storey});
  for(const q of squad)upgrade(g,q);
  assert.equal(p.points,1900);assert.equal(squad[1].points,2000);
  g.age++;upgrade(g,p);
  assert.equal(p.points,1650);assert.ok(g.wires[0].reinforced);
  const snapshot=g.state();
  const predicted=solids(arenaFor('fortress'),snapshot.bars,snapshot.wires);
  assert.equal(vaultPlan(p,w.dx,w.dz,predicted),undefined);
  const panels=walls=>walls.filter(b=>b.kind==='plank');
  assert.equal(panels(predicted).length,4);
  draw(g.age,snapshot);
  assert.deepEqual(scene.children.map(q=>q.count),[4,4]);
  Object.assign(g,{wave:1,phase:'wave',left:10});
  const e={...enemy(w.x+w.dx*.84,w.z+w.dz*.84),order:2};
  g.foes=[e];
  const hp=new Set();
  for(let i=0;i<550&&e.floor!==storey;i++){
    g.age+=DT;g.chase(e,squad);
    const health=g.wires[0]?.hp||0,count=Math.ceil(health/25);
    if(hp.has(health))continue;
    hp.add(health);draw(g.age,g.state());
    assert.equal(panels(g.solid).length,count);
    assert.equal(scene.children[0].count,count);
    assert.equal(scene.children[1].count,count);
    if(count)assert.equal(vaultPlan(p,w.dx,w.dz,g.solid),undefined);
  }
  assert.deepEqual([...hp],[100,87.5,75,62.5,50,37.5,25,12.5,0]);
  assert.equal(e.floor,storey);assert.ok(vaultPlan(p,w.dx,w.dz,g.solid)?.window);
});
test('each deck pivots from the end of the timber walk up to the lintel',t=>{
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  t.after(()=>delete globalThis.document);
  const scene=new Scene(),a=arenaFor('fortress');
  const draw=buildStations(scene,a.blocks,a.stations,a.alarm);
  const frames=scene.getObjectsByProperty('name','Drawbridge');
  assert.equal(frames.length,4);
  for(const open of [true,false]){
    draw(0,0,{bars:a.bars.map(()=>open?0:100)});
    for(const [j,frame] of frames.entries()){
      const deck=frame.getObjectByName('Deck'),b=a.bars[j];
      const edge=deck.localToWorld(new Vector3(0,0,b.h));
      assert.ok(Math.abs(edge.y-(open?0:3.55))<.001);
      assert.ok(Math.abs(edge.x*b.dx+edge.z*b.dz-(open?16.55:13))<.001);
    }
  }
});
