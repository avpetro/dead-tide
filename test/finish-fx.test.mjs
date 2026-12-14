import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const packed=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const files=new Set(Object.keys(packed));
const hooks=registerHooks({
  resolve(id,ctx,next){
    return files.has(id)?{url:'effect:'+id,shortCircuit:true}:next(id,ctx);
  },
  load(url,ctx,next){
    return url.startsWith('effect:')?
      {shortCircuit:true,format:'module',source:packed[url.slice(7)]}:next(url,ctx);
  }
});
const {PerspectiveCamera,Group,Object3D,Scene,Vector3}=await import('three');
const {makePosts}=await import('tide/post-fx.js');
const {arenaFor}=await import('tide/shared.js');
const {keepSites}=await import('tide/keep-sites.js');
const {activeFinish,createFinishFX,projectFlash}=await import('tide/finish-fx.js');
hooks.deregister();
const cam=new PerspectiveCamera(68,1.6,.05,90);
cam.updateMatrixWorld();

test('held finish, fallback, and confirmed event agree after switching slots',()=>{
  const p={gun:'spark',finish:'ember',loadout:[{id:'spark',finish:'ion'},{id:'ripper',finish:'royal'}]};
  assert.equal(activeFinish(p).id,'ion');
  assert.equal(activeFinish(p,'ripper').id,'royal');
  assert.equal(activeFinish(p,'rocket').id,'ember');
  assert.equal(activeFinish().id,'field');
});

test('animated foreground anchors project to the same pixel across camera settings',()=>{
  const rig=new Group(),flash=new Object3D(),out=new Vector3();
  rig.add(flash);
  rig.position.set(.23,-.5,-1.04);
  rig.rotation.set(-.11,3.17,.13,'YXZ');
  flash.position.set(0,0,1.62);
  for(const aspect of [.72,1.6,2.4]){
    const overlay=new PerspectiveCamera(58,aspect,.02,6);
    const world=new PerspectiveCamera(85,aspect,.05,180);
    world.position.set(6,9,-11);
    world.rotation.set(-.5,1.7,.12,'YXZ');
    world.updateMatrixWorld();
    projectFlash(out,flash,overlay,world,1.26);
    const local=flash.getWorldPosition(new Vector3()).project(overlay);
    out.project(world);
    assert.ok(Math.hypot(out.x-local.x,out.y-local.y)<1e-6);
  }
});

test('mounted, spectator and automatic highlights start at the displayed model',()=>{
  const arena=arenaFor('fortress'),q=keepSites()[0],scene=new Scene();
  const p={id:1,hp:100,x:q.x,z:q.z,yaw:.73,pitch:-.21,floor:q.floor,post:0};
  const state={players:[p],keep:{units:[{kind:'minigun',hp:100,max:100}]},banks:[[110,0]],age:1};
  const posts=makePosts(scene,arena),shots=[];
  const effects={round(start,end,local){shots.push({start:start.clone(),end,local})}};
  const world=new PerspectiveCamera(73,1.7,.05,130);
  world.position.set(p.x,p.floor+1.6,p.z);
  world.rotation.set(p.pitch,p.yaw,0,'YXZ');world.updateMatrixWorld();
  const draw=viewer=>posts(state.age+=.03,state,viewer,{},()=>{},arena,arena.fixed,world);
  const event={type:'postPulse',post:0,x:2,y:3,z:-23};
  draw(p);
  posts.cue(event,effects,false);draw(p);
  let pixel;
  posts.overlay({clearDepth(){},render(model,camera){
    const flash=model.getObjectByName('Post flash');
    assert.ok(flash.visible);
    pixel=flash.getWorldPosition(new Vector3()).project(camera);
  }});
  const shot=shots.shift(),origin=shot.start.project(world);
  assert.ok(shot.local&&Math.abs(origin.x)<1e-6);
  assert.ok(Math.hypot(pixel.x-origin.x,pixel.y-origin.y)<1e-6);
  assert.deepEqual(shot.end,[2,3,-23]);
  const viewer={...p,id:2,post:null};
  posts.cue(event,effects,false);draw(viewer);
  const remote=shots.shift();
  const flash=scene.getObjectByName('Post flash');
  assert.ok(!remote.local&&flash.visible);
  assert.ok(flash.getWorldPosition(new Vector3()).distanceTo(remote.start)<1e-6);
  state.keep.units[0].kind='sentry';
  draw(viewer);
  const point=[6,2,-31];
  posts.cue({type:'assist',post:0,point},effects,false);
  const sentry=shots.shift();
  assert.deepEqual(sentry.end,point);
  assert.ok(Math.hypot(sentry.start.x-q.x,sentry.start.z-q.z)>.45);
  posts.cue({type:'assist',post:0,point},effects,true);
  assert.equal(shots.length,0);
});

test('short glints move forward without drawing a beam and expire quickly',()=>{
  const fx=createFinishFX(),mesh=fx.root,geo=mesh.geometry;
  assert.ok(mesh.material.depthTest&&!mesh.material.depthWrite);
  fx.round(new Vector3(.2,-.2,-1),[0,0,-29],true);
  let last=0;
  for(let j=0;j<5;j++){
    fx.update(.02,cam,2,1);
    const count=geo.drawRange.count;
    assert.ok(count>0&&count<=12);
    const values=geo.attributes.position.array.slice(0,3*count);
    assert.ok(values.every(Number.isFinite));
    const depth=values.filter((_,i)=>i%3===2).map(z=>-z);
    assert.ok(Math.max(...depth)-Math.min(...depth)<1.1);
    assert.ok(Math.min(...depth)>last);
    last=Math.min(...depth);
  }
  fx.update(.08,cam,1,1);
  fx.update(.01,cam,1,1);
  assert.equal(mesh.visible,false);
});

test('effects remain bounded during heavy fire and respect reduced motion',()=>{
  const fx=createFinishFX(),geo=fx.root.geometry;
  for(let i=0;i<500;i++){
    fx.trace([1,1,0],[0,1,-8],0xffaa66);
    fx.round(new Vector3(0,0,-2),[0,0,-18]);
  }
  fx.update(.01,cam,2,1);
  assert.ok(geo.drawRange.count>0&&geo.drawRange.count<=geo.attributes.position.count);
  fx.reset();
  fx.round(new Vector3(0,0,-1),[0,0,-12]);
  fx.update(.01,cam,2,0);
  assert.equal(fx.root.visible,false);
  fx.trace([1,1,0],[0,1,-8],0x445566);
  fx.update(.01,cam,0,0);
  assert.equal(geo.drawRange.count,6);
  fx.reset();assert.equal(geo.drawRange.count,0);
});
