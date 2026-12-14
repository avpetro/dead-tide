// Pier 13. The skyline, dockside machinery, and quarantine fence are generated
// locally, with a single static vertex buffer per surface type and district.
import * as T from 'three';
import {entrances} from 'tide/terrain.js';

export function buildPort(scene) {
  const group = new T.Group();
  group.name = 'Pier 13 / outer terminal';
  scene.add(group);
  let seed = 534109;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const pi = Math.PI, TAU = 2*pi, abs = Math.abs;
  const v = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const makeCanvas = (w,h) => {
    const c = document.createElement('canvas');
    c.width=w; c.height=h;
    return c.getContext('2d');
  };
  function texture(c, scale=1) {
    const tex = new T.CanvasTexture(c.canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    tex.repeat.setScalar(scale);
    return tex;
  }

  // Painted metal and concrete share a tiling weathering layer in metres.
  const patina = makeCanvas(768,768);
  patina.fillStyle = '#e5e5e3'; patina.fillRect(0,0,768,768);
  for (let size=8; size<=768; size*=2) {
    const grain=makeCanvas(size,size);
    const image=grain.createImageData(size,size);
    for (let i=0; i<image.data.length; i+=4) {
      image.data[i]=image.data[i+1]=image.data[i+2]=rand()*255;
      image.data[i+3]=255;
    }
    grain.putImageData(image,0,0);
    patina.globalAlpha = 0.082;
    patina.drawImage(grain.canvas,0,0,768,768);
  }
  patina.globalAlpha=1;
  for(let i=0; i<800; i++) {
    const x=rand()*768,y=rand()*768,w=rand()**3*5+.5,h=rand()**3*135+4;
    const fall = patina.createLinearGradient(0,y,0,y+h);
    fall.addColorStop(0,rand()<.66?'#4b28172e':'#0b162a27');
    fall.addColorStop(1,'#38241900');
    patina.fillStyle = fall; patina.fillRect(x,y,w,h);
  }
  for(let i=0; i<3500; i++){
    patina.fillStyle=rand()>.5?'#fff8e82e':'#24170d55';
    patina.fillRect(rand()*768,rand()*768,.8+rand()**3*11,.8+rand()**3*5);
  }
  const fence = makeCanvas(256,256);
  for(const [y,c,w] of [[1,'#161c23',4],[0,'#9eaaac',2]]) {
    fence.strokeStyle=c; fence.lineWidth=w;
    fence.beginPath();
    for(let x=-256; x<550; x+=64) {
      fence.moveTo(x,y); fence.lineTo(x+256,256+y);
      fence.moveTo(x,y); fence.lineTo(x-256,256+y);
    }
    fence.stroke();
  }
  const hazard = makeCanvas(256,256);
  hazard.fillStyle = '#e0a336'; hazard.fillRect(0,0,256,256);
  hazard.fillStyle='#161a20';
  for(let x=-256; x<=256; x+=128) {
    hazard.beginPath();hazard.moveTo(x,0);hazard.lineTo(x+64,0);hazard.lineTo(x+192,256);hazard.lineTo(x+128,256);hazard.fill();
  }
  for(let i=0; i<600; i++){
    hazard.fillStyle=rand()>.4?'#30221370':'#dcd3b525';
    hazard.fillRect(rand()*256,rand()*256,rand()*6,rand()*3);
  }
  const signs = makeCanvas(1024,2048);
  function panel(row, bg, fg, title, sub, num='') {
    const c=signs;
    c.save(); c.translate(0,row*256);
    c.fillStyle=bg; c.fillRect(0,0,1024,256);
    c.strokeStyle=fg;c.lineWidth=4;c.strokeRect(12,12,1000,232);
    c.fillStyle=fg;
    c.font='900 126px Impact, Helvetica Neue, sans-serif';
    c.fillText(title,43,147,num?677:938);
    c.font='bold 40px monospace'; c.fillText(sub,48,208,num?666:930);
    if (num) {
      c.fillRect(750,32,4,192);c.font='bold 155px Helvetica Neue, sans-serif';
      c.textAlign='center'; c.fillText(num,881,184,200);
    }
    for(let i=0; i<2200; i++) {
      c.fillStyle=rand()<.5?'#322c254a':'#d3c9ba30';
      c.fillRect(rand()*1024,rand()*256,rand()*10,rand()*4);
    }
    for(const x of [24,1000])for(const y of [24,232]){
      c.fillStyle='#1c1e20';c.beginPath();c.arc(x,y,5,0,TAU);c.fill();
    }
    c.restore();
  }
  panel(0,'#0d2534','#f8f0cc','PIER 13','MARINE TERMINAL   /   NORTH','N');
  panel(1,'#94301c','#fff2db','QUARANTINE','DO NOT ENTER     •     AREA SEALED');
  panel(2,'#26363a','#f1d09b','COLD STORE','EAST DOCK     /     RECEIVING','04');
  panel(3,'#182028','#f0a843','GATE 03','FACILITY LOCKDOWN     //     SOUTH');
  panel(4,'#d8b146','#1e2020','DANGER','RESTRICTED ACCESS');
  panel(5,'#b34827','#fff5ce','T E R M I N A L','NORTH SHORE     //     PORT AUTHORITY','13');
  panel(6,'#163243','#f7efe0','N O R D L I N E','P A C I F I C    F R E I G H T');
  panel(7,'#224047','#d0eada','WEST QUAY','BERTH 4    /    CARGO ACCESS','W');
  const mats = {
    painted: new T.MeshStandardMaterial({map:texture(patina,.245),vertexColors:true,roughness:.86,metalness:.11}),
    metal: new T.MeshLambertMaterial({vertexColors:true}),
    lit: new T.MeshBasicMaterial({vertexColors:true}),
    wire: new T.MeshBasicMaterial({map:texture(fence,1.7),vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),
    signs: new T.MeshLambertMaterial({map:texture(signs),vertexColors:true,emissive:0x161614}),
    chevron: new T.MeshLambertMaterial({map:texture(hazard,1.4),vertexColors:true})
  };
  let batches={};
  const cube = new T.BoxGeometry(1,1,1), plane = new T.PlaneGeometry(1,1);
  const rod = new T.CylinderGeometry(1,1,1,16);
  const local = new T.Matrix4(), mat = new T.Matrix4(), normal = new T.Matrix3();
  const p=v(), n=v(), scale=v(), color=new T.Color(), quat=new T.Quaternion(), axis=v(0,1,0);
  const toWorld = (...a) => v(...a).applyMatrix4(local).toArray();
  function place(x,z,angle=0,y=0,s=1) {
    local.makeRotationY(angle).scale(scale.setScalar(s)).setPosition(x,y,z);
  }
  function push(geo, surface, tint, row=-1) {
    const b=batches[surface]??={position:[],normal:[],color:[],uv:[],indices:[]};
    const attr=geo.attributes, base=b.position.length/3;
    mat.premultiply(local); normal.getNormalMatrix(mat);
    color.set(tint);
    for(let i=0; i<attr.position.count; i++) {
      p.fromBufferAttribute(attr.position,i).applyMatrix4(mat);
      n.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normal);
      b.position.push(p.x,p.y,p.z); b.normal.push(n.x,n.y,n.z);
      const shade = (surface==='painted'||surface==='metal') ? 
        (.57+.43*Math.min(1,Math.max(0,p.y/1.3)))*(.93+.07*n.y)*(surface==='painted'?1.53:1) : 1;
      b.color.push(color.r*shade,color.g*shade,color.b*shade);
      if(row>=0) b.uv.push(.004+.992*attr.uv.getX(i), 1-(row+.986-.972*attr.uv.getY(i))/8);
      else if(abs(n.y)>.7) b.uv.push(p.x,p.z);
      else b.uv.push(p.x*n.z-p.z*n.x,p.y);
    }
    const ids = geo.index.array;
    for(let i=0;i<ids.length;i++) b.indices.push(base+ids[i]);
  }
  function commit(name) {
    for(const [k,b] of Object.entries(batches)) {
      const geo = new T.BufferGeometry();
      for(const [key,size] of [['position',3],['normal',3],['uv',2],['color',3]]) {
        geo.setAttribute(key,new T.Float32BufferAttribute(b[key],size));
      }
      geo.setIndex(b.indices);
      const mesh = new T.Mesh(geo,mats[k]);
      mesh.name = name+' / '+k; mesh.receiveShadow=false;
      group.add(mesh);
    }
    batches={};
  }
  function box(x,y,z,w,h,d,tint,surface='painted') {
    mat.makeScale(w,h,d).setPosition(x,y,z); push(cube,surface,tint);
  }
  function tube(x,y,z,r,h,tint,surface='painted') {
    mat.makeScale(r,h,r).setPosition(x,y,z); push(rod,surface,tint);
  }
  function beam(a,b,w,tint,depth=w,surface='metal') {
    const delta=v(...b).sub(v(...a)), length=delta.length();
    if(length<.0001)return;
    quat.setFromUnitVectors(axis,delta.divideScalar(length));
    mat.compose(v(...b).lerp(v(...a),.5),quat,scale.set(w,length,depth));
    push(cube,surface,tint);
  }
  function panelAt(x,y,z,w,h,surface,row=-1,tint=0xffffff) {
    mat.makeScale(w,h,1).setPosition(x,y,z);push(plane,surface,tint,row);
  }
  function sign(x,y,z,width,row) {
    box(x,y,z-.045,width+.09,width*.25+.09,.082,0x27272a,'metal');
    panelAt(x,y,z,width,width*.25,'signs',row);
  }
  function cord(a,b,dip,r=.036,tint=0x1d2325) {
    let prev=a;
    for(let i=1; i<=9; i++) {
      const t=i/9,next=v(...a).lerp(v(...b),t);
      next.y-=dip*4*t*(1-t);
      beam(prev,next.toArray(),r,tint); prev=next.toArray();
    }
  }
  const glow=[], plumes=[];
  const iron=0x343b3f, trim=0x555952, dark=0x191f23, paint=0xb74620;
  const warm=0xff831d, amber=0xff5914, blue=0x89d7ff, red=0xff2916;
  function flare(x,y,z,size,tint,blink=0) {
    glow.push({pos:toWorld(x,y,z),size,tint,blink});
  }
  function lamp(x,y,z,w,h,tint,spread,blink=0) {
    box(x,y,z,w+.14,h+.14,.24,dark,'metal');
    box(x,y,z+.14,w,h,.06,new T.Color(tint).multiplyScalar(4),'lit');
    flare(x,y,z+.24,spread*1.37,tint,blink);
  }
  function beacon(x,y,z,rate=1){
    box(x,y-.12,z,.31,.26,.31,dark,'metal');
    box(x,y+.08,z,.23,.18,.23,new T.Color(red).multiplyScalar(3.8),'lit');
    flare(x,y+.2,z+.15,4.25,red,rate);
  }

  // Each stretch of seawall is a separate batch so a first-person camera
  // can cull the districts behind it.
  function boundary(side) {
    place(...[[0,-52.5,0],[52.5,0,-pi/2],[0,52.5,pi],[-52.5,0,pi/2]][side]);
    box(0,-.19,-1.62,105,.36,4.1,0x615f59);
    const gates=entrances(side);
    // Fit complete fence panels between open freight tunnels. This keeps the
    // mesh pitch, hazard striping and service lights at pedestrian scale.
    function fence(start,end){
      const count=Math.ceil((end-start)/4),w=(end-start)/count;
      for(let i=0;i<=count;i++){
        const post=start+i*w;
        box(post,1.955,.028,.126,2.57,.154,0x4c5253);
        box(post,.57,.078,.26,1.15,.73,0x5c625e);
        beam([post,3.15,.028],[post,3.59,-.29],.089,trim);
        if(i===count)break;
        const x=post+w/2;
        box(x,.405,.075,w-.03,.81,.64,0x847f71);
        box(x,.855,.069,w-.01,.095,.69,0x656562);
        box(x,.122,.383,w-.03,.25,.125,0x524f4a);
        box(x,1.96,-.05,.057,2.35,.061,trim,'metal');
        panelAt(x,2.005,0,w,2.24,'wire',-1,0x99a2a5);
        for(const y of [.955,3.12])box(x,y,.015,w,.064,.064,0x626768,'metal');
        if(i%3===0)panelAt(x,.6,.401,w-.31,.22,'chevron');
        if(i%5===4)sign(x,1.86,.1,1.39,x>0?1:4);
        for(const y of [3.32,3.53])box(x,y,-(y-3.12)*.59,w,.021,.023,dark,'metal');
      }
    }
    let cursor=-52.5;
    for(const gate of gates){
      fence(cursor,gate-3);
      cursor=gate+3;
      box(gate,-.13,-2.95,6,.21,6,0x292f33);
      box(gate,1.84,-5.94,6,3.88,.15,0x050709);
      box(gate,3.87,-2.84,6.13,.98,6.21,0x212e34);
      box(gate,4.35,-.024,6.29,.093,.81,0x434847);
      for(const dir of [-1,1]){
        const x=gate+dir*2.81;
        box(x,1.76,-3,.52,3.52,6,0x1b2125);
        box(x,2.26,-.06,.65,4.56,.75,0x494b49);
        box(x,4.52,-.06,.79,.19,.88,0x383f41);
        panelAt(x,1.68,.321,.45,3.1,'chevron');
        for(const z of [-1.4,-3.4,-5.4])box(x-dir*.31,1.71,z,.14,3.44,.21,0x32393b,'metal');
      }
      beacon(gate-2.81,4.82,0,1.6);
      lamp(gate,3.13,-2.47,1.17,.15,amber,2.46);
      sign(gate,3.89,.36,3.37,[0,2,3,7][side]);
    }
    fence(cursor,52.5);
    // Low maintenance lighting, working floodposts and sagging utility lines.
    let last=null;
    for(const x0 of [-49,-36,-14,14,36,49]){
      const x=x0+.41;
      const h=5.95+.55*rand();
      box(x,h/2,-.27,.159,h,.159,iron);
      box(x,h-.59,-.27,.24,.15,.36,dark,'metal');
      beam([x,h-.88,-.27],[x,h-.36,.18],.089,trim);
      lamp(x,h-.37,.17,.91,.27,(x0+side)%3===0?blue:warm,4.05);
      const next=[x,h-.27,-.27];
      if(last){
        cord(last,next,.058*(x-last[0]));
        cord([last[0],last[1]-.16,-.4],[x,h-.48,-.39],.073*(x-last[0]),.02);
      }
      last=next;
    }
    commit('Quay '+side);
  }
  for(let i=0;i<4;i++) boundary(i);

  function freight(x,y,z,width,tint,detail=false) {
    box(x,y+1.26,z,width,2.51,2.52,tint);
    if(!detail)return;
    for(const h of [.095,2.43])box(x,y+h,z+.01,width+.079,.144,2.62,tint);
    for(let i=-width/2+.22;i<width/2;i+=.39)box(x+i,y+1.27,z+1.28,.167,2.31,.096,tint);
    if(width>=6) sign(x,y+1.26,z+1.344,3.52,6);
  }
  function crane(x,z,angle,s,detail) {
    place(x,z,angle,0,s);
    const rust=detail?paint:0x603b31, lightRust=detail?0xdf6629:0x864a30;
    // Portal chassis with two split uprights, an inclined cable mast,
    // and both front and rear running rails. Unit lengths in metres.
    for(const side of [-1,1]){
      const a=side*3.36,b=side*2.45;
      for(const leg of [-1,1]){
        const foot=leg*7.35;
        box(foot,.74,a,3.79,1.45,1.74,iron);
        box(foot,1.68,a,3.25,.55,1.62,rust);
        beam([foot,1.76,a],[leg*4.32,17.4,b],1.12,rust,1.17,'painted');
        beam([leg*6.17,7.54,side*3.05],[-leg*3.81,17.5,b],.43,rust);
        if(detail) {
          for(const dx of [-1.34,-.44,.44,1.34]) box(foot+dx,.42,a,.7,.84,1.98,dark,'metal');
          lamp(foot,2.3,a+.68,.62,.25,amber,3);
        }
      }
      box(0,7.34,side*3.04,13.76,.84,.82,rust);
      box(4.3,23.77,b,.82,13.59,.72,rust);
      beam([-4.25,18.63,b],[4.31,30.49,b],.74,rust,.7,'painted');
      for(const [end,ey] of [[-16.6,18.5],[19.6,18.5],[30.91,18.5]]){
        beam([4.35,30.26,b],[end,ey,b],.13,iron);
        if(detail)beam([4.35,29.87,b],[end-.21,ey,b],.071,iron);
      }
      box(6.9,17.74,b,50.59,1.22,.71,rust);
      box(6.9,17.08,b,50.79,.16,.75,iron,'metal');
      box(6.9,18.38,b,50.86,.15,.86,lightRust);
      box(6.9,19.22,b,50.86,.069,.072,iron,'metal');
      for(let i=0;i<=24;i++)box(-18.44+i*2.111,18.8,b,.07,.88,.072,iron,'metal');
      if(detail) {
        for(let i=0;i<37;i++)box(-17.47+i*1.35,17.78,b+side*.38,.076,1.12,.083,lightRust,'metal');
        for(let i=0;i<21;i++)box(3.78,19.19+i*.48,b,.57,.057,.067,iron,'metal');
        box(3.52,24.25,b,.077,10.54,.08,iron,'metal');
      }
    }
    for(const d of [-1,1]){
      box(d*7.3,2,0,1.26,1.36,7.68,rust);
      box(d*4.4,17.82,0,1.92,1.78,5.7,lightRust);
      for(const side of [-1,1])beam([d*7.18,2.21,side*3.41],[d*4.72,16.88,-side*2.47],.34,rust);
    }
    box(4.26,30.57,0,1.12,.94,5.82,lightRust);
    box(4.26,31.09,0,1.91,.15,6.61,iron);
    for(const side of [-1,1]) {
      beacon(4.23,31.39,side*2.63,1.13);
      beam([4.24,19.3,side*2.37],[4.24,30.39,-side*2.37],.22,rust);
    }
    for(let i=0;i<=12;i++){
      box(-17.61+i*4.08,17.44,0,.38,.61,4.71,iron,'metal');
      if(i%2===0) lamp(-17.61+i*4.08,16.94,2.78,.82,.25,i%4?warm:blue,3.6);
    }
    box(-11.9,19.92,0,10.8,3.05,4.47,0xaca69c);
    box(-11.9,21.47,0,11.16,.17,4.85,iron);
    sign(-11.9,20.06,2.65,9.88,5);
    box(-15.76,15.73,0,4.97,2.55,4.41,0x403e39);
    for(const end of [-17.59,31.67]) beacon(end,18.77,2.48,1.6);
    const trolley=17.5, hook=11.3;
    box(trolley,16.75,0,6.28,.75,5.1,iron);
    box(trolley-2,15.51,2.5,2.53,1.94,1.91,0xab9c76);
    box(trolley-2,15.65,3.49,2.32,1.11,.14,0x253e46,'metal');
    for(const d of [-1,1]){
      for(const a of [-1,1])beam([trolley+d*2.64,16.57,a*1.74],[trolley+d*2.29,hook,a*1.07],.063,dark);
      beam([trolley+d*2.26,16.57,1.74],[trolley-d*2.29,hook,1.07],.052,dark);
    }
    box(trolley,hook,0,5.68,.41,2.21,0xe99220);
    freight(trolley,hook-2.74,0,6.19,0x673126,detail);
    lamp(trolley-2.01,14.63,3.41,.99,.23,warm,4.41);
    commit('STS gantry');
  }
  crane(-16,-63,-.119,1,true);
  crane(-55,-91,.52,1.11,false);
  crane(70,-78,pi-.91,1.24,false);

  function warehouse(x,z,yaw,w,h,row) {
    place(x,z,yaw);
    box(0,h/2,-8,w,h,16,0x4d5b61);
    box(0,h-.02,-8,w+1,.34,17.14,0x272d32);
    box(0,h*.49,.08,w,.25,.35,0x2b3437);
    for(let i=-w/2+.29; i<w/2; i+=.57)box(i,h*.74,.036,.055,h*.479,.084,0x758080,'metal');
    // Raised clerestory with broken strips of office lights.
    box(0,h+.85,-5,w*.69,1.85,6.12,0x4a5253);
    box(0,h+1.91,-5,w*.72,.27,6.41,0x2a3032);
    for(let x=-w*.318; x<w*.33; x+=1.13){
      const on=rand()<.33;
      box(x,h+1.12,-1.90,.96,.75,.083,on?new T.Color(warm).multiplyScalar(.92):0x172026,on?'lit':'metal');
    }
    for(const dir of [-1,1]){
      for(let i=0; i<3; i++) {
        const ax=(w*.38-i*1.43)*dir;
        box(ax,h*.646,.143,1.29,1.46,.12,0x162125);
        for(let j=0; j<2; j++){
          const on=rand()>.74;
          box(ax,h*.646-.33+j*.66,.22,1.13,.59,.066,on?new T.Color(blue).multiplyScalar(.91):0x2b3941,on?'lit':'metal');
        }
      }
      box(dir*(w/2-.33),h/2,.259,.27,h,.33,0x292d31);
      beam([dir*(w/2-.33),h-.49,.44],[dir*(w/2-.33),h+.07,.09],.28,iron);
    }
    const bays=Math.floor(w/7);
    for(let i=0; i<bays; i++){
      const px=(i-(bays-1)/2)*w/bays;
      box(px,2.38,.083,5.84,4.76,.17,0x252d32);
      for(let j=0; j<12; j++)box(px,.23+j*.356,.18,5.37,.336,.13,0x515355);
      box(px,4.63,.33,6.15,.21,.95,iron);
      lamp(px,4.45,.83,1.58,.235,i%2?warm:blue,4.74);
    }
    sign(0,h*.746,.235,Math.min(12.7,w*.433),row);
    for(let i=0;i<5;i++){
      const x=(rand()-.5)*w*.76;
      box(x,h+.76,-12,3.51,1.52,2.94,0x343e42);
      tube(x,h+1.62,-12,.92,.21,iron);
    }
    box(w*.24,h+3.54,-6,.17,5.71,.17,iron,'metal');
    for(let i=0; i<3; i++)box(w*.24,h+4.41+i*.66,-6,1.8-.34*i,.085,.092,iron,'metal');
    beacon(w*.24,h+6.54,-6,.71);
  }
  function factory(x,z,yaw,count) {
    place(x,z,yaw);
    for(let i=0;i<count;i++) {
      const px=(i-(count-1)*.5)*5.31, height=8+rand()*12;
      box(px,height*.5,-6,6.43,height,11,0x303b42);
      for(let j=0;j<5;j++){
        const on=rand()<.41;
        box(px-2.11+j*1.07,height-2,-.42,.79,1.48,.17,on?warm:0x1e272f,on?'lit':'metal');
      }
      tube(px,height+.92,-3.2,1.14,2,iron);
      box(px,height+.48,-7,4,1,5.1,0x1d282e);
    }
    for(let i=0;i<2;i++) {
      const x=-(count*2.6+2.34)-i*6.57;
      tube(x,5,0,3.09,10,0x75736b);
      for(const y of [1,8.94,10]) tube(x,y,0,3.18,.15,iron,'metal');
      tube(x,10.13,0,2.61,.27,trim);
      box(x,11.14,0,.2,2,.2,iron,'metal');
      beacon(x,12.25,0,1);
    }
  }
  function stack(x,z,h,r,smoke=true) {
    place(x,z);
    tube(0,h*.5,0,r,h,0x55403b);
    tube(0,h*.19,0,r*1.25,h*.38,0x3f3939);
    for(let i=0;i<3;i++)tube(0,h-1.43-i*4.42,0,r*1.012,2.13,0xc6b9a4);
    for(let j=0;j<=5;j++)tube(0,h-1-j*4.51,0,r*1.11,.21,iron,'metal');
    tube(0,h-.13,0,r*1.14,.41,iron,'metal');
    box(0,h*.5,r,.24,h,.22,dark,'metal');
    beacon(.56,h+.12,r*.66,.74);
    if(smoke)plumes.push([x,h-.4,z,r*1.42]);
  }

  const colors = [0x405563,0x6f372c,0x475657,0x7b4629,0x253f4f,0x696051];
  function stacks(x,z,yaw,count,max) {
    place(x,z,yaw);
    for(let i=0;i<count;i++){
      const n=1+Math.floor(rand()*max);
      for(let j=0;j<n;j++)freight((i-count*.5+.5)*6.28,2.58*j,rand()*.12,6.12,colors[Math.floor(rand()*colors.length)],true);
    }
  }
  place(0,0);
  box(16,-.48,-81,150,.91,58,0x3c4143);
  box(78,-.48,13,52,.91,131,0x3c4143);
  box(2,-.48,85,122,.91,66,0x3c4143);
  factory(3,-89,0,5);
  stack(17,-81,30,1.51);
  stack(23,-82,25,1.42);
  stack(-5,-96,38,1.39,false);
  warehouse(28,-62,0,19,8.24,2);
  stacks(-14,-57,0,2,2);
  commit('Northern refinery');
  warehouse(59,-3,-pi/2,31,10.47,2);
  stacks(57,-14,-pi/2,2,2);
  stacks(58,37,-pi/2,3,3);
  factory(80,13,-pi/2,5);
  stack(71,21,32,1.42);
  stack(74,15,26,1.54,false);
  stack(77,-14,25,1.21);
  commit('Cold storage');
  warehouse(-13,63,pi,32,9.37,3);
  factory(16,69,pi,4);
  stack(-21,80,21,1.24);
  stack(-16,79,29,1.26,false);
  stacks(13,57,pi,3,2);
  commit('Customs and excise');

  // Berthed cargo vessel. Only its silhouette and upper deck can be seen
  // over the quay from normal eye height.
  place(-93,0,pi/2);
  box(0,-2.41,0,188,.21,78,0x1d3841);
  place(-71,0,pi/2);
  box(0,.29,0,56,5.39,12,0x222c32);
  box(0,-1.72,0,56.15,1.15,12.05,0x7c3123);
  box(0,3.06,0,56.28,.27,12.33,0x424849);
  for(let i=0;i<7;i++){
    const width=12-1.22*i;
    box(28+i,1.7+.12*i,0,1.04,3.11,width,0x222c32);
    box(28+i,3.29+.12*i,0,1.04,.22,width+.25,trim);
  }
  box(-19,7,0,9.78,8.11,9.58,0xb7b4a5);
  for(let j=0;j<3;j++){
    box(-19,5.85+j*2.42,0,10.21,.2,10.88,0x5c6260);
    for(let i=0;i<7;i++){
      const x=-23+i*1.33,lit=rand()>.76;
      box(x,4.77+j*2.42,4.83,.82,.89,.1,lit?warm:0x1a242b,lit?'lit':'metal');
    }
  }
  box(-19,11.41,0,11.57,1.83,12.91,0xa9a797);
  box(-19,12.38,0,12,.31,13.25,0x262e32);
  for(let i=0;i<10;i++)box(-24+i*1.11,11.63,6.52,.96,.83,.19,i>5?0x315569:0x709d9c,i>5?'metal':'lit');
  tube(-25.14,8.49,0,1.92,10.53,0x733823);
  tube(-25.14,13.66,0,1.99,1.81,dark);
  for(const x of [-19,27.6]){
    const y=x<0?12.49:3.1,h=x<0?6.2:10.71;
    tube(x,y+h*.5,0,.133,h,trim);
    box(x,y+h-1.72,0,4.71,.16,.19,iron,'metal');
    beam([x-1.92,y+h-1.79,0],[x,y+h-.16,0],.075,iron);
    beam([x+1.92,y+h-1.79,0],[x,y+h-.16,0],.075,iron);
    beacon(x,y+h+.14,0,.86);
  }
  cord([-19,18.4,0],[27.6,13.68,0],3.2,.04);
  sign(14,1.56,6.05,8.91,6);
  for(let i=0;i<7;i++){
    const h=[3,3,2,2,3,2,1][i];
    for(let j=0;j<h;j++)freight(-10.9+i*6.26,3.23+j*2.58,4.13,6.09,colors[Math.floor(rand()*colors.length)],true);
  }
  for(let i=0;i<25;i++)box(-27+i*2.26,3.65,6,.062,.92,.062,iron,'metal');
  box(0,4.06,6,55,.065,.065,trim,'metal');
  for(let i=0;i<7;i++)lamp(-26+i*8.6,3.11,6.18,.34,.18,i%2?blue:warm,2.7);
  commit('West berth');
  // One billboard draw for all lens diffusion and one for stack emissions.
  // World-space size and depth testing keep the glare behind opaque scenery.
  const clock={value:0};
  function particles(list,smoke) {
    const geo = new T.InstancedBufferGeometry();
    geo.index=plane.index;
    geo.setAttribute('position',plane.attributes.position);
    geo.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(a=>a.pos)),3));
    geo.setAttribute('extra',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(a=>[a.size,a.blink,rand()])),3));
    geo.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(list.flatMap(a=>new T.Color(a.tint).toArray())),3));
    geo.instanceCount=list.length;
    const material=new T.ShaderMaterial({
      uniforms:{uTime:clock},
      defines:smoke?{PLUME:1}:{},
      transparent:true,depthWrite:false,
      blending:smoke?T.NormalBlending:T.AdditiveBlending,
      vertexShader:`
        attribute vec3 origin;
        attribute vec3 extra;
        attribute vec3 tint;
        varying vec2 p;
        varying vec3 rgb;
        varying float fade;
        varying float spill;
        uniform float uTime;
        void main(){
          p=position.xy*2.;
          vec3 center=origin;
          float size=extra.x;
          rgb=tint;
          spill=0.;
          #ifdef PLUME
            float t=fract(extra.y+uTime*(.045+.006*extra.z));
            center.x+=t*t*22.+sin(extra.z*56.+t*12.)*t*2.16;
            center.y+=t*20.;
            center.z+=t*4.5;
            size*=1.21+t*5.;
            fade=(1.-t)*.147;
            float a=extra.z*6.28+t*4.;
            p=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
          #else
            fade=extra.y>0.?.28+.87*smoothstep(.07,.65,sin(6.283*uTime*extra.y)):1.;
            if(extra.y==0.) spill=1.;
          #endif
          vec4 eye=modelViewMatrix*vec4(center,1.);
          eye.xy+=position.xy*size;
          fade*=exp(-.000185*dot(eye.xyz,eye.xyz));
          gl_Position=projectionMatrix*eye;
        }
      `,
      fragmentShader:`
        varying vec2 p;
        varying vec3 rgb;
        varying float fade;
        varying float spill;
        void main(){
          float r=length(p);
          #ifdef PLUME
            r+=.07*sin(p.x*9.31)*sin(p.y*7.82)+.05*sin(p.x*21.+p.y*19.);
            float alpha=1.-smoothstep(.21,1.,r);
          #else
            float alpha=.93*exp(-10.*r)+.4*exp(-3.94*r)+.74*exp(-8.*abs(p.x)-55.*abs(p.y))-.008;
            float t=clamp(-p.y,0.,1.);
            float cone=1.-smoothstep(.06+.19*t,.22+.55*t,abs(p.x));
            alpha+=spill*.19*cone*smoothstep(0.,.12,t)*pow(1.-t,1.4);
          #endif
          gl_FragColor=vec4(rgb,max(0.,alpha*fade));
          #include <colorspace_fragment>
        }
      `
    });
    const mesh=new T.Mesh(geo,material);
    mesh.frustumCulled=false;mesh.renderOrder=smoke?-2:2;
    mesh.name=smoke?'Steam':'Lamp halos';
    group.add(mesh);
  }
  const steam=[];
  for(const [x,y,z,s] of plumes)for(let i=0;i<18;i++)
    steam.push({pos:[x,y,z],size:s,blink:i/18,tint:0x263439});
  particles(glow,false);
  particles(steam,true);
  return seconds => {clock.value=seconds;};
}
