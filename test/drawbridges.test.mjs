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
  assert.equal(g.drawbridges[0].tier,2);assert.equal(p.points,1450);
  assert.ok(squad.slice(1).every(q=>q.points===2000));
  turn(g,squad,20,false);upgrade(g,p);assert.equal(p.points,750);
  for(let i=0;i<11;i++)g.damageBar(0,25);
  assert.ok(g.bars[0]>0);
  g.damageBar(0,25);turn(g,squad,17,false);assert.equal(g.bars[0],0);
  turn(g,[p],120);assert.equal(g.bars[0],100);
  assert.equal(g.drawbridges[0].tier,3);
  g.phase='over';g.begin(p.id);
  assert.equal(g.drawbridges[0].tier,1);assert.equal(g.bars[0],0);
});
test('continuous attacks interrupt the winch without charging or spamming the sound',()=>{
  const {g,p,squad}=start();
  wheel(p,g.arena.bars[0]);
  turn(g,squad,100);turn(g,squad,1,false);
  g.state();
  for(let i=0;i<80;i++){
    g.damageBar(0,1);turn(g,squad,1);
  }
  assert.equal(g.bars[0],20);assert.equal(g.repair[0],0);
  assert.equal(p.points,1850);assert.ok(!g.events.some(e=>e.type==='bridge'));
  turn(g,squad,80);assert.equal(p.points,1790);assert.equal(g.bars[0],100);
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
    for(let i=0;i<600&&g.core.hp===intact;i++){
      g.step();hp.add(g.bars[j]);
      if(g.bars[j])assert.ok(e.x*b.dx+e.z*b.dz>=13);
    }
    assert.deepEqual([...hp],[100,75,50,25,0]);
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
