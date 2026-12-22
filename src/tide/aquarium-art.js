// Blue Hour Aquarium. All exhibits, animals and their underwater light
// fields are generated locally. The map uses no reflection passes.
import * as T from 'three';
import {H,PI,TAU,seed,paper} from 'tide/scenery.js';
import {entrances} from 'tide/director.js';
import {skybridge} from 'tide/vesper.js';

const ink=0x102836,slate=0x375765,pearl=0xd2e4e5,cyan=0x3ecfe5;
const orange=0xe86332,amber=0xffac54,brass=0xcd9956,sides=[-1,1];

function promenade({k,a,light},rand){
  const {plane,at,box,cyl,ring,rod,sign}=k;
  plane(0,-.026,0,105,105,0x758a94,'cement',0,-H);
  for(const [i,b] of a.strips.entries())plane(b.x,-.02+.003*i,b.z,b.w,b.d,
    i<2?0x628998:0x7a919a,'pavers',0,-H);
  for(const j of sides){
    for(const z of [-28.5,28.5]){
      plane(j*3.94,.003,z,.124,25,slate,'marble',0,-H);
      plane(j*3.85,.005,z,.038,25,brass,'brass',0,-H);
    }
    for(let i=0;i<47;i++)plane(j*(3.56-(i%5?0:.1)),.009,i-23,i%5?.25:.45,.06,pearl,'paint',0,-H);
  }
  for(const z of [-41,0,31]){
    for(const r of [2.95,2.87,2.44])ring(0,.002,z,r,.021,brass,'brass',0,-H,0,64);
    // Eight-point compass rose tiled into the concourse.
    for(let j=0;j<32;j++)at(0,.008,z,j*PI/16,()=>{
      box(0,0,2.65,.035,.008,j%4?.114:.294,pearl,'trim');
      if(j%4)return;
      const len=j%8?1.32:2.26;
      for(const s of sides){
        const tri=new T.Shape();tri.moveTo(0,0);tri.lineTo(s*.21,.52);tri.lineTo(0,len);
        k.put(new T.ShapeGeometry(tri),0,0,0,1,1,1,s<0?ink:pearl,'trim',0,-H);
      }
    });
  }
  // Reflected lights on the inlet below the sea wall.
  plane(0,-1.78,0,310,310,0x204458,'ink',0,-H);
  k.flush('Tide marks',false);
  const gates=entrances(a).gates;
  for(const g of gates)at(g.x,0,g.z,Math.atan2(g.dx,g.dz),()=>{
    for(const j of sides){
      box(j*2.52,1.78,0,.42,3.56,.69,slate,'iron');
      box(j*2.52,1.92,.366,.12,1.85,.047,amber,'trim');
      box(j*1.25,3.45,.38,.21,.15,.18,0xf43519,'glow');
    }
    box(0,3.42,0,5.5,.54,.61,ink,'trim');
    box(0,3.72,0,5.69,.072,.72,pearl,'trim');
    sign(g.name.toUpperCase(),0,3.45,.315,2.22,.36,null,'#f1f9f0','Cond');
    light.lamp(0,3,.32,4,amber,2);
  });
  for(let i=0;i<4;i++){
    const angle=i*H,dx=Math.round(Math.sin(angle)),dz=Math.round(Math.cos(angle));
    const cuts=gates.filter(g=>g.dx===dx&&g.dz===dz).map(g=>g.x*dz-g.z*dx).sort((a,b)=>a-b);
    at(0,0,0,angle,()=>{
      let start=-51.3;
      for(const cut of [...cuts,53.8]){
        const width=cut-2.5-start,mid=start+width*.5;
        box(mid,.33,-51.3,width,.69,.59,slate,'cement');
        for(const y of [.8,1,1.34])box(mid,y,-51.3,width,y>1?.08:.032,.09,y>1?pearl:ink,'trim');
        for(let u=start;u<start+width;u+=1.68)cyl(u,.97,-51.3,.041,.73,ink,'trim',6);
        start=cut+2.5;
      }
      // A broken, layered skyline leaves the beacon visible from the tunnel.
      for(let u=-94;u<94;){
        const w=3+rand()*10,h=7+rand()**2*36,v=-78-rand()*26;
        u+=w+rand()*3;
        if(i===0&&Math.abs(u)<21)continue;
        box(u,h*.5-2,v,w,h,9,rand()<.5?0x1f364a:0x253249,'ink');
        box(u,h-1,v,w*.63,2.05,6,0x172636,'ink');
        if(h>26){
          cyl(u,h+2,v,.18,4,ink,'ink',6,.35);
          cyl(u,h+4,v,.112,.18,orange,'glow',6);
        }
        for(let y=1;y<h-2;y+=1.63)for(let j=0;j<w-1;j+=1.1)
          if(rand()<.34)plane(u-w*.5+j+.77,y,v+4.52,.76,.54,
            rand()<.44?0xce975b:0x6899b0,'ink');
        for(let j=0;j<10;j++)plane(u+rand()*3,-1.73,v+7+j*2.09,w*(.24+rand()*.43),rand()*.7,
          0x5480a2,'shine',0,-H);
      }
    });
  }
  // Span the east shipping channel with a lit suspension bridge.
  at(64,0,0,-H,()=>{
    box(0,3.2,0,123,.7,3.14,ink,'ink');
    for(const u of [-50,-25,25,50])for(const j of sides){
      const height=Math.abs(u)===25?22:5.1;
      box(u,height*.5-1.84,1.66*j,.71,height,.6,slate,'ink');
      if(height>6)box(u,18,0,.64,.52,3.75,slate,'ink');
    }
    const height=x=>4.74+14.91*(1-Math.abs(Math.abs(x)-25)/25)**2;
    for(let x=-50;x<50;x+=2.5){
      const y=height(x);
      rod([x,y,1.64],[x+2.5,height(x+2.5),1.64],.064,ink,'ink',1,5);
      rod([x,3.2,1.64],[x,y,1.64],.033,slate,'ink',1,3);
      box(x,y,1.714,.118,.118,.11,amber,'glow');
    }
  });
  at(0,-2,-76,0,()=>{
    cyl(0,1,0,10,2,ink,'iron',12,.76);
    for(let i=0;i<5;i++)cyl(0,3.6+i*3.2,0,2.55-i*.22,3.2,i%2?0xa53d33:pearl,'cement',16,.91);
    cyl(0,18.3,0,2.2,.6,ink,'trim');cyl(0,19.6,0,1.31,2,amber,'glow');
    for(let i=0;i<8;i++)cyl(1.35*Math.sin(i*PI/4),19.6,1.35*Math.cos(i*PI/4),.078,2.1,ink,'trim',5);
    cyl(0,21.3,0,1.83,1.42,ink,'trim',12,.11);
    plane(0,19.6,1.55,14,14,amber,'mist');
    plane(0,19.6,1.57,29,1.66,pearl,'mist');
  });
  k.flush('The inlet',false);
}

