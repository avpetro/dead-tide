import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';

// Run the shipped mesh builder, including the Blender vegetation.
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'bank:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('bank:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const T=await import('three');
const {workshop}=await import('tide/scenery.js');
const {forest}=await import('tide/keep-forest.js');
const {arenaFor}=await import('tide/shared.js');
const {keepSites}=await import('tide/keep-sites.js');
hook.deregister();

const scene=new T.Scene(),arena=arenaFor('fortress');
scene.fog=new T.FogExp2();
const all=new Proxy({}, {get:(o,k)=>o[k]??=new T.MeshStandardMaterial({vertexColors:true})});
const mats={all,photo:key=>all[key]};
forest(scene,arena,mats,workshop(scene,mats),{lamp(){}});

test('water and gravel share both edges, and every deck joint clears both banks',()=>{
  const banks=scene.children.filter(m=>m.name.startsWith('Blackpine banks / '));
  const vertices=kind=>scene.getObjectByName('Blackpine banks / '+kind).geometry.attributes.position;
  const key=(v,i)=>[v.getX(i),v.getY(i),v.getZ(i)].join(',');
  const water=vertices('moat'),shore=vertices('shingle');
  const edges=new Set(Array.from({length:shore.count},(_,i)=>key(shore,i)));
  for(let i=0;i<water.count;i++)assert.ok(edges.has(key(water,i)));
  const deck=scene.getObjectByName('Timber crossings / iron'),ray=new T.Raycaster();
  for(const {dx,dz} of arena.bars)for(const x of [-1.8,.13,1.8]){
    for(const z of [13.35,15.1,16.14,16.48,16.56,21.3,24.6875,24.946]){
      ray.set(new T.Vector3(dx*z+dz*x,1,dz*z+dx*x),new T.Vector3(0,-1,0));
      const ground=ray.intersectObjects(banks)[0].point.y;
      // The moving gate backing is 2 mm above grade when fully open.
      const top=z<16.55?.002:ray.intersectObject(deck)[0].point.y;
      assert.ok(top-ground>.011,'ground bleeding through timber at '+[x,z]);
    }
  }
});

test('grass clears the painted field pads and the corner tower walls',()=>{
  const pads=keepSites().filter(q=>q.type==='field');
  const grass=scene.getObjectByName('Bramble and fern / shoot').geometry.attributes.position;
  assert.ok(grass.count>5000);
  for(let i=0;i<grass.count;i++){
    const x=grass.getX(i),z=grass.getZ(i);
    assert.ok(!pads.some(q=>Math.hypot(x-q.x,z-q.z)<.94));
    assert.ok(!arena.houses[0].towers.some(b=>x>b.x0&&x<b.x1&&z>b.z0&&z<b.z1));
  }
});

test('the wooded backdrop meets all four corners without lifting the playable field',()=>{
  const turf=scene.getObjectByName('Blackpine banks / turf').geometry.attributes.position;
  const corners=new Map();
  for(let i=0;i<turf.count;i++){
    const x=turf.getX(i),z=turf.getZ(i),y=turf.getY(i);
    const reach=Math.max(Math.abs(x),Math.abs(z));
    if(reach<=52){
      assert.ok(y<=0,'a hill entered a spawn lane');
      continue;
    }
    assert.ok(y>.5,'backdrop must close the flat horizon');
    if(Math.abs(x)===Math.abs(z)){
      const key=x+','+z;
      if(corners.has(key))assert.equal(y,corners.get(key),key+' terrain crack');
      corners.set(key,y);
    }
  }
  assert.ok(corners.size>=4);
});

test('a curved fitting uses the same texture scale on every side far from the origin',()=>{
  const scene=new T.Scene(),metal=new T.MeshStandardMaterial();
  metal.userData.unit=2;
  const k=workshop(scene,{all:{metal}});
  k.cyl(32,3,-28,.18,.87,0xffffff,'metal',12);
  k.flush('Lamp');
  const {uv}=scene.children[0].geometry.attributes;
  for(let j=0;j<=12;j++){
    assert.ok(Math.abs(uv.getX(j)-j/12*Math.PI*.18)<.00001);
    assert.ok(Math.abs(uv.getY(j)-uv.getY(j+13)-.435)<.00001);
  }
});
