import * as T from 'three';
import {paper,seed,H,PI,TAU} from 'tide/scenery.js';
import {packProp} from 'tide/packs.js';
import {car,wheel} from 'tide/evacuation.js';

const black=0x161e21,iron=0x36444a,steel=0x788781,bronze=0xb8763e,white=0xdfdbc9,
  gold=0xd69f4a,red=0x9d3725,amber=0xffbe52,wood=0x805432,ink=0x151619,mint=0x57cdb2;
const sides=[-1,1],tints=[0x6e918e,0xb45039,0x446880,0xba893f,0x556e45,0x7d5448];
const shopNames=['QUINCE  •  BAKERY','MAYFAIR PRESS','THE HERBARIUM','LANE RECORDS','RIBERA & SONS','GRAND  CINEMA'];

function annex(k,light,type,w,d,h,i){
  const {box,cyl,plane,sign,at,rod,shade}=k;
  const shop=type==='shop',garage=type==='garage',shed=type==='shed';
  const c=tints[i%tints.length],coat=shop?'brick':shed?'iron':'clapboard';
  const trim=garage?white:shed?0xe49039:shop?0x513027:steel;
  const name=shop?shopNames[i%shopNames.length]:garage?'CARPORT   '+(146+7*i):shed?'COLD STORAGE   '+(i+1):'FIELD LAB   '+(i+1);
  box(0,h*.5,0,w-.16,h-.04,d-.16,shop?white:garage?0xdeb78f:c,coat);
  box(0,h-.063,0,w,.126,d,steel,'cement');
  for(const j of sides){
    box(0,h-.09,j*(d/2-.035),w,.18,.12,trim,'trim');
    box(j*(w/2-.035),h-.09,0,.12,.18,d,trim,'trim');
    box(j*(w/2-.082),h*.48,0,.13,h-.19,.17,trim,'trim');
    for(const v of sides)box(j*(w/2-.082),h*.49,v*(d/2-.08),.16,h-.12,.14,trim,'trim');
    // Amber right angles on the climbable edges also read from neighbouring roofs.
    for(const v of sides){
      box(v*(w*.5-.37),h+.008,j*(d*.5-.132),.56,.014,.088,amber);
      box(v*(w*.5-.132),h+.008,j*(d*.5-.37),.088,.014,.56,amber);
    }
    at(0,0,j*d*.5,j>0?0:PI,()=>{
      box(0,1.2,-.05,w*.79,2.26,.073,shop?0x133840:garage?white:steel,shop?'lacquer':'iron');
      const n=shop?7:10;
      for(let q=1;q<n;q++){
        if(shop)box((q/n-.5)*w*.79,1.23,.011,.07,2.25,.111,trim,'trim');
        else box(0,q*.22,.001,w*.793,.046,.08,garage?0xa19986:iron,'trim');
      }
      for(const u of sides)box(u*w*.39,1.16,0,.18,2.32,.18,trim,'trim');
      if(shop){
        for(let n=0;n<17;n++){
          const x=(n-8)*w*.91/17,c2=n%2?c:white;
          box(x,2.12,.413,w*.91/17,.088,1.01,c2,'paint',0,.238);
          box(x,1.938,.88,w*.91/17,.17,.064,c2,'trim');
        }
        light.lamp(0,1.85,.56,4.2,0xffac63,2.17);
      }
      sign(name,0,2.46,.076,w*.65,.417,shop?'#531d23':garage?'#1f383d':'#233236','#fff0c2',shop?'serif':'Cond');
      for(const side of sides){
        box(side*.311,1.12,.083,.274,.055,.12,black,'trim');
        box(side*w*.434,2.4,.04,.179,.114,.134,amber,'glow');
      }
    });
  }
}

