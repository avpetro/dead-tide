// Each work surface faces local +z. Keep service fittings on the walls.
import {H,PI,TAU} from 'tide/scenery.js';
import {interior} from 'tide/interiors.js';

const ivory=0xe6ddc7,wood=0x79533b,oak=0xb17946,brass=0xd9a156,iron=0x36403b,ink=0x181f1f,
  sage=0x527665,rust=0x99502f;
const sides=[-1,1];

function stationFurniture(k,h,light){
  const {at,box,cyl,shade}=k;
  const {bags,casework,lamp}=interior(k,light,false);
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
  function storage(w,d,height){
    casework(0,0,0,w,d,.857,0x456258);
    box(0,.89,0,w+.046,.077,d,wood,'wood');
    for(const side of sides)trunk(.86*side,.93,-.03,1.21,height-.97,.72,side<0?0xab8857:sage);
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
        case 'storage':
          storage(w,d,height);break;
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
  at(7.5,0,12.64,PI,()=>{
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
    // Keep the floor scuff underneath the desk's contact shadow.
    mark(6,.083,.012,1.92,1.34,1.18,.225,true);
  });
  // Inactive service gauges above the storage bench.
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
    for(const x of [-.47,0,.47]){
      box(x,2.3,.146,.36,.68,.065,iron,'iron');
      for(let j=0;j<6;j++)box(x,2.12+j*.071,.183,.293,.026,.035,ink,'trim');
    }
    mark(7,.74,1.579,.012,1.1,1.56);
    light.lamp(0,2.196,.75,3.33,0xffb977,1.48);
  });
}

// The radio, microphone and leads come from the supply site. Set their
// transport cases into a bank of drawers against the closed stair end.
function dispatch(k,light,radio){
  const {at,box,plane,cyl,shade,mark}=k;
  at(radio.x,0,radio.z,0,()=>{
    shade(0,.013,0,4.1,2.84,true);
    mark(6,0,.014,.94,2.65,1.55,.12,true);
    box(0,.042,0,radio.w,.084,radio.d,iron,'iron');
    for(const s of sides){
      const x=s*1.02;
      box(x,.451,-.014,.657,.747,.951,ink,'iron');
      box(x,.849,0,.683,.088,1.03,oak,'wood');
      for(let i=0;i<3;i++){
        const y=.213+.229*i;
        box(x,y,.467,.598,.213,.045,sage,'iron');
        box(x,y+.039,.494,.187,.067,.017,brass,'brass');
        box(x,y+.039,.505,.156,.042,.008,ivory,'paint');
        box(x,y-.035,.513,.221,.041,.056,iron,'trim');
      }
      // End protectors carry the green status light around both corners
      // so it is visible on the approach from the squad's starting point.
      box(s*1.36,.842,0,.034,.105,1.048,iron,'iron');
      box(s*1.379,.843,0,.012,.029,.777,0x6cdba8,'glow');
      box(x,.849,.519,.533,.024,.015,0x6cdba8,'glow');
    }
    // Hand-marked dispatch chart on the stair wall. Its four brass pins
    // and two steel hangers fit between the actual stair stringers.
    box(0,2.127,-.606,2.638,1.441,.114,wood,'clapboard');
    plane(0,2.127,-.538,2.42,1.21,0xfff2d8,'chart');
    for(const s of sides){
      box(s*1.284,2.131,-.549,.059,1.405,.06,iron,'iron');
      for(const v of sides)cyl(1.161*s,2.127+.561*v,-.519,.021,.035,brass,'brass',8,1,0,H);
      box(s*.833,2.942,-.337,.05,.094,.633,iron,'iron');
    }
    // Shield the light and cast it down onto the working surface.
    box(0,2.934,-.094,2.134,.113,.282,iron,'iron');
    box(0,2.889,.054,2.146,.124,.041,sage,'trim');
    for(const z of [-.15,-.045])cyl(0,2.862,z,.032,1.962,0xffe4aa,'glow',8,1,0,0,H);
    plane(0,2.811,-.08,2.825,.61,0xffd194,'shine',0,H);
    light.lamp(0,2.53,.017,3.33,0xffddae,4.3);
    light.lamp(0,1.19,.66,2.76,0x87e3c3,1.57);
    // A logbook, dog-eared forms and a pencil, tucked beside the mic.
    at(-1.031,.898,.041,.13,()=>{
      box(0,.018,0,.396,.044,.53,0x60332b,'leather');
      box(0,.059,0,.364,.038,.505,0xd4c5a0,'paint');
      box(-.189,.049,0,.028,.091,.537,wood,'leather');
      for(let j=0;j<6;j++)box(-.03,.081,-.188+j*.039,.148+.079*Math.abs(Math.sin(j*51)),.004,.008,iron);
      cyl(.113,.09,.055,.012,.313,brass,'paint',6,1,.19,H);
    });
  });
}

export function stationRooms(k,h,light,radio){
  dispatch(k,light,radio);
  stationFurniture(k,h,light);
  details(k,light);
}
