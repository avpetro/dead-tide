// Dead Tide • original fictional equipment. All coordinates are in art space.
// Mesh batches, surface maps and gloves are shared by display and player props.
import * as T from 'three';
import {glove,openHand} from 'tide/gloves.js';
import {applyFinish,updateFinish} from 'tide/enamel.js';
export {updateFinish};
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI=Math.PI,H=PI/2,{sin,cos}=Math;
const V=(...xyz)=>new T.Vector3(...xyz);
const family={pulse:'ripper',echo:'breaker',nova:'ember',halo:'volt'};
const options={
  pulse:   {length:44,mark:'PULSE',ink:0x173b41,trim:0x5ceac6,kick:.43,eye:4.25,home:25.6,balance:10.46},
  echo:    {length:58,mark:'ECHO',ink:0x43302b,trim:0xd4a44f,kick:1.46,eye:3.44,home:29,balance:10.46},
  nova:    {length:49,mark:'NOVA',ink:0x3b2e60,trim:0xc390ff,kick:.68,eye:4.64,home:27,balance:10.79},
  halo:    {length:66,mark:'HALO',ink:0xd3d6cb,trim:0x64c9ff,kick:1.06,eye:6.12,home:30,balance:11.62},
  spark:   {length:24,mark:'COURIER',ink:0x555252,trim:0x999185,kick:.92,eye:3.12,home:31.8,balance:8.82},
  ripper:  {length:44,mark:'JACKAL',ink:0x3b4347,trim:0x807e6d,kick:.48,eye:4.25,home:25,balance:10.14},
  breaker: {length:58,mark:'TIMBER',ink:0x654633,trim:0x966344,kick:1.56,eye:3.38,home:29,balance:10.46},
  volt:    {length:66,mark:'RIDGE',ink:0x424635,trim:0x9e9477,kick:1.19,eye:6.55,home:30,balance:11.78},
  ranger:  {length:54,mark:'RANGER',ink:0xab9476,trim:0x6a5944,kick:.61,eye:6.12,home:27,balance:11.61},
  ember:   {length:49,mark:'EMBER',ink:0x1b354f,trim:0xd78349,kick:.57,eye:4.64,home:26,balance:11.14},
  frost:   {length:57,mark:'FROST',ink:0x293642,trim:0x9fe8df,kick:.91,eye:4.84,home:28,balance:11.57},
  tempest: {length:61,mark:'BADGER',ink:0x59604c,trim:0xa79069,kick:.76,eye:4.34,home:30,balance:12.2},
  rocket:  {length:57,mark:'COMET',ink:0x30414a,trim:0xe2913d,kick:1.61,eye:8.71,home:34.1,balance:13.64}
};
const ink=0x131519,dark=0x242728,steel=0x747674,edge=0xa8a798,gun=0x454746;
const cache=new Map();
let shared;
function paintTexture(w,h,draw){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;
  return t
}
function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function makeShared(){
  const rng=random(9378);
  function patina(type){
    const t=paintTexture(512,512,(g,w,h)=>{
      const pixels=g.createImageData(w,h),cloth=type==='cloth',wood=type==='wood';
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(x+w*y)*4;
        const fiber=cloth?22*sin(.95*x+.55*y)*cos(.3*x-1.34*y):0;
        const grain=wood?sin(y*.37+3.1*cos(x*.017+y*.09)+cos(y*.21-x*.027))*19+9*sin(y*.91+.02*x):0;
        const v=210+rng()*45+fiber+grain+8*sin(x*.24+y*.16)*cos(x*.04)-8*sin(.09*x+.02*y);
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255
      }
      g.putImageData(pixels,0,0);
      for(let i=0;i<460;i++){
        const x=rng()*w,y=rng()*h,r=rng()**3*68+2;
        const shade=g.createRadialGradient(x,y,0,x,y,r);
        shade.addColorStop(0,'rgba(5,5,5,'+rng()*.19+')');shade.addColorStop(1,'rgba(0,0,0,0)');
        g.fillStyle=shade;g.fillRect(x-r,y-r,2*r,2*r)
      }
      if(cloth)return;
      for(let i=0;i<2100;i++){
        g.fillStyle=rng()<.38?'rgba(0,0,0,.34)':'rgba(255,255,255,.83)';
        const x=rng()*w,y=rng()*h;
        g.save();g.translate(x,y);g.rotate((rng()-.5)*(wood?.08:i<470?2.8:.61));
        g.fillRect(0,0,3+rng()**5*(wood?217:62),.41+rng()**3*1.53);g.restore()
      }
    });
    t.wrapS=t.wrapT=T.RepeatWrapping;
    return t;
  }
  const material=(type,metalness,roughness,bumpScale)=>{
    const map=patina(type);
    return new T.MeshStandardMaterial({vertexColors:true,map,metalness,roughness,roughnessMap:map,bumpMap:map,bumpScale})
  };
  const aged=material('worn',.45,.68,.024);
  const rubber=material('cloth',.04,.97,.039);
  const weave=new T.MeshStandardMaterial({vertexColors:true,map:rubber.map,bumpMap:rubber.map,bumpScale:.012,
    metalness:0,roughness:.94});
  return {
    metal:aged,
    light:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    weave,rubber,
    charge:new T.MeshBasicMaterial({color:0x76e1ce,vertexColors:true,toneMapped:false}),
    pulse:new T.MeshBasicMaterial({color:0x68dfcc,toneMapped:false}),
    wood:material('wood',.07,.68,.034),
    paint:new T.MeshStandardMaterial({vertexColors:true,metalness:.13,roughness:.69,map:aged.map})
  };
}
class Batch {
  constructor(){ this.parts=new Map(); }
  add(geo,hex,mat='paint',position=[0,0,0],rotation=[0,0,0],size=null) {
    if(geo.index) geo=geo.toNonIndexed();
    if(size) geo.scale(...size);
    if(rotation.isQuaternion) geo.applyQuaternion(rotation);
    else geo.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rotation)));
    geo.translate(...position);
    const {position:p,normal:n,uv,occlusion}=geo.attributes;
    const vals=new Float32Array(p.count*3), c=new T.Color(hex);
    const m=shared[mat]||mat;
    if(m.vertexColors) {
      for(let i=0;i<p.count;i+=3) {
        const ax=Math.abs(n.getX(i)+n.getX(i+1)+n.getX(i+2));
        const ay=Math.abs(n.getY(i)+n.getY(i+1)+n.getY(i+2));
        const az=Math.abs(n.getZ(i)+n.getZ(i+1)+n.getZ(i+2));
        for(let k=i;k<i+3;k++) {
          const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
          uv.setXY(k,(ax>az?z:x)*.068,(ay>az&&ay>ax?(ax>az?x:z):y)*.068);
          const b=T.MathUtils.clamp(.97+.022*y,.57,1.09)*(occlusion?.getX(k)??1);
          vals[3*k]=c.r*b;
          vals[3*k+1]=c.g*b;
          vals[3*k+2]=c.b*b;
        }
      }
      geo.setAttribute('color',new T.BufferAttribute(vals,3));
    }
    if(occlusion)geo.deleteAttribute('occlusion');
    if(!this.parts.has(m)) this.parts.set(m,[]);
    this.parts.get(m).push(geo);
  }
  box(x,y,z,w,h,d,c,r=.18,m='paint',rot=[0,0,0]){
    this.add(r>=.1?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,m,[x,y,z],rot);
  }
  rod(a,b,r,q,c,m='metal',count=16) {
    const from=V(...a),to=V(...b),d=to.clone().sub(from);
    this.add(new T.CylinderGeometry(q,r,d.length(),count),c,m,from.lerp(to,.5).toArray(),
      new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));
  }
  tube(x,y,z,l,r,c,m='metal',segments=16) {
    this.rod([x,y,z+l/2],[x,y,z-l/2],r,r,c,m,segments);
  }
  bolt(s,x,y,z,r=.31) {
    this.rod([s*x,y,z],[s*(x+.06),y,z],r,r,ink,'metal',10);
    this.rod([s*(x+.06),y,z],[s*(x+.11),y,z],r*.71,r*.71,edge,'metal',6);
    this.rod([s*(x+.11),y,z],[s*(x+.12),y,z],r*.37,r*.37,dark,'paint',6);
  }
  hoop(x,y,z,r,a,d,c,mat='metal',seg=24){
    this.add(new T.TorusGeometry(r,a,6,seg),c,mat,[x,y,z],[0,0,0],[1,1,d]);
  }
  build() {
    const root=new T.Group();
    for(const [m,parts] of this.parts){
      root.add(new T.Mesh(mergeGeometries(parts),m));
      for(const g of parts)g.dispose()
    }
    return root;
  }
}
function stamp(id){
  const mark=options[id].mark;
  const map=paintTexture(512,128,(g,w,h)=>{
    const rng=random(47);
    g.fillStyle='#232322';g.fillRect(0,0,w,h);
    g.fillStyle='#bfb9a6';g.font='bold 77px monospace';g.fillText(mark,25,75);
    g.font='bold 26px monospace';g.fillText('HARBOR   /   07   4625',29,109);
    g.strokeStyle='#9a927a';g.lineWidth=4;g.strokeRect(6,6,w-12,h-12);
    for(let i=0;i<24;i++)g.fillRect(363+5*i,24,1+rng()*2.9,78);
    g.fillStyle='#1b17159c';
    for(let i=0;i<860;i++)g.fillRect(rng()*w,rng()*h,rng()*5,1+rng()*3)
  });
  return new T.MeshStandardMaterial({map,roughness:.7,metalness:.32})
}
function markings(b,id,x,y,z,w){
  b.add(new T.PlaneGeometry(w,w*.25),0xffffff,stamp(id),[-x,y,z],[0,-H,0]);
}
function nicks(b,x,y,z,length){
  const rng=random(211),n=Math.ceil(length*1.7);
  for(let i=0;i<n;i++){
    const f=rng(),w=.04+rng()**2*.3,c=rng()<.78?0xbab7a9:0x322b24;
    b.box(-x,y-rng()*.14,z-length*f,.029,w*.24,w,c,0,'metal',[rng()-.5,0,0]);
    if(i%2===0)b.box(-x+.21,y+.14,z-length*f,w*.37,.024,w,c,0,'metal',[0,rng()-.5,0])
  }
}
function shade(b,x,y,z,w,h,d,color,r=.21,mat='metal'){
  b.box(x,y,z,w,h,d,color,r,mat);
  b.box(-w*.5+x+r*.89,y+h*.5-r*.18,z,r*.78,r*.14,d-.41,0x939189,0,'metal')
}
function emblem(b,x,y,z){
  for(let i=0;i<2;i++){
    for(const s of [-1,1])b.box(x+s*.26,y-i*.28,z,.58,.088,.038,0xc2b995,0,'paint',[0,0,-s*.32])
  }
}
// Paired arcade silhouettes. Ember has warm concentric bands and an
// exposed sun motif. Frost has split, swept-back crystalline facets.
function elemental(b,id,c){
  const heat=id==='ember',{ink:base,trim,length:L}=c;
  const light=c===options.nova?c.trim:heat?0xff9a38:0x7ef9ff;
  b.box(0,2.28,-8.41,4.62,.77,16.27,base,.22);
  for(const s of [-1,1]){
    b.box(2.89*s,-.29,-8.91,.26,2.57,14.59,base,.11);
    b.box(3.04*s,.55,-8.91,.16,.51,14.46,trim,.05,'metal');
    for(let i=0;i<4;i++)b.box(s*3.11,-.48,-3.8-i*1.25,.13,.42,.71,i===3?trim:light,0,'light',[-.37,0,0]);
    b.box(2.73*s,.14,1.59,.47,1.89,3.12,trim,.17,'metal');
  }
  if(heat){
    b.tube(0,-.18,-28,23,3.19,base,'paint',24);
    for(let j=0;j<6;j++){
      const z=-17.82-j*3.47;
      b.tube(0,-.18,z,1.78,3.57,trim,'metal',24);
      b.tube(0,-.18,z+.87,.23,3.61,0xffc375,'metal',24);
      b.tube(0,-.18,z-1.21,.48,3.34,light,'light',24);
    }
    b.tube(0,-.18,-41,5,2.84,ink);
    b.tube(0,-.18,-45.84,6.32,2.12,base,'paint');
    for(let j=0;j<3;j++)b.tube(0,-.18,-44-j*1.92,.83,2.46,trim);
    b.tube(0,-.18,-49.08,.16,1.83,ink);
    b.tube(0,-.18,-49.21,.11,.94,light,'light');
    b.tube(0,.18,3.11,.52,1.22,base,'paint');
    b.hoop(0,.18,3.39,.87,.15,1,trim);
    b.tube(0,.18,3.42,.08,.44,light,'light',8);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      b.box(sin(a)*1.21,.18+cos(a)*1.21,3.39,.14,.38,.12,light,0,'light',[0,0,-a]);
    }
  }else{
    b.box(0,-.18,-29.17,5.68,5.67,24.91,base,.68);
    b.box(0,.31,-47,3.4,3.55,20,ink,.31);
    b.box(0,.2,-56.38,4.01,3.98,1.61,trim,.24);
    b.box(0,.2,-57.16,2.79,2.74,.28,ink,.16);
    b.box(0,.2,-57.33,.52,1.63,.12,light,.04,'light');
    for(const s of [-1,1]){
      b.box(s*1.64,2.32,-28.27,1.01,1.37,22.37,trim,.2,'paint',[0,0,s*.37]);
      b.box(s*.72,2.77,-28.73,.42,.27,21.36,light,0,'light');
      for(let i=0;i<5;i++){
        const z=-19.57-i*4.28;
        b.box(s*2.93,-.36,z,.97,5.21,3.73,trim,.21,'paint',[-.34,0,s*.13]);
        b.box(s*3.42,-.36,z,.17,3.47,.53,base,.03,'metal',[-.34,0,s*.13]);
      }
      b.box(s*1.87,.43,-44.4,.89,3.49,12.41,trim,.19,'paint',[.13,0,0]);
      b.box(s*2.34,.26,-44.38,.14,.36,11.37,light,.03,'light',[.13,0,0]);
    }
    b.box(0,.04,3.11,1.96,1.96,.3,trim,.15,'metal',[0,0,PI/4]);
    b.box(0,.04,3.28,1.42,1.42,.14,base,.12,'paint',[0,0,PI/4]);
    b.box(0,.04,3.38,.78,.78,.11,light,.06,'light',[0,0,PI/4]);
  }
}

