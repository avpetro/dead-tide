// Broken infrastructure on the main approaches. Keep the centre route clear.
// One static mesh per finish, shared by the normal, shadow and reflection passes.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI,H=PI/2,sin=Math.sin,cos=Math.cos;
const iron=0x353e42,rust=0x7a442c,steel=0x7b817d,black=0x14191b,brass=0xbb864a,
      amber=0xda8e29,ivory=0xddd5bc;
const up=new T.Vector3(0,1,0);
function workshop(scene,tree){
  const groups=new Map(),cube=new T.BoxGeometry(),plane=new T.PlaneGeometry();
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.44});
  const matte=new T.MeshLambertMaterial({vertexColors:true});
  const light=new T.MeshBasicMaterial({vertexColors:true});
  const frame=new T.Matrix4();
  let seed=10929587;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function origin(x=0,y=0,z=0,a=0,b=0){
    frame.makeRotationFromEuler(new T.Euler(0,a,b,'YXZ')).setPosition(x,y,z);
  }
  function put(geo,tint,m=metal){
    const count=geo.attributes.position.count,colors=new Float32Array(count*3);
    const paint=new T.Color(tint);
    for(let i=0;i<count;i++)paint.toArray(colors,i*3);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.applyMatrix4(frame);
    if(!groups.has(m))groups.set(m,[]);
    groups.get(m).push(geo);
  }
  function box(x,y,z,w,h,d,c,m,rx=0,ry=0,rz=0){
    put(cube.clone().scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),c,m);
  }
  function card(x,y,z,w,h,c,m,rx=0,ry=0,rz=0){
    put(plane.clone().scale(w,h,1).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z),c,m);
  }
  function pipe(a,b,r,c,m,r2=r,n=8){
    const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();
    if(len<.0001)return;
    put(new T.CylinderGeometry(r2,r,len,n).applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()))
      .translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),c,m);
  }
  function wire(a,b,dip,r=.019,c=black){
    let prev=a;
    for(let n=1;n<=10;n++){
      const t=n*.1,p=a.map((v,i)=>v+(b[i]-v)*t);
      p[1]-=dip*4*t*(1-t);
      pipe(prev,p,r,c,matte,r,5);prev=p;
    }
  }
  function stamp(size,draw){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
    draw(canvas.getContext('2d'),size);
    const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    return t;
  }
  // Vertical scoring and rain runs in local coordinates. The district shader
  // supplies larger areas of dirt, indirect light and shadow in world space.
  const finishMap=stamp(256,(c,w)=>{
    c.fillStyle=tree?'#e4dccc':'#efeeea';c.fillRect(0,0,w,w);
    for(let i=0;i<1850;i++){
      const x=rand()*w,y=rand()*w;
      c.fillStyle=i%4?'#1a192224':'#fff9e638';
      c.fillRect(x,y,rand()*3+.7,1+rand()**5*(tree?85:22));
    }
    for(let j=0;j<(tree?176:62);j++){
      const x=rand()*w,y=tree?rand()*w:(j%2?w-1:0),dy=(j%2?-1:1)*rand()*(tree?106:68);
      c.strokeStyle=tree?'#221a1570':'#712f0f65';
      c.lineWidth=.7+rand()*2.9;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*5,y+dy);c.stroke();
    }
  });
  if(tree)matte.map=finishMap;
  else metal.map=finishMap;
  const shade=new T.MeshBasicMaterial({vertexColors:true,map:stamp(128,c=>{
    const g=c.createRadialGradient(64,64,5,64,64,64);
    g.addColorStop(0,'#fff');g.addColorStop(.52,'#ffffffa8');g.addColorStop(1,'#fff0');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  }),transparent:true,depthWrite:false,opacity:.78});
  function shadow(x,z,w,d){card(x,.032,z,w,d,0x060807,shade,-H)}
  function finish(){
    for(const [m,parts] of groups){
      const mesh=new T.Mesh(mergeGeometries(parts),m);
      mesh.name='Aftermath / '+m.type;
      mesh.castShadow=mesh.receiveShadow=!m.isMeshBasicMaterial;
      if(m===shade)mesh.renderOrder=2;
      scene.add(mesh);
    }
  }
  return {origin,box,pipe,wire,card,stamp,rand,matte,light,shadow,finish};
}

