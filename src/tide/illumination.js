// Static practical lights are sampled as a small 3D irradiance volume.
// The GPU cost is a texture read per shaded pixel, independent of the number
// of sconces. Actors still see real moving light from the player's torch.
import * as T from 'three';
import {surfaceLight} from 'tide/surface-light.js';
import {climate} from 'tide/sky-weather.js';
import {aggregate,surfaceProfile,relief} from 'tide/relief.js';
import {movingShade} from 'tide/footlight.js';
import {scan,paper,clamp,seed,PI,H} from 'tide/scenery.js';

const N=256,M=N*N,Y=13;
const index=x=>Math.max(0,Math.min(N-1,Math.floor(x*2+128)));
const coord=i=>(i+.5-128)*.5;
const point=(x,z,y)=>index(x)+N*index(z)+M*Math.round(clamp(y,0,Y-1));
export function irradiance(a,bulbs){
  const raw=new Uint8Array(M*Y*4),blockers=new Uint8Array(M*Y);
  const light=new Float32Array(M*Y*3);
  const night=a.id==='vesper';
  for(let i=3;i<raw.length;i+=4)raw[i]=255;
  function rect(b,r,y0,y1,fn){
    const x0=index(b.x0-r),x1=index(b.x1+r),z0=index(b.z0-r),z1=index(b.z1+r);
    for(let y=Math.max(0,Math.floor(y0));y<=Math.min(Y-1,Math.ceil(y1));y++){
      for(let j=z0;j<=z1;j++){
        const z=coord(j);
        for(let i=x0;i<=x1;i++)fn(i+N*j+y*M,coord(i),z,y);
      }
    }
  }
  for(const h of a.houses)for(const b of [h,...(h.wings||[])]){
    rect(b,0,0,b===h?7:Math.floor(b.h-.2),(i,x,z,y)=>{
      const d=Math.min(b.x1-x,x-b.x0,b.z1-z,z-b.z0);
      raw[i*4+3]=(night?165:228)-(night?43:164)*clamp((d+.1)*.31);
    });
  }
  // Darken wall seams and the shadowed pockets under furniture. A coarse
  // occupancy mask keeps neighbouring rooms from inheriting a lamp.
  for(const b of a.fixed){
    const y0=b.bottom||0,y1=y0+b.h;
    if(y0<0)continue;
    rect(b,1.38,y0-.44,y1+.6,(i,x,z,y)=>{
      const dx=Math.max(0,b.x0-x,x-b.x1),dz=Math.max(0,b.z0-z,z-b.z1);
      const dy=Math.max(0,y-y1,y0-y);
      if(Math.max(dx,dz)<.16&&dy<.2&&b.h>1.7)blockers[i]=1;
      const ao=clamp(1-Math.sqrt(dx*dx+dz*dz+dy*dy)*.79);
      const k=i*4+3;
      raw[k]*=1-ao*ao*(y<y0+.44?.66:.34);
    });
  }
  const col=new T.Color();
  for(const {x,z,y,r,c,power} of bulbs){
    col.set(c).multiplyScalar(power);
    const s=1/(r*r),b={x0:x,x1:x,z0:z,z1:z};
    rect(b,r,y-r,y+r,(i,xx,zz,yy)=>{
      const vx=xx-x,vz=zz-z,vy=yy-y;
      const t=(vx*vx+vz*vz+vy*vy)*s;
      if(t>1)return;
      let f=(1-t)*(1-t)/(1+8.1*t);
      if(f<.009)return;
      const n=Math.ceil(Math.max(Math.abs(vx),Math.abs(vz))*1.29);
      for(let j=1;j<n;j++){
        const u=j/n;
        if(blockers[point(x+vx*u,z+vz*u,y+vy*u)]){
          f*=.07;break;
        }
      }
      light[3*i]+=col.r*f;light[3*i+1]+=col.g*f;light[3*i+2]+=col.b*f;
    });
  }
  for(let i=0;i<M*Y;i++)for(let j=0;j<3;j++)raw[i*4+j]=clamp(Math.sqrt(light[3*i+j])*.34)*255;
  const m=new T.Data3DTexture(raw,N,N,Y);
  m.minFilter=m.magFilter=T.LinearFilter;m.needsUpdate=true;
  return m;
}
const fragment=`
uniform highp sampler3D litRooms;
uniform sampler2D stainMap,weatherMap,aggregateMap;
uniform float sceneDetail;
uniform vec4 finishGrain;
uniform vec3 skyKey;
uniform float weatherStrength;
uniform float late,interference;
varying vec3 posSite;
`;
// Weather in world space keeps adjacent meshes and cut edges in register.
// Stretch a second sample down vertical faces to suggest draining water.
const wear=`
#include <emissivemap_fragment>
vec2 wearUV=vec2(posSite.x+.83*posSite.z,posSite.y+posSite.z*.55-posSite.x*.53);
vec2 grit=texture2D(weatherMap,wearUV*.32).rg;
float runoff=texture2D(weatherMap,vec2(wearUV.x*.49,posSite.y*.057)).r;
float upright=1.-abs((normal*mat3(viewMatrix)).y);
float mottling=(grit.r-.5)*1.13+(grit.g-.5)*.31+(runoff-.5)*.79*upright;
float skirt=(1.-smoothstep(.02,.62,abs(posSite.y)))*upright;
float grime=clamp(.19-mottling*1.61+skirt*.49,0.,1.)*weatherStrength;
diffuseColor.rgb*=1.+weatherStrength*mottling*.69-grime*vec3(.055,.085,.126);
roughnessFactor=clamp(roughnessFactor+grime*.107-.051*weatherStrength*mottling,.19,1.);
`;
const shader=`
#include <lights_fragment_end>
vec3 wN=inverseTransformDirection(normal,viewMatrix);
vec3 scanSite=posSite+wN*.32;
vec4 lightsHere=texture(litRooms,vec3(scanSite.xz/128.+.5,(scanSite.y+.5)/13.));
vec3 spill=lightsHere.rgb*lightsHere.rgb*8.65;
vec2 washAt=wearUV;
vec2 damp=texture2D(stainMap,washAt*.078).rg;
float coat=clamp(1.+(damp.x-.32)*.71,.72,1.25);
float wall=1.-abs(wN.y);
float roomWet=clamp((damp.r-.37)*3.75,0.,1.);
vec3 flood=spill*mix(.56,1.,lightsHere.a)*(1.-late*interference);
// Let wear in the underlying surface break up large lamp pools. Roll off
// their brightest centres so the stone texture survives by a sconce.
flood*=mix(1.,.56*coat/(1.+.33*max(spill.r,spill.b)),late);
#ifdef USE_INSTANCING
  // Streetlamps sit inside their own pools of light. Preserve the dark
  // shaft and metalwork in the brightest part of the fixture.
  flood*=mix(.59/(1.+.82*max(spill.b,spill.r)),1.,late);
#endif
reflectedLight.indirectDiffuse*=coat*mix(.08,1.,lightsHere.a);
reflectedLight.directDiffuse*=coat*mix(.59,1.,lightsHere.a);
reflectedLight.indirectDiffuse+=diffuseColor.rgb*flood*(1.+.28*wall);
// The low quality setting skips the GPU shadow render. Use the baked
// projection there only. Fade out above ground to leave rooftops clean.
if(abs(posSite.y)<.49&&max(abs(posSite.x),abs(posSite.z))<60.){
  vec2 contact=textureLod(weatherMap,posSite.xz/128.+.5,0.).ba;
  contact*=1.-smoothstep(.03,.49,abs(posSite.y));
  reflectedLight.indirectDiffuse*=1.-contact.x*.33;
  reflectedLight.directDiffuse*=1.-contact.x*.19;
  #ifndef USE_SHADOWMAP
    reflectedLight.directDiffuse*=1.-contact.y*.59;
    reflectedLight.directSpecular*=1.-contact.y*.74;
  #endif
}
vec3 toEye=normalize(cameraPosition-posSite);
float sheen=pow(max(0.,1.-abs(dot(wN,toEye))),3.);
// Gloss belongs to the finish. In particular a fabric runner should
// never reflect the chandeliers like the trim along its edges.
float gloss=1.-smoothstep(.3,.88,roughnessFactor)*mix(.46,.96,late);
reflectedLight.indirectSpecular+=mix(vec3(.025,.03,.042),vec3(.009,.012,.02),late)
  *(.35+.75*roomWet)*sheen*lightsHere.a*gloss;
reflectedLight.indirectSpecular+=flood*(.001+.026*sheen)*(.37+.63*roomWet)*gloss;
// Broad, angle-dependent reflections of nearby practical lights on
// brass and painted metal. The matte hotel floors receive none.
if(sceneDetail>2.5&&metalnessFactor>.08&&roughnessFactor<.64){
  vec3 bounceSite=scanSite+reflect(-toEye,wN)*1.54;
  vec3 source=texture(litRooms,vec3(bounceSite.xz/128.+.5,(bounceSite.y+.5)/13.)).rgb;
  float lobe=(1.-smoothstep(.24,.64,roughnessFactor))*(.12+.58*sheen);
  reflectedLight.indirectSpecular+=source*source*lobe*(1.-interference)*mix(vec3(.68),diffuseColor.rgb,metalnessFactor);
}
`;
// At Blackpine, bring broken pools of light onto the rain-soaked roof,
// damp entrances and worn gallery boards. Sample the precomputed lamps
// in the reflection direction; no mirror camera or additional scene pass.
const deckLight=`
if(sceneDetail>.5&&wN.y>.72){
  vec2 edge=abs(posSite.xz);
  float roof=smoothstep(7.97,8.03,posSite.y);
  float wetDoor=(1.-smoothstep(.03,.22,abs(posSite.y)))*
    smoothstep(7.,12.5,max(edge.x,edge.y))*(1.-smoothstep(1.4,3.,min(edge.x,edge.y)));
  float varnish=1.-smoothstep(.02,.16,abs(posSite.y-3.8));
  float pooling=smoothstep(.31,.66,grit.r+.61*(damp.x-.79)+.45*(wN.y-.98));
  float film=(.08+.92*pooling)*(.86*roof+.61*wetDoor+.125*varnish)+.06*pooling;
  vec3 mirrorDir=reflect(-toEye,wN);
  vec3 mirrored=posSite+mirrorDir*min(7.,2.4/max(.31,mirrorDir.y));
  vec3 reflected=texture(litRooms,vec3(mirrored.xz/128.+.5,(mirrored.y+.5)/13.)).rgb;
  vec3 cool=vec3(.014,.032,.055)*roof;
  vec3 glossPool=cool+.41*reflected*reflected;
  reflectedLight.indirectDiffuse*=1.-.24*film;
  reflectedLight.indirectSpecular+=glossPool*film*(.12+1.56*sheen);
}
`;
const reflection=`
vec3 dirSky=reflect(-toEye,wN);
vec2 skyUV=vec2(atan(dirSky.z,dirSky.x)*.15915494+.5,asin(clamp(dirSky.y,-1.,1.))*.31830988+.5);
vec3 skyline=textureLod(streetSky,skyUV+washAt*.00006,1.9+.78*roomWet).rgb;
reflectedLight.indirectSpecular+=skyline*(.131+.417*sheen)*lightsHere.a*coat;
`;
// Scatter light in the air between eye and receiver. The same room field
// that lights a wall limits haze indoors, warms it near lit lamps and
// clears when a building falls. Preserve authored storm visibility.
const airLight=`
#if defined(USE_FOG) && defined(FOG_EXP2)
if(sceneDetail>2.5){
  float opticalDepth=fogDensity*vFogDepth;
  float veil=1.-exp(-opticalDepth*opticalDepth);
  vec3 airColor=fogColor;
  if(veil>.003){
    vec3 path=mix(cameraPosition,posSite,.68);
    vec4 room=texture(litRooms,vec3(path.xz/128.+.5,(path.y+.5)/13.));
    float above=smoothstep(-.2,1.,path.y);
    float openAir=room.a*above*(1.-late);
    float toward=max(0.,dot(skyKey,-toEye));
    float elevation=smoothstep(1.4,11.,path.y);
    float shaft=openAir*pow(toward,6.)*(1.-smoothstep(.02,.041,fogDensity));
    airColor*=1.+.34*shaft-.12*openAir*elevation;
    vec3 warm=room.rgb*room.rgb*(1.-interference);
    airColor+=min(warm*(.07+.23*late),vec3(.086))*above;
    veil*=mix(.85,1.,max(late,openAir));
  }
  gl_FragColor.rgb=mix(gl_FragColor.rgb,airColor,veil);
}else
#endif
{
  #include <fog_fragment>
}
`;

