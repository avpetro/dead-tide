import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {Match,apply,DT,encodeHorde,decodeHorde} from '../server/simulation.mjs';
import {swarmDefaults,weekly} from '../src/tide/schedule.js';

function setup(amount=0,density=600,map='fortress',opts={}){
  const g=new Match('FOREST',false,map,!!opts.hunt,4);
  g.configure({swarm:{amount,density},...opts});
  const host=g.add('host','Leader'),guest=g.add('guest','Scout');
  g.begin(host.id);
  return {g,host,guest};
}
function start(g,n=1){
  g.wave=n-1;g.timer=2.4;g.step();
  const cue=g.breachState();
  assert.ok(cue?.fronts.length>1);
  g.timer=0;g.step();
  assert.equal(g.foes.length,0);
  for(let i=0;i<2/DT&&!g.foes.length;i++)g.step();
  assert.equal(g.foes.length,cue.count);
  return cue;
}
const change=(g,p,amount,density)=>apply(g,p,{type:'swarm',swarm:{amount,density}});

test('the default swarm opens across the woods on one tick and retains the campaign bosses',()=>{
  for(const [i,n] of [50,100,200,300,400,500,600,700].entries()){
    const {g}=setup(swarmDefaults.amount,swarmDefaults.density);
    const cue=start(g,i+1);
    assert.equal(g.total,n);
    assert.equal(g.spawned,Math.min(n,600));
    assert.equal(g.left,n-g.spawned);
    assert.equal(g.foes.filter(e=>e.kind==='warden').length,[3,5,8].includes(i+1)?1:0);
    const sides=new Set(g.foes.map(e=>[Math.sign(e.x),Math.sign(e.z)].join()));
    assert.ok(sides.size>=4);
    if(i===6)assert.equal(cue.fronts.length,24);
  }
});

test('all six maps release a full thousand without a reserve, loss in transit or corrupt checkpoint',()=>{
  for(const map of ['fortress','ashfield','blackwater','pier','town','vesper','evergreen','eden','aquarium','mesa','abbey']){
    const {g}=setup(1000,1000,map);
    start(g);
    assert.equal(g.spawned,1000);assert.equal(g.left,0);
    const s=g.state();
    assert.equal(new Set(s.enemies.map(e=>e.id)).size,1000);
    assert.ok(s.enemies.every(e=>[e.x,e.z,e.floor,e.yaw].every(Number.isFinite)));
    assert.equal(decodeHorde(JSON.parse(JSON.stringify(encodeHorde(s.enemies)))).length,1000);
    const copy=Match.restore(structuredClone(g.checkpoint()));
    copy.step();
    assert.equal(copy.foes.length,1000);
    assert.deepEqual(copy.options.swarm,{amount:1000,density:1000});
  }
});

test('waves wait for a full reinforcement, overlap a small tail and preserve the exact final remainder',()=>{
  const {g}=setup(1000,300);
  start(g,3);
  const seen=new Set(g.foes.map(e=>e.id));
  for(const expected of [300,300,100]){
    g.foes.splice(46);
    for(let i=0;i<65;i++)g.step();
    assert.equal(g.foes.length,46);
    g.foes.pop();
    for(let i=0;i<80&&g.foes.length===45;i++)g.step();
    assert.equal(g.foes.length,45+expected);
    for(const e of g.foes)seen.add(e.id);
  }
  assert.equal(seen.size,1000);assert.equal(g.left,0);
  assert.equal(g.run.bossSpawned,true);
});

