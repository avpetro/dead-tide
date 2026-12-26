// Trace parallel rays through the slope of a periodic height field onto
// a shallow bed. Accumulation produces the bright folds where rays cross.
// A single linear tile is shared by the basins, river and fountains.
import * as T from 'three';
import {seed,TAU} from 'tide/scenery.js';

let caustic;
export function focusMap(){
  if(caustic)return caustic;
  const n=256,rays=4*n,random=seed(84294);
  const dx=new Float32Array(rays*rays),dz=new Float32Array(rays*rays);
  const wave=Float32Array.from({length:rays},(_,i)=>Math.sin(i*TAU/rays));
  for(let k=0;k<14;k++){
    const angle=random()*TAU,freq=3+random()*7;
    const u=Math.round(freq*Math.cos(angle)),v=Math.round(freq*Math.sin(angle));
    const shift=random()*rays|0,gain=17/(u*u+v*v);
    for(let z=0,i=0;z<rays;z++)for(let x=0;x<rays;x++,i++){
      const s=gain*wave[(u*x+v*z+shift)&(rays-1)];
      dx[i]+=u*s;dz[i]+=v*s;
    }
  }
  const flux=new Float32Array(n*n),at=(x,z)=>(x&255)+((z&255)<<8);
  for(let z=0,i=0;z<rays;z++)for(let x=0;x<rays;x++,i++){
    const px=x*.25+dx[i],pz=z*.25+dz[i],a=Math.floor(px),b=Math.floor(pz);
    const u=px-a,v=pz-b;
    flux[at(a,b)]+=(1-u)*(1-v);flux[at(a+1,b)]+=u*(1-v);
    flux[at(a,b+1)]+=(1-u)*v;flux[at(a+1,b+1)]+=u*v;
  }
  caustic=new T.DataTexture(Uint8Array.from(flux,x=>Math.min(255,x*3.4)),n,n,T.RedFormat);
  caustic.wrapS=caustic.wrapT=T.RepeatWrapping;
  caustic.magFilter=T.LinearFilter;caustic.minFilter=T.LinearMipmapLinearFilter;
  caustic.generateMipmaps=true;caustic.needsUpdate=true;
  return caustic;
}

export const causticGLSL=`
uniform sampler2D caustics;
float focusLight(vec2 bed,float time){
  vec2 q=bed*.324;
  vec2 warp=.021*sin(q.yx*11.+time*vec2(1.6,-1.25));
  float a=texture2D(caustics,q+warp+time*vec2(.025,.009)).r;
  float b=texture2D(caustics,mat2(.72,-.96,.96,.72)*q-warp+time*vec2(.014,-.031)).r;
  return max(0.,a+b+1.8*a*b-.36);
}`;

// Keep the bottom and surface separate. The ripples in the reflected view
// move over the stone, while the caustics remain attached to the stone.
export function fountainMaterials(materials,clock,y){
  const spray=materials.plain('spray',.17,.06);
  spray.transparent=true;spray.opacity=.65;spray.depthWrite=false;
  spray.emissive.setHex(0x6598b0);spray.emissiveIntensity=.58;
  // A shallow, translucent jet with a brighter film at grazing angles.
  spray.onBeforeCompile=s=>{
    s.uniforms.streamTime=clock;
    s.fragmentShader='uniform float streamTime;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 streamPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
      float bead=.5+.5*sin(streamPoint.y*39.+streamTime*12.);
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      outgoingLight+=vec3(.69,.91,1.)*(.12*bead+edge*.76);
      diffuseColor.a*=.68+.17*bead+.33*edge;
      #include <opaque_fragment>
    `);
  };
  const pond=materials.plain('pond',.13,.12);
  pond.userData.waterLevel=y;pond.transparent=true;pond.depthWrite=false;
  const bed=materials.all.poolTile=materials.all.marble.clone();
  bed.customProgramCacheKey=()=>'pool-stone';
  bed.onBeforeCompile=s=>{
    s.uniforms.caustics={value:focusMap()};s.uniforms.poolClock=clock;
    s.fragmentShader=causticGLSL+'\nuniform float poolClock;\n'+
      s.fragmentShader.replace('#include <opaque_fragment>',`
        float projected=focusLight(posSite.xz,poolClock);
        outgoingLight*=.78+.94*projected;
        outgoingLight+=vec3(.036,.17,.15)*projected;
        #include <opaque_fragment>
      `);
  };
}
