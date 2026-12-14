// Blackwater • the six alternators in the flooded powerhouse are still running.
import * as T from 'three';
import {basin} from 'tide/basin.js';
import {overOpening,entrances} from 'tide/terrain.js';
import {makeGround} from 'tide/yard.js';

export function buildBlackwater(scene){
  const PI=Math.PI,TAU=PI*2,{sin,cos,abs}=Math;
  const v=(...a)=>new T.Vector3(...a);
  const clamp=n=>Math.max(0,Math.min(n,1));
  let seed=43908;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const sky=new T.TextureLoader().load(window.art.sky);
  sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;
  scene.environment=sky;scene.environmentIntensity=.31;
  scene.background=new T.Color(0xffdda6);
  scene.fog=new T.FogExp2(0x8c877b,.0105);
  const hemi=new T.HemisphereLight(0xcdf0ff,0x736357,1.17);
  const sun=new T.DirectionalLight(0xffcb80,3.3);sun.position.set(-67.2,76.8,-41.6);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-75,right:75,bottom:-75,top:75,near:1,far:196});sun.shadow.normalBias=.022;sun.shadow.bias=-.0002;
  scene.add(hemi,sun);
  const reflect=makeGround(scene,sky,basin.blocks,'UNIT  01');

  function canvas(w,h,paint){
    const el=document.createElement('canvas');el.width=w;el.height=h;const ctx=el.getContext('2d');paint(ctx,w,h);
    const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    t.wrapS=t.wrapT=T.RepeatWrapping;return t
  }
  function patina(c,w,h){
    for(let size=8;size<=1024;size*=2){
      const tile=document.createElement('canvas');tile.width=tile.height=size;
      const ct=tile.getContext('2d'),d=ct.createImageData(size,size);
      for(let j=0;j<d.data.length;j+=4){
        d.data[j]=d.data[j+1]=d.data[j+2]=255*rnd();d.data[j+3]=255;
      }
      ct.putImageData(d,0,0);c.globalAlpha=.114;c.drawImage(tile,0,0,w,h);
    }
    c.globalAlpha=1;
    for(let i=0;i<1300;i++){
      const x=rnd()*w,y=rnd()*h,d=rnd()**3*h*.66+2;
      const g=c.createLinearGradient(x,y,x,y+d);
      g.addColorStop(0,pick(['#341b0a62','#00081932','#21191051','#f8eed036']));g.addColorStop(1,'#5d291600');
      c.fillStyle=g;c.fillRect(x,y,rnd()**3*8+.8,d)
    }
    for(let i=0;i<14000;i++){
      c.fillStyle=pick(['#ffeab44c','#110a0867','#52230a69','#1e191775']);
      c.fillRect(rnd()*w,rnd()*h,rnd()**4*11+.6,rnd()**6*12+.8)
    }
  }
  const wear=canvas(768,768,(c,w,h)=>{
    c.fillStyle='#f6f7f0';c.fillRect(0,0,w,h);patina(c,w,h);
  });
  const face=canvas(1024,2048,(c,w,h)=>{
    // One atlas contains all the plates and machine markings.
    for(let i=0;i<16;i++){
      const x=i%2*512,y=Math.floor(i/2)*256;
      c.save();c.translate(x,y);c.beginPath();c.rect(0,0,512,256);c.clip();
      c.fillStyle=i<6?'#132f36':i<9?'#b94815':i===13?'#d9a432':'#08202a';c.fillRect(0,0,512,256);
      c.lineWidth=5;c.strokeStyle='#dec89d';c.strokeRect(12,12,488,232);
      c.fillStyle='#f9e9c5';c.textAlign='center';
      if(i<6){
        c.font='184px Anton,sans-serif';c.fillText('0'+(i+1),132,204);
        c.font='53px Anton,sans-serif';c.fillText('UNIT',367,92);
        c.fillStyle='#e2a931';c.fillRect(265,110,190,6);
        c.font='bold 23px monospace';c.fillText('BK-W   10 KV',360,155);c.fillText('   60  HZ  ',360,190);
      }else if(i===10){
        c.fillStyle='#ffcb3c';
        for(let j=-256;j<660;j+=128){
          c.beginPath();c.moveTo(j,0);c.lineTo(j+72,0);c.lineTo(j+200,256);c.lineTo(j+128,256);c.fill();
        }
      }else if(i===11){
        c.fillStyle='#181e21';c.fillRect(0,0,512,256);
        for(let k=0;k<15;k++){c.fillStyle='#57605a';c.fillRect(0,k*17,512,5);c.fillStyle='#353e41';c.fillRect(0,k*17+5,512,6)}
      }else if(i===12){
        c.fillStyle='#17333d';c.fillRect(0,0,512,256);c.fillStyle='#afe8c8';c.font='bold 26px monospace';
        c.fillText('GOVERNOR   /   R.P.M.',256,48);
        for(let j=0;j<3;j++){
          c.beginPath();c.arc(100+156*j,161,56,0,TAU);c.fillStyle='#dfddc8';c.fill();
          c.beginPath();c.arc(100+156*j,161,44,PI,TAU);c.strokeStyle='#14212c';c.lineWidth=6;c.stroke();
          c.beginPath();c.moveTo(100+156*j,166);c.lineTo(100+156*j+90*rnd()-45,130);c.strokeStyle='#831403';c.lineWidth=5;c.stroke();
        }
      }else if(i===9){
        c.fillStyle='#dbcaa1';c.font='142px Anton,sans-serif';c.fillText('BLACKWATER',256,172,470);
        c.font='bold 23px monospace';c.fillText('H Y D R O E L E C T R I C',256,221,449)
      }else{
        const [a,b]=({6:['DANGER','HIGH VOLTAGE'],7:['KEEP OUT','AREA SEALED'],8:['CAUTION','ROTATING EQUIPMENT'],13:['80 T','OVERHEAD CRANE'],14:['PUMP BAY','SOUTH  /  02'],15:['ISOLATE','BEFORE SERVICING']})[i];
        c.font='127px Anton,sans-serif';c.fillText(a,256,153,449);
        c.font='bold 34px monospace';c.fillText(b,256,214,454);
      }
      for(let n=0;n<900;n++){c.fillStyle=pick(['#20170039','#211a1132','#f3dfad43']);c.fillRect(rnd()*512,rnd()*256,rnd()*5,rnd()*4)}
      c.restore()
    }
  });
  const glass=canvas(512,768,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#e9ece0');g.addColorStop(.46,'#f9dea4');g.addColorStop(1,'#cb824c');c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let j=0;j<12;j++)for(let i=0;i<8;i++){
      const x=i*64,y=j*64;
      c.fillStyle=pick(['#ede6cb42','#483a2f36','#553f311f','#f8f1e636','#c3996959']);c.fillRect(x,y,64,64);
      c.strokeStyle='#282825';c.lineWidth=3.6;c.strokeRect(x,y,64,64);
      if(rnd()<.067){
        c.fillStyle=pick(['#fffef0','#352c23','#443e30']);c.beginPath();c.moveTo(x+3,y+3);c.lineTo(x+60,y+3);c.lineTo(x+46,y+29);c.lineTo(x+31,y+20);c.lineTo(x+27,y+44);c.lineTo(x+12,y+36);c.lineTo(x+3,y+58);c.closePath();c.fill()
      }
    }
    for(let i=0;i<2100;i++){
      c.fillStyle=pick(['#5442233e','#6b492564','#f6eec638']);
      c.fillRect(rnd()*w,rnd()*h,rnd()**4*13+.6,rnd()**5*141+.5)
    }
  });
  const radial=canvas(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    for(const [r,a] of [[0,1],[.15,.55],[.33,.22],[.65,.06],[1,0]])g.addColorStop(r,'rgba(255,255,255,'+a+')');
    c.fillStyle=g;c.fillRect(0,0,w,h)
  });
  const mats={
    steel:new T.MeshStandardMaterial({map:wear,vertexColors:true,roughness:.59,metalness:.35}),
    stone:new T.MeshStandardMaterial({map:wear,vertexColors:true,roughness:.87,metalness:.05}),
    panel:new T.MeshStandardMaterial({map:face,vertexColors:true,roughness:.55,metalness:.18}),
    lit:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    window:new T.MeshBasicMaterial({map:glass,vertexColors:true}),
    soft:new T.MeshBasicMaterial({vertexColors:true,map:radial,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false}),
  };

  // Batch static meshes per corridor. UVs on steel are projected in metres.
  const cube=new T.BoxGeometry(),flat=new T.PlaneGeometry(),shaft=new T.CylinderGeometry(1,1,1,12),drum=new T.CylinderGeometry(1,1,1,40);
  let batches={};
  const anchor=new T.Matrix4(),matrix=new T.Matrix4(),normal=new T.Matrix3(),rot=new T.Quaternion(),vec=v(),norm=v(),scl=v(),axis=v(0,1,0),color=new T.Color();
  function place(x=0,z=0,angle=0,y=0){anchor.makeRotationY(angle).setPosition(x,y,z)}
  function put(geo,mat,tint,row=-1){
    const b=batches[mat]??={position:[],normal:[],uv:[],color:[],indices:[]};
    const a=geo.attributes,base=b.position.length/3;
    matrix.premultiply(anchor);normal.getNormalMatrix(matrix);color.set(tint);
    for(let n=0;n<a.position.count;n++){
      vec.fromBufferAttribute(a.position,n).applyMatrix4(matrix);norm.fromBufferAttribute(a.normal,n).applyNormalMatrix(normal);
      const x=vec.x,y=vec.y,z=vec.z;
      b.position.push(x,y,z);b.normal.push(norm.x,norm.y,norm.z);
      const shade=mat==='steel'||mat==='stone'?(.59+.41*clamp(y/.93))*(.95+.05*norm.y)*1.54:1;
      b.color.push(color.r*shade,color.g*shade,color.b*shade);
      const u=a.uv.getX(n),t=a.uv.getY(n);
      if(row>=0)b.uv.push(((row%2)+.008+u*.984)/2,1-(Math.floor(row/2)+.989-t*.978)/8);
      else if(mat==='window'||mat==='soft')b.uv.push(u,t);
      else if(abs(norm.y)>.71)b.uv.push(.24*x,.24*z);
      else b.uv.push(.24*(x*norm.z-z*norm.x),.24*y);
    }
    for(const i of geo.index.array)b.indices.push(base+i)
  }
  function commit(name,shadow=true){
    for(const [mat,b] of Object.entries(batches)){
      const geo=new T.BufferGeometry();
      for(const [key,size] of [['position',3],['normal',3],['uv',2],['color',3]])geo.setAttribute(key,new T.Float32BufferAttribute(b[key],size));
      geo.setIndex(b.indices);
      const mesh=new T.Mesh(geo,mats[mat]);mesh.name='Blackwater / '+name+' / '+mat;
      mesh.castShadow=shadow&&(mat==='steel'||mat==='stone');
      mesh.receiveShadow=mat==='steel'||mat==='stone'||mat==='panel';
      scene.add(mesh)
    }
    batches={}
  }
  function box(x,y,z,w,h,d,c,m='steel'){
    matrix.makeScale(w,h,d).setPosition(x,y,z);put(cube,m,c)
  }
  function cylinder(x,y,z,r,h,c,m='steel',high=false){
    matrix.makeScale(r,h,r).setPosition(x,y,z);put(high?drum:shaft,m,c)
  }
  function beam(from,to,w,c,d=w,m='steel',geo=cube){
    const vec=v(...to).sub(v(...from)),len=vec.length();
    if(len<.00001)return;
    rot.setFromUnitVectors(axis,vec.divideScalar(len));
    matrix.compose(v(...from).lerp(v(...to),.5),rot,scl.set(w,len,d));
    put(geo,m,c)
  }
  function pipe(a,b,r,c){beam(a,b,r,c,r,'steel',shaft)}
  function cord(a,b,dip,r=.037){
    let p=a;for(let i=1;i<12;i++){const t=i/11,n=v(...a).lerp(v(...b),t);n.y-=4*t*(1-t)*dip;beam(p,n.toArray(),r,0x101419);p=n.toArray()}
  }
  function plate(x,y,z,w,h,row,tint=0xffffff,m='panel',angle=0){
    matrix.makeRotationY(angle).scale(scl.set(w,h,1)).setPosition(x,y,z);put(flat,m,tint,row)
  }
  const shine=(c,f)=>new T.Color(c).multiplyScalar(f);
  const iron=0x3f4a50,black=0x16212a,gold=0xc1984b,brass=0xac7646,alum=0x9daca4,stone=0x77726a,teal=0x3a5a60,burgundy=0x7a483a;
  function lamp(x,y,z,w,tint,h=.14){
    box(x,y,z,w+.11,h+.13,.17,black);
    box(x,y,z+.1,w,h,.045,shine(tint,1.63),'lit');
    plate(x,y,z+.16,w*3.3,2.36,-1,shine(tint,.55),'soft');
  }
  function rail(x,y,z,len){
    for(let i=0;i<=Math.ceil(len/2);i++)box(x-len/2+len*i/Math.ceil(len/2),y+.5,z,.056,1,.056,gold);
    for(const j of [.49,1])box(x,y+j,z,len,.055,.057,gold);
  }
  function turbine(b){
    const {x,z,skin}=b,paint=skin%2?teal:burgundy;
    place(x,z);
    box(0,.42,0,7.3,.84,7.3,stone,'stone');
    box(0,.93,0,7.13,.21,7.13,black);
    box(0,1.065,0,7.26,.082,7.26,alum);
    for(const [y,r,h,c,m] of [[1.25,3.48,.31,black],[1.5,3.34,.19,gold],[2.81,3.19,2.54,paint],[1.79,3.3,.12,iron],[3.91,3.3,.17,black],[4.12,3.42,.22,paint],[4.4,3.18,.44,iron],[4.68,3.31,.13,black],[4.84,3.23,.18,gold],[5,2.65,.17,paint],[5.2,1.78,.44,iron],[5.45,1.37,.08,black]]){
      cylinder(0,y,0,r,h,c,m,true)
    }
    for(let n=0;n<36;n++){
      const a=TAU*n/36;
      if(n%9===0)continue;
      const u=sin(a),t=cos(a);
      box(3.23*u,2.84,3.23*t,.13,2.17,.13,paint);
      cylinder(3.27*u,4.26,3.27*t,.068,.1,alum);
      box(3.14*u,4.42,3.14*t,.16,.41,.16,black)
    }
    for(let side=0;side<4;side++){
      place(x,z,PI/2*side);
      box(0,2.74,3.23,2.22,1.39,.18,black);
      plate(0,2.75,3.34,2.14,1.19,skin-1,shine(0xffffff,1.16));
      lamp(0,3.54,3.34,1.79,0xffcc77,.1);
      for(const i of [-1,1]){
        plate(i*2.63,.58,3.657,1.6,.32,10);
        pipe([i*1.03,1.13,3.34],[i*1.03,2.25,3.34],.085,brass);
        for(const j of [1.26,2.1])cylinder(i*1.03,j,3.34,.14,.066,black);
        box(i*3.33,1.63,3.33,.076,1.08,.076,gold);
        for(const j of [1.58,2.15])box(i*2.44,j,3.33,1.82,.062,.062,gold)
      }
      if(side%2===0){
        box(-2.71,1.58,3.34,.92,.86,.42,iron);
        plate(-2.71,1.69,3.565,.76,.44,12,shine(0xffffff,1.42));lamp(-2.71,1.34,3.53,.42,0x62eace,.068);
      }
    }
    place(x,z);
    // The rotor's stationary top casing connects to heavy overhead penstocks.
    cylinder(0,6.83,0,.8,2.74,paint);
    for(const y of [5.7,7.1,8.1])cylinder(0,y,0,.97,.21,black);
    const side=Math.sign(x);
    pipe([0,8.28,0],[side*21.7,8.28,0],.82,paint);
    for(let j=0;j<6;j++)pipe([j*4*side,8.28,0],[(j*4+.18)*side,8.28,0],.942,iron);
    for(const i of [-1,1])pipe([i*.98,5.1,.2],[i*.98,7.8,.2],.11,brass)
  }
  for(let side of [-1,1]){
    for(const b of basin.blocks.filter(o=>!o.outer&&o.kind==='turbine'&&Math.sign(o.x)===side))turbine(b);
    commit('Rotor bank '+side)
  }
  for(const b of basin.blocks){
    if(b.outer)continue;
    const {x,z,kind,skin}=b;
    place(x,z,skin*PI/2);
    if(kind==='buttress'){
      box(0,1.1,0,2.1,2.2,2.1,stone,'stone');
      box(0,2.33,0,2.05,.31,2.05,gold);
      box(0,8.12,0,1.21,11.5,1.21,iron);
      for(let i of [-1,1]){
        box(0,8.19,i*.69,1.71,11.5,.21,teal);
        beam([0,10,i*.6],[0,13.35,i*3.8],.34,iron,.35);
        plate(0,1.43,i*1.055,1.72,.89,6,0xffffff,'panel',i>0?0:PI);
      }
      for(const y of [2.79,8.99,13.48])box(0,y,0,1.74,.38,1.74,iron);
    }
    if(kind==='switchgear'){
      box(0,.14,0,4.5,.28,1.5,black);
      box(0,1.31,0,4.42,2.16,1.38,iron);
      box(0,2.35,0,4.5,.14,1.5,black);
      for(const a of [0,PI]){
        place(x,z,a+skin*PI/2);
        for(const i of [-1,0,1]){
          box(i*1.45,1.34,.705,1.399,1.92,.059,teal);
          plate(i*1.45,1.87,.74,1.13,.52,i===0?6:12,shine(0xffffff,1.43));
          plate(i*1.45,.63,.744,1.13,.3,11);
          box(i*1.45+.48,1.23,.776,.051,.38,.07,alum);
          for(const j of [-1,0,1])box(i*1.45-.29+j*.13,1.25,.755,.081,.086,.026,j>0?0xff6527:j===0?0xfece74:0x55f7bc,'lit')
        }
        lamp(0,2.37,.715,1.48,0x97ffe6,.064)
      }
    }
    if(kind==='condenser'){
      place(x,z);
      box(0,.32,0,3.6,.64,6,stone,'stone');
      box(0,.74,0,3.42,.2,5.9,black);
      for(const k of [-1,1]){
        pipe([0,1.95,k*.1],[0,1.95,k*2.85],1.25,skin?teal:burgundy);
        for(const a of [.17,1.5,2.73])pipe([0,1.95,k*a],[0,1.95,k*(a+.11)],1.38,black);
        const yaw=PI/2*k;
        plate(k*1.27,1.95,0,2.2,.92,8,0xffffff,'panel',yaw);
        box(k*1.47,.94,0,.13,.31,5.64,gold);
        pipe([k*.71,2.98,-2.78],[k*.71,2.98,2.78],.13,alum)
      }
      for(const k of [-1,1])for(const i of [-1,1])box(i*.95,1.05,k*2,.24,1.3,.33,black)
    }
    if(kind==='pump'){
      box(0,.13,0,3,.26,1.55,stone,'stone');
      pipe([-1.22,.77,0],[1.22,.77,0],.44,brass);
      for(const i of [-1,1]){
        for(const k of [.73,1.23])pipe([k*i,.77,0],[(k+.14)*i,.77,0],.56,iron);
        box(i*1.26,.42,0,.16,.48,1.16,iron);
        plate(.04,.73,i*.453,1.12,.33,10,0xffffff,'panel',i===1?0:PI)
      }
      cylinder(0,1.22,0,.33,.15,burgundy)
    }
  }
  commit('Control bays');

  // High windows stand on a masonry sill. A clock is set into the end wall.
  const secondHands=[];
  function wall(i){
    const inward=[[0,-52.75,0],[52.75,0,-PI/2],[0,52.75,PI],[-52.75,0,PI/2]];
    place(...inward[i]);
    // Fit the mullions to the entrances. The cross-wall and end-wall
    // service tunnels have slightly different spacing.
    const gates=entrances(i),offset=gates[2];
    function column(n){
      return abs(n)<=3?n*offset/3:Math.sign(n)*(offset+(abs(n)-3)*(52.75-offset)/3.5);
    }
    function sill(left,right){
      const x=(left+right)/2,w=right-left;
      box(x,2.8,0,w,5.6,.75,0x756856,'stone');
      box(x,1.33,.45,w,2.36,.21,0x3c5a5e,'stone');
      box(x,.16,.58,w,.32,.12,black);
      box(x,2.54,.51,w,.21,.28,black);
    }
    let start=-52.75;
    for(const x of gates){
      sill(start,x-2.6);
      start=x+2.6;
      box(x,4.62,-2.19,5.61,1.96,5.5,0x39464a,'stone');
      box(x,1.9,-4.9,5.6,4,.14,0x070b0e);
      box(x,-.12,-2.35,5.6,.22,5.15,iron);
      box(x,4.59,.57,5.65,1.8,.21,black);
      plate(x,4.27,.69,2.16,.86,7,shine(0xffffff,1.32));
      lamp(x,4.99,.66,1.62,x===0?0xff4b22:0xffb860);
      lamp(x,3.45,-2.31,1.08,0xf3632c);
      for(const k of [-1,1]){
        box(x+k*2.65,1.86,-2.12,.54,3.8,5.51,iron);
        plate(x+k*2.56,1.81,.656,.25,3.54,10);
        for(const z of [-1,-2.4,-3.8])box(x+k*2.34,1.81,z,.12,3.63,.22,black);
      }
    }
    sill(start,52.75);
    box(0,5.42,.51,105.5,.21,.28,black);
    for(let n=-6;n<=6;n++){
      const l=column(n-.5),r=column(n+.5),x=(l+r)/2,w=(r-l)/2;
      if(n!==0||i%2){
        for(const side of [-1,1]){
          const q=x+side*w/2;
          plate(q,10.18,.21,w,9.3,-1,shine(i===1?0xe3f1ff:0xffe4bd,i===1?1.45:2.83),'window');
          for(let k=-1;k<2;k++)box(q,10.18+2.31*k,.29,w,.113,.16,black)
        }
        box(x,10.18,.32,.175,9.3,.31,iron)
      }
      if(n!==0&&abs(n)!==3){
        for(let j=0;j<3;j++)pipe([l+.2,3.21+j*.39,.65],[r-.2,3.21+j*.39,.65],.15,j===1?brass:iron);
        for(const t of [-1,1])box(x+(w-.45)*t,3.65,.64,.13,1.6,.22,black)
      }
    }
    for(let n=-6.5;n<=6.5;n+=1){
      const x=column(n);
      box(x,7.72,.09,.57,15.44,.68,stone,'stone');
      box(x,8,.45,.34,15.42,.24,black);
      for(const y of [2.8,5.6,11,14.5])box(x,y,.36,.95,.38,.52,iron);
      if(abs(n)<6)lamp(x,3.8,.68,.41,0xffcc82)
    }
    box(0,15.09,0,106,.59,1.2,iron);
    if(i%2===0){
      box(0,17.36,.03,106,4.22,.66,0x696058,'stone');
      box(0,10.14,-.01,8.76,9.46,.4,0x6d5f50,'stone');
      const dial=canvas(512,512,(c,w,h)=>{
        c.translate(256,256);
        c.fillStyle='#fff3d4';c.beginPath();c.arc(0,0,250,0,TAU);c.fill();
        c.strokeStyle='#443929';c.lineWidth=9;
        for(const r of [200,235,246]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
        for(let j=0;j<60;j++){
          c.rotate(TAU/60);c.fillStyle='#493621';c.fillRect(-2,209,4,25);
          if(j%5===4)c.fillRect(-7,152,14,43)
        }
        c.fillStyle='#2b2b23';c.rotate(2.57);c.fillRect(-9,-190,18,222);c.rotate(-1.74);c.fillRect(-12,-132,24,164);
        c.beginPath();c.arc(0,0,22,0,TAU);c.fill()
      });
      const clock=new T.Mesh(flat.clone(),new T.MeshBasicMaterial({map:dial,transparent:true,alphaTest:.38,color:shine(0xffbf6e,2.88)}));
      clock.position.set(0,10.56,.39).applyMatrix4(anchor);clock.rotation.y=inward[i][2];clock.scale.setScalar(7.9);scene.add(clock);
      const hand=new T.Mesh(new T.BoxGeometry(.09,3.99,.03).translate(0,1.29,0),new T.MeshBasicMaterial({color:0xad2b14}));
      const pivot=new T.Group();pivot.position.set(0,10.56,.46).applyMatrix4(anchor);pivot.rotation.y=inward[i][2];
      pivot.add(hand);scene.add(pivot);secondHands.push(hand);
      plate(0,10.56,.49,13,13,-1,shine(0xffa745,.37),'soft')
    }
    // Interior service catwalk.
    box(0,5.51,1.02,106,.2,1.8,iron);
    rail(0,5.6,1.86,105);
    for(let j=-7;j<=7;j++){
      const x=j*6.8;
      beam([x,4.2,.54],[x,5.45,1.84],.15,black)
    }
    commit('Facade '+i,false)
  }
  for(let i=0;i<4;i++)wall(i);

  // Riveted roof lattice and overhead crane bridge.
  place();
  for(const z of [-51,-44,-37,-30,-23,-16,-9,0,9,16,23,30,37,44,51]){
    box(0,13.55,z,105,.33,.55,iron);
    for(const i of [-1,1]){
      beam([52.5*i,14.49,z],[0,18.86,z],.48,black);
      for(let j=0;j<17;j++){
        const x=j*3;
        beam([x*i,13.62,z],[(x+1.5)*i,18.81-.083*(x+1.5),z],.156,iron);
        beam([(x+1.5)*i,18.81-.083*(x+1.5),z],[(x+3)*i,13.62,z],.156,iron)
      }

    }
  }
  for(const s of [-1,1]){
    box(19*s,13.94,0,.48,.66,105,black);
    for(let i=0;i<15;i++){
      const x=s*(1.95+i*3.45),y=18.94-.083*abs(x);
      box(x,y,0,.28,.4,106,iron);
      if(i!==1&&i!==2&&i!==6&&i!==10&&i!==13){
        const center=x+s*1.72;
        matrix.makeRotationZ(-s*.083).scale(scl.set(3.55,.18,106)).setPosition(center,y-.143,0);
        put(cube,'stone',0x424444)
      }else for(let j=-6;j<=6;j++){
        matrix.makeRotationZ(-s*.083).multiply(new T.Matrix4().makeRotationX(PI/2)).scale(scl.set(3.5,8.13,1)).setPosition(x+s*1.72,y-.143,j*8.13);
        put(flat,'window',shine(0xffedce,2.23));
      }
    }
  }
  box(0,18.91,0,4,.21,106,iron);
  for(const side of [-1,1]){
    place(0,-13*side,side===1?0:PI);
    box(0,10.97,0,38.4,1.34,1.5,gold);
    for(const y of [10.27,11.7])box(0,y,0,39,.15,1.81,black);
    for(let n=-9;n<=9;n++)box(n*2,10.96,.77,.12,1.33,.21,brass);
    rail(0,11.81,.81,38.3);
    plate(0,10.97,.91,9.84,1.43,side===1?9:14,shine(0xffffff,1.72));
    for(const i of [-1,1]){
      plate(14.5*i,10.97,.91,3.61,1.19,10);
      lamp(i*6,10.25,.94,1.47,0xffcb6e);
      lamp(i*17,10.25,.94,1.39,0xff633a);
      cord([i*6,10.1,.88],[i*18,10.1,.88],1.44);
      cord([i*7,10.1,1],[i*18,10.1,1],1.75)
    }
    box(-12,8.92,0,2.45,2.51,2.29,iron);
    plate(-12,8.81,1.16,2.13,1.19,13);
    for(let j=-1;j<=1;j+=2)pipe([2.81+j*.42,10,0],[2.81+j*.07,7,0],.04,black);
    box(2.81,6.85,0,.73,.92,.66,gold);
    plate(2.81,6.82,.34,.69,.86,10)
  }
  place();
  for(const x of [-17.7,17.7])for(const y of [7.48,8.17,8.87]){
    pipe([x,y,-30],[x,y,30],.27,y===8.17?brass:teal);
    for(let k=-26;k<30;k+=7)pipe([x,y,k],[x,y,k+.13],.34,black)
  }
  for(const z of [-43,-32,-22.5,-9.8,4.5,21,32,43]){
    for(const x of [-3.25,3.25]){
      const y=8+rnd()*1.45;
      pipe([x,y,z],[x,14.5,z],.036,iron);
      cylinder(x,y,z,.68,.37,black);
      cylinder(x,y-.2,z,.65,.15,shine(0xffd074,2.4),'lit');
      plate(x,y-.24,z+.51,3.33,2.42,-1,shine(0xffac41,.55),'soft')
    }
  }
  commit('Roof');
  for(let i=0;i<940;i++){
    const x=rnd()*102-51,z=rnd()*102-51;
    if(overOpening(x,z))continue;
    if(i<410)box(x,.024,z,.05+rnd()*.17,.04,.05+rnd()*.16,pick([black,brass,iron,stone]));
    else if(i<650)box(x,.02,z,rnd()*.22+.13,.016,rnd()*.23+.19,0xc4bfad);
    else box(x,.019,z,.09,.02,.076,alum)
  }
  for(const x of [-3.5,3.5]){
    box(x,.022,0,.3,.017,60,black);
    for(let j=-29.88;j<30;j+=.19)box(x,.036,j,.29,.022,.073,iron);
    for(const s of [-1,1])box(x+.18*s,.035,0,.06,.023,60,alum);
  }
  commit('Sump drains',false);
  for(const [x,y,z,c,f] of [[-6,2.9,4.38,0x9ecedb,12],[9,2.3,4.45,0xff9e65,16],[-6,2.9,-12.6,0xfeb456,21],[7,2.4,-12.6,0x74e5ff,18],[0,5,-27,0xff6542,34],[0,5,27,0xff7848,29]]){
    const lamp=new T.PointLight(c,f,10,1.78);lamp.position.set(x,y,z);scene.add(lamp)
  }
  // Grazing layers of sunlight in suspended mist.
  const rays=canvas(512,512,(c,w,h)=>{
    for(let i=0;i<w;i++){
      const q=i/w;
      const fade=Math.sin(PI*q)**1.45;
      const g=c.createLinearGradient(0,0,0,h);
      const alpha=fade*(.57+.2*Math.sin(i*.04)+.065*Math.sin(i*.32)+.19*rnd());
      g.addColorStop(0,'rgba(255,235,192,'+alpha*.76+')');g.addColorStop(.63,'rgba(255,216,154,'+alpha*.65+')');g.addColorStop(1,'rgba(255,214,140,0)');
      c.fillStyle=g;c.fillRect(i,0,1,h)
    }
  });
  const stripes=new T.MeshBasicMaterial({map:rays,color:0xffdd9b,transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  const rayVertices=[],rayUV=[],rayIndex=[];
  for(const [x,z,w] of [[-6,-22,7.5],[-9,-7,8],[-10,-5,4],[-20,2,9],[-7,11,9],[-23,15,8],[4,-16,5],[7,6,6],[-38,-42,8],[-37,11,6],[-23,31,9],[23,27,5],[23,-39,6],[5,38,5]]){
    const p=flat.attributes.position,base=rayVertices.length/3;
    for(let j=0;j<p.count;j++){
      const u=p.getX(j),a=.5-p.getY(j);
      rayVertices.push(x+u*w*(1+a*.56)+15*a,18.4-19*a,z+10*a-u*.8);rayUV.push(u+.5,1-a)
    }
    for(const index of flat.index.array)rayIndex.push(base+index)
  }
  const mist=new T.BufferGeometry();
  mist.setAttribute('position',new T.Float32BufferAttribute(rayVertices,3));mist.setAttribute('uv',new T.Float32BufferAttribute(rayUV,2));mist.setIndex(rayIndex);
  scene.add(new T.Mesh(mist,stripes));
  const flecks=new Float32Array(3300*3);
  for(let i=0;i<flecks.length;i+=3){flecks[i]=rnd()*102-51;flecks[i+1]=rnd()*12;flecks[i+2]=rnd()*102-51}
  const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(flecks,3));
  const dust=new T.Points(dustGeo,new T.PointsMaterial({size:.035,color:0xffdb85,map:radial,depthWrite:false,transparent:true,opacity:.75,blending:T.AdditiveBlending}));scene.add(dust);
  return {reflect,update(t,dt,mode){
    const seconds=Math.floor(t)+Math.min(1,(t%1)*8);
    for(const hand of secondHands)hand.rotation.z=-TAU*(seconds+33)/60;
    dust.visible=mode>0;dust.position.set(sin(t*.14)*.73,cos(t*.24)*.48,sin(t*.17)*.86);
    stripes.opacity=.305+.013*sin(.5*t);
  }}
}