function illuminate(material,field,late,dim,polished,moving,weather,strength,sceneParams,name,station){
  const profile=surfaceProfile(name);
  const deck=station&&['slab','cement','wood'].includes(name);
  const old=material.onBeforeCompile,tag=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>tag+'-roomVolume4'+(moving?'-sun':'-moon')+(polished?'-reflect':'')+(deck?'-deck':'');
  material.onBeforeCompile=function(s,r){
    old.call(this,s,r);
    Object.assign(s.uniforms,sceneParams,{finishGrain:{value:profile}});
    s.uniforms.litRooms={value:field};s.uniforms.late={value:late};
    s.uniforms.weatherMap={value:weather};s.uniforms.weatherStrength={value:strength};
    s.uniforms.stainMap={value:scan('Roughness',true)};s.uniforms.interference=dim;
    s.vertexShader='varying vec3 posSite;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 siteVertex=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        siteVertex=instanceMatrix*siteVertex;
      #endif
      posSite=(modelMatrix*siteVertex).xyz;`);
    if(polished)s.uniforms.streetSky={value:scan('glassSky')};
    s.fragmentShader=(polished?'uniform sampler2D streetSky;\n':'')+fragment+s.fragmentShader
      .replace('#include <emissivemap_fragment>',wear+relief)
      .replace('#include <fog_fragment>',airLight)
      .replace('#include <lights_fragment_end>',shader+(polished?reflection:deck?deckLight:''));
    moving?.install(s);
  };
}

// Sample the light field at the animated surface. A normal offset lets a
// face turning toward a sconce pick up more of its warm spill. Keep a
// single shared skinned material per level and leave the base rig alone.
function litRig(base,field,dim){
  const m=base.clone();
  m.customProgramCacheKey=()=>base.customProgramCacheKey()+'-litRig';
  m.onBeforeCompile=function(s,r){
    base.onBeforeCompile.call(this,s,r);
    s.uniforms.hallLight={value:field};
    s.uniforms.lampFade=dim;
    s.fragmentShader='uniform highp sampler3D hallLight;uniform float lampFade;\n'+
      s.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        vec3 pRig=cameraPosition+(.53*normal-vViewPosition)*mat3(viewMatrix);
        vec4 pool=texture(hallLight,vec3(pRig.xz/128.+.5,(pRig.y+.5)/13.));
        float floorMix=smoothstep(-.69,.25,pRig.y);
        float occl=mix(1.,pool.a,floorMix);
        vec3 bounce=pool.rgb*pool.rgb*9.37*(1.-lampFade)*floorMix;
        bounce=bounce/(1.+.31*max(bounce.r,bounce.b));
        float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
        reflectedLight.indirectDiffuse*=.47+.53*occl;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounce*(.62+.47*occl);
        reflectedLight.indirectSpecular+=bounce*(.006+.068*rim)+vec3(.005,.007,.009)*rim;
      `);
  };
  return m;
}

