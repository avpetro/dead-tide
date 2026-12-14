// Only standing water in Ashfield needs a planar capture on High.
// Adaptive and Fast approximate the same puddles in the surface shader.
import * as T from 'three';
import {paper,seed,TAU} from 'tide/scenery.js';

// The pool mask is in street coordinates so a reflection stays put while
// moving and can line up with the wheels, gutter and slope of an intersection.
function rainPools(){
  const rand=seed(31452);
  const mask=paper(768,768,c=>{
    c.fillStyle='#000';c.fillRect(0,0,768,768);
    c.translate(384,384);c.scale(7,7);
    function pool(x,z,r,d,theta){
      c.save();c.translate(x,z);c.rotate(theta);c.scale(r,d);
      const g=c.createRadialGradient(0,0,0,0,0,1.23);
      g.addColorStop(0,'#fff');g.addColorStop(.66,'#eee');g.addColorStop(1,'#8881');
      c.fillStyle=g;c.beginPath();
      for(let i=0;i<=44;i++){
        const a=i*TAU/44,p=.78+.29*rand()+.11*Math.cos(a*3);
        c.lineTo(Math.cos(a)*p,Math.sin(a)*p);
      }
      c.fill();
      c.restore();
    }
    c.globalCompositeOperation='lighten';
    for(const v of [-1,1])for(let j=0;j<19;j++)pool(v*(4.57+rand()*.51),(rand()-.5)*99,.29+rand()*.69,.57+rand()*4,.13*rand());
    for(const [x,z,w,d,t] of [[1.93,4.37,2.121,.788,-.273],[-1.28,6.62,.933,.473,.283],[-.41,-4.23,2.852,1.24,.26],
      [2.6,-3.72,.81,.436,.18],[-2.32,9.013,3.11,.744,-.155],[3.34,24.59,1.681,.68,-.258],[.09,-32.11,1.48,.746,.043],
      [-2.361,-16.087,1.63,.832,-.336],[1.21,-13.25,1.43,.441,.529],[-1.5,38.2,3.637,.953,-.538]])pool(x,z,w,d,t);
    for(const z of [-19.79,9.12])for(let i=0;i<29;i++)pool((rand()-.5)*96,z+2.31*(i%2?1:-1),rand()*3.47+.4,.97*rand()+.27,rand()*.43-.21);
  });
  mask.colorSpace=T.NoColorSpace;mask.flipY=false;
  return mask;
}

const extra=`
if(abs(posSite.y)<.081&&wN.y>.64){
  vec2 baseHere=posSite.xz;
  float warp=texture2D(stainMap,baseHere*.151).r;
  float grainAt=texture2D(stainMap,baseHere*.78).r;
  float standing=texture2D(rainMask,baseHere*(7./768.)+.5).r;
  float glass=smoothstep(.342,.79,standing*(.84+.47*(grainAt-.52)+.66*(warp-.523)));
  float view=pow(1.-max(0.,toEye.y),2.);
  float bright=.096;
  vec3 blued=outgoingLight*vec3(.414,.461,.469)+vec3(.83,.91,1.)*bright*(.12+view);
  outgoingLight=mix(outgoingLight,blued,glass*.59);
  if(captureReady>.01 && glass>.02){
    vec4 posPool=poolMatrix*vec4(posSite.xyz,1.);
    vec2 uvPool=posPool.xy/posPool.w*.5+.5;
    vec2 rings=vec2(grainAt-.415,warp-.45);
    uvPool+=rings*vec2(.017,.034)*(1.08-.6*glass);
    float distEdge=min(min(uvPool.x,uvPool.y),1.-max(uvPool.x,uvPool.y));
    float mask=step(0.,posPool.w)*smoothstep(0.,.08,distEdge);
    float lod=1.28-1.24*glass+.031*length(cameraPosition-posSite);
    vec3 bounce=textureLod(wetFrame,uvPool,clamp(lod+.27,0.,3.1)).rgb;
    bounce=min(bounce,vec3(3.4));
    float amt=.064+.44*view;
    outgoingLight=mix(outgoingLight,bounce,mask*glass*amt*captureReady);
  }
}
#include <opaque_fragment>`;

export function floorReflections(scene,materials){
  const virtual=new T.PerspectiveCamera(),poolMatrix=new T.Matrix4();
  const ready={value:0},image={value:null},rain=rainPools();
  const receivers=[materials.all.road];
  for(const m of receivers){
    const before=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-damp-ground';
    m.onBeforeCompile=function(s,r){
      before.call(this,s,r);
      s.uniforms.poolMatrix={value:poolMatrix};s.uniforms.rainMask={value:rain};
      s.uniforms.captureReady=ready;s.uniforms.wetFrame=image;
      s.fragmentShader='uniform sampler2D wetFrame,rainMask; uniform float captureReady; uniform mat4 poolMatrix;\n'+
        s.fragmentShader.replace('#include <opaque_fragment>',extra);
    };
  }
  let below,target,frames=0,oldZoom,previousTime=0;
  const paused=scene.children.filter(m=>m.name==='Asphalt / turf');
  const aim=new T.Vector3(),point=new T.Vector3();
  return function reflect(renderer,cam,mode){
    const now=performance.now(),pos=cam.position;
    // No reflection pass while underground, out of sight of the street
    // or in either lower-cost quality mode.
    if(mode<2||pos.y<.16||pos.y>4.05||!renderer.extensions.has('EXT_color_buffer_float')||
       Math.abs(pos.x)>14&&Math.min(Math.abs(pos.z-9.12),Math.abs(pos.z+19.79))>11){
      ready.value=0;frames=0;return;
    }
    if(ready.value&&now-previousTime<207&&(now-previousTime<51||Math.abs(oldZoom-cam.fov)<4&&++frames%4))return;
    previousTime=now;oldZoom=cam.fov;
    target??=new T.WebGLRenderTarget(576,324,{type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
    virtual.position.copy(pos);virtual.position.y*=-1;
    cam.getWorldDirection(aim);aim.y*=-1;
    virtual.up.set(0,1,0).applyQuaternion(cam.quaternion);virtual.up.y*=-1;
    virtual.lookAt(point.copy(virtual.position).add(aim));
    virtual.projectionMatrix.copy(cam.projectionMatrix);virtual.updateMatrixWorld();
    poolMatrix.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    below??=scene.children.find(child=>child.userData.underground);
    const was=below?.visible,old=renderer.getRenderTarget();
    if(below)below.visible=false;
    for(const m of receivers)m.visible=false;
    for(const m of paused)m.visible=false;
    try{
      image.value=null;
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,virtual);
      image.value=target.texture;ready.value=1;
    }finally{
      renderer.setRenderTarget(old);
      for(const m of receivers)m.visible=true;
      for(const m of paused)m.visible=true;
      if(below)below.visible=was;
    }
  };
}
