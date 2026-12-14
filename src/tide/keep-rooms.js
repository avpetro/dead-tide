// Blackpine's eight rooms use the same spaces and floor levels as the
// simulation. Local +z faces the front of each piece of furniture.
import {H,PI,TAU,paper,seed} from 'tide/scenery.js';
import {interior} from 'tide/interiors.js';

const ivory=0xe6ddc7,wood=0x79533b,oak=0xb17946,brass=0xd9a156,iron=0x36403b,ink=0x181f1f,
  sage=0x527665,teal=0x297c73,rust=0x99502f;
const sides=[-1,1];
const palettes={
  'Stores':       [0x5b653f,0xecd6a3,'#474a27',0xffda97,1],
  'Workshop':     [0x8b4828,0xddc29a,'#772d15',0xffb170,2],
  'Signal room':  [0x245463,0xc3d2c4,'#124451',0x9fd8ec,1],
  'Trading post': [0x763c26,0xf1debb,'#5f2918',0xffc572,0],
  'Infirmary':    [0x377f76,0xe1eddf,'#165457',0xbff8f1,3],
  'Barracks':     [0x494936,0xd8c294,'#443820',0xffbe8c,0],
  'Roof access':  [0x366458,0xb5c6bc,'#1d544b',0xa4dedf,2],
  'Mess hall':    [0x923e32,0xe8ce99,'#6c2118',0xffcb85,0]
};

// Printed visitor poster, a contour chart, a bulletin board and a ward
// placard all share one texture and one draw call in the station.
function printShop(mats){
  const rnd=seed(590),posters=paper(1536,1024,c=>{
    for(let k=0;k<4;k++){
      c.save();c.translate((k%2)*768,Math.floor(k/2)*512);
      c.beginPath();c.rect(0,0,768,512);c.clip();
      c.fillStyle=['#ebbd73','#cfb68b','#805137','#e0d9c0'][k];c.fillRect(0,0,768,512);
      function text(s,x,y,size,color){
        c.font=size+'px Anton';c.textAlign='center';c.fillStyle=color;c.fillText(s,x,y,690);
      }
      if(!k){
        c.fillStyle='#ffe6a1';c.beginPath();c.arc(480,196,101,0,TAU);c.fill();
        for(let j=0;j<4;j++){
          c.fillStyle=['#dc8640','#993c24','#22504a','#0d2e2e'][j];
          c.beginPath();c.moveTo(0,510);
          for(let i=0;i<=38;i++)c.lineTo(i*21,180+j*63+Math.sin(.44*i+j*6)*57+rnd()*36);
          c.lineTo(780,510);c.fill();
        }
        c.fillStyle='#0d2e2e';
        for(let i=0;i<36;i++){
          const x=rnd()*768,y=(1-.76*Math.abs(x-384)/384)*(187+143*rnd());
          for(let j=0;j<5;j++){
            c.beginPath();c.moveTo(x,y+34*j);c.lineTo(x+18+9*j,y+88+34*j);c.lineTo(x-18-9*j,y+88+34*j);c.fill();
          }
        }
        text('BLACKPINE FOREST',384,441,76,'#ffdea0');text('RANGER   DISTRICT    •    1936',384,484,29,'#ffdea0');
      }else if(k===1){
        c.strokeStyle='#725836';
        for(let i=0;i<12;i++){
          const x=rnd()*844,y=rnd()*604;
          for(let r=1;r<10;r++){
            c.beginPath();
            for(let j=0;j<=80;j++){
              const a=TAU*j/80,t=(1+.19*Math.sin(5*a)+.12*Math.cos(3*a))*r*18;
              c.lineTo(x+t*Math.cos(a),y+t*.8*Math.sin(a));
            }
            c.stroke();
          }
        }
        c.strokeStyle='#38696d';c.lineWidth=18;c.beginPath();c.moveTo(0,64);
        c.bezierCurveTo(311,90,216,458,800,386);c.stroke();
        c.strokeStyle='#77533170';c.lineWidth=2;
        for(let i=0;i<16;i++){
          c.beginPath();c.moveTo(i*48,0);c.lineTo(i*48,512);c.moveTo(0,i*48);c.lineTo(768,i*48);c.stroke();
        }
        c.fillStyle='#103735';c.fillRect(20,387,258,103);
        text('NORTH  RIDGE',149,435,35,'#ffdfaa');text('FIELD   SURVEY   04',149,471,22,'#ffdfaa');
        c.strokeStyle='#94261b';c.lineWidth=8;c.beginPath();c.arc(456,216,37,0,TAU);c.stroke();
        c.beginPath();c.moveTo(433,239);c.lineTo(479,193);c.moveTo(479,239);c.lineTo(433,193);c.stroke();
      }else if(k===2){
        for(let i=0;i<10;i++){
          c.save();c.translate(105+(i%5)*141,144+(i%2)*28+Math.floor(i/5)*202);c.rotate(rnd()*.45-.23);
          c.fillStyle=i%3?'#e3c99a':'#eee7c7';c.fillRect(-69,-95,137,186);
          c.fillStyle='#513e25';c.fillRect(-54,-74,67,18);
          for(let j=0;j<11;j++)c.fillRect(-54,-44+j*10,40+67*rnd(),3);
          c.fillStyle='#9b3920';c.beginPath();c.arc(0,-88,7,0,TAU);c.fill();c.restore();
        }
      }else{
        c.fillStyle='#1f5d57';c.fillRect(310,47,148,283);c.fillRect(243,114,282,148);
        text('INFIRMARY',384,425,78,'#1f5d57');text('S T A T I O N    0 4',384,479,33,'#1f5d57');
      }
      for(let i=0;i<2950;i++){
        c.fillStyle=i%2?'#2c160c25':'#fff8d428';
        c.fillRect(rnd()*768,rnd()*512,rnd()*6,rnd()*11);
      }
      c.restore();
    }
  });
  const m=mats.plain('stationPrint',.83);
  m.map=posters;m.userData.gain=1.52;
}

