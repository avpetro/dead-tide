// Walk-up mobile supply stations. Local +Z points toward the street. The
// counter, its stock and the moving shopkeeper are batched separately.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {storeFor} from 'tide/stores.js';
const H=Math.PI*.5, V=(...a)=>new T.Vector3(...a);
const charcoal=0x202425,steel=0x615e56,ivory=0xd5cbb2,wood=0x986344,orange=0xda723a,coal=0x111415;
const uniform=[0x565c45,0x404f59,0x83644d,0x4d5d51,0x643e39,0x4b5048,0x993c26,0x315440,0x246084,0x564337,0x462e32];
const paint=[0x326860,0x8a402b,0x354954,0x435f54,0x674131,0x2c564c,0xb04126,0x1c6852,0x28657b,0xac4e28,0x743343];
let finish,skull;
export function sheetMetal(){
  if(!finish){
    const loader=new T.TextureLoader();
    const texture=file=>{
      const t=loader.load(window.art[file]);
      t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
      return t;
    };
    const map=texture('patina');map.colorSpace=T.SRGBColorSpace;
    finish=new T.MeshStandardMaterial({map,normalMap:texture('patinaN'),normalScale:new T.Vector2(.52,.52),
      roughness:.7,metalness:.26,vertexColors:true});
  }
  return finish;
}
function panels(site,index,rand){
  const sheet=document.createElement('canvas');sheet.width=1024;sheet.height=512;
  const c=sheet.getContext('2d');
  const teal=index<3?'#146556':['#204237','#51281f','#1a3e35','#713721','#184c32','#154a64','#72311f','#542838'][index-3],paper='#eadbb9',ink='#171f20';
  function board(y,h,base,ink,label,size,width=954){
    c.fillStyle=base;c.fillRect(0,y,1024,h);
    c.lineWidth=3;c.strokeStyle=ink;c.strokeRect(15,y+11,994,h-22);
    c.font=size+'px Anton,sans-serif';c.fillStyle=ink;c.textAlign='center';
    c.fillText(label,512,y+h*.5+.437*size,width);
  }
  board(0,216,teal,paper,'S U P P L I E S',154,722);
  for(const x of [88,936]){c.fillRect(x-14,68,28,81);c.fillRect(x-41,94,82,28)}
  board(216,136,ink,paper,['CIVIL DEFENCE  /  OLD TOWN','HARBOUR RELIEF  /  13','BLACKWATER  /  OPERATIONS','ASHFIELD  /  EVACUATION','VESPER  /  CONCIERGE','BLACKPINE  /  GARRISON','EVERGREEN  /  SKI PATROL','EDEN  /  GARDEN SUPPLY','BLUE HOUR  /  REEF RESCUE','RED MESA  /  FIELD STORES','SAINT ORISON  /  INFIRMARY'][index],86);
  board(352,160,paper,ink,site.name.toUpperCase()+'   /   TRADE',111);
  for(let i=0;i<10500;i++){
    c.fillStyle=rand()>.5?'#eac5894a':'#170f094e';c.fillRect(rand()*1024,rand()*512,rand()*3,1+rand()**6*26);
  }
  const map=new T.CanvasTexture(sheet);map.anisotropy=4;map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,vertexColors:true});
}
function kit(group){
  const pieces=new Map();
  function add(geo,mat,col){
    const p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;
    const tint=new Float32Array(p.count*3),c=col.isColor?col:new T.Color(col);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(mat===finish){
        uv.setXY(i,(Math.abs(n.getX(i))>.62?z:x)*.49,(Math.abs(n.getY(i))>.62?z:y)*.49);
      }
      c.toArray(tint,i*3);
    }
    geo.setAttribute('color',new T.BufferAttribute(tint,3));
    if(!pieces.has(mat))pieces.set(mat,[]);
    pieces.get(mat).push(geo);
  }
  function box(m,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    add(new T.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),m,c)
  }
  function round(m,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    add(new T.SphereGeometry(1,12,9).scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),m,c)
  }
  function line(m,c,a,b,r,r2=r,n=9){
    const from=V(...a),to=V(...b),v=to.clone().sub(from);
    const g=new T.CylinderGeometry(r2,r,v.length(),n);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()));
    add(g.translate(...from.lerp(to,.5).toArray()),m,c)
  }
  function batch(){
    for(const [mat,list] of pieces){
      const m=new T.Mesh(mergeGeometries(list),mat);
      m.receiveShadow=mat===finish;m.castShadow=mat===finish;group.add(m);
      list.forEach(g=>g.dispose());
    }
    pieces.clear()
  }
  return {batch,add,box,line,round}
}
function surface(lift){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:.06,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.fill={value:lift};s.uniforms.fabric={value:sheetMetal().map};
    s.vertexShader='varying vec3 workshop;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nworkshop=position;');
    s.fragmentShader='varying vec3 workshop;uniform float fill;uniform sampler2D fabric;\n'+s.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      vec3 grain=fract(floor(workshop*vec3(178.,203.,149.))*.1031);
      grain+=dot(grain,grain.zyx+31.32);
      float wear=fract((grain.x+grain.y)*grain.z)-.5;
      float near=1.-smoothstep(2.,6.,length(vViewPosition));
      float scatter=.55+.45*max(0.,dot(normal,normalize(vec3(.39,.61,.69))));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.87,.71)*scatter*fill;
      vec2 weave=workshop.xy*vec2(.87,.61)+workshop.z*vec2(.64,.51);
      vec3 weather=texture2D(fabric,weave).rgb;
      float patina=mix(.34,.14,smoothstep(.4,1.,fill));
      float surface=mix(1.,clamp(.29+3.8*weather.g,.26,1.45),patina);
      reflectedLight.indirectDiffuse*=surface*(1.+.21*wear*near);
      reflectedLight.directDiffuse*=surface*(1.+.18*wear*near);
    `);
  };
  return mat;
}
// Reuse the bundled CC0 scanned head with healthy skin tones, brow shading
// and stubble. A procedural face is immediately visible while it resolves.
function faceGeometry(){
  return skull??=fetch(window.art.head).then(r=>r.arrayBuffer()).then(buf=>{
    const n=new DataView(buf).getUint32(0,true);
    if(n!==4238)throw Error('Unknown head mesh');
    return {p:new Int16Array(buf,4,n*3),i:new Uint16Array(buf,4+n*6)}
  });
}
function sculpt(data,skin,beard){
  const geom=new T.BufferGeometry(),p=new Float32Array(data.p.length),rgb=new Float32Array(p.length);
  const flesh=new T.Color(skin),shade=new T.Color(0x372522),brow=new T.Color(0x2d2119),lip=new T.Color(0x7a4139);
  const g=(x,y)=>Math.exp(-x*x-y*y);
  for(let i=0;i<p.length;i+=3){
    const x=data.p[i]/1000,y=data.p[i+1]/1000,z=data.p[i+2]/1000,a=Math.abs(x);
    p[i]=x*.106;p[i+1]=(y-7.284)*.105;p[i+2]=z*.106-.006;
    const c=flesh.clone().multiplyScalar(.92+.085*Math.sin(i));
    if(z>.56){
      c.lerp(shade,.54*g((a-.312)/.223,(y-7.28)/.118));
      c.lerp(brow,.89*g((a-.308)/.242,(y-7.411+.055*a)/.045));
      c.lerp(shade,.61*g((a-.102)/.092,(y-6.928)/.047));
      c.lerp(lip,.7*g(x/.22,(y-6.61)/.085));
      c.lerp(shade,.9*g(x/.29,(y-6.6)/.033));
      if(beard)c.lerp(brow,Math.min(.91,Math.max(0,(6.67+.54*a-y)*4))*(.72+.26*Math.sin(i*2.3)));
    }
    if(y<6.35)c.multiplyScalar(.41);
    c.toArray(rgb,i);
  }
  geom.setAttribute('position',new T.BufferAttribute(p,3));geom.setAttribute('color',new T.BufferAttribute(rgb,3));
  geom.setIndex(new T.BufferAttribute(data.i,1));geom.computeVertexNormals();return geom;
}
function trader(group,index){
  const chest=new T.Group(),head=new T.Group();chest.position.set(0,1.04,.12);group.add(chest);
  chest.add(head);head.position.set(0,.615,.125);
  const m=surface(.82),coat=uniform[index],skin=[0xa67459,0x976149,0x83513c,0x915a41,0xb37f60,0x9a644c,0xa7704b,0x986343,0xa77654,0x825034,0x935940][index];
  const {round,box,line,batch}=kit(chest);
  // Work coat, ID tab and collar.
  round(m,coat,0,.094,-.025,.213,.386,.155,.12);
  round(m,coat,0,.346,.023,.259,.136,.141,.06);
  line(m,skin,[0,.402,.035],[0,.56,.104],.071,.061,16);
  round(m,0x382f2a,0,.433,.066,.128,.077,.133,.29);
  for(const s of [-1,1]){
    round(m,coat,s*.103,.389,.103,.079,.114,.044,.14,0,s*-.73);
    box(m,0x302f29,s*.146,.178,.13,.065,.391,.023,.14,0,-s*.15);
    box(m,steel,s*.155,.28,.16,.062,.045,.027,.16,0,-s*.15);
    box(m,coat,s*.083,.178,.14,.112,.128,.024);
    box(m,charcoal,s*.083,.222,.157,.104,.027,.018);
    round(m,coat,s*.215,.3,.056,.095,.128,.109);
    const shoulder=[s*.218,.316,.063],elbow=[s*.341,.068,.268],hand=[s*(s<0?.225:.143),.033,.663];
    line(m,coat,shoulder,elbow,.096,.086,14);
    round(m,coat,...elbow,.09,.086,.088);
    line(m,coat,elbow,hand,.086,.055,14);
    // Reinforced cuff and the folds at the elbow.
    line(m,charcoal,[hand[0]+s*.036,.038,.59],hand,.066,.059,13);
    for(let i=0;i<4;i++){
      const lerp=.17+i*.126;
      const x=elbow[0]+(hand[0]-elbow[0])*lerp,y=elbow[1]-.03*lerp,z=elbow[2]+.395*lerp;
      round(m,i%2?coat:0x46493c,x,y,z,.089-.02*lerp,.089-.02*lerp,.037,.24-i*.08,-s*.38+i*.15);
    }
    round(m,0x373a30,s*.265,.297,.082,.072,.114,.099,-.78,0,s*.14);
    round(m,coat,s*.264,.312,.074,.079,.106,.105,-.78,0,s*.14);
    round(m,0x332e28,hand[0]-s*.017,.032,.706,.062,.039,.078,0,-s*.2);
    for(let j=-2;j<2;j++)line(m,0x383125,[hand[0]+.021*j,.029,.75],[hand[0]+.021*j-s*.02,.018,.809-.003*j*j],.012,.009,7);
    round(m,0x443a30,hand[0]-s*.063,.044,.727,.02,.021,.044,.16,s*.21);
  }
  line(m,steel,[0,-.04,.136],[0,.394,.17],.008);
  box(m,ivory,.085,.266,.169,.106,.032,.009);
  box(m,orange,-.072,.264,.17,.085,.023,.009);
  batch();
  const face=kit(head),beanie=[0x8b3921,0x484942,0x285558,0x475340,0x643224,0x573228,0xd75625,0xe4ad45,0xca803a,0xc07d37,0x62352b][index];
  const base=new T.Mesh(new T.SphereGeometry(.096,18,12),new T.MeshStandardMaterial({color:skin,roughness:.89}));
  base.position.z=.03;base.scale.set(1,1.15,1);head.add(base);
  faceGeometry().then(data=>{
    head.remove(base);base.geometry.dispose();base.material.dispose();
    head.add(new T.Mesh(sculpt(data,skin,index===1),m));
  }).catch(()=>{});
  face.round(m,beanie,0,.096,.041,.114,.091,.132,.15);
  face.add(new T.CylinderGeometry(.117,.115,.047,26).scale(1,1,1.175).rotateX(.135).translate(0,.069,.044),m,beanie);
  face.round(m,beanie,0,.083,.044,.118,.043,.139,.107);
  for(let j=0;j<38;j++){
    const a=2*Math.PI*j/38,x=.118*Math.cos(a),z=.044+.138*Math.sin(a);
    face.line(m,beanie,[x,.052-z*.135,z],[x,.09-z*.135,z],.0028,.0023,5);
  }
  face.box(m,0xd2b37e,.052,.051,.172,.029,.026,.005,0,.466);
  for(const s of [-1,1]){
    face.round(m,0x4b3326,s*.09,-.014,.032,.018,.064,.063,.19);
    face.round(m,skin,s*.094,-.012,.03,.012,.03,.015,.2,.12);
    face.round(m,0x7b624e,s*.034,0,.135,.014,.005,.005,0,s*.21);
    face.round(m,0x312725,s*.034,0,.14,.005,.004,.0025);
    face.round(m,0x201c18,s*.034,0,.141,.0029,.0034,.002);
    face.round(m,0xf7ebd4,s*.034-.002,.002,.143,.001,.001,.001);
    if(index!==1)face.round(m,0x543727,s*.085,-.114,.004,.027,.146,.041,-.09,0,.1*s);
  }
  // Hearing protection on one side, with a short boom mic.
  face.round(m,charcoal,-.103,-.008,.025,.02,.043,.034);
  face.line(m,steel,[-.111,-.022,.055],[-.071,-.063,.15],.003);
  face.round(m,coal,-.067,-.063,.15,.012,.008,.008);
  face.batch();
  return (t,yaw,attend)=>{
    chest.rotation.x=.031+.016*Math.sin(t*2.5);
    chest.rotation.z=.018*Math.sin(t*1.4+.2);
    chest.rotation.y=yaw*.13;
    head.rotation.y=yaw*.79;
    head.rotation.x=attend?.057+.041*Math.sin(t*5.4):.13+.156*Math.sin(t*.75);
    head.rotation.z=.026*Math.cos(t*1.16);
  }
}

export function buildVendor(scene,arena){
  if(arena.id==='fortress')return ()=>{};
  const site=storeFor(arena),index=['town','pier','blackwater','ashfield','vesper','fortress','evergreen','eden','aquarium','mesa','abbey'].indexOf(arena.id);
  let seed=789+index;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const group=new T.Group();group.position.set(site.body.x,.005,site.body.z);
  group.rotation.y=Math.atan2(site.dx,site.dz);group.name=site.name+' · Supplies';scene.add(group);
  const metal=sheetMetal(),dry=surface(.39),lit=new T.MeshBasicMaterial({vertexColors:true}),print=panels(site,index,rand);
  const {line,box,add,batch}=kit(group);
  function sign(x,y,z,w,h,top,bottom,angle=0){
    const plane=new T.PlaneGeometry(w,h),uv=plane.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,1-(uv.getY(i)?top:bottom)/512);
    add(plane.rotateY(angle).translate(x,y,z),print,0xffffff);
  }
  const trim=paint[index],board=index===0?wood:trim;
  // Towable relief kiosk with hinged awning, backed shelves and a steel hatch.
  box(metal,0xd8dfdf,0,1.45,-.987,4.45,2.95,.132);
  box(metal,0xe1d9c7,0,2.96,0,4.52,.096,2.1);
  box(dry,trim,0,.496,.848,4.43,.96,.36);
  for(let i=-9;i<=9;i++){
    box(dry,new T.Color(board).multiplyScalar(.65+rand()*.4),i*.226,.49,1.035,.219,.836,.042);
    for(const y of [.205,.84])line(dry,steel,[i*.226,y,1.052],[i*.226,y,1.063],.014,.012,6);
    for(let j=0;j<4;j++){
      const x=i*.226+(rand()-.5)*.2,y=.204+.46*rand();
      box(dry,j%2?steel:charcoal,x,y,1.056,.003,.037+.19*rand(),.003,0,0,.018);
    }
  }
  for(const k of [-1,1]){
    box(dry,steel,1.47*k,.584,1.065,.865,.45,.02);
    box(dry,charcoal,1.47*k,.584,1.077,.84,.426,.02);
    for(let j=0;j<10;j++)box(dry,steel,1.47*k,.403+j*.04,1.088,.82,.014,.037,.46);
  }
  box(dry,steel,0,.315,1.08,.702,.138,.032);
  for(let i=-4;i<=4;i++)box(dry,coal,i*.068,.31,1.1,.034,.082,.021);
  box(dry,coal,0,.099,1.049,4.47,.15,.073);
  box(dry,steel,0,.945,1.037,4.48,.094,.116);
  box(dry,wood,0,1.006,.808,4.48,.074,.656);
  box(dry,0xb08964,0,1.044,.821,4.48,.012,.617);
  box(dry,coal,0,2.592,1.04,4.52,.91,.09);
  sign(0,2.674,1.091,4.422,.687,0,215);
  if(index>=3)sign(0,2.223,1.093,2.28,.194,217,351);
  sign(0,.78,1.073,1.43,.226,353,511);
  sign(0,2.468,-1.059,4.12,.69,0,215,Math.PI);
  box(metal,0xd8d4c0,0,3.112,.526,4.63,.09,3.1,-.048);
  // The same relief cross as the shop sign, visible from upper floors.
  for(let i=-8;i<=8;i++)if(index>=3||Math.abs(i)>=4)box(metal,0xe7ddcc,.266*i,3.17,.528,.055,.06,3.1,-.048);
  if(index<3){
    box(lit,0x146556,0,3.077,2.055,4.59,.173,.043);
    box(lit,0x146556,0,3.17,.526,1.82,.06,1.82,-.048);
    box(lit,ivory,0,3.204,.526,.36,.012,1.42,-.048);
    for(const side of [-1,1])box(lit,ivory,.445*side,3.204,.526,.53,.012,.36,-.048);
  }else{
    for(let i=0;i<34;i++)box(dry,i%2?ivory:trim,(i-16.5)*.135,3.077,2.055,.134,.173,.043);
  }
  const fluorescence=new T.Color(index===0?0xffdfac:0xe5f9ff).multiplyScalar(3.45);
  for(const k of [-1,1]){
    const x=k*2.17;
    box(metal,0xf9ede0,x,1.42,0,.11,2.82,2.05);
    box(dry,trim,x,1.544,1.023,.16,2.93,.143);
    box(dry,coal,x,.297,1.103,.189,.57,.03);
    for(let j=0;j<3;j++)box(dry,orange,x,.282+.094*j,1.122,.17,.043,.022,0,0,.28);
    line(dry,steel,[x,2.25,1.06],[x,3.113,1.992],.034);
    sign(k*2.231,2.2,0,1.91,.43,0,215,H*k);
    box(dry,coal,.919*k,2.117,.749,1.56,.08,.113);
    box(lit,fluorescence,.919*k,2.064,.756,1.47,.043,.087);
    box(dry,coal,k*1.892,2.21,1.1,.41,.13,.102);
    box(lit,0x73efa4,k*1.892,2.21,1.154,.315,.043,.024);
    for(let i=0;i<5;i++)box(dry,charcoal,x+.067*k,.72+i*.091,-.4,.016,.047,.83);
  }
  // Shelves of bandages, canned food, sealed cases and bottles.
  for(const x of [-1.98,-.793,.8,1.98])box(dry,steel,x,1.57,-.55,.05,1.52,.07);
  for(let i=0;i<4;i++){
    const y=.89+.403*i;
    box(dry,wood,0,y,-.711,4.18,.045,.411);
    box(dry,steel,0,y,-.502,4.21,.07,.048);
    for(let j=-6;j<=6;j++){
      const x=j*.301,style=Math.floor(rand()*4),col=[0xa78554,0x94714e,0xb8b799,0x505c3d,0x92724e,0x7f4836][Math.floor(rand()*6)];
      if(rand()<.12)continue;
      if(style===0)for(let s=-1;s<=1;s++){
        const a=x+s*.084;
        line(dry,0x2f503e,[a,y+.017,-.592],[a,y+.258,-.592],.039,.034);
        line(dry,steel,[a,y+.251,-.592],[a,y+.323,-.592],.018);
        line(dry,ivory,[a,y+.067,-.592],[a,y+.19,-.592],.041);
      }else if(style===1)for(let k=0;k<2;k++){
        const t=y+.025+.152*k;
        line(dry,0x93948b,[x,t,-.652],[x,t+.141,-.652],.109);
        line(dry,col,[x,t+.012,-.652],[x,t+.13,-.652],.111);
      }else{
        const h=.153+rand()*.17;
        box(dry,col,x,y+h*.5+.026,-.672,.29,h,.26);
        box(dry,ivory,x+.055,y+.122,-.539,.104,.064,.008);
        for(let k=0;k<3;k++)box(dry,steel,x+.047,y+.104+k*.016,-.533,.065,.006,.006);
        box(dry,0xb79b67,x-.044,y+h*.5+.027,-.674,.046,h+.009,.271);
      }
    }
  }
  function caseBox(x,y,z,medical){
    const color=medical?0x894433:0x48523e;
    box(dry,color,x,y+.162,z,.677,.32,.339);
    box(dry,charcoal,x,y+.247,z,.697,.044,.35);
    box(dry,color,x,y+.327,z,.713,.081,.364);
    for(const k of [-1,1])box(dry,steel,x+.219*k,y+.246,z+.18,.07,.11,.028);
    if(medical){
      box(dry,ivory,x,y+.13,z+.177,.154,.045,.013);box(dry,ivory,x,y+.13,z+.177,.045,.154,.013);
    }else for(let j=-2;j<=2;j++)box(dry,steel,x+.055*j,y+.128,z+.175,.031,.125,.013);
  }
  caseBox(1.574,1.05,.78,true);caseBox(-1.569,1.05,.736,false);caseBox(-1.586,1.422,.728,false);
  box(dry,charcoal,-.803,1.157,.872,.344,.16,.31);
  box(dry,steel,-.803,1.283,.872,.34,.187,.062,-.251);
  box(lit,0x65c2ac,-.803,1.281,.906,.306,.127,.01,-.251);
  for(let i=0;i<4;i++)box(dry,0x38685d,-.838,1.257+i*.021,.907-i*.005,.194-.027*i,.01,.036,-.251);
  line(dry,ivory,[.67,1.058,.809],[.67,1.198,.809],.057,.072);
  line(dry,coal,[.67,1.18,.809],[.67,1.2,.809],.073);
  for(let i=0;i<4;i++)box(dry,0x99846b,.932,1.059+i*.009,.764,.237,.009,.288,0,.08*i);
  batch();
  const crew=new T.Group();group.add(crew);
  const idle=trader(crew,index);
  let look=0,last=0;
  return (t,p)=>{
    const dx=p.x-site.x,dz=p.z-site.z,d=dx*dx+dz*dz;
    group.visible=!(p.floor<-.1);
    if(!group.visible)return;
    crew.visible=d<625;
    if(!crew.visible)return;
    const front=dx*site.dx+dz*site.dz,side=dx*site.dz-dz*site.dx;
    const attend=d<43&&front>-1;
    const angle=attend?Math.max(-.89,Math.min(.89,Math.atan2(side,1.74+front))):Math.sin(t*.4)*.29;
    look+=(angle-look)*(1-Math.exp(-5*(t-last)));last=t;
    idle(t,look,attend)
  }
}