function pump({k,light},z){
  const {box,cyl,rod,ring,sign,at}=k;
  // Local +Z faces across the raceway toward the target.
  at(4.4,0,z,-H,()=>{
    box(0,.08,0,1.53,.16,1.13,ink,'iron');
    box(0,.73,-.12,1.44,1.25,.8,orange,'trim');
    box(0,.87,.287,1.27,.93,.04,ink,'trim');
    box(0,1.42,-.1,1.5,.17,.88,slate,'trim');
    box(0,1.47,.35,1.37,.035,.018,amber,'glow');
    sign('FLUSH    /    '+(z<0?'N':'S'),0,.269,.297,1.14,.178,null,'#fff5de','Cond');
    cyl(-.186,.88,.36,.094,.218,brass,'brass',16,1,0,H);
    ring(-.186,.88,.484,.354,.036,orange,'lacquer');
    cyl(-.186,.88,.5,.063,.048,ink,'iron',6,1,0,H);
    cyl(-.186,.88,.53,.027,.028,brass,'brass',6,1,0,H);
    for(let i=0;i<5;i++){
      const t=i*TAU/5;
      rod([-.186,.88,.476],[-.186+.348*Math.cos(t),.88+.348*Math.sin(t),.476],.021,brass);
    }
    for(const y of [.72,1.09]){
      cyl(.394,y,.338,.13,.068,pearl,'ink',16,1,0,H);
      ring(.394,y,.367,.13,.013,brass,'trim');
      for(let i=-8;i<=8;i++){
        const t=i*.294,pt=r=>[.394+Math.sin(t)*r,y+Math.cos(t)*r,.374];
        rod(pt(.108),pt(i%2?.096:.087),.0038,i>4?orange:ink,'ink',1,4);
      }
      sign('PSI',.394,y-.047,.375,.093,.029,null,'#082135','Cond');
      rod([.394,y,.377],[y<1?.326:.408,y+(y<1?.055:.087),.377],.008,ink);
      cyl(.394,y,.384,.015,.009,ink,'trim',8,1,0,H);
    }
    for(const s of sides){
      for(const y of [.46,1.27])cyl(s*.599,y,.318,.024,.023,brass,'brass',6,1,0,H);
      sign(z<0?'NORTH PUMP':'SOUTH PUMP',s*.728,.91,-.111,.7,.14,'#10242f','#fffad9','Cond',s*H);
      for(let j=0;j<5;j++)box(s*.727,.34+j*.072,-.12,.013,.032,.58,ink,'trim');
    }
    light.lamp(0,1.85,.72,3.7,amber,2.37);
  });
}

function furniture(ctx,rand){
  const {a,k,light}=ctx,{box,at,sign,cyl,rod,ring,shade,bulb}=k;
  for(const b of a.props){
    const {x,z,w,d,h,detail}=b;
    shade(x,.018,z,w*1.43,d*1.48,true);
    if(detail==='pump'){pump(ctx,z);continue}
    at(x,0,z,0,()=>{
      if(detail==='crate'){
        box(0,h/2,0,w,h,d,slate,'iron');
        box(0,h-.13,0,w+.03,.14,d+.033,orange,'trim');
        for(const j of sides){
          box(j*w*.36,h/2,0,.14,h+.027,d+.049,ink,'trim');
          sign('O₂   /   DIVE',0,.56,j*(d/2+.008),1.27,.218,null,'#f1f7ec','Cond',j===1?0:PI);
        }
      }
      if(detail==='dune'){
        box(0,.34,0,w,.68,d,slate,'cement');
        box(0,.7,0,w,.088,d,pearl,'trim');
        box(0,.731,0,w-.19,.06,d-.19,0x795c47,'mulch');
        // Salt-tolerant grasses and sea lavender in low windbreaks.
        for(let i=0;i<2.1*w*d;i++){
          const u=(rand()-.5)*(w-.42),v=(rand()-.5)*(d-.42);
          for(let j=0;j<4;j++){
            const r=rand(),p=[u+(rand()-.36)*.54,1+r*.58,v+(rand()-.5)*.49];
            rod([u,.74,v],p,.04,r>.6?0x99ab66:0x477964,'paint',.035,3);
            if(r>.86)bulb(...p,.046,.133,.05,0xca91bc,'paint',0,0,-.31,5);
          }
        }
        for(const j of sides){
          box(j*(w>d?0:w*.5),.54,j*(w>d?d*.5:0),w>d?w*.64:.036,.046,w>d?.036:d*.64,amber,'glow');
          light.lamp(j*(w>d?0:w*.7),.75,j*(w>d?d*.7:0),4.8,amber,1.53);
        }
      }
      if(detail==='buoy'){
        box(0,.41,0,w,.84,d,ink,'iron');
        cyl(0,3.83,0,.6,6.16,pearl,'trim',16,.76);
        for(const y of [1.2,1.72,5.2,6.32])cyl(0,y,0,.65,.295,orange,'trim');
        cyl(0,7,0,.49,.12,amber,'glow');
        ring(0,2.58,.54,.44,.093,orange,'trim');
        light.lamp(0,4.8,1,7,amber,3.1);
      }
      if(detail==='jellies')jellyColumn(ctx,rand);
    });
  }
  box(0,5.6,-40,12.2,1.12,.72,ink,'trim');
  sign('S E A   G A T E',0,5.66,-39.622,5.4,.74,null,'#ffe6b5','Cond');
  for(const j of sides)box(j*4.22,5.6,-39.622,2.38,.061,.05,amber,'glow');
}