// Comet is a fictional salvage-yard flare pod. Its sealed orbital display
// also projects the current charge as a strip of lights along the shell.
function comet(b,c){
  const brass=0xc2803c;
  b.tube(0,0,-23.8,62.4,4.91,c.ink,'paint',24);
  b.box(0,-3.38,-29.65,8.52,3.4,13.8,dark,.89,'rubber');
  for(const [z,len,r,paint] of [
    [7.36,.68,5.33,dark],[6.55,.97,5.51,ink],[5.19,1.91,5.28,c.trim],
    [3.78,.58,5.09,gun],[-1.48,1.31,5.22,dark],[-3,.58,5.17,brass],
    [-13.14,2.31,5.24,dark],[-14.46,.34,5.23,brass],[-16.12,2.51,5.08,c.trim],
    [-18.66,1.64,5.02,dark],[-20.67,1.67,5.04,c.trim],[-22,.39,5.12,brass],
    [-37.83,1.69,5.21,dark],[-40.14,2.09,5.08,c.trim],[-47.34,1.91,5.32,dark],
    [-50,3.44,5.39,c.ink],[-53.47,2.32,5.58,gun],[-55.41,1.85,5.87,ink],
    [-56.41,.29,5.04,brass],[-56.63,.21,4.72,dark]
  ])b.tube(0,0,z,len,r,paint,'metal',24);
  b.tube(0,0,-56.81,.17,3.48,ink,'rubber',24);
  b.hoop(0,0,-56.97,3.07,.11,.82,0xffffff,'charge');
  b.tube(0,0,7.78,.49,4.95,gun,'metal',24);
  b.tube(0,0,8.08,.31,4.24,ink,'rubber',24);
  b.hoop(0,0,8.17,4.51,.13,.88,brass);
  b.tube(0,0,8.23,.41,3.68,dark,'paint',12);
  b.tube(0,0,8.42,.33,2.71,gun,'metal',12);
  b.tube(0,0,8.61,.21,2.41,ink,'rubber',12);
  b.hoop(0,0,8.75,1.81,.054,.86,c.trim);
  b.tube(-.04,.18,8.75,.12,.91,0x303739,'paint');
  b.tube(-.19,.29,8.82,.07,.65,0xddc39a,'metal');
  b.tube(1.26,-1.28,8.79,.09,.29,0xffffff,'charge');
  for(let i=0;i<24;i++){
    const a=i*PI/12;
    b.box(sin(a)*3.22,cos(a)*3.22,8.48,i%3?.13:.24,i%3?.34:.49,.08,i%3?edge:0xffffff,0,i%3?'metal':'charge',[0,0,-a]);
    if(i%3)continue;
    b.tube(sin(a)*4.86,cos(a)*4.86,8.12,.29,.26,ink,'metal',8);
    b.tube(sin(a)*4.86,cos(a)*4.86,8.29,.12,.144,steel,'metal',6);
    for(const z of [-8,-44]){
      b.box(sin(a)*4.97,cos(a)*4.97,z,1.47,.32,z===-8?8.61:5.37,dark,.13,'metal',[0,0,-a])
    }
  }
  for(const sign of [-1,1]){
    b.box(sign*4.97,.33,-7.54,.84,4.68,10.85,c.ink,.34);
    b.box(sign*5.37,1.48,-7.54,.39,1.65,9.91,ink,.18);
    for(let i=0;i<7;i++)b.box(sign*5.61,1.48,-11.4+i*1.26,.14,.73,.66,0xffffff,0,'charge',[.27,0,0]);
    b.box(sign*5.49,-.47,-7.54,.18,1.98,8.29,dark,.041);
    for(let i=0;i<4;i++)b.box(sign*4.84,.74,-23.5-i*3.8,.39,2.47,2.99,gun,.11,'metal');
    for(let i=0;i<3;i++)b.box(sign*4.89,-.18,-42.29-i*1.75,.41,3.97,.92,c.trim,.12,'paint',[.38,0,0]);
  }
  markings(b,'rocket',5.602,-.46,-7.59,7.74);
  nicks(b,5.29,2.33,-2.52,9.33);
  b.box(0,5.05,-8.34,4.71,1.34,12.83,dark,.39,'metal');
  b.box(0,5.51,-8.89,4.99,.68,7.69,gun,.19,'metal');
}
function cometWindow(b,h){
  for(const z of [-5.48,-7.53]){
    b.hoop(0,h,z,3.34,.35,1.53,dark,'metal',8);
    b.hoop(0,h,z+.37,3.28,.097,1,0xc2803c,'metal',8);
  }
  for(const s of [-1,1]){
    b.box(s*3.13,h,-6.37,.64,2.55,2.37,dark,.22);
    b.box(s*3.13,h,-5.16,.26,1.49,.17,0xffffff,.04,'charge');
    b.box(s*2.81,6.29,-6.38,.87,2.88,3.96,gun,.19,'metal',[0,0,-s*.47]);
    b.tube(s*2.77,6.41,-4.36,.14,.28,ink,'metal',8)
  }
}

