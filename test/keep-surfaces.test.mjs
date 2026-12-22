import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hook=registerHooks({
  resolve(id,ctx,next){
    const file=id.startsWith('three/')?'../vendor/'+id:id.startsWith('tide/')?'../src/'+id:
      id==='three'||id==='three-core'?'../vendor/'+id+'.js':null;
    return file?{url:new URL(file,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const T=await import('three');
const {workshop}=await import('tide/scenery.js');
const {keepPlan}=await import('tide/keep-plan.js');
const {stationRooms}=await import('tide/keep-rooms.js');
const {arenas}=await import('tide/shared.js');
const {structure}=await import('tide/buildings.js');
const {buildLandmarks}=await import('tide/landmarks.js');
hook.deregister();

const a=keepPlan(),h=a.hall,scene=new T.Scene();
const material=new T.MeshBasicMaterial();
const k=workshop(scene,{all:new Proxy({},{get:()=>material})});
stationRooms(k,h,{lamp(){}},a.blocks.find(o=>o.kind==='radio'));
k.flush('Station fixtures');

test('the dispatch desk has a wall chart, solid drawers and no protrusions above the ceiling',()=>{
  const desk=a.blocks.find(o=>o.kind==='radio');
  const ray=new T.Raycaster();
  for(const mesh of scene.children){
    const vertices=mesh.geometry.attributes.position;
    for(let i=0;i<vertices.count;i++)assert.ok(vertices.getY(i)<h.hatch.floor-.19,mesh.name);
  }
  ray.set(new T.Vector3(desk.x,2.04,desk.z+2),new T.Vector3(0,0,-1));
  const chart=ray.intersectObjects(scene.children)[0];
  assert.equal(chart.object.name,'Station fixtures / chart');
  assert.ok(chart.point.z>h.stair.z1+.2&&chart.point.z<desk.z);
  for(const side of [-1,1]){
    ray.set(new T.Vector3(desk.x+side*1.13,.425,desk.z+1.5),new T.Vector3(0,0,-1));
    const drawer=ray.intersectObjects(scene.children)[0];
    assert.ok(Math.abs(drawer.point.z-desk.z1)<.1);
  }
});

test('the old radio area and east aisle have no leftover freestanding walls or header meshes',()=>{
  const ray=new T.Raycaster();
  for(const x of [2.72,4,6.1,9.5,11.8]){
    for(const y of [.095,1.18,2.07,3.19,3.48]){
      ray.set(new T.Vector3(x,y,8),new T.Vector3(0,0,-1));
      assert.ok(ray.intersectObjects(scene.children).every(v=>v.point.z<-9));
    }
  }
});

test('downstairs partitions, headers and stair enclosures stay inside the slab in all seven districts',t=>{
  // Only mesh depths matter here. Let the sign and brick painters run without a GPU.
  const brush=new Proxy({createImageData:()=>({data:[]})},{get:(o,k)=>o[k]??(()=>brush)});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  t.after(()=>{delete globalThis.document});
  const ray=new T.Raycaster();
  for(const district of ['ashfield','vesper','pier','town','blackwater','evergreen','eden','aquarium','mesa','abbey']){
    const a=arenas[district],scene=new T.Scene();
    if(district==='ashfield'||district==='vesper'){
      const k=workshop(scene,{all:new Proxy({},{get:()=>material})},()=>[0,0,1,1]);
      for(const h of a.houses)structure(k,a,h,{lamp(){}},{furniture(){},page(){}});
    }else buildLandmarks(scene,a);
    for(const h of a.houses){
      const meshes=scene.children.filter(m=>m.name.startsWith(h.name+' / '));
      for(const b of h.pieces){
        if(b.wing!=null||b.bottom>=3.8||!['partition','stairwall','transom'].includes(b.kind))continue;
        ray.set(new T.Vector3(b.x,4,b.z),new T.Vector3(0,-1,0));
        const heights=ray.intersectObjects(meshes).map(hit=>hit.point.y);
        assert.ok(heights.some(y=>y>3.63&&y<3.77),h.name+' / '+b.kind+' at '+[b.x,b.z]+': '+heights);
      }
    }
  }
});
