import {district} from 'tide/ruins.js';
import {makeDrawbridges} from 'tide/drawbridge-art.js';
// Field equipment shared across the maps. The host owns durability and
// purchases. Only cosmetic movement and fragments run on the client.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makePickup} from 'tide/gear.js';

const PI=Math.PI,TAU=2*PI,H=PI/2, {sin,cos}=Math;
const tar=0x141924,coal=0x29303d,iron=0x586473,edge=0xa1abae,
      paint=0xe28328,chrome=0xe2e6dc,amber=0xffb028,cyan=0x80d5ce;
function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function texture(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  draw(el.getContext('2d'),w,h,random(3485));
  const map=new T.CanvasTexture(el);
  map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  return map;
}
function scuff(c,w,h,r,count){
  for(let i=0;i<count;i++){
    c.fillStyle=r()<.5?'#2012075e':'#e8dad661';
    c.fillRect(r()*w,r()*h,1+r()**5*25,.4+r()*1.7);
  }
}
function materials(){
  const wear=texture(256,256,(c,w,h,r)=>{
    c.fillStyle='#ebebe9';c.fillRect(0,0,w,h);
    for(let i=0;i<2200;i++){
      c.fillStyle=r()<.5?'#f4faf948':'#15172516';
      c.fillRect(w*r(),h*r(),r()**4*13+.8,r()**4*30+.8);
    }
    scuff(c,w,h,r,760);
  });
  wear.wrapS=wear.wrapT=T.RepeatWrapping;
  // Four horizontal boards share an atlas. Grain, split edges, warning
  // stripes, exposed end grain and bolt stains are baked into the paint.
  const lumber=texture(1536,512,(c,w,h,r)=>{
    for(let row=0;row<4;row++){
      c.save();c.translate(0,row*128);
      c.fillStyle=['#90643b','#ad7044','#85562e','#ad7a4e'][row];c.fillRect(0,0,w,128);
      c.beginPath();c.rect(0,0,w,128);c.clip();
      for(let j=0;j<2300;j++){
        const x=r()*w,y=r()*128,length=6+r()**5*300;
        c.beginPath();c.moveTo(x,y);
        c.lineTo(x+length*.33,y+2*r());c.lineTo(x+length,y+2*r());
        c.strokeStyle=r()<.5?'#fce6a73f':'#35190c42';c.lineWidth=r()**2*2+.3;c.stroke()
      }
      for(let j=0;j<8;j++){
        const x=r()*w,y=r()*128;
        for(let k=1;k<5;k++){
          c.beginPath();c.ellipse(x,y,k*10,k*3,0,0,TAU);
          c.fillStyle='#3014002f';c.fill();c.strokeStyle='#ead2a836';c.stroke();
        }
      }
      if(row%2===1){
        c.globalAlpha=.86;c.fillStyle='#ffb728';c.fillRect(0,8,w,110);
        c.fillStyle='#101416';
        for(let i=-1;i<11;i++){
          const x=i*158;
          c.beginPath();c.moveTo(x,8);c.lineTo(x+76,8);c.lineTo(x-6,118);c.lineTo(x-82,118);c.fill()
        }
        c.globalAlpha=1;
      }else{
        c.fillStyle='#eceaca94';c.fillRect(0,19,w,8);c.fillRect(0,100,w,8);
        c.fillStyle='#0f171e';c.font='bold 46px monospace';c.textAlign='center';
        c.fillText(row?'QUARANTINE':'KEEP CLEAR',w/2,82);
        c.fillStyle='#ffe5a7d8';
        for(const x of [264,394,1102,1232])c.fillRect(x,42,40,42);
      }
      for(const x of [95,w-95]){
        const wash=c.createRadialGradient(x,64,0,x,64,111);
        wash.addColorStop(0,'#130d0fe6');wash.addColorStop(1,'#33140900');
        c.fillStyle=wash;c.fillRect(x-115,-40,230,225)
      }
      for(let j=0;j<180;j++){
        const x=r()*w,y=r()>.5?0:128;
        c.fillStyle=r()<.5?'#36190583':'#f5d29d81';
        c.fillRect(x,y,1+22*r(),(y?-1:1)*r()**2*32);
      }
      scuff(c,w,128,r,3800);
      c.fillStyle='#1b1513bb';c.fillRect(0,0,w,5);c.fillRect(0,122,w,6);
      c.restore();
    }
  });
  const sign=texture(512,128,(c,w,h,r)=>{
    c.fillStyle='#282532';c.fillRect(0,0,w,h);
    c.fillStyle='#f6ecd1';c.font='100px Anton, sans-serif';c.textAlign='center';
    c.fillText('UPGRADE',256,109,285);
    c.fillStyle='#bea8c5';
    for(const x of [69,443])for(const y of [45,81]){
      c.beginPath();c.moveTo(x-38,y+21);c.lineTo(x,y-15);c.lineTo(x+38,y+21);
      c.lineTo(x+15,y+21);c.lineTo(x,y+7);c.lineTo(x-15,y+21);c.fill()
    }
    c.fillStyle='#382e5333';for(let i=0;i<h;i+=4)c.fillRect(0,i,w,1);
    scuff(c,w,h,r,250)
  });
  const stencils=texture(512,256,(c,w,h,r)=>{
    for(const row of [0,1]){
      c.save();c.translate(0,128*row);
      c.fillStyle=row?'#505545':'#414d52';c.fillRect(0,0,w,128);
      c.fillStyle=row?'#deb76a':'#95c5ba';c.fillRect(7,6,96,116);
      c.fillStyle='#222827';
      if(row){
        for(let x=26;x<102;x+=29){
          c.fillRect(x-8,37,16,51);c.fillRect(x-9,91,18,9);
          c.beginPath();c.moveTo(x-8,37);c.lineTo(x,21);c.lineTo(x+8,37);c.fill()
        }
      }else{
        c.fillRect(24,50,63,42);c.fillRect(39,36,33,16);
        c.fillStyle='#95c5ba';c.fillRect(45,41,21,9);c.fillRect(24,65,63,5);c.fillRect(49,62,13,16)
      }
      c.fillStyle='#e6dfca';c.font='92px Anton,sans-serif';
      c.fillText(row?'AMMO':'GEAR',121,105,230);
      for(let j=0;j<34;j++)c.fillRect(370+j*3.71,24,.9+r()*2.21,52);
      c.font='bold 22px monospace';c.fillText(row?'DT 07':'DT 04',376,103);
      for(let j=0;j<480;j++){
        c.fillStyle=row?'#505545':'#414d52';c.fillRect(w*r(),128*r(),r()**5*23+1,r()*4)
      }
      scuff(c,w,128,r,410);c.restore()
    }
  });
  const glow=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [t,a] of [[0,1],[.2,.73],[.57,.22],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,128,128)
  });
  return {
    metal:new T.MeshStandardMaterial({vertexColors:true,map:wear,roughnessMap:wear,metalness:.48,roughness:.66}),
    plank:new T.MeshStandardMaterial({vertexColors:true,map:lumber,metalness:.04,roughness:.95}),
    sign:new T.MeshBasicMaterial({vertexColors:true,map:sign,toneMapped:false}),
    lit:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    stencil:new T.MeshLambertMaterial({map:stencils,vertexColors:true}),
    contact:new T.MeshBasicMaterial({color:0x0e100e,map:glow,transparent:true,opacity:.9,depthWrite:false}),
    glow
  };
}
// Merge static parts by finish. Positions and normals are baked in the local
// coordinate frame so the same equipment can be placed in multiple maps.
class Assembly{
  constructor(mats){
    this.parts=new Map();this.m=mats;this.yaw=0;this.offset=new T.Vector3()
  }
  add(geo,x,y,z,col,m='metal',ax=0,ay=0,az=0){
    if(geo.index)geo=geo.toNonIndexed();
    geo.rotateX(ax).rotateZ(az).rotateY(ay).translate(x,y,z).rotateY(this.yaw);
    geo.translate(this.offset.x,this.offset.y,this.offset.z);
    const {position,normal,uv}=geo.attributes,colors=new Float32Array(position.count*3);
    const tint=new T.Color(col);
    for(let i=0;i<position.count;i++){
      const y=position.getY(i);
      const shade=m==='metal'?Math.min(1,.57+Math.max(0,y)*.77):1;
      colors[i*3]=tint.r*shade;colors[i*3+1]=tint.g*shade;colors[i*3+2]=tint.b*shade;
      if(m==='metal'){
        const u=Math.abs(normal.getX(i))>.66?position.getZ(i):position.getX(i);
        uv.setXY(i,1.6*u,1.6*(Math.abs(normal.getY(i))>.66?position.getZ(i):y));
      }
    }
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    if(!this.parts.has(m))this.parts.set(m,[]);
    this.parts.get(m).push(geo);
  }
  box(x,y,z,w,h,d,col,m='metal',angle=0){
    this.add(new T.BoxGeometry(w,h,d),x,y,z,col,m,0,0,angle);
  }
  drum(y,r,h,col,m='metal',n=16,top=r){
    this.add(new T.CylinderGeometry(top,r,h,n),0,y,0,col,m,0,PI/n);
  }
  stud(x,y,z,r,col,side=1){
    this.add(new T.CylinderGeometry(r,r,.022,6),x,y,z,col,'metal',side*H);
  }
  finish(){
    const g=new T.Group();
    for(const [key,parts] of this.parts){
      const mesh=new T.Mesh(mergeGeometries(parts),this.m[key]);
      if(key==='metal'||key==='plank')mesh.receiveShadow=true;
      g.add(mesh);for(const part of parts)part.dispose();
    }
    this.parts.clear();
    return g;
  }
}
function fixtureGlow(m,root,color,size,y,alpha){
  const s=new T.Sprite(new T.SpriteMaterial({map:m.glow,color,opacity:alpha,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
  s.scale.setScalar(size);s.position.y=y;root.add(s);return s
}
// Small low-profile chests can be crossed freely, just like the old pickups.
// Use identical fittings in both sizes and keep a matte identification panel.
const lidHeight=.349;
function supplyCase(m,ammo){
  const a=new Assembly(m),w=ammo?.82:1.23,d=ammo?.459:.54;
  const paint=ammo?0x777857:0x576865,band=ammo?0xc69746:0x5c9590,led=ammo?amber:cyan;
  function shell(y,height,inset,color){
    const x=w/2-inset,z=d/2-inset,b=.044;
    const shape=new T.Shape();
    shape.moveTo(-x+b,-z);
    for(const [u,v] of [[x-b,-z],[x,-z+b],[x,z-b],[x-b,z],[-x+b,z],[-x,z-b],[-x,-z+b]])shape.lineTo(u,v);
    shape.closePath();
    const part=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});
    a.add(part,0,y,0,color,'metal',-H);
  }
  shell(0,.037,.026,tar);shell(.037,.211,.008,paint);
  shell(.248,.027,0,coal);shell(.275,.052,.001,paint);shell(.327,.022,.017,0x928b76);
  const stamp=(x,y,z,width,height,top=false)=>{
    const face=new T.PlaneGeometry(width,height),uv=face.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,((ammo?0:1)+.027+uv.getY(i)*.946)/2);
    a.add(face,x,y,z,0xffffff,'stencil',top?-H:0)
  };
  if(ammo)stamp(0,lidHeight+.001,0,.42,.142,true);
  for(const side of [-1,1]){
    a.yaw=side>0?0:PI;
    stamp(0,.145,d*.5-.006,.413,.118);
    a.box(0,.297,d*.5,.36,.031,.005,band);
    const x=w/2-.112;
    a.box(0,.145,d*.5-.011,.48,.162,.008,tar);
    // Hinges, folded handles, rubber feet and the small status lamp.
    for(const sign of [-1,1]){
      a.box(sign*x,.191,d/2,.077,.301,.03,coal);
      a.box(sign*x,.249,d/2+.027,.064,.113,.031,edge);
      a.box(sign*x,.192,d/2+.046,.059,.041,.02,iron);
      a.box(sign*x,.349,d*.211,.076,.009,d*.454,coal);
      a.box(sign*x,.355,d*.311,.067,.005,d*.171,band);
      a.box(w/2,.158,.111*sign,.043,.052,.051,coal);
      a.box(w/2+.034,.134,.111*sign,.026,.089,.021,iron);
    }
    a.box(w/2+.036,.092,0,.029,.034,.219,tar);
    a.box(.049,.297,d*.5+.005,.124,.043,.014,tar);
    a.box(.049,.297,d*.5+.014,.094,.025,.008,led,'lit');
    a.box(0,.361,d*.5-.053,.14,.018,.041,tar);
    a.box(0,.372,d*.5-.053,.115,.008,.021,led,'lit');
  }
  return a.finish()
}
// Lay the detailed pickup on the lid at its actual mesh bounds. The five
// shapes have different pivots, so a fixed height makes some of them float.
function displayItem(id){
  const obj=makePickup(id);
  obj.rotation.set(0,H,H,'YZX');
  const bounds=new T.Box3().setFromObject(obj,true),size=bounds.getSize(new T.Vector3());
  obj.scale.multiplyScalar(Math.min(1.06/size.x,.39/size.z));
  bounds.setFromObject(obj,true);
  bounds.getCenter(obj.position).negate();
  obj.position.y=lidHeight-bounds.min.y;
  return obj;
}
// Weathered workshop cabinets. The violet stripe matches the upgrade marker on the radar.
function forge(m){
  const a=new Assembly(m),army=0x5d6559;
  a.box(0,.53,0,1.17,.96,1.12,army);
  a.box(0,1.065,0,1.33,.11,1.33,0x986c43);
  a.box(0,1.145,0,1.36,.052,1.35,edge);
  a.box(0,2.014,0,1.22,.409,1.22,tar);
  a.box(0,2.246,0,1.33,.067,1.33,iron);
  for(let i=0;i<4;i++){
    a.yaw=i*H;
    a.add(new T.PlaneGeometry(1.14,.326),0,2.018,.613,0xffffff,'sign');
    a.box(0,1.81,.595,1.26,.038,.105,iron);
    a.box(0,1.793,.616,.47,.018,.056,0xffde9c,'lit');
    for(const t of [-1,1]){
      a.box(t*.55,1.48,.528,.066,.73,.065,coal);
      a.box(t*.515,.531,.568,.043,1.04,.036,iron);
      a.box(t*.486,.125,.467,.13,.21,.13,tar);
    }
    for(let k=0;k<3;k++){
      a.box(0,.347+k*.23,.574,.956,.216,.043,tar);
      a.box(0,.347+k*.23,.599,.934,.199,.033,army);
      a.box(0,.382+k*.23,.627,.328,.038,.044,chrome);
      a.box(.368,.354+k*.23,.62,.114,.078,.013,0xc1a589);
    }
    a.box(0,.133,.581,1,.072,.03,0x755487);
    a.box(0,2.21,.61,1.27,.042,.07,edge);
  }
  a.yaw=0;
  a.box(-.147,1.279,-.14,.72,.2,.36,0x983f28);a.box(-.147,1.391,-.14,.73,.058,.379,0x612e20);
  a.box(-.15,1.443,-.13,.25,.064,.041,iron);
  for(let i=0;i<3;i++)a.box(-.26+.071*i,1.206,.28,.05,.051,.39,0xaa8c61,'metal',.1*i);
  a.box(.356,1.34,.068,.202,.35,.2,coal);a.box(.356,1.52,.068,.206,.03,.205,amber);
  return a.finish()
}
function fieldWorks(m,root,blocks,alarm){
  const a=new Assembly(m);
  // Build the two sides of each checkpoint in the same batch.
  for(const b of blocks)if(b.kind==='fence'){
    const w=Math.max(b.w,b.d);
    a.offset.set(b.x,0,b.z);a.yaw=b.w<b.d?H:0;
    a.box(0,1.08,0,w,2.11,.3,0x4f5b58);
    for(const dir of [-1,1]){
      for(let i=-w/2+.12;i<w/2;i+=.22)a.box(i,1.24,.185*dir,.063,1.73,.07,0x6a7063);
      for(const y of [.257,1.24,2.13])a.box(0,y,.214*dir,w,.114,.083,coal);
      for(let i=-w/2+.19;i<w/2-.1;i+=.36)a.box(i,1.24,.259*dir,.135,.108,.017,paint,'metal',-.32);
      a.box(dir*(w/2-.074),1.105,0,.147,2.21,.56,iron);
      a.box(dir*(w/2-.074),2.21,0,.156,.063,.57,amber,'lit')
    }
  }
  if(alarm){
    a.offset.set(alarm.x,0,alarm.z);a.yaw=0;
    a.box(0,.07,0,.7,.139,.7,iron);a.box(0,.512,0,.26,.95,.26,coal);
    a.box(0,1.061,0,.59,.69,.59,0xbd4f27);
    for(let j=0;j<4;j++){
      a.yaw=j*H;
      a.box(0,1.069,.303,.487,.486,.032,tar);
      a.box(0,1.141,.33,.18,.182,.047,0xff4924,'lit');
      for(let k=0;k<3;k++)a.box(0,.879+.041*k,.33,.334,.017,.015,edge);
      a.box(0,1.367,.306,.46,.045,.015,amber,'lit');
    }
    a.drum(1.438,.267,.089,coal);a.drum(1.57,.146,.226,0xe13d22,'lit');
    a.drum(1.699,.153,.047,iron);
    a.offset.set(alarm.target.x,0,alarm.target.z);
    for(let j=0;j<4;j++){
      a.yaw=j*H;
      a.box(0,.042,1.018,1.13,.03,.064,paint);
      a.box(.526,.042,.858,.064,.03,.36,paint)
    }
  }
  root.add(a.finish());
  return alarm?fixtureGlow(m,root,0xff5422,1.84,1.6,.5):null
}
function footings(m){
  const a=new Assembly(m);
  a.box(0,.053,0,3.79,.073,.596,coal);
  for(const s of [-1,1]){
    a.box(s*1.64,.072,0,.46,.122,.767,tar);
    for(const t of [-1,1]){
      a.box(1.66*s,.136,.286*t,.405,.059,.168,iron);
      a.box(1.66*s,.17,.286*t,.352,.018,.063,paint);
      a.box(0,.1,.254*t,2.76,.04,.052,edge);
    }
  }
  return a.finish()
}
function plank(a,row,y,stub){
  const jag=[0,.126,-.042,.077,-.122,.042,-.041,.181,-.054];
  if(!stub){
    const plank=new T.BoxGeometry(3.75,.203,.151);
    const {uv,normal}=plank.attributes;
    for(let i=0;i<uv.count;i++){
      // Narrow edge faces sample bare timber instead of repeating the stencil.
      if(Math.abs(normal.getZ(i))<.5){
        if(Math.abs(normal.getX(i))>.5)uv.setX(i,.018+uv.getX(i)*.045);
        uv.setY(i,(3.07+uv.getY(i)*.12)/4);
      }else uv.setY(i,(row+.035+uv.getY(i)*.93)/4)
    }
    a.add(plank,0,y,0,0xffffff,'plank',0,0,row===1?-.011:.002);
    return;
  }
  // Jagged ends remain in the steel clamps after each stave is lost.
  for(const side of [-1,1]){
    const profile=new T.Shape();profile.moveTo(side*1.868,-.101);
    const edgeX=1.01+((row+(side+1)*2)%3)*.128;
    for(let i=0;i<jag.length;i++)profile.lineTo(side*(edgeX+jag[(i+row)%jag.length]),-.101+i*.0252);
    profile.lineTo(side*1.868,.101);profile.closePath();
    const shard=new T.ExtrudeGeometry(profile,{depth:.15,bevelEnabled:false});
    const {position:p,uv}=shard.attributes;
    for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/3.75+.5,(row+.5+4.48*p.getY(i))/4);
    a.add(shard,0,y,-.075,0xf2cc9b,'plank')
  }
}
function barrier(m,hp){
  const a=new Assembly(m),broken=hp===0;
  if(broken){
    // Both leaves collapse inside their floor sockets. The amber marker
    // persists to show which side can be approached to restore the panel.
    for(const s of [-1,1]){
      a.box(1.161*s,.143,0,1.05,.106,.169,iron);
      a.box(.676*s,.205,0,.157,.023,.137,amber,'lit');
      for(let j=0;j<2;j++){
        a.add(new T.BoxGeometry(.857,.047,.072),(1.297-.17*j)*s,.148,.127*s,0xb08455,'metal',0,(j?.29:-.22));
        const half=.17+.16*j;
        a.box(0,.113,s*half*.49,.491,.021,.048,amber,'lit');
      }
      for(const t of [-1,1]){
        a.add(new T.BoxGeometry(.23,.031,.083),(1.561-.13*t)*s,.19,t*.166,0x9d7044,'metal',0,.39*s*t);
      }
    }
    a.box(0,.136,0,.684,.054,.433,tar);
    a.box(0,.169,0,.32,.012,.097,amber,'lit');
    a.box(0,.17,0,.1,.012,.317,amber,'lit');
    return a.finish();
  }
  for(let i=0;i<4;i++){
    const y=.257+.243*i;
    plank(a,i,y,i>=hp);
    for(const s of [-1,1])for(const t of [-1,1]){
      a.stud(s*1.56,y,t*.087,.037,tar,t);
      a.stud(s*1.56,y,t*.098,.022,chrome,t);
    }
  }
  for(const side of [-1,1]){
    const x=1.718*side;
    for(const s of [-1,1]){
      a.box(x,.626,.118*s,.154,1.1,.073,iron);
      a.box(x+.04*side,.61,.16*s,.03,.9,.042,edge);
      a.add(new T.BoxGeometry(.115,.627,.073),x,.427,s*.217,coal,'metal',-.282*s);
      for(let j=0;j<4;j++){
        a.box(x,.368+.127*j,(.281-.036*j)*s,.072,.061,.019,j<hp?amber:tar,j<hp?'lit':'metal');
      }
      a.box(x,.914,.135*s,.197,.133,.114,tar);
      a.stud(x,.914,.198*s,.035,edge,s);
    }
    a.box(x,1.07,0,.236,.087,.358,coal);
    a.box(x,1.138,0,.197,.056,.297,hp===1?0xff4c1c:amber,'lit');
    a.box(x,1.179,0,.217,.028,.316,tar);
    a.box(x,.227,0,.196,.144,.565,iron);
    a.box(x,.211,0,.201,.07,.572,paint)
  }
  return a.finish();
}
// Shared particles use a fixed amount of memory even after long matches.
function debris(scene){
  const random01=random(187),count=54,pool=Array.from({length:count},()=>({age:2})),dummy=new T.Object3D();
  const chips=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.88}),count);
  scene.add(chips);chips.visible=false;chips.frustumCulled=false;chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  let cursor=0;
  for(let i=0;i<count;i++)chips.setColorAt(i,new T.Color([0xdbb982,0xae783b,0x945234,0xf8a42c][i%4]));
  return {
    burst(b,level,restoring){
      const n=restoring?4:level===0?32:14;
      for(let i=0;i<n;i++){
        const a=pool[cursor];cursor=(cursor+1)%count;
        const dx=(random01()-.5)*2.15;
        Object.assign(a,{age:0,x:b.x+(b.w>b.d?dx:0),z:b.z+(b.w>b.d?0:dx),y:.26+level*.247,
          vx:(random01()-.5)*4.2,vz:(random01()-.5)*4.2,vy:random01()*2.55+1,spin:(random01()-.5)*13,
          w:.069+.125*random01(),h:.018+.034*random01(),life:.66+random01()*.48})
      }
    },
    update(dt){
      let n=0;for(const a of pool){
        if(!a.life||a.age>=a.life)continue;
        a.age+=dt;a.x+=a.vx*dt;a.z+=a.vz*dt;a.vy-=12*dt;a.y+=a.vy*dt;
        if(a.y<.052){a.y=.052;a.vy=Math.abs(a.vy)*.26;a.vx*=.52;a.vz*=.52}
        const fade=Math.max(0,Math.min(1,(a.life-a.age)*4));
        dummy.position.set(a.x,a.y,a.z);dummy.rotation.set(a.spin*a.age,a.vz+a.age*5,a.y<.065?0:a.age*a.spin*.54);
        dummy.scale.set(a.w*fade,a.h*fade,.034*fade);dummy.updateMatrix();chips.setMatrixAt(n++,dummy.matrix)
      }
      chips.count=n;chips.visible=n>0;if(n)chips.instanceMatrix.needsUpdate=true
    }
  }
}
export function buildStations(scene,blocks,stations,alarm,dressProp){
  const m=materials(),root=new T.Group();root.name='Field equipment';scene.add(root);
  if(dressProp)for(const mat of Object.values(m))if(mat?.isMeshStandardMaterial)dressProp(mat);
  const lamp=fieldWorks(m,root,blocks,alarm);
  if(lamp)lamp.position.set(alarm.x,1.6,alarm.z);
  const base=footings(m),levels=Array.from({length:5},(_,i)=>barrier(m,i)),fragments=debris(root);
  const bridge=makeDrawbridges(root,Assembly,m,dressProp);
  const walls=blocks.filter(b=>b.kind==='barricade').map(b=>{
    if(b.glass)return {b,update:()=>{}}; // Glass and its shards belong to Palm Court.
    if(b.openInitially)return {b,update:bridge(b)};
    const holder=base.clone();
    holder.scale.set(Math.max(b.w,b.d)/3.8,1,Math.min(b.w,b.d)/.78);holder.position.set(b.x,0,b.z);holder.rotation.y=b.w<b.d?H:0;root.add(holder);
    const level=4;
    const panel=levels[level].clone();holder.add(panel);
    return {b,holder,panel,level,health:level*25,kick:0}
  });
  const ammoCase=supplyCase(m,true),equipment=supplyCase(m,false),machine=forge(m);
  const shadows=new Assembly(m);
  const displays=stations.map((s,i)=>{
    const isForge=s.id==='forge',ammo=s.id==='ammo';
    const prop=(isForge?machine:ammo?ammoCase:equipment).clone();
    prop.name='Station / '+s.id;
    prop.position.set(s.x,s.floor||0,s.z);
    if(!isForge)prop.rotation.y=Math.sin(i*7.1)*.24;
    root.add(prop);
    const w=isForge?2.63:ammo?1.75:2.33,d=isForge?2.63:ammo?1.11:1.29;
    // Single soft contact pass across all stations, including upper floors.
    // Ground floors may include a 5 cm raised interior slab.
    const y=s.floor?s.floor+.016:.058;
    shadows.add(new T.PlaneGeometry(w,d),s.x,y,s.z,tar,'contact',-H,prop.rotation.y);
    const obj=isForge||ammo?null:displayItem(s.id);
    if(obj)prop.add(obj);
    return {s,prop,obj}
  });
  const contacts=shadows.finish();root.add(contacts);
  const update=(t,dt,state={},viewer,steady=false)=>{
    const active=state.ruins?.length?district(state.map,state.ruins):null;
    contacts.visible=!active?.rubble.length;
    if(lamp)lamp.material.opacity=state.alarm>0?.5+.46*Math.sin(t*14):state.alarmUsed?.09:.31+.14*Math.sin(t*3);
    if(viewer)for(const [i,{s,prop,obj}] of displays.entries()){
      prop.position.y=(active?.stations[i]||s).floor||0;
      const d=(viewer.x-s.x)**2+(viewer.z-s.z)**2;
      prop.visible=d<42*42&&(viewer.floor< -2)===(s.floor<0);
      if(obj)obj.visible=d<20*20;
    }
    for(let i=0;i<walls.length;i++){
      const w=walls[i],health=Math.min(100,Math.max(0,state.bars?.[i]??(w.b.openInitially?0:100))),level=Math.ceil(health/25);
      if(w.update){w.update(t,dt,state,i,steady);continue}
      w.holder.visible=!active?.bars[i]?.disabled;
      if(!w.holder.visible)continue;
      if(health!==w.health){
        if(health<w.health&&w.health-health>=1)w.kick=.037;
        if(level!==w.level){
          w.holder.remove(w.panel);w.panel=levels[level].clone();w.holder.add(w.panel);
          fragments.burst(w.b,Math.min(3,level),level>w.level);w.level=level;
        }
        w.health=health
      }
      w.kick*=Math.exp(-14*dt);
      w.panel.position.z=w.kick*Math.sin(t*91);w.panel.rotation.x=w.kick*Math.cos(t*72)
    }
    fragments.update(dt)
  };
  if(walls.some(w=>w.update))update.decks=walls.map(w=>w.update?.deck);
  return update;
}