// Different palettes, profiles and glowing motifs use the same animation
// anchors as the base families and can still take the complete optic set.
function variant(b,id,c){
  const {ink:base,trim,length:L}=c;
  if(id==='pulse'){
    b.box(0,.6,-12.2,5.62,3.1,13.5,base,.73);
    b.box(0,1.86,-26.4,4.68,.96,18.91,base,.37);
    b.tube(0,.36,1.1,.74,2.23,base,'paint',12);
    b.tube(0,.36,1.59,.29,1.86,ink,'metal',12);
    // Oscillator trace on the rear plate.
    const trace=[[-1.42,.12],[-.83,.12],[-.48,.91],[-.11,-.96],[.24,.44],[.58,.12],[1.42,.12]];
    for(let i=1;i<trace.length;i++){
      const [x,y]=trace[i-1],[u,v]=trace[i];
      b.rod([x,y+.28,1.78],[u,v+.28,1.78],.079,.079,trim,'light',6)
    }
    for(const s of [-1,1]){
      b.box(2.88*s,.22,-10.68,.66,3.41,10.48,base,.31);
      b.box(3.21*s,1.22,-10.68,.09,.41,9.92,trim,.08,'light');
      for(let i=0;i<6;i++)b.box(3.21*s,-.26,-7.6-1.29*i,.13,1.79,.64,ink,.05,'metal',[.36,0,0]);
      b.box(s*1.64,-.98,5.48,1.07,1.91,10.35,base,.25);
      b.box(s*1.64,.012,5.48,.39,.08,9.46,trim,.04,'light');
      for(let i=0;i<5;i++)b.box(s*2.22,1.28,-19.81-i*3.61,.82,1.56,1.92,gun,.18,'metal',[0,.21,-s*.37]);
    }
    b.tube(0,0,-39.66,6.14,2.08,base,'paint');
    for(let i=0;i<3;i++)b.tube(0,0,-37.73-i*1.64,.38,2.14,trim,'light')
  }else if(id==='echo'){
    b.box(0,.21,-10.31,5.63,3.88,14.26,base,.47);
    b.box(0,1.77,-8.02,4.21,1.19,11.34,trim,.25,'metal');
    for(let i=0;i<6;i++)b.box(0,2.36,-3.16-i*1.85,3.31,.17,.79,gun,.052,'metal');
    for(const s of [-1,1]){
      // Split twin sound-wave arcs.
      b.box(s*2.72,-.13,-10.28,.63,3.44,10.95,ink,.11,'metal');
      for(let i=0;i<7;i++){
        const h=1+1.69*Math.abs(cos(i*1.23));
        b.box(s*3.07,-.08,-6.22-i*1.33,.16,h,.53,trim,.06,'metal');
      }
      b.box(s*1.66,-.12,-(L+18)*.5,1.19,2.21,L-18,base,.46);
      b.box(s*1.89,.64,-(L+18)*.5,.86,.61,L-18,trim,.12,'metal');
      b.box(s*1.86,-.31,6.19,1.16,2.76,8.97,base,.42);
      b.box(s*1.94,.86,6.76,.51,.5,7.02,trim,.14,'metal')
    }
    for(const z of [-20,-34,-43,-51,-54,-56]){
      b.tube(0,.18,z,1.27,2.53,gun,'metal',12);
      b.tube(0,.18,z+.58,.34,2.59,trim,'metal',12)
    }
  }else if(id==='nova'){
    for(let i=0;i<6;i++){
      const a=i*PI/3;
      b.box(3.24*sin(a),3.24*cos(a)-.18,-28.38,1.49,.92,21.51,base,.28,'metal',[0,0,-a]);
      b.box(3.76*sin(a),3.76*cos(a)-.18,-28.38,.42,.16,19.63,trim,.041,'light',[0,0,-a]);
    }
    b.tube(0,-.18,-42.92,5.86,3.44,base,'metal',8);
    for(let i=0;i<3;i++)b.hoop(0,-.18,-41.23-1.66*i,3.41,.17,1.7,trim,'light',8);
    for(const s of [-1,1]){
      b.box(s*2.46,.79,-10.9,1.7,4.23,9.65,base,.39,'paint',[.28,0,s*.24]);
      for(let i=0;i<3;i++)b.box(s*3.29,.43,-8.9-i*2.11,.27,3.11,.71,trim,.09,'light',[.38,0,s*.26]);
      b.box(s*1.97,1.11,1.29,1.31,3.26,4.59,trim,.27,'metal',[0,0,-s*.4])
    }
    b.tube(0,.26,3.72,.62,1.74,base,'paint',6);
    b.hoop(0,.26,4.09,1.33,.12,1.4,trim,'light',6);
    b.box(0,.26,4.09,1.11,1.11,.14,trim,.08,'light',[0,0,PI*.25]);
  }else if(id==='halo'){
    for(const s of [-1,1]){
      b.box(s*2.39,.11,-11.62,1.75,4.49,12.21,base,.47,'paint',[0,0,s*.21]);
      b.box(s*3.33,-.33,-10.63,.32,1.49,8.62,dark,.14,'metal');
      b.box(s*3.51,-.33,-10.63,.16,.33,7.73,trim,.052,'light');
      b.box(s*2.23,-1.54,6.02,1.11,4.69,9.51,base,.41);
      for(let i=0;i<3;i++)b.box(s*2.26,.79,4.76+1.81*i,.69,.21,.98,ink,.055,'metal');
      b.box(s*2.09,1.38,-28.16,1.33,2.77,19.05,base,.45,'paint',[0,0,s*.35]);
      b.box(s*1.99,.07,-49.94,.93,1.39,24.59,base,.24);
    }
    for(let i=0;i<5;i++){
      b.tube(0,0,-40.8-i*5.24,2.42,2.82,base,'paint',12);
      b.tube(0,0,-39.67-i*5.24,.39,2.86,trim,'light',12)
    }
  }
}