// Bent trunk and torn crown above the pharmacy. Generate a transparent spray of
// leaves once, then orient it along the twigs and the ivy on the two shop fronts.
function stormTree(site,{origin,box,pipe,card,stamp,rand,matte,shadow}){
  const spray=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,alphaTest:.36,
    map:stamp(256,(c,w)=>{
      c.lineCap='round';c.strokeStyle='#978867';
      function shoot(x,y,angle,len,depth){
        const dx=cos(angle),dy=sin(angle);
        c.lineWidth=depth+.9;c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*len,y+dy*len);c.stroke();
        for(let k=1;k<=6;k++){
          const u=x+k*len*dx/6,v=y+k*len*dy/6,dir=angle+(k%2?1:-1)*(.38+rand()*.85);
          if(depth&&k>1)shoot(u,v,dir,len*(.49+rand()*.17),depth-1);
          else if(!depth){
            c.save();c.translate(u,v);c.rotate(dir);c.scale(.45+.7*rand(),.55+.56*rand());
            c.fillStyle='hsl(45 14% '+(47+rand()*51)+'%)';
            c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(6,-9,18,-1);c.quadraticCurveTo(9,8,0,0);c.fill();c.restore();
          }
        }
      }
      shoot(w*.5,w,-H,118,2);
    })});
  const foliage=()=>[0x839353,0x6f743d,0xa1a346,0xb28036,0x626d3b,0x737741][Math.floor(rand()*6)];
  origin(site.x,0,site.z);
  shadow(0,0,3.8,3.4);
  box(0,.045,0,1.6,.09,1.6,iron);
  box(0,.095,0,1.49,.017,1.49,black,matte);
  for(let i=-10;i<=10;i++)box(i*.07,.11,0,.036,.021,1.46,iron);
  for(let i=0;i<19;i++){
    const a=i*2.4,r=.48+rand()*.32;
    pipe([.17*cos(a),.7*rand()+.22,.17*sin(a)],[r*cos(a),.085,r*sin(a)],.16,0x443327,matte,.036);
  }
  function limb(base,end,r,level){
    const [x,y,z]=end;
    const bark=rand()<.5?0x59473b:0x514035;
    pipe(base,end,r,bark,matte,r*(level?.68:.09),level>=3?10:6);
    if(!level){
      if(rand()<.3)return;
      for(let k=0;k<3;k++){
        const a=rand()*PI*2;
        card(x+.26*cos(a),y+.22,z+.25*sin(a),1.62,1.76,foliage(),spray,rand()-.5,a,rand()*2-1);
      }
      return;
    }
    const a=Math.atan2(z-base[2],x-base[0]),len=.6+level*.34;
    for(let k=-1;k<=1;k++){
      const b=a+k*(.68+rand()*.58),reach=len*(.42+rand()*.73);
      limb(end,[x+reach*cos(b),y+len*(.04+rand()*.96),z+reach*sin(b)],r*(k===0?.74:.47),level-1);
    }
  }
  const crotch=[.06,3.42,.17];
  pipe([0,.12,0],[-.12,1.69,.03],.48,0x49372e,matte,.32,13);
  pipe([-.12,1.63,.03],crotch,.337,0x504337,matte,.29,13);
  limb(crotch,[-.66,6.64,1.21],.26,3);
  limb(crotch,[1.42,4.34,.63],.195,2);
  limb([-.34,5.22,.71],[-1.25,7.39,-.93],.185,3);
  limb([-.48,5.75,.99],[.31,7.46,1.75],.18,3);
  for(let i=0;i<9;i++){
    const x=.12+.15*cos(i),z=.14+.14*sin(i);
    pipe([x,3.29,z],[x+.12,3.78+.71*rand(),z-.39],.073,i%2?0xb88a53:0x634e36,matte,.007,5);
  }
  origin();
  for(const side of [-1,1]){
    for(const z of (side<0?[-9.8,-2.51,.36,6.65]:[-7.64,-2.75,2.36,9.87])){
      for(let i=0;i<6;i++){
        const v=z+.22*(i-3),len=rand()*2.33+.83;
        for(let j=0;j<len;j+=.52)card(side*(7.51+rand()*.12),7.76-j,v,.86,1.32,foliage(),spray,.04,H*side,PI+rand()*.62-.31);
      }
    }
    // Matted leaves blow into the gutters and scatter across the lane.
    for(let i=0;i<208;i++){
      const x=side*(5.45-5*rand()**3),z=rand()*26-15,r=.055+.1*rand();
      card(x,.02+rand()*.02,z,r,r*.64,i%2?0x896834:0xad864b,matte,-H+rand()*.24,rand()*PI);
    }
  }
}

