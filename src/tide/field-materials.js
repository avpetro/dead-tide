import * as T from 'three';
import {roads,trees,fields,buildings} from 'tide/county-land.js';

const maps=new Map(),materials=new Map(),pending=[];
const sources={
  pendant:'caged_hanging_light',asphalt:'asphalt_02',iron:'corrugated_iron',concrete:'concrete_floor_worn_02',
  dark_paneled_wood:'distressed_painted_planks',timber:'distressed_painted_planks',
  grass:'grass_bermuda_01',grassB:'grass_bermuda_01',tuft:'grass_medium_01',bush:'shrub_02',
  fern:'fern_02',stump:'tree_stump_01',bark:'bark_debris_01',rock:'rock_moss_set_01',
  stone:'rock_moss_set_01',crate:'wooden_crate_01',barrel:'barrel_03'
};
export const equipment=new Set([
  'dead_tree_trunk_02','grass_medium_02','shrub_04','weed_plant_02','power_box_01','fire_hydrant','metal_trash_can',
  'concrete_road_barrier_02','modular_industrial_pipes_01','exterior_aircon_unit','painted_wooden_bench',
  'industrial_caged_sconce','cement_bag','wooden_bookshelf_worn',
  'medical_box','metal_toolbox','ammo_box','metal_jerrycan_green','vintage_radio_transceiver',
  'portable_generator','hand_truck','industrial_storage_cart','metal_tool_chest','old_military_crate',
  'vintage_suitcase','pine_roots','rock_face_02','boulder_01','stone_fire_pit','flower_ursinia'
]);
let revision=0;
export function assetRevision(){return revision}
// Install complete neutral pixels first so a delayed map never turns the
// scene black. All surfaces sharing a scan reuse one decoded texture.
export function fieldMap(name,role=''){
  const file=name+role+'.webp';
  if(maps.has(file))return maps.get(file);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=role==='-arm'?'#ffe500':role==='-nh'?'#808080':'#c5bdad';
  ctx.fillRect(0,0,1,1);
  const texture=new T.Texture(canvas);
  if(!role)texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.needsUpdate=true;texture.name=file;maps.set(file,texture);
  const image=new Image();image.decoding='async';
  pending.push(new Promise(resolve=>{
    image.onload=()=>{
      // WebGL2 texStorage is immutable. A 1x1 bootstrap allocation must
      // be released before the scan's larger mip chain can be uploaded.
      texture.dispose();texture.image=image;texture.needsUpdate=true;revision++;resolve();
    };
    image.onerror=()=>{console.warn('Missing field scan',file);resolve()};
  }));
  image.src=window.fieldArt[file];
  return texture;
}

export function streamField(){
  for(const file of Object.keys(window.fieldArt)){
    if(file==='arcade.webp')continue;
    const match=file.match(/^(.+?)(-arm|-nh)?\.webp$/);
    if(match)fieldMap(match[1],match[2]||'');
  }
  return Promise.all(pending);
}