function bracing(b,name,side,c){
  const id=family[name]||name;
  if(id==='rocket')return comet(b,c);
  const {length:L,ink:base}=c;
  if(id==='spark'){
    shade(b,0,.1,-11.76,4.56,4.47,23.5,base,.39);
    b.box(0,-2.65,-11.55,4.35,1.8,21.44,dark,.26);
    b.box(0,1.86,-11.88,3.39,1.18,22.89,gun,.29,'metal');
    b.box(0,2.45,-7.45,2.63,.08,6.87,ink,.03);
    b.box(0,2.51,-7.51,2.28,.09,6.38,steel,.02,'metal');
    b.box(0,2.52,-15.43,1.93,.12,6.89,0x373939,.04,'metal');
    for(let i=0;i<6;i++)b.box(0,2.617,-12.74-.94*i,1.43,.095,.14,gun,0,'metal');
    b.box(0,2.59,-7.34,2.23,.035,5.33,gun,0,'metal');
    for(const s of [-1,1]){
      for(let i=0;i<9;i++){
        const z=-1.13-i*.61;
        b.box(s*2.279,.06,z,.096,3.31,.32,ink,.036,'paint',[-.24,0,0]);
        b.box(s*2.318,.06,z-.153,.044,3.28,.057,steel,0,'metal',[-.24,0,0])
      }
      b.box(s*2.22,-2.51,-7.59,.51,.45,4.14,gun,.17,'metal');
      b.box(s*2.19,-2.93,-11.88,.33,.56,1.45,steel,.08,'metal');
      b.bolt(s,2.2,-2.58,-2.27);
      b.box(s*1.07,2.69,-1.57,.99,.89,2.2,ink,.13);
      b.tube(s*1.07,2.74,-.42,.09,.153,0xd6c8a5,'paint',10);
    }
    b.box(0,2.72,-21.28,.42,.81,1.21,dark,.085);
    b.tube(0,2.89,-20.66,.12,.14,0xdc8a46,'paint',10);
    b.box(0,.2,.048,3.61,3.53,.45,dark,.31);
    b.box(0,.21,.253,3,3.04,.11,gun,.28,'metal');
    b.box(0,.15,.333,2.67,2.48,.09,0x3e3f3f,.25,'metal');
    for(const s of [-1,1]){
      b.tube(s*1.28,-1.2,.38,.17,.16,steel,'metal',8);
      b.tube(s*1.28,-1.2,.485,.05,.079,dark,'paint',6)
    }
    for(let i=0;i<7;i++)b.box(0,-.85+i*.12,.396,2.42,.055,.033,ink,0);
    emblem(b,0,.86,.406);
    b.tube(0,0,-L+.24,.97,1.12,gun);
    b.tube(0,0,-L-.26,.066,.83,ink,'paint');
    markings(b,id,2.303,.42,-11,7.32);
    nicks(b,2.278,1.897,-.43,22);
    return
  }
  const wide=id==='tempest',wood=id==='breaker',compact=id==='ripper',tan=id==='ranger';
  const baseMat=wood?'wood':id==='volt'||wide?'rubber':'metal';
  const special=id==='ember'||id==='frost';
  const profile=wood?gun:tan||special?base:compact?0x363b3e:0x4d504b;
  shade(b,0,-.66,-8.49,side*2,5.72,17.11,profile,.44);
  b.box(0,-3.42,-8.02,side*1.91,1.95,16.62,base,.49,baseMat);
  b.box(0,-4.35,-12.89,side*1.94,2.17,7.31,dark,.48);
  // Distinct rear silhouettes give the art different profiles in the player's hands.
  if(compact){
    for(const s of [-1,1])b.tube(s*1.56,-1.52,5.18,13,.42,gun);
    b.box(0,-2.91,11.09,3.99,5.31,1.59,dark,.31,'rubber');
    for(let j=0;j<4;j++)b.box(0,-.69-j*.43,11.9,3.26,.19,.21,gun,.054,'rubber');
    b.tube(0,.45,-9.98,21,2.32,profile);
    for(const [z,w,col] of [[.12,.95,dark],[-.62,.61,steel],[-1.17,.45,dark],[-16.21,1.81,dark]]){
      b.tube(0,.45,z,w,2.43,col)
    }
    b.tube(0,.45,.57,.31,1.93,gun);
    b.tube(0,.45,.75,.14,1.68,dark);
    b.tube(0,.45,.87,.24,.84,gun,'metal',10);
    emblem(b,0,.52,1.005)
  }else{
    const shoulder=wood?0x834d2c:tan?0x877660:base;
    b.box(0,-2.9,5.89,side*1.79,4.62,13.91,shoulder,.72,baseMat,[-.12,0,0]);
    b.box(0,-3.84,11.4,side*1.84,6.86,3.6,shoulder,.63,baseMat);
    b.box(0,-3.84,13.18,side*1.83,6.88,.82,ink,.29,'rubber');
    b.box(0,-.073,1.17,side*1.88,2.67,3.48,dark,.47,'metal');
    b.box(0,-.23,2.45,side*1.74,2.46,1.24,gun,.29,'metal');
    for(const z of [1.39,1.78,2.17])b.box(0,.73,z,side*1.9,1.21,.17,ink,.04,'metal');
    b.box(0,.247,.76,side*1.73,2.17,1.88,gun,.36,'metal');
    if(wood||id==='volt'){
      b.box(0,-.92,6.27,side*1.67,2.07,10.48,shoulder,.66,baseMat,[-.054,0,0]);
      for(let i=0;i<3;i++)b.box(0,-.94,4.82+i*.92,side*1.74,2.43,.95,wood?0x66452f:c.trim,.13,'rubber',[-.06,0,(i-1)*.016])
    }else{
      for(let i=0;i<7;i++){
        b.box(0,-.47,2.91+i*1.24,side*1.59,1.94,.59,dark,.16,'metal');
      }
      for(const s of [-1,1])b.bolt(s,side*.91,-1.93,9.68,.47);
    }
  }
  for(const s of [-1,1]){
    b.box(s*(side-.07),-.88,-8.79,.25,.26,15.98,dark,.052);
    for(const [y,z] of [[-2.14,-2.52],[-2.27,-14.14],[.81,-1.13],[.89,-15.91]])b.bolt(s,side,y,z,.32);
    if(!wood&&!special){
      b.box(s*side,.88,-5.3,.29,1.12,6.33,ink,.15);
      b.box(s*(side+.11),.81,-5.87,.26,.59,5.22,steel,.08,'metal');
      b.box(s*(side+.24),.83,-4.98,.08,.49,3.68,dark,.01);
      for(let i=0;i<4;i++)b.box(s*(side+.27),.88,-3.58-i*.5,.14,.71,.14,gun,.032,'metal');
    }
  }
  if(!family[name])markings(b,id,side+.024,wood?.74:-2.57,wood?-8.66:-7.39,wood?8.17:6.54);
  nicks(b,side,1.74,-.54,15.84);
  if(special){elemental(b,id,c);return}
  if(wood){
    b.tube(0,.18,-8.54,17.4,2.31,gun);
    for(const s of [-1,1]){
      b.box(s*1.61,1.72,-9.03,.38,1.08,15.51,gun,.14,'metal');
      b.box(s*1.62,2.28,-9.02,.24,.077,15.16,steel,0,'metal')
    }
    b.tube(0,.67,-(L+16)*.5,L-16,1.54,gun);
    b.tube(0,-2.27,-29.73,29.69,1.28,dark);
    b.box(0,2.24,-(L+16)*.5,.86,.33,L-16,steel,.08,'metal');
    b.box(0,2.43,-(L+16)*.5,.47,.06,L-16,dark,0);
    b.box(0,2.55,-55.61,.43,.61,1.44,0xb46536,.11);
    shade(b,0,-1.68,-28.01,5.77,5.37,17.35,0x9d5c34,.95,'wood');
    for(let i=0;i<14;i++){
      b.box(0,-1.95,-21.01-i*1.05,5.94,4.6,.43,0x693c24,.18,'wood')
    }
    b.tube(0,.67,-L,1.42,1.73,dark);
    b.tube(0,.67,-L-.72,.05,1.14,ink);
    return
  }
  const canopy=wide?3.56:compact?2.58:2.94;
  const tint=wide?0x48483b:tan?0x9b825d:compact?0x2e3236:base;
  b.tube(0,.03,-(L+14)/2,L-14,wide?1.67:1.28,gun);
  b.box(0,-1.02,-26.78,canopy*2,5.74,19.48,tint,.77,baseMat);
  if(compact||id==='volt'){
    for(let i=0;i<11;i++)b.box(0,1.87,-18.88-i*1.51,3.78,.21,.41,dark,.044,'rubber')
  }
  for(const s of [-1,1]){
    for(let i=0;i<8;i++){
      const z=-19.23-i*2.16;
      b.box(s*(canopy-.028),.44,z,.13,.85,1.38,ink,.047);
      if(tan||wide){
        b.box(s*canopy,-1.49,z,.13,.65,1.38,ink,.042);
        b.box(s*(canopy+.057),.05,z,.085,.071,1.39,c.trim,0)
      }else b.box(s*canopy,-1.84,z,.39,3.33,.48,dark,.17,'rubber',[-.16,0,0])
    }
  }
  if(wide||tan){
    b.box(0,2.14,-17.91,3.74,1.08,34.86,dark,.26,'metal');
    for(let i=0;i<24;i++){
      b.box(0,2.74,-1.52-i*1.42,3.62,.41,.88,i%6===1?steel:gun,.096,'metal')
    }
  }
  if(wide){
    b.box(0,1.83,-8.66,7.34,1.85,16.79,base,.43,'metal');
    for(let i=0;i<5;i++)b.box(0,2.66,-2.54-i*3.08,6.52,.37,1.23,dark,.13);
    for(const s of [-1,1])b.box(s*3.52,2.36,-8.66,.31,.75,15.45,steel,.09,'metal');
    for(let i=0;i<4;i++){
      b.tube(-3.88-i*.59,-1.82-i*.53,-12.66,5.84,.41,0xb39153,'metal',12);
      b.tube(-3.88-i*.59,-1.82-i*.53,-12.66,.44,.47,dark);
    }
    b.tube(0,.16,-41.47,11.07,2.25,dark);
    for(let i=0;i<7;i++)b.tube(0,.16,-37.16-i*1.44,.6,2.49,gun)
  }
  if(id==='volt'){
    b.tube(0,.04,-41.35,9.53,2.24,base,'rubber');
    for(let i=0;i<4;i++)b.tube(0,.05,-37.9-i*1.67,1.7,2.31+i*.03,c.trim,'rubber');
  }
  b.tube(0,.03,-L+2.7,5.44,1.67,dark);
  b.tube(0,.03,-L-.1,.19,1.68,steel);
  b.tube(0,.03,-L-.21,.09,1.31,ink,'paint');
}
function topDetail(b,id,c){
  if(id==='rocket')return cometWindow(b,c.eye);
  if(id==='halo'){
    topDetail(b,'ranger',c);
    b.hoop(0,c.eye,-4.56,2.92,.29,1.29,c.ink,'paint');
    b.hoop(0,c.eye,-4.21,2.94,.081,1.26,c.trim,'light');
    return;
  }
  if(id==='pulse')b.hoop(0,c.eye,-1.55,1.44,.087,.97,c.trim,'light');
  id=family[id]||id;
  if(id==='breaker'||id==='spark')return;
  const h=c.eye;
  if(id==='ember'||id==='frost'){
    const heat=id==='ember',color=c===options.nova?c.trim:heat?0xffa041:0x86fbff;
    b.box(0,2.99,-3.19,4.69,.94,4.62,dark,.22);
    for(const s of [-1,1]){
      const tilt=s*(heat?-.32:.38);
      b.box(s*1.69,4.05,-2.63,.91,2.28,2.83,c.trim,.19,'metal',[0,0,tilt]);
      b.box(s*1.69,4.05,-1.2,.65,1.76,.17,c.ink,.08,'paint',[0,0,tilt]);
      b.box(s*(heat?1.9:1.45),h,-1.09,.49,.47,.09,color,0,'light',[0,0,heat?0:PI/4]);
    }
    b.box(0,3.29,-c.length+4,.67,2.12,1.34,c.ink,.12);
    b.box(0,4.34,-c.length+3.31,.41,.51,.19,color,.06,'light');
  }else if(id==='volt'||id==='ranger'){
    const long=id==='volt', span=long?19:7, radius=long?3.14:2.67;
    const z0=long?.14:-3.88, z1=z0-span;
    b.box(0,2.51,-7.55,4.68,.91,11.22,dark,.28);
    for(const z of [-5,-10]){
      b.box(0,3.06,z,3.87,1.44,1.86,gun,.22,'metal');
      for(const s of [-1,1])b.bolt(s,2.28,2.93,z,.4)
    }
    b.add(new T.CylinderGeometry(radius,radius,span,32,1,true),0x303235,'metal',[0,h,(z0+z1)*.5],[H,0,0]);
    // Give the glass a dark inner bezel even at oblique viewing angles.
    const bezel=new T.CylinderGeometry(radius-.24,radius-.36,span,32,1,true);
    bezel.scale(-1,1,1);
    b.add(bezel,0x1a1b1c,'paint',[0,h,(z0+z1)*.5],[H,0,0]);
    for(const z of [z0,z0-.39,z1,z1+.37])b.hoop(0,h,z,radius,.24,1.27,dark);
    b.hoop(0,h,z0-.17,radius-.26,.13,.78,steel);
    b.hoop(0,h,z0-.74,radius+.04,.1,.75,long?c.trim:steel);
    b.hoop(0,h,z1+.96,radius-.18,.16,.71,gun);
    for(let i=0;i<34;i++){
      const a=i*PI/17;
      b.box(sin(a)*(radius+.13),h+cos(a)*(radius+.13),z0-1.56,.2,.23,1.33,i%5?dark:gun,0,'metal',[0,0,-a])
    }
    for(const s of [-1,1]){
      b.rod([s*radius,h,z0-4],[s*(radius+.94),h,z0-4],1.03,1.01,gun);
      b.rod([s*(radius+.94),h,z0-4],[s*(radius+1.11),h,z0-4],.83,.82,dark)
    }
    b.rod([0,h+radius-.1,z0-4],[0,h+radius+1.25,z0-4],1.16,1.12,dark);
    b.rod([0,h+radius+.72,z0-4],[0,h+radius+.89,z0-4],1.19,1.19,gun);
  }else if(id==='ripper'){
    b.box(0,2.87,-3.46,3.79,.91,4.16,dark,.28);
    b.hoop(0,h,-2.31,1.37,.36,2.21,gun);
    b.hoop(0,h,-1.61,1.34,.16,.76,dark);
    b.hoop(0,h,-37.53,1.68,.19,3.42,dark);
    b.box(0,h-.97,-37.6,.33,1.64,.89,gun,.08);
    b.box(0,1.84,-37.47,1.12,2.87,1.93,dark,.23);
    for(const s of [-1,1]){
      b.box(s*1.63,3.45,-2.62,.39,1.18,2.91,ink,.11);
      b.tube(s*1.53,3.47,-1.14,.13,.159,0xb6b39d,'paint',8);
    }
  }else{
    b.box(0,2.88,-4.35,4.71,.73,5.18,dark,.23);
    for(const s of [-1,1]){
      b.box(s*1.77,3.86,-4.17,.74,2.31,3.67,gun,.2,'metal',[0,0,s*.19]);
      b.tube(s*1.74,3.69,-2.21,.24,.18,0xaba58a,'paint',8);
      b.rod([s*1.64,1.21,-47.98],[s*.69,4.72,-47.98],.43,.21,gun)
    }
    b.box(0,3.14,-48,.38,2.07,.91,dark,.08)
  }
}
// Custom sights share a common anchor across all silhouettes. The glass
// carries a faint edge tint only. The sharp reticle is drawn by the HUD.
const sights=new Map();
function openSight(style){
  const holo=style==='holo',arc=style==='arc';
  const b=new Batch(),h=options.ranger.eye,z=-3.85;
  const accent=arc?0xf4ad44:holo?0x65c9ae:0xe46350;
  const rim=arc?0x514437:holo?0x414743:0x3a3b40;
  const w=arc?2.83:holo?3.21:2.51,r=arc?2.83:holo?2.24:2.51;
  // A rounded porthole and a wider, chamfered window give the silhouettes
  // different profiles even at a distance or without the accent colors.
  function contour(offset){
    const x=w+offset,y=r+offset,s=new T.Shape();
    if(holo){
      s.moveTo(-x+.35,-y);s.lineTo(x-.35,-y);
      s.lineTo(x,-y+.35);s.lineTo(x,y-.72);s.lineTo(x-.72,y);
      s.lineTo(-x+.72,y);s.lineTo(-x,y-.72);s.lineTo(-x,-y+.35);
      s.closePath();
    }else s.absarc(0,0,x,0,PI*2,false);
    return s;
  }
  function frame(inside,outside,front,depth,color,bevel){
    const shape=contour(outside);shape.holes.push(contour(inside));
    const geo=new T.ExtrudeGeometry(shape,{depth,curveSegments:24,
      bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
    b.add(geo,color,'metal',[0,h,z+front-depth]);
  }
  frame(.08,.39,0,holo?2.38:3.12,rim,.068);
  frame(0,.14,.074,.39,ink,.021);
  frame(.25,.32,.075,.05,arc?accent:steel,.012);
  if(arc){
    for(const s of [-1,1]){
      b.box(s*3.08,h-.28,z-.81,.91,2.36,2.89,dark,.21,'metal');
      b.box(s*3.08,h-.28,z+.67,.28,1.51,.12,accent,.04,'light');
    }
    b.add(new T.TorusGeometry(2.98,.049,6,32,PI),accent,'light',[0,h,z+.14]);
  }
  b.box(0,2.91,-5.51,4.65,1.48,6.21,dark,.26);
  b.box(0,3.27,-3.91,5.09,.91,2.79,gun,.16,'metal');
  b.box(0,3.23,-2.47,2.66,.47,.16,ink,.085);
  b.box(0,3.23,-2.37,1.71,.12,.05,accent,0);
  for(const side of [-1,1]){
    b.box(side*(w-.62),3.73,-5,.83,1.49,holo?2.93:3.59,dark,.14,'metal',[0,0,-side*.46]);
    b.bolt(side,2.36,2.89,-4.19,.34);
    b.tube(side*2.01,3.17,-2.48,.16,.17,steel,'metal',10);
    b.tube(side*2.01,3.17,-2.38,.06,.097,ink,'metal',6);
  }
  const pane=new T.ShapeGeometry(contour(.056),24);
  const {position,uv}=pane.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/(2*w)+.5,position.getY(i)/(2*r)+.5);
  const map=paintTexture(256,256,g=>{
    const d=g.createRadialGradient(128,128,24,128,128,153);
    d.addColorStop(0,'#00000000');
    d.addColorStop(.69,holo?'#3aafa219':'#7e91ac17');
    d.addColorStop(1,holo?'#23655e70':'#384c6c65');
    g.fillStyle=d;g.fillRect(0,0,256,256);
    g.fillStyle='#e1ffff25';g.beginPath();g.ellipse(59,25,71,10,-.41,0,PI*2);g.fill();
  });
  b.add(pane,0xffffff,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}),[0,h,z-.27]);
  return b.build();
}
function sightModel(id,style){
  const name=style==='standard'?id:style;
  if(!sights.has(name)){
    if(name==='dot'||name==='holo'||name==='arc')sights.set(name,openSight(name));
    else{
      const b=new Batch();
      if(name==='prism'){
        const h=options.ranger.eye;
        b.box(0,2.96,-8.66,4.37,1.43,11.29,ink,.27);
        b.box(0,3.21,-7.59,5.34,1.11,6.31,gun,.21,'metal');
        for(const z of [-4.33,-7.72,-12.79]){
          b.hoop(0,h,z,2.96,.41,1.48,dark,'metal',8);
          b.hoop(0,h,z+.38,2.97,.12,1.24,0x76cac4,'metal',8);
        }
        b.add(new T.CylinderGeometry(2.94,2.94,8.54,8,1,true),0x34413d,'paint',[0,h,-8.56],[H,0,0]);
        for(const sign of [-1,1]){
          b.box(sign*2.76,h,-8.48,1.03,2.71,9.77,gun,.19,'metal');
          b.box(sign*2.79,h,-3.49,.28,1.67,.12,0x70e6da,.05,'light');
          b.box(sign*2.54,h-1.95,-8.66,1.09,3.29,7.92,dark,.24,'metal',[0,0,-sign*.44]);
        }
      }else if(name==='scope'){
        topDetail(b,'ranger',options.ranger);
        const h=options.ranger.eye;
        for(const z of [-6.68,-9.35])b.hoop(0,h,z,2.69,.17,1.49,0xe3a461);
        b.hoop(0,h,-4.04,2.53,.083,1.11,0xffbe69);
      }else topDetail(b,name,options[name]);
      sights.set(name,b.build());
    }
  }
  return sights.get(name).clone()
}

