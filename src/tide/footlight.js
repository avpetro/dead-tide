// A second, small shadow map for moving figures in the street. Geometry and
// skinning are reused on a private layer. The static 140 m sunlight bake
// stays valid when dozens of people move in different directions.
import * as T from 'three';

const layer=7;
const uniforms=`
uniform highp sampler2D movingDepth;
uniform mat4 movingSpace;
uniform float movingOn;
`;
const shadow=`
if(movingOn>.5){
  vec3 beam=(movingSpace*vec4(posSite,1.)).xyz;
  float fade=1.-smoothstep(.79,.993,max(abs(beam.x),abs(beam.y)));
  if(fade>.001){
    vec3 loc=.5+.5*beam;
    vec2 radius=vec2(.605,.159)/float(textureSize(movingDepth,0).x);
    vec2 crossRadius=vec2(radius.y,-radius.x);
    vec4 depth4=vec4(
      texture2D(movingDepth,loc.xy+radius).x,
      texture2D(movingDepth,loc.xy-radius).x,
      texture2D(movingDepth,loc.xy+crossRadius).x,
      texture2D(movingDepth,loc.xy-crossRadius).x);
    float shade=dot(smoothstep(vec4(.00004),vec4(.001),loc.z-depth4),vec4(.25));
    reflectedLight.directDiffuse*=1.-.86*shade*fade;
    reflectedLight.directSpecular*=1.-.83*shade*fade;
  }
}
`;

export function movingShade(scene,sun){
  const view=new T.OrthographicCamera(-15,15,15,-15,.5,72);
  view.layers.set(layer);
  const matrix=new T.Matrix4(),offset=sun.position.clone().setLength(35);
  const focus=new T.Vector3(),depth={value:null},on={value:0};
  const matte=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  let target;
  function install(s){
    s.uniforms.movingDepth=depth;
    s.uniforms.movingSpace={value:matrix};
    s.uniforms.movingOn=on;
    s.fragmentShader=uniforms+s.fragmentShader.replace('#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n'+shadow);
  }
  function render(renderer,cam,mode){
    on.value=0;
    if(mode<2||cam.position.y<.04)return;
    const size=mode>=3?1024:512;
    if(!target){
      target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size),depthBuffer:true,stencilBuffer:false});
    }else if(target.width!==size)target.setSize(size,size);
    depth.value=target.depthTexture;
    cam.getWorldDirection(focus);
    focus.multiplyScalar(6.46);focus.y=-1;focus.add(cam.position);
    view.position.copy(focus).add(offset);view.lookAt(focus);
    view.updateMatrixWorld();
    matrix.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
    const old=renderer.getRenderTarget(),cover=scene.overrideMaterial,enabled=renderer.shadowMap.enabled;
    try{
      scene.overrideMaterial=matte;
      renderer.shadowMap.enabled=false;
      renderer.setRenderTarget(target);renderer.clear();
      renderer.render(scene,view);
      on.value=1;
    }finally{
      renderer.setRenderTarget(old);renderer.shadowMap.enabled=enabled;scene.overrideMaterial=cover;
    }
  }
  return {install,render,include:actor=>actor.layers.enable(layer)};
}
