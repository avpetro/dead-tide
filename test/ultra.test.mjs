import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {createCameraPass} from '../src/tide/camera.js';

// Test the render graph using the shipped Three objects. Stage capture does
// not depend on a GPU, a browser context or a desktop display.
const files=JSON.parse(readFileSync('public/index.html','utf8').match(/const modules=(.+);/)[1]);
const hooks=registerHooks({
  resolve(id,ctx,next){return id in files?{url:'post:'+id,shortCircuit:true}:next(id,ctx)},
  load(url,ctx,next){return url.startsWith('post:')?{shortCircuit:true,format:'module',source:files[url.slice(5)]}:next(url,ctx)}
});
const T=await import('three');
hooks.deregister();

function harness(){
  const canvas={width:1031,height:689},calls=[];
  const renderer={
    domElement:canvas,extensions:{has:id=>id==='EXT_color_buffer_float'},
    setRenderTarget(target){this.target=target},
    render(scene){
      const pass=scene.children[0].material;
      calls.push({target:this.target,uniforms:pass.uniforms,shader:pass.fragmentShader});
    }
  };
  const camera=new T.PerspectiveCamera(74,canvas.width/canvas.height,.05,211);
  const pass=createCameraPass(T,renderer);
  function draw(mode,steady=false){
    calls.length=0;
    pass.begin(mode>=2,true,mode===3);
    const frame=renderer.target;
    if(mode>=2)pass.shadeWorld(camera);
    assert.equal(renderer.target,frame,'gear must resume on the original world target');
    pass.end(1/60,.065,.86,steady,2,.8,-.3);
    assert.equal(renderer.target,null,'final colour goes to the canvas');
    return {frame,calls:calls.slice(),display:calls.at(-1).uniforms};
  }
  return {draw,pass,canvas,camera};
}

test('Ultra reconstructs contact light at half size and resolves against scene depth before gear',()=>{
  const {draw,camera}=harness();
  const {frame,calls,display}=draw(3,true);
  assert.equal(calls.length,5);
  const [gather,resolve]=calls;
  assert.deepEqual([gather.target.width,gather.target.height],[516,345]);
  assert.deepEqual([resolve.target.width,resolve.target.height],[1031,689]);
  assert.equal(gather.target.texture.type,T.HalfFloatType);
  assert.equal(resolve.target.texture.type,T.UnsignedByteType);
  assert.equal(gather.uniforms.image.value,frame.texture);
  assert.ok(frame.depthTexture?.isDepthTexture);
  assert.equal(gather.uniforms.zMap.value,frame.depthTexture);
  assert.equal(resolve.uniforms.zMap.value,frame.depthTexture);
  assert.equal(resolve.uniforms.nearby.value,gather.target.texture);
  assert.equal(display.corners.value,resolve.target.texture);
  assert.equal(display.maskZ.value,frame.depthTexture);
  assert.deepEqual(gather.uniforms.nf.value.toArray(),[camera.near,camera.far]);
  assert.equal(gather.uniforms.project.value.y,camera.projectionMatrix.elements[5]/2);
  assert.equal(display.look.value,.86);assert.equal(display.curve.value,.065);
  assert.equal(display.seed.value,0);assert.equal(display.drift.value.length(),0);
  assert.match(calls.at(-1).shader,/#define TIDE_ULTRA/);
});

test('switching graphics quality reclaims costly targets and keeps the other tiers unchanged',()=>{
  const {draw,pass,canvas}=harness();
  const {frame,calls}=draw(3);
  const [gather,resolve]=calls.map(c=>c.target);
  pass.reset();
  assert.equal(resolve.width,canvas.width,'cutting to a new teammate keeps the buffers');
  assert.equal(draw(3).calls[0].target,gather);
  const high=draw(2);
  assert.equal(high.calls.length,4);
  assert.equal(high.calls[0].target.texture.format,T.RedFormat);
  assert.equal(high.display.corners.value,high.calls[0].target.texture);
  assert.doesNotMatch(high.calls.at(-1).shader,/#define TIDE_ULTRA/);
  assert.equal(gather.width,1);assert.equal(resolve.width,1);
  const adaptive=draw(1);
  assert.equal(adaptive.calls.length,3);
  assert.equal(adaptive.display.detail.value,false);
  assert.equal(frame.depthTexture,null);
  Object.assign(canvas,{width:900,height:602});
  const upgraded=draw(3);
  assert.equal(upgraded.frame,frame);
  assert.deepEqual([gather.width,gather.height],[450,301]);
  assert.deepEqual([resolve.width,resolve.height],[900,602]);
  pass.reset(true);
  for(const t of [frame,gather,resolve])assert.equal(t.width*t.height,1);
});