// Physical masks for compacted shoulders, foundations, organic litter
// and foot traffic. World coordinates make the detail stable across LODs.
let groundMask;
function soilMap(){
  if(groundMask)return groundMask;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d');
  // Three texels per metre. Road paint, asphalt and loam share the
  // terrain's depth sample even on the steep switchback to Pine Ridge.
  c.fillStyle='#050505';c.fillRect(0,0,2048,2048);c.scale(3,3);
  c.lineJoin=c.lineCap='round';
  for(const t of trees){
    const r=t.h*.34;
    c.fillStyle='#898989';c.beginPath();c.arc(t.x,t.z,r,0,Math.PI*2);c.fill();
  }
  for(const [x,z,w,d] of fields){c.fillStyle='#dddddd';c.fillRect(x-2,z-2,w+4,d+4)}
  for(const b of buildings){
    c.fillStyle='#aaaaaa';c.fillRect(b.x-b.w/2-1.5,b.z-b.d/2-1.5,b.w+3,b.d+3);
  }
  const paths=[...roads,[[400,476],[400,523]],[[373,490],[387,501],[406,496],[423,481]],[[364,146],[364,178]]];
  for(const [j,line] of paths.entries()){
    c.beginPath();
    for(const [x,z] of line)c.lineTo(x,z);
    const width=j>=roads.length?4:j===8?4:10;
    for(const [r,tint] of [[6,'#535353'],[3,'#9d9d9d'],[0,'#eeeeee']]){
      c.lineWidth=width+r;c.strokeStyle=tint;c.stroke();
    }
  }
  // Pack sky visibility into green. Soft boundaries follow the footprint
  // even when solar shadows are disabled or outside the local shadow map.
  const light=document.createElement('canvas');light.width=light.height=2048;
  const occlusion=light.getContext('2d');
  occlusion.fillStyle='white';occlusion.fillRect(0,0,2048,2048);
  occlusion.scale(3,3);
  for(const tree of trees){
    const r=tree.h*.41;
    const grad=occlusion.createRadialGradient(tree.x,tree.z,.19,tree.x,tree.z,r);
    grad.addColorStop(0,'rgba(0,0,0,.66)');grad.addColorStop(.33,'rgba(0,0,0,.29)');grad.addColorStop(1,'rgba(0,0,0,0)');
    occlusion.fillStyle=grad;occlusion.fillRect(tree.x-r,tree.z-r,r*2,r*2);
  }
  for(const b of buildings){
    for(let edge=3;edge>=0;edge--){
      const shade=69+edge*50;
      occlusion.fillStyle='rgb('+shade+','+shade+','+shade+')';
      occlusion.fillRect(b.x-b.w/2-edge,b.z-b.d/2-edge,b.w+2*edge,b.d+2*edge);
    }
  }
  const pixels=c.getImageData(0,0,2048,2048),sky=occlusion.getImageData(0,0,2048,2048).data;
  occlusion.fillStyle='black';occlusion.fillRect(0,0,700,700);
  occlusion.lineJoin='round';occlusion.lineCap='round';
  function drawPaths(paint){
    occlusion.strokeStyle=paint?'#00ff00':'#ff0000';
    occlusion.setLineDash(paint?[4.6,6.3]:[]);
    for(const [i,path] of roads.entries()){
      if(i===8)continue; // farm track
      occlusion.lineWidth=paint?.25:10;
      occlusion.beginPath();
      for(const [x,z] of path)occlusion.lineTo(x,z);
      occlusion.stroke();
    }
  }
  drawPaths(false);
  occlusion.globalCompositeOperation='lighter';drawPaths(true);
  const road=occlusion.getImageData(0,0,2048,2048).data;
  // Canvas alpha stays opaque through the upload. The low half of blue
  // describes asphalt coverage and the upper half adds faded lane paint.
  for(let i=0;i<sky.length;i+=4){
    pixels.data[i+1]=sky[i];
    pixels.data[i+2]=(road[i]+road[i+1])>>1;
  }
  c.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;map.anisotropy=4;
  return groundMask=map;
}

const surfaceGLSL=`
  varying vec3 terrainPosition;
  varying vec3 surfaceAxis;
  varying vec3 surfacePoint;
  uniform sampler2D channels;
  uniform float weather;
  // Lattice offsets change sample phase without stretching the texture
  // derivatives. Use analytic gradients so tile boundaries keep their mips.
  vec2 phase(vec2 p){
    vec3 h=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    return fract((h.xx+h.yz)*h.zy);
  }
  vec3 phaseBlend(sampler2D tex, vec2 uv) {
    vec2 cell=floor(uv*.42),t=smoothstep(.1,.9,fract(uv*.42));
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    vec3 a=textureGrad(tex,uv+phase(cell),dx,dy).rgb;
    vec3 b=textureGrad(tex,uv+phase(cell+vec2(1,0)),dx,dy).rgb;
    vec3 c=textureGrad(tex,uv+phase(cell+vec2(0,1)),dx,dy).rgb;
    vec3 d=textureGrad(tex,uv+phase(cell+vec2(1,1)),dx,dy).rgb;
    return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);
  }
  vec3 projectStone(sampler2D tex,vec3 pos,vec3 axis){
    vec3 w=pow(abs(axis),vec3(5.));
    w/=max(.0001,dot(w,vec3(1.)));
    return texture2D(tex,pos.zy).rgb*w.x+texture2D(tex,pos.xz).rgb*w.y+texture2D(tex,pos.xy).rgb*w.z;
  }`;
