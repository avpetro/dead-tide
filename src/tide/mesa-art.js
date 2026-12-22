// Red Mesa. Local +Z is the boresight. A copy of the same azimuth
// carriage and articulated reflector runs on each of the five bearings.
import * as T from 'three';
import {seed,workshop,TAU,H,PI,paper} from 'tide/scenery.js';
import {entrances} from 'tide/director.js';
const sides=[-1,1],iron=0x28383f,salt=0xf5efe0,cyan=0x62eeff,red=0xc7471d,
  zinc=0x8ea09e,petrol=0x356373,brass=0xd6a54d,ink=0x131c1e,stone=0xc2ab88;
const fg='#fff1d6',bg='#23383c',tag='#ae3c18';
const {sin,cos,abs}=Math;
const beam=(k,a,b,w,c)=>k.rod(a,b,w,c,'trim',1,4,true);
function surface(){
  const p=[],c=[],tone=new T.Color();
  function face(a,b,d,e,color,gain=1){
    tone.set(color).multiplyScalar(gain);
    for(const q of e?[a,b,d,a,d,e]:[a,b,d]){
      p.push(...q);c.push(tone.r,tone.g,tone.b);
    }
  }
  function bake(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.computeVertexNormals();
    return g;
  }
  return {face,bake};
}

// Separate paraboloid panels sit in dark beds. A double wheel of
// Warren trusses, four feed struts, a prime focus cabin and a pair of
// counterweights rotate together round the common trunnion axis.
function reflector(k){
  const {cyl,box,ring}=k,rand=seed(83476);
  const bowl=surface(),uv=[],N=48,R=13,D=3.66,base=4.6,focus=base+R*R/(4*D);
  const pt=(r,i,offset=0)=>{
    const t=TAU*i/N;
    return [r*cos(t),r*sin(t),base+D*(r/R)**2+offset];
  };
  const line=(a,b,r,c=iron)=>beam(k,a,b,r,c);
  const radii=[.9,2.2,3.8,5.6,7.4,9.3,11.2,R];
  for(let i=0;i<N;i++){
    for(let j=1;j<radii.length;j++){
      const r=radii[j-1],s=radii[j],a=pt(r,i),b=pt(s,i),c=pt(s,i+1),d=pt(r,i+1);
      bowl.face(a,b,c,d,0xf5f4ec,.89+.17*rand());
      bowl.face(d,c,b,a,0xabb9b6,.86+.09*rand());
      for(let back=0;back<2;back++)uv.push(0,0,0,1,1,1,0,0,1,1,1,0);
    }
    line(pt(R,i),pt(R,i+1),.15,salt);
    if(i%2)continue;
    const out=pt(R,i,-.14),mid=pt(8.8,i,-2.35),inboard=pt(3.3,i,-2.16);
    line(pt(9.3,i,-.11),out,.105,salt);
    line(mid,out,.18,salt);line(mid,pt(R,i+2,-.14),.103,salt);
    line(mid,pt(9.3,i,-.11),.105,salt);line(mid,pt(5.6,i,-.14),.105,zinc);
    line(mid,inboard,.21,salt);line(mid,pt(3.3,i+2,-2.16),.095,zinc);
    line(inboard,pt(5.6,i,-.14),.11,salt);
    line(mid,pt(8.8,i+2,-2.35),.14,zinc);
    line(inboard,pt(3.3,i+2,-2.16),.21,iron);
  }
  const panels=bowl.bake();
  panels.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  k.put(panels,0,0,0,1,1,1,0xffffff,'reflector');
  const axial=(z,r,h,c,scale=1)=>cyl(0,0,z,r,h,c,'trim',24,scale,0,H);
  axial(1.45,3.42,3.45,petrol);axial(3.82,2.12,1.7,iron,.59);
  axial(4.76,1.3,.27,iron);axial(5.1,.8,.54,zinc,.62);
  for(let i=6;i<N;i+=N/4){
    const a=pt(10.92,i,.04),p=[.84*cos(TAU*i/N),.84*sin(TAU*i/N),focus+.12];
    line(a,p,.205);line(pt(10.92,i+.6,.04),p,.108,zinc);
    line(a,pt(10.92,i+.6,.04),.32,red);
  }
  axial(focus-.83,1.32,.68,iron,.68);
  axial(focus+.12,.94,1.27,red);
  axial(focus+.78,1.01,.19,zinc);axial(focus+1,.57,.36,iron,.69);
  for(const j of sides){
    const x=2.58*j;
    for(const h of sides)line([x,h*1.93,2.6],[x,0,-5.19],.46,zinc);
    box(x,0,-4.58,1.92,2.52,2.54,iron,'trim');
    for(let q=0;q<4;q++)box(x,0,-5.35+q*.54,2.02,2.65,.14,zinc,'trim');
    ring(j*3.55,0,0,3,.18,iron,'trim',H);
    for(let q=0;q<8;q++)line([3.55*j,0,0],[3.55*j,3*cos(q*PI/4),3*sin(q*PI/4)],.19,salt);
  }
  cyl(0,0,0,1.1,9.9,iron,'trim',18,1,0,0,H);
}

