// The old ranger lookout still carries the reserve repeater. The two fire
// platforms flank a pair of enclosed copper-roofed observation cabins.
import {PI,H,TAU,paper} from 'tide/scenery.js';

const steel=0x403d38,ivory=0xbbb9b0,red=0x993b26,moss=0x388c88,bronze=0xb88a51;
const sides=[-1,1];
export function stationSigns(mats){
  const crest=paper(384,512,(c,w,h)=>{
    c.fillStyle='#113a36';c.fillRect(0,0,w,h);
    c.strokeStyle='#e4bb70';c.lineWidth=10;c.strokeRect(14,14,356,484);
    c.fillStyle='#f6dc9a';c.textAlign='center';
    c.font='bold 49px Cond';c.fillText('BLACKPINE',192,83,311);
    c.font='288px Anton';c.fillText('04',192,391,302);
    c.font='bold 40px Cond';c.fillText('FOREST  SERVICE',192,468,310);
    for(const y of [112,411])c.fillRect(39,y,306,4);
  });
  mats.flat('station04',crest);
  const beacon=mats.flat('beacon',null);
  beacon.userData.gain=4.7;
}

function mast(k){
  const {at,rod,box,cyl,plane,ring}=k;
  const bay=1.42,half=i=>1.04-.108*i;
  for(let i=0;i<7;i++){
    const y=bay*i,w=half(i),v=half(i+1),paint=(i>>1)%2?ivory:red;
    for(let j=0;j<4;j++)at(0,0,0,j*H,()=>{
      rod([w,y,w],[v,y+bay,v],.092,paint,'trim',1,7);
      box(0,y,w,2*w,.092,.105,paint,'trim');
      for(const s of sides)rod([s*w,y,w],[-s*v,y+bay,v],.032,paint,'trim',1,5);
    });
  }
  const top=7*bay;
  box(0,top,0,1.052,.148,1.052,steel,'iron');
  cyl(0,top+.33,0,.19,.53,0xff1108,'beacon',10);
  cyl(0,top+.64,0,.221,.13,steel,'trim',10,.49);
  for(const a of [0,H])plane(0,top+.38,0,2.91,2.91,0xd01711,'mist',a);
  // Two ceramic dipoles are offset from the upper lattice.
  for(const s of sides){
    box(1.04,top-2.83+.79*s,0,1.12,.067,.067,steel,'trim');
    cyl(1.58,top-2.83+1.17*s,0,.057,1.43,ivory,'trim',6);
  }
  at(0,0,0,.45,()=>{
    const y=4.36;
    cyl(0,y,1.61,1.32,.47,0x979897,'trim',20,.31,0,-H);
    ring(0,y,1.855,1.326,.048,ivory,'trim');
    for(let j=0;j<3;j++){
      const a=TAU*j/3;
      rod([1.23*Math.cos(a),y+1.23*Math.sin(a),1.85],[0,y,2.97],.037,steel,'trim');
    }
    cyl(0,y,2.96,.158,.37,steel,'trim',8,1,0,H);
    for(let i=0;i<5;i++)cyl(0,7.1+i*.27,.88,.086,2.73-i*.25,ivory,'trim',7,1,0,0,H);
    cyl(0,7.63,.83,.064,1.77,steel,'iron',7);
  });
}
function cabin(k,light,radio){
  const {at,box,cyl,plane,rod}=k;
  const green=0x24604f;
  box(0,11.96,0,5.24,.25,5.24,steel,'iron');
  box(0,12.53,0,3.92,.94,3.92,green,'clapboard');
  box(0,13.42,0,3.8,1.45,3.8,0xe89242,'glow');
  for(let j=0;j<4;j++)at(0,0,0,j*H,()=>{
    for(const s of sides){
      box(0,13.47+s*.55,1.98,4.08,.136,.216,steel,'trim');
      box(s*1.916,13.45,1.88,.167,1.5,.22,steel,'trim');
    }
    for(let i=-3;i<=3;i++){
      box(i*.483,13.48,1.976,.071,1.16,.14,green,'trim');
      box(i*.707,12.51,2.53,.068,.98,.068,steel,'trim');
    }
    for(const y of [12.43,12.99])box(0,y,2.53,5.1,.061,.066,bronze,'trim');
    plane(0,13.48,2.08,5.45,2.32,0xf68b43,'shine');
    for(const f of [-1,-.5,0,.5]){
      rod([f*2.89,14.29,2.89],[f*.51,15.86,.51],.053,green,'trim',1,6);
    }
    light.lamp(0,12.42,2.34,5.2,0xffaa55,3.4);
  });
  box(0,14.19,0,5.76,.23,5.76,steel,'trim');
  cyl(0,15.06,0,4.07,1.6,moss,'iron',4,.175,PI*.25);
  box(0,15.88,0,1.06,.117,1.06,green,'trim');
  if(!radio){
    cyl(0,16.55,0,.076,1.33,steel,'iron',8);
    cyl(0,17.18,0,.158,.26,0xff3020,'beacon',8);
    for(const a of [0,H])plane(0,17.18,0,2.3,2.3,0xea231c,'mist',a);
  }
}