// The falloff and the irregular edge are projected by a single spotlight,
// including on the independently animated zombies approaching in the dark.
function torch(scene){
  const spot=new T.SpotLight(0xffedce,0,25,.49,.46,1.54);
  spot.shadow.mapSize.set(768,768);
  spot.shadow.camera.near=.17;
  spot.shadow.bias=-.00018;spot.shadow.normalBias=.019;
  spot.map=paper(256,256,c=>{
    const rand=seed(3671),img=c.createImageData(256,256);
    for(let i=0;i<65536;i++){
      const x=((i%256)-128)/128,y=((i>>8)-128)/128;
      const d=Math.sqrt(x*x+y*y)*(1+.014*Math.sin(21*x+13*y));
      let v=.54+.39*Math.exp(-d*d*25)+.15*Math.exp(-((d-.42)**2)*110);
      v+=.025*Math.sin(55*d)+.015*rand();
      img.data.fill(255*clamp(v),i*4,i*4+3);img.data[i*4+3]=255;
    }
    c.putImageData(img,0,0);
  });
  scene.add(spot,spot.target);
  return spot;
}
// Wind bends the tips while leaving the bases in place. The light
// transmitted through a leaf intensifies when looking towards the sun.
function foliage(material,sceneParams,wind,station){
  material.customProgramCacheKey=()=>'canopyLight';
  material.onBeforeCompile=s=>{
    s.uniforms.breeze=wind;
    s.uniforms.leafLight={value:station?new T.Vector3(.12,.21,.31):new T.Vector3(.61,.52,.18)};
    s.uniforms.sceneDetail=sceneParams.sceneDetail;
    s.uniforms.skyKey=sceneParams.skyKey;
    s.vertexShader='uniform vec2 breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(breeze.y>0.){
        float phase=dot(position.xz,vec2(.47,-.26))+breeze.x*1.64;
        float strength=(.028+.049*smoothstep(.45,4.,position.y))*smoothstep(.02,.34,position.y);
        transformed.xz+=vec2(.9,-.44)*(sin(phase)+.39*sin(2.51*phase+position.y))*strength;
      }`);
    s.fragmentShader='uniform vec3 skyKey,leafLight;uniform float sceneDetail;\n'+s.fragmentShader
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        if(sceneDetail>2.5){
          float backlit=max(0.,dot(mat3(viewMatrix)*skyKey,-normalize(vViewPosition)));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*leafLight*pow(backlit,4.);
        }`);
  };
}