// Expose cooler stone on steep banks and the outer ridges.
const bluffGLSL=`
  vec2 outerDistance=abs(terrainPosition.xz-320.)-320.;
  float edge=smoothstep(0.,35.,max(outerDistance.x,outerDistance.y));
  float grade=1.-surfaceAxis.y;
  float cliff=max(edge*.75,smoothstep(.08,.42,grade));
  float ridge=smoothstep(2.,39.,terrainPosition.y);
  albedo*=mix(vec3(.84,.89,.94),vec3(.45,.63,.57),ridge);
  float channel=13.+37.*sqrt(max(0.,1.-pow(abs((terrainPosition.z-121.)/86.),2.)));
  float bank=abs(terrainPosition.x-479.-9.*sin((terrainPosition.z-320.)*.017))-channel;
  if(bank<5.){
    vec3 stone=texture2D(beach,terrainPosition.xz*.49).rgb;
    float stony=1.-smoothstep(.64,3.7,bank+1.5*stone.r);
    albedo=mix(albedo,stone*mix(.34,.91,smoothstep(.15,2.5,bank)),stony);
  }
  if(cliff>.02){
    vec3 stone=projectStone(scree,terrainPosition*.11,surfaceAxis);
    albedo=mix(albedo,vec3(.49,.56,.54)*(.035+dot(stone,vec3(.33))),cliff);
  }`;
const roadGLSL=`
  float paved=wear.b*2.;
  float cover=smoothstep(.09,.94,paved);
  vec2 paveUV=terrainPosition.xz*.18;
  vec3 surface=texture2D(pavement,paveUV).rgb;
  vec3 lane=vec3(.68,.57,.38)*max(0.,paved-1.);
  diffuseColor.rgb=mix(diffuseColor.rgb,surface*(.83+.63*albedo.g)+lane,cover);`;