// Each removable prop has its own pivot. The shop preview uses the same
// model in its rest pose, while first-person animation can move it as a unit.
const packs={
  rocket:  {y:-8.34,z:-13.31,w:5.49,h:8.12,d:7.39,lean:.05},
  spark:   {y:-9.12,z:-2.64,w:3.48,h:6.12,d:4.98,lean:-.22},
  ripper:  {y:-9.56,z:-13.6,w:3.82,h:11.43,d:5.12,lean:.15},
  ranger:  {y:-8.64,z:-13.45,w:4.04,h:10.36,d:5.68,lean:.17},
  ember:   {y:-8.61,z:-13.45,w:4.27,h:10.24,d:5.88,lean:.12},
  frost:   {y:-8.34,z:-13.45,w:4.47,h:9.86,d:6.23,lean:.05},
  volt:    {y:-8.21,z:-13.46,w:4.38,h:9.36,d:6.42,lean:.09},
  tempest: {y:-7.11,z:-13.36,w:8.19,h:8.65,d:9.65,lean:0},
  breaker: {y:-6.19,z:-13.58,w:4.59,h:5.12,d:6.44,lean:0}
};
const packCache=new Map();
function cassette(id,style='standard'){
  const key=id+'-'+style;
  if(packCache.has(key))return packCache.get(key).clone();
  const props=packs[family[id]||id],{w,d,lean}=props,b=new Batch();
  const quick=style==='quick',extended=style==='extended',ion=style==='ion',dense=style==='dense',surge=style==='surge';
  // Keep the upper edge fixed, and move the animation's palm target with
  // the lower edge so the longer silhouette stays in contact with the hand.
  const extra=extended?Math.max(2,props.h*.28):dense?1.73:surge?.83:0;
  const h=props.h+extra,y=props.y-cos(lean)*extra*.5,z=props.z-sin(lean)*extra*.5;
  const big=id==='tempest',wood=id==='breaker'||id==='echo',compact=id==='spark';
  const special=id==='ember'||id==='frost';
  const color=family[id]?options[id].ink:id==='rocket'?0x30414a:special?options[id].ink:big?0x575b45:wood?0x533026:compact?0x313337:gun;
  b.box(0,0,0,w,h,d,color,.46,'metal');
  b.box(0,-h/2+.34,0,w+.39,.95,d+.45,ink,.19,'metal');
  b.box(0,h/2-.69,0,w+.09,1.48,d+.04,0x242522,.13,'metal');
  b.box(0,h/2+.15,0,w-.63,.36,d-.55,dark,.14,'metal');
  b.box(0,h/2+.31,0,w-.92,.17,d-1.15,ink,.05,'metal');
  for(const sign of [-1,1]){
    b.box(sign*w*.255,h/2+.46,0,w*.094,.15,d-1.36,steel,.036,'metal');
    b.box(sign*w*.255,h/2+.55,d*.19,w*.1,.05,.86,0xb99a59,0,'metal')
  }
  for(const s of [-1,1]){
    for(const i of [-1,0,1]){
      b.box(s*w*.5,-.31,i*d*.247,.15,h-2.48,.51,ink,.06,'metal');
      b.box(s*(w*.5+.075),-.29,i*d*.247+.22,.081,h-2.56,.082,steel,0,'metal');
    }
    // A bright band and brass edging make the silhouette legible in motion.
    const accent=surge?0x60ffd6:dense?0xbd80fd:ion?0xd193ff:quick?0x60d3bf:extended?0xe8a14b:special?options[id].trim:wood?0xd6ae67:0xb88e43;
    b.box(s*(w*.5+.067),h*.5-1.68,0,.19,.39,d-.27,accent,0,'metal');
    if(surge||dense){
      b.box(s*(w*.5+.16),-.44,0,.39,h-3.11,d-.07,dark,.14,'metal');
      for(let i=-1;i<2;i++){
        b.box(s*(w*.5+.4),-.42,i*d*.26,.12,h-3.89,surge?.32:.73,surge?0xffffff:accent,.03,surge?'charge':'metal',[.19,0,0]);
      }
      b.box(s*(w*.5+.21),-h*.5+.73,0,.34,.55,d+.07,accent,.09,'metal');
    }
    if(quick||extended)b.box(s*(w*.5+.145),-.07,-d*.25,.098,h-3.76,.39,accent,0,'metal');
    if(ion)for(const j of [-1,0,1])b.box(s*(w*.5+.17),-h*.28+.52*j,0,.12,.24,d*.71,accent,.04,'metal');
    if(special)b.box(s*(w*.5+.14),-.31,0,.19,h-2.99,.72,options[id].trim,.04,'metal');
    b.box(s*(w*.5+.106),-h*.5+.61,0,.22,.086,d-.2,steel,0,'metal');
    if(id==='rocket'){
      b.box(s*(w*.5+.13),-.64,0,.21,3.62,d-.1,0x282d2e,.11,'metal');
      for(let j=-1;j<2;j++)b.box(s*(w*.5+.28),-.64,j*1.81,.11,3.04,.92,0xe2913d,.04,'metal',[.31,0,0]);
    }
    if(big)b.box(s*4.13,-.05,0,.31,1.47,9.42,0x907452,.12,'metal');
  }
  if(quick||extended){
    const accent=quick?0x60d3bf:0xe8a14b,bottom=-h*.5;
    b.box(0,bottom+1.32,0,w+.41,1.66,d+.4,ink,.16,'metal');
    b.box(0,bottom+1.96,0,w+.44,.38,d+.52,accent,.1,'metal');
    if(extended)b.box(0,bottom+1.24,0,w+.44,.21,d+.52,accent,.05,'metal');
    else{
      for(const side of [-1,1])for(const i of [-1,0,1]){
        b.box(side*(w*.5+.22),bottom+1.07,i*.88,.09,.89,.39,accent,0,'metal',[.54,0,0]);
      }
    }
  }
  const root=b.build();
  root.userData.pose={w,h,y,z,lean};
  root.name='pack';root.position.set(0,y,z);root.rotation.x=lean;
  packCache.set(key,root);return root.clone()
}

