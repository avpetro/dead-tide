// One mirrored camera, shared by all visible pools at the same height.
import * as T from 'three';
import {paper,seed,TAU} from 'tide/scenery.js';

// The pool mask is in street coordinates so a reflection stays put while
// moving and can line up with the wheels, gutter and slope of an intersection.
function rainPools(strips){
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
    // Follow the authored kerbs, including the offset roads east of the
    // junction. A few wider hollows cut across the wheel tracks.
    for(const b of strips)if(b.detail==='road'){
      const across=b.w>b.d,len=Math.max(b.w,b.d),wide=Math.min(b.w,b.d);
      for(let i=0;i<len*.58;i++){
        const u=(rand()-.5)*len,side=i%2?1:-1;
        const v=side*(i%4<2?wide*.5-.78-rand()*.39:rand()*wide*.32);
        const x=b.x+(across?u:v),z=b.z+(across?v:u);
        pool(x,z,.38+rand()*.83,.67+rand()*2.92,(across?TAU*.25:0)+rand()*.39-.2);
      }
    }
  });
  mask.colorSpace=T.NoColorSpace;mask.flipY=false;
  return mask;
}

const sampling=`
#define TIDE_MIRROR
uniform sampler2D wetFrame;
uniform mat4 poolMatrix;
uniform float captureReady;
vec3 mirrorAt(vec3 pointWorld,vec2 ripple,vec3 fallback,float blur){
  if(captureReady<.001)return fallback;
  vec4 hit=poolMatrix*vec4(pointWorld,1.);
  if(hit.w<=.0)return fallback;
  vec2 uv=.5+.5*hit.xy/hit.w+ripple;
  float border=min(min(uv.x,uv.y),1.-max(uv.x,uv.y));
  float weight=captureReady*smoothstep(.0,.055,border);
  vec3 pick=textureLod(wetFrame,uv,blur).rgb;
  return mix(fallback,min(pick,vec3(5.)),weight);
}`;

const puddles=`
if(abs(posSite.y)<.081&&wN.y>.64){
  float standing=texture2D(rainMask,posSite.xz*(7./768.)+.5).r;
  float glass=smoothstep(.31,.72,standing+.37*(grit.x-.5)+.55*(damp.x-.51));
  vec3 wet=outgoingLight*vec3(.51,.57,.63);
  float view=pow(1.-clamp(toEye.y,0.,1.),3.);
  vec3 pool=mirrorAt(posSite,(grit-.5)*.022,wet+vec3(.095,.113,.147),1.6-glass);
  outgoingLight=mix(outgoingLight,mix(wet,pool,.13+.54*view),glass);
}`;
const frozen=`
  float frost=smoothstep(.27,.73,grit.r+.2*(damp.x-.5));
  vec3 reflectedIce=mirrorAt(posSite,wN.xz*.021,outgoingLight,.54+1.63*frost);
  outgoingLight=mix(outgoingLight,reflectedIce,(.27+.48*sheen)*(1.-.75*frost));
`;
const basin=`
  vec2 waves=sin(posSite.zx*vec2(17.,21.)+poolClock*vec2(2.7,-2.55));
  waves+=.58*sin(posSite.xz*13.+poolClock*2.4);
  float grazing=pow(1.-clamp(toEye.y,0.,1.),3.);
  vec3 reflectedPool=mirrorAt(posSite,waves*.006,outgoingLight,.38);
  outgoingLight=mix(outgoingLight,reflectedPool,.42+.52*grazing);
  diffuseColor.a=.46+.47*grazing;
`;

