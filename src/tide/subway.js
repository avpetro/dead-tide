import {belowLife} from 'tide/belowLife.js';
import {tunnelMaterial} from 'tide/stone.js';
// Static tunnel lighting, pipes, trim and entrances. Bake into a handful
// of meshes per material so corridor length doesn't increase draw calls.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const half=Math.PI/2;
function texture(w,h,draw,wrap=false){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  if(wrap)tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}
// Reuse the concrete and iron scans on small fixtures. The props are
// already transformed into world coordinates in a single static mesh.
function weathered(base){
  return new T.ShaderMaterial({
    vertexColors:true,toneMapped:false,uniforms:base.uniforms,
    vertexShader:`
      varying vec3 P, N, coat;
      void main(){
        P=position;N=normal;coat=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D surfaceTex,bumpTex;
      uniform vec3 warm;
      uniform float iron,torchPower;
      varying vec3 P,N,coat;
      void main(){
        vec3 V=normalize(cameraPosition-P);
        vec3 n=normalize(N);
        vec3 axis=abs(n);
        vec2 uv=(axis.y>max(axis.x,axis.z)?P.xz:axis.x>axis.z?P.zy:P.xy)*.69;
        vec3 weather=texture2D(surfaceTex,uv).rgb;
        vec2 bumps=texture2D(bumpTex,uv).xy-.5;
        float wear=dot(weather,vec3(.34,.59,.07));
        float beam=torchPower*smoothstep(.81,.995,(mat3(viewMatrix)*V).z)/(1.+.032*dot(cameraPosition-P,cameraPosition-P));
        float facing=clamp(dot(V,n)+.1*(bumps.x+bumps.y),0.,1.);
        float height=.4+.6*smoothstep(0.,.74,P.y+4.);
        float lit=dot(normalize(vec3(.41,.84,.16)),n);
        float ambient=.58+.32*lit+.16*max(0.,n.y);
        float rim=pow(1.-facing,4.);
        float lum=smoothstep(.65,.91,max(coat.r,max(coat.g,coat.b)));
        vec3 paint=coat*(.33+1.15*sqrt(wear));
        vec3 rgb=paint*height*warm*(ambient+beam*(.5+facing));
        rgb+=vec3(.07,.105,.16)*iron*(rim+.87*beam*pow(facing,12.));
        rgb=mix(rgb,coat,lum);
        rgb=mix(rgb,vec3(.034,.052,.059),.8*smoothstep(9.,43.,distance(cameraPosition,P)));
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  });
}
export function buildBelow(scene,arena){
  const root=new T.Group();root.userData.underground=true;scene.add(root);
  // In deep corridors the closed ceiling hides the entire surface.
  // Keep the lights, the world updates and the shadow map active.
  const basement=new T.Group();root.add(basement);
  const outside=scene.children.filter(o=>o!==root&&!o.isLight);
  let cut=false,animateService;
  function visibility(p,ctrl,t){
    if(hotel||storm)for(const m of [brick,slate])m.uniforms.torchPower.value=ctrl?.torch===false?0:1;
    basement.visible=p.floor<0||ramps.some(r=>(r.x-p.x)**2+(r.z-p.z)**2<24**2);
    if(basement.visible)animateService?.(t,ctrl);
    const below=p.floor< -3.75&&ramps.every(r=>(r.x-p.x)**2+(r.z-p.z)**2>17**2);
    if(cut===below)return;
    cut=below;
    for(const o of outside)o.traverse(a=>{
      if(a.isMesh||a.isSprite||a.isPoints||a.isLine){
        if(cut)a.layers.disable(0);else a.layers.enable(0);
      }
    });
  }
  const town=arena.id==='town',pier=arena.id==='pier',storm=arena.id==='ashfield',hotel=arena.id==='vesper';
  const teal=0x6bffeb,amber=0xffb43b,white=0xfff7dd,metal=0x344048,dark=0x141e23;
  const tint=storm?0x7c958a:hotel?0xd3b79c:town?0xe4af76:pier?0x88c7d0:0x86a4d0,paint=storm?0xb3ad68:hotel?0x843019:town?0x952e20:pier?0x0c6b72:0xb36027;
  const {tiles,walls,ramps,rooms,vents}=arena.under;
  const batches=new Map(),cube=new T.BoxGeometry(),plane=new T.PlaneGeometry();
  const flat=(map=null,other={})=>new T.MeshBasicMaterial({map,vertexColors:true,toneMapped:false,...other});
  const brick=tunnelMaterial(arena.id,true),slate=tunnelMaterial(arena.id,false),plain=weathered(!town&&!pier?brick:slate);
  const light=flat(texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#fffffff0');g.addColorStop(.43,'#ffffff63');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,128,128);
  }),{transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.49});
  function put(g,mat,col){
    const count=g.attributes.position.count;
    const data=new Float32Array(count*3),color=new T.Color(col);
    for(let k=0;k<count;k++)color.toArray(data,k*3);
    g.setAttribute('color',new T.BufferAttribute(data,3));
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g)
  }
  function box(x,y,z,w,h,d,col,mat=plain,rx=0,ry=0){
    const g=cube.clone().scale(w,h,d);
    if(mat===brick||mat===slate){
      const {uv,position:v,normal:n}=g.attributes;
      for(let i=0;i<uv.count;i++){
        const u=Math.abs(n.getX(i))?v.getZ(i)+z:v.getX(i)+x;
        const t=Math.abs(n.getY(i))?v.getZ(i)+z:v.getY(i)+y;
        uv.setXY(i,u/4,t/4);
      }
    }
    put(g.rotateX(rx).rotateY(ry).translate(x,y,z),mat,col)
  }
  function decal(mat,x,y,z,w,h,col,ry=0,rx=0){
    put(plane.clone().scale(w,h,1).rotateX(rx).rotateY(ry).translate(x,y,z),mat,col)
  }
  const glow=(x,y,z,w,d,col)=>decal(light,x,y,z,w,d,col,0,-half);
  const shadow=flat(light.map,{transparent:true,depthWrite:false,opacity:.96});
  for(const {x,z,w,d} of arena.under.props){
    decal(shadow,x,-3.975,z,w*1.6+1,d*1.6+1,0x040303,0,-half);
  }
  function shaft(x,y,z,r,h,col,axis='y',sides=16){
    const g=new T.CylinderGeometry(r,r,h,sides);
    if(axis==='x')g.rotateZ(half);
    if(axis==='z')g.rotateX(half);
    put(g.translate(x,y,z),plain,col)
  }
  function bake(parent){
    for(const [m,gs] of batches){
      parent.add(new T.Mesh(mergeGeometries(gs),m));
      for(const g of gs)g.dispose()
    }
    batches.clear();
  }
  if(!ramps.length){
    // Exterior grates still animate on surface-only maps.
    for(const [x,z] of arena.breaches)grate(x,z,0);
    bake(root);cube.dispose();plane.dispose();
    return visibility;
  }
  // Wayfinding panels share one atlas.
  const title=hotel?'SERVICE LEVEL':storm?'STORM DRAINS':town?'CATACOMBS':pier?'DOCK TUNNELS':'REACTOR ACCESS';
  const names=[title,hotel?'LOBBY EXIT':'STREET EXIT',...rooms.map(r=>r.name.toUpperCase()),'NORTH','SOUTH','EAST','WEST'];
  const sign=flat(texture(768,128*names.length,(c,w,h)=>{
    names.forEach((name,i)=>{
      const y=i*128;
      c.fillStyle=town?'#2a1d16':pier?'#14363d':'#111e2b';c.fillRect(0,y,w,128);
      c.fillStyle=i===1?'#ffbf45':town?'#e9c07d':pier?'#dce6dd':'#73f8e4';c.fillRect(6,y+6,138,116);
      c.textAlign='center';c.textBaseline='middle';c.fillStyle='#102328';c.font='82px Anton';c.fillText(i===1?'↑':'B1',75,y+69);
      c.fillStyle='#efffea';c.font='72px Anton';c.fillText(name,451,y+69,552)
    })
  }));
  function panel(i,x,y,z,angle,w){
    const g=plane.clone().scale(w,w/6,1).rotateY(angle).translate(x,y,z);
    const u=g.attributes.uv;
    for(let k=0;k<u.count;k++)u.setY(k,(names.length-1-i+.01+u.getY(k)*.98)/names.length);
    put(g,sign,0xffffff)
  }
  const open=(x,z)=>tiles.some(b=>x>=b.x0&&x<b.x1&&z>=b.z0&&z<b.z1);
  for(const b of tiles){
    box(b.x,-4.09,b.z,b.w,.18,b.d,town?0x927d6d:pier?0x677b7c:0x76849c,slate);
    box(b.x,-.1,b.z,b.w,.16,b.d,town?0x85715a:0x53636b,slate)
  }
  for(const b of walls){
    const long=b.w>b.d,len=Math.max(b.w,b.d);
    box(b.x,-2,b.z,b.w,4,b.d,tint,brick);
    box(b.x,-3.82,b.z,b.w+.045,.36,b.d+.045,town?0x4c4036:dark);
    if(town){
      box(b.x,-.74,b.z,b.w+.14,.29,b.d+.14,0x746554);
      box(b.x,-.96,b.z,b.w+.09,.09,b.d+.09,0xa18e6e);
    }else{
      box(b.x,hotel?-1.94:-2.66,b.z,b.w+.038,.24,b.d+.038,paint);
      box(b.x,hotel?-1.76:-2.48,b.z,b.w+.04,.038,b.d+.04,0xd9bd80);
    }
    for(let j=1;j<len/5;j++){
      const step=j*5-len/2,x=b.x+(long?step:0),z=b.z+(long?0:step);
      box(x,-2,z,long?.26:.61,3.96,long?.61:.26,town?0x837463:metal);
      if(!town)box(x,-1.86,z,long?.13:.64,.66,long?.64:.13,hotel?0xbca479:storm?0xa8875b:pier?amber:teal);
    }
  }
  function lamp(x,z,along,lit){
    if(town){
      shaft(x,-.38,z,.024,.44,dark);
      shaft(x,-.75,z,.145,.41,0xffda93,'y',6);
      for(const y of [-.53,-.97])shaft(x,y,z,.215,.068,0x523C24,'y',6);
      for(const dx of [-.12,.12])box(x+dx,-.75,z,.034,.46,.18,0x553b24);
      for(const a of [0,half])decal(light,x,-.78,z,2.5,2.5,lit,a);
    }else{
      const w=along?2.45:.43,d=along?.43:2.45;
      box(x,-.38,z,w,.22,d,dark);
      box(x,-.5,z,w-.12,.055,d-.12,lit);
      glow(x,-.54,z,w+2,d+2,lit)
    }
    glow(x,-3.985,z,6,6,lit);
  }
  // Span continuous runs with a pair of mains, broken at each stairwell.
  if(!town)for(let x=-36;x<=36;x+=6){
    let begin;
    for(let z=-48;z<49;z++){
      if(open(x-1,z)&&open(x+1,z)){begin??=z;continue}
      if(begin===undefined)continue;
      if(z-begin>=4){
        shaft(x,-.46,(begin+z)/2,.144,z-begin,hotel?0xa66143:storm?0x485745:pier?0x885442:0x486882,'z',8);
        shaft(x+.35,-.48,(begin+z)/2,.105,z-begin,metal,'z',8);
        for(let i=begin+1.3;i<z;i+=3.5)box(x+.12,-.53,i,.7,.26,.09,dark);
      }
      begin=undefined
    }
  }
  const placed=[];
  for(let z=-44;z<=45;z+=4)for(let x=-38;x<=38;x+=4){
    if(!open(x,z)||!open(x-1.4,z)||!open(x+1.4,z)||!open(x,z-1.45)||!open(x,z+1.45))continue;
    if(placed.some(b=>Math.hypot(b.x-x,b.z-z)<7)||arena.under.props.some(b=>Math.hypot(b.x-x,b.z-z)<3.3))continue;
    placed.push({x,z});lamp(x,z,x%6!==0,hotel?(placed.length%4===1?0xc06a42:0xffd3a5):storm?(placed.length%4===1?0xffa556:0xa3c890):town?0xffad58:placed.length%4===0?0xffbb6a:pier?0xc3fbff:0x80ddff);
  }
  // Mark the approaches to rooms and hang the signs above head height.
  const approaches=storm?[[-3.92,-5.8],[4.13,5.7],[-25.88,14.11],[26,-16.51]]:
    hotel?[[-7.5,-8.12],[0,6.81],[-19.32,-17.8],[24.71,15.28]]:town?[[0,-13],[0,13],[-26,-22],[23,30]]:
    pier?[[0,-6],[0,6],[-23,12],[21,-14]]:[[0,-10],[0,10],[-26.5,-8],[25.5,10]];
  for(const [j,[x,z]] of approaches.entries()){
    box(x,-.74,z,3.5,.63,.14,dark);
    for(const k of [-1,1]){
      box(x+k*1.47,-.41,z,.046,.58,.046,metal);
      panel(j<2?2:j+1,x,-.74,z+.072*k,k===1?0:Math.PI,3.32)
    }
  }
  // Stencilled chevrons through blind corners. A turn gets its own
  // marker so taking an exit never requires matching map coordinates.
  const north=0,west=half,south=Math.PI,east=-half;
  const directions=storm?[
    [-4,-12,north],[-4,-30,north],[-4.63,-43,west],[-15,-7,west],[-28,-7,west],[-33,-7,west],
    [4,12,south],[4.5,25,south],[4,37,south],[6.6,43,east],[13.5,7,east],[23.5,7,east],[31,7,east]
  ]:hotel?[
    [-.5,-18,north],[-.5,-32,north],[-2,-43,west],[-20.51,-38,north],[-20.73,-43,east],[-20.3,-30.37,north],[-17.87,-25.5,west],
    [-18,-14,north],[-29,-14,north],[-29,-7,north],[21,-2,east],[29,1.62,south],[32,7,west],
    [12,13,south],[14,20,east],[23,27,south],[19,37,south],[15,43,west],[-11.6,32,south],[-7.6,43,east]
  ]:town?[
    [0,-17,north],[0,-30,north],[-2,-43,west],[0,17,north],[0,25,north],[-6,32,north],[-6,42,north],[8.5,38,north],
    [-13,0,west],[-18,-5,north],[-24,-8.2,west],[-32,-6.3,west],
    [11,0,east],[16.5,4,south],[21.5,8.4,east],[28.5,7,east]
  ]:pier?[
    [-3.5,-13,north],[-3.5,-23,north],[-9,-28,west],[-23.5,-32,north],[-23.5,-44,east],
    [-20,-6.6,west],[-31,-7,west],[20,7,east],[31,7,east],[27,-9,south],
    [11.5,14,south],[7,25.5,west],[-3.5,30,south],[-3.5,38,south],[4,43,east]
  ]:[
    [0,-11.8,north],[-1,-21,north],[-1,-36,north],[-5,-42,west],
    [0,12,south],[2,22,south],[2,36,south],[5.5,43,east],
    [-14,-6,west],[-32.5,-36,north],[-32.5,-43,east],[-26,-7.2,west],[-32,-7,west],[13,6,east],[20,6,east],[30.5,7,east]
  ];
  const arrows=flat(texture(256,256,c=>{
    c.fillStyle=town?'#edc592':'#a2e5df';c.lineWidth=10;
    for(const y of [20,76]){
      c.beginPath();c.moveTo(24,y+50);c.lineTo(128,y);c.lineTo(232,y+50);
      c.lineTo(232,y+81);c.lineTo(128,y+31);c.lineTo(24,y+81);c.fill();
    }
    c.font='75px Anton';c.textAlign='center';c.fillText('EXIT',128,236);
    for(let i=0;i<3100;i++)c.clearRect((i*31)%256,Math.floor(i*1.737)%256,1,1+i%3);
  }),{alphaTest:.5});
  for(const [x,z,dir] of directions)decal(arrows,x,-3.965,z,1.26,1.9,0xb9c6c1,dir,-half);
  const kit={box,shaft,put,plain,brick,slate,flat,decal,glow,light,metal,dark,amber,teal,white};
  if(town)catacombs(arena.under,kit);
  else if(pier)gravingDock(arena.under,kit);
  else if(storm||hotel){
    serviceLevel(arena.under,kit,hotel);
    animateService=belowLife(arena.under,kit,hotel);
  }
  else powerHouse(arena.under,kit);
  // Each central hall has a different inlaid floor, with room for the
  // gold supply circle. The same material also marks the way back out.
  const inlay=flat(texture(768,768,c=>{
    c.translate(384,384);c.fillStyle=town?'#452f24':'#141c20';c.beginPath();c.arc(0,0,380,0,7);c.fill();
    for(let i=0;i<48;i++){
      c.rotate(Math.PI/24);c.fillStyle=town?'#86633c':pier?'#995f20':'#16657e';
      c.fillRect(-18,-364,36,36);
      if(town){c.fillStyle='#a98150';c.fillRect(-2,-324,4,262)}
    }
    if(town){
      c.strokeStyle='#be9966';c.lineWidth=6;
      for(let j=0;j<12;j++){
        c.rotate(Math.PI/6);c.beginPath();c.ellipse(0,-149,58,148,0,0,7);c.stroke()
      }
    }else{
      const g=c.createRadialGradient(0,0,5,0,0,322);
      g.addColorStop(0,pier?'#ae6e36':'#acfaff');g.addColorStop(.72,pier?'#41231b':'#047899');g.addColorStop(1,'#0a1216');
      c.fillStyle=g;c.beginPath();c.arc(0,0,321,0,7);c.fill();
      c.save();c.clip();
      for(let i=-315;i<=315;i+=20){
        c.fillStyle='#101d23';c.fillRect(i,-340,11,680);
        c.fillStyle='#5e6b6b';c.fillRect(i,-340,2,680);
        if(i%100===5){c.fillStyle='#212c30';c.fillRect(-340,i,680,13)}
      }
      c.restore();
    }
    for(const r of [78,161,308,324,374]){
      c.strokeStyle=town?'#d3b075':r===324?(pier?'#efb649':'#51e7ff'):'#48525a';
      c.lineWidth=6;c.beginPath();c.arc(0,0,r,0,7);c.stroke()
    }
  }),{alphaTest:.4});
  if(!storm&&!hotel)decal(inlay,0,-3.992,0,6.7,6.7,0xffffff,0,-half);
  if(!town&&!pier&&!hotel&&!storm)glow(0,-3.98,0,9.2,9.2,0x66f5ff);
  for(const [x,z] of vents)grate(x,z,-4);
  bake(basement);
  for(const b of arena.blocks)if(b.kind==='subRail'){
    box(b.x,.53,b.z,b.w,1.06,b.d,0xbab9ab,slate);
    box(b.x,1.13,b.z,b.w+.04,.14,b.d+.04,metal);
    box(b.x,1.21,b.z,b.w,.026,b.d,teal);
  }
  for(const r of ramps){
    const {x,dir}=r,low=dir>0?r.z0:r.z1,high=low+dir*8;
    for(let i=0;i<22;i++){
      const y=-4+(i+1)*4/22,z=low+(i+.5)*dir*8/22;
      box(x,y-.16,z,4,.32,8/22+.001,0xb4bcb7,slate);
      box(x,y+.002,z-dir*.151,3.96,.013,.055,i%3?0xdbc99d:amber);
    }
    for(const side of [-1,1]){
      const bx=x+side*2.1;
      box(bx,1.62,high,.2,3.24,.32,metal);
      box(bx,1.58,high,.21,2.95,.08,teal);
      box(x+side*1.88,-1.19,r.z,.085,.09,8.96,amber,plain,-dir*Math.atan(.5));
      box(x+side*1.97,-1.83,r.z,.07,.05,8.96,teal,plain,-dir*Math.atan(.5));
      for(let j=0;j<5;j++)box(x+side*1.88,-3.56+j,low+dir*j*2,.07,.86,.07,metal)
    }
    box(x,3.02,high,4.54,.88,.32,dark);
    box(x,3.49,high,4.61,.055,.36,teal);
    for(const k of [-1,1])panel(0,x,3.03,high+.163*k,k>0?0:Math.PI,4.48);
    for(let j=-4;j<=4;j++)box(x+.44*j,.034,high+.27*dir,.25,.015,.42,amber,plain,0,.42);
    const z=low-dir*.54;
    box(x,-.73,z,3.6,.67,.18,dark);
    panel(1,x,-.73,z-dir*.095,dir>0?Math.PI:0,3.55);
    panel(names.indexOf(r.name.toUpperCase()),x,-.73,z+dir*.095,dir>0?0:Math.PI,3.55);
    glow(x,-3.983,low-dir*1.37,4,4,teal);
    glow(x,.067,high+dir*.75,5,5,0x38d8cb);
  }
  function grate(x,z,y){
    box(x,y+.025,z,2.42,.05,2.15,dark);
    // The moving steel covers are instanced by buildEntrances.
    box(x,y+.053,z,2.18,.02,1.88,0x0e1011);
    for(const k of [-1,1])box(x,y+.08,z+k*1.01,1.91,.04,.067,0xff7035);
    glow(x,y+.12,z,4.67,4.48,0xff5216);
  }
  for(const [x,z] of arena.breaches)grate(x,z,0);
  bake(root);
  cube.dispose();plane.dispose();
  return visibility;
}

// The nave is built from crossing segmented ribs. A warm line of lamps
// leads from the carved pillars into lower, unlit burial aisles.
function catacombs({props},{box,shaft,put,plain,brick,slate,flat,decal,glow,light,dark,white}){
  const stone=0x877562,coping=0x9c8b75,brass=0xbf9352;
  function rib(x,z,length,axis){
    const n=14,span=length/2;
    for(let j=0;j<n;j++){
      const a=Math.PI*j/n,b=Math.PI*(j+1)/n;
      const u=Math.cos(a)*span,v=Math.cos(b)*span;
      const y=-1.29+Math.sin(a)*.98,t=-1.29+Math.sin(b)*.98;
      const g=new T.BoxGeometry(Math.hypot(u-v,t-y)+.02,.35,.43);
      g.rotateZ(Math.atan2(y-t,u-v)).translate((u+v)/2,(y+t)/2,0);
      put(g.rotateY(axis).translate(x,0,z),plain,j%2?0x73604e:0x85735d);
    }
  }
  for(const z of [-11,-5,5,11])rib(0,z,7.6,0);
  for(const side of [-1,1])for(const z of [-8,0,8])rib(3.8*side,z,z?6:10,half);
  // One atlas for alternating ossuary walls and the memorial dedication.
  const relief=flat(texture(1024,512,(c,w,h)=>{
    let seed=1;
    const rand=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296);
    c.fillStyle='#211912';c.fillRect(0,0,w,h);
    for(let j=0;j<2750;j++){
      const x=rand()*w,y=rand()*h,r=3+rand()*8;
      c.fillStyle='hsl(36,23%,'+(16+23*rand())+'%)';c.beginPath();c.ellipse(x,y,r,r*.77,rand(),0,7);c.fill();
    }
    for(let y=72;y<500;y+=122)for(let x=22;x<w;x+=49){
      c.save();c.translate(x,y+rand()*10);c.rotate((rand()-.5)*.45);
      const grad=c.createRadialGradient(-6,-11,1,1,-6,23);
      grad.addColorStop(0,'#bfab89');grad.addColorStop(.68,'#99805f');grad.addColorStop(1,'#66553d');
      c.fillStyle=grad;c.beginPath();c.ellipse(0,-6,19,21,0,0,7);c.fill();c.fillRect(-11,5,22,15);
      c.fillStyle='#251a0f';
      for(const a of [-1,1]){c.beginPath();c.ellipse(a*8,0,5.7,6.5,a*.17,0,7);c.fill()}
      c.fillRect(-2,5,4,6);c.fillRect(-10,15,20,2);
      for(let i=-2;i<=2;i++)c.fillRect(i*4,14,1,7);
      c.restore();
    }
    c.fillStyle='#3d3427';c.fillRect(297,188,430,136);
    c.strokeStyle='#ab865d';c.lineWidth=4;c.strokeRect(307,198,410,116);
    c.textAlign='center';c.fillStyle='#e5d4af';c.font='bold 38px Georgia';c.fillText('MEMENTO MORI',512,253);
    c.font='27px Georgia';c.fillText('M D C C X C',512,292);
  }));
  for(const [x,z,side] of [[17,15.8,1],[17,21.6,1],[29,15.8,-1],[29,21.6,-1],[29,27.4,-1]]){
    box(x+side*.08,-2.36,z,.16,2.8,5.65,stone);
    decal(relief,x+side*.172,-2.36,z,5.32,2.44,white,side*half);
  }
  for(const {kind,x,z,w,d} of props){
    if(kind==='subColumn'){
      box(x,-2,z,w,3.96,d,0xd4bf9e,brick);
      for(const y of [-3.84,-1.32]){
        box(x,y,z,w+.19,.28,d+.19,coping);
        for(const dy of [-.17,.17])box(x,y+dy,z,w+.08,.06,d+.08,stone);
      }
      const side=-Math.sign(x);
      box(x+side*.67,-2.37,z,.23,.072,.87,brass);
      for(let j=-1;j<=1;j++){
        const h=j===0?.34:.18;
        shaft(x+side*.69,-2.33+h/2,z+j*.24,.062,h,0xffdda8,'y',7);
        shaft(x+side*.69,-2.28+h,z+j*.24,.026,.11,white,'y',5);
      }
      decal(light,x+side*.8,-2,z,2.6,2.4,0xff8e24,side*half);
      glow(x+side*1.3,-3.98,z,3,3,0xe8924e);
    }else if(kind==='subTomb'){
      box(x,-3.45,z,w-.18,.93,d-.18,0xc2a885,slate);
      for(const y of [-3.91,-3.08]){
        box(x,y,z,w,.16,d,stone);
        box(x,y+.1,z,w-.12,.062,d-.12,coping);
      }
      box(x,-2.93,z,.1,.04,1.75,brass);
      box(x,-2.927,z-.42,.77,.04,.1,brass);
      for(const side of [-1,1]){
        box(x,-3.45,z+side*(d/2-.07),.58,.24,.055,dark);
        box(x,-3.46,z+side*(d/2-.04),.44,.036,.015,brass)
      }
    }else if(kind==='subCask'){
      for(const dx of [-.76,.76])box(x+dx,-3.88,z,.26,.24,3.15,0x76563a);
      for(const [y,off] of [[-3.18,-.74],[-3.18,.74],[-1.98,0]]){
        shaft(x,y,z+off,.665,2.24,0x734320,'x');
        for(const dx of [-1.05,-.54,.54,1.05])shaft(x+dx,y,z+off,.69,.082,0x342f2c,'x');
        for(const side of [-1,1]){
          shaft(x+side*1.13,y,z+off,.57,.035,0x8f5c32,'x');
          shaft(x+side*1.17,y-.29,z+off,.084,.14,brass,'x',8);
        }
      }
    }
  }
}

// A drained graving dock with salt-stained rail wagons, raised sluice
// pumps and a cold store behind the west freight platform.
function gravingDock({props},{box,shaft,flat,decal,glow,slate,metal,dark,amber,white}){
  const rust=0x86492d,steel=0x6c8186,blue=0x366976;
  const cargo=flat(texture(512,256,(c,w,h)=>{
    c.fillStyle='#233f44';c.fillRect(0,0,w,h);
    c.strokeStyle='#c8c09a';c.lineWidth=5;c.strokeRect(8,8,496,240);
    c.fillStyle='#d8d6c4';c.font='130px Anton';c.textAlign='center';c.fillText('PIER 13',256,158,435);
    c.fillStyle='#d89749';c.font='bold 34px monospace';c.fillText('COLD STORAGE',256,216);
    for(let j=0;j<800;j++){c.fillStyle=j%2?'#181e1f66':'#bea58245';c.fillRect((j*137)%512,(j*79)%256,2,3+j%7)}
  }));
  const stencil=flat(texture(512,128,c=>{
    c.fillStyle='#d4bb8d';
    c.font='74px Anton';c.fillText('G.D. No. 07',12,85,288);
    c.font='bold 23px monospace';c.fillText('BALLAST   16 T',18,115);
    for(let j=0;j<4;j++){
      c.beginPath();c.moveTo(305+j*42,111);c.lineTo(344+j*42,12);
      c.lineTo(365+j*42,12);c.lineTo(326+j*42,111);c.fill();
    }
    for(let j=0;j<540;j++)c.clearRect((j*37)%512,(j*89)%128,3,1+j%7);
  }),{alphaTest:.4});
  for(const side of [-1,1]){
    const z=side*3.7;
    for(const offset of [-.85,.85]){
      box(0,-3.956,z+offset,33.95,.086,.15,steel);
      box(0,-3.986,z+offset,33.95,.026,.26,rust);
    }
    for(let i=-16;i<=16;i++)box(i,-3.975,z,.2,.052,2.26,0x49392f);
    box(0,-.41,z,33.8,.45,.31,rust);
    box(0,-.65,z,33.8,.07,.51,0x624836);
    box(0,-3.994,z+side*1.69,33.8,.008,.13,0xc0a059);
    for(let j=-15;j<=15;j+=3)box(j,-3.989,z+side*1.91,1,.011,.085,0xad7837);
  }
  for(const x of [-15,-9,-3,3,9,15]){
    box(x,-.36,0,.24,.31,15.88,metal);
    for(const z of [-3.7,3.7])box(x,-.79,z,.52,.19,.66,dark)
  }
  for(const {kind,x,z,w,d} of props){
    if(kind==='subCart'){
      box(x,-3.49,z,w,.24,d,0x493934);
      box(x,-2.92,z,w-.26,1.01,d-.29,0xad7453,slate);
      for(const side of [-1,1]){
        box(x,-2.9,z+side*(d/2-.07),w,1.09,.14,rust);
        box(x,-2.36,z+side*(d/2-.07),w,.076,.16,steel);
        const mark=x-w/2+1.6;
        box(mark,-2.88,z+side*(d/2+.026),2.82,.79,.053,metal);
        decal(stencil,mark,-2.88,z+side*(d/2+.058),2.68,.67,white,side>0?0:Math.PI);
        for(const j of [-1,1]){
          shaft(x+j*(w/2-.69),-3.71,z+side*.85,.26,.17,dark,'z',12);
          shaft(x+j*(w/2-.69),-3.71,z+side*.95,.1,.08,steel,'z',8);
        }
        for(let j=-w/2+.1;j<w/2;j+=1)box(x+j,-2.91,z+side*(d/2+.014),.074,1.12,.064,metal)
      }
    }else if(kind==='subCargo'){
      const coat=x< -23?blue:0x904835;
      box(x,-2.66,z,w,2.68,d,coat);
      for(const side of [-1,1]){
        for(let j=-12;j<=12;j++)box(x+j*.32,-2.65,z+side*1.321,.11,2.42,.055,0x2f373b);
        for(const y of [-3.9,-1.42])box(x,y,z+side*1.33,w,.15,.1,metal);
        for(const n of [-.84,-.26,.26,.84])shaft(x+side*4.14,-2.66,z+n,.048,2.51,steel,'y',6);
        box(x+side*4.12,-2.66,z,.04,2.68,.065,dark);
        decal(cargo,x,-2.69,z+side*1.36,2.53,1.27,white,side>0?0:Math.PI)
      }
    }else if(kind==='subPump'){
      box(x,-3.81,z,w,.38,d,0x8d9290,slate);
      shaft(x,-2.66,z,1.04,1.92,blue);
      for(const y of [-3.58,-2.15,-1.72])shaft(x,y,z,1.15,.16,steel);
      for(let j=0;j<14;j++){
        const a=j*Math.PI/7,s=Math.sin(a),c=Math.cos(a);
        shaft(x+1.03*s,-1.61,z+1.03*c,.073,.1,dark,'y',6);
        box(x+1.037*s,-2.86,z+1.037*c,.084,1.2,.094,0x22404b,undefined,0,a);
      }
      shaft(x,-1.49,z,.74,.43,0xb77133);
      const facing=z< -21.5?1:-1;
      box(x,-2.85,z+facing*1.13,.69,.82,.18,metal);
      shaft(x,-2.77,z+facing*1.25,.231,.08,white,'z');
      box(x+.07,-2.77,z+facing*1.3,.15,.025,.018,dark);
      box(x,-3.12,z+facing*1.24,.39,.065,.035,amber);
      glow(x,-3.98,z+facing*1.46,2.5,2.5,amber);
    }
  }
}

function powerHouse({props},{box,shaft,flat,decal,glow,light,metal,dark,teal,amber}){
  const blue=0x36677a,steel=0x7995a1,copper=0xad653b;
  const cabinet=flat(texture(256,512,(c,w,h)=>{
    c.fillStyle='#33424d';c.fillRect(0,0,w,h);
    c.fillStyle='#d8a450';c.font='bold 25px monospace';c.fillText('GRID | 04',22,48);
    c.fillStyle='#101a20';c.fillRect(15,67,226,165);
    for(let j=0;j<6;j++){
      c.fillStyle='#73daad';c.fillRect(26,76+j*25,42+j*28,12);
      c.fillStyle='#e19258';c.fillRect(205,76+j*25,16,12);
    }
    for(let i=0;i<5;i++)for(let j=0;j<4;j++){
      c.fillStyle='#111c23';c.fillRect(21+i*45,252+j*48,34,39);
      c.fillStyle=(i+j)%3?'#4c6977':'#b07653';c.fillRect(25+i*45,262+j*48,26,16);
    }
    for(let j=0;j<4;j++){c.fillStyle='#172128';c.fillRect(26,461+j*10,186,6)}
  }));
  for(const {kind,x,z,w,d} of props){
    if(kind==='subDynamo'){
      box(x,-3.87,z,w,.26,d,metal);
      shaft(x,-2,z,1.88,3.66,blue,'y',24);
      for(const y of [-3.59,-3.16,-1.31,-.72])shaft(x,y,z,2.01,.2,metal,'y',24);
      for(const y of [-3.39,-1.07])shaft(x,y,z,1.94,.13,0x63e4ec,'y',24);
      for(let j=0;j<9;j++)shaft(x,-2.95+j*.18,z,1.91,.08,copper,'y',24);
      for(let j=0;j<16;j++){
        const a=j*Math.PI/8,s=Math.sin(a),c=Math.cos(a);
        box(x+1.933*s,-2.27,z+1.933*c,.21,1.79,.18,steel,undefined,0,a);
        shaft(x+1.88*s,-3.02,z+1.88*c,.078,.12,dark,'y',6);
        if(j%4===0)decal(light,x+2.058*s,-1.1,z+2.058*c,3.1,1.86,teal,a)
      }
      glow(x,-3.976,z,8.6,8.6,0x67f3ff);
    }else if(kind==='subCabinet'){
      box(x,-2.875,z,w,2.25,d,metal);
      for(const side of [-1,1])for(const j of [-1.5,-.5,.5,1.5]){
        const dx=x+side*.647;
        decal(cabinet,dx,-2.86,z+j*1.1,1.02,1.96,0xffffff,side*half);
        box(dx,-1.81,z+j*1.1,.032,.048,.49,j<0?amber:teal);
      }
    }else if(kind==='subCell'){
      box(x,-3.17,z,w,1.63,d,dark);
      for(const s of [-1,1])for(const j of [-1,0,1]){
        box(x+s*1.055,-3.21,z+j*1.075,.078,1.3,.97,blue);
        for(const y of [-3.7,-2.71])box(x+s*1.1,y,z+j*1.075,.03,.075,.68,steel);
        shaft(x+s*.62,-2.245,z+j*1.075,.17,.22,s>0?0xb24530:steel,'y',8)
      }
      box(x,-2.33,z,.11,.096,3.32,amber);
    }
  }
  for(const side of [-1,1]){
    box(0,-3.989,16.5*side,39.7,.018,.11,amber);
    box(18*side,-3.986,0,.11,.022,37.7,amber);
    shaft(0,-.55,16.5*side,.22,39.76,0x326f82,'x',10);
    for(let j=-18;j<=18;j+=4)shaft(j,-.55,16.5*side,.275,.09,steel,'x',10);
  }
}

// Each large prop stands inside the exact swept footprint in underground.js.
// No new draw calls for individual valves, bunks, washer doors or boxes.
function serviceLevel({props,rooms,tiles},{box,shaft,put,plain,brick,slate,flat,decal,glow,light,metal,dark,amber,teal,white},hotel){
  const rust=0x804730,brass=0xab814d,cream=0xa6a296,enamel=0x637575,green=0x475943,red=0x95341a;
  const clock=flat(texture(192,192,(c,w,h)=>{
    c.translate(96,96);c.beginPath();c.arc(0,0,94,0,Math.PI*2);c.fillStyle='#e3dcc1';c.fill();
    for(let i=0;i<27;i++){
      c.rotate(.224);c.fillStyle=i>19?'#9f281d':'#2a3531';c.fillRect(-2,-86,4,i%3?10:17);
    }
    c.rotate(.817);c.fillStyle='#462720';c.fillRect(-3,-79,7,106);
  }),{alphaTest:.55});
  const hoop=(x,y,z,r,c,axis='z')=>{
    const g=new T.TorusGeometry(r,.04,5,18);
    if(axis==='x')g.rotateY(half);
    if(axis==='y')g.rotateX(half);
    put(g.translate(x,y,z),plain,c);
  }
  for(const b of props){
    const {x,z,w,d,h}=b;
    if(b.kind==='subPier'){
      box(x,-2,z,w,4,d,0xa3ad9c,brick);
      for(const y of [-3.78,-.49])box(x,y,z,w+.082,.283,d+.08,metal);
      for(const y of [-2.87,-2.61])box(x,y,z,w+.012,.132,d+.012,0xa98842);
    }
    if(b.kind==='subValve'){
      shaft(x,-2.913,z,.928,2.176,green);
      shaft(x,-2.337,z,.45,2.29,rust,'x');
      for(const v of [-1,1]){
        shaft(x+v*1.03,-2.337,z,.634,.152,brass,'x');
        for(let i=0;i<8;i++){
          const a=i*Math.PI*.25;
          shaft(x+v*1.13,-2.337+.523*Math.cos(a),z+.523*Math.sin(a),.048,.132,metal,'x',6);
        }
      }
      shaft(x,-1.739,z,.37,.644,metal);
      hoop(x,-1.386,z,.632,red,'y');
      for(let j=0;j<3;j++)box(x,-1.39,z,1.24,.065,.06,red,plain,0,j*Math.PI/3);
      shaft(x,-2.136,z+.932,.282,.145,dark,'z');
      decal(clock,x,-2.134,z+1.015,.481,.481,0xb6ac84);
      glow(x,-3.969,z,3.26,3.44,0x524926);
    }
    if(b.kind==='subBunk'){
      for(const u of [-1,1])for(const v of [-1,1])shaft(x+.642*u,-2.901,z+1.5*v,.052,2.198,enamel,'y',8);
      for(const j of [0,1]){
        const h=-3.63+j*1.113;
        box(x,h,z,1.4,.13,3.132,metal);
        box(x,h+.168,z,1.326,.212,3.041,0xa5a089);
        box(x,h+.309,z+.372,1.357,.118,2.267,green);
        box(x,h+.393,z-1.071,1.089,.217,.525,0xc5b78c,plain,0,.041);
        box(x,h+.44,z-1.5,1.324,.066,.078,metal);
      }
      for(let i=0;i<4;i++)box(x,-3.8+i*.476,z+1.566,1.351,.057,.065,enamel);
    }
    if(b.kind==='subBoiler'){
      shaft(x,-2.051,z,1.383,3.638,0x6e432f);
      for(const y of [-3.76,-2.878,-1.14,-.384])shaft(x,y,z,1.475,.137,brass);
      for(const v of [-1,1]){
        const side=Math.sign(z+1);
        shaft(x+v*1.48,-1.936,z,.121,3.612,metal);
        shaft(x+.479*v,-1.72,z-side*1.363,.226,.207,dark,'z');
        decal(clock,x+.479*v,-1.716,z-side*1.481,.373,.373,cream,side>0?Math.PI:0);
        if(v===1){
          box(x,-2.972,z-side*1.349,1.125,.88,.227,metal);
          for(let j=-2;j<=2;j++)box(x+.168*j,-2.945,z-side*1.468,.063,.586,.019,0xfd8634);
          glow(x,-3.979,z-side*1.681,3.532,2.511,0xfb732b);
          decal(light,x,-2.954,z-side*1.558,2.36,2.114,0xeb5119,side>0?Math.PI:0);
        }
      }
    }
    if(b.kind==='subWasher'){
      const j=z<-24?1:-1;
      box(x,-2.814,z,w,h,d,0x919b92);
      box(x,-2.632,z+j*.984,w*.87,1.811,.099,enamel);
      shaft(x,-2.987,z+j*1.022,.754,.099,metal,'z',24);
      shaft(x,-2.987,z+j*1.085,.597,.044,0x142429,'z',24);
      hoop(x,-2.987,z+j*1.123,.655,cream);
      box(x,-1.951,z+j*1.036,1.94,.329,.064,metal);
      for(let k=0;k<6;k++)shaft(x-.721+k*.252,-1.935,z+j*1.092,.046,.048,k===1?teal:brass,'z',8);
      for(let k=0;k<3;k++)box(x+.037*k,-1.554+.106*k,z,.797,.112,.701,cream,plain,0,.09*k);
    }
    if(b.kind==='subPantry'){
      for(const u of [-1,1])for(const v of [-1,1])box(x+u*1.991,-2.847,z+v*.549,.074,2.31,.076,enamel);
      for(let j=0;j<4;j++){
        const h=-3.793+j*.635;
        box(x,h,z,4.066,.079,1.23,enamel);
        if(j===3)continue;
        for(let k=-2;k<=2;k++){
          const u=x+k*.736;
          if((k+j+4)%4===0)continue;
          if((k+j)%2){
            box(u,h+.281,z,.662,.472,.792,0xa18157);
            box(u,h+.278,z,.111,.478,.805,0x765037);
          }else for(const s of [-1,0,1]){
            shaft(u+.181*s,h+.194,z+.068*s,.088,.309,0x56744d,'y',8);
            shaft(u+.181*s,h+.341,z+.068*s,.094,.047,brass,'y',8);
          }
        }
      }
    }
  }
  if(hotel){
    // A narrow tiled delivery lane follows the long back-of-house runs.
    for(const q of tiles)if(q.w>9||q.d>9){
      for(const s of [-1,1])box(q.x+(q.w>q.d?0:.958*s),-3.989,q.z+(q.w>q.d?.958*s:0),q.w>q.d?q.w:.072,.016,q.w>q.d?.072:q.d,0xb58745);
    }
    for(const s of [-1,1]){
      for(let j=0;j<3;j++)shaft(0,-.541,s*2.179-1+j*.246,.115,32.94,rust,'x',10);
    }
  }else{
    for(const x of [-6.291,-1.714])shaft(x,-.967,-24,.243,31.4,0x4f6454,'z',12);
  }
}