export function towers(k,h,light){
  const {at,box,cyl,plane,rod,shade}=k;
  const ash=0xc2bcb2,edge=0xe2d9bf,fire=0xffae57;
  const relay=h.towers.find(t=>t.x<0&&t.z<0);
  for(const t of h.towers)at(t.x,0,t.z,0,()=>{
    const lookout=t.x*t.z>0;
    shade(0,.012,0,5.93,5.93,true);
    box(0,5.96,0,t.w,11.92,t.d,ash,'ashlar');
    box(0,.44,0,4.32,.88,4.32,0x949488,'ashlar');
    for(const [y,w,d,c] of [[.9,4.43,.18,edge],[4.03,4.29,.14,ash],[7.72,4.45,.21,edge],[10.83,4.38,.18,ash],[11.45,4.66,.45,ash],[11.8,4.85,.25,edge]]){
      box(0,y,0,w,d,w,c,'cement');
    }
    for(const a of [0,H,PI,-H])at(0,0,0,a,()=>{
      for(const i of [-2,-1,0,1,2])box(i*.96,11.016,2.19,.38,.57,.37,0xc9c5b8,'cement',0,.23);
      if(!lookout)for(const i of [-2,-1,0,1]){
        box(i*1.05,12.23,2.1,.58,.65,.58,ash,'ashlar');
        box(i*1.05,12.57,2.1,.66,.14,.65,edge,'cement');
      }
      for(const s of sides){
        const u=1.29*s;
        for(const y of [5.85,9.57]){
          box(u,y,2.11,.36,1.36,.065,0x151b1c);
          box(u,y,2.148,.13,1.16,.025,0xff9b41,'glow');
          for(const v of sides)box(u,y+v*.705,2.17,.54,.105,.21,edge,'cement');
          plane(u,y,2.21,1.38,2.41,fire,'shine');
        }
        for(let i=0;i<13;i++)box(s*1.91,.43+i*.79,2.104,i%2?.45:.72,.75,.113,ash,'cement');
      }
      if(lookout){
        box(0,9.37,2.197,1.8,2.45,.132,bronze,'brass');
        plane(0,9.37,2.274,1.72,2.37,0xffffff,'station04');
        for(const y of [5.08,5.29,5.5,5.71,5.92,6.13])box(0,y,2.16,1.42,.19,.14,moss,'iron',0,-.39);
      }else{
        rod([-.91,9.92,2.25],[.91,9.92,2.25],.055,bronze,'brass');
        plane(0,7.31,2.235,1.51,5.24,0xffffff,'pennant');
      }
      k.mark(7,0,3.7,2.106,3.4,6.6);
      light.lamp(0,9.45,3.37,3.37,0xffae52,1.89);
    });
    if(lookout)cabin(k,light,t===relay);
    else{
      cyl(0,12.1,0,1,.52,steel,'iron',10,.69);
      cyl(0,12.69,0,.73,.69,0x745038,'iron',10,1.48);
      cyl(0,13.01,0,1.07,.105,fire,'glow',10);
      for(const a of [0,H])plane(0,14.01,0,2.56,2.15,0xffffff,'watchfire',a);
      for(const a of [0,H])plane(0,13.19,0,4.4,4.3,0xc64c18,'mist',a);
      light.lamp(0,12,0,6.2,0xff7d1b,8);
    }
  });
  at(relay.x,14.86,relay.z,0,()=>mast(k));
  for(const t of h.towers)if(t.x*t.z<0){
    const x=t.x-1.79*Math.sign(t.x),z=t.z-1.79*Math.sign(t.z);
    cyl(x,13.35,z,.071,3.05,steel,'trim',8);
    for(const j of [0,1]){
      const point=u=>[relay.x+(x-relay.x)*u,21.2-6.5*u-3.48*Math.sin(PI*u)-j*.57,relay.z+(z-relay.z)*u];
      for(let i=0;i<16;i++)rod(point(i/16),point((i+1)/16),.023,0x242525,'cable');
    }
  }
}