// Project the water plane onto the near face of the clip volume. Geometry
// under the water, including the underside of the street, cannot occlude
// buildings in the reflection. X/Y projection stays unchanged.
export function mirrorView(){
  const camera=new T.PerspectiveCamera(),plane=new T.Plane();
  const aim=new T.Vector3(),point=new T.Vector3(),clip=new T.Vector4(),corner=new T.Vector4();
  const projection=new T.Matrix4();
  function update(main,y){
    main.updateMatrixWorld();
    camera.position.setFromMatrixPosition(main.matrixWorld);
    camera.position.y=2*y-camera.position.y;
    main.getWorldDirection(aim);aim.y*=-1;
    camera.up.setFromMatrixColumn(main.matrixWorld,1);camera.up.y*=-1;
    camera.lookAt(point.copy(camera.position).add(aim));
    camera.near=main.near;camera.far=main.far;
    camera.updateMatrixWorld();
    const p=camera.projectionMatrix.copy(main.projectionMatrix);
    projection.multiplyMatrices(p,camera.matrixWorldInverse);
    plane.setComponents(0,1,0,-y-.003).applyMatrix4(camera.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(main.projectionMatrixInverse);
    const far=clip.dot(corner);
    if(far<.0001)return false;
    clip.multiplyScalar(2/far);
    const e=p.elements;
    e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w;
    camera.projectionMatrixInverse.copy(p).invert();
    return true;
  }
  return {camera,projection,update};
}

export function waterMirror(scene,arena,materials,clock,sky,detail){
  const all=materials.all;
  const kind={ashfield:'road',fortress:'moat',evergreen:'ice',pier:'water',blackwater:'water'}[arena.id]||'pond';
  const m=all[kind];
  if(!m)return {};
  const y=m.userData.waterLevel??0;
  const view=mirrorView(),ready={value:0},image={value:null};
  const uniforms={poolMatrix:{value:view.projection},captureReady:ready,wetFrame:image,poolClock:clock};
  if(kind==='road')uniforms.rainMask={value:rainPools(arena.strips)};
  const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-mirror-'+kind;
  m.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    Object.assign(s.uniforms,uniforms);
    let source=s.fragmentShader;
    if(kind==='road')source='uniform sampler2D rainMask;\n'+source;
    if(kind==='pond')source='uniform float poolClock;\n'+source;
    if(kind!=='moat'&&kind!=='water')source=source.replace('#include <opaque_fragment>',
      ({road:puddles,ice:frozen,pond:basin})[kind]+'\n#include <opaque_fragment>');
    s.fragmentShader=sampling+'\n'+source;
  };

  // Small pools should cost nothing when the player faces away.
  const frustum=new T.Frustum(),matrix=new T.Matrix4();
  const bounds=(kind==='pond'?arena.props.filter(b=>b.detail==='fountain'):
    kind==='ice'?arena.strips.filter(b=>b.detail==='ice'):
    kind==='road'?arena.strips.filter(b=>b.detail==='road'):
    arena.id==='blackwater'?[{x0:-53,x1:53,z0:-53,z1:53}]:
    arena.strips.filter(b=>b.detail==='water'))
    .map(b=>new T.Box3(new T.Vector3(b.x0,y-.04,b.z0),new T.Vector3(b.x1,y+.04,b.z1)));
  const range={pond:16,ice:37,road:10,water:38,moat:43}[kind];
  const oldSky=new T.Vector3();
  let target,last=-Infinity;
  const previous=new T.Quaternion();
  function releaseMirror(){
    ready.value=0;image.value=null;target?.dispose();target=null;last=-Infinity;
  }
  function reflect(renderer,cam,mode){
    if(mode<2||!renderer.extensions.has('EXT_color_buffer_float')){
      if(target)releaseMirror();
      return;
    }
    const pos=cam.position;
    if(!m.visible||pos.y<y+.048){ready.value=0;return}
    cam.updateMatrixWorld();
    if(bounds.length){
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      if(!bounds.some(b=>b.distanceToPoint(pos)<range&&frustum.intersectsBox(b))){ready.value=0;return}
    }
    const now=performance.now();
    // Reuse a world-space projection across small mouse movements. A
    // sharp turn or a camera cut refreshes newly visible water immediately.
    if(ready.value&&now-last<(mode===3?47:82)&&Math.abs(previous.dot(cam.quaternion))>.996&&
       Math.abs(view.camera.position.x-pos.x)+Math.abs(view.camera.position.z-pos.z)<1.15)return;
    if(!view.update(cam,y)){ready.value=0;return}
    last=now;previous.copy(cam.quaternion);
    // Fixed budget even when the main view runs at 4K. Preserve aspect
    // ratio across resizes without reallocating on dynamic scale changes.
    const w=mode===3?768:512,h=Math.round(w/clampAspect(cam.aspect));
    target??=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,
      minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
    target.setSize(w,h);
    const old=renderer.getRenderTarget(),quality=detail.value;
    // Do not ray march the whole volume or resample fine aggregate twice.
    detail.value=0;
    ready.value=0;image.value=null;m.visible=false;
    if(sky){oldSky.copy(sky.position);sky.position.copy(view.camera.position)}
    try{
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,view.camera);
      image.value=target.texture;ready.value=1;
    }finally{
      if(sky)sky.position.copy(oldSky);
      detail.value=quality;m.visible=true;renderer.setRenderTarget(old);
    }
  }
  return {reflect,releaseMirror};
}
const clampAspect=a=>Math.min(3,Math.max(1,a));
