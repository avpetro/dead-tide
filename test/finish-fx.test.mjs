import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const packed=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const files=new Set(['three','three-core','tide/finish-fx.js','tide/finishes.js']);
const hooks=registerHooks({
  resolve(id,ctx,next){
    return files.has(id)?{url:'effect:'+id,shortCircuit:true}:next(id,ctx);
  },
  load(url,ctx,next){
    return url.startsWith('effect:')?
      {shortCircuit:true,format:'module',source:packed[url.slice(7)]}:next(url,ctx);
  }
});
const {PerspectiveCamera}=await import('three');
const {activeFinish,createFinishFX}=await import('tide/finish-fx.js');
const {finishes,finishBy}=await import('tide/finishes.js');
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

test('every custom finish has distinct depth-tested geometry and fades promptly',()=>{
  const fx=createFinishFX(),mesh=fx.root,shapes=new Set();
  assert.ok(mesh.material.depthTest&&!mesh.material.depthWrite);
  for(const style of finishes){
    fx.reset();fx.eliminate(0,1,-8,style,true);
    fx.update(.12,cam,2,1);fx.update(.005,cam,2,1);
    const count=mesh.geometry.drawRange.count;
    if(style.id==='field'){assert.equal(count,0);continue}
    assert.ok(mesh.visible&&count>0);
    const data=mesh.geometry.attributes.position.array.slice(0,3*count);
    assert.ok(data.every(Number.isFinite));
    shapes.add(data.join('/'));
    for(let i=0;i<6;i++)fx.update(.075,cam,2,1);
    assert.equal(mesh.visible,false);
  }
  assert.equal(shapes.size,finishes.length-1);
});

test('effects remain bounded during heavy fire and respect reduced motion',()=>{
  const fx=createFinishFX(),geo=fx.root.geometry;
  for(let i=0;i<500;i++){
    fx.trace([1,1,0],[0,1,-8],0xffaa66);
    fx.eliminate(0,1,-8,finishBy('tide'),true);
  }
  fx.update(.01,cam,2,1);
  assert.ok(geo.drawRange.count>0&&geo.drawRange.count<=geo.attributes.position.count);
  fx.reset();
  fx.eliminate(0,1,-8,finishBy('ember'),true);
  fx.update(.01,cam,2,0);
  assert.equal(fx.root.visible,false);
  fx.trace([1,1,0],[0,1,-8],0x445566);
  fx.update(.01,cam,0,0);
  assert.equal(geo.drawRange.count,6);
  fx.reset();assert.equal(geo.drawRange.count,0);
});
