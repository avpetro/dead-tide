// Blackpine Station. Static trim is grouped by finish. Walls, doors, stairs
// and ladders follow the same dimensions as the authoritative floor plan.
import * as T from 'three';
import {finishes,workshop,seed,PI,H,paper} from 'tide/scenery.js';
import {worldLight} from 'tide/illumination.js';
import {forest} from 'tide/keep-forest.js';
import {towers} from 'tide/keep-lookout.js';
import {stationRooms} from 'tide/keep-rooms.js';
import {roofHeight} from 'tide/roofs.js';

const ash=0xc2bcb2,edge=0xe2d9bf,iron=0x5d5349,ochre=0xd99338,fire=0xffa446;
const levels=[0,3.8],sides=[-1,1];

// One folded field map, painted once. The red circles mark the three
// archive locations so observant players can follow the clues outside.
function fieldChart(a){
  const rnd=seed(1142);
  return paper(768,384,(c,w,h)=>{
    c.fillStyle='#d9cfac';c.fillRect(0,0,w,h);
    for(let i=0;i<8100;i++){
      c.fillStyle=i%2?'#40270815':'#fff1cd27';
      c.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2);
    }
    c.save();c.translate(w/2,h/2);
    // Contours, forest wash and survey grid.
    for(let i=0;i<12;i++){
      const x=(i%4-1.5)*204+rnd()*68-34,y=(Math.floor(i/4)-1)*155+rnd()*90-45;
      for(let j=0;j<7;j++){
        c.beginPath();
        for(let m=0;m<=72;m++){
          const t=PI*m/36,r=(83-j*11)*(1+.19*Math.sin(4*t+i)+.17*Math.sin(3*t-i));
          c.lineTo(x+1.48*r*Math.cos(t),y+r*Math.sin(t));
        }
        c.strokeStyle='#86653586';c.lineWidth=j%3===0?1.8:.8;c.stroke();
        if(j===2){c.fillStyle='#6185515d';c.fill()}
      }
    }
    c.strokeStyle='#51636b65';c.lineWidth=1;
    for(let i=-10;i<=10;i++){
      c.beginPath();c.moveTo(i*40,-192);c.lineTo(i*40,192);c.stroke();
      c.beginPath();c.moveTo(-384,i*40);c.lineTo(384,i*40);c.stroke();
    }
    c.strokeStyle='#5b8b8e';c.lineWidth=25;c.strokeRect(-82,-82,164,164);
    for(let j=0;j<4;j++){
      c.fillStyle='#725b3b';c.fillRect(-8,-114,16,64);
      c.fillStyle='#ede2c6';c.fillRect(-5,-114,10,64);
      c.rotate(H);
    }
    c.strokeStyle='#514939';c.lineWidth=6;c.strokeRect(-52,-52,104,104);
    for(const x of [-52,52])for(const y of [-52,52])c.fillRect(x-9,y-9,18,18);
    c.fillStyle='#413b2e';c.fillRect(-6,-6,12,12);
    c.lineWidth=4;c.strokeStyle='#ac3722';
    for(const q of a.blocks)if(q.detail==='archive'){
      const x=q.x*4,y=q.z*4;
      c.beginPath();c.ellipse(x,y,18,13,-.34,0,PI*2);c.stroke();
      c.beginPath();c.moveTo(x-6,y-5);c.lineTo(x+6,y+6);c.moveTo(x+5,y-6);c.lineTo(x-5,y+6);c.stroke();
    }
    c.restore();
    for(const x of [192,384,576]){
      c.fillStyle='#75513130';c.fillRect(x,0,3,h);
      c.fillStyle='#fffaea70';c.fillRect(x+3,0,2,h);
    }
    c.fillStyle='#463d30';c.font='bold 14px monospace';
    c.fillText('BLACKPINE   /   04',42,48);
    c.lineWidth=2;c.strokeStyle='#726444';c.strokeRect(14,14,w-28,h-28);
  });
}

