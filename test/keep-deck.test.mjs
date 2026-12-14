import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hook=registerHooks({
  resolve(id,ctx,next){
    const file=id.startsWith('tide/')?'../src/'+id:
      id==='three'||id==='three-core'?'../vendor/'+id+'.js':null;
    return file?{url:new URL(file,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const T=await import('three');
const {workshop}=await import('tide/scenery.js');
const {keepPlan}=await import('tide/keep-plan.js');
const {stationInterior}=await import('tide/keep-art.js');
hook.deregister();

const h=keepPlan().hall,scene=new T.Scene(),material=new T.MeshBasicMaterial();
const k=workshop(scene,{all:new Proxy({},{get:()=>material})});
stationInterior(k,h,{lamp(){}});
k.flush('Interior');
const cast=(x,y,z,dx,dy,dz)=>new T.Raycaster(new T.Vector3(x,y,z),
  new T.Vector3(dx,dy,dz)).intersectObjects(scene.children);

test('the landing and both sides of the stairwell have one walking surface',()=>{
  const s=h.stair,y=h.hatch.floor;
  for(const [x,z] of [[s.x-.37,s.z1+.126],[s.x+.26,s.z1+.025],
    [s.x0-.009,s.z1-.21],[s.x1+.011,s.z1-.43]]){
    const hits=cast(x,y+.02,z,0,-1,0).filter(q=>q.distance<.024);
    assert.equal(hits.length,1,'overlapping faces at '+[x,z]);
    assert.equal(hits[0].object.name,'Interior / wood');
  }
  for(const s of [h.stair,h.hatch]){
    const deck=s===h.stair?y:8.04;
    for(const sign of [-1,1]){
      const hit=cast(s.x,deck-.004,s.z+.1,sign,0,0);
      assert.ok(hit.some(q=>Math.abs(q.distance-s.w/2)<.0001),'the deck lip is sealed');
    }
  }
});

test('the floor owns the floor joints, including their intersections',()=>{
  for(const [x,z] of [[2,6],[1.997,.76],[-2,-8.8],[1.4,2]]){
    const hits=cast(x,.1,z,0,-1,0).filter(hit=>hit.distance<.11);
    assert.equal(hits.length,1);
    assert.equal(hits[0].object.name,'Interior / slab');
  }
});