test('live slider changes respect authority and keep kills, active enemies, the generator rule and boss timing',()=>{
  const {g,host,guest}=setup(1000,200,'fortress',{protectGenerator:false});
  start(g,3);
  assert.equal(g.core,null);
  assert.equal(change(g,guest,500,500),false);
  for(const bad of [-25,null,'500',501,Infinity,2500]){
    assert.equal(change(g,host,bad,500),false);
    assert.equal(change(g,host,500,bad),false);
  }
  const survivor=g.foes[1];survivor.hp=4;
  g.foes.splice(0,1);
  assert.equal(change(g,host,1000,500),true);
  for(let i=0;i<80&&g.spawned===200;i++)g.step();
  assert.equal(g.foes.length,499);
  assert.equal(g.spawned,500);
  assert.equal(change(g,host,50,25),true);
  assert.equal(g.left,1);
  assert.equal(g.foes[0],survivor);assert.equal(survivor.hp,4);
  g.foes=[];
  for(let i=0;i<80&&!g.foes.length;i++)g.step();
  assert.equal(g.foes[0].kind,'warden');assert.equal(g.left,0);
  assert.equal(change(g,host,1000,1000),true);
  for(let i=0;i<80&&g.left;i++)g.step();
  assert.equal(g.spawned,1000);
  assert.equal(g.foes.filter(e=>e.kind==='warden').length,1);
  g.remove('host');
  assert.equal(change(g,host,500,100),false);
  assert.equal(change(g,guest,500,100),true);
});

test('weekly, boss hunts and v1.6 rooms stay on their original rules',()=>{
  const event=weekly();
  for(const {g,host} of [setup(1000,1000,event.map,{weekly:event.id}),setup(500,500,'town',{hunt:true}),
    setup(0,600,'fortress',{swarm:undefined,hordeSize:2})]){
    assert.equal(g.options.swarm,undefined);
    assert.equal(change(g,host,500,500),false);
    g.startWave(2);assert.equal(g.total,g.hunt?12:g.keep?118:53);
    g.next=0;g.step();assert.equal(g.foes.length,1);
  }
});

test('distant walkers share animated batches and reset cleanly without changing close rigs',async()=>{
  const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
  const hook=registerHooks({
    resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
    load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
  });
  try{
    const T=await import('three');
    const {createCrowd}=await import('tide/crowd-render.js');
    const scene=new T.Scene(),crowd=createCrowd(new T.Mesh(new T.PlaneGeometry(1.6,1.6)));
    crowd.select(scene,{});crowd.begin();
    const state={age:5,solo:true};
    for(let i=0;i<1000;i++){
      const e={id:i+1,kind:i%3?'walker':'runner',x:i%31,z:i%29,floor:0,yaw:i*.1,gait:i/1000,speed:2};
      crowd.add(e,state,DT);
    }
    crowd.finish();
    const meshes=scene.children[0].children.filter(m=>m.morphTexture);
    assert.equal(meshes.reduce((n,m)=>n+m.count,0),1000);
    for(const m of meshes){
      assert.ok(m.geometry.attributes.surface);
      assert.ok(m.instanceMatrix.array.every(Number.isFinite));
      assert.ok(m.morphTexture.image.data.every(Number.isFinite));
      assert.ok(m.geometry.morphAttributes.position.every(a=>a.array.every(Number.isFinite)));
    }
    assert.ok(meshes.every(m=>m.morphTexture.image.height>=m.count));
    crowd.reset();assert.ok(meshes.every(m=>!m.visible&&m.count===0));
    for(let i=0;i<11;i++)crowd.begin(true);
    for(let i=0;i<1500;i++){
      const e={id:i+1,kind:'walker',x:i%20,z:-21,floor:0,yaw:0,gait:i/1500,speed:3,swim:1};
      assert.ok(crowd.swimmer(e));
      crowd.add(e,state,DT);
      assert.equal(crowd.root(e.id).position.z,-21);
    }
    crowd.finish();
    const strokes=scene.children[0].children.filter(m=>m.visible);
    assert.equal(strokes.length,4);
    assert.equal(strokes.reduce((n,m)=>n+m.count,0),1500);
    for(const m of strokes){
      assert.ok(m.morphTexture.image.height>=m.count);
      assert.equal(m.instanceMatrix.updateRanges[0].count,m.count*16);
      assert.ok(m.morphTexture.image.data.every(Number.isFinite));
      assert.notDeepEqual(m.geometry.morphAttributes.position[0].array,m.geometry.morphAttributes.position[4].array);
    }
    crowd.reset();assert.equal(crowd.root(1),undefined);
  }finally{hook.deregister()}
});
