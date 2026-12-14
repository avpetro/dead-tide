// Blackpine Station. Static trim is grouped by finish. Walls, doors, stairs
// and ladders follow the same dimensions as the authoritative floor plan.
import * as T from 'three';
import {finishes,lettering,workshop,seed,PI,TAU,H,paper} from 'tide/scenery.js';
import {worldLight} from 'tide/illumination.js';
import {forest} from 'tide/keep-forest.js';
import {stationSigns,towers} from 'tide/keep-lookout.js';
import {stationRooms} from 'tide/keep-rooms.js';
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
  const {at,box,sign}=k;
  for(const b of h.pieces){
    if(!['wall','sill','lintel'].includes(b.kind))continue;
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
    const outward=h.x1,ladder=i%2?-4:4,green=0x316855;
    // Break the capstones and corbels at the ladder instead of embedding
    // the top rungs in a continuous ledge. Keep the pad sight lines open.
    for(const s of sides){
      const lo=Math.min(ladder+s*.81,s*10.1),hi=Math.max(ladder+s*.81,s*10.1);
      const x=(lo+hi)*.5;
      box(x,3.79,outward,hi-lo,.27,.49,ash,'cement');
      box(x,7.68,outward,hi-lo,.47,.66,ash,'ashlar');
      box(x,7.97,outward,hi-lo,.138,.8,edge,'cement');
      box(x,7.795,outward+.34,hi-lo,.102,.062,green,'trim');
    }
    for(let j=-7;j<=7;j++){
      const x=j*1.31;
      if(Math.abs(x-ladder)<1.1)continue;
      box(x,7.53,outward+.22,.41,.531,.37,0xbebdb4,'cement',0,.31);
      if(Math.abs(Math.abs(x)-6.6)<1.51)continue;
      box(x,8.28,outward+.1,.72,.493,.533,ash,'ashlar');
      box(x,8.55,outward+.1,.83,.084,.6,edge,'cement');
    }
    for(const s of sides){
      const x=6.6*s;
      box(x,.19,outward-.03,6.53,.38,.36,0xaaa899,'cement');
      lantern(k,light,2.55*s,2.5,outward+.21);
      for(const y of levels)lantern(k,light,s*8.74,y+2.42,outward+.13);
      box(s*9.43,3.78,outward+.084,.61,7.67,.51,0xaca999,'ashlar');
      k.mark(7,x,4,outward+.015,4.2,7.63);
      // The station facade has screened intake banks below the gallery.
      box(x,1.98,outward+.054,2.26,1.49,.125,0x34312a,'iron');
      for(let j=0;j<8;j++)box(x,1.36+.175*j,outward+.16,2.12,.14,.075,green,'trim',0,-.49);
      for(const side of sides)box(x+side*1.127,1.98,outward+.17,.105,1.51,.158,green,'trim');
      box(x,2.776,outward+.172,2.58,.128,.42,0x216451,'trim',0,.15);
      box(x,2.87,outward+.195,2.62,.039,.46,ochre,'brass',0,.15);
      box(s*2.6,1.14,outward+.071,.2,2.26,.14,green,'iron');
    }
    box(0,3.64,outward+.32,5.7,.795,.18,green,'trim');
    sign('BLACKPINE   STATION',0,3.64,outward+.423,5.54,.682,'#12332f','#f8dd9f','Anton');
    sign(name+'   /   GATE  0'+(i+1),0,3.378,outward-.61,3.33,.398,'#172e2a','#ffe7b0','Cond',PI);
    sign(name+'   /   GALLERY',0,7.28,outward-.61,3.28,.38,'#172e2a','#ffe7b0','Cond',PI);
    for(const y of levels)for(const s of sides)at(s*2.42,y+2.49,outward-.443,PI,()=>lantern(k,light,0,0,0));
  });
  towers(k,h,light);
  for(const l of a.ladders){
    if(l.low.floor)continue;
    k.at(l.x,.01,l.z,Math.atan2(l.dx,l.dz),()=>ladderRails(k,roofHeight));
  }
}

