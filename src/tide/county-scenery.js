import {center,spacing,segments} from 'tide/highlands.js';
import {districts} from 'tide/county-districts.js';
import {relays} from 'tide/lantern.js';
import {indoorProps,district,festival} from 'tide/lantern-view.js';
import {fieldMaterial,fieldMap} from 'tide/field-materials.js';
import {undergrowth,meadow} from 'tide/field-props.js';
import * as T from 'three';
import {sceneryBatches,tiledSurface} from 'tide/county-batches.js';
import {canopyMaterial} from 'tide/botany.js';
import {districtMesh} from 'tide/sculpt.js';
import {packProp,installPacks} from 'tide/packs.js';
import {places,bridges,fields,river,width,ground,trees,random,buildings,walls,stairs,decks,caches,guards,posts,nearRoad,water} from 'tide/county-land.js';

const PI=Math.PI,metal=0x34434a,cream=0xf2dfa8,timber=0x73472c,gold=0xffae2c,teal=0x12544f;
const geometries={box:new T.BoxGeometry(),round:new T.CylinderGeometry(.5,.5,1,12),lens:new T.SphereGeometry(.5,9,6),drum:new T.CylinderGeometry(.5,.5,1,36)};
// Taper both ends of each planted row into the ploughed soil. Instancing
// keeps the full field in one draw and avoids hundreds of flat end caps.
function furrow(){
  const mesh=new T.PlaneGeometry(1,1,6,10);
  mesh.rotateX(-Math.PI/2);
  const point=mesh.attributes.position;
  for(let i=0;i<point.count;i++){
    const x=point.getX(i),z=point.getZ(i);
    const arch=Math.max(0,1-4*x*x);
    const end=T.MathUtils.smoothstep(.5-Math.abs(z),0,.088);
    const crest=arch*end*(.77+.19*Math.sin(z*34+x*7));
    point.setY(i,crest-.07);
  }
  mesh.computeVertexNormals();
  return mesh;
}
geometries.furrow=furrow();
const matCache=new Map();
function material(key){
  if(['leafy_grass','withered_grass','asphalt','iron','concrete','dark_paneled_wood','timber','red_bricks_02','distressed_painted_planks','grey_roof_01','mud_forest'].includes(key))return fieldMaterial(key);
  if(key==='glass'||key==='litGlass'){
    if(!matCache.has(key)){
      const lit=key==='litGlass';
      const glass=new T.MeshStandardMaterial({metalness:.52,roughness:.21,envMapIntensity:1.28,
        emissive:lit?0xf9b968:0x081218,emissiveIntensity:lit?.76:.38});
      // Sash, seal, interior shades and edge grime on the same draw as
      // the glass, including independent variation per window.
      glass.userData.reflective=true;
      glass.customProgramCacheKey=()=>key;
      glass.onBeforeCompile=s=>{
        s.uniforms.dust={value:fieldMap('concrete_floor_worn_02')};
        s.vertexShader='varying vec2 pane;varying float blinds;\n'+s.vertexShader.replace('#include <uv_vertex>',`
          #include <uv_vertex>
          pane=uv;blinds=fract(dot(instanceMatrix[3].xyz,vec3(.471,.043,.217)));`);
        s.fragmentShader='varying vec2 pane;varying float blinds;uniform sampler2D dust;\n'+s.fragmentShader
          .replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 edge=min(pane,1.-pane);
            float mask=smoothstep(.031,.044,min(edge.x,edge.y))*smoothstep(.008,.016,abs(pane.x-.5))*
              smoothstep(.012,.023,abs(pane.y-.68));
            float blind=smoothstep(1.-blinds*.63,1.03-blinds*.63,pane.y)*step(.36,blinds);
            float grime=texture2D(dust,pane*vec2(.84,.45)+blinds).r;
            diffuseColor.rgb=mix(vec3(.036,.032,.027),diffuseColor.rgb*(.53+grime+blinds*.45),mask);
            diffuseColor.rgb+=vec3(.16,.123,.088)*blind*mask;
            totalEmissiveRadiance*=mask*(.35+.55*blinds)*(1.-.77*blind);`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.82,.145+.16*grime,mask);');
      };
      matCache.set(key,glass);
    }
    return matCache.get(key);
  }
  if(!matCache.has(key)){
    const opts={};
    if(key&&key!=='light'){
      const tex=new T.TextureLoader().load(window.art[key]);
      tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
      opts.map=tex;
    }
    const mat=key==='light'?new T.MeshBasicMaterial():new T.MeshLambertMaterial(opts);
    if(opts.map)mat.onBeforeCompile=s=>{
      s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
        vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vMapUv *= (abs(normal.y)>.7?dim.xz:(abs(normal.z)>.7?dim.xy:dim.zy))*.33;`);
    };
    matCache.set(key,mat);
  }
  return matCache.get(key);
}
// One draw per surface per group. Geometry and textures stay shared across
// nearby districts, distant silhouettes and vehicle models.
export function batch(root){
  const sources=new Map(),tmp=new T.Object3D();
  function part(kind,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,tex=''){
    if(!tex&&(c===timber||c===cream))tex=c===timber?'timber':'distressed_painted_planks';
    if(!tex&&c===0x25404a)tex='glass';
    if(!tex&&c===0x4a6c78)tex='glass';
    const id=kind+tex;
    if(!sources.has(id))sources.set(id,{kind,tex,items:[]});
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d);
    tmp.updateMatrix();
    const tint=new T.Color(c);
    if(tex==='asphalt')tint.setHex(0xc6c7c9);
    if(tex==='iron'||tex==='grey_roof_01'||tex==='red_bricks_02')tint.lerp(new T.Color(0xffffff),tex==='red_bricks_02'?.23:.58);
    if(tex==='leafy_grass')tint.multiplyScalar(1.34);
    if(tex==='timber'||tex==='distressed_painted_planks')tint.lerp(new T.Color(0xffdfc2),tex==='timber'?.21:.09);
    sources.get(id).items.push([tmp.matrix.clone(),tint]);
  }
  const box=(...args)=>part('box',...args);
  function beam(a,b,w,c){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    box(a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,w,w,Math.hypot(dx,dy,dz),c,-Math.atan2(dy,Math.hypot(dx,dz)),Math.atan2(dx,dz));
  }
  function finish(shadows=true){
    for(const {kind,tex,items} of sources.values()){
      const mesh=new T.InstancedMesh(geometries[kind],material(tex),items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      mesh.castShadow=shadows&&tex!=='light';mesh.receiveShadow=true;
      mesh.computeBoundingSphere();root.add(mesh);
    }
    sources.clear();
  }
  return {box,part,beam,finish};
}
function landscape(scene,sky){
  const rng=random(1984),extent=spacing*segments,geo=new T.PlaneGeometry(extent,extent,segments,segments);
  geo.rotateX(-PI/2);geo.translate(center,0,center);
  const pos=geo.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,ground(x,z)-(Math.abs(x-river(z))<width(z)-1?1.2:.028));
    const tint=new T.Color(0xd7e4c5).lerp(new T.Color(0x97a3a1),T.MathUtils.smoothstep(ground(x,z),19,56)).multiplyScalar(1.06+.19*Math.sin(x*.047+z*.033)+rng()*.32);
    colors.push(...tint.toArray());
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const land=new T.Mesh(geo,fieldMaterial('grass_ground'));
  land.receiveShadow=true;scene.add(land);
  const riverMesh=new T.BufferGeometry(),coords=[],indices=[],uv=[];
  for(let i=0;i<=212;i++){
    const z=i*5-50;
    for(const a of [-1,1]){
      const x=river(z)+a*(width(z)+2);
      coords.push(x,.014,z);uv.push(x/17,z/8);
    }
    if(i){const k=2*i;indices.push(k-2,k,k-1,k-1,k,k+1)}
  }
  riverMesh.setAttribute('position',new T.Float32BufferAttribute(coords,3));riverMesh.setIndex(indices);riverMesh.computeVertexNormals();
  riverMesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const ripple=new T.TextureLoader().load(window.art.NormalGL);
  ripple.wrapS=ripple.wrapT=T.RepeatWrapping;
  const surface=new T.MeshPhongMaterial({color:0x215561,specular:0xe2c494,shininess:42,normalMap:ripple});
  surface.normalScale.set(.52,.38);
  // Reflect the existing panorama into the ripples. No extra scene pass.
  const tide={value:0},skylight={value:1};
  surface.onBeforeCompile=s=>{
    s.uniforms.panorama={value:sky};s.uniforms.flow=tide;s.uniforms.skylight=skylight;
    s.fragmentShader='uniform sampler2D panorama;uniform float flow,skylight;\n'+s.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      vec2 ripple=texture2D(normalMap,vNormalMapUv+flow*vec2(.012,.017)).xy+
        texture2D(normalMap,vNormalMapUv.yx*vec2(1.48,1.17)+flow*vec2(-.011,.022)).yx-1.;
      normal=normalize(tbn*vec3(ripple*.87,1.));`)
    .replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      reflected.y=abs(reflected.y);
      vec3 cloud=texture2D(panorama,equirectUv(reflected)).rgb;
      vec3 glint=cloud*cloud/max(vec3(.09),1.-cloud*cloud);
      float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      float facing=1.-smoothstep(.0,.23,reflected.y);
      glint=mix(glint,vec3(.15,.24,.29),.67*facing);
      outgoingLight=mix(outgoingLight,glint*skylight*.62,.095+.77*fresnel);
      #include <opaque_fragment>`);
  };
  const lake=new T.Mesh(riverMesh,surface);
  scene.add(lake);
  const {box,part,finish}=batch(scene);
  for(const {x,z,w,d} of buildings){
    box(x,.024,z,w,.09,d,0xcdbda8,0,0,0,'concrete');
  }

  // Three concentric folded ridges. Atmospheric colour is baked per
  // vertex so the whole horizon doesn't flatten into the fog colour.
  const verts=[],faces=[],paint=[];
  for(let band=0;band<3;band++){
    const N=544,levels=6,start=verts.length/3;
    for(let i=0;i<N;i++){
      const a=2*PI*i/N,t=a+band*.82;
      const ridge=(102+band*148)*(1+.25*Math.cos(5*t)+.2*Math.sin(9*t)+.06*Math.sin(36*t)+rng()*.096);
      for(let j=0;j<levels;j++){
        const f=j/(levels-1),r=708+band*355+178*f+65*Math.cos(t*25)+rng()*18;
        const y=-63+(ridge+63)*f;
        verts.push(center+r*Math.sin(a),y,center+r*Math.cos(a));
        const c=new T.Color([0x496764,0x758c99,0xa7bed0][band]);
        c.lerp(new T.Color(0xb9cace),.37*(1-f)).multiplyScalar(.84+.12*Math.sin(t*55)+.15*rng());
        if(y>435+rng()*80)c.lerp(new T.Color(0xfce4d9),.82);
        paint.push(c.r,c.g,c.b);
        if(j){const k=start+i*levels+j,l=start+((i+1)%N)*levels+j;faces.push(k-1,l-1,k,k,l-1,l)}
      }
    }
  }
  const peaks=new T.BufferGeometry();
  peaks.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  peaks.setAttribute('color',new T.Float32BufferAttribute(paint,3));peaks.setIndex(faces);
  const ridge=new T.Mesh(peaks,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}));
  // Fade the bottom of the mountain layers into the same horizon as the
  // tree impostors. Without that blend distant trees appear as white cuts.
  const haze={value:new T.Color()};
  ridge.material.onBeforeCompile=s=>{
    s.uniforms.haze=haze;
    s.vertexShader='varying float hazeWeight;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      hazeWeight=1.-smoothstep(0.,164.,position.y);
    `);
    s.fragmentShader='varying float hazeWeight;uniform vec3 haze;\n'+s.fragmentShader
      .replace('#include <fog_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,hazeWeight);');
  };
  ridge.userData.haze=haze;
  ridge.name='County ridgeline';scene.add(ridge);
  // Pavement follows the terrain in the land shader. Only bridge
  // decks need separate geometry over the recessed riverbed.
  for(const z of bridges){
    const len=width(z)*2+13;
    box(river(z),-.113,z,len,.3,10,0x92958b,0,0,0,'concrete');
    for(const side of [-1,1])box(river(z),.052,z+4.46*side,len,.02,.16,cream);
  }
  for(const [x,z,w,d] of fields){
    box(x+w/2,.01,z+d/2,w,.15,d,0xe8b56c,0,0,0,'mud_forest');
    // The south end is the cut headland. Keep hay off the crop rows,
    // roads and other bales. Every roll sits on the soil at its radius.
    const cut=24;
    for(let k=1;k<w-1;k+=2.4){
      const h=.24+rng()*.14;
      const length=d-cut-rng()*2.65;
      part('furrow',x+k,.085,z+.5*length,2.25,h,length,rng()<.5?0xabb15a:0xc1ae73,0,0,0,'leafy_grass');
    }
    for(let k=3;k<w-3;k+=6){
      const px=x+k+rng(),pz=z+d-3-rng()*18;
      if(nearRoad(px,pz,8)||water(px,pz))continue;
      const r=.77+.16*rng(),a=rng()*.42;
      part('drum',px,.084+r,pz,2*r,1.98,2*r,0xe8c084,0,a,PI/2,'withered_grass');
      for(const band of [-.69,.69]){
        part('drum',px+band*Math.cos(a),.084+r,pz-band*Math.sin(a),2*r+.012,.032,2*r+.012,timber,0,a,PI/2,'withered_grass');
      }
    }
  }

  box(605,.04,424,42,.16,386,0x49515a,0,0,0,'asphalt');
  box(550,.019,440,80,.1,120,0x919398,0,0,0,'concrete');
  for(let i=247;i<610;i+=30)box(605,.15,i,1,.035,13,cream);
  for(const s of [-1,1]){
    box(605+s*19,.14,424,.4,.034,386,cream);
    for(let k=232;k<615;k+=22)box(605+s*22,.31,k,.55,.5,.55,0xffd78a,0,0,0,'light');
  }
  finish(false);
  // Fill foreground depth before the full-screen grass and the horizon.
  land.renderOrder=2;lake.renderOrder=1;ridge.renderOrder=3;
  const surfaces=[tiledSurface(land,54),tiledSurface(ridge,270),tiledSurface(lake,54)];
  return (frustum,time,day,local)=>{
    surfaces[0](local);surfaces[1](frustum);surfaces[2](local);
    const visible=riverMesh.drawRange.count>0;
    if(visible){tide.value=time;skylight.value=.065+day*.96}
    return visible;
  };
}
// Build shared canopy and trunk batches once for the entire county.
function grove(root,items,detail=false){
  const tr=new T.Object3D();
  for(const fall of [false,true]){
    const rows=items.filter(a=>a.fall===fall);
    const name='botany-'+(fall?'elm':'fir')+(detail?'':'-far');
    if(!rows.length)continue;
    for(const leaf of [false,true]){
      const geo=districtMesh(name+(leaf?'-leaves':'-wood'));
      const mesh=new T.InstancedMesh(geo,leaf?foliage:bark,rows.length);
      mesh.castShadow=mesh.receiveShadow=true;
      rows.forEach(({x,z,h},i)=>{
        tr.position.set(x,ground(x,z)-.13,z);
        tr.scale.setScalar(h/geo.boundingBox.max.y);
        if(!leaf)tr.scale.multiplyScalar(geo.boundingBox.max.y/districtMesh(name+'-leaves').boundingBox.max.y);
        tr.rotation.y=x*.84;tr.updateMatrix();
        mesh.setMatrixAt(i,tr.matrix);
        mesh.setColorAt(i,new T.Color(leaf?fall?0xffb646:0xb1ccac:0xc7b49b));
      });
      mesh.computeBoundingSphere();root.add(mesh);
    }
  }
}
const foliage=canopyMaterial(false),bark=new T.MeshLambertMaterial({vertexColors:true});
// A little transmitted sky light prevents backlit branches from collapsing
// into a black silhouette. Keep the original atlas and vertex pigmentation.
foliage.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    diffuseColor.rgb*=vec3(1.62,1.84,1.56);
    totalEmissiveRadiance+=diffuseColor.rgb*.086;
  `);
};
// The Blender trunks have no UV unwrap. Project bark in local metres so
// the grain follows each trunk and its branches as the instance turns.
bark.onBeforeCompile=s=>{
  s.uniforms.bark={value:fieldMap('pine_bark')};
  s.vertexShader='varying vec3 woodPosition,woodAxis;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    woodPosition=position*length(instanceMatrix[0].xyz)*.65;
    woodAxis=normal;`);
  s.fragmentShader='uniform sampler2D bark;varying vec3 woodPosition,woodAxis;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 w=pow(abs(woodAxis),vec3(5.));w/=max(.0001,dot(w,vec3(1.)));
    vec3 fibre=w.x*texture2D(bark,woodPosition.zy).rgb+
               w.y*texture2D(bark,woodPosition.xz).rgb+
               w.z*texture2D(bark,woodPosition.xy).rgb;
    diffuseColor.rgb*=.11+fibre*5.4;`);
};
// The distant treeline is a view of the same Blender trees used up close.
// Bake it once after the leaf atlas loads. Turning the camera or crossing a
// sector never constructs a new mesh or decodes another image.
function forest(scene,renderer){
  const near=new T.Group();
  near.userData.trees=true;scene.add(near);
  grove(near,trees);
  const target=new T.WebGLRenderTarget(1024,512,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
  const mat=new T.MeshBasicMaterial({map:target.texture,alphaTest:.24});
  // Each plane stays upright, and turns toward the eye. Tilt the crown
  // toward an aircraft so that the trees keep their footprint from above.
  mat.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
      vec3 base=instanceMatrix[3].xyz;
      vec3 toEye=cameraPosition-base;
      vec3 side=normalize(vec3(toEye.z+.0001,0.,-toEye.x));
      vec3 top=normalize(cross(normalize(toEye),side));
      float h=instanceMatrix[1].y;
      vec3 pos=base+h*(side*position.x+mix(vec3(0.,1.,0.),top,.75)*position.y);
      vec4 mvPosition=viewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*mvPosition;`);
  };
  // Use complementary screen coverage at a tree's own root distance.
  // The pattern stays fixed across frames. Neither a tile change nor
  // a camera turn can drop a whole stand of trees in a single frame.
  const cut={value:96};
  function fade(material,distant){
    const before=material.onBeforeCompile,base=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>base+'/canopy'+distant;
    material.onBeforeCompile=function(s,r){
      before.call(this,s,r);
      s.uniforms.cut=cut;
      s.vertexShader='uniform float cut; varying float treeFade;\n'+s.vertexShader
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec2 offsetRoot=instanceMatrix[3].xz-cameraPosition.xz;
          treeFade=smoothstep(cut-12.,cut+12.,length(offsetRoot));`);
      s.fragmentShader='varying float treeFade;\n'+s.fragmentShader
        .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
          float coverage=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(coverage ${distant?'>=':'<'} treeFade)discard;`);
      if(distant)s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
        float mist=clamp(vFogDepth*fogDensity/2.62,0.,1.);
        float haze=1.-exp(-mist*mist*2.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*.86,haze);
        if(coverage<smoothstep(.7,.96,mist))discard;`);
    };
  }
  const treated=new Map();
  for(const obj of near.children){
    if(!treated.has(obj.material)){
      const clone=obj.material.clone();
      clone.onBeforeCompile=obj.material.onBeforeCompile;
      if(clone.map){clone.alphaTest=.24;clone.alphaToCoverage=true}
      fade(clone,false);treated.set(obj.material,clone);
    }
    obj.material=treated.get(obj.material);
  }
  fade(mat,true);
  const matrix=new T.Matrix4(),color=new T.Color();
  for(const fall of [false,true]){
    const rows=trees.filter(a=>a.fall===fall);
    const geo=new T.PlaneGeometry(1.25,1.25);
    geo.translate(0,.5,0);
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,(uv.getX(i)+(fall?1:0))*.5);
    const mesh=new T.InstancedMesh(geo,mat,rows.length);
    mesh.name='County treeline';
    for(const [i,a] of rows.entries()){
      matrix.makeScale(a.h,a.h,a.h);matrix.setPosition(a.x,ground(a.x,a.z)-.13,a.z);
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color.setScalar(.94+.15*Math.sin(a.z*4+a.x)));
    }
    scene.add(mesh);
  }
  let ready=false;
  function bake(){
    const stage=new T.Scene(),cam=new T.OrthographicCamera(-10,30,18,-2,.1,90);
    cam.position.z=35;
    const sun=new T.DirectionalLight(0xffdeae,2.9);sun.position.set(-4,7,4);
    stage.add(sun,new T.HemisphereLight(0xfff5e1,0x879da4,1.86));
    grove(stage,[{x:0,z:0,h:16,fall:false},{x:20,z:0,h:16,fall:true}]);
    renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();
    renderer.render(stage,cam);
    renderer.setRenderTarget(null);renderer.setClearColor(0,1);
    for(const child of stage.children)if(child.isInstancedMesh)child.dispose();
    ready=true;
  }
  return (day,lite)=>{
    if(!ready&&foliage.map.image?.width)bake();
    cut.value=ready?(lite?62:96):1e6;
    mat.color.setScalar(.19+.66*day);
    return ready;
  };
}
function construction(scene){
  const clutter=places.map(()=>new T.Group());
  for(const group of clutter)scene.add(group);
  const b=batch(scene),{part,box,beam}=b;
  const rng=random(867);
  const accents=[],scans=undergrowth(scene);
  const prop=(key,x,y,z,h,r=0)=>{
    if(key==='oakFall'||key==='pine')accents.push({x,z,h,fall:key==='oakFall'});
    else{
      let ix=0;
      for(let i=1;i<places.length;i++)if(Math.hypot(x-places[ix].x,z-places[ix].z)>Math.hypot(x-places[i].x,z-places[i].z))ix=i;
      if(!scans.place(key,x,y,z,h,r))packProp(clutter[ix],key,x,y,z,h,r);
    }
  };
  const lamp=(x,y,z,w=.22,h=.31)=>{
    part('lens',x,y,z,w,h,w,0xffd693,0,0,0,'light');
    part('round',x,y+.44*h,z,w*.66,h*.38,w*.66,metal);
  };
  for(const q of walls){
    const {type,x,z,w,d,h}=q;
    const cityPaint=[0xa27057,0x9e9585,0x99584b,0xc4906c,0x765953][Math.abs(Math.floor((x+z*3)/56))%5];
    const paint={rowhouse:[0x913d36,0x597574,0xbb8852,0x547088][Math.floor(x+z)%4],fence:0x966e48,city:cityPaint,house:0xebe0c0,barn:0xcb4533,shelter:0x8d9b9b,hangar:0xa76149}[type];
    box(x,q.base+h*.5,z,w,h,d,paint,0,0,0,type==='city'||type==='rowhouse'?'red_bricks_02':type==='shelter'?'concrete':'distressed_painted_planks');
    if(type==='fence'){
      for(let i=0;i<Math.max(w,d);i+=1.9)box(x+(w>d?i-w/2:0),1.36,z+(d>w?i-d/2:0),.49,2.9+rng()*.42,.49,timber);
    }
  }
  for(const a of buildings){
    const {x,z,w,d,h,type}=a;
    if(type==='silo'){
      part('drum',x,h/2,z,w,h,d,0x9caba9,0,0,0,'iron');
      for(let i=0;i<=h;i+=2)part('drum',x,i,z,w+.22,.12,d+.22,metal);
      continue;
    }
    const city=type==='city'||type==='control',shed=type==='barn'||type==='house';
    if(!a.open)box(x,h/2,z,w,h,d,0xbec6ba,0,0,0,'concrete');
    box(x,h-.19,z,w+1,.38,d+1,metal,0,0,0,'iron');
    if(shed||type==='hangar'){
      const edge=z+d/2;
      for(const side of [-1,1]){
        for(const t of [-1,1]){
          box(x+side*w/2,h*.5,z+t*d/2,.37,h+.18,.39,cream);
          part('round',x+side*(w/2+.23),h*.48,z+t*(d/2-.35),.145,h*.96,.145,metal);
        }
        box(x+side*(w/2+.25),h-.15,z,.23,.25,d+.5,metal);
        for(let j=2;j<d-2;j+=4){
          const rz=z-d/2+j,rx=x+side*(w/2+.21),wy=h*.53;
          box(rx,wy,rz,.11,1.8,2.39,timber);
          box(rx+side*.065,wy,rz,.045,1.61,2.19,0x25404a,0,0,0,'glass');
          box(rx+side*.13,wy-.91,rz,.36,.13,2.51,timber);
          for(const col of [-.38,.38])box(rx+side*.12,wy,rz+col,.068,1.62,.067,cream);
          box(rx+side*.12,wy,rz,.068,.064,2.2,cream);
        }
      }
      for(const sx of [-1,1]){
        box(x+sx*3.3,1.65,edge+.29,.24,3.3,.26,metal);
        box(x+sx*3.3,3.31,edge+.43,.14,.12,.54,metal);
      }
      box(x,3.55,edge+.51,7.28,.16,1.08,metal,.08,0,0,'iron');
      prop('pendant',x,3.16,edge+.5,.28);
      for(const row of [-.28,0,.28]){
        const rz=z+row*d;
        for(const sign of [-1,1])part('round',x+.55*sign,h-.58,rz,.022,.45,.022,metal);
        prop('pendant',x,h-1.09,rz,.31);
      }
    }
    if(type==='barn'){
      for(const s of [-1,1]){
        for(let k=0;k<4;k++)box(x+s*(4+2.5*k),3.85,z+d/2+.18,.27,7.8,.29,cream);
        for(const k of [1,-1])beam([x+s*4,4+3.7*k,z+d/2+.44],[x+s*11.5,4-3.7*k,z+d/2+.44],.18,cream);
        prop('bush',x+s*11,0,z+d/2+2,1.22);

      }
      box(x,6,z+d/2+.25,4,2,.17,0x2c4546);
      box(x,5,z+d/2+.41,4.42,.19,.53,timber);
      box(x,7.09,z+d/2+.37,4.42,.22,.61,timber);
      for(let j=-1;j<=1;j++){
        box(x+j*1.19,6,z+d/2+.54,.056,1.72,.06,metal);
        box(x+j*1.19,6,z+d/2+.54,1.02,.075,.06,metal);
      }
      for(let s of [-1,1])for(let i=0;i<4;i++){
        box(x+s*4.68,.86+i*1.92,z+d/2+.54,1.42,.15,.07,metal);
        part('round',x+s*4,.86+i*1.92,z+d/2+.57,.13,.36,.13,metal);
      }
      for(let k=-1;k<2;k++)box(x+1.19*k,6,z+d/2+.39,.97,1.66,.22,0x745444,0,0,0,'litGlass');
      for(let i=0;i<16;i++){
        const a=[360+i*4.9,5.4+Math.cos(i*PI/4)*.9,499];
        if(i===0||i===5||i===11||i===15)box(a[0],3.4,499,.18,6.9,.18,timber);
        if(i)beam([a[0]-4.9,5.4+Math.cos((i-1)*PI/4)*.9,499],a,.041,metal);
        lamp(a[0],a[1]-.14,a[2],.26,.36);
      }
    }

    if(shed){
      for(const side of [-1,1]){
        for(let i=0;i<Math.ceil(w/.42);i++){
          const dx=-w/2+.21+i*.42,rise=(w*.5-Math.abs(dx))*.49;
          if(rise>.02)box(x+dx,h+rise/2,z+side*d/2,.425,rise,.25,type==='barn'?0xab4838:0xdac7a5,0,0,0,'distressed_painted_planks');
        }
        for(const s of [-1,1])beam([x,h+w*.244,z+side*(d*.5+.95)],[x+s*w*.53,h-.38,z+side*(d*.5+.95)],.29,cream);
      }
      for(const s of [-1,1]){
        box(x+s*w*.25,h+w*.121,z,w*.59,.4,d+2,metal,0,0,-s*.46,'grey_roof_01');
        box(x+s*3.45,h/2,z+d/2+.22,.52,h,.44,cream);
        beam([x+s*w/2,h,z+d/2+.36],[x,h+w*.24,z+d/2+.36],.36,cream);
      }

      box(x,h-.35,z+d/2+.25,w+.3,.42,.4,cream);
      box(x,h+w*.244+.1,z,.43,.21,d+2.1,metal,0,0,0,'iron');
    }
    if(city){
      if(type==='city'){
        const cloth=[teal,0xc56038,0xa79850,0x344c60][Math.floor(rng()*4)];
        box(x,3.6,z+d/2+.53,13,.2,1.05,cloth,.18);
        for(const j of [-14,-8,8,14]){
          box(x+j,1.65,z+d/2+.43,4.85,3.1,.25,0x4a6c78);
          box(x+j,1.65,z+d/2+.62,.14,3.1,.18,cream);
          box(x+j,3.49,z+d/2+.7,5.3,.19,1.25,cloth);
        }
        for(const s of [-1,1]){
          box(x+s*16.9,h/2,z+d/2+.15,.8,h,.56,0xccb595);
          box(x+s*16.9,h/2,z-d/2-.15,.8,h,.56,0xccb595);
          prop('oakFall',x+s*15,0,z-21,8.5);
          prop('bush',x+s*15,0,z-19,1.17);
        }
        box(x,.12,z,38,.15,37,0xbfb8ab,0,0,0,'concrete');
        for(let f=1;f<h/4;f++)box(x,f*4,z,w,.26,d,metal);
        for(const side of [-1,1]){
          part('round',x+side*16.14,h/2,z+d/2+.28,.207,h,.207,metal);
          box(x+side*17.9,h+.48,z,.38,.96,d,0x825343,0,0,0,'red_bricks_02');
          box(x+side*17.9,h+1,z,.56,.145,d,0xafa295);
          for(let j=-14;j<=14;j+=7){
            box(x+18.5*side,.61,z+j,.56,.92,2.24,0xb6b1a6,0,0,0,'concrete');
            prop('bush',x+18.5*side,1.04,z+j,.69,side);
          }
        }
        for(let j=-2;j<=2;j++){
          box(x+21,.103,z+2*j,5.4,.05,.92,cream);
        }
      }

      for(let j=2.6;j<h-1;j+=4){
        for(const s of [-1,1])for(let k=-w/2+2;k<w/2;k+=3.5){
          const color=rng()<.17?0x665347:0x25404a;
          const key=color===0x665347?'litGlass':'glass';
          if(j<12){
            if(Math.abs(k)>4||j>4)box(x+k,j-1.13,z+s*(d/2+.33),2.07,.145,.59,0xb3aaa0);
            box(x+s*(w/2+.33),j-1.13,z+k,.59,.145,2.04,0xb3aaa0);
          }
          if(Math.abs(k)>4||j>4)box(x+k,j,z+s*(d/2+.25),1.85,2.18,.25,color,0,0,0,key);
          box(x+s*(w/2+.25),j,z+k,.25,2.18,1.8,color,0,0,0,key);
        }
        if(j>4)box(x,j+1.48,z,w+.9,.23,d+.9,0x847775);
      }
      prop('duct',x+4,h,z+Math.min(8,d*.32),1.8);
      if(type==='city'&&((x+z)/56)%3<1)prop('waterTower',x+6,h,z-9,7.5);
      prop('streetlamp',x-18,0,z+25,6);
      prop('car',x+10,0,z+24,1.65,PI/2);

    }
    if(type==='shelter'||type==='house'){
      box(x,.004,z,w-.3,.07,d-.38,timber,0,0,0,'dark_paneled_wood');
      prop('table',x,0,z-2,1);prop('radio',x,1,z-2,.38);
    }
    if(type==='barn'||type==='hangar'){
      for(const s of [-1,1])for(let k=0;k<6;k++){
        if(type==='hangar'&&(k===1||k===4)){
          const a=x+s*(w*.5-2.6),b=z-d/2+3+k*3;
          prop(k===1?'metal_tool_chest':'industrial_storage_cart',a,x>500?.07:.056,b,k===1?.92:1.25,-s*PI/2);
          prop('hand_truck',a,x>500?.07:.056,b+1.6,1.4,-s*1.4);
        }
        box(x+s*(w*.5-1),h*.5,z-d/2+k*d/5,.72,h,.62,timber);
      }
    }
    if(a.open){
      lamp(x,3.8,z+d/2+.45,1.7,.23);
      box(x,(h+3.4)/2,z+d/2,6.4,h-3.4,.35,metal);
    }
  }
  for(const a of decks){
    box(a.x,a.y-.12,a.z,a.w,.23,a.d,a.y===8?0x8c674a:0xe2d9cf,0,0,0,'dark_paneled_wood');
  }
  for(const {x,y,z,w,d} of guards){
    if(y===8&&Math.max(w,d)>=30)continue; // suspension bridges have cable rails
    const length=Math.max(w,d),along=w>d,n=Math.ceil(length/2.9);
    for(const j of [.56,1.07])box(x,y+j,z,w,.105,d,y<1?timber:metal);
    for(let k=0;k<=n;k++){
      const t=length*(k/n-.5);
      box(x+(along?t:0),y+.54,z+(along?0:t),.128,1.11,.128,metal);
    }
  }
  for(const {x,z,y,yaw} of posts){
    const s=yaw?1:-1;
    box(x,y+.59,z+s*.52,.44,1.18,.44,metal);
    box(x,y+1.04,z+s*.52,1.55,.18,.81,0x476459);
    box(x,y+1.25,z+s*.62,.53,.31,.64,0x223335);
    for(const x0 of [-.11,.11])box(x+x0,y+1.32,z+s*1.04,.14,.14,.98,metal);
    for(const side of [-1,1]){
      box(x+side*.69,y+1.28,z+s*.67,.27,.42,.48,0x31695e);
      lamp(x+side*.69,y+1.49,z+s*.67,.12,.1);
    }
    box(x,y+.96,z+s*1.21,3.12,.11,.7,timber);
  }
  const steps=new T.Group();
  steps.userData.range=145;scene.add(steps);
  const stair=batch(steps);
  for(const {points} of stairs){
    const base=points[0];
    // Tie landings to a continuous steel frame.
    for(const dx of [-2,10])for(const dz of [-3.34,.94]){
      const height=points.at(-1).y-base.y;
      box(base.x+dx,base.y+height*.5,base.z+dz,.17,height,.17,metal);
    }
    // Yellow threshold stripes and a rail light mark each usable entrance.
    for(let j=0;j<3;j++)box(base.x-.24-j*.23,base.y+.035,base.z,.12,.03,2.15,gold);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      if(!dx){
        const side=a.x>base.x?1:-1;
        box(a.x+side,b.y-.13,(a.z+b.z)/2,2.2,.26,Math.abs(dz)+2.1,timber,0,0,0,'distressed_painted_planks');
        continue;
      }
      for(let j=0;j<20;j++){
        const t=(j+.5)/20;
        stair.box(a.x+dx*t,a.y+4*t-.09,a.z,.405,.21,2.1,j===0||j===19?gold:0xad9476);
      }
      // Stringers give the silhouette continuity beyond the tread range.
      for(const side of [-1,1]){
        const z=a.z+side;
        beam([a.x,a.y-.14,z],[b.x,b.y-.14,z],.18,metal);
        stair.beam([a.x,a.y+1,z],[b.x,b.y+1,z],.08,metal);
        for(let j=0;j<=4;j++)stair.box(a.x+dx*j/4,a.y+.5+j,z,.08,1.06,.08,metal);
      }
      lamp(b.x,b.y+1.07,b.z+1,.17,.17);
    }
  }
  stair.finish();
  districts(scene,b,prop,lamp);
  for(const s of [-1,1])for(const k of [-1,1]){
    box(364+s*5,35,138+k*5,.7,28,.7,timber);
    for(let i=0;i<4;i++){
      beam([364+s*5,21+i*7,138+k*5],[364-s*5,28+i*7,138+k*5],.38,timber);
      beam([364+s*5,21+i*7,138+k*5],[364+s*5,28+i*7,138-k*5],.38,timber);
    }
  }
  for(const [x,y,z] of [[364,49,138],[423,20,468],[569,24,421]]){
    for(const s of [-1,1])for(const t of [-1,1])box(x+s*5.2,y+1.6,z+t*4,.25,3.2,.25,timber);
    box(x,y+3.25,z,11.2,.45,9.5,teal,0,0,0,'iron');box(x,y+5,z,.11,5,.11,metal);
    box(x,y+.56,z-4,8,1.12,.26,teal);lamp(x,y+2.9,z);
    prop('table',x+1,y,z-2,.91);prop('radio',x+1,y+.93,z-2,.46);
  }
  for(const {x,z} of places){
    const y=ground(x,z);
    box(x-1.6,y+2.6,z,.12,5.2,.12,metal);
    lamp(x-1.6,y+5.2,z);
    prop('barrel',x-2,y,z+1,1);
    for(let i=0;i<80;i++){
      const a=rng()*2*PI,r=35+rng()*50,tx=x+Math.cos(a)*r,tz=z+Math.sin(a)*r;
      if(!water(tx,tz)&&!nearRoad(tx,tz,8)&&x!==184&&x!==540)prop(i%4?'grass':'fern',tx,ground(tx,tz),tz,.3+rng()*.7,a);
    }
  }
  for(const s of [-1,1]){
    {
      box(374+4.4*s,2.5,490.74,1.57,1.91,.18,timber);
      box(374+4.4*s,1.54,490.92,1.79,.17,.42,timber);
      box(374+4.4*s,2.5,490.84,1.2,1.65,.11,0x25404a,0,0,0,'glass');
      box(374+4.4*s,2.5,490.9,.07,1.7,.05,timber);
      box(374+4.4*s,2.5,490.9,1.33,.07,.05,timber);
    }
    for(let i=0;i<8;i++){
      const p=400+s*9,z=494+i*2.1;
      box(p,.34,z,1.93,.64,1.71,0xaf9b87,0,0,0,'mud_forest');
      for(const q of [-1,1]){
        box(p+q*.97,.39,z,.09,.77,1.8,timber);
        box(p,.39,z+q*.88,1.93,.77,.08,timber);
      }
      prop('bush',400+s*9,.66,494+i*2.1,1);
    }
  }
  for(const [x,z] of [[372,504],[368,464],[435,499],[450,471],[412,443],[344,128],[362,307],[521,476]]){
    prop('oakFall',x,ground(x,z),z,12.2,rng()*6);
  }

  for(let i=0;i<16;i++){
    const x=361+i*2;
    prop(i%3?'bush':'pot',x,0,513,.76);
  }
  for(let i=0;i<4;i++){
    const x=430+i*2.2;
    box(x,1.45,494,1.85,2.9,6,0x537979);
    box(x,3,494,2.2,.14,6.25,cream);
    box(x,1.45,497.1,.1,2.9,.14,cream);
  }
  // Set dressings framing each approach.
  for(const [x,z] of [[360,454],[361,498],[439,484],[424,512],[381,514],[342,151],[381,156],[350,136],[354,314],[518,459]]){
    const y=ground(x,z);
    prop('pine',x,y,z,14+rng()*6);
    for(let i=0;i<6;i++){
      const a=x+rng()*11-5,b=z+rng()*10-5;
      if(!nearRoad(a,b,6)&&!caches.some(c=>Math.hypot(c.x-a,c.z-b)<2))
        prop(i%3?'bush':'rocks',a,ground(a,b),b,.4+rng()*1.12,i*2);
    }
  }
  for(let j=0;j<135;j++){
    const x=357+rng()*86,z=458+rng()*56;
    if((x>392&&x<408)||z<483&&x>380&&x<420)continue;
    prop('grass',x,0,z,.12+rng()*.38,rng()*6);
  }
  for(const i of [0,2]){
    const {x,z,angle}=relays[i];
    if(i===0)prop('portable_generator',x,.058,z,1.08,angle);
    else{
      prop('old_military_crate',x,.06,z,.54,angle);
      prop('vintage_radio_transceiver',x,.6,z,.26,angle);
    }
  }
  // South gate, relief supplies and a marked corridor to the bus.
  for(const s of [-1,1]){
    const x=292.5+s*4.5,z=483.1+s*4.2;
    box(x,3.54,z,1.4,7.2,3.2,0xba7654,0,0,0,'red_bricks_02');
    box(x,7.25,z,1.63,.42,3.46,cream,0,0,0,'concrete');
    lamp(x,7.77,z,.59,.68);
    for(let i=0;i<4;i++){
      prop('crate',292.5+s*5.7,.09,490+i*1.6,1.12,i*.08);
      if(i%2)prop('barrel',292.5+s*7.4,.09,490+i*1.6,1);
    }
  }
  for(const dy of [5.3,6.7])beam([288,dy,478.9],[297,dy,487.3],.23,metal);
  for(const [x,z] of [[245,381],[207,398],[297,454],[298,458],[286,460]]){
    prop('industrial_storage_cart',x,.07,z-.64,1.27,Math.PI/2);
    prop('hand_truck',x-.98,.07,z,1.36,-.22);
  }
  for(const [x,z] of [[283,467],[280,464],[318,450],[315,479],[276,463],[318,446],[289,442],[305,440]]){
    prop('bush',x,.12,z,1.65,1.4);prop('fern',x-1,.14,z-.4,.34);
  }
  scans.finish();grove(scene,accents,true);
  b.finish();
  // The canvas pack comes with solid vertex colours but no UVs. Project
  // each panel in metres so the weave stays continuous across its faces.
  const canvas=fieldMaterial('rough_linen');
  canvas.side=T.DoubleSide;
  for(const group of clutter){
    installPacks(group,{id:'county'});
    for(const mesh of group.children)if(/\/(tent|awning)$/.test(mesh.name)){
      const geo=mesh.geometry;
      if(!geo.attributes.uv){
        const {position:p,normal:n}=geo.attributes,uv=[];
        for(let i=0;i<p.count;i++){
          const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));
          uv.push(a>b&&a>c?p.getZ(i):p.getX(i),b>a&&b>c?p.getZ(i):p.getY(i));
        }
        geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      }
      mesh.material=canvas;
      for(let i=0;i<mesh.count;i++){
        mesh.setColorAt(i,new T.Color(mesh.name.endsWith('/awning')?0x879d86:i%2?0x9c895b:0x788161));
      }
    }
  }
  return p=>clutter.forEach((group,i)=>{
    group.visible=Math.hypot(p.x-places[i].x,p.z-places[i].z)<places[i].radius+180;
  });
}
export function buildWorld(scene,renderer,sky){
  const surfaces=landscape(scene,sky),sites=construction(scene),woods=forest(scene,renderer);
  indoorProps(scene);festival(scene,batch);
  const row=district(scene);
  const batches=sceneryBatches(scene),meadowBlades=meadow(scene);
  const local=new T.Frustum();
  return (eye,far,frustum,shadow,mask,day,time,lite,signal)=>{
    // Match the actual culling plane to the atmospheric fade. Keep the
    // mountain backdrop and the terrain extending under the horizon.
    local.copy(frustum);
    local.planes[4].constant=far-local.planes[4].normal.dot(eye);
    row(eye,local,shadow,lite,day,signal);
    sites(eye);meadowBlades(eye,lite);const waterVisible=surfaces(frustum,time,day,local);
    batches(local,shadow,mask,eye,woods(day,lite),lite);
    return waterVisible&&Math.abs(eye.x-river(eye.z))<width(eye.z)+85;
  };
}
