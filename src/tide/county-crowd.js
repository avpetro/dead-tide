import * as T from 'three';
import {createActor} from 'tide/actors.js';

// Render four headings and eight stride poses from the actual game rigs once.
// At range, a single alpha-tested batch replaces thousands of skinning passes.
// Within interaction distance the normal animated, volumetric rigs take over.
export function horizonCrowd(renderer,scene,capacity){
  const stage=new T.Scene(),camera=new T.OrthographicCamera(-1.2,1.2,1.2,-1.2,.1,12);
  camera.position.set(0,1,4);
  const atlas=new T.WebGLRenderTarget(1024,1024,{minFilter:T.LinearFilter});
  const light=new T.DirectionalLight(0xffdfbc,2.15);light.position.set(-2,5,3);
  stage.add(light,new T.HemisphereLight(0xe0f6ff,0xb9ac92,1.95));
  renderer.setRenderTarget(atlas);
  renderer.setClearColor(0x000000,0);renderer.clear();
  for(let i=0;i<2;i++){
    const actor=createActor(i?'runner':'walker',i);
    actor.setFar(true);stage.add(actor.root);
    for(let f=0;f<8;f++){
      actor.update(.25,f/8,i?4:1.8,0,0,0,0,0,f/8);
      for(let a=0;a<4;a++){
        actor.root.rotation.y=a*Math.PI/2;
        atlas.viewport.set(128*f,128*(a+i*4),128,128);
        renderer.setRenderTarget(atlas);
        renderer.render(stage,camera);
      }
    }
    stage.remove(actor.root);actor.dispose();
  }
  renderer.setRenderTarget(null);renderer.setClearColor(0,1);
  const geom=new T.PlaneGeometry(2.4,2.4),tile=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
  geom.setAttribute('frame',tile);
  const mat=new T.MeshBasicMaterial({map:atlas.texture,alphaTest:.29});
  mat.onBeforeCompile=s=>{
    // Blend neighbouring stride poses, including the last-to-first wrap.
    s.vertexShader='attribute vec3 frame; varying vec2 stride;\n'+s.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n stride=vec2(frame.x<7.?0.125:-0.875,frame.z); vMapUv=(vMapUv+frame.xy)*.125;');
    s.fragmentShader='varying vec2 stride;\n'+s.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor*=mix(texture2D(map,vMapUv),texture2D(map,vMapUv+vec2(stride.x,0.)),stride.y);');
  };
  const mesh=new T.InstancedMesh(geom,mat,capacity),tmp=new T.Object3D();
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  return {
    begin(day){mesh.count=0;mat.color.setScalar(.3+day*.7)},
    add(e,p){
      const phi=Math.atan2(p.x-e.x,p.z-e.z),i=mesh.count++;
      const heading=((Math.round((e.yaw-phi)*2/Math.PI)%4)+4)%4;
      tile.setXYZ(i,Math.floor(e.gait*8)%8,heading+(e.kind==='runner'?4:0),e.gait*8%1);
      tmp.position.set(e.x,e.y+1,e.z);
      tmp.rotation.set(-Math.atan2(p.y-e.y,Math.hypot(p.x-e.x,p.z-e.z)),phi,0,'YXZ');
      tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix);
    },
    finish(){
      mesh.visible=!!mesh.count;
      if(!mesh.count)return;
      for(const a of [tile,mesh.instanceMatrix]){
        a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*mesh.count);a.needsUpdate=true;
      }
    }
  };
}