// A guard rail leaves enough room for the counterweight to swing.
function carriage(k){
  const {box,cyl,ring}=k;
  cyl(0,.34,0,5.28,.68,iron,'trim',32);
  cyl(0,.82,0,5.46,.38,salt,'trim',32);
  cyl(0,1.56,0,4.35,1.18,petrol,'trim',20,.86);
  for(const y of [1.57,2.11])ring(0,y,0,5.27,.036,brass,'trim',0,H,0,32);
  for(let i=0;i<24;i++){
    const t=TAU*i/24;
    box(5.27*cos(t),1.53,5.27*sin(t),.067,1.18,.067,brass,'trim');
  }
  for(const j of sides){
    const x=j*4.35;
    for(const h of sides){
      beam(k,[x,1,h*2.31],[x,10.5,0],.84,salt);
      beam(k,[x,1,h*2.31],[x,4.39,-h*1.47],.21,zinc);
      beam(k,[x,4.39,h*1.47],[x,7.37,-h*.81],.19,zinc);
    }
    box(x,4.39,0,.62,.52,3.12,iron,'trim');
    cyl(x,10.5,0,1.63,1.24,salt,'trim',24,1,0,0,H);
    cyl(j*5,10.5,0,1.29,.14,red,'trim',20,1,0,0,H);
    cyl(j*5.14,10.5,0,.65,.23,iron,'trim',16,1,0,0,H);
    for(const d of sides)box(x+j*.47,5,0.37*d,.07,7.87,.06,iron,'trim');
    for(let n=0;n<=18;n++)box(x+j*.46,1.38+n*.39,0,.06,.05,.78,zinc,'trim');
  }
}

// The yard has one cached sun map. A moving bowl crosses its own old
// shadow. On the dish alone, project the cabin and support rods along
// the current sun vector in local space instead of rebaking the yard.
function feedShadows(shader){
  const vary='varying vec3 vDish, vBeam;\n';
  shader.vertexShader='uniform vec3 skyKey;\n'+vary+shader.vertexShader
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vDish=position;
      vBeam=normalize(skyKey*mat3(modelMatrix));
    `);
  shader.fragmentShader=vary+`
    float beamCover(vec3 start,vec3 endPt,float width){
      vec3 span=endPt-start,delta=vDish-start;
      vec3 flatSpan=span-dot(span,vBeam)*vBeam;
      float along=clamp(dot(delta,flatSpan)/max(.001,dot(flatSpan,flatSpan)),0.,1.);
      vec3 q=span*along-delta;
      float proj=dot(q,vBeam);
      float edge=length(q-proj*vBeam);
      float blur=max(.065+.006*max(0.,proj),.93*fwidth(edge));
      return step(0.,proj)*(1.-smoothstep(width-blur,width+blur,edge));
    }
  `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    float coverage=beamCover(vec3(0.,0.,15.78),vec3(0.,0.,16.62),1.12);
    for(int i=0;i<4;i++){
      vec2 dir=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);
      coverage=max(coverage,beamCover(vec3(dir*7.722,7.22),vec3(dir*.594,16.26),.147));
    }
    reflectedLight.directDiffuse*=1.-.86*coverage;
    reflectedLight.directSpecular*=1.-.95*coverage;
  `);
}

function dishes({scene,a,k,materials}){
  // Filter the gaskets and bolt heads with the panel's own mip chain.
  // Fine wire geometry here would sparkle badly at the opposite gate.
  const reflectorMat=materials.plain('reflector',.57,.14);
  reflectorMat.onBeforeCompile=feedShadows;
  reflectorMat.map=paper(128,128,c=>{
    c.fillStyle='#757775';c.fillRect(0,0,128,128);
    c.fillStyle='#dedfd8';c.fillRect(2,2,124,124);
    c.fillStyle='#eeeeeb';c.fillRect(4,4,120,120);
    c.fillStyle='#53585a';
    for(const x of [7,121])for(const y of [7,64,121])c.fillRect(x,y,2,2);
  });
  function piece(name,draw){
    const g=new T.Group(),b=workshop(g,materials);
    draw(b);b.flush(name);return g;
  }
  const yoke=piece('Azimuth track',carriage),dish=piece('Counterbalanced reflector',reflector);
  dish.traverse(o=>{if(o.material===reflectorMat)o.receiveShadow=false});
  const bearings=[[a.hall.x,5.65,a.hall.z,1,-.43,.49]];
  for(const b of a.props.filter(b=>b.detail==='mount'))
    bearings.push([b.x,b.h,b.z,.62,b.skin===3?-1.08:-.26,.56]);
  for(const [x,z] of [[40,-64],[-64,16]]){
    k.cyl(x,4,z,5,8.1,stone,'cement',12,.9);
    k.cyl(x,6.27,z,4.64,.93,red,'trim',12);
    bearings.push([x,8,z,.8,-.61,.53]);
  }
  const tracks=bearings.map(([x,y,z,s,heading,elevation],i)=>{
    const pan=yoke.clone(),tilt=dish.clone();
    pan.scale.setScalar(s);pan.position.set(x,y,z);scene.add(pan);
    tilt.position.y=10.5;pan.add(tilt);
    return {pan,tilt,heading,elevation,phase:i*.24};
  });
  function track(time){
    for(const q of tracks){
      // Slow continuous sweeps never swing the rim into a building.
      q.pan.rotation.y=q.heading+.35*sin(time*.091+q.phase);
      q.tilt.rotation.x=-q.elevation+.09*sin(time*.128-q.phase);
    }
  }
  track(0);
  return track;
}

