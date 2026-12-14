// Directional colour keys. Set both the sun in the dome and its shadows
// from the same vector, so runners and buildings sit in the same light.
import * as T from 'three';
import {scan,seed} from 'tide/scenery.js';

const profiles={
  fortress:  {sun:0xffbb8f,str:2.37,dir:[-58,33,-43],upper:0xb3d3ff,bounce:0x858979,ambient:1.31,haze:0x899eac,mist:.0118,top:0x304367,glint:0xff884b},
  ashfield:  {sun:0xffe0ad,str:3.44,dir:[52,52,34],upper:0xb6dbff,bounce:0xb19571,ambient:1.68,haze:0xd8c9af,mist:.010,top:0x72a5ca,glint:0xffcd82},
  town:      {sun:0xffb979,str:4.59,dir:[-35,29,-69],upper:0xb6ceff,bounce:0xc18463,ambient:1.84,haze:0xe8b08d,mist:.0126,top:0x5c627e,glint:0xff692b},
  pier:      {sun:0xd5ebff,str:3.18,dir:[-41,71,13],upper:0xb8d2f7,bounce:0x799597,ambient:1.77,haze:0x91b6cb,mist:.012,top:0x335f84,glint:0xcef8ff},
  blackwater:{sun:0xffe6af,str:2.65,dir:[8,46,-62],upper:0xb7e3e0,bounce:0x607b64,ambient:1.26,haze:0x82a49b,mist:.018,top:0x2e5456,glint:0xfde79a},
  vesper:    {sun:0x9dbcd7,str:.24,dir:[42,74,-36],upper:0xacc5da,bounce:0xa47c60,ambient:.284,haze:0x121219,mist:.0198}
};
function panorama(scene,profile,sun){
  const dome=new T.Mesh(new T.SphereGeometry(199,40,23),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{
      day:{value:scan('daylight')},sun:{value:sun.position.clone().normalize()},
      glint:{value:new T.Color(profile.glint)},haze:{value:new T.Color(profile.haze)},
      zenith:{value:new T.Color(profile.top)},cold:{value:0},front:{value:0},detail:{value:0}
    },
    vertexShader:`varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 dir;
      uniform vec3 sun,glint,haze,zenith;
      uniform sampler2D day;
      uniform float cold,front,detail;
      void main(){
        vec3 p=normalize(dir);
        float high=max(p.y,0.);
        vec2 uv=vec2(atan(p.z,p.x)*.159155+.5, .5+asin(clamp(high*.85+.08,0.,1.))*.31831);
        uv.x+=front;
        // Wrapped longitude jumps by one at the seam. Use the shorter
        // delta so mip selection does not draw a bright line across it.
        vec2 du=dFdx(uv),dv=dFdy(uv);
        du.x-=floor(du.x+.5);dv.x-=floor(dv.x+.5);
        vec3 clouds=textureGrad(day,uv,du,dv).rgb;
        // The cropped panorama never reaches the pole. Ease into clear
        // overhead sky before the azimuth pinches into a star on climbs.
        clouds=mix(clouds,vec3(.13,.22,.35),smoothstep(.79,.983,high));
        float luma=dot(clouds,vec3(.35,.58,.07));
        float sunward=max(0.,dot(p,sun));
        vec3 c=mix(haze,zenith,smoothstep(.01,.69,high));
        c=mix(c,c*(.47+1.65*luma)+clouds*.17,smoothstep(-.03,.22,high));
        c+=glint*(.52*pow(sunward,7.)+1.4*pow(sunward,155.)+6.*smoothstep(.99978,.99988,sunward));
        if(detail>2.5){
          // A broad halo and a narrow, warm fringe on the cloud edges.
          float rim=clamp(length(fwidth(luma))*31.,0.,1.);
          c+=glint*(rim*.31+.14)*pow(sunward,3.5)*smoothstep(.02,.26,high);
        }
        gl_FragColor=vec4(mix(c,vec3(.54,.63,.71),cold*.84),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.name='Weather front';dome.renderOrder=-30;scene.add(dome);
  return dome;
}

// Sleet is world anchored, even as the camera turns. Fade near the eye
// and stop precipitation inside buildings and underground.
function snow(scene){
  const n=3000,r=seed(7493),a=new Float32Array(n*3);
  for(let i=0;i<3*n;i++)a[i]=r();
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(a,3));
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},power:{value:0},pixels:{value:800}},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying float opacity;
      uniform float clock,power,pixels;
      void main(){
        vec3 size=vec3(34.,16.,34.);
        vec3 drift=vec3(-2.74+.73*sin(position.x*29.+clock),-3.8-position.z,1.1);
        vec3 v=mod(position*size+drift*clock-cameraPosition,size)-size*.5;
        gl_Position=projectionMatrix*viewMatrix*vec4(v+cameraPosition,1.);
        float d=length(v);
        gl_PointSize=clamp(pixels*.024/max(d,1.),1.5,11.);
        opacity=power*.62*(1.-smoothstep(7.,17.,d))*smoothstep(.6,1.8,d);
      }`,
    fragmentShader:`varying float opacity;
      void main(){
        vec2 v=gl_PointCoord-.5;
        v.x=(v.x-.41*v.y)*2.;
        gl_FragColor=vec4(.88,.95,1.,opacity*(1.-smoothstep(.025,.51,length(v))));
      }`
  });
  const flakes=new T.Points(geo,material);flakes.frustumCulled=false;flakes.visible=false;
  flakes.renderOrder=5;flakes.name='Sleet';scene.add(flakes);
  return (t,mode,inside,ctrl,storm,renderer)=>{
    flakes.visible=!!mode&&!inside&&!ctrl.steady&&storm>.01;
    material.uniforms.clock.value=t;
    material.uniforms.power.value=storm;
    material.uniforms.pixels.value=renderer.domElement.height;
  };
}