const terrainGLSL=`
  uniform sampler2D soil,loam,scree,beach,loamNormal,loamArm,pavement,roadNormal,roadArm;
  vec2 p=terrainPosition.xz;
  vec2 landUV=p*.164;
  // Height-dependent transition from scanned grass into exposed soil.
  vec3 macro=texture2D(map,p*.0091).rgb;
  vec3 n1=texture2D(normalMap,landUV).rgb;
  vec3 n2=texture2D(loamNormal,landUV*1.26).rgb;
  vec3 wear=texture2D(soil,p*(3./2048.)).rgb;
  float erosion=texture2D(soil,p*(3./2048.)+(macro.rg-.1)*.007).r;
  float wet=smoothstep(.28,.86,erosion+.49*(n2.b-n1.b)+.42*(macro.r-.1));
  vec3 albedo=mix(phaseBlend(map,landUV)*vec3(1.,1.42,.87),texture2D(loam,landUV*1.26).rgb,wet);
  ${bluffGLSL}
  diffuseColor.rgb*=albedo*(.79+1.95*macro.rgb);
  vec3 packedNH=mix(n1,n2,wet);
  vec3 arm=mix(texture2D(channels,landUV).rgb,texture2D(loamArm,landUV*1.26).rgb,wet);
  ${roadGLSL}
  packedNH=mix(packedNH,texture2D(roadNormal,paveUV).rgb,cover);
  arm=mix(arm,texture2D(roadArm,paveUV).rgb,cover);
  float shelter=wear.g;
  arm.r*=shelter*(1.-.24*wet);
`;
// Separate GLSL declarations from the main function.
const split=terrainGLSL.indexOf('vec2 p=');
const rain={value:0};
// Project the fixed fixtures once. Separate street and roof irradiance
// prevents lights along the skybridges from shining through the deck.
const pools={value:null},dusk={value:0};
export function bakeFixtures(fixtures){
  if(pools.value)return;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='black';ctx.fillRect(0,0,1024,1024);
  ctx.scale(1.5,1.5);ctx.globalCompositeOperation='lighter';
  for(const {x,y,z,r} of fixtures){
    if(y>14)continue;
    const gradient=ctx.createRadialGradient(x,z,0,x,z,r);
    const rgb=y>=8?'0,204,0':'241,0,0';
    for(const [t,power] of [[0,1],[.22,.79],[.52,.29],[.8,.06],[1,0]])
      gradient.addColorStop(t,'rgba('+rgb+','+power+')');
    ctx.fillStyle=gradient;ctx.fillRect(x-r,z-r,2*r,2*r);
  }
  const map=new T.CanvasTexture(canvas);
  map.flipY=false;pools.value=map;
}
export function rainfall(amount,day=1){rain.value=amount;dusk.value=(1-day)**2}
export function fieldMaterial(key){
  if(materials.has(key))return materials.get(key);
  const id=sources[key]||key,land=key==='grass_ground',prop=equipment.has(key)||['pendant','crate','barrel','grass','grassB','tuft','bush','rock','stone','fern','stump','bark'].includes(key);
  const leaves=['shrub_04','grass_medium_02','weed_plant_02','flower_ursinia','grass','grassB','tuft','bush','fern'].includes(key);
  const map=fieldMap(id),normalMap=fieldMap(id,'-nh'),arm=fieldMap(id,'-arm');
  if(land||key==='asphalt')map.anisotropy=4;
  const m=new T.MeshStandardMaterial({map,normalMap,vertexColors:land,metalness:1,roughness:1,
    side:leaves?T.DoubleSide:T.FrontSide,alphaTest:leaves?.19:0});
  if(leaves)m.emissive.setHex(0x141e0e);
  if(key==='pendant'||key==='industrial_caged_sconce'){
    m.emissiveMap=fieldMap(id+'-lit');m.emissiveMap.flipY=false;
    m.emissive.setHex(0xffcc86);m.emissiveIntensity=3;
  }
  m.normalScale.setScalar(land?.77:prop?.66:.86);
  if(prop)map.flipY=normalMap.flipY=arm.flipY=false;

  const extra=land?{scree:{value:fieldMap('gray_rocks')},beach:{value:fieldMap('dry_river_pebbles')},pavement:{value:fieldMap('asphalt_02')},roadNormal:{value:fieldMap('asphalt_02','-nh')},
    roadArm:{value:fieldMap('asphalt_02','-arm')},soil:{value:soilMap()},loam:{value:fieldMap('forest_ground_04')},
    loamNormal:{value:fieldMap('forest_ground_04','-nh')},loamArm:{value:fieldMap('forest_ground_04','-arm')}}:key==='concrete'?{shelterMap:{value:soilMap()}}:{};
  const scale={green_metal_rust:.44,concrete_moss:.26,gravel_ground_01:.46,factory_brick:.29,rough_linen:.93,asphalt:.18,concrete:.21,red_bricks_02:.285,grey_roof_01:.28,leafy_grass:.34,withered_grass:.62,iron:.36,distressed_painted_planks:.28}[key]||.37;
  m.customProgramCacheKey=()=>'field/'+(prop?'scan':key);
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,extra,{channels:{value:arm},weather:rain});
    const architecture=!land&&!prop;
    // Evaluate terrain at the mesh vertices to leave headroom for PBR
    // texture units. Long walls and decks sample per pixel instead.
    if(!prop)Object.assign(s.uniforms,{pools,dusk});
    const declaration=land?'varying float lampEnergy;':architecture?'uniform sampler2D pools;':'';
    const warm=prop?'':`
      if(dusk>.001){
        ${land?'float power=lampEnergy;':`
        vec2 radiance=texture2D(pools,terrainPosition.xz*(3./2048.)).rg;
        float power=mix(radiance.r,radiance.g,smoothstep(4.,7.,terrainPosition.y))
                    *(1.-smoothstep(9.,13.,terrainPosition.y));`}
        totalEmissiveRadiance+=dusk*power*vec3(1.,.48,.145)*(.055+2.9*diffuseColor.rgb);
      }`;
    const declarations='uniform float dusk;'+declaration+(land?terrainGLSL.slice(0,split):key==='concrete'?'uniform sampler2D shelterMap;':'');
    const shelter=key==='concrete'?`
      float roof=texture2D(shelterMap,terrainPosition.xz*(3./2048.)).g;
      diffuseColor.rgb*=mix(1.,roof,smoothstep(.8,1.,surfaceAxis.y)*(1.-smoothstep(.2,.6,terrainPosition.y)));
    `:'';
    const project=architecture?`
      vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      surfacePoint=position*dim*${scale};
      surfaceAxis=normal;
      terrainPosition=(instanceMatrix*vec4(position,1.)).xyz;
      vec2 span=abs(normal.y)>.7?dim.xz:(abs(normal.z)>.7?dim.xy:dim.zy);
      ${key==='iron'||key==='withered_grass'?'if(abs(normal.y)<.7)span.x=dim.x*3.141593;':''}
      ${key==='leafy_grass'?'span=dim.xz;':''}
      vMapUv=uv*span*${scale}+fract(instanceMatrix[3].xz*.137);
      vNormalMapUv=vMapUv;`:land?`
      terrainPosition=position;
      surfaceAxis=normal;
      vNormalMapUv=position.xz*.164;`:'';
    s.vertexShader='varying vec3 terrainPosition,surfaceAxis,surfacePoint;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n'+project);
    if(land)s.vertexShader='uniform sampler2D pools; varying float lampEnergy;\n'+s.vertexShader
      .replace('terrainPosition=position;','terrainPosition=position;lampEnergy=texture2D(pools,position.xz*(3./2048.)).r;');
    const simple=s.fragmentShader.includes('#define LAMBERT');
    const body=land?terrainGLSL.slice(split):prop?`
      #include <map_fragment>
      vec3 packedNH=texture2D(normalMap,vNormalMapUv).rgb;
      vec3 arm=texture2D(channels,vMapUv).rgb;`:`
      vec3 packedNH=texture2D(normalMap,vNormalMapUv).rgb;
      vec3 eyeDirection=normalize(vViewPosition);
      vec3 dx=dFdx(vViewPosition),dy=dFdy(vViewPosition);
      vec2 parallax=dFdx(vMapUv)*dot(eyeDirection,dx)/max(.00001,dot(dx,dx))+
                    dFdy(vMapUv)*dot(eyeDirection,dy)/max(.00001,dot(dy,dy));
      vec2 q=vMapUv+(packedNH.b-.5)*.058*parallax*(1.-smoothstep(5.,24.,length(vViewPosition)));
      vec3 base=${key==='asphalt'||key==='mud_forest'?'phaseBlend(map,q)':key==='concrete'?'projectStone(map,surfacePoint,surfaceAxis)':'texture2D(map,q).rgb'};
      vec3 arm=texture2D(channels,q).rgb;
      float chips=smoothstep(.15,.8,packedNH.b+.12*arm.r);
      float dirt=1.-smoothstep(.05,.95,terrainPosition.y+.24*chips);
      float streak=texture2D(map,q*vec2(.317,.105)).r;
      diffuseColor.rgb*=base*vec3(${key==='distressed_painted_planks'?'2.35':key==='asphalt'?'1.24':key==='timber'?'1.76':'1.12'})*(.88+.43*streak);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.62,.55),dirt*(1.-chips));
      arm.r*=.86+.14*chips;`;
    if(simple){
      // On a CPU rasterizer, avoid the BRDF and derivative tangent frame.
      // Keep the albedo, ambient occlusion and the painted ground transition.
      s.vertexShader=s.vertexShader.replaceAll('vNormalMapUv=vMapUv;','').replace('vNormalMapUv=position.xz*.164;','');
      const albedo=land?`
        vec2 st=terrainPosition.xz;
        vec3 wear=texture2D(soil,st*(3./2048.)).rgb;
        float wet=smoothstep(.23,.92,wear.r);
        vec3 grass=texture2D(map,st*.164).rgb*vec3(1.,1.42,.87);
        vec3 albedo=mix(grass,texture2D(loam,st*.21).rgb,wet);
        ${bluffGLSL}
        diffuseColor.rgb*=albedo*(.87+.78*grass.r)*wear.g;
        ${roadGLSL}`:prop?`
        #include <map_fragment>
        diffuseColor.rgb*=mix(.44,1.,texture2D(channels,vMapUv).r)*${leaves?'1.52':'1.'};`:`
        vec3 scan=texture2D(map,vMapUv).rgb;
        float mud=1.-smoothstep(0.,.96,terrainPosition.y+.15*scan.r);
        diffuseColor.rgb*=scan*${key==='distressed_painted_planks'?'2.35':key==='asphalt'?'1.24':key==='timber'?'1.76':'1.12'}*
          mix(.58,1.,texture2D(channels,vMapUv).r)*(1.-.25*mud);`;
      s.fragmentShader=surfaceGLSL+declarations+'\n'+s.fragmentShader
        .replace('#include <map_fragment>',albedo+shelter+warm+'\n diffuseColor.rgb*=1.-weather*.15;');
      return;
    }
    s.fragmentShader=surfaceGLSL+declarations+'\n'+s.fragmentShader
      .replace('#include <map_fragment>',body+shelter+warm+(leaves?'\n diffuseColor.rgb*=1.5;':'')+'\n diffuseColor.rgb*=1.-weather*.15;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(arm.g*(1.-weather*.44),.21,1.);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=arm.b;')
      .replace('#include <normal_fragment_maps>',`
        vec2 slope=packedNH.rg*2.-1.;
        vec3 detail=vec3(slope*normalScale,sqrt(max(.001,1.-dot(slope,slope))));
        normal=normalize(tbn*detail);`)
      .replace('#include <aomap_fragment>',`
        reflectedLight.indirectDiffuse*=mix(.17,1.,arm.r);
        reflectedLight.indirectSpecular*=mix(.47,1.,arm.r);
        `);
  };
  materials.set(key,m);
  return m;
}