function rooms(k,h,light){
  const {box,cyl,at,plane,sign,rod}=k;
  function owner(x,z,y){
    return h.rooms.find(r=>Math.abs(y-r.floor)<.1&&x>=r.x0-.12&&x<=r.x1+.12&&z>=r.z0-.12&&z<=r.z1+.12);
  }
  const style=r=>palettes[r.name];
  for(const b of h.pieces){
    if(b.kind==='transom'){
      box(b.x,b.bottom+b.h*.5,b.z,b.w,b.h,b.d,wood,'wood');
      continue;
    }
    if(b.kind!=='partition')continue;
    const r=owner(b.x,b.z,b.bottom);
    const [tone,plaster,,,motif]=style(r),length=Math.max(b.w,b.d);
    at(b.x,b.bottom,b.z,b.dx?H:0,()=>{
      box(0,b.h/2,0,length,b.h,.224,plaster,'plaster');
      box(0,.635,0,length,1.27,.258,tone,'trim');
      for(const [y,t] of [[.083,.169],[1.284,.086],[3.213,.14]])box(0,y,0,length,t,.308,wood,'wood');
      box(0,1.36,0,length,.017,.303,brass,'trim');
      const n=Math.max(1,Math.floor(length/.96));
      for(let j=0;j<=n;j++)box((j/n-.5)*length,.638,0,.054,1.122,.277,tone,'trim');
      if(length<2.7)return;
      const front=b.dx?Math.sign(r.x-b.x):Math.sign(r.z-b.z);
      at(0,0,0,front<0?PI:0,()=>{
        // Keep the clock and the kitchen shelf clear of the print frames.
        if(r.name==='Mess hall'&&b.dx&&b.z>7)return;
        const print=r.name==='Mess hall'?0:b.dx?motif:motif===2?1:2;
        const w=Math.min(length-.51,2.28);
        box(0,2.235,.142,w+.105,1.48,.064,wood,'wood');
        plane(0,2.235,.182,w,1.368,0xffffff,'stationPrint',0,0,0,[(print%2)*.5+.002,print<2?.502:.002,.496,.496]);
      });
      at(0,0,0,front<0?0:PI,()=>{
        if(b.dx){
          k.mark(7,.43,2.893,.121,1.42,1.791);
          k.mark(1,.327,2.185,.133,.58,.752,-.088);
          k.mark(3,-.317,2.137,.131,.557,.716,.156);
          return;
        }
        for(const s of sides)box(s*.42,2.159,.164,.106,1.222,.083,tone,'trim');
        box(0,2.159,.207,.929,1.22,.067,brass,'brass');
        plane(0,2.159,.25,.85,1.154,0xffffff,'station04');
      });
    });
  }
  for(const d of h.passages){
    const r=owner(d.x,d.z,d.floor),[tone,,bg]=style(r);
    const signDir=Math.atan2(d.dx,d.dz)+((d.dx?r.x-d.x:r.z-d.z)>0?PI:0);
    at(d.x,d.floor,d.z,signDir,()=>{
      const w=d.width;
      for(const s of sides){
        box(s*(w/2+.08),1.6,0,.16,3.2,.347,wood,'wood');
        box(s*(w/2+.08),1.4,.184,.057,2.64,.029,tone,'trim');
        box(s*(w/2+.08),2.752,.182,.108,.108,.038,0xffd483,'glow');
      }
      box(0,3.143,0,w+.31,.36,.367,tone,'trim');
      box(0,3.139,0,w-.28,.36,.418,brass,'brass');
      sign(r.name.toUpperCase(),0,3.137,.218,w-.36,.312,bg,'#ffdfaa','Cond');
      const exit=d.dx?(d.z<0?'NORTH':'SOUTH')+(d.floor?' GALLERY':' GATE'):
        d.x<0?'STAIRS':d.floor?'EAST GALLERY':'GENERATOR';
      sign(exit,0,3.137,-.218,w-.36,.312,'#183433','#ffdfaa','Cond',PI);
      light.lamp(0,3.04,.41,3.91,0xffce84,3.3);
      box(0,.015,0,w,.026,.258,brass,'trim');
    });
  }
  for(const r of h.rooms){
    const [tone,,,color]=style(r);
    const {x,z,w,d,floor:y}=r,ceiling=y?3.78:3.59;
    const ward=r.name==='Infirmary',signals=r.name==='Signal room'||r.name==='Roof access';
    at(x,y,z,0,()=>{
      // Colour and fixture type distinguish the two storeys at a glance.
      if(ward||signals||r.name==='Workshop'||r.name==='Mess hall'){
        plane(0,.008,0,w-.22,d-.22,ward?0xc1e3d4:signals?0x848f86:0xb5a393,ward||r.name==='Mess hall'?'pavers':'cement',0,-H);
      }
      for(const s of sides){
        box(0,.015,s*(d*.5-.59),w-1.18,.012,.06,tone,'trim');
        box(s*(w*.5-.59),.015,0,.06,.012,d-1.18,tone,'trim');
      }
      for(const s of sides){
        const u=s*w*.217,v=signals?.74:0;
        if(ward||signals){
          box(u,ceiling-.336,v,1.86,.127,.49,tone,'trim');
          for(const j of sides)box(u,ceiling-.405,v+.126*j,1.68,.072,.099,color,'glow');
        }else{
          rod([u,ceiling,v],[u,ceiling-.45,v],.025,iron);
          cyl(u,ceiling-.502,v,.413,.224,tone,'iron',12,.35);
          cyl(u,ceiling-.619,v,.36,.042,color,'glow',12);
          k.bulb(u,ceiling-.657,v,.114,.114,.114,color,'glow');
        }
        plane(u,ceiling-.72,v,2.71,2.06,color,'shine',0,H);
        light.lamp(u,ceiling-.86,v,7.15,color,ward?2.7:4.25);
      }
    });
  }
  return owner;
}

