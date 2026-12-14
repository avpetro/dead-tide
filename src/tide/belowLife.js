// Service-floor details. Everything solid is built against one of the
// collision footprints in underground.js. Loose objects stay ankle high.
import * as T from 'three';
import {seed,paper,scan,H,TAU} from 'tide/scenery.js';
import {wearAtlas} from 'tide/aftermath.js';

const ink=0x1d211e,lead=0x4f574d,brass=0xa07c43,porcelain=0xc0b99b,ochre=0xaf6d2e,oxide=0x723223;
const labels=[
  ['06','CIVIL SHELTER','RESIDENTS  /  CHECK IN'],['!','HIGH WATER','DO NOT ENTER DURING FLOODS'],
  ['S','SURFACE ROUTE','MAPLE AVE    •    SHELTER 06'],['!','ISOLATION','LINEN FOR 214  /  HOLD'],
  ['B','HOT PIPEWORK','BOILERS   01 – 08'],['–8°','COLD ROOM','RETURN KEY TO PORTER'],
  ['01','PUMP STATION','DRAINAGE  /  ASHFIELD'],['#','ROUTE 06','32 SEATS   /   33 PRESENT'],
  ['L','LINEN RETURN','THE VESPER   •   STAFF'],['→','DELIVERIES','SERVICE CORRIDOR']
];

function boards(){
  const r=seed(1534);
  return paper(1024,1280,c=>{
    for(const [i,[symbol,name,line]] of labels.entries()){
      c.save();c.translate(0,i*128);
      c.fillStyle=i===3||i===1?'#682211':'#1d3233';c.fillRect(0,0,1024,128);
      c.fillStyle=i===1||i===4?'#eab342':'#e6d4ae';c.fillRect(7,7,157,114);
      c.textAlign='center';c.font='bold 70px serif';c.fillStyle='#30211a';c.fillText(symbol,86,89);
      c.fillStyle='#eadcbf';c.font='63px Cond';c.fillText(name,590,66);
      c.font='30px Mono';c.fillText(line,590,108);
      for(let j=0;j<886;j++){
        c.fillStyle=r()>.33?'#39231276':'#e2d0b539';
        c.fillRect(r()*1024,r()*128,1+6*r(),.6+2*r());
      }
      c.restore();
    }
  });
}

// Water remains on the floor so the arrows, reflections and grate rims
// stay at the same height, including in a view from the top of a stair.
function current(time,beam){
  return new T.ShaderMaterial({
    uniforms:{time,beam,grain:{value:scan('Roughness',true)},ripples:{value:scan('concreteN',true)}},
    vertexShader:`
      varying vec3 site;
      varying vec2 edge;
      void main(){
        edge=uv;
        site=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 site;varying vec2 edge;
      uniform sampler2D grain,ripples;
      uniform float time,beam;
      void main(){
        vec3 v=cameraPosition-site;
        float d=max(.001,length(v));v/=d;
        vec2 st=site.xz;
        vec2 run=abs(site.x)>8.&&abs(site.z)<10.?vec2(.128,.009):vec2(.014,.16);
        vec2 crack=texture2D(ripples,st*.32+run*time*.37).rg-.5;
        crack+=texture2D(ripples,st*.21-run.yx*time*.28).rg-.5;
        float foam=texture2D(grain,st*.29+crack*.12-run*time*.14).r;
        vec2 loc=fract(st*.43)-.5;
        float radius=length(loc);
        float u=fract(time*.82+dot(floor(st*.43),vec2(.387,.751)));
        float ring=sin(92.*(radius-u*.52))*exp(-64.*abs(radius-u*.423))*(1.-u);
        crack+=normalize(loc+.0001)*ring*.51;
        vec3 n=normalize(vec3(crack.x,1.15,crack.y));
        float angle=pow(1.-clamp(dot(n,v),0.,1.),2.);
        float edgeWidth=min(min(edge.x,edge.y),min(1.-edge.x,1.-edge.y));
        float ledge=1.-smoothstep(.0,.033,edgeWidth);
        float cone=beam*smoothstep(.80,.992,(mat3(viewMatrix)*v).z)/(1.+.028*d*d);
        vec3 q=reflect(-v,n);
        float streak=abs(sin(q.x*12.4+site.x*.71)+.19*cos(q.z*8.7-site.z*.61));
        float glints=pow(1.-clamp(streak,0.,1.),6.);
        vec3 water=vec3(.009,.031,.031)*(.6+foam+.88*ledge+cone*1.2);
        water+=vec3(.052,.128,.119)*angle*(1.+glints*1.56)+vec3(.085,.164,.168)*glints*(.22+cone);
        water+=vec3(.79,.73,.61)*pow(max(dot(n,v),0.),15.)*cone;
        gl_FragColor=vec4(mix(water,vec3(.034,.052,.059),smoothstep(11.,42.,d)*.88),1.);
        #include <colorspace_fragment>
      }`
  });
}