// Continuous beds of sandstone, with the same vertical fractures cut
// through successive layers. Resistant red beds form shelves above talus.
function sandstone(materials){
  const r=seed(978892),grid=Float32Array.from({length:65536},()=>r()-.5);
  function noise(u,v,w,h){
    const x=u*w,y=v*h,i=Math.floor(x),j=Math.floor(y);
    const a=i&(w-1),b=(i+1)&(w-1),d=(j&(h-1))*256,e=((j+1)&(h-1))*256;
    const s=x-i,t=y-j;
    return ((1-s)*grid[a+d]+s*grid[b+d])*(1-t)+((1-s)*grid[a+e]+s*grid[b+e])*t;
  }
  const mat=materials.plain('mesaStone',.95);
  mat.map=paper(512,512,(ctx,w,h)=>{
    const im=ctx.createImageData(w,h);
    for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
      const u=i/w,v=j/h,erosion=noise(u,v,8,8),fine=noise(u,v,64,64);
      const y=v+.036*erosion+.004*fine,x=u+.051*erosion+.008*fine;
      const veins=noise(x,y,32,4)+.24*noise(x,y,64,16);
      const grain=28*(r()-.5)+31*fine;
      const light=193+grain+67*erosion+39*noise(x,y,4,64)+41*noise(x,y,8,128)
        +139*Math.min(0,veins+.093)-63*Math.max(0,1-abs(veins)*24);
      im.data[k]=light;im.data[k+1]=light;im.data[k+2]=light;im.data[k+3]=255;
    }
    ctx.putImageData(im,0,0);
  });
  mat.map.wrapS=mat.map.wrapT=T.RepeatWrapping;
  mat.bumpMap=mat.map;mat.bumpScale=.18;mat.userData={unit:10.2,gain:1.71};
}
function butte(k,rand,x,z,w,d,h,near=false){
  const m=surface(),n=near?16:Math.max(31,Math.ceil((w+d)*.73)),cols=[];
  for(let i=0;i<n;i++){
    const t=(i+.48*rand())*TAU/n;
    const project=a=>Math.sign(a)*abs(a)**(near?.43:.73);
    const fault=near?.96+.055*rand():1.11-.37*rand()**3;
    cols.push([project(cos(t))*fault,project(sin(t))*fault,
      (cos(t+.6)*.024+sin(t*3)*.008)+.013*rand(),fault**2]);
  }
  const beds=near?[
    [-.08,1],[.32,.98,0x923f27],[.39,.95,0xb5643b],[.45,1,0x71342d],
    [.79,.96,0xbb5d33],[.92,.89,0xcd7040],[1,.74,0xdc8851]
  ]:[
    [-.08,1.36],[.28,.86,0xab5639],[.41,.81,0x873a2e],[.43,.78,0xc8724c],
    [.5,.74,0x934534],[.515,.79,0x9b4029],[.69,.78,0xbf5935],[.704,.77,0xd57745],
    [.718,.76,0xa54d32],[.9,.745,0xca6337],[.92,.71,0xd87e53],[.943,.68,0x9a4031],
    [.956,.71,0xa44f37],[.995,.68,0xd77846],[1,.56,0xe28a53]
  ];
  let last;
  for(const [y,r,c] of beds){
    const row=cols.map(([u,v,tilt,hard])=>{
      const s=r*(.975+.054*rand());
      const cut=near?0:y**4*.07*(hard-.84);
      return [w*.51*s*u,(y+tilt+cut)*h,d*.51*s*v];
    });
    if(last)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      m.face(last[i],row[i],row[j],last[j],c,cols[i][3]*(.92+.12*rand()));
    }
    last=row;
  }
  for(let i=0;i<n;i++)m.face(last[i],[0,h,0],last[(i+1)%n],null,0xd88550);
  k.put(m.bake(),x,0,z,1,1,1,0xffffff,'mesaStone');
}

function range(k,rand){
  for(const [x,z,w,d,h] of [
    [-56,-87,56,37,24],[-35,-93,25,29,36],[-17,-84,13,16,29],[-28,-76,8,12,21],
    [-14,-80,7,8,17],[-22,-72,4,7,18],[-30,-80,6,6,24],[-33,-72,8,8,11],
    [-5,-96,17,12,8],[20,-103,29,17,7],[68,-88,54,27,30],[86,-65,35,27,21],
    [64,-68,16,11,18],[73,-67,11,12,27],[51,-74,11,7,13],[21,-93,9,11,13],
    [82,-43,25,24,32],[95,-26,31,42,16],[82,8,20,44,10],[80,47,26,32,24],
    [60,79,32,27,17],[33,83,12,18,23],[11,83,39,31,30],[-17,75,30,15,13],
    [-59,75,49,24,21],[-86,55,19,18,24],[-95,18,28,64,15],
    [-82,-30,24,49,30],[-79,-51,24,18,19]
  ])butte(k,rand,x,z,w,d,h);
  k.flush('Escarpment',false);
}

function yucca(k,rand,x,z,h){
  const m=surface(),base=[0,0,0];
  for(let i=0;i<20;i++){
    const t=i*2.4,r=(.18+.64*i/20)*(.8+.3*rand()),u=sin(t),v=cos(t);
    const y=.91-i*.035+rand()*.13,tip=[u*r,y,v*r];
    const mid=[u*r*.38,y*.61,v*r*.38],c=i<6?0xabb373:i<14?0x717d52:0x886c38;
    for(const j of sides){
      const q=[mid[0]+v*.036*j,mid[1]+.028,mid[2]-u*.036*j];
      m.face(base,mid,tip,q,c);m.face(base,q,tip,mid,c,.84);
    }
  }
  k.put(m.bake(),x,0,z,h,h,h,0xffffff,'paint');
  k.shade(x,.016,z,h*1.4,h);
}
function desertPlants(k,a,rand){
  // Clumps interrupt the windward foot of cover. Nothing taller than a
  // boot outside the cover footprint in the playable yard.
  const stoneMesh=new T.DodecahedronGeometry(1,0);
  for(const b of a.props){
    if(!['outcrop','berm','mount','transformer','baffle'].includes(b.detail))continue;
    const ox=b.x-b.w*.46,oz=b.z+b.d*.44;
    for(let i=0;i<(b.detail==='outcrop'?17:6);i++){
      const x=ox+rand()*2.5-1.4,z=oz+rand()*1.3-.55,r=.05+rand()**2*.21;
      k.put(stoneMesh,x,r*.22,z,r,r*.64,r*.88,i%3?0x8f472f:0xc1754e,'paint',i);
      k.shade(x,.014,z,r*3.2,r*2.7);
    }
    if(b.detail==='outcrop'){
      yucca(k,rand,ox,oz,1.26);yucca(k,rand,ox-.29,oz+.42,.52);
    }else yucca(k,rand,ox-.21,oz+.18,.42);
  }
  // Tall multi-armed cacti stay beyond the playable rim.
  const green=0x466647;
  for(const [x,z,h] of [[-57,-14,5],[58,14,6],[-58,32,4],[2,-59,6],[-7,-58,4],
    [-53,-47,4],[26,-56,5],[59,-28,6],[45,57,3],[12,56,6],[7,57,3],[-39,56,5]]){
    k.at(x,0,z,rand()*PI,()=>{
      k.cyl(0,h*.47,0,.32,h,green,'paint',10,.85);
      k.bulb(0,h*.97,0,.27,.3,.27,green);
      for(const s of sides){
        const y=h*(.51+rand()*.14),x=s*.78,d=h*(.19+rand()*.16);
        k.rod([0,y-.22,0],[x,y,0],.19,green,'paint');
        k.cyl(x,y+d/2,0,.21,d,green,'paint',8,.85);
        for(const top of [y,y+d])k.bulb(x,top,0,.18,.2,.18,green);
      }
    });
  }
}

