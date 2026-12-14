// Blackpine Keep. Static trim is grouped by finish. Walls, doors, stairs
// and ladders follow the same dimensions as the authoritative floor plan.
import * as T from 'three';
import {finishes,lettering,workshop,seed,PI,TAU,H,paper} from 'tide/scenery.js';
import {worldLight} from 'tide/illumination.js';
import {forest} from 'tide/keep-forest.js';
import {roofHeight} from 'tide/roofs.js';

const ash=0xc2bcb2,edge=0xe2d9bf,iron=0x5d5349,ochre=0xd99338,fire=0xffa446;
const levels=[0,3.8],sides=[-1,1];

// Broken ashlar blocks with irregular joints. The darkened lower lip and
// pale top edge also act as a relief map at grazing camera angles.
function livery(mats){
  const rnd=seed(20164);
  // Layered, wind-swept flames with narrow ribbons of rising sparks.
  const flame=paper(256,256,c=>{
    for(let i=0;i<83;i++){
      const x=20+190*rnd(),w=6+24*rnd(),h=42+162*rnd()*(1-Math.abs(x-120)/160),u=rnd()*33;
      c.beginPath();c.moveTo(x-w,256);c.bezierCurveTo(x,223,x-22,256-h/2,x+u,256-h);
      c.bezierCurveTo(x+11,256-h/3,x+w,214,x+w,256);c.closePath();
      const f=c.createLinearGradient(0,256,0,256-h);
      f.addColorStop(0,'#ffde70');f.addColorStop(.54,'#ff7617c7');f.addColorStop(1,'#fa481763');
      c.fillStyle=f;c.fill();
      c.fillStyle='#fd803ae8';c.fillRect(x+u,256-h-rnd()*77,1.5,3.5);
    }
  });
  mats.flat('watchfire',flame,{side:T.DoubleSide,transparent:true,depthWrite:false}).userData.gain=2.1;
  const map=paper(1024,1024,(c,w,h)=>{
    c.fillStyle='#4f4d46';c.fillRect(0,0,w,h);
    for(let j=0;j<12;j++){
      let x=j%2?-73:0;
      for(let i=0;i<6;i++){
        const y=j*h/12,span=(w-x-(j%2?73:0))/(6-i)+(i===5?0:(rnd()-.5)*76);
        for(const offset of x<0?[0,w]:[0]){
          c.save();c.translate(x+offset,y);
          const b=1+rnd()*3;
          c.beginPath();c.moveTo(4+b,2);c.lineTo(span*.55,1+rnd()*2);c.lineTo(span-b,2);
          c.lineTo(span-2,4+b);c.lineTo(span-2,79);c.lineTo(span-b,83);
          c.lineTo(span*.35,82-rnd()*2);c.lineTo(3,83);c.lineTo(1,73);c.lineTo(2,b+3);c.closePath();
          const v=121+rnd()*54,f=c.createLinearGradient(0,1,0,83);
          for(const [t,s] of [[0,1.46],[.06,1.09],[.56,.98],[.92,.94],[1,.57]]){
            const q=v*s;
            f.addColorStop(t,'rgb('+q+','+q+','+(q-3)+')');
          }
          c.fillStyle=f;c.fill();c.clip();
          for(let n=0;n<33;n++){
            c.fillStyle=n%2?'#2a26190c':'#ffefc40b';
            c.fillRect(rnd()*span,rnd()*81,1+rnd()*31,2+rnd()*26);
          }
          c.restore();
        }
        x+=span;
      }
    }
    const img=c.getImageData(0,0,w,h),a=img.data;
    for(let i=0;i<a.length;i+=4){
      const d=47*(rnd()-.5);
      a[i]+=d;a[i+1]+=d;a[i+2]+=d;
    }
    c.putImageData(img,0,0);
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  const stone=mats.plain('ashlar',.91);
  Object.assign(stone,{map,bumpMap:map,bumpScale:.051,userData:{unit:5.18,gain:1.6}});
  const flag=mats.plain('pennant',.9);
  flag.map=paper(256,768,(c,w,h)=>{
    c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,h-99);c.lineTo(128,h);c.lineTo(0,h-99);
    c.closePath();c.clip();
    c.fillStyle='#901b23';c.fillRect(0,0,w,h);
    c.strokeStyle='#d7a65b';c.lineWidth=28;c.stroke();c.lineWidth=4;
    c.beginPath();c.moveTo(23,0);c.lineTo(23,h-109);c.lineTo(128,h-29);
    c.lineTo(w-23,h-109);c.lineTo(w-23,0);c.stroke();
    c.fillStyle='#f6d791';
    c.beginPath();c.arc(128,272,78,0,TAU);c.fill();
    for(let i=0;i<5;i++){
      c.fillStyle=i<3?'#631619':'#f6d791';
      const s=32+i*12,y=134+62*i;
      c.beginPath();c.moveTo(128,y);c.lineTo(128+s,y+105);c.lineTo(128,y+85);c.lineTo(128-s,y+105);c.fill();
    }
    c.fillRect(118,437,20,96);
    for(let i=0;i<w;i++){
      c.fillStyle='rgba(9,1,1,'+(.18+.12*Math.sin(.13*i)+.08*rnd())+')';
      c.fillRect(i,0,1,h);
    }
    for(let i=0;i<2000;i++){
      c.fillStyle='#21060636';c.fillRect(w*rnd(),h*rnd(),1+rnd()*4,1+rnd()*8);
    }
  });
  flag.alphaTest=.42;flag.side=T.DoubleSide;flag.userData.gain=1.76;
}

// Recessed embrasures, stone corbels, a hanging pine standard and an
// elevated watch fire give the four towers their silhouette.
function bastion(k,light,x,z){
  const {at,box,cyl,plane,rod,shade}=k;
  at(x,0,z,0,()=>{
    shade(0,.012,0,5.93,5.93,true);
    box(0,5.96,0,4.2,11.92,4.2,ash,'ashlar');
    box(0,.44,0,4.32,.88,4.32,0x949488,'ashlar');
    for(const [y,w,h,c] of [[.9,4.43,.18,edge],[4.03,4.29,.14,ash],[7.72,4.45,.21,edge],[10.83,4.38,.18,ash],[11.45,4.66,.45,ash],[11.8,4.85,.25,edge]]){
      box(0,y,0,w,h,w,c,'cement');
    }
    for(const a of [0,H,PI,-H])at(0,0,0,a,()=>{
      for(const i of [-2,-1,0,1,2]){
        box(i*.96,11.016,2.19,.38,.57,.37,0xc9c5b8,'cement',0,.23);
      }
      for(const i of [-2,-1,0,1]){
        box(i*1.05,12.23,2.1,.58,.65,.58,ash,'ashlar');
        box(i*1.05,12.57,2.1,.66,.14,.65,edge,'cement');
      }
      for(const s of sides){
        const u=1.29*s;
        for(const y of [5.85,9.57]){
          box(u,y,2.11,.36,1.36,.065,0x151b1c);
          box(u,y,2.148,.13,1.16,.025,0xff9b41,'glow');
          for(const t of sides)box(u,y+t*.705,2.17,.54,.105,.21,edge,'cement');
          plane(u,y,2.21,1.38,2.41,fire,'shine');
        }
        for(let i=0;i<13;i++){
          box(s*1.91,.43+i*.79,2.104,i%2?.45:.72,.75,.113,ash,'cement');
        }
      }
      rod([-.91,9.92,2.25],[.91,9.92,2.25],.055,ochre,'brass');
      plane(0,7.31,2.235,1.51,5.24,0xffffff,'pennant');
      k.mark(7,0,3.7,2.106,3.4,6.6);
      light.lamp(0,9.45,3.37,3.37,0xffae52,1.89);
    });
    cyl(0,12.1,0,1,.52,iron,'iron',10,.69);
    cyl(0,12.69,0,.73,.69,0x745038,'iron',10,1.48);
    cyl(0,13.01,0,1.07,.105,fire,'glow',10);
    for(const a of [0,H])plane(0,14.01,0,2.56,2.15,0xffffff,'watchfire',a);
    for(const a of [0,H])plane(0,13.19,0,4.4,4.3,0xc64c18,'mist',a);
    light.lamp(0,12,0,6.2,0xff7d1b,8);
  });
}

function lantern(k,light,x,y,z){
  const {at,box,cyl,plane}=k;
  at(x,y,z,0,()=>{
    box(0,0,0,.24,.54,.21,iron,'iron');
    cyl(0,0,.19,.136,.39,0xffc374,'glow',8);
    for(const s of sides){
      cyl(0,.203*s,.19,.171,.103,iron,'iron',8);
      box(s*.083,0,.291,.021,.39,.035,iron,'trim');
    }
    plane(0,0,.39,1.72,1.93,fire,'shine');
    light.lamp(0,0,.48,4.92,0xffae59,4.4);
  });
}

function ramparts(k,h,light,a){
  const {at,box,sign,plane}=k;
  for(const b of h.pieces){
    if(!['wall','sill','lintel','partition','transom'].includes(b.kind))continue;
    box(b.x,b.bottom+b.h/2,b.z,b.w,b.h,b.d,ash,'ashlar');
  }
  for(const b of [...h.doors,...h.windows]){
    at(b.x,b.floor,b.z,Math.atan2(b.dx,b.dz),()=>{
      const w=b.width,y=b.floor?.83:0,top=b.floor?3.23:3.2;
      for(const s of sides){
        const x=s*(w*.5+.136);
        box(x,(top+y)*.5,0,.268,top-y,.596,0xded2bd,'cement');
        box(x,y+.17,0,.33,.34,.667,ash,'ashlar');
        box(x,top-.094,0,.38,.2,.68,edge,'cement');
      }
      if(y)box(0,y-.07,0,w+.77,.14,.76,edge,'cement');
      box(0,top+.15,0,w+.79,.3,.63,ash,'cement');
      box(0,top+.17,0,.46,.39,.719,edge,'cement');
      for(const s of sides)at(0,0,0,s===1?0:PI,()=>{
        k.mark(7,0,3.32,.337,w+.2,.39);
      });
    });
  }
  for(let i=0;i<4;i++)at(0,0,0,H*i,()=>{
    const name=['SOUTH','EAST','NORTH','WEST'][i];
    box(0,3.79,15,24,.27,.51,ash,'cement');
    box(0,7.68,15,24,.47,.66,ash,'ashlar');
    box(0,7.97,15,24,.138,.8,edge,'cement');
    const ladder=i%2?-4:4;
    for(let j=-8;j<=8;j++){
      const x=j*1.36;
      box(x,7.53,15.22,.41,.531,.37,0xbebdb4,'cement',0,.31);
      if(Math.abs(x-ladder)<1.15||Math.abs(Math.abs(x)-7.5)<1.55)continue;
      box(x,8.28,15.1,.72,.493,.533,ash,'ashlar');
      box(x,8.55,15.1,.83,.084,.6,edge,'cement');
    }
    for(const s of sides){
      box(s*7.3,.19,15,9.42,.38,.6,0xaaa899,'cement');
      // Repeat the garrison's colours in each ground-level gallery.
      at(s*8,1.98,14.53,PI,()=>{
        box(0,1.31,0,1.21,.062,.081,ochre,'brass');
        plane(0,0,0,.94,2.63,0xffffff,'pennant');
      });
      lantern(k,light,2.56*s,2.52,15.21);
      for(const y of levels)lantern(k,light,s*10.41,y+2.42,15.13);
      box(s*10.94,3.78,15.084,.61,7.67,.51,0xaca999,'ashlar');
      k.mark(7,s*6.1,4,15.015,5.1,7.63);
    }
    sign('BLACKPINE  •  '+name,0,3.55,15.38,3.51,.426,'#30251b','#f2c774','Cond');
    sign(name+'   /   GATE  0'+(i+1),0,3.51,14.44,3.33,.41,'#30251b','#f0d89d','Cond',PI);
    sign(name+'   /   GALLERY',0,7.28,14.44,3.28,.38,'#30251b','#f0d89d','Cond',PI);
    for(const y of levels)for(const s of sides)at(s*5.32,y+2.49,14.54,PI,()=>lantern(k,light,0,0,0));
  });
  for(const b of h.towers)bastion(k,light,b.x,b.z);
  for(const l of a.ladders){
    if(l.low.floor)continue;
    k.at(l.x,.01,l.z,Math.atan2(l.dx,l.dz),()=>ladderRails(k,roofHeight));
  }
}

function ladderRails(k,h){
  const {box,cyl}=k;
  for(const s of sides){
    cyl(.46*s,h/2+.37,0,.051,h+.74,ochre,'trim',8);
    for(let y=.4;y<h;y+=1.42)box(s*.46,y,-.12,.116,.092,.26,iron,'iron');
    box(.46*s,h+.724,0,.116,.057,.126,0xffca79,'glow');
  }
  for(let i=.31;i<h;i+=.322)box(0,i,0,.95,.048,.062,0xddb779,'trim');
}

function stairs(k,s,light){
  const {box,cyl,at,rod,sign}=k;
  at(s.x,0,s.z,0,()=>{
    for(let i=0;i<20;i++){
      const y=(i+1)*.19,z=-4+(i+.5)*.4;
      box(0,y*.5,z,s.w,y,.4,0x9a9287,'cement');
      box(0,y,z,s.w,.026,.419,0xb8b3a5,'cement');
      box(0,y+.009,z-.2,s.w,.028,.046,ochre,'trim');
    }
    for(const side of sides){
      const x=(s.w/2+.1)*side;
      for(let i=0;i<10;i++){
        const h=(i+1)*.38;
        box(x,h/2,-3.6+i*.8,.2,h,.8,ash,'ashlar');
        cyl(x,h+.39,-3.6+i*.8,.036,.98,iron,'iron',7);
        cyl(x,4.28,-3.6+i*.8,.037,.96,iron,'iron',7);
      }
      rod([x,.98,-4],[x,4.78,4],.047,ochre,'trim');
      for(const y of [3.9,4.32,4.76])box(x,y,0,.159,.095,8.2,y>4.7?ochre:iron,'iron');
    }
    for(let i=-3;i<=3;i++)box(i*.48,4.28,-4.1,.067,.94,.067,iron,'iron');
    for(const y of [3.9,4.32,4.76])box(0,y,-4.1,s.w+.18,.095,.14,y>4.7?ochre:iron,'iron');
    box(0,1.9,4.1,s.w,3.8,.2,ash,'ashlar');
    box(0,3.367,-4.15,2.41,.444,.111,iron,'iron');
    sign('GALLERY   ↑',0,3.367,-4.22,2.24,.425,'#24312e','#f9d18d','Cond',PI);
    sign('UPSTAIRS   →',s.w*.5+.216,1.36,2.88,2.15,.383,'#24312e','#ffe5b3','Cond',H);
    for(const z of [-2.8,2.6])light.lamp(0,z*.475+3.5,z,6,0xffc791,5.3);
  });
}

function deck(k,y,t,hole,mat){
  const {plane,box}=k;
  for(const [x0,x1,z0,z1] of [[-15,hole.x0,-15,15],[hole.x1,15,-15,15],
      [hole.x0,hole.x1,-15,hole.z0],[hole.x0,hole.x1,hole.z1,15]]){
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
    box(x,y-t/2-.01,z,w,t,d,0xb6b1a3,'cement');
    plane(x,y,z,w,d,y<5?0x948c81:0xb5bcbc,mat,0,-H);
  }
}

function interior(k,h,light){
  const {plane,box,sign,at}=k;
  plane(0,0,0,30,30,0xd7cfbc,'pavers',0,-H);
  deck(k,3.8,.184,h.stair,'wood');
  deck(k,roofHeight,.43,h.hatch,'cement');
  stairs(k,h.stair,light);
  // A steel grid closes flush with the walkable roof. The handles project
  // above the grating so the return route is easy to find from the parapet.
  at(h.hatch.x,3.8,h.hatch.z,0,()=>{
    const y=roofHeight-3.8;
    at(0,0,-.77,0,()=>ladderRails(k,y));
    for(let i=-9;i<=9;i++)box(i*.1,y-.035,0,.036,.064,2,iron,'iron');
    for(const s of sides){
      box(0,y-.013,s,2.25,.048,.148,ochre,'trim');
      box(s,y-.013,0,.148,.048,2,ochre,'trim');
      box(0,y-.08,.33*s,2,.08,.085,iron,'iron');
    }
    sign('ROOF   ↑',0,2.72,-.705,1.17,.263,'#143631','#a1eed6','Cond');
    light.lamp(0,2,0,5.5,0x85edd7,7);
  });
  for(const y of levels){
    const top=y?7.61:3.61;
    // Oak trusses and utility lighting. Omit any run intersecting stair
    // or hatch headroom, even where the ceiling is hidden at eye level.
    for(const z of [-12,-8,-4,0,4,8,12]){
      const s=y?h.hatch:h.stair;
      const spans=z<s.z0-.25||z>s.z1+.25?[[-15,15]]:[[-15,s.x0],[s.x1,15]];
      for(const [l,r] of spans){
        box((l+r)/2,top-.121,z,r-l,.26,.24,0x7d5938,'wood');
        for(let x=l+1;x<r;x+=4.2)box(x,top-.125,z,.16,.298,.294,iron,'iron');
      }
    }
    for(const x of [-11,0,11])for(const z of [-8,0,8]){
      box(x,top-.28,z,2.35,.096,.37,iron,'iron');
      for(const s of sides)box(x,top-.337,z+.1*s,2,.06,.075,0xffda99,'glow');
      plane(x,top-.382,z,4.62,1.66,0xffb360,'shine',0,H);
      light.lamp(x,top-.61,z,8.6,0xffc88e,3.6);
    }
    for(const x of [-7.5,7.5])for(const z of [-10,10]){
      light.lamp(x,y+1.5,z,6,0xc2dcff,2.9);
    }
  }
  for(const s of sides){
    for(let j=-4;j<=4;j++){
      box(10*s,8.045,2*j,.08,.012,1.12,0xedd5a9,'trim');
      box(2*j,8.045,10*s,1.12,.012,.08,0xedd5a9,'trim');
    }
  }
}

// The amber cage and ice-blue alternator are visible from all four gates.
function generator(k,light){
  const {box,at,sign,plane,cyl,shade}=k;
  shade(0,.012,0,4.46,4.46);
  for(const y of [.16,2.06])box(0,y,0,2.2,.28,2.2,0x525445,'iron');
  box(0,1.08,0,1.86,1.86,1.86,0x383b3a,'iron');
  for(let j=0;j<4;j++)at(0,0,0,H*j,()=>{
    box(-.991,1.13,.991,.194,1.86,.194,ochre,'iron');
    box(0,1.11,.947,1.69,1.42,.088,0x6d756b,'iron');
    box(-.37,1.13,1,.775,.93,.047,0x141d1c);
    for(let i=0;i<9;i++){
      const y=.746+i*.096;
      box(-.37,y,1.033,.72,.054,.071,iron,'trim',0,-.33);
      box(-.37,y+.045,1.021,.63,.025,.013,0x50eacb,'glow');
    }
    box(.422,1.176,1,.651,.841,.084,0x313a39,'trim');
    sign('BP  /  04',.42,1.42,1.046,.58,.128,'#192725','#ffc16c','Cond');
    for(const x of [.23,.417,.605]){
      cyl(x,1.204,1.061,.067,.058,0xffb954,'brass',10,1,0,H);
      box(x,.954,1.053,.11,.044,.024,0x69ffff,'glow');
    }
    for(const x of [-.72,.72])for(const y of [.48,1.729])cyl(x,y,1.005,.053,.046,ochre,'trim',6,1,0,H);
    box(0,1.81,1.045,1.21,.184,.096,iron,'iron');
    sign('GENERATOR',0,1.808,1.101,1.12,.162,'#25201e','#ffce72','Cond');
    box(0,2.081,1.103,1.68,.067,.023,0x7bfff1,'glow');
    plane(0,2.08,1.156,2.88,.621,0x41ede2,'shine');
    light.lamp(0,1.77,1.59,5.7,0x65f5dd,5.4);
  });
}

export function buildKeep(scene,a){
  const mats=finishes(false);
  livery(mats);
  mats.all.watchfire.forceSinglePass=true;
  const k=workshop(scene,mats,lettering(mats,false)),light=worldLight(scene,a,k,mats);
  const h=a.houses[0],water=forest(scene,a,mats,k,light);
  ramparts(k,h,light,a);k.flush('Blackpine battlements');
  interior(k,h,light);generator(k,light);k.flush('Garrison');
  light.finish();
  return {dress:light.dress,update(t,dt,mode,cam,p,state,ctrl,renderer){
    k.detail(cam,mode);water.value=ctrl.steady?0:t;
    mats.all.watchfire.color.setScalar(1+.12*Math.sin(water.value*7)+.12*Math.sin(water.value*13));
    light.update(t,dt,mode,cam,p,state,ctrl,renderer);
  }};
}
