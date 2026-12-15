import * as T from 'three';

// While the player holds a view, the sky and static scenery need to be
// shaded just once. Keep full-resolution display colour AND depth so a moving
// actor still disappears behind a wall. Never reproject a stale camera.
export function countyBackdrop(renderer,scene,world,actors,sky){
  const gl=renderer.getContext();
  const supported=!gl.getContextAttributes()?.antialias;
  const textures=new Set([sky]);
  world.traverse(o=>{
    if(o.material?.map)textures.add(o.material.map);
    if(o.material?.normalMap)textures.add(o.material.normalMap);
  });
  const previous=new T.Matrix4();
  const copy=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{colour:{value:null},depth:{value:null}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D colour,depth;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        gl_FragDepth=texelFetch(depth,p,0).r;
        gl_FragColor=texelFetch(colour,p,0);
      }`,
    depthFunc:T.AlwaysDepth
  }));
  copy.frustumCulled=false;
  let target,frames=0,light=-1,fog=-1,loaded=false;
  function invalidate(){
    frames=0;
    if(!target)return;
    target.dispose();target=null;
    copy.material.uniforms.colour.value=copy.material.uniforms.depth.value=null;
  }
  function draw(camera,matrix,dirty){
    const {width,height}=renderer.domElement;
    renderer.clear();
    if(!supported||width*height>2400000){
      renderer.render(scene,camera);
      return;
    }
    if(!loaded)loaded=[...textures].every(t=>!!t.image?.width);
    if(dirty||!loaded||!previous.equals(matrix)||light!==scene.backgroundIntensity||fog!==scene.fog.density){
      frames=0;previous.copy(matrix);light=scene.backgroundIntensity;fog=scene.fog.density;
    }
    if(++frames<4){
      renderer.render(scene,camera);
      return;
    }
    if(frames===4){
      if(!target){
        target=new T.WebGLRenderTarget(width,height,{
          depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType),
          minFilter:T.NearestFilter,magFilter:T.NearestFilter
        });
        // Three r180 normally skips tone mapping and mixes fog in linear
        // light when targeting a texture. Its display-target flag keeps the
        // exact canvas shaders (including sRGB fog) and avoids compiling a
        // second set. Store those encoded bytes unchanged for texelFetch.
        target.isXRRenderTarget=true;
        target.texture.colorSpace=renderer.outputColorSpace;
        target.texture.internalFormat='RGBA8';
        copy.material.uniforms.colour.value=target.texture;
        copy.material.uniforms.depth.value=target.depthTexture;
      }
      actors.visible=false;
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      actors.visible=true;
    }
    renderer.render(copy,camera);
    const background=scene.background;
    world.visible=false;scene.background=null;
    renderer.render(scene,camera);
    world.visible=true;scene.background=background;
  }
  return {draw,invalidate};
}

// In Automatic quality sample the four surrounding shadow texels once and
// interpolate in texel space. Higher presets use Three's full PCF kernel.
// Preserve individual material hooks (foliage, UV scaling, surface detail).
export function countyShadows(root){
  const source=T.ShaderChunk.shadowmap_pars_fragment;
  const start=source.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');
  const end=source.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )',start);
  if(start<0||end<0)return;
  const filter=source.slice(0,start)+`#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
    vec2 size=1.0/shadowMapSize;
    vec2 f=fract(shadowCoord.xy*shadowMapSize-0.5);
    vec2 uv=shadowCoord.xy-f*size;
    shadow=mix(
      mix(texture2DCompare(shadowMap,uv,shadowCoord.z),
          texture2DCompare(shadowMap,uv+vec2(size.x,0.),shadowCoord.z),f.x),
      mix(texture2DCompare(shadowMap,uv+vec2(0.,size.y),shadowCoord.z),
          texture2DCompare(shadowMap,uv+size,shadowCoord.z),f.x),f.y);
    `+source.slice(end);
  const seen=new Set();
  root.traverse(o=>{
    const m=o.material;
    if(!o.receiveShadow||!m||m.isMeshBasicMaterial||seen.has(m))return;
    seen.add(m);
    const prepare=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'/county';
    m.onBeforeCompile=function(shader,renderer){
      prepare.call(this,shader,renderer);
      shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',filter);
    };
  });
}

// A normal scene background shades every pixel before the buildings.
// Drawing the panorama at the far plane lets early depth reject hidden sky.
export function countySky(world,sky){
  const intensity={value:1};
  sky.wrapS=T.RepeatWrapping;
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{sky:{value:sky},intensity},depthWrite:false,
    vertexShader:`varying vec3 direction;
      void main(){
        vec2 ray=position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        direction=(vec4(ray,-1.,0.)*viewMatrix).xyz;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`#include <common>
      varying vec3 direction;
      uniform sampler2D sky;
      uniform float intensity;
      void main(){
        vec2 uv=equirectUv(normalize(direction));
        gl_FragColor=vec4(texture2D(sky,uv).rgb*intensity,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  mesh.frustumCulled=false;mesh.renderOrder=1000;
  world.add(mesh);
  return intensity;
}
