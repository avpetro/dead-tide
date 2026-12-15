import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';

const modules=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hook=registerHooks({
  resolve(id,ctx,next){return Object.hasOwn(modules,id)?{url:'game:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('game:')?{shortCircuit:true,format:'module',source:modules[url.slice(5)]}:next(url,ctx)}
});
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {Scene,Vector3,Matrix4,DirectionalLight,SpotLight,WebGLRenderTarget,Raycaster}=await import('three');
const {arenaFor}=await import('tide/shared.js');
const {buildStations}=await import('tide/stations.js');
const {createImpacts}=await import('tide/impact-marks.js');
const {buildEffects}=await import('tide/effects.js');
const {releaseShadows,watchGraphics}=await import('tide/render.js');
hook.deregister();

test('drawbridge marks follow the timber on both sides through a knock and a breach',()=>{
  const scene=new Scene(),a=arenaFor('fortress');
  const stations=buildStations(scene,a.blocks,a.stations,a.alarm);
  const fx=createImpacts(),marks=fx.root.children[0];
  const state={age:0,bars:[100,100,100,100],drawbridges:a.bars.map(()=>({tier:1}))};
  const tick=()=>{
    state.age+=.025;
    stations(state.age,.025,state);
    fx.update(.025,a,state,stations.decks);
    scene.updateMatrixWorld();
  };
  const points=[];
  for(const [j,b] of a.bars.entries())for(const side of [-1,1]){
    const d=side*Math.min(b.w,b.d)/2;
    const point=[b.x+b.dx*d+.36*b.dz,b.h*10.5/15,b.z+b.dz*d-.36*b.dx];
    fx.confirm({surface:true,point},b);
    points.push({deck:stations.decks[j],side});
  }
  const matrix=new Matrix4(),ray=new Raycaster();
  function check(){
    assert.equal(marks.count,8);
    for(const [i,q] of points.entries()){
      marks.getMatrixAt(i,matrix);
      const pos=new Vector3().setFromMatrixPosition(matrix);
      const local=q.deck.worldToLocal(pos.clone());
      if(!q.local)q.local=local;
      assert.ok(q.local.distanceTo(local)<.00001);
      // Cast back toward the actual mesh to catch buried or floating marks.
      const inward=new Vector3(0,0,-1).transformDirection(matrix);
      ray.set(pos,inward);
      const [hit]=ray.intersectObject(q.deck.getObjectByName('Timber'));
      assert.ok(hit&&Math.abs(hit.distance-.005)<.00001);
      assert.ok(hit.face.normal.y*q.side<0);
    }
  }
  tick();check();
  state.bars.fill(10);
  tick();check();
  for(const b of state.drawbridges)b.fall=.68;
  tick();check();
  state.bars.fill(0);state.drawbridges=[];
  tick();assert.equal(marks.count,0);
  state.bars.fill(100);tick();assert.equal(marks.count,0);
});

test('endless beacon replacements reuse HUD slots and meshes',()=>{
  const scene=new Scene(),fx=buildEffects(scene),used=new Set();
  for(let i=0;i<300;i++){
    const lures=Array.from({length:4},(_,j)=>({id:i*4+j,x:j,floor:0,z:i,life:8}));
    const keys=new Set();
    fx.update(i,{lures},.025,key=>{keys.add(key);used.add(key)});
    assert.equal(keys.size,4);
    fx.update(i+.025,{},.025);
  }
  assert.equal(used.size,4);
  assert.equal(scene.children.filter(q=>q.visible).length,0);
});

test('changing maps releases dormant light buffers and leaves them ready to rebake',()=>{
  const scene=new Scene(),sun=new DirectionalLight(),torch=new SpotLight();
  scene.add(sun,torch);
  const lights=[sun,torch];
  let released=0;
  for(let i=1;i<=6;i++){
    for(const light of lights){
      const shadow=light.shadow;
      shadow.needsUpdate=false;
      shadow.map=new WebGLRenderTarget(4096,4096);
      shadow.map.addEventListener('dispose',()=>released++);
    }
    releaseShadows(scene);releaseShadows(scene);
    assert.equal(released,i*2);
    for(const light of lights){
      assert.equal(light.shadow.map,null);
      assert.equal(light.shadow.needsUpdate,true);
    }
  }
});

test('a temporary graphics loss suspends draws until the renderer is restored and the fallback is ready',()=>{
  const canvas=new EventTarget(),events=[];
  // Three registers its handler when the renderer is created.
  canvas.addEventListener('webglcontextrestored',()=>events.push('renderer'));
  const lost=watchGraphics(canvas,()=>events.push('rebuild'),v=>events.push(v?'lost':'resume'));
  for(let i=0;i<2;i++){
    assert.equal(lost(),false);
    const fault=new Event('webglcontextlost',{cancelable:true});
    canvas.dispatchEvent(fault);
    assert.ok(fault.defaultPrevented,'allow the browser to restore the context');
    canvas.dispatchEvent(new Event('webglcontextlost'));
    assert.ok(lost());
    assert.deepEqual(events,['lost']);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    assert.equal(lost(),false);
    assert.deepEqual(events.splice(0),['lost','renderer','rebuild','resume']);
  }
});
