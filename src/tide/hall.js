// The three single-storey landmarks. Surfaces use local metres so tile courses,
// water stains, railings and arch profiles agree at every viewing distance.
import * as T from 'three';
import {sheetMetal} from 'tide/vendor.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const H=Math.PI/2,V=(...a)=>new T.Vector3(...a);
const steel=0x6c6b62,orange=0xb65727,iron=0x283032,brass=0x9e6238,bone=0xccc4a5,dark=0x182228,blue=0x366a6c,rust=0x98432c;

function surface(w,h,draw){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  draw(cv.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}
function finish(r,tiles){
  return surface(512,512,(c,w,h)=>{
    c.fillStyle='#524e43';c.fillRect(0,0,w,h);
    const n=tiles?16:2,step=w/n;
    for(let x=0;x<w;x+=step)for(let y=0;y<h;y+=step){
      const color=tiles?173+Math.floor(r()*76):230;
      c.fillStyle='rgb('+color+','+color+','+(color-6)+')';
      c.fillRect(x,y,step-1,step-1);
      c.fillStyle='#e5e9df';c.fillRect(x,y,step-1,1);
      if(tiles&&r()<.055){
        c.fillStyle='#5e6054';c.beginPath();c.moveTo(x,y);
        c.lineTo(x+step*r(),y);c.lineTo(x+.3*step,y+.19*step);c.lineTo(x,y+.91*step);c.fill();
      }
    }
    for(let i=0;i<260;i++){
      const x=w*r(),y=h*r(),a=1+r()**3*52;
      const g=c.createRadialGradient(x,y,0,x,y,a);
      g.addColorStop(0,i%3?'#130d0949':'#4d2a0f48');g.addColorStop(1,'#30251400');
      c.fillStyle=g;c.fillRect(x-a,y-a,a*2,a*2);
    }
    for(let i=0;i<14500;i++){
      c.fillStyle=r()<.59?'#2517124d':'#ffffff50';
      c.fillRect(r()*w,r()*h,.4+1.8*r(),.6+r()**4*(tiles?4:24));
    }
    for(let i=0;i<11;i++){
      let x=w*r(),y=h*r();c.beginPath();c.moveTo(x,y);
      for(let j=0;j<9;j++){x+=r()*15-6;y+=r()*10;c.lineTo(x,y)}
      c.strokeStyle='#17161178';c.lineWidth=.45+r();c.stroke();
    }
  });
}
export function buildHall(scene,arena){
  const hall=arena.hall,depot=arena.id==='town',wharf=arena.id==='pier';
  let seed=421378;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const batches=new Map(),g=new T.Group();g.name=hall.name;g.position.set(hall.x,0,hall.z);scene.add(g);
  const plane=new T.PlaneGeometry(),cube=new T.BoxGeometry();
  const lining=depot?sheetMetal().clone():null;
  const linings=new T.MeshStandardMaterial({map:finish(r,true),vertexColors:true,roughness:.32,metalness:.12});
  const worn=finish(r,false);
  const body=new T.MeshStandardMaterial({map:worn,vertexColors:true,roughness:.82,metalness:.14});
  const lit=new T.MeshBasicMaterial({map:worn,side:T.DoubleSide,vertexColors:true});
  const glass=new T.MeshBasicMaterial({map:worn,vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.67});
  const beam=new T.MeshBasicMaterial({map:surface(256,128,(c,w,h)=>{
    const a=c.createLinearGradient(0,0,w,0);
    for(const [at,v] of [[0,0],[.1,.35],[.45,.86],[.91,.31],[1,0]])a.addColorStop(at,'rgba(255,223,161,'+v+')');
    c.fillStyle=a;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='destination-in';const b=c.createLinearGradient(0,0,0,h);
    b.addColorStop(0,'#fff9');b.addColorStop(1,'#fff0');c.fillStyle=b;c.fillRect(0,0,w,h);
  }),transparent:true,depthWrite:false,opacity:.22,blending:T.AdditiveBlending,vertexColors:true,side:T.DoubleSide});
  function add(geo,col,mat=body){
    const {position:p,normal:n,uv}=geo.attributes;
    const tint=new Float32Array(p.count*3),c=col.isColor?col:new T.Color(col);
    for(let i=0;i<p.count;i++){
      c.toArray(tint,i*3);
      if(mat===linings||mat===body||mat===lining){
        const size=mat===linings?3.2:mat===lining?2:4;
        const u=Math.abs(n.getX(i))>.66?p.getZ(i):p.getX(i);
        const v=Math.abs(n.getY(i))>.66?-p.getZ(i):p.getY(i);
        uv.setXY(i,u/size,v/size);
      }
    }
    geo.setAttribute('color',new T.BufferAttribute(tint,3));
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(geo);
  }
  const box=(x,y,z,w,h,d,col,mat=body,ry=0,rx=0,rz=0)=>add(cube.clone().scale(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z),col,mat);
  const panel=(x,y,z,w,h,c,mat,ry=0,rx=0)=>add(plane.clone().scale(w,h,1).rotateX(rx).rotateY(ry).translate(x,y,z),c,mat);
  function pipe(a,b,thick,col,mat=body,segments=8){
    const start=V(...a),end=V(...b),v=end.clone().sub(start);
    const shape=new T.CylinderGeometry(thick,thick,v.length(),segments);
    shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()));
    add(shape.translate(...start.lerp(end,.5).toArray()),col,mat);
  }
  const signs=[];
  function sign(name,w,h,x,y,z,angle=0,ink='#e0e2c8',back='#224240'){
    const skin=surface(768,128,(c,W,D)=>{
      c.fillStyle=back;c.fillRect(0,0,W,D);c.lineWidth=4;c.strokeStyle=ink;c.strokeRect(9,9,W-18,D-18);
      c.font='78px Anton,sans-serif';c.textAlign='center';c.fillStyle=ink;c.fillText(name,W/2,94,W-54);
      for(let i=0;i<1900;i++){
        c.fillStyle=r()>.5?'#100b0877':'#a6794555';c.fillRect(W*r(),D*r(),.6+3*r(),.7+14*r()**5);
      }
    });
    box(x,y,z,w+.09,h+.105,.089,brass,body,angle);
    const quad=new T.PlaneGeometry(w,h).rotateY(angle).translate(x+Math.sin(angle)*.055,y,z+Math.cos(angle)*.055);
    signs.push({label:skin.image,quad});skin.dispose();
  }

  if(!depot)for(const b of hall.pieces){
    const {localX:x,localZ:z,w,d,h,kind,bottom:y}=b;
    if(kind==='auction'){
      box(x,.52,z,w,.94,d,0x6a726b,linings);
      box(x,h-.06,z,w+.04,.12,d+.035,0x9ca397);
      for(const t of [-1,1])box(x,.46,z+t*d*.5,w,.61,.038,blue);
      for(let k=0;k<Math.floor(w);k++){
        const X=x+(k-(Math.floor(w)-1)*.5)*.89;
        for(const t of [-1,1]){
          box(X,h+.084,z+.32*t,.8,.17,.048,0xba5d23);
          box(X+t*.38,h+.084,z,.055,.17,.68,0xba5d23);
        }
        for(let i=0;i<5;i++)box(X+r()*.45-.21,h+.04,z+.48*r()-.24,.31,.061,.087,i%2?0x8fadaf:0x505b5b,body,r()*.89);
      }
    }else if(kind==='vat'){
      pipe([x,.03,z],[x,h,z],w*.5,blue);
      for(const f of [.23,.47,h-.32,h-.14])pipe([x,f,z],[x,f+.116,z],w*.515,iron);
      pipe([x,h,z],[x,5,z],.31,rust);
      pipe([x,5,z],[x,5,8.13],.31,rust);
      for(const t of [-1,1])pipe([x+t*.82,0,z+.92],[x+t*.82,2.42,z+.92],.064,brass);
    }else{
      const column=w<.97&&d<.97;
      const grille=kind==='grille';
      box(x,y+h*.5,z,w,h,d,grille?0x446569:iron,body);
      if(column){
        for(const t of [.27,h-.24])box(x,t,z,w+.142,.34,d+.142,t<1?dark:brass);
        box(x,h*.43,z,w+.12,.091,d+.12,brass);
      }else if(!y){
        box(x,h,z,w+.081,.09,d+.076,iron);
      }
      if(grille)for(let y=.3;y<h;y+=.25)box(x,y,z,w+.15,.087,d+.16,dark);
    }
  }
  if(depot){
    // Three bus lanes beneath a stripped sawtooth station canopy. Cool
    // daylight passes through the broken clerestory and warm tube fixtures.
    const paint=0x245452,cream=0xcabf99,yellow=0xe9a53b;
    const warm=new T.Color(0xffbf78).multiplyScalar(2.6);
    const patina=lining;
    const shutter=new T.MeshStandardMaterial({map:worn,vertexColors:true,metalness:.23,roughness:.49,emissive:0x0e0d0c});
    for(const b of hall.pieces){
      const {localX:x,localZ:z,w,d,h,kind,bottom:y}=b;
      if(kind==='post'||kind==='girder'){
        box(x,y+h*.5,z,w,h,d,paint);
        if(!y){
          box(x,.52,z,w+.13,1.02,d+.13,iron);
          for(let j=0;j<3;j++)box(x,.32+j*.17,z,w+.144,.093,d+.144,yellow,body,.03,0,.12);
          for(const k of [-1,1])pipe([x,3.12,z],[x+.87*k,4.27,z],.064,iron);
        }else{
          box(x,4.17,z,w+.086,.14,d+.086,iron);
          box(x,5.07,z,w+.082,.083,d+.092,brass);
        }
      }
      if(kind==='depotWall'){
        const side=Math.sign(x);
        box(x,2.45,z,w,4.91,d,0x96856b);
        box(x,1.02,z,w+.07,2.04,d,0x435354);
        box(x,2.03,z,w+.151,.09,d,cream);
        for(let i=-3;i<=3;i++)box(x,2.7,z+i*.955,.58,4.71,.058,iron);
        for(const k of [-1,1]){
          box(x+k*.217,3.41,z,.035,2.19,6.62,0x597372,shutter);
          for(const t of [2.34,3.48,4.52])box(x+k*.244,t,z,.072,.079,6.71,iron);
        }
        for(const k of [-1,1])pipe([x-side*.37,0,z+k*3.18],[x-side*.37,5.38,z+k*3.18],.09,brass);
      }
      if(kind==='bench'){
        const s=Math.sign(z);
        for(let i=0;i<5;i++){
          const X=x+(i-2)*.69;
          box(X,.474,z,.66,.091,.61,blue,shutter,0,.078*r());
          box(X,.742,z+s*.286,.64,.54,.085,i===3?0x856644:blue,shutter,-s*.13);
          box(X,.991,z+s*.32,.64,.052,.072,iron);
          pipe([X+.298,.447,z],[X+.298,.677,z],.018,iron);
          pipe([X+.298,.677,z+s*.26],[X+.298,.677,z-s*.139],.023,iron);
        }
        for(const k of [-1,1])box(x+k*1.186,.242,z,.08,.47,.38,iron);
        box(x,.34,z,w,.141,.151,iron);
        if(s>0){
          box(x-.56,.671,z-.05,.67,.31,.366,0x7d4736,body,0,.16);
          box(x-.56,.855,z-.05,.22,.05,.066,iron);
        }
      }
      if(kind==='luggage'){
        for(let j=0;j<3;j++){
          const X=x-.19+j*.176,Z=z-.3+j*.272;
          box(X,.394,Z,.52,.782,.283,[0x555140,0x97623c,0x3f656d][j],body,0,j*.21-.23);
          box(X,.822,Z,.205,.064,.076,iron);
          for(const k of [-1,1])box(X+k*.16,.396,Z,.043,.797,.306,brass,body,0,j*.21-.23);
        }
      }
      if(kind==='ticket'){
        box(x,.56,z,w,1.12,d,paint);
        box(x,2.859,z,w+.17,.261,d+.17,iron);
        box(x,1.79,z+ d*.44,w,1.83,.09,0xb9b293);
        box(x,1.088,z-.72,w+.14,.114,.41,brass);
        for(let i=-1;i<=1;i++){
          box(x+i*1.44,1.88,z-.68,.081,1.7,.098,iron);
          for(const k of [-1,1])box(x+i*1.44,1.88,z+.632*k,.092,1.7,.094,iron);
        }
        for(let i=-8;i<=8;i++)box(x+i*.162,2.004,z-.68,.025,1.37,.036,steel);
        sign('T I C K E T S',2.54,.422,x,2.805,z-.86,Math.PI);
      }
    }
    // Worn apron, ribbed drainage channels and split platform markings.
    box(0,.011,0,21.53,.023,17.71,0x766f62);
    for(const side of [-1,1]){
      for(const x of [-2.5,2.04]){
        box(x,.029,side*4.43,.105,.013,8.57,yellow);
        for(let i=0;i<15;i++)box(x+.153,.032,side*(.39+.557*i),.061,.019,.31,cream);
      }
      for(const z of [-8.1,8.1]){
        box(side*5.3,.029,z,10.6,.012,.27,iron);
        for(let i=0;i<42;i++)box(side*(.15+i*.25),.037,z,.065,.01,.254,steel);
      }
    }
    for(let j=-2;j<=2;j++){
      const z=j*4.39;
      box(0,5.1,z,21.96,.242,.22,iron);
      for(let i=0;i<3;i++){
        const x=-10.84+i*7.24;
        pipe([x,5.14,z],[x+6,6.71,z],.093,paint);
        pipe([x+6,6.71,z],[x+7.24,5.14,z],.102,iron);
        for(let k=0;k<5;k++){
          const X=x+k*1.18;
          pipe([X,5.12,z],[X+.59,5.31+.309*k,z],.045,brass);
          pipe([X+.59,5.31+.309*k,z],[X+1.18,5.12,z],.045,brass);
        }
        if(j!==2){
          box(x+2.99,5.967,z+2.2,6.24,.1,4.41,0xcdc4b3,patina,0,0,.256);
          if(r()>.44)box(x+6.61,5.925,z+2.2,2,.047,4.33,0x8db8b3,glass,0,0,-.908);
          if(i!==2&&j%2===0)panel(x+5.612,3.086,z+2.17,3.95,7.05,0xffd59d,beam,-H,-.598);
        }
      }
      if(j!==-2&&j!==2)for(const x of [-6.9,-.72,6.43]){
        const y=x<0&&j===1?4.14:4.65;
        for(const k of [-1,1])pipe([x+k*.834,5.01,z],[x+k*.834,y,z],.019,iron);
        box(x,y,z,2.18,.162,.379,iron);
        box(x,y-.094,z,2.07,.069,.244,warm,lit);
      }
    }
    sign('TICKETS   /   EXIT',4.27,.696,-6.89,4.592,-9.081,Math.PI);
    sign('TRANSIT   DEPOT',6.3,.832,-.29,4.614,-9.081,Math.PI,'#e4daba','#18453e');
    sign('EVACUATION    •    BAY    02',5.94,.764,6.35,4.592,-9.081,Math.PI,'#fff0ca','#923d1e');
    sign('LAST  FERRY   /   PIER 13',5.15,.816,0,4.61,8.515,Math.PI,'#fff0cb','#843a20');
    sign('EVACUATION    DEPOT',6.38,.787,0,4.603,9.076);
    sign('CITY    TRANSIT',4.68,.809,11.04,4.339,0,H);
    sign('BUS    TERMINAL',4.84,.799,-11.04,4.339,0,-H);
    // The final relief coach sits with a broken windshield in bay two.
    const x=4.46;
    box(x,1.49,0,2.41,2.65,11.55,0x182426);
    box(x,.947,0,2.658,.832,11.69,0xe7ddbb,patina);
    box(x,1.266,0,2.676,.311,11.68,cream,shutter);
    box(x,1.103,0,2.69,.235,11.685,0x984539,shutter);
    box(x,.825,0,2.69,.182,11.685,paint,shutter);
    box(x,2.959,0,2.639,.319,11.602,cream,shutter);
    box(x,3.142,0,2.55,.086,11.58,iron);
    box(x,3.199,.68,1.69,.203,3.97,0xe5e0cf,patina);
    for(let i=0;i<15;i++)box(x,3.302,-.87+i*.22,1.43,.035,.124,steel);
    for(const side of [-1,1]){
      const X=x+side*1.306;
      for(const Z of [-3.681,3.507]){
        const end=X+side*.082;
        pipe([X-side*.41,.516,Z],[end,.516,Z],.504,0x171816,body,24);
        pipe([end,.516,Z],[end+side*.022,.516,Z],.309,steel,body,18);
        pipe([end+side*.023,.516,Z],[end+side*.043,.516,Z],.221,iron,body,16);
        pipe([end+side*.044,.516,Z],[end+side*.068,.516,Z],.123,steel,body,16);
        for(let j=0;j<13;j++){
          const at=i=>[end-side*.027,.539+.527*Math.sin(i*Math.PI/13),Z+.527*Math.cos(i*Math.PI/13)];
          pipe(at(j),at(j+1),.042,iron);
        }
      }
      for(let i=0;i<9;i++){
        const z=-5.139+i*1.281;
        box(X,2.111,z,.016,1.206,1.179,i===3||i===5?0x243538:0x4c6669,shutter);
        box(X+side*.022,2.361,z,.043,.062,1.23,iron);
        box(X+side*.028,2.112,z-.62,.079,1.396,.065,steel);
        if(i===3||i===5)for(let j=0;j<9;j++){
          const a=j*2*Math.PI/9;
          const Y=2.101+(.19+.23*r())*Math.sin(a),Z=z+(.186+.24*r())*Math.cos(a);
          pipe([X+side*.013,2.101,z],[X+side*.014,Y,Z],.004,0x748b89);
          pipe([X+side*.014,Y,Z],[X+side*.014,Y+.074*r(),Z+.035-.123*r()],.003,0x788b88);
        }
        if(i%2)box(X+side*.026,1.554,z,.059,.171,1.042,0x283738);
        if(i!==1&&i!==7&&i!==2)box(X+side*.028,.588,z,.055,.222,.94,iron);
      }
      for(const z of [-5.515,5.515])box(X,2.204,z,.046,1.486,.251,cream);
      box(X+side*.022,2.83,-1.426,.059,.116,8.18,paint);
      box(X+side*.026,1.458,0,.059,.067,11.67,steel);
      box(x+side*.622,1.998,-5.79,1.183,1.159,.045,side===1?0x4a6161:0x354348,shutter);
      box(x+side*.59,1.931,5.79,1.11,1.056,.045,0x334547,shutter);
      box(x+side*1.229,1.987,-5.8,.089,1.459,.083,cream);
      pipe([x+side*.113,1.422,-5.838],[x+side*.973,1.727,-5.838],.02,iron);
      box(x+side*.976,.823,-5.85,.552,.267,.09,iron);
      box(x+side*.976,.843,-5.907,.398,.134,.028,side===1?warm:0x998d6e,lit);
      box(x+side*1.065,1.147,5.86,.194,.422,.044,0x8b2e19,lit);
      box(x+side*1.204,2.701,-5.642,.546,.048,.045,iron);
      box(x+side*1.451,2.493,-5.642,.119,.418,.193,steel);
      for(let j=0;j<4;j++)box(x+side*.628,2.973,-5.819+j*.021,.093,.103,.043,orange,lit);
    }
    for(let j=0;j<6;j++)box(x,.651+j*.073,-5.86,1.281,.039,.057,iron);
    box(x,.494,-5.858,2.695,.172,.098,steel);
    box(x,.494,5.858,2.695,.172,.098,steel);
    sign('13   •   HARBOUR',2.163,.345,x,2.775,-5.874,Math.PI,'#ffc965','#171612');
    sign('OUT   OF   SERVICE',2.14,.366,x,2.778,5.866,0,'#efd473','#171612');
    for(const side of [-1,1])sign('WATERFRONT   TRANSIT',3.403,.346,x+1.359*side,1.236,0,H*side,'#ffe6bb','#8b3e2f');
    for(let j=0;j<9;j++){
      const a=2*Math.PI*j/9;
      pipe([x-.629,2.046,-5.837],[x-.629+.456*Math.sin(a),2.046+.412*Math.cos(a),-5.837],.007,0x9aaab0);
    }
  }else{
    const width=wharf?18.53:17.5,h=wharf?5.69:6.13;
    for(const z of [-8,-4,0,4,8]){
      pipe([-width/2,h,z],[width/2,h,z],.135,iron);
      for(const s of [-1,1]){
        pipe([width/2*s,h-1.52,z],[s*width*.39,h,z],.079,rust);
        pipe([width/2*s,h,z],[0,h+1.53,z],.169,iron);
        for(let i=0;i<8;i++)pipe([s*i*1.1,h,z],[(i+.56)*s*1.1,h+1.53-i*.18,z],.062,brass);
      }
    }
    for(const side of [-1,1]){
      for(let i=0;i<11;i++){
        const X=(i+.5)*.846;
        if(i===2||i===3)continue;
        box(side*X,h+1.53-X*.167,0,.866,.095,16.12,wharf?0x486068:0x455658,body,0,0,-side*.162);
      }
      for(let i=0;i<5;i++){
        const z=i*4-8,x=side*3.3;
        pipe([x,h,z],[x,h-1.72,z],.024,iron);
        box(x,h-1.77,z,2.16,.15,.3,dark);
        box(x,h-1.856,z,2.11,.065,.23,new T.Color(wharf?0xbfeaff:0xff973d).multiplyScalar(3.5),lit);
      }
    }
    if(wharf){
      sign('Nº  3    /    F I S H    A U C T I O N',6.84,.91,0,5.07,8.18);
      sign('LOTS    06   –   19',3.94,.77,0,5.21,-7.9,0,'#f7e8d0','#9e3a24');
      for(let k=0;k<6;k++)for(const s of [-1,1]){
        const x=-9.07+.15*r(),z=s*(2.14+.84*k);
        box(x,4.07,z,.04,2.8+r(),.9,k%2?0x997953:0xc99958,body,0,.04*r(),r()*.22);
      }
    }else{
      sign('RAW   WATER    •    INTAKE   04',5.43,.82,0,5.63,8.48,0,'#ecd9b9','#88341d');
      for(let i=-1;i<=1;i++){
        const x=i*.81;
        pipe([x,4.86,-8.29],[x,4.86,8.29],.26,i?blue:rust);
        for(const z of [-6,-2,2,6])pipe([x,4.86,z],[x,4.86,z+.12],.32,iron);
      }
    }
  }
  for(let i=0;i<270;i++){
    const x=(r()-.5)*(hall.w-.37),z=(r()-.5)*(hall.d-.34);
    const s=.035+r()**3*.238;
    box(x,.036,z,s,.019+r()*.035,s*(.29+r()),[iron,brass,bone,blue,0x88816f][i%5],body,r()*6);
  }
  // A single, padded atlas keeps station signs to one draw even in the depot.
  const slot=144;
  const atlas=surface(768,slot*signs.length,(c,w)=>{
    signs.forEach(({label},i)=>{
      const y=i*slot;
      c.drawImage(label,0,0,w,1,0,y,w,8);
      c.drawImage(label,0,y+8);
      c.drawImage(label,0,127,w,1,0,y+136,w,8);
    });
  });
  const paint=new T.MeshLambertMaterial({map:atlas,emissive:0x161515,emissiveMap:atlas});
  signs.forEach(({quad},j)=>{
    const uv=quad.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,1-(j*slot+8+(1-uv.getY(i))*128)/atlas.image.height);
    add(quad,bone,paint);
  });
  for(const [m,shapes] of batches){
    const mesh=new T.Mesh(mergeGeometries(shapes),m);
    mesh.receiveShadow=true;mesh.castShadow=m===body||m===linings||m===lining;
    g.add(mesh);
    for(const part of shapes)part.dispose();
  }
}
