import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'art:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('art:')?{shortCircuit:true,format:'module',source:modules[url.slice(4)]}:next(url,ctx)}
});
const brush=new Proxy({},{get:()=>()=>brush});
globalThis.document={createElement:()=>({getContext:()=>brush}),getElementById:()=>({})};
const {createActor}=await import('tide/actors.js');
const {createInfectedFX}=await import('tide/infected-fx.js');
const {Matrix4}=await import('three');
hook.deregister();
delete globalThis.document;

test('Canker glands pulse on a shared skinned model at both detail levels without modifying the brute',t=>{
  const normal=createActor('canker',1),bloom=createActor('canker',2,true),brute=createActor('brute',1);
  const copy=createActor('canker',99);
  t.after(()=>[normal,bloom,brute,copy].forEach(q=>q.dispose()));
  const skin=q=>q.root.children[0];
  assert.equal(brute.root.getObjectByName('gland'),undefined);
  for(const far of [false,true]){
    for(const q of [normal,bloom,copy])q.setFar(far);
    assert.equal(skin(copy).geometry,skin(normal).geometry);
    assert.notEqual(skin(bloom).geometry,skin(normal).geometry);
    for(const q of [normal,bloom]){
      const mesh=skin(q),g=mesh.geometry;
      assert.equal(q.root.children.length,1);
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      assert.ok(g.attributes.skinIndex.array.every(i=>i<mesh.skeleton.bones.length));
      const gland=mesh.skeleton.getBoneByName('gland');
      assert.equal(gland.parent.name,'chest');
      q.update(.025,0);
      const start=gland.scale.x;
      q.update(.025,0,0,0,0,0,0,0,0,0,{act:'spit',wind:1});
      assert.ok(gland.scale.x>start);
    }
  }
});

test('Rooftop acid marks use the target floor. Late observers see the arc in flight and no stale marks after reset',()=>{
  const fx=createInfectedFX(),actors=new Map(),p={x:0,z:0,floor:0,hp:100};
  const shot={id:45,x:4,y:2,z:34,tx:2,ty:9.04,tz:12,release:10,impact:12,arc:8};
  const s={enemies:[],keep:{acid:[shot]},players:[p]};
  const update=age=>{s.age=age;fx.update(.025,s,p,actors,true)};
  const marks=fx.root.children.find(o=>o.isMesh&&!o.isInstancedMesh);
  const cells=fx.root.children.find(o=>o.isInstancedMesh);
  update(9);
  assert.ok(marks.visible&&!cells.visible);
  assert.ok(Math.abs(marks.geometry.attributes.position.getY(0)-8.095)<.001);
  update(11);
  const m=new Matrix4();
  cells.getMatrixAt(0,m);
  assert.equal(m.elements[12],3);
  assert.ok(Math.abs(m.elements[13]-13.52)<.001);
  assert.equal(m.elements[14],23);
  s.keep.acid=[];
  update(11.1);
  assert.ok(!marks.visible&&!cells.visible);
  fx.event({...shot,type:'acid',action:'impact'},p);
  update(12);
  assert.ok(marks.visible&&cells.visible);
  fx.reset();
  assert.ok(fx.root.children.every(q=>!q.visible));
});

test('Quill spines share the actor mesh and the violet projectile follows its live path',t=>{
  const q=createActor('quill',0),w=createActor('walker',0);
  t.after(()=>{q.dispose();w.dispose()});
  const vertices=a=>a.root.children[0].geometry.attributes.position.count;
  assert.ok(vertices(q)>vertices(w));
  q.update(.025,.25,0,0,0,0,0,0,.5,0,{kind:'quill',act:'charge',wind:.65});
  q.setFar(true);assert.ok(vertices(q)>0);
  const fx=createInfectedFX(),p={x:0,z:0,floor:0,hp:100};
  const state={age:1.5,enemies:[],players:[p],quills:[{x:-10,y:1.55,z:0,tx:0,ty:1,tz:0,release:1,impact:2}]};
  fx.update(.025,state,p,new Map(),true);
  const cells=fx.root.children.find(o=>o.isInstancedMesh),m=new Matrix4();
  assert.equal(cells.count,1);cells.getMatrixAt(0,m);assert.equal(m.elements[12],-5);
  fx.reset();
});
