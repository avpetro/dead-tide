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
const {districtMesh}=await import('tide/sculpt.js');
const {streetLamp,paving}=await import('tide/street-kit.js');
const T=await import('three');
hook.deregister();

test('all street runs leave ramps and building interiors clear in every district',()=>{
  for(const a of Object.values(arenas)){
    const keep=[...a.ramps,...a.houses,...a.houses.flatMap(h=>h.wings),a.hall].filter(Boolean);
    let tiles=0;
    paving({put(g,x,y,z,w,h,d,tint,finish,yaw){
      const m=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,h,d)).setPosition(x,y,z);
      const {min,max}=g.boundingBox.clone().applyMatrix4(m);
      assert.ok([min.x,min.y,min.z,max.x,max.y,max.z].every(Number.isFinite));
      assert.ok(max.y<=.06&&min.y>=-.06,g.name);
      for(const b of keep){
        const overlap=min.x<b.x1-.001&&max.x>b.x0+.001&&min.z<b.z1-.001&&max.z>b.z0+.001;
        assert.ok(!overlap,a.id+' / '+g.name+' overlaps '+(b.name||'ramp'));
      }
      tiles++;
    }},a);
    assert.ok(tiles>10,a.id+' has usable street frontage');
  }
});

test('street lights are anchored at the surveyed foot with their light inside the lens',()=>{
  let count=0;
  for(const a of Object.values(arenas))for(const b of a.props.filter(b=>b.detail==='lamp')){
    let height,lens,emission;
    const k={at(x,y,z,yaw,fn){fn()},put(g,x,y,z,w,h,d,tint,finish){
      const box=g.boundingBox.clone().applyMatrix4(new T.Matrix4().makeScale(w,h,d));
      if(finish==='glow')lens=box;
      else{
        height=box.max.y;
        assert.ok(box.containsPoint(new T.Vector3(0,0,0)),g.name);
      }
    }};
    streetLamp(k,{lamp(x,y,z){emission=new T.Vector3(x,y,z)}},a,b.x,b.z,b.h);
    assert.ok(Math.abs(height-b.h)<.01);
    assert.ok(lens.containsPoint(emission),a.id);
    count++;
  }
  assert.ok(count>=27);
});

test('back lots have painted closed roofs above the eaves and grounded foundations',()=>{
  for(const key of ['house0','house1','house2','row0','row1','row2','office','works','tower']){
    const g=districtMesh('street-'+key);
    assert.ok(g.boundingBox.min.y<=.001&&g.boundingBox.max.y>7,g.name);
    const {position,color}=g.attributes;
    assert.equal(position.count,color.count);
    assert.ok(g.index.array.every(i=>i<position.count));
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial());
    if(key!=='tower'){
      // The sloped roof has to be present across the whole attic. Test from
      // above the eave line to catch inverted caps and open shells.
      const ray=new T.Raycaster();
      for(const x of [-3.5,-1.2,.78,3.5])for(const z of [-3.7,1.1,3.7]){
        ray.set(new T.Vector3(x,36,z),new T.Vector3(0,-1,0));
        assert.ok(ray.intersectObject(mesh,false)[0]?.point.y>4.7,g.name);
      }
    }
    mesh.material.dispose();
  }
});