// Baked once for all freight doors. The raised locking bars remain real
// geometry but hinge plates, stencils and salt corrosion cost no extra draws.
function containerDoors(materials){
  const random=seed(713139);
  const m=materials.plain('freight',.72,.12);
  m.map=paper(1024,1024,c=>{
    for(let i=0;i<4;i++){
      c.save();c.translate(i%2*512,(i>>1)*512);
      c.beginPath();c.rect(0,0,512,512);c.clip();
      c.fillStyle=['#416661','#904632','#395465','#54603e'][i];c.fillRect(0,0,512,512);
      for(const x of [0,256]){
        c.strokeStyle='#151b22';c.lineWidth=9;c.strokeRect(x+3,2,250,508);
        for(let j=0;j<5;j++){
          const y=17+j*97;
          const bevel=c.createLinearGradient(0,y,0,y+85);
          bevel.addColorStop(0,'#07090bbb');bevel.addColorStop(.19,'#060c1022');
          bevel.addColorStop(.68,'#a8b69001');bevel.addColorStop(1,'#f3dec94b');
          c.fillStyle=bevel;c.fillRect(x+24,y,207,85);
        }
        for(let n=0;n<4;n++){
          const u=x===0?0:471,v=31+n*141;
          c.fillStyle='#1d2a2c';c.fillRect(u,v,41,29);
          c.fillStyle='#8e9180';c.fillRect(u+1,v+2,39,19);
          c.fillStyle='#3e413b';c.fillRect(u+14,v+9,6,6);
        }
      }
      c.font='24px Mono,monospace';c.fillStyle='#e0dbbc';c.textAlign='center';
      c.fillText(['NRSU 73','VRXU 62','PFXU 18','RLLU 44'][i],383,57);
      c.fillText(String(5485+i*629)+'  1',383,86);
      c.font='16px Mono,monospace';c.fillText('MAX GROSS',383,159);
      c.fillText('30 480 KG',383,178);
      c.fillStyle='#d5c993';c.fillRect(80,373,94,55);
      c.fillStyle='#303c41';c.fillRect(84,377,86,18);
      for(let j=0;j<4;j++)c.fillRect(84,399+j*7,57+random()*29,3);
      c.save();c.translate(128,209);c.rotate(PI/4);
      c.fillStyle='#d89a32';c.fillRect(-35,-35,70,70);
      c.strokeStyle='#2d2922';c.lineWidth=3;c.strokeRect(-30,-30,60,60);c.restore();
      c.font='39px Anton,sans-serif';c.fillText(String(i+1),128,223);
      for(let j=0;j<4200;j++){
        const x=random()*512;
        const y=j%2?random()*512:512-72*random()**2;
        c.fillStyle=j%3?'#78381f61':'#e8d8b42b';
        c.fillRect(x,y,.6+random()*3,1+random()**9*28);
      }
      c.restore();
    }
  });
}
function cargo(k,b,w,d,n){
  const {box,sign,at,plane}=k,tiers=b.h>4?2:1,h=b.h/tiers;
  // Split the tall stacks into actual container-height courses while
  // retaining exactly the same solid volume and walkable top.
  for(let tier=0;tier<tiers;tier++)at(0,tier*h,0,0,()=>{
    const paint=(n+2*b.skin+tier*3)%4,c=[0x638784,0xa95137,0x446880,0x64754c][paint];
    box(0,h*.5,0,w-.093,h-.093,d-.13,c,'iron');
    for(const j of sides){
      for(const y of [.087,h-.087]){
        box(0,y,j*(d*.5-.056),w,.174,.114,c,'iron');
        box(j*(w*.5-.04),y,0,.096,.174,d,c,'iron');
      }
      for(let x=-w*.5+.31;x<w*.5-.18;x+=.342)box(x,h*.5,j*(d*.5-.072),.13,h-.263,.06,c,'trim');
      sign((n+tier)%3?'NORTHSTAR / 13':'RIVERLINE',0,h*.62,j*(d*.5+.012),Math.min(w*.69,4),.572,'#233849','#d4e5da','Cond',j>0?0:PI);
      at(j*w*.5,0,0,j*H,()=>{
        plane(0,h*.5,.012,d-.119,h-.336,0xffffff,'freight',0,0,0,[paint%2*.5+.002,.502-(paint>>1)*.5,.496,.496]);
        for(const v of sides){
          for(const m of sides){
            const u=(v*.25+m*.144)*d;
            box(u,h*.5,.039,.051,h-.29,.049,steel,'trim');
            box(u+.067*m,.886,.078,.213,.059,.055,white,'trim');
          }
          box(v*(d*.5-.094),h-.095,0,.199,.175,.139,0xb5975f,'trim');
        }
      });
    }
  });
}

function market(k,light,w,d,h,i){
  const {box,cyl,at,rod,bulb,sign}=k,c=tints[i%6];
  const fruit=[0xb53424,0xefbe52,0x65933b];
  box(0,.53,0,w,1.06,d,0xb28362,'wood');
  for(const j of sides)for(const v of sides){
    cyl(j*(w*.5-.06),h*.5,v*(d*.5-.07),.062,h,wood,'wood',6);
  }
  if(h>1.78)for(let j=0;j<15;j++){
    const x=(j-7)*(w+.33)/15;
    for(const v of sides){
      box(x,h-.24,v*d*.301,(w+.35)/15,.098,d*.705,j%2?c:white,'paint',0,.367*v);
      box(x,h-.51,v*d*.619,(w+.35)/15,.237,.054,j%2?c:white,'trim');
    }
  }
  for(let j=-1;j<=1;j++){
    box(j*w*.311,1.134,0,w*.301,.19,d*.86,0xa68852,'wood');
    for(let q=-1;q<=1;q++)for(const v of sides)bulb(w*(j*.311+.085*q),1.24,v*d*.17,.17,.147,.148,fruit[j+1],'paint',0,0,0,6);
  }
  for(const v of sides)sign(['ORANGES','PEARS','LOCAL FRUIT'][i%3],0,.64,v*(d*.5+.018),w*.62,.38,'#454132','#eeddb8','serif',v===1?0:PI);
  light.lamp(0,h-.81,0,4.79,0xffb760,1.48);
}

function guard(k,w,d,marsh){
  const {box,at,cyl}=k;
  for(let i=0;i<4;i++){
    const span=i%2?d:w,across=i%2?w:d;
    at(0,0,0,i*H,()=>{
      const z=across*.5-.065;
      box(0,-.074,z,span,.227,.225,marsh?wood:steel,marsh?'wood':'cement');
      const n=Math.ceil(span/2.63);
      for(let q=0;q<=n;q++){
        const x=(q/n-.5)*span;
        cyl(x,.442,z,.062,.93,iron,'iron',6);
        if(q%3===0)cyl(x,.924,z,.073,.081,marsh?mint:amber,'glow',6);
      }
      for(const y of [.442,.862])box(0,y,z,span,.078,.106,y<.5?iron:marsh?steel:gold,'trim');
    });
  }
}