export function buildAtmosphere(scene,arena){
  const kit=workshop(scene,arena.id==='town');
  const prop=arena.blocks.find(b=>['stormtree','forklift','rotor'].includes(b.kind));
  if(!prop)return;
  if(prop.kind==='stormtree')stormTree(prop,kit);
  if(prop.kind==='forklift')strandedLift(prop,kit);
  if(prop.kind==='rotor')turbineFailure(prop,kit,scene);
  kit.finish();
}

// The lift has been left running under a listing cargo sling. The eye line to
// the customs barricade and the parkour path across the bins stay open.
function strandedLift(site,{origin,box,pipe,wire,card,stamp,rand,matte,light,shadow}){
  origin(site.x,0,site.z);
  shadow(0,0,3.14,5.5);
  const paint=0xd6902b,edge=0xb16a27;
  box(0,.56,0,1.28,.46,2.68,iron);
  box(0,.8,.55,1.38,.49,1.68,paint);
  box(0,1.04,.81,1.32,.23,1.16,paint);
  box(0,.74,1.42,1.26,.79,.28,edge);
  box(0,1.12,1.38,1.22,.16,.32,paint);
  box(0,.4,1.48,1.26,.14,.16,black);
  box(0,.82,1.569,1.01,.42,.025,black);
  for(let i=-3;i<=3;i++)box(0,.82+i*.056,1.59,.94,.019,.035,iron);
  for(const s of [-1,1]){
    for(const z of [-.84,.94]){
      const r=z<0?.435:.342,x=s*.69;
      shadow(x,z,.96,1.65);
      pipe([s*.47,r,z],[s*.86,r,z],r,0x1a1d20,matte,r,18);
      pipe([x,r,z],[s*.88,r,z],r*.65,steel,undefined,r*.6,15);
      pipe([x,r,z],[s*.897,r,z],r*.41,black);
      pipe([x,r,z],[s*.912,r,z],.085,iron);
      for(let j=0;j<20;j++){
        const a=j*PI*.1;
        box(x,r+sin(a)*r,z+cos(a)*r,.331,.074,.032,0x292c2c,matte,-a);
        if(j%4===0)box(.889*s,r+sin(a)*r*.5,z+cos(a)*r*.5,.026,.033,.033,ivory);
      }
    }
    box(.56*s,1.053,1.561,.186,.09,.061,0xff320a,light);
    box(.605*s,1.505,.56,.088,1.5,.092,iron);
    pipe([.6*s,.62,-.73],[.595*s,2.24,-.53],.063,iron);
    box(.69*s,.957,-.84,.365,.104,.99,paint);
    box(.58*s,1.72,-1.15,.114,2.83,.18,iron);
    box(.58*s,1.72,-1.04,.042,2.83,.055,steel);
    box(.39*s,1.67,-1.16,.075,2.74,.07,steel);
    wire([s*.25,2.9,-1.03],[s*.55,.85,-.89],.29,.034);
    box(.41*s,.47,-1.49,.14,.61,.086,iron);
    box(.41*s,.19,-1.91,.14,.064,.91,steel);
    for(let j=0;j<4;j++)box(.702*s,.874,j*.139+.73,.026,.174,.057,iron,undefined,.39);
  }
  box(0,3.04,-1.14,1.22,.136,.15,iron);
  box(0,1.16,-1.385,1.45,.14,.12,iron);
  box(0,.55,-1.39,1.45,.17,.12,iron);
  for(let j=-5;j<=5;j++)box(j*.128,.85,-1.37,.035,.66,.048,iron);
  box(0,1.17,.09,.71,.17,.62,black,matte);
  box(0,1.46,.352,.71,.63,.15,black,matte,.16);
  pipe([0,.65,-.58],[0,1.33,-.431],.058,black);
  for(let i=0;i<12;i++){
    const point=a=>[.229*cos(a),1.33+.083*sin(a),-.431+.22*sin(a)];
    pipe(point(i*PI/6),point((i+1)*PI/6),.026,black,matte);
  }
  box(0,2.23,-.04,1.43,.087,1.74,iron);
  box(0,2.275,-.04,1.45,.035,1.76,paint);
  pipe([-.55,2.28,.58],[-.55,2.36,.58],.13,black);
  pipe([-.55,2.36,.58],[-.55,2.51,.58],.104,0xff941c,light,.08,12);
  // Surface wear follows the sill and the two most exposed corners.
  for(let i=0;i<86;i++){
    const s=rand()<.5?-1:1;
    box(s*(.43+rand()*.19),.41+rand()*.62,1.562,.024+rand()*.086,.004+rand()*.019,.01,i%2?rust:iron);
  }

  const blue=0x28505b,frame=0x33474c;
  origin(-2.66,8.43,-2.47,-.32,-.22);
  box(0,0,0,5.97,2.49,2.36,blue);
  for(const s of [-1,1]){
    for(let j=-15;j<=15;j++)box(j*.184,0,1.191*s,.088,2.39,.061,blue);
    for(const k of [-1,1]){
      box(0,k*1.24,s*1.2,6.06,.125,.124,frame);
      box(k*2.96,0,s*1.2,.148,2.49,.133,frame);
      pipe([k*2.97,1.32,s*1.18],[.51,4.72,.02],.041,iron);
      box(k*2.96,1.26,s*1.17,.205,.18,.205,amber);
      box(k*3,0,s*.58,.063,2.28,1.08,iron);
    }
    for(let j=-3;j<=3;j+=2)box(3.062*s,0,j*.289,.05,2.37,.062,steel);
  }
  for(let j=-9;j<=9;j++)box(j*.311,-1.255,0,.084,.09,2.4,frame);
  const stencil=new T.MeshLambertMaterial({vertexColors:true,alphaTest:.4,map:stamp(256,(c,w)=>{
    c.font='112px Anton,sans-serif';c.fillStyle='#fff';c.fillText('M-13',8,126,w-16);
    c.font='bold 35px monospace';c.fillText('QUARANTINE',11,186,w-28);
    for(let i=0;i<1900;i++)c.clearRect(rand()*w,rand()*w,rand()*4,rand()*4);
  })});
  card(-1.56,0,1.229,2.12,1.55,ivory,stencil);
  pipe([.51,4.63,.02],[.51,5.32,.02],.225,amber);

  wire([2.95,-1.23,1.21],[1.54,-1.23,1.21],1.48,.039);
  wire([-2.87,-1.23,1.21],[1.54,-1.23,1.21],.55,.026);
  // Cantilever anchored to the counting house roof.
  origin(-1.06,16,-1.92);
  box(0,-.44,0,1.58,.65,1.26,amber);
  for(const s of [-1,1]){
    pipe([.11*s,-2.54,0],[.46*s,-.62,0],.046,iron);
    for(const y of [-.17,.99])box(8.91,y,.52*s,22.33,.2,.21,iron);
    for(let i=0;i<16;i++){
      const x=-2.2+i*1.39;
      pipe([x,i%2?-.16:.99,.52*s],[x+1.39,i%2?.99:-.16,.52*s],.082,rust);
    }
    box(19.25,-1.56,s*.84,.48,13.66,.45,iron);
    pipe([13.83,-.18,s*.52],[19.25,-6.32,s*.84],.25,iron);
    wire([.14,1.01,.53*s],[19.25,5.11,s*.84],.19,.06);
    wire([9.17,1.01,.53*s],[19.25,5.11,s*.84],.09,.051);
  }
  box(19.25,5.15,0,.51,.27,2.13,rust);
  box(19.25,-7.95,0,3.62,.75,3.32,steel);
}