export function belowLife(under,kit,hotel){
  const {box,shaft,put,plain,flat,decal,glow,light,metal,dark}=kit;
  const {walls,props,tiles}=under,random=seed(hotel?1921:750);
  const time={value:0},beam={value:1};
  const signs=new T.MeshLambertMaterial({map:boards(),vertexColors:true,emissive:0x0a0906});
  const scuffs=wearAtlas();
  Object.assign(scuffs,{transparent:true,depthWrite:false,alphaTest:.09,opacity:.62,emissive:0x030101});
  const r=()=>random()-.5;
  function card(m,col,x,y,z,w,h,ry,rx,rz,u,v,s,t){
    const g=new T.PlaneGeometry(w,h);
    const a=g.attributes.uv;
    for(let i=0;i<a.count;i++)a.setXY(i,u+s*a.getX(i),v+t*a.getY(i));
    put(g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z),m,col);
  }
  function stain(i,x,y,z,w,h,ry=0,ground=true,rz=0){
    card(scuffs,0xddae87,x,y,z,w,h,ry,ground?-H:0,rz,(i%4)*.25+.002,.75-(i>>2)*.25+.002,.246,.246);
  }
  const sign=(id,x,y,z,w,angle=0)=>card(signs,0xe6ceb4,x,y,z,w,w*.146,angle,0,0,0,.902-.1*id,1,.096);
  function link(a,b,diameter,col){
    const d=new T.Vector3(...b).sub(new T.Vector3(...a)),l=d.length();
    if(l<.01)return;
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.divideScalar(l));
    const p=a.map((v,i)=>(v+b[i])*.5);
    put(new T.CylinderGeometry(diameter,diameter,l,5).applyQuaternion(q).translate(...p),plain,col);
  }
  function cable(x,z,dx,dz,h,drop){
    let p=[x,h,z];
    for(let i=1;i<=11;i++){
      const t=i/11;
      const q=[x+t*dx,h-4*t*(1-t)*drop,z+t*dz];
      link(p,q,.022,ink);p=q;
    }
    for(const k of [0,1])shaft(x+dx*k,h+.143,z+dz*k,.071,.37,lead,'y',6);
  }
  const inFloor=(x,z)=>tiles.some(b=>x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1);
  for(const [num,b] of walls.entries()){
    const wide=b.w>b.d,span=wide?b.w:b.d;
    if(span<3.38)continue;
    const side=inFloor(b.x+(wide?0:.53),b.z+(wide?.53:0))?1:-1;
    const point=(u,d)=>[b.x+(wide?u:d*side),b.z+(wide?d*side:u)];
    const angle=wide?(side===1?0:Math.PI):side*H;
    const [x,z]=point(r()*(span-2.5),.229);
    const length=Math.min(span-.23,1.73+random()*3.13);
    if(num%3!==0)stain(7,x,-1.42,z,length,2.36,angle,false);
    if(num%5===2){
      const [u,v]=point(0,.235);
      stain(4,u,-2.217,v,.37,.536,angle,false,r()*.66);
      stain(6,u,-3.941,v,1.592,1.289);
    }
    if(span>=7.74){
      // Two sagging low-current lines clipped close to the ceiling.
      const [u,v]=point(-span*.42,.68),dx=wide?span*.84:0,dz=wide?0:span*.84;
      cable(u,v,dx,dz,-.49,.247+random()*.771);
      if(num%2===0)cable(u+.07,v+.08,dx,dz,-.44,.23+random()*.591);
      if(num%3!==1){
        const [a,b]=point(-span*.5+2.35,.302);
        const id=hotel?(num%4===1?8:9):(num%4===3?2:1);
        box(a,-1.477,b,wide?2.35:.111,.443,wide?.111:2.35,dark);
        sign(id,a+Math.sin(angle)*.063,-1.477,b+Math.cos(angle)*.063,2.27,angle);
      }
    }
  }
  // Lightweight debris clusters follow the room perimeter without hiding
  // the route paint or changing the width of the paths.
  for(const room of under.rooms){
    for(let j=0;j<14;j++){
      const u=(room.w*.5-1.15)*(j%2?-1:1),v=(room.d-1.77)*r();
      for(let l=0;l<7;l++){
        const x=room.x+u+r()*1.53,z=room.z+v+r()*1.77;
        const a=l%4;
        if(a===0)stain(l%3,x,-3.929+random()*.004,z,.28,.37,r()*H);
        else box(x,-3.961+random()*.013,z,.066+random()*.147,.017+random()*.04,.058+random()*.162,
          a===1?0x89745b:a===2?lead:porcelain,plain,r()*.36,random()*Math.PI);
      }
    }
  }
  function trail(x,z,angle,n){
    stain(6,x,-3.94,z,1.521,1.712,angle);
    for(let j=0;j<n;j++){
      const a=angle+.117*Math.sin(j*.61);
      stain(5,x+j*.583*Math.sin(a)+(j%2?.152:-.152),-3.923,z+j*.583*Math.cos(a),.287,.412,a+r()*.19);
    }
  }
  const curtain=flat(paper(256,256,c=>{
    const grad=c.createLinearGradient(0,0,0,256);
    grad.addColorStop(0,'#aaa692');grad.addColorStop(1,'#726652');
    c.fillStyle=grad;c.fillRect(0,0,256,256);
    for(let i=0;i<80;i++){
      c.fillStyle=i%2?'#19252c33':'#f5d7a321';c.fillRect(random()*256,random()*196,2+r()*.98,38+random()*134);
    }
    for(let i=0;i<3;i++){
      c.fillStyle='#293636';c.fillRect(0,214+i*6,256,2);
    }
    c.fillStyle='#58422d';c.font='28px Cond';c.textAlign='center';c.fillText(hotel?'VESPER':'RELIEF',128,64);
  }),{side:T.DoubleSide});
  function drape(x,y,z,w,h,angle){
    const cloth=new T.PlaneGeometry(w,h,25,8),p=cloth.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)/w,v=p.getY(i)/h;
      p.setZ(i,.069*Math.sin(u*31+v*.541)+.043*Math.sin(u*47));
      p.setY(i,p.getY(i)+(.5-v)*.045*Math.sin(17*u));
    }
    cloth.computeVertexNormals();put(cloth.rotateY(angle).translate(x,y,z),curtain,0xbda887);
  }
  const drums=hotel&&new T.MeshStandardMaterial({
    roughness:.18,metalness:.14,
    map:paper(256,256,c=>{
      const g=c.createRadialGradient(128,92,10,128,128,129);
      g.addColorStop(0,'#080c10');g.addColorStop(.79,'#263238');g.addColorStop(.882,'#46595d');g.addColorStop(1,'#15252b');
      c.fillStyle=g;c.fillRect(0,0,256,256);
      for(let j=0;j<120;j++){
        const a=random()*Math.PI,u=.73+random()*.18;
        c.fillStyle=j%6?'#6c786b86':'#985c4d96';
        c.beginPath();c.ellipse(128+Math.cos(a)*87*u,134+Math.sin(a)*86*u,9+random()*28,4+random()*14,r()*.81,0,TAU);c.fill();
      }
      c.beginPath();c.arc(128,128,101,3.3,4.86);
      c.strokeStyle='#c6d2d04c';c.lineWidth=7;c.stroke();
      for(let j=0;j<1021;j++){c.fillStyle='#9aa4bb45';c.fillRect(random()*256,random()*256,1+random()*2,1+random()*2)}
    })
  });
  let bunks=0,washer=0,pantry=0;
  for(const b of props){
    const {x,z,kind}=b;
    if(kind==='subBunk'){
      const j=bunks++,v=j<4?1:-1;
      if(j%3===1)drape(x-.64,-2.892,z-.48,1.721,.873,H);
      // A pack, bedroll and two scattered shoes at the foot of each bunk.
      const hue=[0x46382c,0x5f6c60,0x853c22,0x39424c][j%4];
      const len=j%3?.51:.7;
      box(x+.28,-3.701,z+v*1.81,len,.536,.343,hue,plain,0,.094);
      box(x+.28,-3.751,z+v*1.993,len*.734,.254,.092,hue,plain,0,.094);
      for(const k of [-1,1]){
        box(x+.28+.12*k,-3.66,z+v*2.004,.043,.427,.079,ink);
        box(x-.376+.111*k,-3.921,z+v*1.864,.127,.149,.32,0x2b2420,plain,.07,.37*k);
      }
      if(j%4===1){
        shaft(x,-1.951,z+.794,.181,.882,0x8b8065,'x');
        for(const k of [-1,1])shaft(x+.278*k,-1.951,z+.794,.193,.069,ink,'x');
      }
      for(let n=0;n<3;n++)box(x-.42+n*.38,-2.203,z+v*1.523,.149,.229,.026,0x937658,plain,.04);
    }else if(kind==='subPier'){
      for(const k of [-1,1]){
        box(x,-1.763,z+k*.743,.693,.876,.091,lead);
        box(x,-1.759,z+k*.799,.549,.697,.025,dark);
        for(let i=0;i<5;i++)box(x-.187+i*.093,-1.742,z+k*.852,.054,.223,.092,i===1?ochre:ink);
        shaft(x+.201,-1.519,z+k*.84,.037,.061,k>0?0xbe3823:0xff933d,'z',8);
      }
    }else if(kind==='subValve'){
      for(const k of [-1,1]){
        link([x+.58*k,-.263,z+.19],[x+.58*k,-2.25,z+.19],.087,lead);
        shaft(x+.58*k,-1.112,z+.19,.131,.095,brass);
      }
    }else if(kind==='subWasher'){
      const v=z<-24?1:-1,j=washer++;
      sign(j===2?3:8,x,-1.948,z+v*1.091,1.327,v===1?0:Math.PI);
      if(j===2){
        stain(4,x+.279,-2.711,z+v*1.154,.492,.562,0,false,.49);
        stain(6,x,-3.946,z+v*1.293,1.941,1.439);
      }
      const m=j%3;
      for(let n=0;n<=m;n++){
        const u=x-.681+.086*r(),l=z-.22+.039*n;
        box(u,-1.535+.105*n,l,.436,.088,.572,n===0?0x79949b:porcelain,plain,0,r()*.20);
      }
      const g=new T.CylinderGeometry(.63,.63,.035,28);
      put(g.rotateX(H).translate(x,-2.987,z+v*1.136),drums,0xfbf4cf);
    }else if(kind==='subPantry'){
      const j=pantry++;
      for(const v of [-1,1]){
        sign(5,x,-2.534,z+v*.623,1.32,v===1?0:Math.PI);
        box(x,-1.769,z+v*.575,4.117,.172,.099,lead);
      }
      if(j%3===2)for(const u of [-1,1]){
        for(let n=0;n<8;n++)shaft(x+u*1.36,-1.76+n*.04,z,.211,.042,porcelain,'y',12);
      }
    }
  }
  if(hotel){
    trail(-16.16,-27.452,.51,9);trail(21.77,27.431,2.69,9);
    // The linen return rail above the washing machines.
    for(const z of [-26.6,-22.02]){
      shaft(-22.62,-.64,z,.072,17.48,lead,'x',8);
      for(let j=-29;j<=-14;j+=3)shaft(j,-.37,z,.042,.53,metal,'y',6);
      for(const x of [-30.42,-24.81,-18.652,-14.421]){
        drape(x,-1.267,z,1.061,.893+random()*.472,.22*r());
        for(const k of [-1,1]){
          shaft(x+.371*k,-.766,z,.037,.344,ink,'y',6);
          box(x+.371*k,-.878,z,.091,.211,.079,brass);
        }
      }
    }
    sign(4,2,-1.478,-9.75,3.26);
    for(const s of [-1,1]){
      // Pipe runs over the central aisle and takeoffs into the boilers.
      for(const x of [-12,-5,5,12]){
        const z=-1+s*4.9;
        shaft(x,-1.868,z-s*1.409,.388,.042,oxide,'z',12);
        for(let j=0;j<8;j++)shaft(x+.31*Math.sin(j*.785),-1.868+.31*Math.cos(j*.785),z-1.439*s,.033,.077,brass,'z',6);
        shaft(x,-1.194,z-s*1.251,.061,1.078,brass);
        shaft(x,-.72,z-s*2.2,.101,2.13,lead,'z',8);
        shaft(x,-.72,z-s*2.54,.156,.082,oxide,'z',10);
      }
    }
  }else{
    trail(22.26,-26.3,-.636,9);trail(-23.71,22.2,-.53,8);
    sign(0,22.52,-1.37,-30.891,5.177);
    sign(7,28.561,-1.999,-30.93,2.812);
    sign(6,-23.149,-1.617,28.942,3.756,Math.PI);
    const water=current(time,beam);
    for(const [x,z,w,d] of [[-4,-24,2.14,34],[4.5,23.25,2.31,34.51],[-19,-7.34,35.85,1.677],[19.74,7.36,33.63,1.785],[0,0,16.85,9.875]]){
      const long=w>d,dir=long?'x':'z';
      decal(water,x,-3.984+x*.00012,z,w,d,0xffffff,0,-H);
      for(const v of [-1,1]){
        shaft(x+(long?0:v*w*.5),-3.969,z+(long?v*d*.5:0),.035,Math.max(w,d),lead,dir,6);
      }
    }
    for(const x of [-4.79,6.514])for(const z of [-4.386,4.6]){
      shaft(x,-.719,z,.121,1.096,lead,'y',8);
      shaft(x,-1.156,z,.178,.127,brass,'y',8);
    }
  }
  return (t,ctrl)=>{time.value=t;beam.value=ctrl?.torch===false?0:1};
}
