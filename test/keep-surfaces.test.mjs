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
k.flush('Service bays');

test('service partitions and headers meet the ceiling without showing through the gallery',()=>{
  const deck=h.hatch.floor,ray=new T.Raycaster();
  const hitAt=(x,z)=>ray.set(new T.Vector3(x,deck+1,z),new T.Vector3(0,-1,0));
  for(const b of [...h.pieces.filter(p=>p.kind==='partition'),...h.passages]){
    hitAt(b.x,b.z);
    const top=ray.intersectObjects(scene.children)[0]?.point.y;
    assert.ok(top>deck-.19&&top<deck-.04,'slab contact at '+[b.x,b.z,top]);
  }
  for(const mesh of scene.children){
    const vertices=mesh.geometry.attributes.position;
    for(let i=0;i<vertices.count;i++)assert.ok(vertices.getY(i)<deck-.04,mesh.name);
  }
});

test('the exposed ends of the service walls have one finish at each depth',()=>{
  const ray=new T.Raycaster();
  for(const b of h.pieces.filter(p=>p.kind==='partition'&&p.x0<3)){
    for(const y of [.095,.72,1.18,2.07,3.19]){
      ray.set(new T.Vector3(b.x0-1,y,b.z+.023),new T.Vector3(1,0,0));
      const faces=ray.intersectObjects(scene.children).filter(v=>Math.abs(v.distance-1)<.001);
      assert.equal(faces.length,1,'exposed end at '+[b.x0,y,b.z]);
    }
  }
});

test('downstairs partitions, headers and stair enclosures stay inside the slab in all five districts',t=>{
  // Only mesh depths matter here. Let the sign and brick painters run without a GPU.
  const brush=new Proxy({createImageData:()=>({data:[]})},{get:(o,k)=>o[k]??(()=>brush)});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  t.after(()=>{delete globalThis.document});
  const ray=new T.Raycaster();
  for(const district of ['ashfield','vesper','pier','town','blackwater']){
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