// Four backlit exhibition posters share a single atlas. The last advertises
// the tag-and-release program mentioned on the divers' slate.
function posters(materials){
  const exhibits=[
    ['#235577','#77ccb3','NIGHT FEED','PELAGIC TUNNEL   /   20.30'],
    ['#854538','#ffba6b','LATE COFFEE','THE SHELL CAFÉ   /   UNTIL MIDNIGHT'],
    ['#32586b','#88d9ed','OPEN WATER','NIGHT DIVE   /   SEA GATE'],
    ['#404971','#fd925b','TAG & RELEASE','TRACK THE REEF MIGRATION']
  ];
  const print=paper(768,768,c=>{
    for(const [i,[sea,sun,title,line]] of exhibits.entries()){
      c.save();c.translate(0,i*192);
      c.beginPath();c.rect(0,0,768,192);c.clip();
      c.fillStyle=sea;c.fillRect(0,0,768,192);
      c.fillStyle=sun;c.beginPath();c.arc(600,109,88,0,TAU);c.fill();
      for(let k=0;k<3;k++){
        c.fillStyle=['#0c284b2a','#121e3c49','#17173474'][k];c.beginPath();c.moveTo(0,192);
        for(let x=0;x<=768;x+=8)c.lineTo(x,127+k*18+18*Math.cos(x/71+k*.96));
        c.lineTo(768,192);c.fill();
      }
      c.fillStyle=sun;c.font='bold 14px sans-serif';c.fillText('B L U E   H O U R      /      0'+(i+1),34,38);
      c.fillStyle='#fff8dc';c.font='58px Cond';c.fillText(title,30,111,380);
      c.font='20px Cond';c.fillText(line,34,159,396);
      // Original ray silhouettes. Sweep the whip tail out past the disc.
      for(const [x,y,size,roll] of [[580,83,1,-.29],[678,131,.39,-.19]]){
        c.save();c.translate(x,y);c.rotate(roll);c.scale(size,size);
        c.fillStyle='#142340';
        for(const j of sides){
          c.save();c.scale(j,1);c.beginPath();c.moveTo(-1,-34);
          c.lineTo(16,-34);c.quadraticCurveTo(20,-52,23,-49);c.lineTo(25,-29);
          c.bezierCurveTo(42,-13,62,6,103,12);
          c.bezierCurveTo(82,20,53,11,20,30);c.lineTo(-1,35);c.fill();c.restore();
        }
        c.beginPath();c.moveTo(-3,30);c.bezierCurveTo(-2,77,24,97,14,137);
        c.bezierCurveTo(27,101,3,77,3,30);c.fill();c.restore();
      }
      c.restore();
    }
  });
  materials.flat('exhibit',print);
}

export function aquariumFront({k,light},h){
  const {at,box,sign}=k,color=h.style===1?amber:cyan;
  at(h.x-h.sx*h.w/2,0,h.z,-h.sx*H,()=>{
    box(0,1.83,.105,5.83,1.53,.18,ink,'trim');
    k.plane(0,1.83,.208,5.64,1.402,pearl,'exhibit',0,0,0,[0,.25*(3-h.style)+.002,1,.246]);
    light.lamp(0,1.67,.54,3.7,color,1.18);
    for(const y of [3.52,7.62]){
      box(0,y,.26,h.d+.12,.41,.67,ink,'trim');
      box(0,y-.08,.607,h.d-.28,.048,.043,color,'glow');
      for(const s of sides)light.lamp(h.d*.3*s,y-.32,.81,5.3,color,1.58);
    }
    box(0,7.83,.526,8.86,1.35,.42,ink,'trim');
    sign(h.name.toUpperCase(),.65,7.86,.752,7,1.05,null,'#f8f2df','Cond');
    // An enamel medallion of three cresting waves.
    k.ring(-3.55,7.83,.76,.543,.025,color,'glow');
    for(const y of [7.64,7.8,7.96])for(let i=0;i<10;i++){
      const p=n=>[-3.93+n*.076,y+.066*Math.sin(n*.62),.78];
      k.rod(p(i),p(i+1),.015,color,'glow',1,4);
    }
  });
}