function livery(mats,a){
  mats.plain('chart').map=fieldChart(a);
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
  // Neutralise the red clay slightly under the warm exterior lights.
  mats.photo('ashlar','castle_brick_07',4.15,1.72,.91,.72,'castle_brick_07N').color.setHex(0xa5cbe6);
  mats.flat('beacon',null).userData.gain=4.7;
  // Filter the expansion joints by pixel footprint. The old 4 mm raised
  // strips crossed one another and broke into black dots at shallow angles.
  const slab=mats.all.slab=mats.all.cement.clone();
  slab.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 metres=vMapUv*${slab.userData.unit.toFixed(3)};
      vec2 joint=abs(fract(metres*.25)-.5)*4.;
      vec2 pixel=max(fwidth(metres),vec2(.0001));
      vec2 coverage=clamp((.011-joint)/pixel+.5,0.,1.);
      coverage=min(coverage,.022/pixel);
      diffuseColor.rgb*=1.-.46*max(coverage.x,coverage.y);`);
  };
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
  const {at,box}=k;
  for(const b of h.pieces){
    if(!['wall','sill','lintel'].includes(b.kind))continue;
    box(b.x,b.bottom+b.h/2,b.z,b.w,b.h,b.d,ash,'ashlar');
  }
  const clearance=h.pieces.find(p=>p.kind==='barricade').h;
  for(const b of [...h.doors,...h.windows]){
    at(b.x,b.floor,b.z,Math.atan2(b.dx,b.dz),()=>{
      const w=b.width,y=b.floor?.83:0,top=b.floor?3.23:clearance;
      for(const s of sides){
        const x=s*(w*.5+.136);
        box(x,(top+y)*.5,0,.268,top-y,.596,0xded2bd,'cement');
        box(x,y+.17,0,.33,.34,.667,ash,'ashlar');
        box(x,top-.094,0,.38,.2,.68,edge,'cement');
      }
      if(y)box(0,y-.07,0,w+.77,.14,.76,edge,'cement');
      box(0,top+.12,0,w+.79,.24,.63,ash,'cement');
      box(0,top+.131,0,.46,.26,.719,edge,'cement');
      for(const s of sides)at(0,0,0,s===1?0:PI,()=>{
        k.mark(7,0,top+.116,.337,w+.2,.23);
      });
    });
  }
  for(let i=0;i<4;i++)at(0,0,0,H*i,()=>{
    const outward=h.x1,ladder=i%2?-4:4,green=0x316855;
    // Break the capstones and corbels at the ladder instead of embedding
    // the top rungs in a continuous ledge. Keep the pad sight lines open.
    for(const s of sides){
      const lo=Math.min(ladder+s*.81,s*10.1),hi=Math.max(ladder+s*.81,s*10.1);
      const x=(lo+hi)*.5;
      box(x,3.79,outward,hi-lo,.27,.49,ash,'cement');
      box(x,7.68,outward,hi-lo,.47,.66,ash,'ashlar');
      // The outer coping needs a visible lip above the roof at 8.04 m.
      box(x,7.986,outward,hi-lo,.17,.8,edge,'cement');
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
      lantern(k,light,3*s,2.68,outward+.13);
      for(const y of levels)lantern(k,light,s*8.74,y+2.42,outward+.13);
      box(s*9.43,3.78,outward+.084,.61,7.67,.51,0xaca999,'ashlar');
      k.mark(7,x,4,outward+.015,4.2,7.63);
      // The station facade has screened intake banks below the gallery.
      box(x,1.98,outward+.054,2.26,1.49,.125,0x34312a,'iron');
      for(let j=0;j<8;j++)box(x,1.36+.175*j,outward+.16,2.12,.14,.075,green,'trim',0,-.49);
      for(const side of sides)box(x+side*1.127,1.98,outward+.17,.105,1.51,.158,green,'trim');
      box(x,2.776,outward+.172,2.58,.128,.42,0x216451,'trim',0,.15);
      box(x,2.87,outward+.195,2.62,.039,.46,ochre,'brass',0,.15);
      at(3*s,2.55,outward-.428,PI,()=>lantern(k,light,0,0,0));
    }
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
  const {box,cyl,at,rod}=k;
  at(s.x,0,s.z,0,()=>{
    for(const step of s.steps){
      const {h:y,d}=step,z=step.z-s.z;
      box(0,y*.5,z,s.w,y,d,0x9a9287,'cement');
      box(0,y,z,s.w,.026,step===s.steps.at(-1)?d:d+.019,0xb8b3a5,'cement');
      box(0,y+.009,z-d/2,s.w,.028,.046,ochre,'trim');
    }
    for(const curb of s.curbs){
      const x=curb.x-s.x,z=curb.z-s.z;
      box(x,curb.h/2,z,curb.w,curb.h,curb.d,ash,'ashlar');
      cyl(x,curb.rise+.39,z,.036,.98,iron,'iron',7);
      cyl(x,4.28,z,.037,.96,iron,'iron',7);
    }
    for(const side of sides){
      const x=(s.w/2+.1)*side;
      rod([x,.98,-4],[x,4.78,4],.047,ochre,'trim');
      for(const y of [3.9,4.32,4.76])box(x,y,0,.159,.095,8.2,y>4.7?ochre:iron,'iron');
    }
    for(let i=-3;i<=3;i++)box(i*.48,4.28,-4.1,.067,.94,.067,iron,'iron');
    for(const y of [3.9,4.32,4.76])box(0,y,-4.1,s.w+.18,.095,.14,y>4.7?ochre:iron,'iron');
    // End the support inside the landing slab, below the parquet.
    box(0,1.86,4.1,s.w,3.72,.2,ash,'ashlar');
    for(const z of [-2.8,2.6])light.lamp(0,z*.475+3.5,z,6,0xffc791,5.3);
  });
}

function deck(k,y,t,hole,mat,h){
  const {plane,box}=k;
  for(const [x0,x1,z0,z1] of [[h.x0,hole.x0,h.z0,h.z1],[hole.x1,h.x1,h.z0,h.z1],
      [hole.x0,hole.x1,h.z0,hole.z0],[hole.x0,hole.x1,hole.z1,h.z1]]){
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
    box(x,y-t/2-.01,z,w,t,d,0xb6b1a3,'cement');
    plane(x,y,z,w,d,y<5?0x7f868d:0xb5bcbc,mat,0,-H);
  }
  // Exposed ends of the finish at the stair and hatch. Close the 1 cm
  // slit above the structural slab without laying a second top face.
  for(const s of sides){
    plane(hole.x+s*hole.w/2,y-.005,hole.z,hole.d,.01,iron,'trim',-s*H);
    plane(hole.x,y-.005,hole.z+s*hole.d/2,hole.w,.01,iron,'trim',s>0?PI:0);
  }
}

// Frame the gallery between the windows. Keep every brace out of the
// vault path, with a low kickboard running beneath all three sills.
function gallery(k){
  const {at,box,cyl,shade}=k;
  for(let i=0;i<4;i++)at(0,3.8,0,i*H,()=>{
    box(0,.113,12.611,19.8,.226,.106,0x4a3629,'clapboard');
    box(0,.218,12.582,19.8,.056,.113,iron,'iron');
    for(const s of sides)for(const u of [4,9.3]){
      const x=s*u;
      box(x,1.85,12.56,.28,3.7,.21,0x77543d,'clapboard');
      box(x,3.55,11.78,.29,.22,1.77,0x73513c,'clapboard');
      box(x,3,11.83,.235,1.82,.232,0x745441,'clapboard',0,-.804);
      for(const y of [.26,2.36]){
        box(x,y,12.53,.306,.222,.243,iron,'iron');
        cyl(x,y,12.393,.056,.036,0xa98059,'brass',6,1,0,H);
      }
      shade(x,.015,12.49,.76,.84);
    }
  });
}

export function stationInterior(k,h,light){
  const {plane,box,at}=k;
  plane(0,0,0,h.w,h.d,0xacaea9,'slab',0,-H);
  deck(k,3.8,.184,h.stair,'wood',h);
  deck(k,roofHeight,.43,h.hatch,'cement',h);
  stairs(k,h.stair,light);
  gallery(k);
  // Keep the opening clear for the two-way climb and highlight its lip.
  at(h.hatch.x,3.8,h.hatch.z,0,()=>{
    const y=roofHeight-3.8;
    at(0,0,-.77,0,()=>ladderRails(k,y,true));
    for(const s of sides){
      box(0,y-.013,s,2.25,.048,.148,ochre,'trim');
      box(s,y-.013,0,.148,.048,1.852,ochre,'trim');
      for(let i=-4;i<=4;i++)box(.2*i,y+.013,s,.103,.011,.14,0x484339,'trim');
    }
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
        box((l+r)/2,top-.121,z,r-l,.26,.24,0x866346,'clapboard');
        for(let x=l+1;x<r;x+=4.2)box(x,top-.125,z,.16,.298,.294,iron,'iron');
      }
    }
    // The alternator lights the central floor, a dimmer tube above it
    // fills the middle of the gallery without flooding the windows.
    const fixtures=[[-8.2,-8],[-8.2,8],[7,-8],[7,8]];
    if(y)fixtures.push([0,0]);
    for(const [x,z] of fixtures){
      const warm=z>0;
      box(x,top-.28,z,2.35,.096,.37,iron,'iron');
      for(const s of sides)box(x,top-.337,z+.1*s,2,.06,.075,warm?0xffda99:0xd6f5e6,'glow');
      plane(x,top-.382,z,4.62,1.66,warm?0xffb360:0xafe9ec,'shine',0,H);
      light.lamp(x,top-.61,z,9.1,warm?0xffc88e:0xafe9ec,z?4.8:2.55);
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
  const {box,at,plane,cyl,shade}=k;
  shade(0,.012,0,4.46,4.46);
  for(const y of [.16,2.06])box(0,y,0,2.2,.28,2.2,0x525445,'iron');
  box(0,1.08,0,1.86,1.86,1.86,0x383b3a,'iron');
  for(let j=0;j<4;j++)at(0,0,0,H*j,()=>{
    box(-.991,1.13,.991,.194,1.86,.194,ochre,'iron');
    for(const y of [.5,1.72]){
      box(-.991,y,.991,.214,.19,.215,iron,'trim');
      cyl(-.991,y,1.102,.048,.04,0xb69766,'brass',6,1,0,H);
    }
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
    for(let i=0;i<6;i++)box(.23+.075*i,1.42,1.05,.049,.094,.018,i===5?0xf39b48:0x67b79c,'glow');
    for(const x of [.23,.417,.605]){
      cyl(x,1.204,1.061,.067,.058,0xffb954,'brass',10,1,0,H);
      box(x,.954,1.053,.11,.044,.024,0x69ffff,'glow');
    }
    for(const x of [-.72,.72])for(const y of [.48,1.729])cyl(x,y,1.005,.053,.046,ochre,'trim',6,1,0,H);
    for(let i=-4;i<=4;i++)box(.19*i,1.798,1.01,.111,.066,.04,iron,'trim');
    box(0,2.081,1.103,1.68,.047,.023,0x74dbc8,'glow');
    plane(0,2.08,1.156,2.88,.621,0x41ede2,'shine');
    light.lamp(0,1.77,1.59,5.7,0x71c9c3,4.6);
  });
}

export function buildKeep(scene,a){
  const mats=finishes(false);
  livery(mats,a);
  mats.all.watchfire.forceSinglePass=true;
  const k=workshop(scene,mats),light=worldLight(scene,a,k,mats);
  const h=a.houses[0],water=forest(scene,a,mats,k,light);
  ramparts(k,h,light,a);k.flush('Blackpine battlements');
  stationInterior(k,h,light);generator(k,light);
  stationRooms(k,h,light,a.blocks.find(b=>b.kind==='radio'));
  k.flush('Blackpine Station');
  const mirrors=light.finish();
  return {...mirrors,dress:light.dress,dressProp:light.dressProp,update(t,dt,mode,cam,p,state,ctrl,renderer){
    k.detail(cam,mode);water.value=ctrl.steady?0:t;
    mats.all.beacon.color.setScalar(.06+.91*Math.pow(.5+.5*Math.cos(water.value*3),6));
    mats.all.watchfire.color.setScalar(1+.12*Math.sin(water.value*7)+.12*Math.sin(water.value*13));
    light.update(t,dt,mode,cam,p,state,ctrl,renderer);
  }};
}