function coach(k,w,d,h){
  const {box,cyl,at,sign,rod}=k;
  const yellow=0xd8952c,rubber=0x181919,chrome=0xb1b7aa,rand=seed(2739);
  // Keep the roof at the exact height of the climbable platform. The
  // carriage steps inward above the belt line, ending at a rolled drip rail.
  box(0,.95,0,w,1.28,d,yellow,'iron');
  box(0,h-.84,0,w-.026,1.14,d-.086,black,'trim');
  box(0,h-.241,0,w,.343,d,yellow,'iron');
  box(0,h-.074,0,w+.016,.096,d-.065,0xddd4ae,'trim');
  box(0,h-.032,0,w-.046,.064,d-.286,0xe4dab5,'trim');
  for(const j of sides){
    const z=j*d*.5,yaw=j===1?0:PI;
    box(0,.395,z,w,.207,.064,rubber,'trim');
    for(const y of [.56,.74,1.41])box(0,y,z,w,.075,.064,rubber,'trim');
    box(0,h-.144,z,w,.051,.062,chrome,'trim');
    const n=Math.floor(w/1.11),bay=w/n;
    for(let m=0;m<n;m++){
      const x=bay*(m+.5)-w*.5;
      const glass=[0x1b303e,0x253c46,0x263239,0x243d4c][m%4];
      const door=m===n-1&&j===1;
      if(door){
        box(x,1.42,z+.044,bay-.092,2.24,.041,black,'trim');
        for(const s of sides){
          for(const y of [.972,1.998])box(x+bay*s*.219,y,z+.071,bay*.363,.89,.019,glass,'lacquer');
        }
        box(x,.348,z+.071,bay-.093,.058,.078,chrome,'trim');
      }else{
        box(x,h-.866,z-j*.03,bay-.015,.976,.063,rubber,'trim');
        box(x,h-.866,z+j*.004,bay-.115,.87,.029,glass,'lacquer');
        box(x,h-.755,z+j*.023,bay-.076,.044,.03,chrome,'trim');
        box(x,h-1.32,z+j*.022,bay-.077,.028,.038,steel,'trim');
        box(x,h-.866,z+j*.029,bay-.109,.883,.003,0x345060,'glass');
        for(const v of sides)box(x+v*(bay/2-.023),h-.86,z,.043,1.06,.08,yellow,'trim');
        for(const y of [.84,1.305])for(let t=0;t<3;t++)box(x+(t-1)*bay*.38,y,z+j*.008,.024,.025,.024,bronze,'trim');
        if(m===4){
          // A fractured pane, part of the same static geometry batch.
          for(let i=0;i<12;i++){
            const a=i*2.4,r=.07+rand()*.13;
            const point=(r,t)=>[x-.16+r*Math.cos(t),h-.99+r*Math.sin(t),z+j*.035];
            const tip=point(r*.57,a);
            rod(point(0,a),tip,.006,0x91adae,'trim',.76,3);
            rod(tip,point(r,a+.22*rand()),.004,0x789398,'trim',.3,3);
          }
        }
      }
    }
    for(let i=0;i<29;i++){
      const x=(rand()-.53)*w*.84;
      box(x,.858+rand()*.29,z+j*.007,.017+.035*rand(),.049+.29*rand(),.008,0x955824,'iron',0,0,rand()*.12-.06);
    }
    sign('ASHFIELD  PUBLIC  SCHOOLS',0,1.093,z+j*.041,4.3,.33,'#e0a538','#27190c','Cond',yaw,false);
    sign('06',-w*.433,1.11,z+j*.043,.58,.309,'#d69224','#241c0c','Cond',yaw,false);
    for(const v of sides){
      const x=v*w*.317;
      // Match the other vehicles' recessed hubs and tyre sidewalls.
      at(x,0,0,H,()=>wheel(k,-j*(d/2-.082),0,-j,true));
      const arc=i=>[x+.58*Math.cos(i*PI/12),.531+.58*Math.sin(i*PI/12),z+j*.067];
      for(let i=0;i<12;i++)rod(arc(i),arc(i+1),.054,rubber,'trim',1,5);
      box(v*(w*.5-.253),h-.261,z+j*.017,.18,.09,.056,v>0?amber:red,'lacquer');
      box(j*w*.5,h-.895,v*d*.232,.032,.931,d*.419,0x253e48,'lacquer');
      box(j*w*.5,.863,v*d*.371,.091,.208,.319,black,'trim');
      box(j*(w*.5+.049),.863,v*d*.371,.038,.14,.253,j>0?amber:red,'glow');
      if(j>0){
        rod([w*.5+.028,1.603,v*.87],[w*.5+.028,1.868,v*.44],.02,rubber,'trim');
        rod([w*.5+.034,1.738,v*.824],[w*.5+.034,1.941,v*.254],.018,rubber,'trim');
      }
    }
    box(j*w*.5,.42,0,.174,.29,d,iron,'trim');
    sign('SCHOOL BUS',j*w*.5+j*.037,h-.269,0,d*.741,.232,'#241815','#eab850','Cond',j*H);
  }
  box(w*.5,.947,0,.079,.551,1.43,black,'trim');
  for(let i=0;i<7;i++)box(w*.5+.049,.742+i*.068,0,.037,.019,1.41,steel,'trim');
  const x=w*.393,z=-d*.5;
  cyl(x,1.417,z-.083,.33,.068,white,'trim',8,1,0,H);
  cyl(x,1.417,z-.119,.301,.031,red,'trim',8,1,0,H);
  sign('STOP',x,1.417,z-.139,.46,.188,'#a12719','#fff3d6','Cond',PI,false);
}
function fountain(k,light,w,d,h,hotel){
  const {box,cyl,ring,bulb,rod,at,shade}=k,r=Math.min(w,d)*.48;
  const stone=hotel?0xc1ab83:0xc6ba9a;
  cyl(0,.274,0,r,.55,stone,'marble',24);
  cyl(0,.571,0,r*.94,.09,0x41646a,'lacquer',24);
  ring(0,.59,0,r*.962,.095,stone,'marble',0,H,0,28);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    for(let j=0;j<4;j++){
      const p=u=>[Math.sin(a)*r*.76*u,.605+(1-u)*(h-.68)+.28*Math.sin(u*PI),Math.cos(a)*r*.76*u];
      rod(p(j/4),p((j+1)/4),.023,0x9bd3dc,'glass',1,5);
    }
  }
  cyl(0,h*.5,0,r*.231,h,bronze,'brass',12,.67);
  cyl(0,h-.218,0,r*.22,.26,stone,'marble',16,1.86);
  bulb(0,h+.04,0,.21,.269,.21,gold,'brass');
  light.lamp(0,1.29,0,5.4,0x73e2ee,2.33);
}

