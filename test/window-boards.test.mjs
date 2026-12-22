import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Match,DT,encodeHorde,directFrame} from '../server/simulation.mjs';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {windowKey,vaultPlan,solids}=await import('tide/shared.js');
const {tickWires}=await import('tide/climbers.js');
const {restoreFrame}=await import('tide/frames.js');
const {packFrame,unpackFrame}=await import('tide/wire.js');
const {buildWire}=await import('tide/razor.js');
const {Scene}=await import('three');
hook.deregister();

function stand(p,q){
  Object.assign(p,{x:q.x-q.dx*.86,z:q.z-q.dz*.86,floor:q.floor,
    yaw:Math.atan2(-q.dx,-q.dz),points:250,itemDelay:0});
}
function setup(map='ashfield'){
  const g=new Match('BOARD',false,map),p=g.add('A','p'),other=g.add('B','q');
  g.begin(p.id);g.wave=3;g.phase='wave';
  const q=g.arena.houses[0].windows[0];
  stand(p,q);stand(other,q);
  function act(who=p,item='wire'){g.act(who,{item,yaw:who.yaw,pitch:0})}
  return {g,p,other,q,act};
}
test('all upstairs openings accept four boards from inside, without a store visit',()=>{
  for(const map of ['pier','vesper','ashfield','town','blackwater','evergreen','eden','aquarium','mesa','abbey']){
    const {g,p,act}=setup(map);
    for(const house of g.arena.houses)for(const q of house.windows){
      stand(p,q);act();
      const w=g.wires.at(-1);
      assert.equal(w?.key,windowKey(q),map+' '+house.name);
      assert.equal(w.hp,100);
      assert.equal(p.points,150);
    }
    assert.equal(g.wires.length,g.arena.fixed.upper.filter(b=>b.kind==='sill').length);
  }
});
test('boarding is atomic, respects crossings and closes both predicted and host vaults',()=>{
  const {g,p,other,q,act}=setup();
  other.vault=vaultPlan(other,q.dx,q.dz,g.solid);
  assert.ok(other.vault?.window);
  act();assert.equal(p.points,250);assert.equal(g.wires.length,0);
  other.vault=null;g.age++;
  p.points=99;act();assert.equal(g.wires.length,0);
  p.points=100;g.age++;act();act(other);
  assert.equal(g.wires.length,1);assert.equal(p.points,0);assert.equal(other.points,250);
  assert.equal(vaultPlan(p,q.dx,q.dz,g.solid),undefined);
  const predicted=solids(g.arena,g.bars,g.state().wires);
  assert.equal(vaultPlan(p,q.dx,q.dz,predicted),undefined);
});
test('prepaid kits fit fresh windows, partial repairs charge per plank, field repair restores nearby boards',()=>{
  const {g,p,act}=setup();
  g.settleOrder(p,'wire');g.settleOrder(p,'wire');
  assert.equal(p.points,90);assert.equal(p.bag.wire,2);
  act();
  assert.equal(p.points,90);assert.equal(p.bag.wire,1);
  const w=g.wires[0];
  w.hp=25;g.age++;p.points=44;act();
  assert.equal(w.hp,25);assert.equal(p.points,44);
  g.age++;p.points=45;act();
  assert.equal(w.hp,100);assert.equal(p.points,0);assert.equal(p.bag.wire,1);
  w.hp=75;g.age++;p.kit='repair';act(p,'kit');
  assert.equal(w.hp,100);assert.equal(p.kitSpent,1);assert.equal(p.repairs,2);
});
test('climber tears boards one by one, shared clients see splinters before entry',()=>{
  const {g,p,q,act}=setup();
  const scene=new Scene(),draw=buildWire(scene,g.arena);
  let prev,frame=0;
  const travel=x=>JSON.parse(JSON.stringify(x));
  function sync(count){
    const s=g.state();
    const next=travel({...s,enemies:encodeHorde(s.enemies),round:1,frame:++frame});
    prev=restoreFrame(prev,unpackFrame(travel(packFrame(directFrame(prev,next,200)))));
    assert.deepEqual(prev.wires,next.wires);
    draw(g.age,prev);
    assert.equal(scene.children[0].count,count);
    if(count<4)assert.equal(scene.children[1].count,12);
  }
  act();sync(4);
  const e={id:421,x:q.x+q.dx*.84,z:q.z+q.dz*.84,floor:0,speed:0,pace:4.7,
    kind:'runner',focus:p.id,hp:160,attack:0,cool:0,hurt:0,repath:0};
  g.foes=[e];
  const steps=[];
  for(let i=0;i<300;i++){
    g.age+=DT;g.chase(e,[p]);tickWires(g);
    const hit=g.events.find(r=>r.type==='wire'&&!r.install);
    if(hit){
      steps.push(hit.left);
      assert.ok(e.crossing);
      assert.equal(g.wires[0]?.hp||0,hit.left*25);
      sync(hit.left);
    }
    if(!e.crossing)break;
  }
  assert.deepEqual(steps,[3,2,1,0]);
  assert.equal(g.wires.length,0);assert.equal(e.floor,q.floor);
  assert.ok(vaultPlan(p,q.dx,q.dz,g.solid)?.window);
  draw(g.age+1,prev);
  assert.equal(scene.children[1].visible,false);
});
