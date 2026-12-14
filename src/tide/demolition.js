// Static street geometry stays in material batches. Each building has its
// own three openings, shared between the visible and shadow passes.
import * as T from 'three';
import {roofHeight} from 'tide/roofs.js';
import {district} from 'tide/ruins.js';

const prelude=`
varying vec3 wallPoint;
uniform int openingCount;
uniform vec4 gash[3];
uniform vec2 approach[3];
`;
const clip=`
float soot = 1.;
for(int i=0;i<3;++i) {
  if (i>=openingCount) break;
  vec3 q=wallPoint-gash[i].xyz;
  float depth=dot(q.xz,approach[i]);
  if(q.y<.001 || q.y>3.7 || depth<-.48 || depth>.85) continue;
  float side=dot(q.xz,approach[i].yx);
  float notch=fract(sin(dot(floor(vec2(side*5.,q.y*6.)),vec2(13.1,7.8)))*4355.7);
  float edge=max(abs(side)-gash[i].w,q.y-3.58)+.205*(notch-.55);
  if(edge<0.) discard;
  soot=min(soot,.23+.77*smoothstep(.05,.55,edge));
}
`;
function clipped(base,uniforms){
  const m=base.clone(),before=base.onBeforeCompile,key=base.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-gash';
  m.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='varying vec3 wallPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwallPoint=position;');
    s.fragmentShader=prelude+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n'+clip)
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=soot;');
  };
  return m;
}

// Some Old Town walls and the small surface details share a mesh with the
// rest of the street. Divide its indices once and keep its GPU buffers.
function divide(mesh,buildings){
  const src=mesh.geometry,p=src.attributes.position,a=src.index.array;
  const sections=buildings.map(()=>[]),rest=[];
  for(let i=0;i<a.length;i+=3){
    const u=a[i],v=a[i+1],w=a[i+2];
    const x=(p.getX(u)+p.getX(v)+p.getX(w))/3,z=(p.getZ(u)+p.getZ(v)+p.getZ(w))/3;
    const j=buildings.findIndex(({h})=>x>=h.x0-.53&&x<=h.x1+.53&&z>=h.z0-.53&&z<=h.z1+.53);
    (j<0?rest:sections[j]).push(u,v,w);
  }
  if(rest.length===a.length)return;
  src.setIndex(rest);
  for(const [i,indices] of sections.entries())if(indices.length){
    const part=mesh.clone(),g=part.geometry=new T.BufferGeometry();
    Object.assign(g.attributes,src.attributes);
    g.setIndex(indices);buildings[i].bind(part);
  }
}

// Emit small surface details directly to a single indexed batch. Use
// world-space UVs so the same aggregate texture spans fine chips and slabs.
const cube=new T.BoxGeometry();
// Randomized, split faces keep the rubble from reading as stacked bricks.
const stoneShapes=Array.from({length:6},(_,i)=>{
  const g=cube.clone(),p=g.attributes.position;
  for(let j=0;j<p.count;j++){
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j),k=11*x+7*y+3*z+14*i;
    p.setXYZ(j,x+.19*Math.sin(k),y+.22*Math.cos(4*k),z+.18*Math.cos(k*7));
  }
  g.computeVertexNormals();return g;
});
function batch(){
  const pos=[],col=[],uv=[],nor=[],idx=[];
  const matrix=new T.Matrix4(),rotation=new T.Quaternion(),angles=new T.Euler(),color=new T.Color();
  const v=new T.Vector3(),n=new T.Vector3(),s=new T.Vector3();
  function add(g,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,wrap=false){
    const k=pos.length/3,a=g.attributes;
    color.set(c);
    rotation.setFromEuler(angles.set(rx,ry,rz,'YXZ'));
    matrix.compose(v.set(x,y,z),rotation,s.set(w,h,d));
    for(let i=0;i<a.position.count;i++){
      v.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
      n.fromBufferAttribute(a.normal,i).applyQuaternion(rotation);
      pos.push(v.x,v.y,v.z);nor.push(n.x,n.y,n.z);
      col.push(color.r,color.g,color.b);
      if(wrap)uv.push(a.uv.getX(i),a.uv.getY(i));
      else if(Math.abs(n.y)>.69)uv.push(.28*v.x,.28*v.z);
      else uv.push(.28*(v.x*n.z-v.z*n.x),.28*v.y);
    }
    for(const i of g.index.array)idx.push(k+i)
  }
  function mesh(mat){
    const g=new T.BufferGeometry();
    for(const [name,a] of Object.entries({position:pos,normal:nor,color:col,uv}))g.setAttribute(name,new T.Float32BufferAttribute(a,name==='uv'?2:3));
    g.setIndex(idx);
    const m=new T.Mesh(g,mat);m.receiveShadow=true;m.castShadow=true;
    return m;
  }
  return {box:add.bind(null,cube),add,mesh};
}