function within(p,b){
  return p.x>=b.x0&&p.x<=b.x1&&p.z>=b.z0&&p.z<=b.z1;
}
export function sheltered(arena,p,ruins){
  if(p.floor<0)return true;
  if(p.floor>=8)return false;
  for(const h of arena.houses){
    if(ruins?.[h.index]?.down)continue;
    if(within(p,h))return true;
    if(h.wings)for(const b of h.wings)if(p.floor<b.h&&within(p,b))return true;
  }
  return false;
}

export function worldLight(scene,arena,k,materials){
  const night=arena.id==='vesper',bulbs=[];
  // Retain outdoor moon shadows at Blackpine while rolling off bright
  // lamps like the hotel. Keep the two lighting rigs independent.
  const station=arena.id==='fortress',late=station?.68:+night;
  function lamp(x,y,z,r,c,power){
    const q=k.position(x,y,z);
    bulbs.push({...q,r,c,power});
  }
  const sun=new T.DirectionalLight(night?0x9dbcd7:0xffefd4,night?.235:3.87);
  sun.position.set(night?42:49,74,night?-36:37);
  sun.castShadow=!night;
  const shadow=sun.shadow;
  Object.assign(shadow.camera,{left:-70,right:70,top:70,bottom:-70,near:5,far:218});
  shadow.camera.updateProjectionMatrix();shadow.bias=-.00028;shadow.normalBias=.039;
  const hemi=new T.HemisphereLight(night?0xacc5da:0xd4e8ff,night?0xa47c60:0x8b8169,night?.245:1.58);
  scene.add(sun,hemi);
  const dim={value:0},light=torch(scene);
  const {sky,advance}=climate(scene,arena,sun,hemi);
  const vector=new T.Vector3(),side=new T.Vector3();
  const sceneParams={sceneDetail:{value:-1},aggregateMap:{value:null},skyKey:{value:sun.position.clone().normalize()}};
  const packMaps=new Set();
  const moving=night?null:movingShade(scene,sun);
  let field,rig,weather,ruinMask=0,intact=null;
  // A building falls only once per round. Clear its baked light, seams
  // and ground contacts in place at that transition. Material clones keep
  // the same texture pointers. Reuse the original bake on a fresh round.
  function settleLights(ruins){
    if(!ruinMask&&!ruins?.length)return;
    let mask=0;
    for(const h of arena.houses)if(ruins?.[h.index]?.down)mask|=1<<h.index;
    if(mask===ruinMask)return;
    const voxels=field.image.data,ground=weather.image.data;
    const W=weather.image.width;
    if(!intact)intact={voxels:voxels.slice(),ground:ground.slice()};
    if(ruinMask&~mask){
      voxels.set(intact.voxels);ground.set(intact.ground);
    }
    for(const h of arena.houses)if(mask&(1<<h.index)){
      for(const b of [h,...(h.wings||[])]){
        const left=index(b.x0-.74),right=index(b.x1+.74);
        const near=index(b.z0-.74),far=index(b.z1+.74);
        const high=b===h?9:4;
        for(let y=0;y<=high;y++)for(let j=near;j<=far;j++){
          for(let i=left;i<=right;i++){
            const k=4*(i+j*N+y*M);
            voxels[k]=voxels[k+1]=voxels[k+2]=0;voxels[k+3]=255;
          }
        }
        const mul=W/N;
        for(let j=near*mul;j<(far+1)*mul;j++)for(let i=left*mul;i<(right+1)*mul;i++){
          ground[(i+j*W)*4+2]=0;
        }
      }
    }
    if(!mask)intact=null;
    ruinMask=mask;field.needsUpdate=weather.needsUpdate=true;
  }
  function dress(root){
    if(root.isInstancedMesh){
      rig??=litRig(root.material,field,dim);
      root.material=rig;
      moving?.include(root);
      return;
    }
    const actor=root.children[0];
    if(!actor?.isSkinnedMesh)return;
    rig??=litRig(actor.material,field,dim);
    actor.material=rig;
    actor.castShadow=night;
    moving?.include(actor);
  }
  // Drawbridges and repairable boards are assembled after the bake. Their
  // level-local materials can sample the same field as they move through it.
  function dressProp(m,name){
    if(!m.isMeshStandardMaterial||m.transparent)return;
    for(const t of [m.map,m.normalMap])if(t?.name.startsWith('pack/'))packMaps.add(t);
    const strength=m===materials.all.water?0:(night?.47:1)*(m.map ? .64 : 1.12);
    illuminate(m,field,late,dim,!night&&!station&&m===materials.all.lacquer,moving,weather,strength,sceneParams,name,station);
  }
  function finish(){
    field=irradiance(arena,bulbs);
    weather=surfaceLight(arena,sun.position);
    // At this point the scene contains only the new district. Include the
    // independent hall, landmark and instanced prop finishes exactly once.
    const names=new Map(Object.entries(materials.all).map(([name,m])=>[m,name]));
    const finishes=new Set(names.keys());
    scene.traverse(o=>{if(o.isMesh&&o.material?.isMeshStandardMaterial)finishes.add(o.material)});
    for(const m of finishes)dressProp(m,names.get(m));
  }
  const mats=Object.values(materials.all).filter(m=>m.isMeshLambertMaterial);
  const wind={value:new T.Vector2()};
  if(!night)for(const m of mats)foliage(m,sceneParams,wind,station);
  let loaded=false;
  const storm={flash:0,next:8,dim:0};
  function update(t,dt,mode,cam,p,state,ctrl,renderer){
    settleLights(state.ruins);
    if(mode!==sceneParams.sceneDetail.value){
      sceneParams.sceneDetail.value=mode;
      sceneParams.aggregateMap.value=mode>=3?aggregate():null;
      for(const map of packMaps){
        map.anisotropy=mode>=3?16:mode>=2?8:mode?2:1;
        if(map.image)map.needsUpdate=true;
      }
      if(night){
        const shadow=light.shadow,size=mode>=3?1024:768;
        if(shadow.mapSize.x!==size){
          shadow.map?.dispose();shadow.map=null;
          shadow.mapSize.set(size,size);
          shadow.needsUpdate=renderer.shadowMap.needsUpdate=true;
        }
      }
    }
    if(sky){
      sky.position.copy(cam.position);
      wind.value.set(t,mode>=3&&!ctrl.steady?1:0);
      if(!loaded&&mats.every(m=>m.alphaMap?m.alphaMap.image:m.map.image)){
        loaded=true;
        if(renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;
      }
    }
    // Keep the flicker short and local to the lamps. The flashlight remains
    // steady and the reduce-motion preference suppresses weather flashes.
    if(night){
      const u=state.age||t,phase=u%38.6;
      const strike=ctrl.steady||p.floor<0?0:Math.exp(-Math.abs(phase-18.7)*6.3);
      storm.flash=strike;
      const powered=state.operation?.power==='lights';
      sun.intensity=(powered?.42:.235)+.92*strike;
      dim.value=powered?-.37:ctrl.steady?0:.013*Math.sin(t*8.15)+.48*Math.exp(-Math.abs(phase-19.5)*2.8);
    }
    const inside=night||sheltered(arena,p,state.ruins);
    advance(t,dt,mode,inside,ctrl,cam,state,renderer);
    const target=ctrl.torch!==false&&p.hp>0?(inside?39:station?55:2.1):0;
    light.intensity+=(target-light.intensity)*(1-Math.exp(-dt*13.6));
    // The indoor level has no sun shadow pass. On High, reserve its
    // shadow budget for the moving beam instead. No shader switch for L.
    light.castShadow=night&&mode>=2;
    if(light.castShadow&&light.intensity>.07)renderer.shadowMap.needsUpdate=true;
    cam.getWorldDirection(vector);
    side.set(.11,-.12,-.02).applyQuaternion(cam.quaternion);
    light.position.copy(cam.position).add(side);
    light.target.position.copy(cam.position).addScaledVector(vector,7.4);
    moving?.render(renderer,cam,mode);
  }
  return {lamp,finish,update,storm,dress,dressProp,sky:sky?.material.uniforms};
}
