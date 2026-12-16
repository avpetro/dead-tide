import * as T from 'three';

// The geometry pass still owns a WebGL2 context. Compute the volume once
// outside the frame loop so there is no per-frame readback between APIs.
// X is distance, Y is the ray's vertical component, Z is observer elevation.
// Channels store integrated extinction and single-scattered sunlight.
const X=64,Y=32,Z=16;
const kernel=`
@group(0) @binding(0) var<storage,read_write> volume:array<u32>;
@compute @workgroup_size(8,4,1)
fn main(@builtin(global_invocation_id) id:vec3u){
  let distance=f32(id.x)/63.;
  let slope=f32(id.y)/15.5-1.;
  let altitude=f32(id.z)*16.;
  var extinction=0.;
  var sunlight=0.;
  for(var i=0;i<24;i++){
    let height=max(0.,altitude+distance*slope*480.*(f32(i)+.5)/24.);
    let optical=distance*(.46+1.45*exp(-height/36.))/24.;
    sunlight+=optical*exp(-extinction-.53*exp(-height/44.));
    extinction+=optical;
  }
  volume[id.x+64u*(id.y+32u*id.z)]=pack4x8unorm(vec4f(extinction*.5,sunlight,0.,1.));
}`;
export function cpuVolume(){
  const data=new Uint8Array(X*Y*Z*4);
  let k=0;
  for(let z=0;z<Z;z++)for(let y=0;y<Y;y++)for(let x=0;x<X;x++){
    const distance=x/63,slope=y/15.5-1;
    let extinction=0,sunlight=0;
    for(let i=0;i<24;i++){
      const h=Math.max(0,z*16+distance*slope*480*(i+.5)/24);
      const optical=distance*(.46+1.45*Math.exp(-h/36))/24;
      sunlight+=optical*Math.exp(-extinction-.53*Math.exp(-h/44));
      extinction+=optical;
    }
    data[k++]=Math.round(127.5*extinction);data[k++]=Math.round(255*sunlight);
    data[k++]=0;data[k++]=255;
  }
  return data;
}
export async function computeVolume(gpu){
  if(gpu){
    let device;
    try{
      const adapter=await gpu.requestAdapter({powerPreference:'high-performance'});
      if(!adapter)throw Error('No WebGPU adapter');
      device=await adapter.requestDevice();
      const size=X*Y*Z*4;
      const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{
        module:device.createShaderModule({code:kernel}),entryPoint:'main'}});
      const out=device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
      const staging=device.createBuffer({size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
      const commands=device.createCommandEncoder(),pass=commands.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0,device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
        entries:[{binding:0,resource:{buffer:out}}]}));
      pass.dispatchWorkgroups(X/8,Y/4,Z);pass.end();
      commands.copyBufferToBuffer(out,0,staging,0,size);device.queue.submit([commands.finish()]);
      await staging.mapAsync(GPUMapMode.READ);
      const data=new Uint8Array(staging.getMappedRange().slice(0));staging.unmap();
      if(!data[3])throw Error('Empty WebGPU volume');
      return {data,backend:'WebGPU'};
    }catch(error){
      console.warn('Using CPU atmospheric integration',error.message);
    }finally{device?.destroy()}
  }
  return {data:cpuVolume(),backend:'CPU'};
}

let environment,volume,probe;
export function warmLight(){
  volume??=computeVolume(navigator.gpu);
  return environmentLight(null);
}
export function environmentLight(scene,ready){
  if(!globalThis.window?.fieldArt)return;
  environment??=fetch(window.fieldArt['farm.bin']).then(r=>{
    if(!r.ok)throw Error('HDR unavailable');
    return r.arrayBuffer();
  }).then(buffer=>{
    if(buffer.byteLength!==512*256*8)throw Error('Invalid farm probe');
    const map=new T.DataTexture(new Uint16Array(buffer),512,256,T.RGBAFormat,T.HalfFloatType);
    map.flipY=true;map.mapping=T.EquirectangularReflectionMapping;
    map.colorSpace=T.LinearSRGBColorSpace;
    map.minFilter=map.magFilter=T.LinearFilter;
    map.needsUpdate=true;
    return map;
  });
  if(probe){if(scene)scene.environment=probe;return Promise.resolve()}
  return environment.then(map=>{probe=map;if(scene)scene.environment=map;ready?.()}).catch(e=>console.warn(e.message));
}