function ladderRails(k,h,indoor=false){
  const {box,cyl}=k;
  for(const s of sides){
    cyl(.46*s,h/2+.37,0,.051,h+.74,indoor?0x976627:ochre,'trim',8);
    if(indoor){
      box(s*.46,.064,0,.187,.123,.27,iron,'iron');
      box(s*.46,h-.154,-.14,.138,.16,.35,iron,'iron');
    }else for(let y=.4;y<h;y+=1.42)box(s*.46,y,-.12,.116,.092,.26,iron,'iron');
    box(.46*s,h+.724,0,.116,.057,.126,0xffca79,'glow');
  }
  for(let i=.31;i<h;i+=.322)box(0,i,0,.95,.048,.062,indoor?0x755032:0xddb779,'trim');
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

function deck(k,y,t,hole,mat,h){
  const {plane,box}=k;
  for(const [x0,x1,z0,z1] of [[h.x0,hole.x0,h.z0,h.z1],[hole.x1,h.x1,h.z0,h.z1],
      [hole.x0,hole.x1,h.z0,hole.z0],[hole.x0,hole.x1,hole.z1,h.z1]]){
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
    box(x,y-t/2-.01,z,w,t,d,0xb6b1a3,'cement');
    plane(x,y,z,w,d,y<5?0x948c81:0xb5bcbc,mat,0,-H);
  }
}

function interior(k,h,light){
  const {plane,box,sign,at}=k;
  plane(0,0,0,h.w,h.d,0xbabdb1,'pavers',0,-H);
  deck(k,3.8,.184,h.stair,'wood',h);
  deck(k,roofHeight,.43,h.hatch,'cement',h);
  stairs(k,h.stair,light);
  // Keep the opening clear for the two-way climb and highlight its lip.
  at(h.hatch.x,3.8,h.hatch.z,0,()=>{
    const y=roofHeight-3.8;
    at(0,0,-.77,0,()=>ladderRails(k,y,true));
    for(const s of sides){
      box(0,y-.013,s,2.25,.048,.148,ochre,'trim');
      box(s,y-.013,0,.148,.048,2,ochre,'trim');
      for(let i=-4;i<=4;i++)box(.2*i,y+.013,s,.103,.011,.14,0x484339,'trim');
    }
    box(0,3.47,-.757,1.21,.297,.057,iron,'trim');
    sign('ROOF   ↑',0,3.47,-.712,1.17,.263,'#143631','#a1eed6','Cond');
    light.lamp(0,2,0,5.5,0x85edd7,3.8);
  });
  for(const y of levels){
    const top=y?7.61:3.61;
    // Oak trusses and utility lighting. Omit any run intersecting stair
    // or hatch headroom, even where the ceiling is hidden at eye level.
    for(const z of [-12,-8,-4,0,4,8,12]){
      const s=y?h.hatch:h.stair;
      const spans=z<s.z0-.25||z>s.z1+.25?[[h.x0,h.x1]]:[[h.x0,s.x0],[s.x1,h.x1]];
      for(const [l,r] of spans){
        box((l+r)/2,top-.121,z,r-l,.26,.24,0x7d5938,'wood');
        for(let x=l+1;x<r;x+=4.2)box(x,top-.125,z,.16,.298,.294,iron,'iron');
      }
    }
    for(const x of [-8.2,0,8.2])for(const z of [-8,0,8]){
      if(x&&z)continue;
      box(x,top-.28,z,2.35,.096,.37,iron,'iron');
      for(const s of sides)box(x,top-.337,z+.1*s,2,.06,.075,0xffda99,'glow');
      plane(x,top-.382,z,4.62,1.66,0xffb360,'shine',0,H);
      light.lamp(x,top-.61,z,8.6,0xffc88e,3.6);
    }
  }
  for(const s of sides){
    for(let j=-3;j<=3;j++){
      box(8.6*s,8.045,2*j,.08,.012,1.12,0xedd5a9,'trim');
      box(2*j,8.045,8.6*s,1.12,.012,.08,0xedd5a9,'trim');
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
    // Painted floor guide and raised brass threshold.
    box(0,.021,1.386,2.77,.028,.071,0xe3aa52,'trim');
    for(let i=-4;i<=4;i++)box(.29*i,.02,1.263,.088,.028,.146,0xcc934c,'trim',.51);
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
  livery(mats);stationSigns(mats);
  mats.all.watchfire.forceSinglePass=true;
  const k=workshop(scene,mats,lettering(mats,false)),light=worldLight(scene,a,k,mats);
  const h=a.houses[0],water=forest(scene,a,mats,k,light);
  ramparts(k,h,light,a);k.flush('Blackpine battlements');
  interior(k,h,light);generator(k,light);stationRooms(k,h,light,mats);k.flush('Blackpine Station');
  light.finish();
  return {dress:light.dress,update(t,dt,mode,cam,p,state,ctrl,renderer){
    k.detail(cam,mode);water.value=ctrl.steady?0:t;
    mats.all.beacon.color.setScalar(.06+.91*Math.pow(.5+.5*Math.cos(water.value*3),6));
    mats.all.watchfire.color.setScalar(1+.12*Math.sin(water.value*7)+.12*Math.sin(water.value*13));
    light.update(t,dt,mode,cam,p,state,ctrl,renderer);
  }};
}