function buildDevice(id){
  if(cache.has(id))return cache.get(id);
  shared ||= makeShared();
  const b=new Batch(),c=options[id],side=id==='spark'?2.28:id==='tempest'?3.62:id==='breaker'?2.71:2.93;
  b.box(0,-6.87,-3.14,3.86,10.86,5.84,0x343633,.85,'rubber',[-.22,0,0]);
  b.box(0,-5.37,-9.15,.56,1.19,.66,gun,.18,'metal',[-.43,0,0]);
  for(const sign of [-1,1]){
    b.box(sign*1.91,-8.48,-2.93,.096,5.1,3.95,0x22251e,.029,'rubber',[-.22,0,0]);
    for(let j=0;j<5;j++){
      b.box(sign*1.963,-7.49-j*.56,-3.11+j*.117,.049,.16,3.51,0x484741,0,'rubber',[-.22,0,0])
    }
  }
  if(id!=='spark')b.box(0,-11.71,-2.08,4.1,.84,6.03,ink,.25);
  b.box(0,-5.76,-7.42,1.11,.5,5.5,gun,.15,'metal');
  b.box(0,-4.54,-10.06,1.14,2.95,.63,gun,.16,'metal');
  bracing(b,id,side,c);
  if(family[id])variant(b,id,c);
  const root=b.build();
  cache.set(id,root);return root
}
// Display stands always show the original configuration. Batch the fixed
// attachments with the same materials as the shell, once per model.
const pickupCache=new Map();
function staticProp(id){
  if(!pickupCache.has(id)){
    const prop=buildDevice(id).clone(),pack=cassette(id),top=sightModel(id,'standard');
    pack.updateMatrix();
    const geo=pack.children[0].geometry.clone().applyMatrix4(pack.matrix);
    for(const shell of prop.children){
      const parts=[shell.geometry];
      if(shell.material===shared.metal)parts.push(geo);
      for(const mesh of top.children)if(mesh.material===shell.material)parts.push(mesh.geometry);
      if(parts.length>1)shell.geometry=mergeGeometries(parts);
    }
    geo.dispose();pickupCache.set(id,prop);
  }
  return pickupCache.get(id).clone()
}

export function makePickup(id,finish='field') {
  if(!Object.hasOwn(options,id)) id='spark';
  const p=new T.Group(),m=staticProp(id);
  const scale=1.05/(options[id].length+(id==='spark'?0:11));
  m.scale.setScalar(scale);
  m.position.set(0,.022,scale*(options[id].length-(id==='spark'?0:11))*.5);
  p.add(m);
  if(finish!=='field')applyFinish(p,shared,finish);
  return p;
}

function glass(long,fitted=false,prism=false){
  const map=paintTexture(256,256,(g,w,h)=>{
    const d=g.createRadialGradient(137,137,13,128,128,128);
    d.addColorStop(0,long?'#42719120':'#be8b5220');
    d.addColorStop(.52,long?'#42739154':'#94602e4d');
    d.addColorStop(.88,long?'#19364ab8':'#694624a6');d.addColorStop(1,'#112025ed');
    g.fillStyle=d;g.fillRect(0,0,w,h);
    g.fillStyle=long?'#b3e0ed4a':'#ffe4bd54';g.beginPath();g.ellipse(73,49,66,20,-.51,0,PI*2);g.fill();
    g.fillStyle='#181819d7';
    if(long)for(const s of [-1,1]){
      g.fillRect(128+s*12,127,s*122,2);g.fillRect(127,128+s*12,2,s*122);
      for(let i=1;i<6;i++)g.fillRect(123,128+s*17*i,10,1.5)
    }
    if(prism){
      g.lineWidth=2.81;g.strokeStyle='#7effe9';
      g.beginPath();g.moveTo(128,106);g.lineTo(149,139);g.lineTo(107,139);g.closePath();g.stroke();
    }else if(fitted){
      g.fillStyle='#ffb961';
      for(const s of [-1,1]){
        g.fillRect(128+s*12,126.5,s*56,3);
        g.fillRect(126.5,128+s*12,3,s*11);
      }
    }else if(!long){
      g.strokeStyle='#ff6436dc';g.lineWidth=3;g.beginPath();g.arc(128,128,21,0,PI*2);g.stroke();
    }
    g.fillStyle='#ff4b21';g.beginPath();g.arc(128,128,3.4,0,PI*2);g.fill()
  });
  return new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}))
}

// The Marlin. A sea-glass spine, salt-worn facets and three rescue stripes.
// Keep the glove in its fitted pose and move the forearm as a single piece.
function createMarlin(){
  const b=new Batch();
  const outline=points=>new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  const face=(points,color,z,mat='metal')=>b.add(new T.ShapeGeometry(outline(points)),color,mat,[0,0,z]);
  const blade=[[-1.7,-2.9],[-1.7,-1.7],[-2.42,-1.1],[-2.42,7.4],[-2.12,9.87],
    [-1.49,12.41],[-.43,14.56],[1.06,16.69],[.97,14.12],[1.23,12.11],[2.13,9.7],
    [2.13,5.5],[1.57,5.04],[1.57,.03],[2,-.38],[2,-2.9]];
  b.add(new T.ExtrudeGeometry(outline(blade),{depth:.44,bevelSize:.055,bevelThickness:.08,bevelSegments:1}),
    0xb7c8cd,'metal',[0,0,-.22]);
  face([[-1.28,-2.85],[-1.28,-.72],[-1.71,.13],[-1.71,7.27],[-1.47,9.8],[-.91,12.23],
    [-.13,14.2],[1.04,16.61],[.52,13.56],[.74,11.71],[1.83,9.63],[1.83,5.61],
    [1.38,5.17],[1.38,-.05],[1.75,-.46],[1.75,-2.85]],0x4b626e,.32);
  face([[-1.71,.13],[-1.71,7.27],[-1.47,9.8],[-.91,12.23],[.52,13.56],[.74,11.71],[-.91,9.17]],0x7f979f,.33);
  face([[-.75,1.56],[-.75,8.58],[.23,10.01],[.52,9.7],[.52,2.72]],0x1a2e35,.34);
  face([[-.56,2.32],[-.56,8.53],[-.32,8.88],[-.32,2.52]],0x81b4bb,.35);
  for(let i=0;i<3;i++){
    const y=i*.77-1.45;
    face([[-1.19,y],[-1.19,y+.39],[1.27,y+1.6],[1.27,y+1.21]],0xff943e,.36,'light')
  }
  b.box(0,-2.76,0,8.16,.91,2.41,dark,.21);
  b.box(-3.7,-2.28,0,1.73,1.1,2.46,steel,.17,'metal',[0,0,-.73]);
  b.box(3.68,-3.21,0,1.92,.97,2.41,steel,.2,'metal',[0,0,-.76]);
  b.box(0,-2.65,.13,4.7,1.29,2.63,0x314248,.16);
  b.box(0,-2.65,1.49,2.54,.25,.11,0xff8034,0,'light');
  b.rod([0,-12.73,0],[0,-2.93,0],2.15,2.08,ink,'rubber');
  for(let i=0;i<10;i++){
    const y=-12.2+.88*i;
    b.add(new T.TorusGeometry(2.07,.18,5,20),0x543b2c,'weave',[0,y,0],[H,.22,.18]);
  }
  b.rod([0,-12.96,0],[0,-12.23,0],2.31,2.34,steel);
  for(const x of [-1.9,1.9])b.tube(x,-2.65,1.39,.3,.27,0x977253,'metal',8);
  const model=b.build();
  model.name='Marlin';
  model.position.set(0,0,-3.38);
  const root=new T.Group(),hand=glove(Batch,'spark',false);
  hand.position.set(0,7.55,3.38);
  hand.add(model);
  root.add(hand);
  return root;
}

