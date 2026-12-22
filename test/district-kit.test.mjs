import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';

// Decode the geometry in the portable build. This catches stale or missing
// art, axis flips and scale errors that a placement-data test cannot see.
const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return id in modules?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const {arenas}=await import('tide/shared.js');
const {platformHeight}=await import('tide/roofs.js');
const {districtPlan,installDistrict}=await import('tide/district-kit.js');
const {districtMesh}=await import('tide/sculpt.js');
const T=await import('three');
hook.deregister();

function pieces(a,h){
  const out=[];
  installDistrict({put(g,x,y,z,w,height,d,tint,finish,yaw){
    const transform=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,height,d)).setPosition(x,y,z);
    const bounds=g.boundingBox.clone().applyMatrix4(transform);
    out.push({g,x,y,z,bounds,transform});
  }},a,h);
  return out;
}

test('all surveyed lots use shared, finite, indexed Blender modules',()=>{
  const seen=new Set();
  for(const a of Object.values(arenas))for(const h of a.houses){
    const plan=districtPlan(a,h),parts=pieces(a,h);
    assert.ok(parts.length>0,h.name);
    assert.equal(parts.length,plan.length,h.name);
    for(const [i,{g,transform}] of parts.entries()){
      assert.ok(transform.elements.every(Number.isFinite),h.name);
      assert.strictEqual(g,districtMesh('kit-'+plan[i][0]));
      if(seen.has(g))continue;
      seen.add(g);
      const count=g.attributes.position.count;
      for(const name of ['color','normal','uv','position']){
        const attr=g.attributes[name];
        assert.equal(attr.count,count,g.name);
        assert.ok(attr.array.every(Number.isFinite),g.name);
      }
      assert.ok(g.index.count>0&&g.index.count%3===0&&g.index.array.every(n=>n<count),g.name);
    }
  }
  assert.ok(seen.size>=30);
});

test('facade relief stays out of the clear space inside every playable door and upper window',()=>{
  for(const a of Object.values(arenas))for(const h of a.houses){
    const parts=pieces(a,h);
    for(const q of [...h.doors,...h.windows]){
      const floor=q.floor||0,win=h.windows.includes(q);
      const clearance=new T.Box3().setFromCenterAndSize(
        new T.Vector3(q.x,floor+(win?2.03:1.6),q.z),
        new T.Vector3(q.dx?.78:q.width-.21,win?2.21:2.91,q.dz?.78:q.width-.21));
      for(const {g,bounds} of parts){
        assert.ok(!bounds.intersectsBox(clearance),h.name+' / '+g.name+' / '+q.x+','+q.z);
      }
    }
  }
});

test('the rendered roofs follow the movement and climbing survey',()=>{
  const ray=new T.Raycaster(),mat=new T.MeshBasicMaterial();
  for(const a of Object.values(arenas))for(const h of a.houses){
    const parts=pieces(a,h);
    for(const b of a.roofs[h.index].cover.filter(p=>p.kind==='equipment')){
      const p=parts.find(t=>t.x===b.x&&t.z===b.z&&t.y===b.bottom);
      assert.ok(p,h.name);
      const box=p.bounds;
      assert.ok(Math.abs(box.min.y-b.bottom)<.12,p.g.name);
      assert.ok(Math.abs(box.max.y-b.bottom-b.h)<.17,p.g.name);
      if(!b.slope)continue;
      const mesh=new T.Mesh(p.g,mat);
      mesh.matrixWorld.copy(p.transform);
      for(const ratio of [-.43,-.23,.03,.28,.41]){
        const x=b.x+(b.slope==='x'?ratio*b.w:0),z=b.z+(b.slope==='z'?ratio*b.d:0);
        ray.set(new T.Vector3(x,20,z),new T.Vector3(0,-1,0));
        const hit=ray.intersectObject(mesh,false)[0];
        assert.ok(hit&&Math.abs(hit.point.y-platformHeight(b,{x,z}))<.14,h.name+' / '+ratio);
      }
    }
  }
  mat.dispose();
});

test('distinct facade silhouettes fit their solid bays and leave the climb path clear',()=>{
  const identities=new Set(),pediments=new Set();
  for(const arena of Object.values(arenas))for(const h of arena.houses){
    const details=pieces(arena,h).filter(({g})=>/^kit-(bay|gable)-/.test(g.userData.sculpt));
    const windows=details.filter(({g})=>g.userData.sculpt.startsWith('kit-bay-'));
    assert.ok(windows.length>=2,h.name);
    const motifs=new Set(windows.map(q=>q.g.userData.sculpt));
    assert.equal(motifs.size,['aquarium','mesa','abbey'].includes(arena.id)?2:1,h.name);
    const identity=[...motifs].sort().join('/');
    assert.ok(!identities.has(identity),h.name+' repeats '+identity);
    identities.add(identity);
    const gables=details.filter(({g})=>g.userData.sculpt.startsWith('kit-gable-'));
    if(arena.id==='ashfield'){
      assert.equal(gables.length,1,h.name);
      assert.ok(!pediments.has(gables[0].g),h.name);
      pediments.add(gables[0].g);
    }
    for(const l of arena.roofs[h.index].access){
      // Reserve the width between both rails plus clearance for the
      // player's hands, from the first rung to the roof landing.
      const shaft=new T.Box3().setFromCenterAndSize(
        new T.Vector3(l.x,4.5,l.z),new T.Vector3(l.dx?.94:1.22,9,l.dz?.94:1.22));
      for(const {bounds,g} of details){
        assert.ok(!bounds.intersectsBox(shaft),h.name+' blocks a ladder with '+g.name);
      }
    }
  }
  assert.equal(identities.size,43);
});
