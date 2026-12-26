import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

const hooks=registerHooks({
  resolve(id,ctx,next){
    const file=id.startsWith('tide/')?'../src/'+id:
      id==='three'||id==='three-core'?'../vendor/'+id+'.js':null;
    return file?{url:new URL(file,import.meta.url).href,shortCircuit:true}:next(id,ctx);
  }
});
const T=await import('three');
const {mirrorView,waterMirror}=await import('tide/reflections.js');
const {focusMap}=await import('tide/caustics.js');
hooks.deregister();

test('reflected camera clips the underside of a pool and projects its rim at the right height',()=>{
  const cam=new T.PerspectiveCamera(62,1.61,.052,290);
  const view=mirrorView();
  for(const y of [-.065,.006,.561]){
    cam.position.set(3,2.47,5);
    cam.lookAt(1,y,0);cam.rotateZ(.12);
    const main=cam.quaternion.clone();
    assert.equal(view.update(cam,y),true);
    assert.ok(cam.quaternion.equals(main));
    assert.ok(Math.abs(view.camera.position.y-(2*y-cam.position.y))<1e-9);
    const sample=height=>new T.Vector3(1,height,0).project(view.camera);
    const visible=sample(y+.1);
    assert.ok(visible.z>-1&&visible.z<1);
    assert.ok(sample(y-.1).z<-1);
    const matrix=new T.Matrix4().multiplyMatrices(view.camera.projectionMatrix,view.camera.projectionMatrixInverse);
    matrix.elements.forEach((v,i)=>assert.ok(Math.abs(v-(i%5===0?1:0))<1e-6));
    // Reflection of a post in the clipped view must coincide with the
    // same point on the water plane when sampling the texture.
    const obj=new T.Vector3(.44,1.37,0),eye=view.camera.position;
    const hit=eye.clone().lerp(obj,(y-eye.y)/(obj.y-eye.y)).applyMatrix4(view.projection);
    obj.project(view.camera);
    assert.ok(Math.hypot(obj.x-hit.x,obj.y-hit.y)<1e-6);
  }
});

function harness(){
  const scene=new T.Scene(),ice=new T.MeshStandardMaterial(),sky=new T.Object3D();
  sky.position.set(1,1,1);
  const cam=new T.PerspectiveCamera(65,16/9,.052,290);
  cam.position.set(0,2,5);cam.lookAt(0,0,0);
  const arena={id:'evergreen',strips:[{detail:'ice',x0:-2,x1:2,z0:-2,z1:2}]};
  const detail={value:3};
  const mirror=waterMirror(scene,arena,{all:{ice}},{value:0},sky,detail);
  const shader={fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
  ice.onBeforeCompile(shader);
  const u=shader.uniforms;
  const old={},targets=[];
  const renderer={
    extensions:{has:()=>true},target:old,
    setRenderTarget(t){this.target=t},getRenderTarget(){return this.target},
    clear(){},
    render(s,c){
      assert.equal(s,scene);assert.equal(ice.visible,false);
      assert.equal(u.wetFrame.value,null);
      assert.equal(detail.value,0);
      assert.deepEqual(sky.position,c.position);
      targets.push(this.target);
    }
  };
  return {cam,renderer,targets,old,sky,ice,detail,u,...mirror};
}

test('planar reflections skip low modes, unsupported GPUs, submerged views and offscreen ice',()=>{
  const {cam,renderer,targets,reflect}=harness();
  for(const mode of [0,1])reflect(renderer,cam,mode);
  cam.lookAt(0,2,10);reflect(renderer,cam,3);
  cam.position.y=-1;cam.lookAt(0,0,0);reflect(renderer,cam,3);
  cam.position.y=2;cam.lookAt(0,0,0);
  renderer.extensions.has=()=>false;reflect(renderer,cam,2);
  assert.equal(targets.length,0);
});

test('mirror shares one linear target per active map and retires it on quality changes or map exit',()=>{
  const {cam,renderer,targets,old,reflect,releaseMirror,u,sky,ice,detail}=harness();
  reflect(renderer,cam,3);
  assert.equal(targets.length,1);
  const [t]=targets;
  assert.equal(t.texture.type,T.HalfFloatType);
  assert.equal(t.width,768);
  assert.equal(t.texture,u.wetFrame.value);
  assert.equal(u.captureReady.value,1);
  assert.equal(detail.value,3);
  assert.equal(ice.visible,true);
  assert.equal(renderer.target,old);
  assert.deepEqual(sky.position.toArray(),[1,1,1]);
  let count=0;t.addEventListener('dispose',()=>count++);
  reflect(renderer,cam,1);
  assert.equal(u.captureReady.value,0);
  assert.equal(u.wetFrame.value,null);
  assert.equal(count,1);
  reflect(renderer,cam,2);
  assert.equal(targets[1].width,512);
  assert.notEqual(targets[1],t);
  targets[1].addEventListener('dispose',()=>count++);
  releaseMirror();releaseMirror();
  assert.equal(count,2);
});

test('a failed mirror draw restores scene visibility, sky, quality and the prior render target',()=>{
  const {cam,renderer,old,reflect,u,sky,ice,detail}=harness();
  renderer.render=()=>{throw new Error('lost context')};
  assert.throws(()=>reflect(renderer,cam,3),/lost context/);
  assert.equal(u.captureReady.value,0);
  assert.equal(ice.visible,true);
  assert.equal(detail.value,3);
  assert.equal(renderer.target,old);
  assert.deepEqual(sky.position.toArray(),[1,1,1]);
});

test('caustic tile concentrates energy into narrow peaks without brightening the entire bed',()=>{
  const t=focusMap();
  assert.equal(t,focusMap());
  assert.equal(t.wrapS,T.RepeatWrapping);assert.equal(t.wrapT,T.RepeatWrapping);
  assert.ok(t.generateMipmaps);
  const {data}=t.image;
  const avg=data.reduce((sum,x)=>sum+x,0)/data.length;
  assert.ok(avg>45&&avg<55);
  const peaks=data.filter(x=>x>160).length;
  assert.ok(peaks>200&&peaks<data.length*.15);
});
