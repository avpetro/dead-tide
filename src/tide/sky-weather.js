// Directional colour keys. Set both the sun in the dome and its shadows
// from the same vector, so runners and buildings sit in the same light.
import * as T from 'three';
import {scan,seed} from 'tide/scenery.js';

const profiles={
  fortress:  {moon:true,sun:0xb0dcff,str:.8,dir:[-34,39,-68],upper:0x9dcdf7,bounce:0x70758a,ambient:.52,haze:0x21374c,mist:.0162,top:0x060e21,glint:0xb6dfff},
  aquarium:  {sun:0xc2b8ff,str:1.13,dir:[-52,21,-36],upper:0x9caee9,bounce:0x5185ac,ambient:1.02,haze:0x706f96,mist:.009,top:0x152451,glint:0xffa88e},
  mesa:      {sun:0xffc588,str:3.25,dir:[-58,39,22],upper:0xbcd5f5,bounce:0xcb8066,ambient:1.43,haze:0xf3c3a0,mist:.0058,top:0x364460,glint:0xffbc68},
  abbey:     {sun:0xffd496,str:2.44,dir:[22,38,-52],upper:0xb3c1dc,bounce:0x9b857a,ambient:1.14,haze:0xa5adbc,mist:.012,top:0x485172,glint:0xffc6a0},
  evergreen: {sun:0xffb788,str:2.43,dir:[-52,23,-37],upper:0xbbceff,bounce:0x9eacc6,ambient:1.22,haze:0xadbcd5,mist:.009,top:0x455b91,glint:0xffb670},
  eden:      {sun:0xffedbe,str:3.12,dir:[49,68,18],upper:0xb6eafa,bounce:0xb2b582,ambient:1.75,haze:0xdeecd4,mist:.008,top:0x60acd2,glint:0xffe3a0},
  ashfield:  {sun:0xffe0ad,str:3.44,dir:[52,52,34],upper:0xb6dbff,bounce:0xb19571,ambient:1.68,haze:0xd8c9af,mist:.010,top:0x72a5ca,glint:0xffcd82},
  town:      {sun:0xffb979,str:4.59,dir:[-35,29,-69],upper:0xb6ceff,bounce:0xc18463,ambient:1.84,haze:0xe8b08d,mist:.0126,top:0x5c627e,glint:0xff692b},
  pier:      {sun:0xd5ebff,str:3.18,dir:[-41,71,13],upper:0xb8d2f7,bounce:0x799597,ambient:1.77,haze:0x91b6cb,mist:.012,top:0x335f84,glint:0xcef8ff},
  blackwater:{sun:0xffe6af,str:2.65,dir:[8,46,-62],upper:0xb7e3e0,bounce:0x607b64,ambient:1.26,haze:0x82a49b,mist:.018,top:0x2e5456,glint:0xfde79a},
  vesper:    {sun:0x9dbcd7,str:.24,dir:[42,74,-36],upper:0xacc5da,bounce:0xa47c60,ambient:.284,haze:0x121219,mist:.0198}
};
// The red channel separates high cloud from blue sky in the panorama.
// Stars use a world-fixed stereographic projection, so the weather slides
// in front of them and turning through the panorama seam stays continuous.
const moonlight=`
  float cover=smoothstep(.09,.73,clouds.r);
  float sky=smoothstep(.0,.26,high);
  float angle=length(p-sun);
  vec3 c=mix(haze,zenith,smoothstep(.01,.64,high));
  c+=glint*(.058*exp(-angle*3.1)+.29*exp(-angle*26.));
  if(detail>.5){
    vec2 grid=p.xz*79./(1.+high);
    vec3 h=fract(floor(grid).xyx*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yxz+33.33);
    vec3 dice=fract((h.xxy+h.yxx)*h.zyx);
    vec2 q=fract(grid)-(.24+.52*dice.xy);
    float dotSize=clamp(length(fwidth(grid))*.39,.024,.13);
    float spark=exp(-dot(q,q)/(dotSize*dotSize));
    c+=mix(glint,vec3(1.,.83,.74),dice.y)*spark*smoothstep(.94,1.,dice.z)*sky*.35;
  }
  if(angle<.038){
    vec3 east=normalize(cross(sun,vec3(0.,1.,0.)));
    vec2 q=vec2(dot(p,east),dot(p,cross(east,sun)))/.032;
    float r=length(q);
    float edge=1.-smoothstep(.95,1.04,r);
    float phase=sqrt(max(0.,1.-r*r));
    float maria=textureLod(day,vec2(.575,.77)+q*.075,1.).r;
    float albedo=(1.29-.91*maria)*smoothstep(-.095,.38,phase-.43*q.x-.16*q.y);
    c+=vec3(.85,.95,1.)*edge*albedo;
  }
  // Edge-lit clouds partially occlude the moon. Leave the horizon the same
  // colour as the exponential scene fog to hide the far terrain boundary.
  vec3 mist=glint*(.046+.074*luma+.18*exp(-angle*5.));
  c=mix(c,mist,cover*sky*.88);
  gl_FragColor=vec4(mix(c,vec3(.091,.147,.203),cold*.89),1.);
`;
function panorama(scene,profile,sun){
  const dome=new T.Mesh(new T.SphereGeometry(199,40,23),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    defines:profile.moon?{MOONLIT:1}:{},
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
        #ifdef MOONLIT
        ${moonlight}
        #else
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
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.name='Weather front';dome.renderOrder=profile.moon?30:-30;scene.add(dome);
  return dome;
}

// One narrow strip through the first row of trees. Depth testing lets
// figures emerge through it, and it fades away as the player approaches.
function groundMist(scene,sky){
  const {day,front}=sky.material.uniforms;
  const layer=new T.Mesh(new T.CylinderGeometry(45,45,4.8,96,1,true),new T.ShaderMaterial({
    uniforms:{day,front},side:T.DoubleSide,forceSinglePass:true,depthWrite:false,transparent:true,
    vertexShader:`
      varying vec2 site;
      varying float fade;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        site=uv;
        fade=smoothstep(8.,28.,length(p.xyz));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D day;
      uniform float front;
      varying vec2 site;
      varying float fade;
      void main(){
        vec2 q=vec2(site.x*3.+front*4.,.67+.135*site.y);
        float vapour=texture2D(day,q).r;
        float strength=fade*(.12+.28*vapour)*(1.-smoothstep(.17,.72+.25*vapour,site.y));
        gl_FragColor=vec4(.085,.14,.19,strength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  layer.position.y=1.65;
  layer.name='Forest mist';
  scene.add(layer);
  return layer;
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
  const haze=scene.fog.color.clone(),white=new T.Color(profile.moon?0x586b81:0xc7d8e3);
  const sky=hotel?null:panorama(scene,profile,sun),storm=hotel?null:snow(scene);
  const mist=profile.moon?groundMist(scene,sky):null;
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
    const ski=arena.id==='evergreen';
    const gust=ski?T.MathUtils.smoothstep(11-Math.abs(state.age%76-53),0,7):0;
    cold=T.MathUtils.damp(cold,whiteout?1:gust,1.5,dt);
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
    if(mist)mist.visible=mode>=2;
    sun.intensity=profile.str*(1-.52*cold);
    storm(t,mode,inside,ctrl,ski?.23+.77*cold:cold,renderer);
  }
  return {sky,advance};
}