function placeStreets(ctx,plants){
  const {a,k,light,scene}=ctx,{box,at,plane,cyl,rod,bulb,shade,ring,sign}=k;
  const hotel=a.id==='vesper',town=a.id==='town',ash=a.id==='ashfield',marsh=a.id==='blackwater';
  const rand=seed(12471);
  if(a.id==='pier')containerDoors(ctx.materials);
  let annexNo=0;
  for(const [i,b] of a.props.entries()){
    const {x,z,detail,h}=b,w=Math.max(b.w,b.d),d=Math.min(b.w,b.d),yaw=b.w>=b.d?0:H;
    const prop=(key,height,y=0,ang=yaw)=>packProp(scene,key,x,y,z,height,ang);
    if(detail!=='basin')shade(x,.028,z,b.w+1.57,b.d+1.57,true);
    if(detail==='car'){car(k,{...b,tint:b.skin%5});continue}
    if(detail==='tree'){
      // Forked trunks at street level. Keep the nearest branches above
      // the walking path and root each species in its actual substrate.
      const bare=marsh&&i%3!==0,s=h*(.129+rand()*.035);
      plants.tree(x,z,s,!(ash&&i%3===0),bare,i%2?'lace':'leaf');
      if(town){
        cyl(x,.009,z,.79,.052,iron,'iron',20);
        cyl(x,.03,z,.6,.025,0x8b7256,'mulch',15);
        for(let j=0;j<14;j++){
          const q=j*TAU/14;
          box(x+.685*Math.sin(q),.037,z+.685*Math.cos(q),.052,.011,.137,ink,'trim',q);
        }
      }else{
        for(let q=0;q<7;q++){
          const t=q*2.399,l=.45+rand()*.42;
          const u=x+l*Math.cos(t),v=z+l*Math.sin(t);
          if(marsh){
            rod([x,.36+rand()*.69,z],[u,-.14,v],.108,0x726951,'bark',.38,5);
            if(q%2===1)plane(u,.13,v,.52,.72,0x91b076,'frond',t,.36,0,[.046,.141,.22,.793]);
          }else if(q%2===0)packProp(scene,'grass',u,-.04,v,.25+rand()*.21,rand()*PI);
          plants.shoot(u,-.051,v,marsh?1.63:.77);
        }
      }
      continue;
    }
    at(x,0,z,yaw,()=>{
      if(['garage','shed','shop','shack'].includes(detail))annex(k,light,detail,w,d,h,annexNo++);
      else if(detail==='basin'){
        guard(k,w,d,marsh);
        if(marsh){
          prop('rowboat',Math.min(1.2,d*.19),-.214,yaw+.49);
          for(let n=0;n<19;n++){
            const p=k.position((rand()-.5)*w*.91,-.061,(rand()-.5)*d*.83);
            packProp(scene,'lily',p.x,p.y,p.z,.083+rand()*.094,rand()*TAU);
          }
        }else prop('buoy',1.28,-.11);
      }else if(detail==='hedge'){
        box(0,h*.405,0,w-.08,h*.81,d*.84,0x505a36,'turf');
        for(let u=-w*.5+.26;u<w*.5;u+=.62){
          const p=k.position(u,h-.61,0);packProp(scene,'bush',p.x,p.y,p.z,.48+rand()*.12,rand()*PI);
          for(const j of sides){
            const bend=.22+rand()*.48,ink=rand()>.5?0xbab378:0x91a061;
            plane(u,.49*h,d*j*.44,1.12,h*.98,ink,'ivy',.47*j,.16*j,bend*j);
            plane(u,.82*h,d*j*.29,.91,.69,ink,'leaf',.91*j,.49*j,bend*j);
          }
        }
      }else if(detail==='bus')coach(k,w,d,h);
      else if(detail==='van')prop(b.skin?'ambulance':'van',Math.min(h,w*.49,d*.95),0,yaw+H);
      else if(detail==='container')cargo(k,b,w,d,i);
      else if(detail==='barrel'||detail==='crate'){
        const unit=detail==='crate'?1.42:1.09,cols=Math.max(1,Math.round(w/d)),rows=Math.max(1,Math.round(h*unit/d));
        if(detail==='barrel'){
          for(let q=0;q<cols;q++){
            const p=k.position((q+.5-cols*.5)*w/cols,0,0);
            const size=Math.min(h,w/(cols*1.08),d/1.08);
            cyl((q+.5-cols*.5)*w/cols,(h-size)/2,0,size*.536,h-size,iron,'iron',14);
            packProp(scene,'barrel',p.x,h-size,p.z,size,yaw);
          }
          return;
        }
        if(detail==='crate'&&w<2.5){
          const size=Math.min(w/1.7,d/1.4,h);
          box(0,(h-size)*.5,0,w,h-size,d,0x8d7254,'wood');
          for(const j of sides)box(j*w*.349,(h-size)*.5,0,.043,h-size,d+.026,iron,'trim');
          prop('crate',size,h-size,yaw+H);
          return;
        }
        if(rows>2||Math.abs(h*unit/rows-d)>.27){
          box(0,h*.5,0,w,h,d,0x926842,'wood');
          for(const j of sides)box(w*.39*j,h*.5,0,.073,h+.05,d+.044,iron,'iron');
        }else for(let u=0;u<cols;u++)for(let v=0;v<rows;v++){
          const p=k.position((u+.5-cols*.5)*w/cols,h*v/rows,0);
          packProp(scene,detail,p.x,p.y,p.z,h/rows,yaw+H);
        }
      }else if(detail==='screen'&&hotel){
        // Linen-backed library partitions. The furniture actually sits in
        // the wall recess, inside its obstruction footprint.
        box(0,h*.5,0,w,h,.33,0x86532b,'wainscot');
        for(const j of sides){
          box(0,h-.064,0,w+.074,.152,d,gold,'brass');
          box(0,.15,0,w,.294,d,0x664226,'wainscot');
          box(j*w*.49,h*.5,0,.16,h,d,bronze,'brass');
          for(let u=-w/2+.85;u<w/2-.45;u+=1.089){
            const p=k.position(u,.26,j*.219);
            packProp(scene,'bookcase',p.x,p.y,p.z,2.34,yaw+(j<0?PI:0));
          }
          sign('VESPER   /   READING ROOM',0,2.944,j*.211,2.972,.316,'#3f281c','#d8ab69','serif',j>0?0:PI);
          light.lamp(0,2.65,j*1.089,4.63,0xffbc79,1.29);
        }
      }else if(detail==='garden'){
        box(0,h*.43,0,w,h*.86,d,0xb4a484,'marble');
        for(let q=0;q<Math.max(1,w-1);q++)plants.palm(-w*.5+.5+q,0,.65,false,h*.82);
      }else if(detail==='palm'){
        plants.palm(0,0,1.21+(i%4)*.064);
      }
      else if(detail==='column'){
        cyl(0,h*.5,0,d*.43,h,0xccaa7e,'marble',18,.88);
        for(const u of [.133,.427,1.18,h-.52,h-.17])cyl(0,u,0,d*.509,.138,gold,'brass',18);
        light.lamp(0,1.6,.94,5.22,0xffbc69,1.8);
      }else if(detail==='statue'){
        // An armillary, visible above the stalls from the market entrance.
        const r=Math.min(d*.83,h*.29);
        cyl(0,.17,0,d*.5,.34,0xa89d84,'marble',10);
        cyl(0,(h-r)*.5,0,d*.37,h-r,0x817764,'marble',12,.61);
        for(let j=0;j<4;j++)ring(0,h-r,0,r-j*.14,.057,j%2?0x4c9887:bronze,'brass',j*1.2,j*.37,.59,28);
        rod([-.9*r,h-r*1.63,0],[.9*r,h-r*.37,0],.055,gold,'brass');
        bulb(0,h-r,0,.41,.41,.41,0xffc84a,'glow');
        light.lamp(0,h-r,0,7,0xffc364,2.74);
      }else if(detail==='fountain')fountain(k,light,w,d,h,hotel);
      else if(detail==='tank'||detail==='pump'){
        const n=Math.round(w/d);
        for(let j=0;j<n;j++){
          const u=w*((j+.5)/n-.5),r=Math.min(d,w/n)*.471;
          cyl(u,h*.5,0,r,h,0x709687,'iron',16);
          for(const y of [.16,h*.53,h-.186])cyl(u,y,0,r+.064,.123,y<1?iron:gold,'trim',16);
          sign('HIGH  WATER',u,h*.61,r+.01,1.31,.283,'#4a3322','#ffc589');
          rod([u-r*.62,h,0],[u-r*.62,h+.48,0],.099,iron);
          ring(u,h*.52,r+.07,.239,.046,red,'trim');
        }
      }else if(detail==='market')market(k,light,w,d,h,i);
      else if(detail==='fence'){
        for(let u=-w*.5+.1;u<w*.5;u+=.37)box(u,h*.5,0,.334,h,.119,white,'clapboard');
        for(const y of [.334,h-.31])box(0,y,.093,w,.136,.12,wood,'wood');
      }else if(detail==='lamp'){
        prop(town?'lamp':'streetlamp',h,0,yaw+i%4*H);
        light.lamp(0,h-.77,0,7.13,town?0xffb458:0xbbdeff,2.9);
      }else if(detail==='rock'){
        prop('rocks',Math.min(w*.35,h),-.11);
      }else if(detail==='bench'){
        for(const u of [-1,0,1])box(0,.57,u*d*.28,w,.082,d*.243,wood,'wood');
        for(const j of sides){
          box(w*.37*j,.283,0,.121,.591,d*.89,iron,'iron');
          box(w*.37*j,h*.5,-d*.389,.091,h,.095,iron,'iron');
        }
        box(0,h-.178,-d*.39,w,.29,.121,wood,'wood');
      }else if(detail==='sofa'){
        const size=Math.min(w/2.13,h);
        prop('sofa',size);
        if(w>size*2.13+.65){
          for(const j of sides){
            const end=j*(w*.25+size*.5325),span=w*.5-size*1.065;
            box(end,.309,0,span-.05,.617,d*.92,0x824522,'wainscot');
            const p=k.position(end,.617,0);
            if(j<0)packProp(scene,'floorLamp',p.x,p.y,p.z,1.07,yaw);
            else packProp(scene,'pot',p.x,p.y,p.z,.58,yaw);
          }
        }
      }
      else if(detail==='counter'){
        box(0,h*.5,0,w,h,d,0x79452e,'wainscot');
        box(0,h-.014,0,w+.09,.089,d+.09,0xdac298,'marble');
        sign('RECEPTION',0,h*.55,d*.5+.01,2.13,.41,'#301c1a','#e1c089','serif');
        prop('radio',.281,h+.04);
        if(w>6){
          for(const j of sides){
            const p=k.position(j*2.91,5.81,0);
            packProp(scene,'fan',p.x,p.y,p.z,.78,yaw);
            cyl(j*2.91,9.16,0,.038,5.22,bronze,'brass',6);
          }
        }
      }else{
        box(0,h*.5,0,w,h,d,hotel?0xd1b994:0x82928e,hotel?'wall':'cement');
        for(const y of [.12,h-.12])box(0,y,0,w+.042,.125,d+.042,hotel?gold:iron,'trim');
      }
    });
  }
}