function boundary({k,a,light}){
  const {box,at,cyl,sign}=k;
  const gates=entrances(a).gates;
  for(const g of gates)at(g.x,0,g.z,Math.atan2(g.dx,g.dz),()=>{
    for(const j of sides){
      const x=j*2.5;
      box(x,1.82,0,.56,3.64,.73,stone,'cement');
      box(x,1.2,0,.58,.31,.76,red,'trim');
      beam(k,[x,2.36,0],[j*1.48,3.47,0],.13,iron);
      box(j*1.25,3.45,.37,.19,.24,.08,0xff5619,'glow');
    }
    box(0,3.52,0,5.78,.54,.65,iron,'trim');
    box(0,3.83,0,5.86,.11,.75,red,'trim');
    sign(g.name.toUpperCase(),0,3.5,.339,2.14,.38,bg,fg,'Cond');
    light.lamp(0,3,.6,4,0xff9d51,1.8);
  });
  for(let s=0;s<4;s++){
    const nx=Math.round(sin(s*H)),nz=Math.round(cos(s*H));
    const stops=gates.filter(g=>g.dx===nx&&g.dz===nz).map(g=>nz*g.x-nx*g.z).sort((a,b)=>a-b);
    at(0,0,0,s*H,()=>{
      let from=-51.42;
      for(const stop of [...stops,53.92]){
        const to=stop-2.5,w=to-from,m=(from+to)/2;
        if(w>.1){
          box(m,.68,-51.37,w,1.45,.49,0xb57553,'cement');
          box(m,1.38,-51.37,w,.13,.56,stone,'cement');
          const n=Math.ceil(w/3);
          for(let j=0;j<=n;j++){
            const x=from+j*w/n;
            box(x,1.38,-51.37,.18,2.82,.2,iron,'trim');
            cyl(x,2.89,-51.37,.066,.38,iron,'trim',5);
          }
          for(const y of [1.68,2.13,2.61])box(m,y,-51.37,w,.23,.11,petrol,'trim',0,.23);
          box(m,3,-51.37,w,.044,.046,brass,'trim');
        }
        from=stop+2.5;
      }
    });
  }
}

