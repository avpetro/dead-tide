import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,ctx,next){
    const file=id==='three'||id==='three-core'?'vendor/'+id+'.js':
      id.startsWith('three/')?'vendor/'+id:id.startsWith('tide/')?'src/'+id:null;
    return file?{url:new URL('../'+file,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const {makeKeepFX}=await import('tide/keep-fx.js');
const {keepSites}=await import('tide/keep-sites.js');
const {Scene,PerspectiveCamera,Vector3}=await import('three');
hooks.deregister();

test('All roof orientations trace from the visible sentry tip, sharing art and respecting reduced motion',()=>{
  const scene=new Scene(),cam=new PerspectiveCamera(),draw=makeKeepFX(scene);
  const pads=keepSites().filter(q=>q.type==='roof'),p={x:0,z:0,hp:100,floor:pads[0].floor};
  const units=pads.map(()=>({kind:'sentry',hp:220,max:220}));
  const state={keep:{units},banks:pads.map(()=>[0,0]),age:1};
  const frame=(dt,steady=false)=>draw(state.age+=dt,state,p,{steady},()=>{},[],cam);
  frame(0);
  const rigs=scene.getObjectsByProperty('name','Roof sentry');
  assert.equal(rigs.length,pads.length);
  assert.ok(rigs.every(r=>r.head.lights.visible));
  for(const q of pads){
    const rig=rigs[q.index],aim=new Vector3(q.x+q.dx*12+4,1.2,q.z+q.dz*12+3);
    const tip=draw.fire({post:q.index,point:aim.toArray()});
    const pivot=rig.head.getWorldPosition(new Vector3());
    assert.ok(tip.distanceTo(pivot)>1);
    assert.ok(tip.distanceTo(rig.spark.getWorldPosition(new Vector3()))<1e-6);
    assert.ok(aim.sub(pivot).normalize().dot(tip.sub(pivot).normalize())>.99999);
    assert.equal(rig.head.children[0].geometry,rigs[0].head.children[0].geometry);
    let draws=0,triangles=0;
    rig.traverse(o=>{
      if(!o.isMesh)return;
      draws++;triangles+=o.geometry.index.count/3;
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
    });
    assert.ok(draws<=4&&triangles<4500,'triangles '+triangles);
  }
  frame(.016);
  assert.ok(rigs.every(r=>r.spark.visible));
  frame(.09);
  assert.ok(rigs.every(r=>!r.spark.visible));
  draw.fire({post:0,point:[0,3,-20]});
  frame(.016,true);assert.equal(rigs[0].spark.visible,false);
  units[0]=null;
  frame(.016);assert.equal(draw.fire({post:0,point:[0,3,-20]}),null);
  assert.equal(rigs[0].parent,null);
});
