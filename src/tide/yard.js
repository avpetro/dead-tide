import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {blocks,drops,arenas} from 'tide/shared.js';
import {cutGround,groundSize,overOpening} from 'tide/terrain.js';
import {buildPort} from 'tide/port.js';


const tau=Math.PI*2;
let seed=143791;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=arr=>arr[Math.floor(rand()*arr.length)];
function canvas(w,h,paint){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  const c=el.getContext('2d');paint(c,w,h);
  const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return t;
}
function stain(c,w,h,n){
  for(let i=0;i<n;i++){
    const x=rand()*w,y=rand()*h,r=rand();
    c.fillStyle=pick(['#24180d51','#15191346','#8f371844','#160f0d36','#ffffff29']);
    c.fillRect(x,y,rand()*6+.6,r*r*r*r*43+1);
  }
}
const glowMap=canvas(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);for(const [n,v] of [[0,1],[.09,.78],[.25,.33],[.58,.09],[1,0]])g.addColorStop(n,'rgba(255,255,255,'+v+')');
  c.fillStyle=g;c.fillRect(0,0,128,128)
});
const dark=canvas(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#000e');g.addColorStop(.35,'#0009');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128);
});
export function contact(size=1.7){
  const mesh=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map:dark,transparent:true,depthWrite:false,opacity:.89}));
  mesh.rotation.x=-Math.PI/2;return mesh;
}
export function halo(color,size){
  const s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false}));
  s.scale.setScalar(size);return s;
}
function makePaint(skin){
  return canvas(1536,384,(c,w,h)=>{
    const color=['#874431','#29485e','#345f62','#ad7c44'][skin];
    c.fillStyle=color;c.fillRect(0,0,w,h);
    for(let i=0;i<480;i++){
      const x=rand()*w;const g=c.createLinearGradient(x,0,x,rand()*h+100);
      g.addColorStop(0,pick(['#110a0a80','#57201280','#ffffff38']));g.addColorStop(1,'#180d0700');
      c.fillStyle=g;c.fillRect(x,0,2+rand()*16,h)
    }
    c.fillStyle='#eee4cd';c.font='148px Anton, sans-serif';c.fillText(['NORTHSTAR','PELAGIC','TRANSIT','CAUTION'][skin],109,252);
    c.font='bold 28px monospace';c.fillText('NTL  37'+skin+'  90-2',1220,65);c.fillText('45 G1',1220,107);
    c.fillStyle='#ecdb95';c.fillRect(1248,236,76,74);c.fillStyle='#211b17';c.font='bold 21px monospace';c.fillText('2.7m',1261,262);c.fillText('9’6”',1261,296);
    for(let i=0;i<30;i++){
      const x=i*w/30;c.fillStyle='#060d16aa';c.fillRect(x,0,7,h);c.fillStyle='#16131955';c.fillRect(x+7,0,20,h);c.fillStyle='#f8ebd435';c.fillRect(x+25,0,5,h)
    }
    stain(c,w,h,12600);
    for(let i=0;i<880;i++){
      c.fillStyle=pick(['#2c1f17a4','#983912ab','#18181999']);
      c.fillRect(rand()*w,rand()>.5?0:h-1,rand()*15+1,(rand()-.5)*rand()**3*155)
    }
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0008');g.addColorStop(.1,'#0000');g.addColorStop(.6,'#0001');g.addColorStop(1,'#000c');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
}
function doorMap(skin){
  return canvas(384,768,(c,w,h)=>{
    const paint=['#804535','#2d475b','#315458','#8f5d38'][skin];
    c.fillStyle=paint;c.fillRect(0,0,w,h);
    for(let j=0;j<5;j++){
      const y=38+j*144;
      const g=c.createLinearGradient(0,y,0,y+113);
      for(const [k,color] of [[0,'#000c'],[.05,'#130f1e55'],[.29,'#12131733'],[.9,'#0003'],[.97,'#fffffb33'],[1,'#19100366']])g.addColorStop(k,color);
      c.fillStyle=g;c.fillRect(20,y,344,116)
    }
    c.font='26px Mono, monospace';c.fillStyle='#dfd9bc';c.fillText('CTU 305 1'+skin,107,108);c.fillText('42G1',107,140);
    for(let j=0;j<5;j++){c.fillStyle='#eae7dda0';c.font='bold 12px monospace';c.fillText(['MAX.GROSS   32,500 KG','TARE         2,600 KG','PAYLOAD     29,900 KG','CAPACITY      33.2 M3','CSC  44-A   1893-9522'][j],112,208+j*16)}
    c.fillStyle='#ceb464';c.fillRect(131,347,113,91);c.fillStyle='#171717';c.font='bold 24px monospace';c.fillText('CAUTION',138,373);c.fillText(' 2.7 M',141,414);
    c.fillStyle='#ccc4ae';c.fillRect(122,559,132,88);c.fillStyle='#282823';c.fillRect(127,564,121,15);
    for(let i=0;i<23;i++)c.fillRect(127+5*i,585,1+rand()*3,40);
    stain(c,w,h,3600);
    for(let i=0;i<830;i++){
      c.fillStyle=pick(['#64271766','#33160970','#0000004a','#cc561f61']);
      const side=pick([0,1]);c.fillRect(side*w,rand()*h,(side?-1:1)*rand()**4*65,rand()*36);
      c.fillRect(rand()*w,side*h,rand()*10,(side?-1:1)*rand()**4*113);
    }
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#020511aa');g.addColorStop(.2,'#11121700');g.addColorStop(.72,'#110a0300');g.addColorStop(1,'#120805cc');c.fillStyle=g;c.fillRect(0,0,w,h);
  })
}
function woodMap(){
  return canvas(512,512,(c,w,h)=>{
    c.fillStyle='#704729';c.fillRect(0,0,w,h);
    for(let i=0;i<7;i++){
      c.fillStyle=pick(['#ad784a','#b18156','#8e633e','#be8f55']);c.fillRect(i*73+2,0,70,h)
    }
    stain(c,w,h,5600);
    c.fillStyle='#25201b';c.font='bold 76px monospace';c.fillText('↑↑  13',104,328);c.fillStyle='#ddd2b7';c.fillRect(58,44,180,105);
    for(let i=0;i<46;i++){c.fillStyle='#151b1c';c.fillRect(70+3.3*i,60,1+rand()*1.6,64)}
    c.lineWidth=48;c.strokeStyle='#6b472c';c.strokeRect(10,10,492,492);stain(c,w,h,800);
  })
}
export function makeGround(scene,sky,obstacles=blocks,label='PIER 13'){
  const loader=new T.TextureLoader();
  function tiled(file,srgb=false){
    const tex=loader.load(window.art[file]);
    if(srgb)tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(24,24);tex.anisotropy=2;return tex
  }
  const map=tiled('Color',true),normalMap=tiled('NormalGL'),roughnessMap=tiled('Roughness');
  const mat=new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.43,.43),roughnessMap,roughness:.67,metalness:.14,color:0xb0bfce,envMapIntensity:1.05});
  const ground=new T.Mesh(cutGround(new T.PlaneGeometry(groundSize,groundSize)),mat);
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  const target=new T.WebGLRenderTarget(704,396,{type:T.HalfFloatType});
  const virtual=new T.PerspectiveCamera,uvmat=new T.Matrix4();
  const intensity={value:0};
  mat.onBeforeCompile=s=>{
    s.uniforms.reflections={value:target.texture};s.uniforms.mirrorMatrix={value:uvmat};s.uniforms.wet=intensity;
    s.vertexShader='uniform mat4 mirrorMatrix; varying vec4 coords;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n coords=mirrorMatrix*modelMatrix*vec4(position,1.);');
    s.fragmentShader='uniform sampler2D reflections; uniform float wet; varying vec4 coords;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(wet>.5){
      vec2 samplePos=coords.xy/coords.w*.5+.5;
      vec2 disturbance=texture2D(normalMap,vNormalMapUv).rg-.5;
      vec2 st=vMapUv*.22;
      float pool=smoothstep(-.3,.52,sin(st.x*6.7+st.y*3.7+sin(st.x*9.))*cos(st.y*9.)+sin(14.*st.x+4.*st.y)*.33+disturbance.y*.8);
      samplePos+=disturbance*vec2(.05,.16)*(1.3-.85*pool);
      vec3 bounce=texture2D(reflections,samplePos).rgb;
      float f=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float valid=step(0.,coords.w)*smoothstep(0.,.05,min(min(samplePos.x,samplePos.y),1.-max(samplePos.x,samplePos.y)));
      outgoingLight=mix(outgoingLight,bounce,valid*wet*(.07+.49*f)*(.37+.63*pool));}
      #include <opaque_fragment>`);
  };
  let count=0,underground;
  function reflect(renderer,cam,mode){
    // Reuse the last projective frame on Adaptive. Stop the second pass
    // when the resolution controller signals sustained GPU pressure.
    const enabled=mode>0&&cam.position.y>.02&&
      (renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float'));
    if(!enabled)count=0;
    intensity.value=enabled?(mode>=2?1:.73):0;
    if(!intensity.value||count++%(mode>=2?3:6))return;
    virtual.position.copy(cam.position);virtual.position.y*=-1;
    const f=cam.getWorldDirection(new T.Vector3());f.y*=-1;
    virtual.up.set(0,1,0).applyQuaternion(cam.quaternion);virtual.up.y*=-1;
    virtual.lookAt(virtual.position.clone().add(f));virtual.projectionMatrix.copy(cam.projectionMatrix);virtual.updateMatrixWorld();
    uvmat.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    // The mirrored camera is below the road, inside the tunnel network.
    underground??=scene.children.find(child=>child.userData.underground);
    const visible=underground?.visible;
    if(underground)underground.visible=false;
    ground.visible=false;paint.visible=false;
    const previous=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,virtual);
    }finally{
      renderer.setRenderTarget(previous);
      ground.visible=true;paint.visible=true;
      if(underground)underground.visible=visible;
    }
  }
  const decals=canvas(2048,2048,(c,w,h)=>{
    c.save();c.translate(w/2,h/2);c.scale(w/groundSize,h/groundSize);
    c.lineWidth=.12;c.strokeStyle='#f8b22f94';
    for(const x of [-48,-31,-26,-18.6,-9.75,3,16.5,25.5,31,48]){c.beginPath();c.moveTo(x,-52);c.lineTo(x,52);c.stroke()}
    c.strokeStyle='#e2debcaa';c.lineWidth=.19;c.setLineDash([2,2]);
    for(const z of [-48,-30,-26,-3,13,26,30,48]){c.beginPath();c.moveTo(-52,z);c.lineTo(52,z);c.stroke()}
    c.setLineDash([]);c.lineWidth=.034;c.strokeStyle='#0b141e8a';
    for(let i=-48;i<=48;i+=6){c.beginPath();c.moveTo(-52,i);c.lineTo(52,i);c.stroke()}
    c.fillStyle='#ecc5786f';c.font='.94px Anton, sans-serif';
    for(const [x,z] of [[-1.5,7],[-16,-12],[16,20],[4,-17],[-2,-42],[-2,45],[-46,2],[41,2]]){
      c.fillText(label,x+.29,z);
      c.beginPath();c.moveTo(x+.5,z-1.7);c.lineTo(x+1.45,z-2.9);c.lineTo(x+2.4,z-1.7);c.lineTo(x+1.45,z-2.25);c.fill()
    }
    c.restore();c.globalCompositeOperation='destination-out';
    for(let i=0;i<56000;i++){c.fillStyle='rgba(0,0,0,'+rand()+')';c.fillRect(rand()*w,rand()*h,rand()*7+1,rand()*7+1)}
    c.globalCompositeOperation='source-over';c.translate(w/2,h/2);c.scale(w/groundSize,h/groundSize);
    for(const b of obstacles){
      if(b.outer||b.bottom||b.kind==='barricade')continue;
      c.shadowColor='#030609';c.shadowBlur=26;c.fillStyle='#070b0fd8';c.fillRect(b.x0-.06,b.z0-.06,b.w+.12,b.d+.12);
    }
  });
  const paint=new T.Mesh(ground.geometry,new T.MeshBasicMaterial({map:decals,transparent:true,opacity:.74,depthWrite:false,color:0xb4bdd2}));
  paint.rotation.x=-Math.PI/2;paint.position.y=.009;scene.add(paint);
  return reflect;
}
export function buildYard(scene){
  scene.background=new T.Color('#728a99');
  scene.fog=new T.FogExp2(0x577383,.0108);
  const sky=new T.TextureLoader().load(window.art.sky);sky.colorSpace=T.SRGBColorSpace;
  sky.mapping=T.EquirectangularReflectionMapping;scene.environment=sky;scene.environmentIntensity=.48;
  const dome=new T.Mesh(new T.SphereGeometry(170,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sky:{value:sky}},
    vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D sky; varying vec3 v;
    void main(){
      vec3 d=normalize(v);
      vec2 st=vec2(atan(d.z,d.x)/6.283185+.5,asin(d.y)/3.14159+.5);
      vec3 s=texture2D(sky,st).rgb;
      float b=dot(s,vec3(.21,.72,.07));
      vec3 color=pow(vec3(b),vec3(1.7))*vec3(.66,1.09,1.42)+vec3(.014,.048,.085);
      float m=distance(d,normalize(vec3(-.4,.36,-1.)));
      color+=vec3(.54,.85,1.)*(3.2*(1.-smoothstep(.036,.039,m))+.3*exp(-10.*m)+.35*exp(-35.*m));
      color=mix(vec3(.095,.178,.235),color,smoothstep(-.06,.24,d.y));
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`}));
  scene.add(dome);
  const hemi=new T.HemisphereLight(0xb6dcff,0x6e5d56,1.4);scene.add(hemi);
  const key=new T.DirectionalLight(0xcdeaff,1.95);key.position.set(-70,66.5,-35);
  key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-75,right:75,bottom:-75,top:75,near:1,far:196});key.shadow.normalBias=.025;key.shadow.bias=-.00024;
  scene.add(key);
  const tickPort=buildPort(scene);
  const reflect=makeGround(scene,sky);
  const groups=new Map;
  const mat=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.64,...options});
  const rubber=mat(0x1c2223),steel=mat(0x475156,{metalness:.6}),pale=mat(0x9ea2a0,{metalness:.58}),rust=mat(0x5d3523),yellow=mat(0xdf891a);
  const warning=mat(0xff5500,{emissive:0xff4813,emissiveIntensity:4});
  const wood=mat(0xffffff,{map:woodMap()}),beam=mat(0x77563b);
  const paint=[0,1,2,3].map(i=>mat(0xffffff,{map:makePaint(i),metalness:.25,roughness:.58}));
  const doors=[0,1,2,3].map(k=>mat(0xffffff,{map:doorMap(k),metalness:.27,roughness:.59}));
  const colors=[0x824535,0x2b465d,0x33585e,0x935e39].map(n=>mat(n,{metalness:.24}));
  const barrel=mat(0x9f3c18),white=mat(0xb1ac91);
  const grip=mat(0xf2bb50,{metalness:.25,emissive:0x805113,emissiveIntensity:.44});
  const marking=mat(0xffffff,{map:canvas(256,256,(c,w,h)=>{
    c.fillStyle='#14272b';c.fillRect(0,0,w,h);c.strokeStyle='#ffcb60';
    c.lineWidth=11;c.strokeRect(9,9,238,238);
    c.lineWidth=22;
    for(const y of [61,137]){
      c.beginPath();c.moveTo(48,y+59);c.lineTo(128,y);c.lineTo(208,y+59);c.stroke();
    }
    stain(c,w,h,440);
  }),emissive:0x453318,emissiveIntensity:.33});
  const cube=new T.BoxGeometry(),wheel=new T.CylinderGeometry(.5,.5,1,12),square=new T.PlaneGeometry();
  function add(g,m,x,y,z,w,h,d,ry=0,rz=0){
    const geo=g.clone().scale(w,h,d).rotateZ(rz).rotateY(ry).translate(x,y,z);
    if(!groups.has(m))groups.set(m,[]);groups.get(m).push(geo)
  }
  function crate(x,y,z){
    add(cube,wood,x,y,z,1.37,1.37,1.37);
    for(const i of [-.51,.51]){add(cube,steel,x+i,y,z,.055,1.394,1.394);add(cube,beam,x,y+i,z,1.419,.11,1.419)}
  }
  for(const b of blocks){
    if(b.outer)continue;
    const {x,z,w,d,skin}=b;
    if(b.kind==='bin'){
      for(let j=0;j<Math.round(b.h/2.7);j++){
        const a=w<d?Math.PI/2:0,k=(skin+j*3)%4,m=colors[k];
        const local=(g,col,u,y,v,W,H,D,angle=0)=>add(g,col,x+u*Math.cos(a)+v*Math.sin(a),y+j*2.7,z-u*Math.sin(a)+v*Math.cos(a),W,H,D,a+angle);
        local(cube,m,0,1.35,0,9.94,2.65,2.48);
        if(b.climb){
          // Ribbed roof deck, visible grab handles and painted lift marks.
          for(let i=-14;i<=14;i++)local(cube,m,i*.333,2.677,0,.165,.046,2.28);
          for(const s of [-1,1]){
            local(cube,grip,0,2.69,s*1.13,9.91,.03,.064);
            local(cube,grip,4.94*s,2.69,0,.072,.03,2.3);
            local(square,marking,5.08*s,1.755,0,.45,.45,1,s*Math.PI/2);
            for(const u of [-3.93,3.93]){
              local(square,marking,u,1.68,1.332*s,.45,.45,1,s>0?0:Math.PI);
              for(const y of [1.04,2.26]){
                local(cube,grip,u,y,1.38*s,.63,.058,.06);
                for(const side of [-1,1])local(cube,steel,u+.29*side,y,1.33*s,.054,.095,.16);
              }
            }
          }
        }
        for(const s of [-1,1]){
          local(square,paint[k],0,1.35,s*1.25,10,2.6,1,s===1?0:Math.PI);
          for(let i=0;i<30;i++)local(cube,m,-4.965+i/3,1.35,1.267*s,.036,2.53,.065);
          for(const y of [.075,2.625])local(cube,steel,0,y,1.254*s,10,.15,.1);
          for(const t of [-1,1]){
            local(cube,m,4.97*s,1.35,t*.615,.075,2.65,1.19);
            local(cube,steel,4.92*s,1.35,t*1.215,.16,2.69,.18);
            for(const u of [.36,.94]){
              local(cube,pale,5.04*s,1.35,t*u,.06,2.53,.05);
              for(const y of [.3,1.3,2.42])local(cube,rubber,5.065*s,y,t*u,.07,.08,.15);
            }
            local(square,doors[k],5.014*s,1.35,t*.615,1.19,2.62,1,s*Math.PI/2);
            for(const y of [.3,1.3,2.42])local(cube,steel,5.068*s,y,t*1.07,.068,.091,.31);
            local(cube,pale,5.103*s,1.1,t*.64,.035,.052,.53);
          }
          for(const y of [.12,2.54])local(cube,yellow,s*4.5,y,1.311,.38,.066,.012);
        }
      }
    }else if(b.kind==='crate'){
      crate(x,.71,z);if(b.h>2)crate(x,2.13,z)
    }else if(b.kind==='drum'){
      for(const i of [-.42,.42]){
        add(wheel,barrel,x+i,.57,z,.79,1.12,.79);
        for(const y of [.045,.33,.79,1.11])add(wheel,rubber,x+i,y,z,.816,.048,.816);
        add(wheel,white,x+i,.55,z,.8,.21,.8);add(wheel,rubber,x+i+.16,1.135,z,.11,.025,.11);
      }
    }
  }
  for(let i=0;i<950;i++){
    const x=rand()*102-51,z=rand()*102-51;
    if(overOpening(x,z))continue;
    if(rand()<.37)add(cube,pick([steel,rust,rubber]),x,.025,z,rand()*.3,.05+rand()*.04,rand()*.16,rand()*tau);
    else add(cube,pick([white,beam,rubber]),x,.018,z,.12+rand()*.17,.009,.18+rand()*.12,rand()*tau);
  }
  const flares=[];
  const wisps=canvas(128,128,(c,w,h)=>{
    for(let i=0;i<185;i++){
      const a=rand()*tau,r=rand()*47,k=rand()*16+4,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r;
      const g=c.createRadialGradient(x,y,0,x,y,k);g.addColorStop(0,'#ffffff44');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(x-k,y-k,k*2,k*2)
    }
  });
  const flames=[];
  function smoke(x,z){
    for(let i=0;i<7;i++){
      const s=new T.Sprite(new T.SpriteMaterial({map:wisps,depthWrite:false,transparent:true,color:0xff7034,blending:T.AdditiveBlending}));
      s.position.set(x,.4,z);scene.add(s);flames.push({s,x,z,seed:rand(),phase:i/7})
    }
  }
  for(const [x,z] of [[-4.7,-1.4],[10.8,6.9],[-18.6,14.1],[17,-17],[-12,-10],[14,19]]){
    add(wheel,rubber,x,.12,z,.19,.23,.19);add(wheel,warning,x,.29,z,.139,.19,.139);
    const lamp=halo(0xff5615,4.4);lamp.position.set(x,.4,z);scene.add(lamp);
    const core=halo(0xffb172,1.2);core.position.set(x,.42,z);scene.add(core);
    const light=new T.PointLight(0xff480e,24,10,1.65);light.position.set(x,.86,z);scene.add(light);
    flares.push({lamp,light});smoke(x,z)
  }
  for(const [x,z] of [[-6.32,9.87],[12,-1],[-17.4,-5.84],[19.9,-8],[-16.6,19.26]]){
    add(wheel,steel,x,3,z,.115,6,.115);add(cube,rubber,x,5.96,z,1.07,.56,.4);
    add(cube,warning,x,5.96,z,1,.41,.42);
    const h=halo(0xffac59,4.6);h.position.set(x,5.94,z+.29);scene.add(h);
  }
  for(const [m,geos] of groups){
    const mesh=new T.Mesh(mergeGeometries(geos),m);mesh.receiveShadow=true;mesh.castShadow=true;scene.add(mesh);
    for(const g of geos)g.dispose()
  }
  groups.clear();
  const sheltered=[...arenas.pier.houses,arenas.pier.hall];
  const rain=new Float32Array(3300*6);
  for(let i=0;i<rain.length;i+=6){
    rain[i]=rand()*104-52;rain[i+1]=rand()*17;rain[i+2]=rand()*104-52;
    while(overOpening(rain[i],rain[i+2])||sheltered.some(h=>rain[i]>h.x0-.4&&rain[i]<h.x1+.4&&rain[i+2]>h.z0-.4&&rain[i+2]<h.z1+.4)){
      rain[i]=rand()*104-52;rain[i+2]=rand()*104-52;
    }
    rain[i+3]=rain[i]-.045;rain[i+4]=rain[i+1]+.38;rain[i+5]=rain[i+2]-.04;
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(rain,3));
  const streaks=new T.LineSegments(geo,new T.LineBasicMaterial({color:0xbae9ff,transparent:true,opacity:.19,depthWrite:false}));streaks.frustumCulled=false;scene.add(streaks);
  return {reflect,update(t,dt,mode){
    dome.position.y=0;tickPort?.(t);
    flares.forEach(({lamp,light},i)=>{const r=.94+.08*Math.sin(t*37+i*21)+.09*rand();lamp.material.opacity=r;light.intensity=26*r});
    for(const {s,x,z,seed,phase} of flames){
      const a=(t*.43+phase)%1;
      s.visible=mode>0;
      s.position.set(x+a*(a+seed*.5)+Math.sin(t*2.4+seed*tau)*a*.17,.42+a*2.1,z+a*.4*seed);
      s.scale.setScalar(.25+a*2.75);s.material.rotation=t*(seed-.5)+a;s.material.opacity=.58*(1-a)**1.6;
    }
    streaks.visible=mode>0;
    if(mode)for(let i=0;i<rain.length;i+=6){
      rain[i+1]-=dt*14;if(rain[i+1]<0)rain[i+1]+=17;
      rain[i+4]=rain[i+1]+.36
    }
    geo.attributes.position.needsUpdate=true;
  }};
}
export function gift(kind){
  const g=new T.Group(),d=drops[kind];
  const tex=canvas(160,160,c=>{
    c.strokeStyle=d.color;c.fillStyle='#06151aea';c.lineWidth=7;c.beginPath();c.moveTo(80,6);c.lineTo(154,80);c.lineTo(80,154);c.lineTo(6,80);c.closePath();c.fill();c.stroke();
    c.fillStyle='#fff';c.font='bold 56px sans-serif';c.textAlign='center';c.fillText(d.icon,80,99)
  });
  const s=new T.Sprite(new T.SpriteMaterial({map:tex,toneMapped:false}));g.add(s,halo(d.color,2.5));return g;
}
