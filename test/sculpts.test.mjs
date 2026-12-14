// Exercise the same compressed skin library and shader inputs as the offline game.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'sculpt:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('sculpt:')?{shortCircuit:true,format:'module',source:modules[url.slice(7)]}:next(url,ctx)}
});
const {createActor}=await import('tide/actors.js');
const {createWarden}=await import('tide/warden.js');
const {sculptNames}=await import('tide/sculpt.js');
const {Vector3}=await import('three');
hook.deregister();

const infected=['walker','runner','sprinter','brute','wretch','skitter','blister','reel'];
const bosses=['breaker','brood','maw'];
const crew=['player','player1','player2','player3','player4'];

function skin(mesh,id){
  const g=mesh.geometry,a=g.attributes,count=a.position.count;
  assert.equal(g.userData.sculpt,id);
  assert.ok(g.index.count>0&&g.index.count%3===0);
  assert.ok(g.index.array.every(v=>v<count));
  for(const {array,count:n} of Object.values(a)){
    assert.equal(n,count);
    assert.ok(array.every(Number.isFinite));
  }
  const {normal,skinIndex,skinWeight}=a;
  assert.ok(skinIndex.array.every(j=>j<mesh.skeleton.bones.length));
  const w=skinWeight.array;
  assert.ok(w.every(s=>s>=0&&s<=1));
  for(let i=0;i<w.length;i+=4){
    assert.ok(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<1e-5,'skin weights on '+id);
  }
  assert.ok(normal.array.some(v=>v>.5));
  assert.ok(mesh.skeleton.getBoneByName('head'));
  return g.index.count;
}

test('all Blender characters retain valid indexed geometry and weights in moving poses',t=>{
  for(const id of [...infected,...bosses,...crew]){
    assert.ok(sculptNames.includes(id),'missing '+id);
    const slot=crew.indexOf(id);
    const a=bosses.includes(id)?createWarden(id):slot>=0?createActor('player',slot):createActor(id);
    t.after(()=>a.dispose());
    const [mesh]=a.root.children;
    const count=skin(mesh,id);
    const v=new Vector3();
    for(const climb of [0,.36,.89]){
      a.update(.025,1+climb,2.9,.22,0,0,0,climb);
      a.root.updateMatrixWorld();
      mesh.skeleton.update();
      assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite));
      for(let i=0;i<mesh.geometry.attributes.position.count;i+=97){
        mesh.getVertexPosition(i,v);
        assert.ok(v.length()<7,id+' vertex out of bounds');
      }
    }
    if(infected.includes(id)){
      const near=mesh.geometry;
      a.setFar(true);
      assert.ok(skin(mesh,id)<count*.7,'crowd geometry should cost less');
      a.setFar(false);assert.equal(mesh.geometry,near);
    }
  }
});
test('crowds share immutable templates and retain independent poses',t=>{
  const a=createActor('walker',2),b=createActor('walker',6);
  t.after(()=>{a.dispose();b.dispose()});
  const [p]=a.root.children,[q]=b.root.children;
  assert.equal(p.geometry,q.geometry);
  assert.notEqual(p.skeleton,q.skeleton);
  a.setFar(true);assert.notEqual(p.geometry,q.geometry);
  b.setFar(true);assert.equal(p.geometry,q.geometry);
});