function stationFurniture(k,h,light,owner){
  const {at,box,cyl,bulb,ring,shade}=k;
  const {page,bags,casework,lamp}=interior(k,light,false);
  const random=seed(1137);
  function mug(x,y,z,c){
    cyl(x,y+.073,z,.069,.146,c,'trim',9);
    cyl(x,y+.149,z,.06,.006,0x352014,'paint',9);
    ring(x+.075,y+.081,z,.043,.011,c,'trim');
  }
  function trunk(x,y,z,w,h,d,color){
    box(x,y+h*.5,z,w,h,d,color,'clapboard');
    for(const s of sides){
      box(x+w*.361*s,y+h*.5,z,.072,h+.011,d+.026,iron,'iron');
      box(x,y+h*(s===1?.886:.113),z,w+.018,.064,d+.021,wood,'wood');
    }
    box(x,y+h*.47,z+d*.51,w*.31,h*.24,.025,iron,'iron');
    box(x,y+h*.47,z+d*.51+.019,w*.23,h*.074,.024,brass,'trim');
  }
  function cabinet(w,d,height,store){
    for(const s of sides)for(const t of sides)box((w/2-.046)*s,height/2,(d/2-.043)*t,.086,height,.077,iron,'iron');
    for(let j=0;j<4;j++){
      const y=.14+(height-.194)*j/3;
      box(0,y,0,w,.085,d,oak,'wood');
      if(j===3)continue;
      for(const s of sides){
        if(j===2&&s===1){
          for(let i=-1;i<2;i++){
            const x=w*.225+i*.274;
            cyl(x,y+.254,0,.119,.41,store?sage:rust,'trim',10);
            for(const d of [.076,.431])cyl(x,y+d,0,.124,.039,brass,'brass',10);
            box(x,y+.493,0,.14,.067,.114,iron,'trim');
          }
        }else if(j===1&&s===-1)bags(-w*.24,y+.04,0,w*.38,.371,d*.78,iron);
        else trunk(w*.228*s,y+.056,0,w*.409,.36,d*.7,s<0?0xc69b67:0x95a088);
      }
    }
  }
  function consoleDesk(w,d,height){
    casework(0,0,0,w,d,.857,0x456258);
    box(0,.89,0,w+.046,.077,d,wood,'wood');
    for(const s of sides){
      const x=w*s*.243,z=d*.118;
      box(x,1.223,-d*.15,w*.455,height-.936,d*.485,iron,'iron');
      box(x,1.216,z-.023,w*.416,.517,.052,0x44524b,'trim');
      for(let i=-1;i<=1;i++){
        const p=x+i*.37;
        box(p,1.318,z+.019,.302,.172,.036,ink,'trim');
        box(p,1.328,z+.042,.262,.124,.016,s===1?0xe49f42:0x6ad5ad,'glow');
        box(p,1.324,z+.056,.015,.119,.011,ink,'trim',0,0,random()-.5);
        cyl(p,1.112,z+.048,.072,.063,ink,'trim',10,1,0,H);
        cyl(p,1.112,z+.087,.047,.019,brass,'brass',10,1,0,H);
      }
    }
    page(.53,.948,.309,-.14,.231);mug(-.741,.935,.286,sage);
    light.lamp(0,1.72,.806,3.63,0x69f6ca,3.23);
  }
  function cot(w,d,ward){
    const linen=ward?0x5a9c8f:0x686144;
    for(const x of sides)for(const z of sides)cyl(x*w*.452,.385,z*d*.468,.044,.751,ward?ivory:iron,'trim',8);
    box(0,.348,0,w,.153,d,ward?sage:wood,'trim');
    box(0,.496,0,w,.201,d-.123,ivory,'plaster');
    box(0,.631,d*.126,w+.044,.131,d*.654,linen,'plaster');
    box(0,.716,-d*.158,w+.025,.067,.213,ivory,'plaster');
    for(const s of sides){
      bulb(w*.227*s,.675,-d*.327,w*.218,.133,.328,0xfff4d7,'plaster');
      box(s*w*.494,.453,d*.134,.073,.477,d*.651,linen,'plaster');
      box(0,.713,d*.344+s*.065,w,.031,.035,ward?ivory:brass,'paint');
    }
    box(0,.628,-d*.478,w,.452,.096,ward?sage:wood,'trim');
    for(const s of sides){
      box(s*w*.443,.651,d*.48,.043,.58,.039,iron,'trim');
      box(w*.322*s,.601,d*.48,.033,.391,.04,iron,'trim');
    }
    box(0,.93,d*.48,w*.906,.056,.054,iron,'trim');
    box(0,.722,d*.49,w*.44,.227,.053,iron,'iron');
    k.sign(ward?'WARD  A':'RANGER',0,.724,d*.49+.031,w*.384,.188,'#1e322a','#e4d4a9','Cond');
    if(ward){
      // A small IV stand at the head of the cot.
      cyl(w*.473,1.435,-d*.47,.022,1.64,0xaaaaa9,'trim',7);
      box(w*.399,2.23,-d*.47,.296,.04,.042,iron,'trim');
      box(w*.33,2.024,-d*.47,.159,.335,.091,ivory,'plaster');
      box(w*.33,2.026,-d*.45,.164,.141,.065,sage,'trim');
      k.rod([w*.33,1.869,-d*.47],[w*.415,1.111,-d*.381],.012,0x95866d);
      k.rod([w*.415,1.111,-d*.381],[w*.274,.653,-d*.214],.012,0x95866d);
    }else{
      cyl(0,.819,.82,.126,w-.15,0xb19768,'leather',10,1,0,0,H);
      for(const s of sides)cyl(w*.311*s,.819,.82,.134,.067,iron,'trim',9,1,0,0,H);
    }
  }
  for(const b of h.pieces){
    if(b.kind!=='furniture')continue;
    const {x,z,h:height,bottom:y,dir}=b;
    const [w,d]=dir%2?[b.d,b.w]:[b.w,b.d];
    const r=owner(x,z,y);
    shade(x,y+.024,z,b.w+.97,b.d+.91,true);
    shade(x,y+.025,z,b.w+.22,b.d+.19);
    at(x,y,z,dir*H,()=>{
      switch(b.detail){
        case 'rack':
          cabinet(w,d,height,r.name==='Stores');break;
        case 'cases':{
          const n=Math.round(w/1.12),size=w/n;
          for(let i=0;i<n;i++){
            const u=(i+.5)*size-w/2;
            trunk(u,.026,0,size-.055,height*.49,d*.94,0xad9153);
            if(i===1)bags(u,height*.51,0,size*.823,.42,d*.68,rust);
            else trunk(u,height*.535,0,size-.102,height*.436,d*.91,sage);
          }
          break;
        }
        case 'radio':
          consoleDesk(w,d,height);break;
        case 'bed':
          cot(w,d,r.name==='Infirmary');break;
        case 'seat':
          box(0,.307,0,w,.572,d,wood,'wood');
          box(0,.543,.075,w,.211,d*.81,rust,'leather');
          box(0,.801,-d*.389,w,.538,.239,rust,'leather',0,-.08);
          for(let j=-3;j<=3;j++)box(j*.352,.794,-d*.25,.052,.416,.048,0xb06343,'leather');
          break;
        case 'kitchen':
          casework(0,0,0,w,d,.989,0x92a78d);
          box(0,1.007,0,w+.024,.076,d,ivory,'marble');
          box(-.38,1.051,0,.959,.042,.672,iron,'trim');
          box(-.38,1.08,0,.79,.021,.51,0x989a8d,'trim');
          k.arch(-.3,1.204,-.304,.16,.028,0xbdb49f);
          cyl(-.14,1.133,-.304,.033,.179,0xbdb49f,'trim',8);
          for(let i=0;i<6;i++)cyl(.61,1.073+i*.037,0,.17,.033,ivory,'trim',13,1.07);
          mug(.994,1.052,.074,rust);
          break;
        case 'desk':
          casework(0,0,0,w,d,.967,0x64442c);
          box(0,1.011,0,w,.113,d,oak,'wood');
          lamp(1.16,1.067,-.191,.88);
          page(.231,1.074,.114,.082,.293);
          bags(-.959,1.068,-.097,.676,.388,.452,iron);
          mug(-.192,1.065,-.24,ivory);
          break;
        case 'table':
          for(const s of sides)for(const t of sides)box(w*.435*s,.49,d*.391*t,.123,.984,.116,wood,'wood');
          box(0,.953,0,w,.095,d,oak,'wood');
          for(const s of sides){
            const u=s*.61;
            cyl(u,1.027,0,.184,.042,ivory,'trim',12,1.13);mug(u+.31,1.01,-.161,rust);
            box(u-.281,1.012,.017,.03,.018,.246,brass,'trim');
          }
          cyl(0,1.197,-.341,.102,.388,sage,'trim',10);
          cyl(0,1.412,-.341,.075,.064,iron,'trim',8);
          break;
      }
    });
  }
}