export function atmosphere(root,canvas,ready){
  const lookup=new T.Data3DTexture(new Uint8Array(X*Y*Z*4),X,Y,Z);
  lookup.minFilter=lookup.magFilter=T.LinearFilter;lookup.needsUpdate=true;
  const bearing={value:new T.Vector3()},strength={value:0},layers={value:lookup};
  let loaded=false;
  volume??=computeVolume(navigator.gpu);
  volume.then(({backend,data})=>{
    lookup.image.data=data;lookup.needsUpdate=loaded=true;
    canvas.dataset.atmosphere=backend;
    ready();
  });
  const seen=new Set();
  root.traverse(o=>{
    if(Array.isArray(o.material))o.material.forEach(m=>prepareSurface(o,m));
    else prepareSurface(o,o.material);
  });
  function prepareSurface(o,m){
    if(!m?.fog||seen.has(m)||m.isShaderMaterial)return;
    seen.add(m);
    const prepare=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'/aerial';
    m.onBeforeCompile=function(shader,renderer){
      prepare.call(this,shader,renderer);
      // Keep ordinary distance fog for unlit surfaces and the low-cost
      // glass and paint path. Its envMap is assigned directly on the surface.
      if(this.isMeshBasicMaterial||(this.userData.reflective&&this.envMap))return;
      if(this.isMeshLambertMaterial&&!key.startsWith('field/grass_ground'))return;
      Object.assign(shader.uniforms,{airTable:layers,airSun:bearing,airStrength:strength});
      if(this.isMeshLambertMaterial){
        // Sample once at each terrain vertex on the lightweight path.
        shader.vertexShader=`uniform highp sampler3D airTable;
          uniform float airStrength,fogDensity;
          varying float airAmount;
        `+shader.vertexShader.replace('#include <fog_vertex>',`
          #include <fog_vertex>
          float t=clamp(vFogDepth*fogDensity/2.62,0.,1.);
          float ext=t;
          if(airStrength>0.){
            float slope=(vec4(normalize(mvPosition.xyz),0.)*viewMatrix).y;
            vec3 uvAir=(vec3(63.*t,15.5*(slope+1.),clamp(cameraPosition.y/16.,0.,15.))+.5)/vec3(64.,32.,16.);
            ext=mix(t,texture(airTable,uvAir).x,airStrength);
          }
          airAmount=mix(1.-exp(-ext*ext*3.7),1.,smoothstep(.64,1.,t));`);
        shader.fragmentShader='varying float airAmount;\n'+shader.fragmentShader.replace('#include <fog_fragment>',
          'gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,airAmount);');
        return;
      }
      shader.vertexShader='varying vec3 airRay;\n'+shader.vertexShader.replace('#include <fog_vertex>',`
        #include <fog_vertex>
        airRay=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;`);
      shader.fragmentShader=`varying vec3 airRay;
        uniform highp sampler3D airTable;
        uniform vec3 airSun;uniform float airStrength;
        `+shader.fragmentShader.replace('#include <fog_fragment>',`
        #ifdef USE_FOG
          float t=clamp(vFogDepth*fogDensity/2.62,0.,1.);
          // A uniform branch skips the volume lookup and sun lobe when
          // the light table is loading or the low preset uses distance fog.
          float depth=t,scatter=0.;
          if(airStrength>0.){
            vec3 ray=normalize(airRay);
            vec3 coord=(vec3(63.*t,15.5*(ray.y+1.),clamp(cameraPosition.y/16.,0.,15.))+.5)/vec3(64.,32.,16.);
            vec2 air=texture(airTable,coord).rg;
            depth=mix(t,air.x,airStrength);
            float glow=max(dot(ray,airSun),0.);
            float cubeGlow=glow*glow*glow;
            scatter=air.y*cubeGlow*cubeGlow*airStrength;
          }
          float amount=1.-exp(-depth*depth*3.7);
          amount=mix(amount,1.,smoothstep(.64,1.,t));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+scatter*vec3(.21,.133,.05),amount);
        #endif`);
    };
  }
  return (direction,day,quality)=>{
    bearing.value.copy(direction);
    strength.value=loaded&&quality>0?.45+.55*day:0;
  };
}