function ladderKit(box,l){
  const angle=Math.atan2(l.dx,l.dz);
  const rail=0xe6a134,bracket=0x353635,steel=0x817f71;
  function rung(x,y,z,w,h,d,c){
    box(l.x+x*l.dz+(z+.19)*l.dx,y,l.z-x*l.dx+(z+.19)*l.dz,w,h,d,c,0,angle);
  }
  for(const k of [-1,1]){
    const x=k*.405;
    rung(x,4.6,0,.084,9.08,.104,rail);
    rung(x,9.12,-.28,.085,.096,.62,rail);
    rung(x,8.56,-.56,.085,1.1,.096,rail);
    rung(x,8.08,-.56,.18,.11,.18,bracket);
    for(let i=0;i<7;i++){
      const h=.57+1.17*i;
      rung(x,h,-.245,.116,.11,.54,bracket);
      rung(x,h,.065,.049,.052,.028,steel);
    }
    for(const h of [.2,.34,2.24,2.38,7.54,7.68,8.9])rung(x,h,0,.09,.074,.112,bracket);
  }
  for(let i=0;i<25;i++){
    const h=.26+i*.32;
    rung(0,h,0,.778,.053,.087,i%5===4?rail:steel);
    rung(0,h+.027,.014,.75,.01,.033,0xb8b3a0);
  }
  // Short painted corners mark the lip when looking back from the roof.
  for(const side of [-1,1]){
    rung(side*.59,roofHeight+.008,-1.03,.095,.016,1.02,rail);
    rung(side*.43,roofHeight+.008,-1.59,.415,.016,.095,rail);
  }
}
function roofKit(roof,mat){
  const {box,mesh}=batch(),y=roofHeight;
  for(const ladder of roof.access)ladderKit(box,ladder);
  box(roof.x,y-.095,roof.z,roof.w,.19,roof.d,0x5d615e);
  for(const b of roof.cover)if(b.kind==='service'){
    // Painted, ribbed compressor housing with a capped, walkable top.
    box(b.x,y+.14,b.z,b.w-.1,.28,b.d-.1,0x303436);
    box(b.x,y+.74,b.z,b.w-.04,1.05,b.d-.04,0x797f77);
    for(const k of [-1,1]){
      for(let j=0;j<8;j++)box(b.x,y+.43+j*.093,b.z+k*b.d/2,b.w-.31,.055,.04,0x3d4445);
      box(b.x+k*(b.w*.5-.17),y+.76,b.z,.065,1.12,b.d+.055,0xb2ad96);
    }
    box(b.x,y+b.h-.05,b.z,b.w,.1,b.d,0xa5a89b);
    for(let j=-4;j<=4;j++)box(b.x+.196*j,y+b.h+.007,b.z,.043,.014,b.d-.24,0x858882);
  }
  for(const b of roof.cover)if(b.kind==='parapet'){
    box(b.x,y+.48,b.z,b.w,.96,b.d,0x858378);
    box(b.x,y+1.03,b.z,b.w+.055,.14,b.d+.055,0xa5a395);
    box(b.x,y+.136,b.z,b.w+.15,.27,b.d+.15,0x504f4b);
    for(let i=-1;i<=1;i++){
      const a=b.w>b.d;
      box(b.x+(a?i*1.22:0),y+.6,b.z+(a?0:i*1.22),a?.087:.36,.73,a?.36:.087,0x524d45);
    }
  }
  const m=mesh(mat);m.name='Roof / '+roof.name;
  return m;
}
function chips(holes,mat,solid){
  const {add,mesh}=batch();
  for(const {x,z,dx,dz,r,floor} of holes){
    const angle=Math.atan2(dx,dz);
    const bit=(u,y,v,w,h,d,c,a=0)=>{
      const sx=x+dz*u+dx*v,sz=z-dx*u+dz*v,sy=y+floor;
      if(y>.16&&!solid.some(b=>sx>=b.x0-.27&&sx<=b.x1+.27&&sz>=b.z0-.27&&sz<=b.z1+.27&&
          sy>=(b.bottom||0)-.15&&sy<=(b.bottom||0)+b.h+.15))return;
      const g=h<.05?cube:stoneShapes[Math.floor(Math.abs(u*171+y*62))%6];
      add(g,sx,sy,sz,w,h,d,c,.13*Math.sin(y*11),angle,a);
    };
    for(const k of [-1,1]){
      for(let i=0;i<18;i++){
        bit(k*(r+.048*Math.sin(i*8)),.11+i*.198,-.015,.185+.23*Math.sin(i*19+k)**2,.24,.34+.19*Math.cos(i*7)**2,i%3?0x786052:0xab957b,.43*Math.cos(i));
        if(i===6||i===13)bit(k*(r-.17),i*.194,-.04,.46,.025,.031,0x372219,k*.21);
      }
      for(let i=0;i<11;i++)bit(k*(.66+Math.sin(i)*.57),.077,.056+.42*Math.cos(i*3),.34,.138,.27,i%3?0x8d8272:0x4a413e,i);
    }
    for(let i=-7;i<=7;i++)bit(i*r/7,3.55-.15*Math.cos(i*5)**2,-.04,.28,.29,.32,i%2?0x584d45:0x857966,i*.17);
  }
  return mesh(mat);
}
function pile(b,mat){
  const {box,add,mesh}=batch();
  let seed=491608+b.house;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Broken slab atop a compacted mound. Keep the crest nearly flat so
  // characters, quest markers and supplies land on the same surface.
  const g=new T.BoxGeometry(b.w,b.h,b.d,22,5,22),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i),s=.5-y/b.h;
    const noise=Math.sin(14*x+5*z)+Math.cos(7*x-19*z);
    const slope=.12*s-.057+.016*noise;
    p.setXYZ(i,x*(1+slope),y+.074*noise,z*(1+slope));
  }
  for(const face of g.groups){
    const i=face.materialIndex;
    const sx=(i<2?b.d:b.w)*.31,sy=(i===2||i===3?b.d:b.h)*.31;
    for(const j of new Set(g.index.array.subarray(face.start,face.start+face.count))){
      g.attributes.uv.setXY(j,g.attributes.uv.getX(j)*sx,g.attributes.uv.getY(j)*sy);
    }
  }
  g.computeVertexNormals();add(g,b.x,b.h/2,b.z,1,1,1,0xfff6ed,0,0,0,true);
  for(let i=0;i<335;i++){
    const side=i%4,u=rand()-.5,v=rand(),a=.39+rand()*.57,slab=i%6===0;
    const offset=.46-v*.92+.07*rand();
    const x=b.x+(side&1?u*b.w:(side-1)*(b.w/2+offset));
    const z=b.z+(side&1?(side-2)*(b.d/2+offset):u*b.d);
    const angle=(side&1?0:Math.PI/2)+rand()*.39-.2;
    const g=slab?cube:stoneShapes[Math.floor(rand()*6)];
    add(g,x,v*b.h-.035,z,a*(slab?2.65:1.35),slab?.24:.4+.29*rand(),a,
      i%3===0?0xa79588:0xf2e7d9,rand()*1.36,angle,(rand()-.5)*.84);
    if(i%9===0)box(x,v*b.h+.18,z,.1,1.82,.14,0x724125,rand()*.56,angle,rand()*2.4);
  }
  for(let i=0;i<85;i++){
    const x=b.x+(rand()-.5)*(b.w-1),z=b.z+(rand()-.5)*(b.d-1);
    const beam=i<7,slab=i>=7&&i<22;
    box(x,b.h-.018,z,beam?3.5:slab?1.75:.24+rand()*.4,.1+rand()*.14,beam?.116:slab?.86:.22+rand()*.3,
      beam?0x6d4936:slab?0xf3eee7:0xd2cac0,rand()*.3,rand()*6,beam?.13:slab?.08:rand());
  }
  const m=mesh(mat);m.name='Rubble / '+b.name;return m;
}