// Two irregular silhouettes share one small cutout for the distant
// treeline. Reserve real geometry for the trees players can reach.
function pineLine(materials){
  const rand=seed(72466);
  const map=paper(512,512,c=>{
    c.lineCap='round';
    function line(x,y,u,v,r,color){
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
      c.lineWidth=r;c.strokeStyle=color;c.stroke();
    }
    for(let j=0;j<2;j++){
      const x=128+j*256;
      line(x,508,x,36,8,'#594a38');
      line(x,165,x,14,4,'#414d32');
      for(let i=0;i<92;i++){
        const t=i/92,y=27+t*(j?373:316),sign=i%2?1:-1;
        const span=sign*(12+101*Math.pow(t,.73))*(.52+rand()*.48);
        const fall=11+rand()*32;
        line(x,y,x+span,y+fall,3,'#293f30');
        for(let n=0;n<24;n++){
          const u=n/24,px=x+u*span,py=y+u*fall;
          const thick=3+(1-u)*9;
          line(px,py,px+sign*(7+rand()*17),py+rand()*27-9,thick,
            ['#42593b','#324933','#78865b','#203b2e'][rand()*4|0]);
        }
      }
    }
  });
  const m=materials.flat('mistPines',map,{alphaTest:.46,side:T.DoubleSide});
  m.userData.gain=.78;
}
function skyline(ctx){
  const {a,scene,k,light}=ctx;
  const {box,cyl,plane,at,rod,bulb,arch,sign,ring}=k;
  const rand=seed(37651),town=a.id==='town',marsh=a.id==='blackwater',ash=a.id==='ashfield';
  const add=(key,x,y,z,height,yaw=0)=>packProp(scene,key,x,y,z,height,yaw);
  function cable(start,end,sag,lanterns=false){
    const n=lanterns?18:9;
    let prev=start;
    for(let i=1;i<=n;i++){
      const u=i/n;
      const next=start.map((v,j)=>v+u*(end[j]-v)-(j===1?4*sag*u*(1-u):0));
      rod(prev,next,.023,black,'cable',1,5);
      if(lanterns&&i<n)at(...next,0,()=>{
        cyl(0,-.11,0,.022,.22,black,'trim',5);
        if(i%2===1){
          const lit=i%7!==0;
          bulb(0,-.38,0,.151,.249,.151,lit?(i%3?amber:red):iron,lit?'glow':'paint',0,0,0,7);
          cyl(0,-.61,0,.098,.088,bronze,'trim',7);
          if(lit&&i%4===1)light.lamp(0,-.77,0,6.8,0xffb159,1.62);
        }else{
          const c=tints[i%tints.length];
          for(const f of [0,PI])plane(0,-.51,0,.324,.61,c,'paint',f,.092);
        }
      });
      prev=next;
    }
  }
  if(a.id==='vesper'){
    // Door plaques are part of the destructible wall in buildings.js.
    for(const b of a.props.filter(b=>b.detail==='screen')){
      const p=b.w>=b.d;
      for(const j of sides){
        const x=b.x+(p?0:j*b.w*.37),z=b.z+(p?j*b.d*.37:0);
        add('pot',x,b.h,z,1.07);
      }
    }
    // On the upper perimeter, open hotel rooms overlook the court.
    // Balconies are outside the reachable floor beside the glazed facade.
    for(let i=0;i<4;i++)at(0,0,0,i*H,()=>{
      for(let j=-2;j<=2;j++){
        const x=j*18.9;
        box(x,5.97,-50.69,9.3,.256,3.46,0x693f28,'wainscot');
        const plant=k.position(x-3.1,6.13,-50.68),suite=k.position(x+2.92,6.13,-50.69);
        const table=k.position(x,6.13,-50.21),seat=k.position(x+1.21,6.13,-50.53);
        packProp(scene,'palm',plant.x,plant.y,plant.z,2.26,i*H);
        packProp(scene,'table',table.x,table.y,table.z,.74,i*H);
        packProp(scene,'chair',seat.x,seat.y,seat.z,1.27,i*H-H);
        packProp(scene,j===0?'bed':'armchair',suite.x,suite.y,suite.z,j===0?.99:1.15,i*H);
        const c=(i+j+4)%3===0?0x89716a:bronze;
        box(x,7.13,-48.96,9.29,.091,.094,c,'brass');
        for(let q=-8;q<=8;q++)cyl(x+q*.57,6.6,-48.96,.026,1.06,c,'brass',6);
        light.lamp(x,7.73,-50.88,7.3,(i+j)%3?0xffc284:0x79bfea,2.28);
      }
    });
    for(const z of [-44,-29,-13,4,20,37])for(const j of sides){
      const x=j*45;
      box(x,10.96,z,4.21,.27,2.83,0x906945,'brass');
      box(x,10.74,z,3.75,.23,2.38,0xffdc9a,'glow');
      light.lamp(x,8.15,z,12.3,0xffd59a,3.9);
    }
  }else if(ash){

    for(let side=0;side<4;side++){
      const f=side*H,X=Math.sin(f),Z=Math.cos(f);
      for(let i=0;i<5;i++){
        const u=i*22-44,v=64+rand()*4;
        add('house'+(1+(i+side)%3),u*Z-v*X,-.32,-u*X-v*Z,8.42+rand()*4,f);
      }
      for(let i=0;i<24;i++){
        const u=rand()*134-67,v=58+rand()*22;
        add(i%4?i%2?'oakFall':'oak':'pine',u*Z-v*X,-.4,-u*X-v*Z,7+rand()*11,rand()*PI);
      }
    }
    add('waterTower',-3,-.12,-69,32);
    add('ambulance',19,-.21,-56,2.68,-.91);
    add('car',14,-.21,-55,1.78,.53);
    add('signal',12,-.15,-55,4.7);
    add('tent',-53,-.22,37,3.86,H);
    add('brokenBench',-53,-.24,33,1.48,H);
    add('dumpster',36,-.21,55,1.64,H);
    add('barrier',42,-.23,55,1.2);
    for(const b of a.props.filter(b=>b.detail==='lamp').sort((u,v)=>u.z-v.z)){
      const [x,z]=[b.x,b.z];
      // One street sign per junction, readable in the approach direction.
      box(x,2.79,z+.11,1.89,.321,.068,0x19544b,'trim');
      sign(z>11?'WILLOW LANE':z<0?'ORCHARD WAY':'JUNIPER CT',x,2.79,z+.155,1.83,.286,'#16463c','#f6efc6');
    }
    for(const side of sides){
      let last;
      for(let j=0;j<6;j++){
        const x=side*53.5,z=-49+j*20.5;
        add('pole',x,0,z,8.49,H);
        if(last)cable(last,[x,7.98,z],1.57);
        last=[x,7.98,z];
      }
    }
    // Tethered fall-fair balloons, still visible from the cul-de-sac.
    for(let i=0;i<7;i++){
      const x=-22.7+Math.sin(i*2.31)*1.44,z=33+Math.cos(i*2.31)*1.31;
      const y=8.61+i*.37;
      rod([-21,4.03,32.28],[x,y,z],.014,steel,'cable',1,4);
      bulb(x,y,z,.347,.427,.342,i%3===1?amber:i%3?red:mint,'lacquer');
    }
  }else if(town){
    // The bell tower anchors the north end, with a distinct silhouette from
    // the playable clock roof. String lights link the actual shop corners.

    for(let side=0;side<4;side++)at(0,0,0,side*H,()=>{
      for(let i=-4;i<=4;i++){
        const x=i*13.68,z=-62-1.8*rand(),h=6.51+rand()*9,col=[0xca9c75,0x905439,0xc1be93,0x8fa3a9][(i+4+side)%4];
        box(x,h*.5,z,13.51,h,9.7,col,'plaster');
        for(const j of sides)box(x+j*3.4,h+1.31,z,7.42,.317,10.41,0x884c33,'slate',0,0,-.387*j);
        box(x-4.45,h+.88,z-1,.88,4.3,1.24,red,'brick');
        for(let y=3.93;y<h-.65;y+=3.24)for(let m=-2;m<=2;m++){
          const u=x+m*2.45;
          box(u,y,z+4.89,1.183,1.83,.14,rand()>.76?0x9c6332:0x232836,'ink');
          box(u,y-.97,z+5.04,1.37,.168,.4,white,'trim');
        }
      }
    });
    at(-6,0,-63,0,()=>{
      box(0,10.3,0,8,20.6,7,0xd1ad7d,'brick');
      for(const y of [15.6,19.8,27.3])box(0,y,0,8.85,.56,8.07,white,'cement');
      for(const j of sides)for(const v of sides)box(3.3*j,23.52,3.18*v,.96,7.43,.96,0xe6ccaf,'cement');
      arch(0,23.4,3.41,3.24,.46,white,'cement');
      cyl(0,24.37,0,1.36,2.19,bronze,'brass',14,.61);
      cyl(0,32,0,5.29,9.5,0x497475,'iron',4,.049,.785);
      cyl(0,37,0,.166,2.1,gold,'brass',8);
      bulb(0,38.08,0,.42,.42,.42,gold,'brass');
    });
    const stalls=a.props.filter(b=>b.detail==='market');
    for(let i=1;i<stalls.length;i++){
      const p=stalls[i-1],q=stalls[i];
      const dist=Math.hypot(p.x-q.x,p.z-q.z);
      if(dist<7||dist>29)continue;
      for(const b of [p,q])rod([b.x,1,b.z],[b.x,5.56,b.z],.053,bronze,'iron');
      cable([p.x,5.56,p.z],[q.x,5.56,q.z],.862,true);
    }
    for(let i=0;i<4;i++){
      const f=i*H;
      cable([51*Math.cos(f)-21*Math.sin(f),6,-21*Math.cos(f)-51*Math.sin(f)],[51*Math.cos(f)+21*Math.sin(f),6,21*Math.cos(f)-51*Math.sin(f)],1.41,true);
    }
    for(const b of a.props.filter(p=>p.detail==='shop')){
      const yaw=b.w>b.d?H:0,dx=b.w>b.d?-Math.sign(b.x)*b.w*.51:0,dz=b.d>b.w?-Math.sign(b.z)*b.d*.51:0;
      add('awning',b.x+dx,1.68,b.z+dz,1.12,yaw+(dx<0||dz<0?PI:0));
    }
    add('crypt',-54.7,-.23,-24,5.83,H);
    for(let i=0;i<14;i++)add(i%4?'gravestone':'cross',-53.87-2.1*(i%2),-.2,-20+2.6*i,i%4?1.42:1.86,H+.2*rand());
    for(let i=0;i<8;i++)add(i%3===2?'dinette':'oak',54.32,-.22,i*13-46,i%3===2?3:8.11,rand()*PI);
  }else if(marsh){
    // Flooded pine forest. The west works stack and east turbines provide
    // different compass silhouettes through the same moving mist.
    pineLine(ctx.materials);
    for(let i=0;i<211;i++){
      const a=TAU*rand(),r=(58+rand()*37)/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
      const x=Math.cos(a)*r,z=Math.sin(a)*r,h=8+rand()*16;
      if(i%6===0)add(i%12===0?'deadTree':'pine',x,-1.34,z,h*.7,a);
      else for(const yaw of [a+H,a+.36]){
        plane(x,h*.5-1.34,z,h*.43,h,i%3===1?0xb5d4ac:0x889572,'mistPines',yaw,0,.02*Math.cos(a),[.5*(i%2),0,.5,1]);
      }
    }
    for(let i=0;i<54;i++){
      const a=TAU*rand(),r=(53.5+rand()*8.74)/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
      add('boulder',Math.cos(a)*r,-1.08,Math.sin(a)*r,.95+rand()*1.34,a);
    }
    add('factory',-71,-.24,-8,23,H);
    add('smokestack',-64,-.24,-26,28);
    add('tank',-63,-.32,16,8.3);
    for(const b of a.props.filter(p=>p.detail==='pump'))for(const j of sides){
      add('fern',b.x+j*.87,-.16,b.z-.74,.51,rand()*PI);
      add('rocks',b.x-j*.84,-.09,b.z+.77,.29,rand()*PI);
    }
    for(let i=0;i<3;i++)add('turbine',74,-1,34-i*29,26+4*i,H);
    add('waterTower',17,-1,-63,21);
    for(const b of a.props.filter(b=>b.detail==='basin'))for(let i=0;i<16;i++){
      const x=b.x+(rand()-.5)*b.w,z=b.z+(rand()-.5)*b.d;
      add('grass',x,-.12,z,.27+rand()*.41,rand()*PI);
    }
  }else{
    add('liner',-87,-1.8,-13,22.3,.042);
    add('ship',18,-1.7,-81,17,H-.14);
    add('sailboat',-59,-.81,17,12.3);
    add('truck',59,0,-29,3.64,.12);
    add('container',59,0,26,3.08);
    add('container',59,3.08,26,3.04,.01);
    for(let i=0;i<6;i++)add('cone',55.8,0,13+1.45*i,.82);
    add('tug',31,-1.26,69,13.1,.68);
    for(let i=0;i<13;i++)add('buoy',i*9-54,-.973,61+rand()*4,1.7);
    add('office3',76,-.28,64,18.93,-.39);
    for(let i=0;i<9;i++)add(i%3===1?'office2':'office1',98+rand()*8,-1.21,17*i-74,17+rand()*18,-H);
    for(let z of [-28,18]){
      at(58,0,z,H,()=>{
        box(0,-.17,0,32,.41,12,steel,'cement');
        for(const j of sides){
          for(const v of sides){
            rod([j*10,0,v*4],[j*5.66,21,v*2.6],.71,0xd9692a,'iron',1,5,true);
            rod([j*8,8,v*3.8],[-j*5.66,21,v*2.6],.148,0xe88d3e,'trim',1,5,true);
          }
          box(0,20,j*2.56,59,.89,.61,0xda6631,'iron');
          box(0,22,j*2.56,59,.34,.28,0xd48749,'trim');
          for(let i=-29;i<29;i+=2.6)rod([i,20,j*2.56],[i+2.6,22,j*2.56],.137,gold,'trim');
          rod([j*29,22,0],[0,32,0],.136,iron,'iron');
        }
        box(0,26,0,.81,12,.96,0xcd5c22,'iron');
        box(-10,20,0,5,4,6,0xa03e1f,'iron');
        box(-10,20,3.05,4.4,2.1,.093,black,'lacquer');
        sign('PIER  13',-10,20,3.11,4,.84,'#74260e','#ffddac');
        for(const j of sides)rod([14+j*2,19.64,0],[14+j*2,10,0],.072,black,'iron');
        box(14,10,0,4.5,.44,2.2,amber,'iron');
        cyl(0,32.28,0,.236,.45,red,'glow');
      });
    }
  }
}