// Narrow bands of inlaid copper on the three actual fence paths. The
// shoulder stripes point inwards on both sides of the electrical hazard.
function conductors(k,tips){
  const {at,plane,box}=k;
  tips.forEach((a,i)=>{
    const b=tips[(i+1)%3],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    at((a.x+b.x)/2,0,(a.z+b.z)/2,Math.atan2(dx,dz),()=>{
      plane(0,.024,0,.49,d-.65,iron,'trim',0,-H);
      for(const s of sides){
        plane(s*.124,.029,0,.054,d-1,0xd28445,'brass',0,-H);
        for(let j=-7;j<=7;j+=7)for(let n=-2;n<=2;n++)
          plane(s*.54,.027,j+n*.4,.48,.15,brass,'paint',s*.56,-H);
      }
      for(let j=-9;j<=9;j+=3){
        box(0,.019,j,.51,.033,.16,ink,'trim');
        plane(0,.037,j,.28,.057,cyan,'glow',0,-H);
      }
    });
  });
}
function ground({a,k,materials},rand){
  const {box,plane,shade}=k;
  plane(0,-.048,0,245,245,0xc3794f,'plaster',0,-H);
  for(const b of a.strips){
    if(b.detail==='rail')continue;
    const {w,d,x,z}=b;
    shade(x,-.026,z,w+2,d+2,true);
    plane(x,-.017,z,w,d,0x735245,'cement',0,-H);
    const nx=Math.round(w/5),nz=Math.round(d/5);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)
      plane(x-w/2+w*(i+.5)/nx,.002,z-d/2+d*(j+.5)/nz,w/nx-.04,d/nz-.04,
        [0xc9b59d,0xd6c1ab,0xd3c3ae,0xcab8ab][Math.floor(rand()*4)],'cement',0,-H);
  }
  // Weathered switchyard stencils. The terminal circles and the klaxon
  // target are on the floor so they remain readable from the rooftops.
  const stencil=materials.plain('mesaStencil');
  stencil.map=paper(512,512,c=>{
    c.strokeStyle=c.fillStyle='#ffe9ba';c.lineWidth=10;
    c.beginPath();c.arc(256,256,242,0,TAU);c.stroke();
    c.save();c.translate(256,256);
    for(let i=0;i<36;i++){
      c.fillRect(-3,215,6,22);
      if(i%9===0){
        c.beginPath();c.moveTo(-31,237);c.lineTo(0,191);c.lineTo(31,237);c.fill();
      }
      c.rotate(TAU/36);
    }
    c.restore();
    for(let i=0;i<5600;i++)c.clearRect(rand()*512,rand()*512,rand()*6,rand()*5);
  });
  stencil.transparent=true;stencil.depthWrite=false;
  for(const b of a.props.filter(b=>b.detail==='emitter'))plane(b.x,.015,b.z,5,5,0xffba4b,'mesaStencil',0,-H);
  const lure=a.alarm.target;
  plane(lure.x,.015,lure.z,4.1,4.1,salt,'mesaStencil',0,-H);
  // A single painted approach leads through the gap between shoulders.
  for(const j of sides){
    plane(6.8+j*3.72,.015,26,.11,18,brass,'paint',0,-H);
    for(let i=0;i<12;i++)plane(6.8+j*4.14,.015,17.38+i*.77,.79,.19,brass,'paint',j*.36,-H);
    for(let i=0;i<3;i++)plane(6.8+j*.69,.014,19.1+i*.89,1.57,.28,salt,'paint',-j*.42,-H);
  }
  // Observatory service railway with gauge bars, two long service ducts
  // and a turnout disappearing through the north apron.
  for(const b of a.strips.filter(b=>b.detail==='rail')){
    const {x,z}=b,span=b.d;
    plane(x,.006,z,3,span,0x7e5744,'cement',0,-H);
    for(let t=b.z0+.23;t<b.z1;t+=.64)box(x,.016,t,2.67,.023,.21,0x6f4937,'wood');
    for(const s of sides){
      box(x+s*.72,.03,z,.09,.08,span,zinc,'trim');
      plane(x+s*1.76,.013,z,.135,span,brass,'paint',0,-H);
    }
  }
  function duct(x,z,dx,dz){
    const span=Math.hypot(dx,dz);
    k.at(x+dx/2,0,z+dz/2,Math.atan2(dx,dz),()=>{
      plane(0,.012,0,.69,span,iron,'trim',0,-H);
      for(let j=-1;j<=1;j++)box(.18*j,.021,0,.092,.05,span-.12,j===1?red:ink,'trim');
      for(let z=1-span/2;z<span/2;z+=1.8)box(0,.049,z,.74,.021,.23,zinc,'trim');
    });
  }
  for(const run of [[13.5,-10.3,0,-10],[-4.3,12,-5.7,0],[-10,12,0,-21],
    [23.35,11,9,0],[32.35,11,0,-18],[32.35,-7,6.65,0],[-10,-9,-14,0]])duct(...run);
  conductors(k,a.mission.tips);
  // Weathered tyre impressions arc away from the level concrete floor.
  for(const [x,z,d,angle] of [[0,33,31,-.24],[-38,-30,35,.12],[44,-8,49,0],[-36,29,34,-.03],[26,-29,32,.02]]){
    k.at(x,0,z,angle,()=>{
      for(const s of sides){
        plane(s*.92,-.034,0,.35,d,0xac623f,'plaster',0,-H);
        plane(s*1.15,-.032,0,.055,d,0xc58957,'plaster',0,-H);
      }
    });
  }
  k.flush('Apron and cable runs',false);
}

function pylon({k,a,light},b){
  const {at,box,cyl,sign,rod}=k,tip=a.mission.tips[b.skin];
  at(b.x,0,b.z,Math.atan2(tip.x-b.x,tip.z-b.z),()=>{
    box(0,.12,0,1.14,.24,1.14,stone,'cement');
    box(0,.92,-.104,.93,1.43,.69,petrol,'iron');
    box(0,.68,.27,.78,.68,.08,iron,'trim');
    sign('48 kV',0,.74,.32,.63,.21,'#eaa825','#19221d','Cond');
    box(0,1.28,.265,.77,.55,.09,red,'trim');
    for(let j=0;j<5;j++)cyl(0,tip.y,.332+.052*j,.174,.046,salt,'trim',12,.91,0,H);
    cyl(0,tip.y,.602,.105,.081,brass,'brass',12,1,0,H);
    cyl(0,tip.y,.644,.069,.011,cyan,'glow',12,1,0,H);
    for(let face=0;face<4;face++)at(0,0,0,face*H,()=>{
      box(.444,1.34,.444,.11,2.21,.11,iron,'trim');
      beam(k,[-.438,1.63,.442],[.438,2.27,.442],.059,zinc);
      box(0,2.56,.46,1,.75,.08,red,'trim');
      k.plane(0,2.56,.509,.94,.7,0xffffff,'pylonID',0,0,0,[b.skin/4,0,1/4,1]);
      beam(k,[.442,2.89,.442],[.11,4.05,.11],.079,iron);
      for(let i=0;i<3;i++){
        const r=.412-.104*i,y=3+.36*i;
        beam(k,[r,y,r],[-r+.104,y+.36,r-.104],.042,zinc);
        beam(k,[r,y,r],[-r,y,r],.052,zinc);
      }
    });
    cyl(0,3.49,0,.077,2.26,iron,'trim',8);
    cyl(0,4.55,0,.109,.16,0xff5528,'glow');
    rod([0,4.27,-.68],[0,4.27,.77],.042,zinc);
    for(let j=-2;j<=2;j++){
      const w=.64-j*.079;
      rod([-w,4.27,j*.31],[w,4.27,j*.31],.023,iron);
    }
    // A softly lit porcelain standoff stays visible when charge is low.
    light.lamp(0,tip.y,.84,2.3,cyan,1.21);
  });
}

function mount(k,b){
  const {box,cyl,sign}=k;
  k.at(b.x,0,b.z,0,()=>{
    box(0,2.4,0,5.3,4.82,5.3,stone,'cement');
    box(0,.41,0,5.8,.84,5.8,iron,'cement');
    box(0,3.86,0,5.36,1.09,5.36,red,'trim');
    cyl(0,5.02,0,2.98,.77,petrol,'trim',24);
    for(let i=0;i<4;i++)k.at(0,0,0,i*H,()=>{
      box(2.54,2.36,2.54,.53,4.73,.53,salt,'cement');
      sign('DISH   0'+b.skin,0,3.87,2.69,3.9,.8,tag,fg,'Cond',0,false,false);
      box(0,2.01,2.68,2.53,1.48,.17,ink,'trim');
      for(let j=0;j<8;j++)box(0,1.4+.17*j,2.82,2.41,.09,.09,petrol,'trim',0,.29);
      for(const j of sides)cyl(1.85*j,1.81,2.74,.083,3.63,j<0?brass:iron,'trim',7);
    });
  });
}

