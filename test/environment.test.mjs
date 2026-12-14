import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';

// Use the shipped modules, including the shared Three implementation.
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return id in modules?{url:'light:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('light:')?{shortCircuit:true,format:'module',source:modules[url.slice(6)]}:next(url,ctx)}
});
const T=await import('three');
const {surfaceLight}=await import('tide/surface-light.js');
const {aggregate,surfaceProfile}=await import('tide/relief.js');
const {sheltered}=await import('tide/illumination.js');
const {movingShade}=await import('tide/footlight.js');
const {packProp,installPacks}=await import('tide/packs.js');
const {annexArchitecture}=await import('tide/annexes.js');
const {workshop}=await import('tide/scenery.js');
const {arenas}=await import('tide/shared.js');
hook.deregister();

test('a permanent prop casts away from the sun only on daylight maps',()=>{
  const crate={x0:-1,x1:1,z0:-1,z1:1,h:3,detail:'crate',bottom:0};
  const upper={...crate,x0:9,x1:11,bottom:4};
  const basin={...crate,x0:19,x1:21,detail:'basin'};
  const district={fixed:[crate,upper,basin],props:[crate,basin]};
  const map=id=>surfaceLight({...district,id},new T.Vector3(1,1,0));
  const day=map('pier'),night=map('vesper');
  function sample(texture,x,channel){
    const {data,width,height}=texture.image;
    return data[4*(width*height/2+Math.floor((x/128+.5)*width))+channel];
  }
  assert.ok(sample(day,0,2)>220);
  assert.ok(sample(night,0,2)>220);
  assert.equal(sample(day,10,2),0);
  assert.equal(sample(day,20,2),0);
  assert.ok(sample(day,-3,3)>90);
  assert.equal(sample(day,3,3),0);
  assert.equal(sample(night,-3,3),0);
  assert.equal(sample(day,20,3),0);
  assert.deepEqual(day.image.data,map('pier').image.data);
});

test('rooms share prop geometry but keep local lighting when switching maps',()=>{
  function build(id){
    const scene=new T.Scene();
    packProp(scene,'barrel',0,0,0,1.3);
    packProp(scene,'crate',3,0,0,1);
    installPacks(scene,{id});
    return scene.children;
  }
  const pier=build('pier'),town=build('town');
  assert.equal(pier[0].material,pier[1].material);
  assert.equal(pier[0].geometry,town[0].geometry);
  assert.notEqual(pier[0].material,town[0].material);
});

test('annexes own their fixtures and end exactly at the walkable roof',()=>{
  for(const a of Object.values(arenas)){
    const scene=new T.Scene();
    const material=new T.MeshStandardMaterial({vertexColors:true});
    const all=new Proxy({}, {get:()=>material});
    const k=workshop(scene,{all},()=>[0,0,1,1]);
    let count=0;
    for(const h of a.houses)for(const wing of h.wings){
      const name=h.name+' / ';
      annexArchitecture(k,a,{...h,wings:[wing]},{lamp(){}});
      k.flush(h.name);
      assert.ok(scene.children.length>0,wing.name);
      let highest=-Infinity;
      for(const mesh of scene.children){
        assert.ok(mesh.name.startsWith(name),'independent collapse ownership');
        const p=mesh.geometry.attributes.position;
        assert.ok(p.array.every(Number.isFinite),wing.name);
        for(let i=0;i<p.count;i++)highest=Math.max(highest,p.getY(i));
      }
      assert.ok(Math.abs(highest-wing.h)<.011,wing.name+' roof clearance');
      count++;scene.clear();
    }
    assert.ok(count>0,a.id);
  }
});

test('fine relief is shared, filters to neutral and keeps paint legible',()=>{
  const tex=aggregate(),{data,width,height}=tex.image;
  assert.equal(aggregate(),tex);
  assert.equal(tex.wrapS,T.RepeatWrapping);
  assert.equal(tex.wrapT,T.RepeatWrapping);
  assert.ok(tex.generateMipmaps);
  for(let i=0;i<4;i++){
    let sum=0,spread=0;
    for(let j=i;j<data.length;j+=4){
      sum+=data[j];
      spread+=Math.abs(data[j]-127.5);
    }
    assert.ok(Math.abs(sum/(width*height)-127.5)<4,'neutral channel '+i);
    assert.ok(spread/(width*height)>10,'relief on channel '+i);
  }
  for(const finish of ['water','print','painting'])assert.equal(surfaceProfile(finish).z,0);
  assert.ok(surfaceProfile('road').z>surfaceProfile('marble').z);
});

test('a standing annex shelters people inside but not on its roof or after collapse',()=>{
  const wing={x0:5,x1:11,z0:1,z1:5,h:4};
  const h={index:0,x0:1,x1:5,z0:1,z1:6,wings:[wing]};
  const arena={houses:[h]},p={x:8,z:2,floor:0};
  assert.ok(sheltered(arena,p));
  assert.ok(!sheltered(arena,{...p,floor:wing.h}));
  assert.ok(!sheltered(arena,p,[{down:true}]));
  assert.ok(!sheltered(arena,{...p,x:3},[{down:true}]));
});

test('moving shade resizes across High and Ultra without leaving the renderer on a private target',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight(),camera=new T.PerspectiveCamera();
  const moving=movingShade(scene,sun),sizes=[];
  let current=null;
  const renderer={
    shadowMap:{enabled:true},getRenderTarget:()=>current,setRenderTarget:t=>{current=t},
    clear(){},render(){sizes.push(current.width)}
  };
  camera.position.y=1.5;
  for(const mode of [1,2,3,2,0]){
    moving.render(renderer,camera,mode);
    assert.equal(renderer.shadowMap.enabled,true);
    assert.equal(current,null);
    assert.equal(scene.overrideMaterial,null);
  }
  assert.deepEqual(sizes,[512,1024,512]);
});