// Preserve all surface assignments. Constrained devices use the same scan,
// UV layout and occlusion data with simpler diffuse lighting.
export function scalableSurfaces(root,geometryFor){
  const pairs=new Map(),draws=[];
  root.traverse(o=>{
    const m=o.material;
    if(!m?.isMeshStandardMaterial||!m.customProgramCacheKey().startsWith('field/'))return;
    if(!pairs.has(m)){
      const fast=new T.MeshLambertMaterial({map:m.map,
        side:m.side,vertexColors:m.vertexColors,alphaTest:m.alphaTest,emissive:m.emissive,
        emissiveMap:m.emissiveMap,emissiveIntensity:m.emissiveIntensity});
      fast.onBeforeCompile=m.onBeforeCompile;
      fast.customProgramCacheKey=()=>m.customProgramCacheKey()+'/fast';
      pairs.set(m,fast);
    }
    const geo=o.geometry;
    const prefix='Poly Haven / ';
    const scan=geo.name.startsWith(prefix)?geo.name.slice(prefix.length):null;
    const reduced=scan&&geometryFor(scan+'Low');
    draws.push([o,m,pairs.get(m),geo,reduced||geo]);
  });
  return (lite,software=false)=>{
    // This mask is a uniform, so Three's regular material map pass
    // cannot change its filtering when software rasterization is active.
    const taps=lite&&software?1:4;
    if(groundMask&&groundMask.anisotropy!==taps){
      groundMask.anisotropy=taps;groundMask.needsUpdate=true;
    }
    for(const [o,m,f,geo,reduced] of draws){
      o.material=lite?f:m;
      o.geometry=lite?reduced:geo;
    }
  };
}
