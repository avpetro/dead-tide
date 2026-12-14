// Blackpine's service bays frame the east aisle. The other approaches to
// the generator stay open. Local +z faces each work surface.
import {H,PI,TAU,seed} from 'tide/scenery.js';
import {interior} from 'tide/interiors.js';

const ivory=0xe6ddc7,wood=0x79533b,oak=0xb17946,brass=0xd9a156,iron=0x36403b,ink=0x181f1f,
  sage=0x527665,rust=0x99502f;
const sides=[-1,1];

function bays(k,h,light){
  const {at,box,shade,rod}=k;
  for(const b of h.pieces){
    if(b.kind!=='partition')continue;
    at(b.x,b.bottom,b.z,0,()=>{
      const w=b.w,colour=b.z<0?0x356161:0x775037;
      box(0,b.h/2,0,w,b.h,b.d,0xb9bcb0,'plaster');
      box(0,.58,0,w,1.16,b.d+.014,colour,'clapboard');
      for(const y of [.094,1.18,3.19])box(0,y,0,w,.097,b.d+.043,iron,'iron');
      for(const s of sides)box((w/2-.05)*s,b.h/2,0,.1,b.h,b.d+.06,iron,'iron');
      shade(0,.011,0,w+.7,1.14,true);
    });
  }
  for(const b of h.passages){
    at(b.x,b.floor,b.z,0,()=>{
      const w=b.width;
      box(0,3.5,0,w,.6,.224,0xbfbcab,'plaster');
      box(0,3.24,0,w,.096,.32,iron,'iron');
      for(const s of sides){
        const x=(w/2+.102)*s;
        box(x,1.6,0,.202,3.2,.335,iron,'iron');
        box(x,.17,0,.23,.34,.36,0xb5aca2,'cement');
        rod([x,2.59,0],[x-.74*s,3.26,0],.075,iron,'iron',1,6);
      }
      const colour=b.z<0?0x89dac8:0xffb568;
      box(0,3.14,0,1.61,.069,.17,colour,'glow');
      light.lamp(0,2.79,0,5.6,colour,3.18);
    });
  }
}

function stationFurniture(k,h,light){
  const {at,box,cyl,shade}=k;
  const {bags,casework,lamp}=interior(k,light,false);
  const random=seed(1137);
  function trunk(x,y,z,w,h,d,color){
    box(x,y+h*.5,z,w,h,d,color,'clapboard');
    for(const s of sides){
      box(x+w*.361*s,y+h*.5,z,.072,h+.011,d+.026,iron,'iron');
      box(x,y+h*(s===1?.886:.113),z,w+.018,.064,d+.021,wood,'wood');
    }
    box(x,y+h*.47,z+d*.51,w*.31,h*.24,.025,iron,'iron');
    box(x,y+h*.47,z+d*.51+.019,w*.23,h*.074,.024,brass,'trim');
  }
  function cabinet(w,d,height){
    for(const s of sides)for(const t of sides)box((w/2-.046)*s,height/2,(d/2-.043)*t,.086,height,.077,iron,'iron');
    for(let j=0;j<4;j++){
      const y=.14+(height-.194)*j/3;
      box(0,y,0,w,.085,d,oak,'wood');
      if(j===3)continue;
      for(const s of sides){
        if(j===2&&s===1){
          for(let i=-1;i<2;i++){
            const x=w*.225+i*.274;
            cyl(x,y+.254,0,.119,.41,sage,'trim',10);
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
    light.lamp(0,1.72,.806,3.63,0x69f6ca,3.23);
  }
  for(const b of h.pieces){
    if(b.kind!=='furniture')continue;
    const {x,z,h:height,bottom:y,dir}=b;
    const [w,d]=dir%2?[b.d,b.w]:[b.w,b.d];
    shade(x,y+.024,z,b.w+.97,b.d+.91,true);
    shade(x,y+.025,z,b.w+.22,b.d+.19);
    at(x,y,z,dir*H,()=>{
      switch(b.detail){
        case 'rack':
          cabinet(w,d,height);break;
        case 'radio':
          consoleDesk(w,d,height);break;
        case 'desk':
          casework(0,0,0,w,d,.967,0x64442c);
          box(0,1.011,0,w,.113,d,oak,'wood');
          lamp(1.16,1.067,-.191,.88);
          break;
      }
    });
  }
}

// Instruments and wiring sit against walls above the benches.
function details(k,light){
  const {at,box,cyl,ring,rod,mark}=k;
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
  // Workshop tool board and cable spools.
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
    for(const x of [-1,0,1])box(x,1.891,.159,.562,.046,.064,0xf48239,'glow');
    mark(7,.74,1.579,.012,1.1,1.56);
    light.lamp(0,2.196,.75,3.33,0x58ddbb,3.12);
  });
}

export function stationRooms(k,h,light,radio){
  // The supply radio itself is dynamic. Frame its position with a worn
  // mounting plinth so it reads separately from the wall instruments.
  k.at(radio.x,0,radio.z,0,()=>{
    k.shade(0,.017,0,2.48,1.93);
    k.box(0,.042,0,1.53,.084,1.06,iron,'iron');
    for(const s of sides)k.box(.704*s,.09,0,.052,.018,.935,0x7ad6c8,'glow');
    light.lamp(0,1.34,.62,3.36,0x79e4d1,2.6);
  });
  bays(k,h,light);
  stationFurniture(k,h,light);
  details(k,light);
}
