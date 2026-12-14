import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,context,next){
    const file=id==='three'||id==='three-core'?'vendor/'+id+'.js':id.startsWith('tide/')?'src/'+id:null;
    return file?{url:new URL('../'+file,import.meta.url).href,shortCircuit:true}:next(id,context);
  }
});
const {moatDepth}=await import('tide/moat.js');
const {makeSwimFX}=await import('tide/swim-fx.js');
const {Scene,Group,PerspectiveCamera}=await import('three');
hooks.deregister();

function pool(count=1){
  const scene=new Scene(),fx=makeSwimFX(scene),mesh=scene.children[0],cam=new PerspectiveCamera();
  cam.position.set(0,3,13);cam.updateMatrixWorld();
  const actors=new Map(),enemies=[];
  for(let i=0;i<count;i++){
    const root=new Group();
    root.position.set(i%16-7.5+(i%16<8?-3:3),0,20+Math.floor(i/16)*.35);
    actors.set(i,{root});
    enemies.push({id:i,kind:i===5?'warden':'walker',swim:1,gait:.4,speed:3});
  }
  const state={map:'fortress',age:0,enemies};
  const draw=(delta=.025,quality=2,motion=1)=>{
    state.age+=delta;
    fx.update(delta,state,actors,cam,quality,motion);
    return mesh.geometry.drawRange.count;
  };
  const high=()=>{
    const g=mesh.geometry;
    let y=0;
    for(let i=0;i<g.drawRange.count;i++)y=Math.max(y,g.attributes.position.getY(g.index.getX(i)));
    return y;
  };
  return {actors,enemies,scene,state,mesh,fx,draw,high};
}

test('Ripples stay in the water, freeze on pause and expire when the swimmer leaves',()=>{
  const {actors,enemies,scene,mesh,state,fx,draw,high}=pool();
  const root=actors.get(0).root,e=enemies[0];
  root.position.x=0;assert.equal(draw(),0,'no foam on the deck');
  root.position.x=7;root.visible=false;assert.equal(draw(),0,'invisible actors cost no ribbons');
  root.visible=true;assert.ok(draw()>0);
  e.gait=.51;draw();draw(.14);
  assert.ok(high()>.1,'a palm entry throws drops above the bow wave');
  const {position}=mesh.geometry.attributes,version=position.version;
  state.paused=true;draw(0);
  assert.equal(position.version,version);
  state.paused=false;e.swim=0;
  assert.ok(draw(.12)>0,'a ripple persists briefly after the strike');
  assert.equal(draw(.8),0);
  e.swim=1;assert.ok(draw()>0);
  state.map='town';assert.equal(draw(),0);
  fx.dispose();assert.equal(scene.children.length,0);
});

test('A full horde shares one bounded dynamic mesh. Low quality and reduced motion omit spray',()=>{
  const {actors,enemies,scene,mesh,fx,draw,high}=pool(64);
  const geometry=mesh.geometry,index=geometry.index;
  for(let i=0;i<80;i++){
    for(const e of enemies){
      e.gait=(e.gait+.065)%1;
      actors.get(e.id).root.position.z+=.025;
    }
    const drawn=draw();
    assert.ok(drawn>0&&drawn<=index.count);
  }
  assert.equal(scene.children.length,1);assert.equal(mesh.geometry,geometry);
  assert.equal(geometry.index,index);assert.equal(mesh.material.forceSinglePass,true);
  assert.equal(mesh.material.depthWrite,false);
  const {position,color}=geometry.attributes;
  for(let i=0;i<geometry.drawRange.count;i++){
    const id=index.getX(i);
    assert.ok(id<position.count&&[position.getX(id),position.getY(id),position.getZ(id),color.getW(id)].every(Number.isFinite));
  }
  assert.ok(high()>.1);
  draw(.025,0);assert.ok(high()<.1);
  draw(.025,3,0);assert.ok(high()<.1);
  fx.reset();assert.ok(!mesh.visible);assert.equal(geometry.drawRange.count,0);
});

test('Entering inches of water produces a single splash even with a gradual shoreline',()=>{
  const {actors,enemies,draw,high}=pool();
  const root=actors.get(0).root,e=enemies[0];
  root.position.x=7;root.rotation.y=Math.PI;
  for(let i=0;i<36;i++){
    root.position.z=24.8-.042*i;
    e.swim=moatDepth(root.position.x,root.position.z);
    draw(.02);
  }
  assert.ok(high()>.1,'entry wake has airborne spray before the first stroke');
  draw(.77);assert.ok(high()<.1);
});