// A spare armature on its service cradle. A broken line drains across the
// opposite side of the aisle. The overhead steel stops above jump height.
function turbineFailure(site,{origin,box,pipe,wire,rand,matte,shadow},scene){
  origin(site.x,0,site.z);
  shadow(0,0,4.1,5.8);
  for(const s of [-1,1]){
    box(.89*s,.12,0,.245,.24,3.2,iron);
    box(0,.24,1.25*s,2.08,.23,.21,steel);
    for(const x of [-.873,.873]){
      box(x,.738,1.24*s,.179,.84,.202,rust);
      pipe([x,1.12,1.24*s],[x*.16,.37,1.24*s],.089,brass);
    }
    box(0,1.041,1.24*s,2,.139,.244,iron);
    pipe([0,1.16,.88*s],[0,1.16,1.62*s],.212,steel,undefined,.212,18);
    pipe([0,1.16,1.355*s],[0,1.16,1.535*s],.361,iron,undefined,.361,24);
    pipe([0,1.16,1.625*s],[0,1.16,1.64*s],.101,iron);
  }
  pipe([0,1.16,-1.02],[0,1.16,1.02],.742,iron,undefined,.742,32);
  for(const z of [-.83,-.57,.57,.83])pipe([0,1.16,z-.043],[0,1.16,z+.043],.828,steel,undefined,.828,32);
  for(let i=0;i<32;i++){
    const a=i*PI/16,x=sin(a),y=cos(a);
    box(.765*x,1.16+.765*y,0,.106,.087,1.68,i%2?0xae6b39:0x86533c,undefined,0,0,-a);
    pipe([.735*x,1.16+.735*y,.95],[.387*x,1.16+.387*y,1.036],.047,i%2?brass:rust);
    if(i%4===0)pipe([.29*x,1.16+.29*y,1.53],[.29*x,1.16+.29*y,1.572],.031,steel);
  }
  origin(-7.55,5.11,1.64,.31,-.171);
  for(const s of [-1,1]){
    for(const y of [-.13,.13])box(2.37,y,s*.473,5.62,.05,.109,steel);
    box(2.37,0,s*.473,5.57,.25,.059,iron);
    for(const y of [.61,1.12])pipe([0,y,s*.47],[4.68,y,s*.47],.037,brass);
    for(let i=0;i<5;i++)pipe([i,.13,s*.47],[i,1.12,s*.47],.032,brass);
  }
  for(let i=0;i<23;i++)box(.226*i,.076,0,.116,.065,.92,iron);
  pipe([0,.42,0],[5.26,.42,0],.214,0x577173,undefined,.214,16);
  for(const x of [.25,2.35,4.6,5.23])pipe([x-.055,.42,0],[x+.055,.42,0],.294,rust,undefined,.294,18);
  pipe([5.28,.42,0],[5.299,.42,0],.176,black,matte);
  pipe([4.65,1.12,.47],[5.56,.84,.81],.034,brass);
  wire([2.64,0,.52],[5.25,.2,.57],.963,.041);
  wire([2.05,0,-.47],[4.93,.11,-.42],1.33);
  origin();
  wire([-6.06,5.02,1.18],[-2.62,13.58,1.23],1.49,.062);
  wire([-6.06,5.02,.73],[-2.62,13.58,1.23],1.49,.046);
  const water=new T.BufferGeometry(),spray=[];
  for(let i=0;i<1520;i++)spray.push(rand(),rand(),rand());
  water.setAttribute('position',new T.Float32BufferAttribute(spray,3));
  water.boundingSphere=new T.Sphere(new T.Vector3(.88,-2.1,-.22),3.9);
  const stream=new T.Points(water,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0}},
    vertexShader:`
      uniform float time;
      varying float fade;
      void main(){
        float t=fract(position.x+time*(1.15+.05*position.y));
        float a=position.z*6.28318;
        float r=.124*sqrt(position.y);
        vec3 p=vec3(t*(.74+.89*position.y),r*cos(a)-.39*t-4.19*t*t,
                    r*sin(a)*(1.+2.9*t)-t*.34);
        fade=.074+.089*position.z;
        if(position.y>.75){
          p=vec3(1.03+cos(a)*t*1.14,t*(1.-t)*4.*(position.y-.68)-4.51,
                     sin(a)*t*1.16-.33);
          fade=.25*(1.-t);
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((16.+position.z*34.)/max(.1,-mv.z),1.5,14.);
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        vec2 v=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(vec3(.54,.78,.91),fade*max(0.,1.-dot(v,v)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  stream.position.set(-2.51,4.62,.035);
  stream.onBeforeRender=()=>{stream.material.uniforms.time.value=performance.now()*.001};
  scene.add(stream);
}