export function createGear(){
  const camera=new T.PerspectiveCamera(55,16/9,.35,165);
  const scene=new T.Scene(),mount=new T.Group(),body=new T.Group(),gloves=new T.Group();
  scene.add(mount);mount.add(body,gloves);
  const sky=new T.HemisphereLight(0xd3deec,0xbbad9f,1.59);
  scene.add(sky);
  const light=(x,y,z,color,power)=>{
    const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);scene.add(l);return l
  };
  const keyLight=light(-4,6,2,0xffead7,3.07);
  const fillLight=light(4,3,-5,0xbedcef,4.16);
  const bounce=light(-5,1,-8,0xffad69,1.67);
  // Keep local light sources in the same colour family as the district.
  // Indoors, fade the sky contribution softly across the doorway.
  const lightPalette={
    town:[0xffcd96,0xc5d8ff,0xff995a,1.06],ashfield:[0xffead6,0xbdd8f8,0xffc287,1],
    pier:[0xe5f4ff,0xc3dbf9,0xb7d5df,.93],blackwater:[0xffedc9,0x9bdbdc,0xd8b675,.81],
    vesper:[0xffdcb2,0xa1c8ed,0xff9659,.79]
  };
  let lastMap,shade=0,brightness=1;
  function matchLighting(dt,state){
    if(lastMap!==state.map){
      lastMap=state.map;
      const [a,b,c,level]=lightPalette[lastMap]||lightPalette.ashfield;
      keyLight.color.setHex(a);fillLight.color.setHex(b);bounce.color.setHex(c);brightness=level;
    }
    shade=T.MathUtils.damp(shade,state.inside?1:0,6.5,dt);
    const facing=state.player?.yaw||0;
    keyLight.position.x=-3.7+sin(facing)*2.8;
    keyLight.position.z=1.7+cos(facing)*3.2;
    sky.intensity=(1.68-.49*shade)*brightness;
    keyLight.intensity=(3.01-1.37*shade)*brightness;
    fillLight.intensity=(3.72-2.1*shade)*brightness;
    bounce.intensity=(1.42-.23*shade)*brightness;
  }

  const flash=paintTexture(256,256,g=>{
    const rng=random(411);
    g.translate(128,128);
    const shade=(edge,opacity)=>{
      const grad=g.createRadialGradient(0,0,0,0,0,edge);
      grad.addColorStop(0,'#fffde7');grad.addColorStop(.19,'#ffd981');grad.addColorStop(.61,'#ff8229ab');
      grad.addColorStop(1,'rgba(204,84,12,0)');
      g.globalAlpha=opacity;g.fillStyle=grad;g.fillRect(-edge,-edge,2*edge,2*edge)
    };
    shade(123,.2);g.globalCompositeOperation='lighter';
    for(let i=0;i<19;i++){
      g.save();g.rotate(rng()*PI*2);g.scale(.064+rng()**2*.31,.34+.88*rng()**3);
      g.translate(0,-17);shade(85,.24+rng()*.46);g.restore()
    }
    for(let i=0;i<64;i++){
      g.save();g.rotate(rng()*PI*2);g.translate(0,-27-rng()*80);g.scale(.24,1.35);
      shade(1.3+rng()*4.7,.4+rng()*.6);g.restore()
    }
    shade(43,1)
  });
  const flare=new T.Sprite(new T.SpriteMaterial({map:flash,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  const burst=new T.PointLight(0xffab62,0,82,1.25);
  const optics={volt:glass(true),ranger:glass(false),scope:glass(false,true),prism:glass(true,false,true)};
  body.add(flare,burst,...Object.values(optics));
  let current,prop,hand,support,tier,pack,thumb,fingers,top,sight,magType,eye,finish;
  const grip=V(),palm=new T.Group();gloves.add(palm);
  // The locally animated lamps must not change the colour of shared shop props.
  const localCharge=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  let throwArm,flipArm;
  let impulse=0,flashing=0,swapping=0,bob=0,walking=0,running=0,swayX=0,swayY=0,tilt=0,lift=0;
  const stripes=new T.InstancedMesh(new T.BoxGeometry(.08,.86,.29),new T.MeshStandardMaterial({color:0xd7b773,roughness:.71}),5);
  stripes.frustumCulled=false;
  body.add(stripes);
  let bladeArm,slashTime=Infinity,contact=false;
  const slashing=()=>slashTime<.47;
  function slash(hit){
    if(!bladeArm){
      bladeArm=createMarlin();
      applyFinish(bladeArm,shared,finish.id);
      scene.add(bladeArm);
    }
    slashTime=0;contact=!!hit;
    flashing=impulse=0;
  }
  function cancelSlash(){
    slashTime=Infinity;
    if(bladeArm)bladeArm.visible=false;
  }
  function setWeapon(id,level=0,style='standard',mag='standard',finishId='field'){
    if(id==='rocket')style=mag='standard';
    if(style!=='dot'&&style!=='holo'&&style!=='scope'&&style!=='arc'&&style!=='prism')style='standard';
    if(mag!=='quick'&&mag!=='extended'&&mag!=='ion'&&mag!=='surge'&&mag!=='dense')mag='standard';
    const changed=current!==id;
    if(!Object.hasOwn(options,id)||(!changed&&tier===level&&sight===style&&magType===mag&&finish?.id===finishId))return;
    if(changed){
      if(prop){body.remove(prop);gloves.remove(hand);palm.remove(support);swapping=1}
      current=id;
      prop=buildDevice(id).clone();
      hand=glove(Batch,id,false);
      support=glove(Batch,family[id]||id,true);
      body.add(prop);gloves.add(hand);palm.add(support);
      thumb=support.getObjectByName('thumb');fingers=support.getObjectByName('fingers');
      grip.fromArray(support.userData.anchor);
      support.position.copy(grip).negate();
      impulse=flashing=0;flare.visible=false;burst.intensity=0;
      const spec=options[id];
      flare.position.set(0,.35,-spec.length-1.6);
      burst.position.set(-4,3,-spec.length+5);
    }
    if(changed||magType!==mag){
      if(pack)pack.removeFromParent();
      magType=mag;
      pack=cassette(id,mag);
      prop.add(pack);
    }
    if(changed||sight!==style){
      if(top)top.removeFromParent();
      sight=style;
      top=sightModel(id,style);
      prop.add(top);
      eye=style==='standard'?options[id].eye:options.ranger.eye;
      const glassId=style==='standard'?(id==='halo'?'ranger':id):style;
      for(const name in optics)optics[name].visible=name===glassId;
      const lens=optics[glassId];
      if(lens){
        lens.position.set(0,eye,glassId==='volt'?.12:-3.92);
        lens.scale.setScalar(glassId==='volt'?3.04:2.59)
      }
    }
    if(id==='rocket'||mag==='surge')prop.traverse(o=>{if(o.material===shared.charge)o.material=localCharge});
    finish=applyFinish(prop,shared,finishId);
    const custom=finish.id!=='field';
    applyFinish(gloves,shared,finish.id);
    if(throwArm)applyFinish(throwArm,shared,finish.id);
    if(flipArm)applyFinish(flipArm,shared,finish.id);
    if(bladeArm)applyFinish(bladeArm,shared,finish.id);
    stripes.material.color.setHex(custom?finish.accent:0xd7b773);
    flare.material.color.setHex(custom?finish.accent:0xffffff);
    burst.color.setHex(custom?finish.accent:0xffab62);
    tier=level;
    stripes.count=Math.min(5,level);stripes.visible=!!level;
    const side=id==='spark'?2.28:id==='tempest'?3.62:id==='breaker'?2.71:2.93;
    for(let i=0;i<stripes.count;i++){
      const m=new T.Matrix4().makeRotationX(.35);
      stripes.setMatrixAt(i,m.setPosition(-side-.04,id==='spark'?.41:.79,-(id==='spark'?15.78:id==='breaker'?13.37:9.78)-.61*i))
    }
    stripes.instanceMatrix.needsUpdate=true
  }
  setWeapon('spark');
  function fire(){
    impulse=Math.min(1.58,impulse+.93*options[current].kick);
    tilt=(Math.random()-.5)*.097;flashing=1;
    flare.material.rotation=Math.random()*PI
  }
  const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
  const pulse=(t,a,b,c)=>ease(t,a,b)*(1-ease(t,b,c));
  const handle=V(),travel=V(),target=V();
  const sleeve=V(-.69,-.34,.69).normalize(),elbow=V(-.64,-.643,.469).normalize();
  const from=V(),to=V(),counter=new T.Quaternion(),relative=new T.Quaternion();
  function animateReload(t,pose,portrait){
    const {y,z,w,h,lean}=pack.userData.pose;
    // Restore exact rest poses on swaps, cancellation or completion.
    pack.position.set(0,y,z);pack.rotation.set(lean,0,0);
    palm.position.copy(grip);palm.rotation.set(0,0,0);
    if(!t){thumb.rotation.set(0,0,0);fingers.rotation.z=0;return}
    const small=current==='spark',heavy=current==='tempest',pod=current==='rocket';
    const weight=heavy||pod?1.16:small?.84:1;
    // Separate envelopes for the supporting arm, the returning prop and
    // the last quick flourish. The three accents coincide with the foley.
    const reach=ease(t,.015,.207),exit=ease(t,.214,.382);
    const enter=ease(t,.376,.602),sweep=(exit-enter)**2;
    const letGo=ease(t,.636,.775),tap=pulse(t,.66,.789,.905);
    const retreat=ease(t,.837,.986);
    const pull=pulse(t,.177,.223,.285),impact=pulse(t,.544,.605,.669);
    const catchUp=pulse(t,.763,.834,.894),settle=pulse(t,.602,.657,.733);
    const snap=.78*impact-.39*pull-.29*settle+.7*catchUp;
    const lift=pose*(.77+.23*ease(t,.04,.262));
    const flex=(heavy?.48:1)*(ease(t,.128,.216)*(1-ease(t,.62,.693))+.53*tap);
    thumb.rotation.set(0,-.21*flex,-.36*flex);
    fingers.rotation.z=small?.16*flex-.09*tap:.39*flex-.9*letGo*(1-retreat);
    mount.position.x+=portrait*((small?3.3:6.3)*lift-1.56*sweep+snap*1.42);
    mount.position.y+=lift*(small?7.64:8.15)+snap*1.43-.42*weight*sweep;
    mount.position.z-=lift*(small?1.08:3.84)+sweep*1.12-snap*.66;
    mount.rotation.x+=lift*(small?.084:.09)+snap*.07-.12*sweep;
    mount.rotation.y+=lift*(small?.365:.446)+sweep*.046-catchUp*.068;
    mount.rotation.z-=lift*(small?.96:.86)+sweep*.098-snap*.092-tap*.19;

    // Travel out below the frame, then return from camera left in an arc.
    const arc=pulse(t,.379,.483,.599);
    const fall=pulse(t,.218,.315,.388);
    pack.position.y-=sweep*34+fall*1.42+arc*3.52;
    pack.position.z+=sweep*2.33+arc*1.95+fall*1.21;
    pack.position.x-=sweep*7.02+arc*8.28+fall*3.3;
    pack.rotation.set(lean+arc*.37-fall*.17,arc*.22+fall*.33,arc*.32+fall*.21);

    // The gloved palm tracks a point just under the prop, so even the
    // faster upgrade animations keep the hand and the prop in contact.
    handle.set(heavy?-1.74:-.72,-h*.5-.24,0).applyQuaternion(pack.quaternion).add(pack.position);
    travel.copy(grip).lerp(handle,reach);
    const path=4*reach*(1-reach);
    travel.y-=path*(small?2.62:6.34);
    travel.x-=path*2.94;
    if(current==='breaker'||current==='echo')target.set(-2.01,-5.09,-28+8.01*catchUp);
    else if(heavy)target.set(-6.38,-4.99+2.28*catchUp,-13.42);
    else if(pod)target.set(-5.81,-4.89+.9*tap,-15.61+catchUp*6.1);
    else if(small)target.set(-4.91,-3.79,-12.99+4.48*catchUp);
    else target.set(-w*.5-3.53,-3.69+.95*tap,-14.79+catchUp*5.62);
    travel.lerp(target,letGo);
    travel.x-=4*letGo*(1-letGo)*4.62;
    travel.lerp(grip,retreat);
    travel.x-=4*retreat*(1-retreat)*4.31;
    travel.y-=4*retreat*(1-retreat)*3.29;
    palm.position.copy(travel);
    palm.rotation.set(-.21*reach*(1-retreat)+arc*.25,.06*pose+arc*.19-.26*tap,1.02*pose+.26*arc-.34*tap);
    // Guide the wrist toward the player even as the prop rolls.
    from.copy(sleeve).applyQuaternion(palm.quaternion);
    to.copy(elbow).applyQuaternion(relative.copy(mount.quaternion).invert());
    relative.setFromUnitVectors(from,to);
    palm.quaternion.premultiply(counter.identity().slerp(relative,pose*.9));
  }

  function update(dt,state){
    const {time:t=0,speed=0,aim=0,sprint=false,reload=0,aspect=16/9,visible=true,
      grounded=true,motion=1,vertical=0}=state;
    scene.visible=visible;
    if(!visible){cancelSlash();return}
    const hp=state.player?.hp??100;
    const accent=finish.id==='field'?0x68dfcc:finish.accent;
    updateFinish(prop,t*motion,Math.min(1,impulse+swapping*.45+reload*.18));
    shared.pulse.color.setHex(hp<31?0xff594a:hp<61?0xefa646:accent);
    if(current==='rocket'||magType==='surge'){
      const charged=state.charge>0&&!reload;
      localCharge.color.setHex(charged||magType==='surge'?accent:0xff653a);
      localCharge.color.multiplyScalar((charged?.9:.59)+.19*sin(t*(charged?4.3:8.2))*motion)
    }
    dt=Math.min(dt,.1);
    matchLighting(dt,state);
    const short=current==='spark',pod=current==='rocket',spec=options[current];
    const portrait=Math.min(1,aspect/1.48);
    if(state.gesture&&!throwArm){throwArm=openHand(Batch,false);applyFinish(throwArm,shared,finish.id);scene.add(throwArm)}
    if(throwArm){
      throwArm.visible=!!state.gesture;
      if(throwArm.visible){
        const k=1-state.gesture/.48,drop=ease(k,.3,1),arc=sin(k*PI);
        throwArm.position.set((-11.4+arc*5.1-12*drop)*portrait,-7.32+arc*1.66-drop*19,-28-arc*8+drop*8);
        throwArm.rotation.set(-1.21+k*.22,-.27+drop*.38,-.49+.19*arc)
      }
    }
    const flip=!!state.flip&&!state.gesture&&!reload&&!state.climb&&!slashing();
    if(flip&&!flipArm){flipArm=openHand(Batch,true);applyFinish(flipArm,shared,finish.id);scene.add(flipArm)}
    const age=flip?state.stateAge-state.player.emoteAt:0;
    const gesture=ease(age,.08,.34)*(1-ease(age,2.43,2.71));
    if(flipArm)flipArm.visible=gesture>0;
    const damp=(x,y,lambda)=>T.MathUtils.damp(x,y,lambda,dt);
    walking=damp(walking,grounded?Math.min(1,speed*.23):0,15);
    running=damp(running,sprint&&speed>.8?1:0,13);
    const {turn=0,turnY=0,crouch=0,landing=0,strafe=0,lean=0,acceleration=0}=state;
    const weight=short?.81:pod?1.23:1;
    // Camera velocities already incorporate the local frame time. Dampen
    // the wrists a little more than the chest, particularly for heavy props.
    swayX=damp(swayX,turn,21/weight);
    swayY=damp(swayY,turnY,21/weight);
    // One shared footfall clock keeps hands and camera in phase through
    // changes of pace. Flight fades the steps and lets the hands trail.
    bob=state.bob??(bob+speed*dt*3.2);
    const swing=sin(.5*bob)*walking*motion*(1-.56*crouch);
    const step=(.8*sin(bob-.42)+.2*sin(2*bob-.84))*walking*motion*(1-.54*crouch);
    lift=damp(lift,grounded?0:T.MathUtils.clamp(vertical/6,-1,1)*motion,12);
    const pose=ease(reload,0,.21)*(1-ease(reload,.827,1));
    const ads=aim*(1-pose),move=1-ads,r=impulse*(1-.61*ads);
    const rush=running*(1-ads)*(1-.87*pose)*(.58+.42*motion);
    const inertia=motion*move*weight*(1-.7*pose);
    mount.position.set(
      move*((short?10.99:pod?13.74:12.65)*portrait+swing*(.46+rush*.84)+motion*.14*sin(t*1.44))-rush*3.44
        -inertia*(swayX*.83+strafe*.49+lean*.24)-move*.43*crouch,
      -spec.balance*move-eye*ads+move*(motion*.094*sin(t*2.34)+step*(.25+.29*rush)-lift*.85+.52*crouch)-rush*3.16-swapping*13+r*.65
        +inertia*(swayY*.58-landing*1.03),
      -spec.home+ads*(short?6.1:3.41)+swing*.36*move+r*1.81-rush*.88+inertia*(acceleration*.73+landing*.39)
    );
    mount.rotation.set(
      move*(.011+step*.009-lift*.033)+r*.104-rush*.14-swapping*.24+inertia*(swayY*.019-landing*.032-acceleration*.013),
      move*(.074+swing*.006)+r*tilt*.21+rush*.39+inertia*(swayX*.021+strafe*.008),
      move*(-.021-swing*.014-.027*crouch)+rush*.48+r*tilt+swapping*.24+inertia*(strafe*.039-swayX*.037)
    );
    if(state.climb){
      mount.position.y-=state.climb*14;
      mount.rotation.x-=state.climb*.38;
      mount.rotation.z+=state.climb*.27;
    }
    if(state.gesture)mount.position.y-=ease(state.gesture,0,.24)*27;
    // Keep the animated shell and both hands in one local frame on impact.
    body.position.z=0;
    animateReload(reload,pose,portrait);
    if(flip){
      const fade=ease(age,0,.1)*(1-ease(age,2.69,2.8));
      palm.position.y-=fade*27;
      palm.position.x-=fade*5;
      const bounce=pulse(age,.23,.34,.58);
      flipArm.position.set(-10.3*portrait-1.3*(1-gesture),-12.8-27*(1-gesture)+bounce*1.31+sin(t*3.1)*.25*motion,-36.2+6*(1-gesture));
      flipArm.rotation.set(-.16+bounce*.13,-.23+.11*motion*sin(age*5.27),-.18-.38*(1-gesture)+motion*.09*sin(age*8.34));
      mount.position.x+=fade*2.35;mount.position.y-=fade*1.88;
      mount.rotation.z-=fade*.16;
    }
    if(slashing()){
      slashTime+=dt;
      // Settle briefly against a confirmed hit. Travel through on a miss.
      const a=slashTime,h=contact?.046:0;
      const draw=ease(a,0,.081),cut=ease(a,.048,.128);
      const follow=ease(a,.128+h,.279+h),exit=ease(a,.25+h,.378+h);
      const drop=ease(a,0,.065)*(1-ease(a,.265+h,.47));
      mount.position.y-=36*drop;
      mount.rotation.x-=.63*drop;
      bladeArm.visible=a<.378+h;
      bladeArm.position.set(
        (17-8*cut-(6+6*motion)*follow)*portrait,
        -8.1-37*(1-draw)-.7*cut-2.4*follow-40*exit,
        -31-3.5*cut+3*follow+3*exit);
      bladeArm.rotation.set(-.12+.07*cut+.4*follow,.41-.27*cut+.09*follow,
        .15+.48*cut+.07*follow-.23*exit,'ZXY');
    }
    flare.visible=flashing>0;flare.material.opacity=flashing;
    flare.scale.setScalar((current==='breaker'||current==='echo'||current==='rocket'?34:27)*(1.39-flashing*.39));
    burst.intensity=flashing*185;
    flashing=Math.max(0,flashing-dt*18);
    impulse*=Math.exp(-19.3*dt);
    swapping=Math.max(0,swapping-dt*6.15);
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix()}
  }
  update(0,{});
  return {scene,camera,setWeapon,update,fire,slash,slashing,cancelSlash}
}
