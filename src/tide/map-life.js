// All walkable surfaces, gate voids and cover follow authored collision
// geometry. The renderer never assumes evenly spaced rows of buildings.
import * as T from 'three';
import {causticGLSL,focusMap} from 'tide/caustics.js';
import {floorPatch,seed,PI,H,TAU,scan} from 'tide/scenery.js';
import {grove} from 'tide/vegetation.js';
import {skybridge,chandelier,clock} from 'tide/vesper.js';
import {entrances} from 'tide/director.js';
import {installPacks,packTexture} from 'tide/packs.js';
import {furnishDistrict} from 'tide/streetscape.js';
import {paving} from 'tide/street-kit.js';

const dark=0x182632,black=0x151b1a,rust=0xa45132,blue=0x207087,steel=0x76837e,oak=0x70422b,
  gold=0xc89656,white=0xe3ddc6,amber=0xffbf65,teal=0x48decb,red=0xbe392a,pair=[-1,1];

// The wave texture is sampled at two scales, drifting on crossing bearings.
// Outside the reflection footprint use the sky and the same wave normals.
const waterLevel=-.065;
function tide(materials,marsh,sky){
  const m=materials.plain('water',.39,.14);
  m.color.set(marsh?0x345750:0x26536e);
  m.normalMap=scan('NormalGL',true);m.normalScale.set(marsh?.45:.68,marsh?.31:.55);
  m.userData.unit=13;m.userData.waterLevel=waterLevel;
  const time={value:0};
  m.customProgramCacheKey=()=>'tide-ripples';
  m.onBeforeCompile=s=>{
    // Reflect the same sky as the camera. Borrow the live weather and
    // district uniforms, so a Whiteout also dulls the sun on the water.
    Object.assign(s.uniforms,{seaClock:time,caustics:{value:focusMap()},seaLevel:{value:m.userData.waterLevel},seaSky:sky.day,seaSun:sky.sun,
      seaLight:sky.glint,seaHaze:sky.haze,seaTop:sky.zenith,seaCold:sky.cold,seaFront:sky.front,seaDetail:sky.detail});
    s.fragmentShader=`
      ${causticGLSL}
      uniform float seaLevel,seaClock,seaCold,seaFront,seaDetail;
      uniform sampler2D seaSky;
      uniform vec3 seaSun,seaLight,seaHaze,seaTop;
    `+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec2 waveUV=vNormalMapUv;
      vec3 ripple=texture2D(normalMap,waveUV*vec2(1.2,2.6)+vec2(.014,.048)*seaClock).xyz;
      ripple+=texture2D(normalMap,waveUV.yx*vec2(3.1,.8)+vec2(.027,-.022)*seaClock).xyz;
      ripple-=1.;
      ripple.xy*=normalScale;
      // Cross two long waves in world space. Their analytic slopes bend
      // the reflected sky continuously across adjacent floor patches.
      if(seaDetail>2.5){
        vec2 bearing=vec2(.93,.37),crossing=vec2(-.46,.89);
        vec2 swell=cos(dot(posSite.xz,bearing)*2.86+seaClock*2.5)*bearing;
        swell+=.59*cos(dot(posSite.xz,crossing)*5.11+seaClock*3.91)*crossing;
        ripple.xy*=.85;
        ripple.xy+=normalScale*swell*.15;
      }
      normal=normalize(tbn*ripple);
      vec3 waterEye=normalize(vViewPosition);
      vec3 env=inverseTransformDirection(reflect(-waterEye,normal),viewMatrix);
      float heightSky=clamp(env.y,0.,1.);
      vec2 cloudUV=vec2(atan(env.z,env.x)*.159155+.5,.5+asin(heightSky*.85+.08)*.31831);
      cloudUV.x+=seaFront;
      float clouds=dot(textureLod(seaSky,cloudUV,1.9).rgb,vec3(.35,.58,.07));
      vec3 horizon=mix(seaHaze,seaTop,smoothstep(.01,.69,heightSky));
      vec3 light=horizon*mix(.69,.52+1.26*clouds,smoothstep(.02,.3,heightSky));
      float sunward=max(0.,dot(env,seaSun));
      light+=seaLight*(.21*pow(sunward,9.)+2.35*pow(sunward,144.));
      if(abs(posSite.y-seaLevel)<.04){
        #ifdef TIDE_MIRROR
          light=mirrorAt(posSite,ripple.xy*.066,light,.61);
        #endif
        // Refract the eye ray through the surface to the shallow silt.
        vec3 into=refract(-inverseTransformDirection(waterEye,viewMatrix),
                          inverseTransformDirection(normal,viewMatrix),.75);
        vec2 bed=posSite.xz+into.xz*(.48/max(.28,-into.y));
        float shafts=focusLight(bed,seaClock)*smoothstep(.08,.73,dot(normal,waterEye));
        diffuseColor.rgb*=.93+shafts*.82;
      }
      float fresnel=.13+.71*pow(1.-clamp(dot(normal,waterEye),0.,1.),4.);
      diffuseColor.rgb*=(.92+1.3*ripple.x)*(1.-fresnel);
      totalEmissiveRadiance+=mix(light,vec3(.43,.54,.62),seaCold*.8)*fresnel;
      if(seaDetail>2.5&&max(abs(posSite.x),abs(posSite.z))<53.){
        // The changing contact map follows pilings and fallen structures.
        float edge=textureLod(weatherMap,posSite.xz/128.+.5,0.).b;
        float froth=smoothstep(.15,.57,edge+clamp(ripple.x,-.16,.14));
        diffuseColor.rgb+=froth*vec3(.07,.09,.09);
        roughnessFactor+=froth*.21;
      }
    `);
  };
  return t=>{time.value=t;};
}

function terrain({a,k,light,materials}){
  const {box,plane,at,shade,rod}=k,rand=seed(56116);
  const hotel=a.id==='vesper',marsh=a.id==='blackwater',pier=a.id==='pier';
  const wet=marsh||pier,town=a.id==='town';
  const interiors=wet||town?[a.hall,...a.houses.flatMap(h=>[h,...h.wings])]:[];
  const animate=wet?tide(materials,marsh,light.sky):null;
  function finish(alias,key,unit,gain,rough,strength){
    const m=materials.plain(alias,rough);
    m.map=packTexture(key);
    m.normalMap=packTexture(key+'Normal');
    m.normalScale.setScalar(strength);
    m.userData={unit,gain};
  }
  if(a.id==='town')finish('cobble','cobble',2.71,1.34,.92,.55);
  if(marsh)finish('board','planks',2.68,2.05,.75,.49);
  if(pier)finish('quay','warehouse',3.61,1.31,.83,.49);
  if(hotel)finish('lithic','limestone',4.3,1.45,.84,.32);
  const table={
    road:[0xd0cfcb,'road'],grass:[0xa1ae80,'turf'],boardwalk:[0xc1b498,'board'],
    water:[0xffffff,'water'],carpet:[0xeedcc3,'carpet'],tile:[0xcfdeff,'lithic'],
    rail:[0xbcb4a5,'cement'],gravel:pier?[0xc6d9ed,'quay']:[0xb9b0a5,'cement'],brick:[0xd5d1c8,'cobble']
  };
  const base={ashfield:'grass',vesper:'tile',town:'brick',pier:'gravel',blackwater:'water'}[a.id];
  if(!hotel)for(let i=0;i<4;i++)at(0,0,0,i*H,()=>{
    if(wet)plane(0,-.66,-106,230,111,0xffffff,'water',0,-H);
    else plane(0,-.244,-87,188,70,0x847461,a.id==='ashfield'?'turf':'cobble',0,-H);
  });
  const strips=[{x:0,z:0,w:106,d:106,x0:-53,x1:53,z0:-53,z1:53,detail:base},...a.strips];
  for(const [i,b] of strips.entries()){
    const {x,z,x0,x1,z0,z1,detail}=b;
    const {w,d}=b,len=Math.max(w,d),wide=Math.min(w,d);
    const [tint,m]=table[detail]||table[base];
    const holes=[...a.ramps,...strips.slice(i+1)];
    const y=m==='water'?waterLevel:m==='turf'?-.028:0;
    floorPatch(k,holes,x0,x1,z0,z1,y,tint,m);
    if(!i)continue;
    // Floor material continues under buildings, street paint stops at their walls.
    const marks=holes.concat(interiors);
    const across=w>d;
    function patch(u,v,width,depth,height,color,finish='paint'){
      const cx=x+(across?u:-v),cz=z+(across?v:u),dw=(across?width:depth)*.5,dd=(across?depth:width)*.5;
      floorPatch(k,marks,cx-dw,cx+dw,cz-dd,cz+dd,height,color,finish);
    }
    if(detail==='road'&&len>8){
      const cargo=pier&&wide>=8;
      for(const j of pair){
        patch(0,j*(wide/2-.12),len,.2,.017,town?0xc5b297:0xbbbaa7,'cement');
        if(town)patch(0,j*(wide/2-.31),len,.055,.012,gold,'brass');
        else if(cargo||!pier)patch(0,j*(wide/2-.53),len,cargo?.16:.085,.012,cargo?0xe6a54d:white);
      }
      if(town)continue;
      if(cargo||(!pier&&wide>4.2))for(let u=-len/2+2;u<len/2-1;u+=4.42){
        patch(u,0,2.01,.108,.011,pier?amber:0xd8c385);
      }
      if(!pier&&wide>5)for(let i=0;i<6;i++)patch(-len/2+1,(i-2.5)*.72,1.42,.32,.013,white);
      for(let u=-len/2+2;u<len/2;u+=pier?12.3:4.1)if(rand()>.35){
        const ax=x+(across?u:0),az=z+(across?0:u);
        if(!marks.some(h=>ax>h.x0-2&&ax<h.x1+2&&az>h.z0-2&&az<h.z1+2))k.mark(6,ax,.027,az,1.7+rand()*2,1.6,rand()*PI,true,0xb58b73);
      }
    }else if(detail==='carpet'){
      for(const j of pair){
        patch(0,j*(wide/2-.073),len,.122,.011,0x432d26,'trim');
        patch(0,j*(wide/2-.15),len,.036,.012,gold,'brass');
      }
    }else if(detail==='rail'){
      for(const j of pair){
        patch(0,j*.86,len,.12,.029,dark,'iron');
        patch(0,j*.86,len,.061,.037,steel,'trim');
      }
      for(let u=-len/2+.5;u<len/2;u+=1.3)patch(u,0,.14,2.42,.016,oak,'wood');
    }else if(detail==='boardwalk'){
      // The timber edge and planks are already modeled in paving(). A
      // short inset reflector on either side keeps the waterline readable.
      for(const j of pair)for(let u=-len/2+1;u<len/2-.4;u+=6){
        patch(u,j*(wide*.5-.51),.64,.12,.012,0xeab362);
      }
    }
  }
  // Single rooted tufts instead of the whole sprig contact sheet.
  // Allow 1.62 m of sidewalk plus half a tuft along each road.
  if(a.id==='ashfield'){
    const yards=[...a.houses.flatMap(h=>[h,...h.wings]),a.hall,...a.ramps];
    const {shoot}=grove(k,seed(11391));
    for(let i=0;i<1120;i++){
      const x=rand()*102-51,z=rand()*102-51;
      const close=(h,r)=>x>h.x0-r&&x<h.x1+r&&z>h.z0-r&&z<h.z1+r;
      if(a.strips.some(h=>close(h,h.detail==='road'?1.97:.32))||yards.some(h=>close(h,.4)))continue;
      shoot(x,-.026,z,.48+rand()*.46);
      if(i%3===0)plane(x,-.013,z,.38,.27,0xa76428,'ivy',rand()*PI,-H,0,[.027,.663,.164,.292]);
    }
  }
  paving(k,a);
  k.flush('Surface',false);
  return animate;
}

function portals({k,a,light}){
  const {box,plane,sign,at,rod,cyl,arch,shade}=k;
  const hotel=a.id==='vesper',town=a.id==='town',ash=a.id==='ashfield',pier=a.id==='pier';
  const gates=entrances(a).gates;
  const radius=hotel?2.03:town?2.39:pier?2.83:2.5;
  const height=hotel?3.19:town?3.73:ash?3.3:4.54;
  const tint=hotel?gold:town?0xdfb795:ash?0xb79b7b:pier?0x3a657d:0x33675a;
  const trim=hotel?'brass':town?'brick':ash?'clapboard':'iron';
  for(const g of gates){
    const r=radius,h=height,dep=g.depth+1.56;
    at(g.x,0,g.z,Math.atan2(g.dx,g.dz),()=>{
      box(0,-.091,-dep*.5,2*r,.177,dep,0x7c7c73,hotel?'marble':'cement');
      box(0,h+.19,-dep*.5,2*r+.47,.42,dep,dark,trim);
      box(0,h*.5,-dep,2*r+.48,h,.36,black,'ink');
      for(const j of pair){
        box(j*r,h*.5,-dep*.5,.43,h,dep,tint,trim);
        box(j*r,h*.5,-.49,.625,h,.69,hotel?oak:tint,hotel?'wainscot':trim);
        for(let y=.31;y<(ash||hotel?2.88:1);y+=.42)box(j*r,y,-.121,.44,.205,.039,town||hotel?gold:y%1<.47?amber:dark,hotel?'brass':'trim',0,0,town||hotel?0:-.22);
        for(let q=1;q<=4;q++)box(j*(r-.23),h*.5,-dep*q/5,.13,h,.21,tint,trim);
        box(j*(r-.25),h+.3,-.09,.222,.223,.112,red,'glow');
        if(town)cyl(j*r,2.68,-.051,.105,.31,red,'glow');
      }
      if(town)arch(0,h-.1,-.35,r,.206,0xf3d3ad,'cement');
      box(0,h+.276,-.44,r*2+.66,.777,.694,tint,trim);
      if(hotel||ash)sign(hotel?g.name.toUpperCase():'EVACUATION ONLY',
        0,h+.28,-.073,3.19,.519,hotel?'#312216':'#884221','#ffedc2',hotel?'serif':'Cond');
      box(0,h-.15,-dep*.38,1.42,.08,.175,red,'glow');
      light.lamp(0,h-.83,-dep*.36,4.51,0xff6427,1.8);
    });
  }
  // Cut a real doorway through the district boundary at every spawn.
  for(let side=0;side<4;side++){
    const angle=side*H,sx=Math.round(Math.sin(angle)),sz=Math.round(Math.cos(angle));
    const openings=gates.filter(g=>g.dx===sx&&g.dz===sz).map(g=>g.x*sz-g.z*sx).sort((x,y)=>x-y);
    at(0,0,0,angle,()=>{
      let start=-52.73;
      for(const u of [...openings,52.73+radius]){
        const end=u-radius,w=end-start,cx=(end+start)/2;
        if(w>.11){
          if(hotel){
            box(cx,5.93,-52.47,w,12,.59,0xc5ae85,'wall');
            box(cx,.714,-52.08,w,1.42,.24,0x815138,'wainscot');
            for(const y of [.13,1.47,4.49,8.63])box(cx,y,-51.952,w,.102,.27,gold,'brass');
            const count=Math.floor(w/4.75);
            for(let i=0;i<count;i++){
              const q=start+(i+.5)*w/count;
              plane(q,2.95,-52.097,3.08,2.71,0x9caed1,'rain');
              for(const j of pair){
                box(q+1.5*j,2.94,-51.94,.36,2.96,.34,0x6e2430,'leather');
                box(q+j*.46,2.98,-52.04,.045,2.8,.061,dark,'trim');
              }
              light.lamp(q,3.76,-51,5.34,0x74aaf9,.88);
            }
          }else if(ash||town){
            const h=ash?1.89:3.06;
            box(cx,h*.5,-52.36,w,h,.33,tint,trim);
            box(cx,h,-52.36,w,.13,.51,ash?oak:0xebdbbc,'cement');
            for(let x=start+.15;x<end;x+=2.72)box(x,h*.5,-52.156,.15,h+.14,.181,ash?oak:0xccac85,'trim');
          }else{
            for(const y of [.54,1.09])box(cx,y,-52.26,w,.082,.094,y===.54?steel:amber,'trim');
            for(let x=start;x<end;x+=2.45)box(x,.58,-52.26,.105,1.18,.105,dark,'iron');
          }
        }
        if(hotel&&u<52)box(u,8,-52.41,radius*2,8,.65,0xc5ae85,'wall');
        start=u+radius;
      }
    });
  }
  k.flush('Arrival passages');
}

function hotelCourt(ctx){
  const {a,scene,k,light}=ctx;
  const {box,plane,cyl,at,rod,arch,sign,ring}=k;
  box(0,12.26,0,106,.53,106,0xb19a7d,'plaster');
  for(let i=-5;i<=5;i++){
    const u=i*9.79;
    for(let j=0;j<2;j++)at(0,0,0,j*H,()=>{
      box(u,11.71,0,.48,.6,105,0x6d4634,'wainscot');
      box(u,11.39,0,.192,.077,105,gold,'brass');
    });
  }
  // Rain-blue glazed roof over the winding galleries.
  for(const [x,z,w,yaw] of [[-20,-4,71,0],[-3,12,69,H],[26,-1,72,0],[2,36,68,H]]){
    at(x,11.23,z,yaw,()=>{
      plane(0,0,0,5.44,w,0xb1d4e1,'skylight',0,H,0,[0,0,1.25,w*.13]);
      for(let i=-w*.5;i<w*.5;i+=2.25)box(0,-.094,i,5.62,.12,.08,dark,'trim');
      for(const j of [-1,0,1])box(2.71*j,-.11,0,.146,.22,w,gold,'brass');
      for(let i=-w*.5+3;i<w*.5;i+=7.8)light.lamp(0,-1.1,i,9.9,0x93ccf4,2.33);
    });
  }
  for(const [x,z,s] of [[-20,13,1.24],[-1,12,1.04],[19,12,.88],[26,-16,1.11],[-20,-21,.96],[1,-28,.93]]){
    chandelier(k,light,x,6.39,z,s);
    light.lamp(x,2.57,z,8.6,0xffad55,1.67);
  }
  // A station clock with a working light beneath the brass pendulum.
  at(-12.17,0,7.11,0,()=>{
    for(const j of pair)rod([j*.68,5.01,0],[j*.68,11.44,0],.043,gold,'brass');
    clock(k,0,5.76,.08,1.22);
    box(0,4.32,0,4.63,.6,.155,0x643823,'wainscot');
    sign('THE  VESPER',0,4.32,.091,4.49,.55,'#27231f','#f9dfac','serif');
    light.lamp(0,4.8,1,5.45,0xffad65,2.66);
  });
  const garden=a.hall;
  if(garden)at(garden.x,0,garden.z,0,()=>{
    const {w,d}=garden;
    for(const b of garden.pieces){
      box(b.x-garden.x,b.h*.5,b.z-garden.z,b.w,b.h,b.d,0x7c8878,'marble');
      box(b.x-garden.x,b.h,b.z-garden.z,b.w+.093,.086,b.d+.093,gold,'brass');
      const span=Math.max(b.w,b.d),n=Math.ceil(span/1.5);
      for(let i=0;i<=n;i++){
        const off=span*(i/n-.5);
        cyl(b.x-garden.x+(b.w>b.d?off:0),3.39,b.z-garden.z+(b.d>=b.w?off:0),.048,4.55,0x254c40,'trim');
      }
    }
    for(const j of pair){
      plane(j*w*.25,6.89,0,w*.539,d,0xccedfc,'skylight',H,H+.305*j,H,[0,0,1.88,4.14]);
      for(let i=-6;i<=6;i++)box(j*w*.25,6.96,i*d/12,w*.55,.121,.14,0x254c40,'trim',0,0,-.305*j);
      box(j*w*.5,5.63,0,.12,.21,d,0x254c40,'trim');
      box(0,5.63,j*d*.5,w,.21,.12,0x254c40,'trim');
    }
    for(let i=0;i<3;i++)ring(0,5.75+i*.29,0,1.57-i*.27,.047,gold,'brass',0,H);
    light.lamp(0,4.96,0,12.6,0x71e7d4,4.52);
    for(const q of garden.doors)at(q.x-garden.x,0,q.z-garden.z,Math.atan2(q.dx,q.dz),()=>{
      arch(0,2.29,0,(q.width||4.7)/2,.141,0x356558);
      sign(garden.name.toUpperCase(),0,4.58,.39,3.62,.51,'#16403a','#ffe1a6','serif');
    });
  });
  k.flush('Vesper conservatory');
  return a.bridges.map(b=>skybridge(ctx,b));
}

function pavilion({a,k,light}){
  const {w,d,x,z,pieces,name}=a.hall;
  const {box,at,rod,sign,cyl}=k;
  at(x,0,z,0,()=>{
    box(0,.004,0,w,.038,d,0xcaad86,'wood');
    for(const b of pieces){
      const u=b.x-x,v=b.z-z;
      box(u,b.h*.5,v,b.w,b.h,b.d,0xe6d6b6,'clapboard');
      box(u,b.h,v,b.w+.04,.137,b.d+.04,oak,'wood');
      for(const j of pair)box(u+j*(b.w-.26)*.5,2.188,v+j*(b.d-.26)*.5,.26,4.42,.26,white,'wood');
    }
    const factor=Math.atan(3/d),slope=Math.hypot(d*.5,1.5)+.7;
    for(const j of pair){
      box(0,5.02,j*d*.25,w+1.18,.21,slope,0x5f6965,'slate',0,j*factor);
      box(0,4.21,j*d*.5,w+.93,.33,.21,white,'wood');
      box(j*w*.5,4.21,0,.25,.33,d+.9,white,'wood');
      sign(name.toUpperCase(),0,4.13,j*(d*.5+.125),4.58,.61,'#22443b','#e8dec0','serif',j>0?0:PI);
      for(const m of pair)rod([j*w*.5,4.33,m*d*.5],[j*w*.5,5.76,0],.21,white,'trim',1,5,true);
    }
    for(let i=-2;i<=2;i++){
      const u=i*w*.19;
      box(u,4.33,0,.14,.19,d,oak,'wood');
      cyl(u,4.13,0,.24,.16,0xffce76,'glow',9);
      light.lamp(u,3.62,0,5.34,0xffc78b,1.92);
    }
  });
}

export function mapLife(ctx){
  const {k,a,scene}=ctx;
  const flow=terrain(ctx);
  portals(ctx);
  const spans=a.id==='vesper'?hotelCourt(ctx):[];
  if(a.id==='ashfield')pavilion(ctx);
  const animate=furnishDistrict(ctx,grove(k,seed(733901),a.houses));
  k.flush('District');
  installPacks(scene,a);
  return (t,dt,mode,cam,p,state,ctrl)=>{
    flow?.(ctrl.steady?0:t);
    for(const refresh of spans)refresh(state);
    animate(t,dt,mode,cam,p,state,ctrl);
  };
}