// The receiver floor is a four-way crossover directly underneath the
// bearing. Quartet of analogue racks leave the door axes unobstructed.
function receiverRoom({k,a,light,materials}){
  const hall=a.hall,{box,cyl,plane,sign,at}=k;
  for(const b of hall.pieces){
    box(b.x,b.h*.5,b.z,b.w,b.h,b.d,stone,'cement');
    box(b.x,.57,b.z,b.w+.024,1.14,b.d+.024,petrol,'trim');
  }
  at(hall.x,0,hall.z,0,()=>{
    box(0,.04,0,13.36,.07,13.36,iron,'cement');
    box(0,4.16,0,14.36,.66,14.36,iron,'trim');
    box(0,4.44,0,14.46,.13,14.46,red,'trim');
    box(0,4.63,0,14.59,.22,14.59,salt,'cement');
    cyl(0,5.2,0,5.48,.96,petrol,'trim',32);
    cyl(0,5.2,0,5.52,.18,brass,'trim',32);
    for(const q of hall.doors)at(0,0,0,Math.atan2(q.dx,q.dz),()=>{
      box(0,4.08,7.27,8.95,1.22,.27,iron,'trim');
      sign(q.dz>0?'RED MESA ARRAY':'RECEIVER  /  01',0,4.1,7.42,8.72,1.01,bg,fg,'Cond',0,false,false);
      box(0,3.44,7.1,5.02,.051,.41,0xffdd9f,'glow');
      light.lamp(0,3.27,7.18,4.65,0xffc270,1.8);
      for(const j of sides){
        const x=(q.width/2+.27)*j;
        box(x,1.88,6.87,.53,3.77,.91,salt,'cement');
        box(x,.77,6.87,.55,1.54,.93,red,'trim');
        box(x,.85,7.356,.29,.84,.04,iron,'trim');
        for(let n=0;n<4;n++)box(x,.59+n*.17,7.38,.23,.07,.02,brass,'trim',0,0,j*.42);
        sign('01',j*5.32,2.35,7.022,3.38,1.66,'','#ffb946','Anton',0,false,false);
      }
      plane(0,.086,3.62,2.12,5.79,0x50939a,'trim',0,-H);
      box(0,3.71,3.82,.72,.19,4.74,petrol,'trim');
      for(const j of sides)box(j*.18,3.59,3.83,.086,.042,4.12,cyan,'glow');
      light.lamp(0,3.31,3,6,0x7be1ff,3);
    });
    cyl(0,3.698,0,2.31,.266,iron,'trim',24);
    for(const r of [2.1,1.7])k.ring(0,3.552,0,r,.044,cyan,'glow',0,H,0,32);
    cyl(0,.083,0,1.81,.024,iron,'trim',24);
    cyl(0,.094,0,1.76,.014,0x50939a,'trim',24);
  });
  materials.flat('sweep',paper(256,160,(c,w,h)=>{
    c.fillStyle='#103842';c.fillRect(0,0,w,h);
    c.fillStyle='#285059';
    for(let x=8;x<w;x+=16)c.fillRect(x,5,1,h-10);
    for(let y=8;y<h;y+=16)c.fillRect(5,y,w-10,1);
    c.strokeStyle='#89ffc9';c.lineWidth=2;c.shadowBlur=5;c.shadowColor='#3dffdb';
    c.beginPath();c.moveTo(3,80);
    for(let i=4;i<w-3;i++)c.lineTo(i,80+sin(i*.84)*(9+sin(i*.061)*8+51*Math.exp(-((i-142)**2)/207)));
    c.stroke();c.fillStyle='#afffcd';c.font='bold 15px monospace';c.fillText('1420.4 MHz',12,24);
  }));
  materials.plain('mesaPlate').map=paper(256,384,(c,w,h)=>{
    c.fillStyle='#193541';c.fillRect(0,0,w,h);
    c.textAlign='center';c.fillStyle=fg;c.font='bold 21px monospace';
    c.fillText('ANTENNA GRID',128,40);
    c.strokeStyle='#8ba5aa';c.strokeRect(9,9,w-18,h-18);
    for(let r=30;r<=100;r+=22){
      c.beginPath();c.arc(128,173,r,0,TAU);c.stroke();
    }
    c.strokeStyle=fg;c.lineWidth=4;c.beginPath();
    const points=a.mission.nodes.map(q=>[128+6*(q.x-10),156+6*q.z]);
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();c.stroke();
    points.forEach(([x,y],i)=>{
      c.fillStyle=tag;c.beginPath();c.arc(x,y,21,0,TAU);c.fill();c.stroke();
      c.fillStyle=fg;c.fillText('ABC'[i],x,y+7);
    });
    c.fillStyle='#edb450';c.fillRect(20,297,216,62);
    c.fillStyle=bg;c.fillText('48 kV',128,323);c.font='bold 15px monospace';
    c.fillText('ISOLATE ALL LINES',128,345);
  });
  for(const b of a.props.filter(b=>b.detail==='receiver'))at(b.x,0,b.z,b.x>hall.x?-H:H,()=>{
    box(0,1.18,0,2.62,2.34,1.39,zinc,'trim');
    box(0,1.17,0,2.46,2.1,1.43,ink,'trim');
    for(const s of sides){
      plane(s*1.32,1.39,0,.867,1.3,0xffffff,'mesaPlate',s*H);
      for(let i=0;i<4;i++)box(s*1.313,.28+i*.094,0,.042,.051,.87,iron,'trim');
    }
    for(let j=0;j<3;j++){
      const x=j*.27-.27;
      cyl(x,3.04,-.34,.086,1.6,j===2?red:iron,'trim',8);
      cyl(x,2.4,-.34,.124,.14,brass,'trim',8);
    }
    for(let i=0;i<6;i++){
      box(0,.38+i*.151,.722,2.32,.127,.038,petrol,'trim');
      box(0,.38+i*.151,-.722,2.32,.08,.04,iron,'trim');
      box(1.048,.38+i*.151,.746,.05,.033,.02,i%3?cyan:brass,'glow');
    }
    plane(-.58,1.68,.732,1.03,.69,0xffffff,'sweep');
    for(const x of [.32,.91]){
      cyl(x,1.77,.734,.252,.065,zinc,'trim',16,1,0,H);
      cyl(x,1.77,.775,.046,.042,brass,'trim',8,1,0,H);
      for(let j=0;j<3;j++)cyl(x+.146*cos(j*TAU/3+x),1.77+.146*sin(j*TAU/3+x),.772,.069,.012,ink,'trim',7,1,0,H);
    }
    box(.62,1.28,.732,1,.14,.064,salt,'trim');
    for(let i=0;i<6;i++)box(.29+i*.105,1.29,.773,.093,.088,.054,i===1?red:iron,'trim');
    light.lamp(-.58,1.67,.91,2,cyan,.96);
  });
}

