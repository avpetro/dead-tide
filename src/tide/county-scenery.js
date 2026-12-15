import * as T from 'three';
import {sceneryBatches,tiledSurface} from 'tide/county-batches.js';
import {canopyMaterial} from 'tide/botany.js';
import {districtMesh} from 'tide/sculpt.js';
import {packProp,installPacks} from 'tide/packs.js';
import {places,roads,fields,river,width,ground,trees,random,buildings,walls,stairs,decks,caches,nearRoad,water} from 'tide/county-land.js';

const PI=Math.PI,metal=0x34434a,cream=0xf2dfa8,timber=0x73472c,gold=0xffae2c,teal=0x12544f;
const geometries={box:new T.BoxGeometry(),round:new T.CylinderGeometry(.5,.5,1,12)};
const matCache=new Map();
function material(key){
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
    const id=kind+tex;
    if(!sources.has(id))sources.set(id,{kind,tex,items:[]});
    tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz,'YXZ');tmp.scale.set(w,h,d);
    tmp.updateMatrix();
    sources.get(id).items.push([tmp.matrix.clone(),new T.Color(c)]);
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
  const rng=random(1984),geo=new T.PlaneGeometry(3200,3200,160,160);
  geo.rotateX(-PI/2);geo.translate(1000,-.025,1000);
  const pos=geo.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    pos.setY(i,ground(x,z)-(Math.abs(x-river(z))<width(z)?1.2:.03));
    const tint=new T.Color(0x9db97d).multiplyScalar(1.25+.19*Math.sin(x*.047+z*.033)+rng()*.32);
    colors.push(...tint.toArray());
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const tex=new T.TextureLoader().load(window.art.leafy_grass);
  tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(400,400);tex.anisotropy=4;
  const land=new T.Mesh(geo,new T.MeshLambertMaterial({map:tex,vertexColors:true}));
  land.receiveShadow=true;scene.add(land);
  const riverMesh=new T.BufferGeometry(),coords=[],indices=[],uv=[];
  for(let i=0;i<=420;i++){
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
  surface.onBeforeCompile=s=>{
    s.uniforms.panorama={value:sky};
    s.fragmentShader='uniform sampler2D panorama;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec3 glint=texture2D(panorama,equirectUv(reflected)).rgb;
      float fresnel=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      outgoingLight+=glint*(.15+.5*fresnel)*max(.08,reflectedLight.indirectDiffuse.g*4.);
      #include <opaque_fragment>`);
  };
  const lake=new T.Mesh(riverMesh,surface);
  scene.add(lake);
  const {box,part,finish}=batch(scene);
  // Gravel shoulders and the wider Millbrook street grid.
  box(870,.01,920,298,.07,293,0xbacad2,0,0,0,'concrete');
  for(const dx of [-142,-84,-28,28,84,142]){
    box(870+dx,.044,920,11,.048,290,0x56514a);
    box(870,.046,920+dx,292,.049,11,0x56514a);
  }
  for(const [x,z,w,d] of [[400,495,13,45],[902,376,27,26],[1490,1463,44,44],[400,468,24,27],[374,484,14,13]]){
    box(x,.024,z,w,.09,d,0xad9580,0,0,0,'concrete');
  }

  // Three concentric folded ridges. Atmospheric colour is baked per
  // vertex so the whole horizon doesn't flatten into the fog colour.
  const verts=[],faces=[],paint=[];
  for(let band=0;band<3;band++){
    const N=544,levels=6,start=verts.length/3;
    for(let i=0;i<N;i++){
      const a=2*PI*i/N,t=a+band*.82;
      const ridge=(142+band*150)*(1+.25*Math.cos(5*t)+.2*Math.sin(9*t)+.06*Math.sin(36*t)+rng()*.096);
      for(let j=0;j<levels;j++){
        const f=j/(levels-1),r=1750+band*500+200*f+65*Math.cos(t*25)+rng()*18;
        const y=-63+(ridge+63)*f;
        verts.push(1000+r*Math.sin(a),y,1000+r*Math.cos(a));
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
  ridge.name='County ridgeline';scene.add(ridge);
  for(const [i,r] of roads.entries()){
    const w=i===8?3.9:10;
    for(let j=1;j<r.length;j++){
      const [x,z]=r[j-1],dx=r[j][0]-x,dz=r[j][1]-z;
      const len=Math.hypot(dx,dz),n=Math.ceil(len/12),yaw=Math.atan2(dx,dz);
      for(let k=0;k<n;k++){
        const a=x+dx*(k+.5)/n,b=z+dz*(k+.5)/n,h=ground(a,b),pitch=-Math.atan2(ground(a+dx/n,b+dz/n)-h,len/n);
        const bridge=Math.abs(a-river(b))<width(b)+7;
        box(a,h-.1,b,w,.37,len/n/Math.cos(pitch)+.4,bridge?0x797775:i===8?0xa8926d:0x575c61,pitch,yaw,0,'concrete');
        if(i!==8)box(a,h+.103,b,.19,.032,5.5,cream,pitch,yaw);
        if(bridge)for(const s of [-1,1]){
          box(a,h+.93,b+s*(w/2-.1),12.2,.18,.18,metal);
          box(a,h+.5,b+s*(w/2-.1),.25,1,.25,metal);
        }
      }
    }
  }
  for(const [x,z,w,d] of fields){
    box(x+w/2,.01,z+d/2,w,.15,d,0xe8b56c,0,0,0,'mud_forest');
    for(let k=1;k<w;k+=2.4)box(x+k,.19,z+d/2,1.68,.39,d,rng()<.5?0xb0903d:0xbf9c40);
    for(let i=0;i<35;i++)part('round',x+rng()*w,.95,z+rng()*d,1.9,2.2,1.9,0xefbd67,0,.32,PI/2);
  }
  for(let i=0;i<340;i++){
    const z=rng()*2000,x=river(z)+(rng()-.5)*width(z)*1.8;
    box(x,.03,z,rng()*6+.4,.016,.12,0x86cbd3);
  }
  box(1600,.04,1500,42,.16,952,0x49515a,0,0,0,'concrete');
  box(1550,.019,1500,95,.1,170,0x919398,0,0,0,'concrete');
  for(let i=1070;i<1960;i+=30)box(1600,.15,i,1,.035,13,cream);
  for(const s of [-1,1]){
    box(1600+s*19,.14,1500,.4,.034,951,cream);
    for(let k=1040;k<1980;k+=22)box(1600+s*22,.31,k,.55,.5,.55,0xffd78a,0,0,0,'light');
  }
  finish(false);
  // Fill foreground depth before the full-screen grass and the horizon.
  land.renderOrder=2;lake.renderOrder=1;ridge.renderOrder=3;
  const surfaces=[tiledSurface(land,160),tiledSurface(ridge,270),tiledSurface(lake,160)];
  return frustum=>{for(const update of surfaces)update(frustum)};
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
// The distant treeline is a view of the same Blender trees used up close.
// Bake it once after the leaf atlas loads. Turning the camera or crossing a
// sector never constructs a new mesh or decodes another image.
function forest(scene,renderer){
  const near=new T.Group();
  near.userData.trees=true;scene.add(near);
  grove(near,trees);
  const target=new T.WebGLRenderTarget(1024,512,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
  const mat=new T.MeshBasicMaterial({map:target.texture,alphaTest:.35});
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
  return day=>{
    if(!ready&&foliage.map.image?.width)bake();
    mat.color.setScalar(.25+.75*day);
    return ready;
  };
}
function construction(scene){
  const clutter=places.map(()=>new T.Group());
  for(const group of clutter)scene.add(group);
  const b=batch(scene),{part,box,beam}=b;
  const rng=random(867);
  const accents=[];
  const prop=(key,x,y,z,h,r=0)=>{
    if(key==='oakFall'||key==='pine')accents.push({x,z,h,fall:key==='oakFall'});
    else{
      let ix=0;
      for(let i=1;i<places.length;i++)if(Math.hypot(x-places[ix].x,z-places[ix].z)>Math.hypot(x-places[i].x,z-places[i].z))ix=i;
      packProp(clutter[ix],key,x,y,z,h,r);
    }
  };
  const lamp=(x,y,z,w=.27,h=.46)=>box(x,y,z,w,h,.25,0xffc062,0,0,0,'light');
  for(const q of walls){
    const {type,x,z,w,d,h}=q;
    const paint={fence:0x966e48,city:0xd68a68,house:0xebe0c0,barn:0xcb4533,shelter:0x8d9b9b,hangar:0xa76149}[type];
    box(x,h*.5,z,w,h,d,paint,0,0,0,type==='city'?'red_bricks_02':type==='shelter'?'concrete':'distressed_painted_planks');
    if(type==='fence'){
      for(let i=0;i<Math.max(w,d);i+=1.9)box(x+(w>d?i-w/2:0),1.36,z+(d>w?i-d/2:0),.49,2.9+rng()*.42,.49,timber);
    }
  }
  for(const a of buildings){
    const {x,z,w,d,h,type}=a;
    if(type==='silo'){
      part('round',x,h/2,z,w,h,d,0x9caba9,0,0,0,'iron');
      for(let i=0;i<=h;i+=2)part('round',x,i,z,w+.22,.12,d+.22,metal);
      continue;
    }
    const city=type==='city'||type==='control',shed=type==='barn'||type==='house';
    if(!a.open)box(x,h/2,z,w,h,d,0xbec6ba,0,0,0,'concrete');
    box(x,h-.19,z,w+1,.38,d+1,metal);
    if(type==='barn'){
      for(const s of [-1,1]){
        for(let k=0;k<4;k++)box(x+s*(4+2.5*k),3.85,z+d/2+.18,.27,7.8,.29,cream);
        for(const k of [1,-1])beam([x+s*4,4+3.7*k,z+d/2+.44],[x+s*11.5,4-3.7*k,z+d/2+.44],.18,cream);
        prop('bush',x+s*11,0,z+d/2+2,1.22);
        prop('barrel',x+s*6,0,z+d/2+1.35,1.5);
        for(let k=0;k<5;k++)box(x+s*9,1+k*.06,z-8+k*3,3,2.4,2.4,0xd29c4a);
      }
      box(x,6,z+d/2+.25,4,2,.17,0x2c4546);
      for(let k=-1;k<2;k++)box(x+1.19*k,6,z+d/2+.39,.97,1.66,.22,0xffbf6b,0,0,0,'light');
      for(let i=0;i<16;i++){
        const a=[360+i*4.9,5.4+Math.cos(i*PI/4)*.9,499];
        if(i===0||i===5||i===11||i===15)box(a[0],3.4,499,.18,6.9,.18,timber);
        if(i)beam([a[0]-4.9,5.4+Math.cos((i-1)*PI/4)*.9,499],a,.041,metal);
        lamp(a[0],a[1]-.14,a[2],.26,.36);
      }
    }

    if(shed){
      for(const s of [-1,1]){
        box(x+s*w*.25,h+w*.121,z,w*.59,.4,d+2,metal,0,0,-s*.46,'grey_roof_01');
        box(x+s*3.45,h/2,z+d/2+.22,.52,h,.44,cream);
        beam([x+s*w/2,h,z+d/2+.36],[x,h+w*.24,z+d/2+.36],.36,cream);
      }
      for(let i=0;i<11;i++)box(x,h+i*.022*w,z,w*(11-i)/11,w*.022,d,0x97291e);
      box(x,h-.35,z+d/2+.25,w+.3,.42,.4,cream);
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
        for(let j=-2;j<=2;j++){
          box(x+21,.103,z+2*j,5.4,.05,.92,cream);
        }
      }

      for(let j=2.6;j<h-1;j+=4){
        for(const s of [-1,1])for(let k=-w/2+2;k<w/2;k+=3.5){
          const color=rng()<.22?0xffbd65:0x25404a;
          const key=color===0xffbd65?'light':'';
          if(Math.abs(k)>4||j>4)box(x+k,j,z+s*(d/2+.25),1.85,2.18,.25,color,0,0,0,key);
          box(x+s*(w/2+.25),j,z+k,.25,2.18,1.8,color,0,0,0,key);
        }
        if(j>4)box(x,j+1.48,z,w+.9,.23,d+.9,0x847775);
      }
      prop('duct',x+4,h,z+8,1.8);
      prop('waterTower',x+6,h,z-9,7.5);
      prop('streetlamp',x-18,0,z+25,6);
      prop('car',x+10,0,z+24,1.65,PI/2);
      prop('bookcase',x-5,0,z-9,2);
      prop('sofa',x-7,0,z-4,1.3);
    }
    if(type==='shelter'||type==='house'){
      for(let i=0;i<3;i++){
        prop('bed',x-4,0,z-3+i*3,1.05,PI/2);
        prop('bookcase',x+5,0,z-3+i*2,2.1);
      }
      for(const side of [-1,1])box(x+6*side,.2,z,6,.29,22,timber,0,0,0,'distressed_painted_planks');
      prop('table',x,0,z-2,1);prop('radio',x,1,z-2,.38);
    }
    if(type==='barn'||type==='hangar'){
      for(const s of [-1,1])for(let k=0;k<6;k++){
        prop(k%2?'crate':'barrel',x+s*(w*.5-3),0,z-d/2+3+k*3,1.4);
        box(x+s*(w*.5-1),h*.5,z-d/2+k*d/5,.72,h,.62,timber);
      }
    }
    if(a.open){
      lamp(x,3.8,z+d/2+.45,1.7,.23);
      box(x,(h+3.4)/2,z+d/2,6.4,h-3.4,.35,metal);
    }
  }
  for(const a of decks){
    box(a.x,a.y-.12,a.z,a.w,.23,a.d,a.y===32?0x8c674a:0xe2d9cf,0,0,0,'dark_paneled_wood');
    if(a.w===76||a.y<1)for(const s of [-1,1]){
      box(a.x,a.y+.91,a.z+s*1.88,a.w,.13,.13,timber);
      for(let i=0;i<=a.w;i+=4)box(a.x-a.w/2+i,a.y+.51,a.z+s*1.88,.18,1,.18,timber);
    }
  }
  const steps=new T.Group();
  steps.userData.range=145;scene.add(steps);
  const stair=batch(steps);
  for(const {points} of stairs){
    const base=points[0];
    // Yellow threshold stripes and a rail light mark each usable entrance.
    for(let j=0;j<3;j++)box(base.x-.24-j*.23,base.y+.035,base.z,.12,.03,2.15,gold);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      if(!dx){
        const side=a.x>base.x?1:-1;
        box(a.x+side,b.y-.13,(a.z+b.z)/2,2.2,.26,Math.abs(dz)+2.1,timber,0,0,0,'distressed_painted_planks');
        if(i!==points.length-1){
          box(a.x+2*side,b.y+.94,(a.z+b.z)/2,.1,.12,Math.abs(dz)+2,metal);
        }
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
  for(const sx of [814,926]){
    for(const side of [-1,1]){
      if(side<0)box(sx,32.62,847,36,1.24,.28,0xb98667);
      else{
        box(sx-11.7,32.62,881,12.6,1.24,.28,0xb98667);
        box(sx+7.7,32.62,881,20.6,1.24,.28,0xb98667);
      }
      box(sx+side*17.5,32.62,854,.33,1.24,15,0xb98667);
    }
    prop('tent',sx+3,32,854,2.75);prop('sofa',sx-7,32,860,1.2);
    prop('table',sx-4,32,857,1.05);
    for(let j=-4;j<=4;j++)prop('bush',sx+3*j,32,849,.87);
  }
  for(const s of [-1,1])for(const k of [-1,1]){
    box(1680+s*5,89,360+k*5,.7,40,.7,timber);
    for(let i=0;i<5;i++){
      beam([1680+s*5,69+i*8,360+k*5],[1680-s*5,77+i*8,360+k*5],.38,timber);
      beam([1680+s*5,69+i*8,360+k*5],[1680+s*5,77+i*8,360-k*5],.38,timber);
    }
  }
  for(const [x,y,z] of [[1680,109,360],[423,20,468],[1570,24,1478]]){
    for(const s of [-1,1])for(const t of [-1,1])box(x+s*5.2,y+1.6,z+t*4,.25,3.2,.25,timber);
    box(x,y+3.25,z,9.5,.45,9.5,teal);box(x,y+5,z,.11,5,.11,metal);
    box(x,y+.56,z-4,8,1.12,.26,teal);lamp(x,y+2.9,z);
    prop('table',x+1,y,z-2,.91);prop('radio',x+1,y+.93,z-2,.46);
  }
  for(let i=0;i<23;i++){
    const x=951+i*13;
    box(x,6,264,12.9,14,6,0x848786,0,0,0,'concrete');
    box(x,4.9,267,9,10,.35,0xa7d9e0);lamp(x,13.35,264);
  }
  for(const {x,z} of places){
    const y=ground(x,z);
    box(x-1.6,y+2.6,z,.12,5.2,.12,metal);
    box(x,y+.44,z,2,.88,1.18,teal);
    box(x,y+.94,z,2.24,.14,1.33,timber);
    prop('radio',x,y+1,z,.62);lamp(x-1.6,y+5.2,z);
    for(let i=-1;i<=1;i++)box(x+.39*i,y+.48,z+.603,.125,.58,.045,gold,0,0,-.39);
    prop('barrel',x-2,y,z+1,1);prop('crate',x+2,y,z,1);
    for(let i=0;i<80;i++){
      const a=rng()*2*PI,r=35+rng()*50,tx=x+Math.cos(a)*r,tz=z+Math.sin(a)*r;
      if(!water(tx,tz)&&!nearRoad(tx,tz,8)&&x!==870&&x!==1520)prop(i%4?'grass':'fern',tx,ground(tx,tz),tz,.3+rng()*.7,a);
    }
  }
  for(const s of [-1,1]){
    {
      box(374+4.4*s,2.5,490.8,1.2,1.65,.12,0xe7ad6e,0,0,0,'light');
      box(374+4.4*s,2.5,490.9,.07,1.7,.05,timber);
      box(374+4.4*s,2.5,490.9,1.33,.07,.05,timber);
    }
    for(let i=0;i<8;i++){
      box(400+s*9,.37,494+i*2.1,2,.68,1.78,timber);
      prop('bush',400+s*9,.66,494+i*2.1,1);
    }
  }
  for(const [x,z] of [[372,504],[368,464],[435,499],[450,471],[412,443],[1660,349],[899,394],[1460,1510]]){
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
  for(const [x,z] of [[360,454],[361,498],[439,484],[424,512],[381,514],[1660,370],[1697,378],[1667,350],[898,380],[890,399],[1468,1510]]){
    const y=ground(x,z);
    prop('pine',x,y,z,14+rng()*6);
    for(let i=0;i<6;i++){
      const a=x+rng()*11-5,b=z+rng()*10-5;
      prop(i%3?'bush':'rocks',a,ground(a,b),b,.4+rng()*1.12,i*2);
    }
  }
  for(let j=0;j<135;j++){
    const x=357+rng()*86,z=458+rng()*56;
    if((x>392&&x<408)||z<483&&x>380&&x<420)continue;
    prop('grass',x,0,z,.12+rng()*.38,rng()*6);
  }
  grove(scene,accents,true);
  b.finish();for(const group of clutter)installPacks(group,{id:'county'});
  return p=>clutter.forEach((group,i)=>{
    group.visible=Math.hypot(p.x-places[i].x,p.z-places[i].z)<places[i].radius+180;
  });
}
export function buildWorld(scene,renderer,sky){
  const surfaces=landscape(scene,sky),sites=construction(scene),woods=forest(scene,renderer);
  const batches=sceneryBatches(scene);
  const local=new T.Frustum();
  return (eye,far,frustum,shadow,mask,day)=>{
    // Match the actual culling plane to the atmospheric fade. Keep the
    // mountain backdrop and the terrain extending under the horizon.
    local.copy(frustum);
    local.planes[4].constant=far-local.planes[4].normal.dot(eye);
    sites(eye);surfaces(frustum);
    batches(local,shadow,mask,eye,woods(day));
  };
}