// Evidence of the station's hurried evacuation. Restrict work surfaces,
// personal effects and wiring to the already surveyed furniture and walls.
function details(k,light){
  const {at,box,cyl,ring,rod,mark,sign}=k;
  const random=seed(4685);
  function gauge(x,y,z,r){
    cyl(x,y,z,r,.085,ink,'trim',16,1,0,H);
    cyl(x,y,z+.045,r*.846,.026,ivory,'trim',16,1,0,H);
    for(let j=0;j<12;j++){
      const a=j*TAU/12;
      box(x+.68*r*Math.sin(a),y+.68*r*Math.cos(a),z+.066,r*.046,r*.23,.009,ink,'paint',0,0,-a);
    }
    box(x+.18*r,y+.16*r,z+.075,.05*r,r*.66,.016,rust,'trim',0,0,-.84);
    box(x-.14*r,y+.25*r,z+.083,.061*r,r*.78,.016,ink,'trim',0,0,.61);
  }
  // Bench tool board, spools and service log.
  at(-7.5,0,12.64,PI,()=>{
    box(0,2.091,0,3.39,1.65,.127,0x5b442c,'clapboard');
    box(0,2.94,0,3.49,.123,.35,iron,'iron');
    box(0,2.86,.106,2.92,.042,.057,0xffce8a,'glow');
    for(let j=0;j<4;j++)box(0,1.494+j*.349,.08,3.27,.054,.064,iron,'trim');
    for(let i=-3;i<=3;i++){
      const x=-.6+.21*i;
      rod([x,1.768,.139],[x,2.312,.139],.026,0x8d9790);
      ring(x,2.34,.139,.046+.008*(i+3),.02,0x8b9291,'trim');
      box(x,1.811,.149,.08,.195,.07,i%2?rust:ink,'trim');
    }
    for(const j of [0,1,2])ring(.493,2.01,.146,.264+.041*j,.028,j===2?iron:brass,'trim');
    mark(3,1.24,2.175,.119,.49,.71,-.132);
    light.lamp(0,2.52,.62,3.4,0xffbd74,3.9);
    mark(6,.083,.024,1.92,1.34,1.18,.225,true);
  });
  // The old long-wave receiver still has power.
  at(6.6,0,-12.62,0,()=>{
    box(0,2.315,0,3.025,1.352,.159,0x364c4d,'iron');
    box(0,2.32,.086,2.82,1.129,.099,0x192724,'trim');
    for(const s of sides){
      gauge(.98*s,2.343,.149,.271);
      for(let j=0;j<2;j++){
        const x=(1.615+j*.122)*s;
        cyl(x,2.1,.053,.045,2.82,j?iron:brass,'trim',6);
        for(const y of [1.277,2.388,3.09])box(x,y,.069,.146,.064,.129,iron,'iron');
      }
    }
    for(let j=-6;j<=6;j++){
      const x=.09*j,height=.095+.243*random();
      box(x,2.176+height*.5,.149,.039,height,.044,j>3?0xff9648:0x55cc98,'glow');
    }
    sign('DISTRICT   RELAY   04',0,2.644,.143,1.63,.187,'#142323','#ffda9f','Cond');
    for(const x of [-1,0,1])box(x,1.891,.159,.562,.046,.064,0xf48239,'glow');
    mark(7,.74,1.579,.012,1.1,1.56);
    light.lamp(0,2.196,.75,3.33,0x58ddbb,3.12);
  });
  // The archive and trader share the ranger badge.
  for(const [x,z,a,label] of [[-7.8,-12.627,0,'DRY  STORES'],[7.8,12.63,PI,'FIELD  SUPPLIES']]){
    at(x,0,z,a,()=>{
      for(const s of sides)box(1.366*s,2.415,.014,.101,1.057,.108,wood,'wood');
      box(0,2.541,.097,3.29,.55,.077,sage,'iron');
      sign(label,0,2.532,.156,3.155,.435,'#163631','#f6dca6','Cond');
      mark(7,.915,2.255,.016,1.3,1.89);
    });
  }
  // Medical traces and a boot trail leading out of the ward.
  at(-4.56,3.8,-9.35,-H,()=>{
    mark(6,0,.715,.083,1.22,1.19,.28,true);
    mark(4,-.355,.735,.257,.292,.334,.218,true);
    mark(6,.385,.021,1.618,1.21,1.22,.5,true);
  });
  for(let j=0;j<6;j++)mark(5,-5.165+j*.5,3.823,-6.25+(j%2?-.119:.119),.19,.33,-H+.241*random(),true);
  at(-3.136,3.8,-8.076,-H,()=>mark(4,0,1.593,.024,.339,.547,.165));
  // Mess-room clock and run of cups on a shelf over the kitchen sink.
  at(3.165,3.8,10.16,H,()=>{
    box(0,1.7,.139,2.57,.088,.386,wood,'wood');
    for(const s of sides)rod([s,.99,0],[s,1.677,.28],.032,iron);
    for(let j=0;j<7;j++){
      const x=.262*j-.785;
      cyl(x,1.867,.157,.104,.246,j%2?teal:ivory,'trim',10);
      cyl(x,1.994,.157,.119,.037,brass,'brass',10);
    }
  });
  at(3.165,3.8,10.16,H,()=>gauge(0,2.522,.03,.37));
  // Small snapshots, faded orders and foot traffic at the gate thresholds.
  for(let j=0;j<4;j++)at(0,0,0,H*j,()=>{
    mark(7,-2.659,2.372,13.119,1.13,2.577);
    mark(7,6.44,1.208,13.012,2.289,1.245);
    for(let i=0;i<4;i++)mark(5,.53+.218*(i%2),.022,11.824+i*.532,.171,.277,-.12+.231*random(),true);
  });
  for(const [x,z,y] of [[-5.9,7.922,0],[-6.7,-8.36,0],[5.7,-10.27,0],[-8.03,7.861,3.8]]){
    for(let i=0;i<5;i++)mark(i%2?1:3,x+random()*1.2,y+.025+i*.001,z+random()*.883,.293,.418,random()*TAU,true);
  }
}

export function stationRooms(k,h,light,mats){
  printShop(mats);
  const owner=rooms(k,h,light);
  stationFurniture(k,h,light,owner);
  details(k,light);
}