function transformer(k,b){
  const {cyl,box,sign}=k;
  k.at(b.x,0,b.z,0,()=>{
    box(0,.18,0,3.51,.36,2.52,stone,'cement');
    box(0,.98,0,3.04,1.43,1.99,petrol,'iron');
    box(0,1.73,0,3.17,.13,2.17,zinc,'trim');
    for(const s of sides){
      for(let i=0;i<12;i++)box(i*.252-1.39,1.03,s*1.097,.07,1.12,.258,zinc,'trim');
      box(0,1.13,s*1.234,1.48,.33,.026,iron,'trim');
      sign('HIGH VOLTAGE',0,1.13,s*1.25,1.41,.28,'#e6ac34','#281b06','Cond',s>0?0:PI,false);
    }
    cyl(0,2.08,-.56,.31,2.67,petrol,'trim',14,1,0,0,H);
    for(const x of [-1.04,0,1.04]){
      cyl(x,2.09,.41,.093,.64,ink,'trim',8);
      for(let j=0;j<4;j++)cyl(x,1.95+j*.112,.41,.2,.068,0x6f3e2d,'trim',10,.81);
      cyl(x,2.43,.41,.108,.11,brass,'trim',8);
      k.rod([x,2.43,.41],[x,2.26,-.5],.046,iron);
    }
  });
}

function streetCover(k,b){
  const {w,h,d}=b,{box,sign}=k;
  if(b.detail==='crate')k.at(b.x,0,b.z,0,()=>{
    // Reusable shipping cases for sensitive antenna hardware.
    box(0,h/2,0,w,h-.04,d,0x474d42,'iron');
    box(0,h-.24,0,w+.024,.054,d+.024,ink,'trim');
    for(const s of sides){
      const x=s*(w/2-.21);
      box(x,h/2,0,.17,h,d+.05,zinc,'trim');
      box(x,h-.24,d/2+.03,.23,.27,.038,iron,'trim');
      box(x,h-.24,d/2+.06,.083,.2,.04,brass,'trim');
      box(s*w/2,h*.55,0,.034,.23,.77,ink,'trim');
      box(s*(w/2+.01),h*.58,0,.069,.08,.43,zinc,'trim');
    }
    sign('RF   /   FRAGILE',0,h*.44,d/2+.015,1.33,.226,tag,fg,'Cond',0,false);
  });
  if(b.detail==='berm')k.at(b.x,0,b.z,d>w?H:0,()=>{
    const span=Math.max(w,d);
    box(0,.21,0,span,.42,1,stone,'cement');
    box(0,.76,0,span-.04,.84,.62,0xd1b890,'cement');
    for(const s of sides){
      box(0,.47,s*.31,span-.025,.38,.19,stone,'cement',0,-s*.53);
      box(0,.94,s*.309,span-.08,.34,.032,red,'trim');
      for(let x=.5-span/2;x<span/2;x+=.86)
        box(x,.94,s*.327,.25,.26,.024,salt,'trim',0,0,-.49);
    }
  });
  if(b.detail==='baffle')k.at(b.x,0,b.z,0,()=>{
    box(0,h/2,0,w,h,.35,petrol,'iron');
    for(let i=0;i<w;i+=.25)box(.125+i-w/2,h/2,0,.087,h,.417,petrol,'iron');
    for(let i=0;i<=w;i+=3)box(i-w/2,h/2,0,.13,h+.18,.56,iron,'trim');
    box(0,h-.021,0,w,.092,.53,brass,'trim');
    box(0,.36,0,w,.72,d,stone,'cement');
    sign('SERVICE   /   NORTH',0,1.44,d*.49,3.04,.48,bg,fg,'Cond',0,false);
  });
}