// Subtle movement gives each skyline a time cue, without animating the
// static shadow map. Warm lights stand out through the fog at the lab.
function motion(ctx){
  const {scene,a}=ctx;
  if(a.id!=='pier'&&a.id!=='blackwater')return ()=>{};
  const marsh=a.id==='blackwater';
  const n=marsh?780:26,rand=seed(14526);
  const points=new T.BufferGeometry(),xyz=new Float32Array(n*3);
  for(let i=0;i<n;i++){
    xyz[i*3]=(rand()-.5)*(marsh?100:120);
    xyz[i*3+1]=marsh?.26+rand()*1.87:14+rand()*16;
    xyz[i*3+2]=(rand()-.5)*(marsh?100:120);
  }
  points.setAttribute('position',new T.BufferAttribute(xyz,3));
  const material=new T.ShaderMaterial({
    uniforms:{u:{value:0},h:{value:800},swarm:{value:+marsh}},
    transparent:true,depthWrite:false,blending:marsh?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`uniform float u,h,swarm;
      varying float v;
      void main(){
        float t=u+position.x*.281+position.z*1.36;
        vec3 p=position;
        p.x+=swarm>.5?sin(t*.78)*.69:13.*sin(t*.21);
        p.z+=swarm>.5?sin(t*.66)*.45:17.*cos(t*.21);
        p.y+=.26*cos(t*.83);
        vec4 a=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*a;
        float d=length(a.xyz);
        gl_PointSize=clamp(h*(swarm>.5?.088:.86)/max(d,1.),1.9,11.);
        v=swarm>.5?(1.-smoothstep(9.,29.,d))*(.09+.43*pow(.5+.5*sin(t*2.4),3.)):.67;
      }`,
    fragmentShader:`uniform float swarm; varying float v;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float c=1.-smoothstep(0.,.51,length(uv));
        if(swarm>.5)gl_FragColor=vec4(.91,1.,.38,v*c);
        else gl_FragColor=vec4(.105,.15,.24,v*(1.-smoothstep(.036,.16,abs(uv.y+.42*abs(uv.x)))));
      }`
  });
  const swarm=new T.Points(points,material);scene.add(swarm);swarm.renderOrder=4;
  swarm.name=marsh?'Fireflies':'Gulls';
  return (t,dt,mode,cam,p,state,ctrl)=>{
    swarm.visible=!!mode&&!ctrl.steady&&p.floor>=0;
    material.uniforms.u.value=t;
    material.uniforms.h.value=Math.min(1300,globalThis.innerHeight||800);
  };
}

export function furnishDistrict(ctx,plants){
  placeStreets(ctx,plants);
  ctx.k.flush('Street furniture');
  skyline(ctx);
  return motion(ctx);
}
