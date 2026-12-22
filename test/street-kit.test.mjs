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
const {mapLife}=await import('tide/map-life.js');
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
    const ground={aquarium:'tile',mesa:'apron',abbey:'procession'}[a.id];
    if(ground){
      // Their floors are drawn by their own art modules. Street furniture
      // must not cover the moving water, cables or nave mosaics.
      assert.ok(a.strips.some(s=>s.detail===ground));
      assert.equal(tiles,0,a.id);
    }else assert.ok(tiles>10,a.id+' has usable street frontage');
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

test('street markings stay outside stairs and rooms, fireflies stay over the marsh',t=>{
  // Record floor rectangles before batching. Keep the actual district assets
  // and water shader inputs, with a stand-in for offscreen texture painting.
  const brush=new Proxy({},{get:()=>()=>brush});
  globalThis.document={createElement:()=>({getContext:()=>brush})};
  globalThis.window={art:{}};
  t.after(()=>{delete globalThis.document;delete globalThis.window});
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
  for(const id of ['town','blackwater','pier']){
    const a=arenas[id],scene=new T.Scene();
    const keep=[...a.ramps,a.hall,...a.houses.flatMap(h=>[h,...h.wings])];
    let floor=true,marks=0;
    const k=new Proxy({
      at(x,y,z,angle,fn){fn()},
      position(x,y,z){return {x,y,z}},
      flush(){floor=false},
      plane(x,y,z,w,d){
        if(!floor||y<=0)return;
        for(const b of keep){
          const overlap=x-w/2<b.x1-.001&&x+w/2>b.x0+.001&&z-d/2<b.z1-.001&&z+d/2>b.z0+.001;
          assert.ok(!overlap,id+' / road markings overlap '+(b.name||'ramp'));
        }
        marks++;
      }
    },{get:(o,name)=>o[name]??(()=>{})});
    mapLife({scene,a,k,light:{sky:{},lamp(){}},materials:{plain:()=>new T.MeshStandardMaterial()}});
    assert.ok(marks>0,id);
    if(id==='blackwater'){
      const p=scene.getObjectByName('Fireflies').geometry.attributes.position;
      const pools=a.props.filter(b=>b.detail==='basin');
      assert.ok(p.count>0);
      for(let i=0;i<p.count;i++)assert.ok(pools.some(b=>
        Math.abs(b.x-p.getX(i))+.69<b.w/2&&Math.abs(b.z-p.getZ(i))+.45<b.d/2));
    }
  }
});