// Broad, low streamers beyond the fence. The centre remains visible
// through the whole dust cycle. All sheets share a single draw call.
function wind(scene,rand){
  const map=paper(256,128,(c,w,h)=>{
    for(let i=0;i<120;i++){
      const x=(rand()-.5)*1.46,y=(rand()-.5)*1.4;
      const s=1-Math.hypot(x,y);
      if(s<=0)continue;
      const u=w*.5*(1+x),v=h*.5*(1+y),r=s*60;
      const grad=c.createRadialGradient(u,v,0,u,v,r);
      grad.addColorStop(0,'#fff5e623');grad.addColorStop(1,'#ffefdc00');
      c.fillStyle=grad;c.fillRect(u-r,v-r,r*2,r*2);
    }
  });
  const dust=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map,color:0xefb084,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.42}),24);
  dust.frustumCulled=false;dust.name='Windblown sand';scene.add(dust);
  const pose=new T.Object3D();
  return (time,mode,cam,steady)=>{
    dust.visible=!steady&&mode>0;
    if(!dust.visible)return;
    pose.rotation.y=cam.rotation.y;
    for(let i=0;i<24;i++){
      const t=(i*.618+time*(.016+i%4*.003))%1;
      const x=(t-.5)*145,z=(i%2?1:-1)*(55+i%5*2);
      const swell=sin(PI*t)**.42;
      pose.position.set(x,2.3+.67*sin(i*11+t*19),z);
      pose.scale.set((36+i%7*3)*swell,(11+i%5)*swell,1);
      pose.updateMatrix();dust.setMatrixAt(i,pose.matrix);
    }
    dust.instanceMatrix.needsUpdate=true;
  };
}

function instrument(k,b){
  const {box,plane,cyl,sign}=k,w=Math.max(b.w,b.d),d=Math.min(b.w,b.d),h=b.h;
  k.at(b.x,b.bottom,b.z,(b.d>b.w?H:0)+(b.dir===2?PI:0),()=>{
    const table=b.detail==='chart'||b.detail==='radio';
    const n=table?1:3;
    for(let i=0;i<n;i++){
      const width=w/n-.04,x=((i+.5)/n-.5)*w;
      box(x,h*.5,0,width,h,d-.08,petrol,'trim');
      box(x,h*.67,d/2-.04,width-.12,h*.56,.032,iron,'trim');
      plane(x-width*.16,h*.72,d/2-.014,width*.493,h*.318,0xffffff,'sweep');
      for(let j=0;j<4;j++)
        cyl(x+width*(.21+j%2*.11),h*(.61+(j>>1)*.15),d/2,.047,.11,j===2?red:zinc,'trim',8,1,0,H);
      for(let j=0;j<4;j++)box(x,h*(.13+j*.047),d/2-.038,width*.82,h*.023,.035,ink,'trim');
      for(let j=0;j<5;j++)box(x,h*(.56+j*.058),-d/2+.028,width*.81,h*.032,.035,ink,'trim');
      sign('RMA   /   HF',x,h*.47,d/2-.013,.71,.093,bg,fg,'Cond',0,false);
    }
  });
}

export function mesaFront({k,a},h){
  const {box,sign,at,cyl}=k;
  for(const b of h.pieces)
    if(b.kind==='furniture'&&['sample','bank','radio','chart'].includes(b.detail))instrument(k,b);
  const front=h.x-h.sx*h.w/2,half=h.d/2+.06;
  const ladder=a.ladders.find(l=>abs(l.x-front)<.42&&abs(l.z-h.z)<half);
  const cut=ladder?h.sx*(ladder.z-h.z):0;
  const runs=ladder?[[-half,cut-.82],[cut+.82,half]]:[[-half,half]];
  at(front,0,h.z,-h.sx*H,()=>{
    // Leave a continuous shaft from the foot of the ladder to the roof.
    let width=0,centre=0;
    for(const [l,r] of runs){
      const span=r-l,x=(l+r)/2;
      if(span>width){width=span;centre=x}
      box(x,3.91,.125,span,.54,.32,petrol,'trim');
      box(x,4.16,.176,span,.15,.28,red,'trim');
      box(x,7.42,.17,span,.45,.36,petrol,'trim');
      box(x,7.7,.18,span,.16,.42,salt,'cement');
    }
    const scale=Math.min(1,(width-.44)/10.14);
    box(centre,7.62,.42,10.14*scale,1.08,.23,iron,'trim');
    box(centre-4.15*scale,7.62,.48,1.76*scale,1.09,.22,red,'trim');
    sign('0'+(4+h.style),centre-4.15*scale,7.63,.597,1.61*scale,.91,tag,fg,'Anton',0,false,false);
    sign(h.name.toUpperCase(),centre+.78*scale,7.62,.547,7.82*scale,.86,bg,fg,'Cond',0,false,false);
    for(const j of sides){
      const x=j*(h.d*.5-.56);
      box(x,3.68,.112,.62,7.37,.29,petrol,'trim');
      box(x,3.68,.224,.19,7.36,.16,red,'trim');
      cyl(x-j*.49,3.72,.13,.07,7.39,zinc,'trim',8);
    }
  });
}

export function mesaArt(ctx){
  const {k,scene,a}=ctx,rand=seed(972132);
  ctx.materials.flat('pylonID',paper(512,96,c=>{
    c.font='bold 86px sans-serif';c.textAlign='center';
    for(let i=0;i<3;i++){
      c.fillStyle=tag;c.fillRect(128*i,0,128,96);
      c.fillStyle=fg;c.fillText('ABC'[i],64+128*i,78);
      for(const s of sides)c.fillRect(62+128*i+s*54,9,4,78);
    }
  }));
  ground(ctx,rand);
  sandstone(ctx.materials);
  range(k,rand);
  boundary(ctx);
  receiverRoom(ctx);
  for(const b of a.props){
    k.shade(b.x,b.detail==='receiver'?.081:.017,b.z,b.w*1.51,b.d*1.58,true);
    if(b.detail==='outcrop')butte(k,rand,b.x,b.z,b.w,b.d,b.h,true);
    else if(b.detail==='mount')mount(k,b);
    else if(b.detail==='emitter')pylon(ctx,b);
    else if(b.detail==='transformer')transformer(k,b);
    else streetCover(k,b);
  }
  desertPlants(k,a,rand);
  const track=dishes(ctx),weather=wind(scene,rand);
  k.flush(a.name);
  return (t,dt,mode,cam,p,state,ctrl)=>{
    const age=state.age||0;
    track(ctrl.steady?0:age);
    weather(age,mode,cam,ctrl.steady);
  };
}