export function climate(scene,arena,sun,hemi){
  const profile=profiles[arena.id],hotel=arena.id==='vesper';
  sun.position.set(...profile.dir);sun.color.set(profile.sun);sun.intensity=profile.str;
  hemi.color.set(profile.upper);hemi.groundColor.set(profile.bounce);hemi.intensity=profile.ambient;
  scene.fog=new T.FogExp2(profile.haze,profile.mist);scene.background=new T.Color(profile.haze);
  const haze=scene.fog.color.clone(),white=new T.Color(0xc7d8e3);
  const sky=hotel?null:panorama(scene,profile,sun),storm=hotel?null:snow(scene);
  let cold=0;
  function advance(t,dt,mode,inside,ctrl,cam,state,renderer){
    const op=state.operation||{};
    if(hotel){
      const active=op.power==='lights';
      hemi.intensity=T.MathUtils.damp(hemi.intensity,active?.89:profile.ambient,2.5,dt);
      scene.fog.density=T.MathUtils.damp(scene.fog.density,active?.013:profile.mist,3.2,dt);
      return;
    }
    const whiteout=state.pressure?.twist==='Whiteout';
    cold=T.MathUtils.damp(cold,+whiteout,1.5,dt);
    let density=profile.mist;
    if(arena.id==='blackwater'){
      const beacons=Math.min(3,Math.max(op.beacons||0,0));
      density=(op.fog?.035:.021)-beacons*(op.fog?.0047:.002);
    }
    // Always preserve a clear close range for reading the next encounter.
    const fog=T.MathUtils.lerp(density,.041,cold);
    scene.fog.density=T.MathUtils.damp(scene.fog.density,cam.position.y<-.08?.013:fog,2.91,dt);
    scene.fog.color.copy(haze).lerp(white,cold*.78);
    const weather=sky.material.uniforms;
    weather.cold.value=cold;
    weather.front.value=mode>=3&&!ctrl.steady?t*.00042:0;
    weather.detail.value=mode;
    sun.intensity=profile.str*(1-.52*cold);
    storm(t,mode,inside,ctrl,cold,renderer);
  }
  return {sky,advance};
}