// Tileable caustics by splatting light through a sum of periodic surface
// waves. Store two decorrelated phases in RG for the moving interference.
function caustics(){
  const n=128,pixels=new Uint8Array(n*n*4),rand=seed(97);
  for(let channel=0;channel<2;channel++){
    const power=new Float32Array(n*n);
    const waves=[[2,1],[-2,3],[4,4],[-6,5],[8,1],[0,9],[5,10],[-11,-3]]
      .map(([x,y])=>({x,y,a:rand()*TAU,m:12/(x*x+y*y)}));
    for(let y=0;y<n;y+=.5)for(let x=0;x<n;x+=.5){
      let u=x+n,v=y+n;
      for(const w of waves){
        const tilt=w.m*Math.sin(w.a+(w.x*x+w.y*y)*TAU/n);
        u+=w.x*tilt;v+=w.y*tilt;
      }
      const fx=u%1,fy=v%1,i=(u|0)%n,j=(v|0)%n;
      power[j*n+i]+=(1-fx)*(1-fy);power[j*n+(i+1)%n]+=fx*(1-fy);
      power[(j+1)%n*n+i]+=(1-fx)*fy;power[(j+1)%n*n+(i+1)%n]+=fx*fy;
    }
    for(let i=0;i<power.length;i++)pixels[i*4+channel]=Math.min(255,Math.max(0,power[i]-2)*12);
  }
  const map=new T.DataTexture(pixels,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return map;
}

function seaFinishes({materials}){
  const uniforms={tide:{value:0},ripple:{value:caustics()},hero:{value:new T.Vector4()}};
  const prefix=`
    uniform float tide;
    varying vec3 place,axis,tint,skin;
  `;
  function shader(key,fragment,options={},bend=''){
    materials.all[key]=new T.ShaderMaterial({
      uniforms,vertexColors:true,...options,
      vertexShader:prefix+`
        void main(){
          vec3 p=position;
          mat4 body=modelMatrix;
          #ifdef USE_INSTANCING
            body=body*instanceMatrix;
          #endif
          ${bend}
          skin=position;
          tint=color;
          place=(body*vec4(p,1.)).xyz;
          axis=normalize(mat3(body)*normal);
          gl_Position=projectionMatrix*viewMatrix*vec4(place,1.);
        }
      `,
      fragmentShader:prefix+`
        uniform sampler2D ripple;
        uniform vec4 hero;
        float lace(vec2 uv){
          vec2 phase=tide*vec2(.027,.018);
          uv+=.022*sin(uv.yx*8.+tide*.9);
          float a=texture2D(ripple,uv+phase).r;
          float b=texture2D(ripple,uv*1.32-phase).g;
          return .46*(a+b)+.72*a*b;
        }
        void main(){
          vec3 N=normalize(axis),V=normalize(cameraPosition-place);
          float rim=pow(1.-min(abs(dot(V,N)),1.),3.);
          vec2 shaft=place.xz-.36*place.y;
          float sun=clamp(place.y*.082,0.,1.);
          ${fragment}
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
  }
  shader('ocean',`
    float high=pow(sun,2.);
    float beam=lace(shaft*.057)*.44;
    float patchLight=.58+.34*cos((shaft.x+.5*shaft.y)*.46)+beam;
    vec3 water=mix(vec3(.002,.036,.113),vec3(.022,.64,.86),high);
    water*=.53+patchLight;
    water+=vec3(.37,.88,.94)*pow(sun,5.)*patchLight*lace(shaft*.24);
    gl_FragColor=vec4(water,1.);
  `,{side:T.BackSide});
  shader('acrylic',`
    float gleam=pow(1.-abs(reflect(-V,N).y),68.);
    float glint=gleam*.6+rim*.5;
    gl_FragColor=vec4(vec3(.014,.18,.33)+vec3(.4,.9,1.1)*glint,
      .09+.14*glint);
  `,{transparent:true,depthWrite:false});
  // A continuous field lets the bell and its attached filaments drift as
  // one creature, even though all five displays share a static batch.
  shader('medusa',`
    gl_FragColor=vec4(tint*(1.14+rim*2.)+vec3(.17,.19,.26)*rim,.43+rim*.36);
  `,{transparent:true,depthWrite:false},`
    float drift=tide*1.18+p.x*2.+p.z;
    p.y+=.103*sin(drift);
    p.x+=.05*sin(p.y*3.6+drift);
    p.z+=.038*cos(p.y*4.+drift);
  `);
  shader('flux',`
    vec2 delta=place.xz-hero.xy;
    vec2 ell=vec2(dot(hero.zw,delta)*.18,dot(vec2(-hero.w,hero.z),delta)*.69);
    float shadow=1.-smoothstep(.22,1.,dot(ell,ell));
    float border=clamp(18.-abs(place.z),0.,1.);
    float energy=.45*lace(shaft*.212)*(1.-shadow);
    gl_FragColor=vec4(mix(vec3(.11,.79,.93),vec3(.001,.01,.03),shadow),
      border*(energy+.22*shadow));
  `,{transparent:true,depthWrite:false});
  const waterLight=`
    float light=.62+.36*N.y;
    vec3 c=tint*vec3(.41,.85,1.)*light;
    c+=vec3(.07,.28,.36)*lace(shaft*.24)*max(.13,N.y);
    c+=vec3(.026,.21,.3)*rim*(.57+.43*N.y);
    c=mix(c,vec3(.007,.097,.174),.19+.21*smoothstep(6.,24.,distance(place,cameraPosition)));
    gl_FragColor=vec4(c,1.);
  `;
  shader('reef',waterLight,{side:T.DoubleSide});
  const swim=`
    float tail=clamp((.29-p.x)*1.22,0.,1.);
    p.z+=.093*tail*tail*sin(6.*p.x+tide*2.9+body[3].y);
  `;
  shader('shark',waterLight,{side:T.DoubleSide},swim);
  // Whale sharks carry irregular rows of pale spots and fine bars.
  shader('whale',waterLight+`
    vec2 uv=vec2(skin.x*55.,atan(skin.z,skin.y+.002)*3.4);
    uv.y+=max(0.,skin.y-.075)*45.;
    uv+=.15*sin(uv.yx*3.2);
    uv.x+=.42*mod(floor(uv.y),2.);
    float d=length(fract(uv)-.5);
    float mask=smoothstep(-.028,-.009,skin.y);
    float spot=1.-smoothstep(.09,.22,d);
    float bar=smoothstep(.93,1.,cos(uv.x*1.46));
    gl_FragColor.rgb+=vec3(.12,.26,.29)*mask*(spot+bar*.14);
  `,{side:T.DoubleSide},swim+`
    p.z-=tail*tail*(.054+.074*abs(sin(tide*.191-.147)));
  `);
  shader('ray',waterLight,{side:T.DoubleSide},`
    float span=abs(p.z);
    p.y+=span*span*.51*sin(tide*2.44-4.3*span+body[3].y);
    p.z+=max(0.,-p.x-.24)*.1*sin(p.x*8.+tide*2.4);
  `);
  return uniforms;
}

function jellyColumn({k,light},rand){
  const {cyl,ring,bulb,rod,sign}=k;
  cyl(0,.52,0,1.6,1.04,ink,'iron',20);
  cyl(0,4.86,0,1.59,.49,ink,'trim',20);
  for(const y of [.945,4.68])ring(0,y,0,1.591,.041,0x9389fc,'glow',0,H,0,40);
  cyl(0,2.82,0,1.427,3.66,pearl,'ocean',32);
  cyl(0,2.82,0,1.438,3.68,pearl,'acrylic',32);
  for(let i=0;i<13;i++){
    const x=.87*Math.sin(i*2.7),y=1.66+.21*i,z=.86*Math.cos(i*2.7);
    const r=.11+.15*rand(),c=i%3?0xb983ff:0xffa099;
    bulb(x,y,z,r,r*.69,r,c,'medusa');
    bulb(x,y-.014,z,r*.63,r*.4,r*.63,pearl,'medusa',0,0,0,7);
    ring(x,y-r*.275,z,r*.871,r*.048,c,'medusa',0,H,0,11);
    for(let j=0;j<5;j++){
      const len=1+rand()*1.85;
      const p=m=>[x+r*(.61*Math.sin(j*TAU/5)+Math.sin(i+j+m*5)*.14),y-r*(.22+m*len),z+r*.61*Math.cos(j*TAU/5)];
      for(let n=0;n<4;n++)rod(p(n/4),p((n+1)/4),r*.034,c,'medusa',1,3);
    }
  }
  for(const s of sides){
    sign('AURELIA   /   MOON JELLY',0,.52,s*1.61,1.68,.234,'#142637','#cadbff','Cond',s>0?0:PI);
    light.lamp(s*1.82,2.3,0,6,0x8b70ff,4);
  }
}

// Analytic barrel vault. At 30° each cheek meets the lower roof of
// the transverse passage. Near faces are clear and reflective. Far faces
// scatter light back through the water, hiding the outdoor skyline.
function shell({k,a,light}){
  const {plane,box,at,arch,rod,sign}=k;
  const r=4,base=1.15,crossTop=3.15,join=Math.sqrt(12);
  const fixtures=['ocean','acrylic'];
  function glazed(x,y,z,w,h,ry,rx){
    for(const m of fixtures)plane(x,y,z,w,h,pearl,m,ry,rx);
  }
  function roof(z0,z1,trim){
    const positions=[],normals=[],index=[];
    for(let i=trim;i<=48-trim;i++){
      const nx=Math.cos(i*PI/48),ny=Math.sin(i*PI/48);
      for(const z of [z0,z1]){
        positions.push(nx*r,base+ny*r,z);normals.push(-nx,-ny,0);
      }
      const j=(i-trim)*2;
      if(j)index.push(j-2,j-1,j,j-1,j+1,j);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setIndex(index);
    for(const m of fixtures)k.put(geo,0,0,0,1,1,1,pearl,m);
  }
  roof(-16,-1.8,0);roof(-1.8,1.8,8);roof(1.8,16,0);
  plane(0,11,0,24,32,pearl,'ocean',0,-H);
  box(0,11.37,0,24.63,.7,32.64,ink,'iron');
  box(0,11.84,0,24.17,.24,32.18,slate,'trim');
  box(0,12.22,0,22.66,.54,30.59,ink,'iron');
  plane(0,.022,0,8,36,pearl,'flux',0,-H);
  for(const {x,z,w,d} of a.hall.pieces){
    const sx=Math.sign(x),sz=Math.sign(z);
    box(x,.57,z,w,1.14,d,ink,'trim');
    box(x,1.14,z,w+.09,.114,d+.09,slate,'trim');
    plane(x,1.201,z,w-.09,d-.09,0x698691,'reef',0,-H);
    glazed(12*sx,6.075,z,d,9.85,sx*H);
    box(11.97*sx,6.1,sz*15.97,.42,10,.42,ink,'trim');
    for(const side of sides){
      const xx=x+side*4;
      box(xx,.86,z,.046,.043,d,cyan,'glow');
      box(xx,.23,z,.086,.091,d,slate,'trim');
      for(let j=-4;j<=4;j++)box(xx,.57,z+j*1.54,.028,.44,.052,brass,'trim');
    }
    for(const zz of [1.8*sz,16*sz])box(x,.86,zz,w,.044,.043,cyan,'glow');
    for(const j of [0,1,2])box(12*sx,6,sz*(1.8+j*4.735),.14,10,.09,slate,'trim');
    for(const offset of sides){
      light.lamp(3*sx,2,z+offset*4,7,cyan,3.1);
      light.lamp(12.8*sx,2,z+offset*4,7,cyan,2.7);
      light.lamp(x+offset*2,2,16.7*sz,6.6,cyan,2.8);
    }
    const panel=new T.Shape();
    panel.moveTo(12,base);panel.lineTo(12,crossTop);
    for(let i=8;i>=0;i--)panel.lineTo(r*Math.cos(i*PI/48),base+r*Math.sin(i*PI/48));
    // Mirror the shape before tessellating to preserve front-face winding.
    const piece=new T.Shape(panel.getPoints().map(v=>new T.Vector2(-sz*sx*v.x,v.y)));
    for(const m of fixtures)k.put(new T.ShapeGeometry(piece),0,0,sz*1.8,1,1,1,pearl,m,sz>0?PI:0);
    box(sx*(12+join)*.5,crossTop,1.8*sz,12-join,.079,.074,slate,'trim');
  }
  const facade=new T.Shape();facade.moveTo(-12,base);
  for(let j=48;j>=0;j--)facade.lineTo(r*Math.cos(j*PI/48),base+r*Math.sin(j*PI/48));
  facade.lineTo(12,base);facade.lineTo(12,11);facade.lineTo(-12,11);
  for(const s of sides){
    const yaw=s===1?0:PI;
    for(const m of fixtures)k.put(new T.ShapeGeometry(facade),0,0,16*s,1,1,1,pearl,m,yaw);
    glazed(s*(12+join)*.5,crossTop,0,12-join,3.6,0,H);
    glazed(12*s,(11+crossTop)*.5,0,3.6,11-crossTop,s*H);
    light.lamp(s*7,2.26,0,5.4,cyan,2.89);
    at(12*s,0,0,s*H,()=>{
      box(0,3.3,0,3.92,.42,.27,ink,'trim');
      for(const j of sides)box(j*1.82,1.64,0,.123,3.28,.27,ink,'trim');
      sign('P E L A G I C',0,3.32,.145,2.34,.33,null,'#ffead1','Cond');
      box(0,11.19,.326,32,.057,.045,amber,'glow');
    });
    at(0,0,16*s,yaw,()=>{
      for(const j of sides){
        box(7.84*j,6,.02,.069,10,.17,slate,'trim');
        box(4.02*j,.55,.02,.325,1.14,.41,ink,'trim');
        box(4.04*j,.53,.246,.06,1.13,.04,amber,'glow');
        box(10.25*j,11.42,.337,3.48,.064,.042,amber,'glow');
      }
      arch(0,base,.032,4.04,.22,ink,'trim',0,PI,36);
      arch(0,base,.247,4.04,.028,amber,'glow',0,PI,36);
      box(0,11.68,.36,16.2,1.37,.3,ink,'trim');
      sign('B L U E   H O U R    /    A Q U A R I U M',0,11.71,.526,15,1.06,null,'#e5fbff','Cond');
      box(0,5.18,.29,4.72,.64,.34,ink,'trim');
      sign('PELAGIC    /    '+(s===1?'SOUTH':'NORTH'),0,5.18,.472,4.28,.524,null,'#fff5d7','Cond');
    });
    for(const v of [1.8,6.54,11.26]){
      const z=v*s;
      arch(0,base,z,4,.045,slate,'trim',0,PI,32);
      for(const j of sides){
        box(j*4,.58,z,.096,1.14,.14,ink,'trim');
        box(j*3.948,.72,z,.051,.33,.083,amber,'glow');
      }
    }
    // Recessed outlets across the channel at both ends.
    box(0,.014,s*16.19,7.69,.014,.46,ink,'trim');
    for(let j=-31;j<=31;j++)box(j*.12,.029,s*16.19,.04,.016,.48,slate,'trim');
    sign(s>0?'SOUTH   /   PUMP':'NORTH   /   PUMP',0,4.94,s*15.79,3.25,.42,'#132837','#fff4ce','Cond',yaw+PI);
    for(const j of sides)light.lamp(j*3,1.89,s*15.54,5.4,amber,1.74);
  }
  light.lamp(0,3,0,8.18,cyan,3.14);
}

export function aquariumArt(ctx){
  const {k,a}=ctx,rand=seed(8831),uniforms=seaFinishes(ctx);
  posters(ctx.materials);
  promenade(ctx,rand);
  const bridge=skybridge(ctx,a.bridges[0],'marble');
  shell(ctx);
  garden(ctx,uniforms,rand);
  furniture(ctx,rand);
  k.flush(a.name);
  const update=population(ctx,uniforms,rand);
  let age=0;
  return (t,dt,mode,cam,p,state,ctrl)=>{
    bridge(state);
    if(!ctrl.steady)age+=Math.min(.064,dt);
    update(age);
  };
}

// Loft transverse sections, with an elliptical leading edge on each fin.
// Local +X is forward. Dimensions are fractions of body length or wingspan.
function sculpt(){
  const positions=[],colors=[],index=[],rgb=new T.Color();
  function loft(rows,n,map,tone,reverse=false){
    const start=positions.length/3;
    rows.forEach((row,i)=>{
      for(let j=0;j<n;j++){
        const u=Math.cos(j*TAU/n),v=Math.sin(j*TAU/n);
        positions.push(...map(row,u,v));
        rgb.set(typeof tone==='number'?tone:tone(row,u,v));
        colors.push(rgb.r,rgb.g,rgb.b);
        if(i){
          const a=start+(i-1)*n+j,b=start+(i-1)*n+(j+1)%n;
          if(reverse)index.push(a,a+n,b,b,a+n,b+n);
          else index.push(a,b,a+n,b,b+n,a+n);
        }
      }
    });
  }
  // Section tuples are [axis, centre, radius, half-width, offset].
  function body(rows,color,n=16){
    loft(rows,n,([x,y,r,w,z=0],u,v)=>[x,y+r*u,z+w*v],color);
  }
  function dorsal(rows,color,n=10){
    loft(rows,n,([y,x,r,w,z=0],u,v)=>[x+r*u,y,z+w*v],color,rows[0][0]<rows[1][0]);
  }
  function wing(rows,color,side,n=12){
    loft(rows,n,([z,x,r,w,y=0],u,v)=>[x+r*u,y+w*v,z*side],color,side<0);
  }
  function eye(x,y,z,r,color=0x03090c){
    body([-1,-.7,0,.7,1].map(j=>[x+r*j,y,r*Math.sqrt(1-j*j),r*Math.sqrt(1-j*j),z]),color,8);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(index);g.computeVertexNormals();return g;
  }
  return {body,dorsal,wing,eye,finish};
}

function shark(whale){
  const {body,dorsal,wing,eye,finish}=sculpt();
  const back=whale?0x153747:0x315262,belly=whale?0x8eacaf:0xb8ced4;
  body([[-.434,0,0,0],[-.415,0,.012,.013],[-.366,0,.011,.01],[-.29,0,.023,.017],
    [-.19,0,.041,.031],[-.09,.001,.064,.051],[0,.003,.077,.067],[.11,.002,.084,.077],
    [.21,0,.078,.075],
    ...(whale?[[.31,-.009,.064,.085],[.375,-.01,.049,.093],[.412,-.006,.031,.084],
      [.433,-.006,.019,.064],[.439,-.006,0,0]]:
      [[.29,.001,.064,.06],[.36,.004,.044,.043],[.431,.003,.013,.019],[.455,0,0,0]])
  ],(row,u)=>u<-.29?belly:back,24);
  dorsal([[.048,-.007,.085,.018],[.092,-.013,.049,.015],[.136,-.027,.027,.009],
    [.17,-.046,.011,.004],[.177,-.056,0,0]],back);
  for(const s of sides){
    wing([[.049,.119,.074,.016,-.023],[.099,.108,.05,.011,-.029],
      [.16,.074,.037,.007,-.042],[.219,.029,.02,.004,-.056],[.25,-.008,0,0,-.058]],
      (row,u,v)=>v<-.26?belly:back,s);
    wing([[.023,-.121,.046,.009,-.035],[.071,-.147,.021,.006,-.046],[.094,-.177,0,0,-.048]],back,s);
    dorsal([[.014*s,-.245,.038,.01],[.04*s,-.249,.019,.007],[.061*s,-.266,0,0]],back);
    const reach=s>0?1:.71;
    dorsal([[0,-.4,.028,.012],[s*.048,-.424,.03,.01],[s*.137*reach,-.475,.022,.006],
      [s*.192*reach,-.512,.013,.003],[s*.207*reach,-.529,0,0]],back);
    eye(whale?.369:.346,whale?-.01:.012,(whale?.092:.046)*s,.0062);
    // Five recessed gill lines curving around the shoulder.
    for(let i=0;i<5;i++){
      const x=.186+i*.014,w=.0758+(whale?.0012:-.0017)*Math.max(0,i-1.5);
      dorsal([[-.036,x+.005,0,0,s*w*.91],[-.021,x,.0016,.0016,s*w*.97],
        [0,x-.003,.0018,.0018,s*w],[.028,x+.002,0,0,s*w*.944]],0x09151f,5);
    }
    if(whale)wing([[0,.438,.003,.0027,-.009],[.045,.434,.003,.0025,-.01],
      [.074,.422,.001,.001,-.012]],0x070e17,s,6);
    else wing([[0,.363,.003,.0025,-.038],[.028,.349,.0028,.0025,-.036],
      [.049,.315,.001,.001,-.022]],0x101520,s,6);
  }
  return finish();
}

function manta(){
  const {body,wing,eye,dorsal,finish}=sculpt();
  const dark=0x14232c,white=0xaac4c8;
  for(const s of sides){
    wing([[0,.005,.223,.057],[.075,.019,.208,.051],[.117,.028,.189,.039],
      [.174,.007,.15,.028],[.26,-.024,.105,.021],[.353,-.049,.066,.014],
      [.47,-.079,.025,.006],[.516,-.094,0,0]],
      ([z],u,v)=>v<-.24&&z<.36&&u>-.85?white:
        z>.06&&z<.14&&u>.22&&u<.82&&v>0?0x78989b:dark,s,20);
    // Rolled cephalic fins bracket the mouth.
    body([[.164,0,.026,.022,.087*s],[.21,-.007,.024,.017,.091*s],
      [.255,-.022,.016,.014,.081*s],[.285,-.012,.009,.011,.065*s],
      [.291,-.007,0,0,.061*s]],dark);
    eye(.19,.014,.11*s,.011);
    wing([[0,.218,.01,.017,-.012],[.052,.218,.011,.015,-.012],
      [.087,.213,0,0,-.009]],dark,s);
    for(let i=0;i<5;i++){
      const x=.12-i*.022,y=.052*Math.sqrt(1-(x/.23)**2);
      wing([[.04,x,0,0,-y*1.12],[.068,x-.005,.0023,.002,-y*1.05],
        [.107,x+.006,0,0,-y*.91]],dark,s,5);
    }
  }
  dorsal([[.016,-.17,.036,.011],[.047,-.17,.016,.007],[.071,-.186,0,0]],dark);
  const whip=[];
  for(let i=0;i<=14;i++)whip.push([-.69+i*.036,.012*Math.sin(i*.36),.001+i*.00043,.001+i*.00043]);
  body(whip,dark,7);
  return finish();
}

function baitfish(){
  const {body,dorsal,finish}=sculpt();
  body([[-.34,0,0,0],[-.25,0,.04,.033],[.11,0,.137,.071],[.292,0,.091,.056],[.414,0,0,0]],
    (_,u)=>u>.4?0x255966:0xc0e5ea,6);
  for(const s of sides)dorsal([[0,-.303,.06,.019],[.181*s,-.483,0,0]],0xafbc60,4);
  return finish();
}

function population({scene,materials},uniforms,rand){
  // One draw per species; no gameplay RNG, timers or per-frame allocations.
  const object=new T.Object3D(),schools=[];
  function school(mesh,key,count){
    const group=new T.InstancedMesh(mesh,materials.all[key],count);
    group.name='Blue Hour / '+key;
    group.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.boundingSphere=new T.Sphere(new T.Vector3(0,6,0),22);
    scene.add(group);schools.push(group);
    return group;
  }
  function place(group,i,x,y,z,yaw,roll,pitch,size){
    object.position.set(x,y,z);
    object.rotation.set(roll,yaw,pitch,'YZX');
    object.scale.setScalar(size);object.updateMatrix();
    group.setMatrixAt(i,object.matrix);
  }
  const whale=school(shark(true),'whale',1),blues=school(shark(false),'shark',4);
  const rays=school(manta(),'ray',3),shoal=school(baitfish(),'shark',224);
  const silver=[];
  for(let i=0;i<shoal.count;i++){
    silver.push({angle:rand()*1.81,r:.59+rand()*.39,h:rand()-.5,size:.275+rand()*.18});
  }
  let last=-1;
  return age=>{
    if(age===last)return;
    last=age;uniforms.tide.value=age;
    const t=age*.191-.147,x=6.7*Math.sin(t),z=6.72+4.47*Math.cos(t);
    const yaw=Math.atan2(4.47*Math.sin(t),6.7*Math.cos(t));
    place(whale,0,x,7.71+.17*Math.sin(t*1.7),z,yaw,.06,.018*Math.cos(t*1.7),12.7);
    uniforms.hero.value.set(x,z,Math.cos(yaw),-Math.sin(yaw));
    for(let i=0;i<3;i++){
      const t=.184*age+i*2.33;
      place(rays,i,6*Math.sin(t),7.44+.58*Math.cos(t+i),-7.52+3.9*Math.cos(t),
        Math.atan2(3.9*Math.sin(t),6*Math.cos(t)),.16,-.076*Math.sin(t+i),i?3.83:6.7);
    }
    let n=0;
    for(const sx of sides)for(const sz of sides){
      const t=.33*age+n*2.11,x=8*sx,z=8.9*sz;
      place(blues,n,x+2.25*Math.sin(t),3.85+.22*Math.sin(2*t),z+4.86*Math.cos(t),
        Math.atan2(4.86*Math.sin(t),2.25*Math.cos(t)),.139,.06*Math.cos(2*t),3.96);
      for(let j=n*56;j<(n+1)*56;j++){
        const b=silver[j],q=b.angle+t*1.27,nx=Math.sin(q),nz=Math.cos(q);
        place(shoal,j,x+3.5*b.r*nx,5.36+b.h*.78+.25*nz,z+6.2*b.r*nz,
          Math.atan2(6.2*nx,3.5*nz),.16*Math.cos(q),-.11*nx,b.size);
      }
      n++;
    }
    for(const group of schools)group.instanceMatrix.needsUpdate=true;
  };
}

// Rocky reef shelves, old mooring tackle, gorgonians and eelgrass sit
// beneath the four schools. Leave a band of open blue at eye height.
function garden({k,scene},uniforms,rand){
  const {put,rod,at,ring}=k;
  const rock=new T.DodecahedronGeometry(1,0);
  const m='reef',dust=[];
  function branch(u,y,z,angle,length,depth,tone){
    const x=u+Math.sin(angle)*length,v=y+Math.cos(angle)*length;
    rod([u,y,z],[x,v,z+.01],length*.155,tone,m,depth?.62:.15,5);
    if(!depth)return;
    for(const j of sides)branch(x,v,z+.01,angle*.68+j*(.31+rand()*.49),
      length*(.49+rand()*.33),depth-1,tone);
  }
  function kelp(){
    const p=[],index=[];
    for(let i=0;i<10;i++){
      const t=i/9,w=.015+.047*Math.sin(PI*t);
      for(const s of sides)p.push(.1*Math.sin(i*.8)+.2*t,t,s*w);
      const j=i*2;
      if(j)index.push(j-2,j-1,j,j-1,j+1,j);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(index);g.computeVertexNormals();
    return g;
  }
  const blade=kelp();
  for(const sx of sides)for(const sz of sides){
    for(let j=0;j<11;j++){
      const x=(6+4*rand())*sx,z=(4+10*rand())*sz;
      const r=.45+rand()*.72,c=rand()<.5?0x365669:0x17405b;
      put(rock,x,1.31,z,r*1.42,r*.93,r,c,m,rand()*PI,.11);
      for(let i=0;i<6;i++)put(rock,x+rand()*2-1,1.29,z+rand()*2-1,
        .21+rand()*.35,rand()*.48,.25+rand()*.28,c,m,rand()*PI,.4);
      for(let i=0;i<12;i++)put(blade,x+rand()*1.2-.6,1.32,z+rand()*1.2-.6,1,
        .49+rand()*1.46,1,rand()<.5?0x3e8761:0x7da662,m,rand()*TAU,.39*(rand()-.5));
      if(j%2===0)at(x,1.46+r*.38,z,rand()*TAU,()=>{
        branch(0,0,0,rand()-.5,.37,4,j%4?0xeb9782:0xf3be6c);
      });
    }
    for(let i=0;i<228;i++)dust.push(
      (i<78?4.91+rand()*.32:4.48+rand()*7)*sx,rand(),(i<78?10+rand()*.45:2.5+rand()*13)*sz);
  }
  at(-5.46,1.22,-5.45,1.18,()=>{
    const c=0x6b7a79;
    ring(.38,1.86,0,.206,.059,c,m);
    rod([0,0,0],[.38,1.72,0],.112,c,m,.7);
    rod([-.44,1.41,0],[1.04,1.13,0],.095,c,m);
    for(const s of sides){
      rod([0,0,0],[s*.53,.19,0],.113,c,m);
      rod([s*.53,.19,0],[s*.71,.48,0],.11,c,m,.61);
      rod([s*.71,.43,0],[s*.64,.74,0],.153,c,m,.05,4);
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  g.boundingSphere=new T.Sphere(new T.Vector3(0,6,0),21);
  const bubbles=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float tide;
      varying float fade;
      void main(){
        float rise=fract(position.y+tide*(.08+.021*position.y));
        vec3 p=vec3(position.x+.067*sin(position.y*91.+tide),1.3+9.5*rise,position.z);
        vec4 v=modelViewMatrix*vec4(p,1.);
        fade=.49*sin(3.1416*rise);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((24.+44.*position.y)/max(1.,-v.z),1.,13.);
      }
    `,
    fragmentShader:`
      varying float fade;
      void main(){
        float d=length(gl_PointCoord-.5);
        float a=1.-smoothstep(.04,.14,abs(d-.36));
        gl_FragColor=vec4(.63,.91,1.,fade*a);
      }
    `
  }));
  bubbles.name='Aeration';
  scene.add(bubbles);
}