// One recycled stone pool for the whole district. Dust billboards share a
// texture, appear only for a short burst, and never enter the shadow pass.
function debris(root){
  const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:0x897362}),80);
  stones.frustumCulled=false;stones.visible=false;root.add(stones);
  const parts=[],pose=new T.Object3D(),smoke=[];
  const c=document.createElement('canvas');c.width=c.height=96;
  const ctx=c.getContext('2d');
  for(let i=0;i<80;i++){
    const a=Math.random()*6.28,r=Math.random()*23;
    const x=48+r*Math.cos(a),y=48+r*Math.sin(a),g=ctx.createRadialGradient(x,y,0,x,y,21);
    g.addColorStop(0,'rgba(210,195,174,.29)');g.addColorStop(1,'rgba(200,188,173,0)');
    ctx.fillStyle=g;ctx.fillRect(x-21,y-21,42,42);
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  for(let i=0;i<13;i++){
    const m=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,transparent:true}));
    m.visible=false;root.add(m);smoke.push(m);
  }
  let cursor=0;
  function burst(t,q,fall=false){
    const n=fall?62:21;
    for(let i=0;i<n;i++){
      const a=Math.random()*6.28,s=2+Math.random()*(fall?8:5),dx=Math.cos(a),dz=Math.sin(a);
      const x=q.x+(fall?dx*q.w*.45:0),z=q.z+(fall?dz*q.d*.45:0);
      if(parts.length>=80)parts.shift();
      parts.push({t,x,y:fall?4:(q.floor+1.57),z,vx:dx*s,vz:dz*s,vy:Math.random()*6,r:.045+Math.random()*(fall?.18:.099)});
      if(i<(fall?11:4)){
        const m=smoke[cursor++%smoke.length];
        m.userData={t,x,y:fall?1.25:q.floor+.53,z,vx:dx*.89,vz:dz*.89,a,fall};
        m.visible=true;
      }
    }
  }
  function update(t){
    let count=0;
    for(let i=parts.length-1;i>=0;i--){
      const b=parts[i],u=t-b.t,y=b.y+u*(b.vy-u*10);
      if(u<0||y<0||u>1.5){parts.splice(i,1);continue}
      pose.position.set(b.x+b.vx*u,y,b.z+b.vz*u);
      pose.rotation.set(b.vx*u,b.vz*u,u*6);pose.scale.set(b.r,b.r*.7,b.r*1.42);
      pose.updateMatrix();stones.setMatrixAt(count++,pose.matrix)
    }
    stones.visible=count>0;stones.count=count;
    if(count)stones.instanceMatrix.needsUpdate=true;
    for(const m of smoke)if(m.visible){
      const b=m.userData,u=t-b.t,life=b.fall?3.25:1.47;
      if(u>life||u<0){m.visible=false;continue}
      m.position.set(b.x+b.vx*u,b.y+u*1.52,b.z+b.vz*u);
      m.scale.setScalar((b.fall?6:2)*(1+u*.86));
      m.material.rotation=b.a+u*.29;
      m.material.opacity=.74*(1-u/life)**2;
    }
  }
  return {burst,update};
}
function building(h,roof,root,roofMaterial){
  const body=new T.Group();body.name='Structure / '+h.name;root.add(body);
  const materials=new Map(),uniforms={openingCount:{value:0},gash:{value:[0,1,2].map(()=>new T.Vector4())},
    approach:{value:[0,1,2].map(()=>new T.Vector2())}};
  const depth=clipped(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),uniforms);
  function bind(mesh){
    const m=mesh.material;
    if(!materials.has(m))materials.set(m,clipped(m,uniforms));
    mesh.material=materials.get(m);mesh.customDepthMaterial=depth;
    body.add(mesh);
  }
  body.add(roofKit(roof,roofMaterial));
  return {h,body,roof,uniforms,bind};
}
export function buildDemolition(scene,arena){
  const file='debris',map=new T.TextureLoader().load(window.art[file]);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  const stone=new T.MeshStandardMaterial({map,roughness:.98,vertexColors:true});
  const steel=new T.MeshStandardMaterial({roughness:.77,metalness:.16,vertexColors:true});
  const root=new T.Group();scene.add(root);
  const homes=arena.houses.map(h=>building(h,arena.roofs[h.index],root,steel));
  const fx=debris(root);
  for(const mesh of [...scene.children])if(mesh.isMesh){
    if(mesh.name.startsWith('Old Town / Masonry / ')||
       (arena.id==='town'&&mesh.name.startsWith('Aftermath / ')&&mesh.material.alphaTest>0))divide(mesh,homes.slice(0,2));
    else if(mesh.name.startsWith('Evacuation / '))divide(mesh,homes);
    else{
      const home=homes.find(({h})=>mesh.name.startsWith(h.name+' / ')||mesh.name.startsWith('Old Town / Streetfront '+h.index+' / '));
      if(home)home.bind(mesh);
    }
  }
  let initialized=false;
  return (t,state,p,renderer)=>{
    const age=state.age||0;
    let shake=0;
    for(const a of homes){
      const {h,body,uniforms,roof}=a,d=state.ruins?.[h.index];
      const hits=d?.hits||0,down=!!d?.down;
      if(a.hits!==hits||a.fall!==d?.fall||a.down!==down){
        if(initialized&&renderer)renderer.shadowMap.needsUpdate=true;
        if(initialized&&hits&&!down&&hits!==a.hits)fx.burst(t,d.holes[d.holes.length-1]);
        if(initialized&&down&&!a.down)fx.burst(t,roof,true);
        a.hits=hits;a.down=down;a.fall=d?.fall;
        if(a.edge){body.remove(a.edge);a.edge.geometry.dispose();a.edge=null}
        uniforms.openingCount.value=d?.holes.length||0;
        if(d?.holes.length){
          for(const [i,c] of d.holes.entries()){
            uniforms.gash.value[i].set(c.x,c.floor,c.z,c.r);
            uniforms.approach.value[i].set(c.dx,c.dz);
          }
          a.edge=chips(d.holes,steel,district(arena.id,state.ruins).fixed);body.add(a.edge);
        }
        if(down&&!a.pile){
          a.pile=pile(district(arena.id,state.ruins).rubble.find(b=>b.house===h.index),stone);
          root.add(a.pile);
        }
        if(a.pile)a.pile.visible=down;
        body.visible=!down;body.position.set(0,0,0);body.scale.y=1;
      }
      if(!d?.fall||down)continue;
      const remaining=d.fall-age;
      const u=Math.max(0,Math.min(1,1-remaining/1.04)),drop=u*u;
      const rattle=.012+.046*(1-remaining/3.6)+.129*drop;
      body.position.set(rattle*Math.sin(t*54),-.83*drop,rattle*Math.cos(t*42));
      body.scale.y=1-.74*drop;
      if(p){
        const near=Math.max(0,1-Math.hypot(p.x-roof.x,p.z-roof.z)/29);
        shake=Math.max(shake,near*(.006+.029*u));
      }
    }
    fx.update(t);initialized=true;
    return shake;
  };
}
