import {kitAvailable} from 'tide/district-kit.js';
import {dressWall,dressWindow,occupied,serviceWall} from 'tide/keepsakes.js';
import {H,PI,TAU,seed,clamp} from 'tide/scenery.js';
const ivory=0xf1ecdf,bronze=0xa3773d,brass=0xd6ac64,walnut=0x482c20,
  dark=0x241815,black=0x181b1d,amber=0xffc376,iron=0x394347;
const siding=[0xd6d3bb,0xe1e3de,0xf7d79b,0xb0c5c5,0xd09a7e,0xc3b69a];
const paint=[0x344f4c,0x444a51,0x5a3928,0x283940,0x44423a,0x364238];
const suite=[0xf1dfbc,0xcba485,0xe1c8b2,0xa8bbb6,0xf3c597];
const room=[0xe4dcc5,0xd7dac8,0x93a894,0xb3c4c3,0xb7af9c,0xc3a899];

export function sconce(k,light,x,y,z,on=true,scale=1){
  const {cyl,box,bulb,plane,rod}=k,s=scale;
  box(x,y-.13*s,z,.137*s,.43*s,.045,bronze,'brass');
  rod([x,y-.31*s,z],[x,y-.23*s,z+.27*s],.027*s,brass,'brass');
  cyl(x,y-.19*s,z+.245*s,.048*s,.196*s,brass,'brass');
  cyl(x,y+.051*s,z+.245*s,.195*s,.33*s,on?0xffdc9c:0xc8aa79,on?'glow':'paint',12,.63);
  for(const j of [-1,1])cyl(x,y+(.051+.164*j)*s,z+.245*s,(.16-.039*j)*s,.022*s,bronze,'brass');
  if(on){
    light.lamp(x,y+.1*s,z+.52*s,5.4*s,0xffb162,3.1);
    plane(x,y,z+.055,1.78*s,2.07*s,0xff9035,'shine');
    plane(x,y+.054*s,z+.287*s,1.38*s,1.29*s,0x9d6134,'mist');
  }
}

function rafters(k,h,r){
  const {box,at,cyl,rod,plane}=k;
  const [ridge,stack]=r.cover;
  const along=h.style%3===1;
  at(ridge.x,8,ridge.z,along?H:0,()=>{
    const w=along?ridge.d:ridge.w,d=along?ridge.w:ridge.d,y=ridge.h;
    // Ridge and ridge caps, triangular return and a slatted attic vent.
    box(0,.195,0,w,.41,d,0x413e38);
    const slope=Math.atan2(y-.33,w*.5),length=Math.hypot(w*.5,y-.33);
    for(const j of [-1,1]){
      box(j*w*.25,y*.5+.15,0,length+.27,.163,d+.35,0x888383,'slate',0,0,-j*slope);
      for(const v of [-1,1]){
        box(j*w*.25,y*.5+.15,v*(d*.5+.175),length+.33,.17,.119,ivory,'trim',0,0,-j*slope);
        for(let i=0;i<14;i++){
          const t=(i+.5)/14;
          box(j*w*.25*t,y*(1-t)+.28*t,v*d*.5,t*w*.51,y/14+.064,.138,siding[h.style],'clapboard');
        }
      }
    }
    box(0,y+.096,0,.224,.157,d+.48,iron,'trim');
    for(const j of [-1,1]){
      box(0,y*.466,j*(d*.5+.103),.86,.8,.056,black);
      for(let n=0;n<5;n++)box(0,y*.466+n*.145-.29,j*(d*.5+.137),.8,.083,.099,ivory,'trim',0,.28*j);
    }
  });
  box(stack.x,9.54,stack.z,stack.w,3.1,stack.d,0xa16653,'brick');
  box(stack.x,11.09,stack.z,stack.w+.22,.19,stack.d+.21,0xb7b6a6,'cement');
  for(const j of [-1,1])cyl(stack.x,11.304,stack.z+j*.38,.201,.344,0x805038,'cement',12,1.08);
}

function hvac(k,roof){
  const {box,ring,cyl,shade}=k;
  for(const b of roof.cover)if(b.kind==='equipment'){
    const y=8.04;
    shade(b.x,y+.008,b.z,b.w+1.17,b.d+1.26,true);
    box(b.x,y+.14,b.z,b.w,.26,b.d,black,'trim');
    box(b.x,y+b.h*.55,b.z,b.w,b.h*.9,b.d,0x7d8584,'iron');
    for(let i=1;i<=8;i++)box(b.x,y+.24+i*b.h*.078,b.z,b.w+.064,.061,b.d+.035,0x343737,'trim');
    cyl(b.x,y+b.h+.01,b.z,.84,.057,black,'paint',24);
    for(let j=0;j<5;j++)ring(b.x,y+b.h+.083,b.z,.17*(j+1),.014,iron,'trim',0,H,0,16);
  }
}

function porch(k,h,light){
  const {at,box,rod,cyl,sign,plane,shade}=k;
  const c=paint[h.style],p=h.doors.find(g=>g.front&&!g.board&&!g.covered);
  if(!p)return;
  at(p.x,0,p.z,Math.atan2(p.dx,p.dz),()=>{
    const w=Math.min(p.width+2.77,h.d*.42),e=w*.5;
    // The street must remain visible from a station above the front door.
    // Carry the eaves at the same height with a shallower decorative pitch.
    const ridge=Math.min(.38,e*.21),angle=Math.atan2(ridge,e);
    box(0,.061,1.21,w,.12,2.16,0xb9ae98,'wood');
    box(0,3.328,1.41,w+.22,.184,2.68,0xdad7c7,'trim');
    box(0,3.48,1.37,w+.39,.14,2.86,c,'slate',0,.096);
    for(const j of [-1,1]){
      const x=j*(e-.3);
      box(x,1.75,2.26,.186,3.27,.186,ivory,'trim');
      box(x,.352,2.26,.29,.51,.29,siding[h.style],'clapboard');
      for(const y of [.159,.625,3.07,3.219])box(x,y,2.26,.316,.096,.318,ivory,'trim');
      rod([x,2.56,2.26],[x-j*.7,3.255,2.26],.089,ivory,'trim',1,5,true);
      if(h.style%2===0){
        box(j*e*.49,3.48+ridge*.5,1.999,e*1.112,.123,1.79,0x444743,'slate',0,0,-j*angle);
        box(j*e*.49,3.48+ridge*.5,2.893,e*1.132,.159,.107,ivory,'trim',0,0,-j*angle);
      }
    }
    if(h.style%2===0)for(let i=1;i<=9;i++)box(0,3.48+ridge*(1-i/9),2.74,w*i/9,ridge/9+.012,.08,siding[h.style],'clapboard');
    sign(String(142+h.style*7),0,3.301,2.773,.795,.313,'#28312e','#edecdc','serif',0,false);
    shade(0,.139,1.273,w+.31,3.65,true);
    for(let j=0;j<7;j++)box(0,.126,.315+j*.306,w,.007,.021,walnut);
    if(h.style===2||h.style===5)light.lamp(0,2.83,1.5,5,0xffb456,1.5);
  });
}

function stairs(k,h,hotel,light){
  const {at,box,rod,cyl,sign,shade}=k,s=h.stair,w=s.w,d=s.d,t=d/20;
  at(s.x,0,s.z,s.dir===1?0:PI,()=>{
    for(let j=0;j<20;j++){
      const height=(j+.7)*.19,z=(j+.5)*t-d/2;
      box(0,height*.5,z,w,height,t+.006,hotel?0x925431:0xd2af7a,'wood');
      box(0,height+.017,z,w+.034,.034,t+.042,hotel?0xa3643c:0x9f7653,'trim');
      box(0,height+.033,z-t*.49,w,.025,.032,hotel?brass:ivory,'trim');
      if(hotel)box(0,height+.045,z,w*.7,.02,t+.004,0x6f2820,'paint');
    }
    for(const j of [-1,1]){
      const x=j*(w/2-.086);
      rod([x,.937,-d/2],[x,4.736,d/2],.047,hotel?brass:walnut,'trim',1,9);
      for(const v of [-.42,-.18,.08,.37])rod([x,2.66+3.8*v,v*d],[x+j*.12,2.66+3.8*v,v*d],.034,walnut);
    }
    if(hotel){
      sign('↑   GALLERY',0,3.128,-d*.5-.21,2.15,.314,'#241a11','#dab882','serif',PI);
      light.lamp(0,3.45,-1.31,5.12,0xffb15d,2.38);
    }
  });
}


function baluster(k,w,x,y,z,hotel){
  const {box,cyl}=k;
  box(x,y+.097,z,w,.189,.184,walnut,'trim');
  box(x,y+.834,z,w,.093,.193,hotel?brass:walnut,'trim');
  const n=Math.ceil(w/.255);
  for(let j=0;j<=n;j++){
    const a=x+(j/n-.5)*(w-.068);
    box(a,y+.483,z,.039,.66,.041,hotel?bronze:iron,'trim');
    if(hotel&&j%2===0)box(a,y+.456,z,.092,.093,.092,brass,'trim',0,0,.785);
  }
}
// The collision spans reach the next storey. Stop the visible interior
// walls inside the slab shared by the rooms above, below both floor finishes.
export function wallHeight(b){
  if(b.bottom<3.8&&(b.kind==='partition'||b.kind==='transom'||b.kind==='stairwall'))
    return Math.min(b.h,3.7-b.bottom);
  return b.h;
}

function wallTrim(k,h,b,hotel,rnd,light){
  const {box,at,plane,shade,cyl,sign}=k;
  const c=h.style;
  const length=b.dx?b.d:b.w,depth=b.dx?b.w:b.d,angle=Math.atan2(b.dx,b.dz);
  const wall=b.kind==='wall',outer=wall||b.kind==='sill'||b.kind==='lintel';
  const surface=hotel||!outer?c===3?'rot':'wall':c===4?'brick':'clapboard';
  const finish=hotel?suite[c]:outer?siding[c]:room[c];
  at(b.x,b.bottom,b.z,angle,()=>{
    const edge=depth/2;
    if(b.rail){
      baluster(k,length,0,0,0,hotel);
      return;
    }
    const rise=wallHeight(b);
    box(0,rise*.5,0,length,rise,depth,finish,surface);
    if(b.kind==='lintel'||b.kind==='transom')return;
    for(const j of [-1,1]){
      if(!hotel&&outer&&j<0){
        plane(0,b.h*.5,-edge-.004,length-.005,b.h-.006,room[c],(c===2||c===5)&&!b.bottom?'rot':'plaster',PI);
      }
      if(!hotel&&j===1&&outer){
        // Lower storey curtains and unbroken sashes identify which
        // openings are passable. All upper sashes are genuinely open.
        if(!b.bottom&&length>2.37&&!kitAvailable()){
          const n=Math.floor(length/3.7)||1;
          for(let i=0;i<n;i++){
            const x=(i+.5)*length/n-length*.5;
            const w=Math.min(1.79,length/n-.68);
            box(x,1.846,edge+.044,w+.17,1.91,.104,ivory,'trim');
            box(x,1.846,edge+.108,w,1.74,.041,0x142125,'lacquer');
            for(const v of [-1,1]){
              box(x,1.849+v*.446,edge+.139,w-.107,.809,.03,v===1?0x344046:0x273038,'lacquer');
              box(x+v*(w*.5+.28),1.86,edge+.043,.31,1.974,.047,paint[c],'paint');
              for(let a=0;a<9;a++)box(x+v*(w*.5+.28),1.1+a*.19,edge+.083,.269,.096,.044,paint[c],'trim',0,.18);
            }
            for(const v of [-.25,0,.25])box(x+w*v,1.846,edge+.16,.046,1.82,.056,ivory,'trim');
            box(x,1.852,edge+.16,w+.13,.072,.064,ivory,'trim');
            box(x,.881,edge+.116,w+.315,.139,.262,ivory,'trim');
            if(rnd()<.28)for(const v of [-1,1])box(x,1.82+v*.36,edge+.253,w+.41,.176,.066,0xb9a37f,'wood',0,0,v*.16);
          }
        }
        continue;
      }
      const height=Math.min(1.074,b.h);
      if(hotel){
        box(0,height/2,j*(edge+.015),length,height,.033,c===3?0x7e9286:0xb3836b,c===3?'trim':'wainscot');
        box(0,height,j*(edge+.057),length,.091,.114,walnut,'trim');
        box(0,height+.061,j*(edge+.064),length,.029,.12,bronze,'brass');
      }
      box(0,.112,j*(edge+.028),length,.224,.057,hotel?dark:0xaaa392,'trim');
      if(b.h<2)continue;
      dressWall(k,h,b,length,edge,j,hotel,light);
      box(0,3.493,j*(edge+.061),length,.163,.121,hotel?0x674432:0xd7cbbb,'trim');
      if(hotel){
        box(0,3.378,j*(edge+.067),length,.054,.096,bronze,'brass');
        if(j===1&&wall&&length>1.91&&rnd()<.66&&!(b.bottom&&length>4&&kitAvailable())){
          sconce(k,light,0,2.399,edge+.057,rnd()>.16,.96);
        }else if(j<0&&length>3.84&&rnd()<.71&&!serviceWall(h,b,hotel)){
          // Recessed framed landscape.
          box(0,2.332,-edge-.056,1.65,1.26,.107,bronze,'brass');
          box(0,2.332,-edge-.116,1.53,1.14,.033,0x2f211a,'trim');
          const print=Math.abs(Math.floor(b.x*.91+b.z*.43+b.bottom*1.3))%4;
          plane(0,2.332,-edge-.136,1.403,1.012,0xf7ecd4,'painting',PI,0,0,
            [(print%2)*.5+.004,.504-(print>>1)*.5,.492,.492]);
        }
      }
    }
    if(wall&&length>2.25){
      const len=Math.min(2.44,length*.86),u=(length-len)*(rnd()-.5);
      if(hotel||Math.abs(Math.sin(b.x*.907+b.z*.18+b.bottom))<.62){
        const water=Math.abs(Math.sin(b.x*.445+b.z*.342));
        k.mark(7,u,3.65-(.27+.74*water),edge+.019,len*(.7+water*.3),.58+1.53*water,.01,false,hotel?0xac7c6d:0xbfb5a1);
      }
      if(rnd()<.26)k.mark(4,u*.52,1.452,edge+.055,.336,.491,rnd()*.88-.42);
      if(rnd()<.17)k.mark(9,u,2.843,edge+.061,len*.843,1.886,.01);
      if(hotel&&rnd()<.18)k.mark(6,0,1.66,edge+.059,1.22,1.15);
    }
    if(!b.bottom)shade(0,.038,0,length+1.1,depth+1.87,true);
  });
}

function doorTrim(k,h,q,hotel,light,n){
  const {at,box,sign,plane,cyl}=k,y=q.floor||0,w=q.width,tint=hotel?walnut:ivory;
  const passage=h.passages.includes(q),window=h.windows.includes(q);
  const mid=window?2.03:1.59,height=window?2.53:3.2;
  at(q.x,y,q.z,Math.atan2(q.dx,q.dz),()=>{
    for(const j of [-1,1]){
      const x=j*(w/2+.021);
      box(x,mid,0,.156,height,.413,tint,'trim');
      box(x-j*.041,mid,.212,.047,height,.057,hotel?bronze:ivory,'trim');
      if(hotel&&q.rail){
        box(x,1.714,.182,.274,3.424,.162,0xd8c3a2,'marble');
        for(const v of [.166,2.914,3.18])box(x,v,.203,.47,.116,.28,bronze,'brass');
      }
    }
    box(0,3.2,0,w+.31,.147,.445,tint,'trim');
    if(window){
      dressWindow(k,h,q,hotel,n);
      if(!q.rail){
        box(0,.824,0,w+.298,.135,.532,tint,'trim');
        box(0,3.092,0,w,.068,.113,hotel?bronze:ivory,'trim');
        if(!hotel&&n%4!==1)k.mark(10,0,2.71,.179,w-.11,.82);
        if(!hotel&&n%4===0)k.mark(8,-w*.327,2.29,.107,w*.25,1.83);
        if(!hotel&&q.front&&!kitAvailable())for(const j of [-1,1]){
          box(j*(w*.5+.317),2,.219,.411,2.52,.118,paint[h.style],'paint');
          for(let i=0;i<10;i++)box(j*(w*.5+.317),.981+i*.223,.283,.36,.124,.05,paint[h.style],'trim',0,.23);
        }
      }
    }else{
      if(q.covered){
        box(0,2.405,.119,w+.18,.23,.115,hotel?walnut:paint[h.style],'trim');
        sign(h.name.toUpperCase(),0,2.405,.182,Math.min(2.39,w),.212,'#302017','#f1dba7',hotel?'serif':'Cond');
      }else if(hotel){
        if(!passage&&h.style===3)k.mark(13,-w*.297,2.11,.184,w*.36,2.01);
        box(0,3.439,.17,w+.39,.345,.183,walnut,'trim');
        const suite=h.name==='East Suites'&&y&&q.dx&&!window&&passage;
        const label=q.bridge?q.across.toUpperCase():suite?String(211+Math.floor((q.z-h.z0)/6.92)):passage?(y?'2'+String(9+n).padStart(2,'0'):'STAFF ONLY'):h.name.toUpperCase();
        if(suite)sign(label,0,3.439,-.223,.87,.304,'#302017','#e0bb80','serif',PI);
        if(!passage||y)sign(q.bridge?h.name.toUpperCase():label,0,3.44,.273,Math.min(w-.16,passage&&!q.bridge?.89:3.39),.304,'#302017','#e0bb80','serif',0,!passage);
        if(q.bridge){
          box(0,3.439,-.177,w+.39,.345,.183,walnut,'trim');
          sign(label,0,3.441,-.279,w-.22,.307,'#302017','#fce4a3','serif',PI);
        }
        if(!passage){
          box(0,3.133,-.217,.922,.389,.156,0x273a2e,'trim');
          sign('EXIT',0,3.132,-.302,.874,.348,'#264432','#a9e1ae','Cond',PI);
        }
        if(q.front){
          light.lamp(0,2.85,-1.45,6.24,0xffb06c,1.66);
          if(w>3.8){
            for(const j of [-1,1]){
              box(j*(w*.5+.27),1.61,.183,.39,3.22,.215,0xe5cfac,'marble');
              box(j*(w*.5+.27),.268,.221,.493,.531,.314,0x69513c,'trim');
            }
          }
        }
      }else if(!passage&&q.front){
        sconce(k,light,w*.5+.39,2.25,.228,h.style===2||h.style===5,.79);
      }
      box(0,.046,0,w,.05,.43,hotel?bronze:0x786557,'trim');
    }
  });
}

export function structure(k,a,h,light,furnish){
  const {box,at,plane,shade,cyl}=k,hotel=a.id==='vesper';
  const rnd=seed(83497+h.index);
  const roof=a.roofs[h.index],s=h.stair;
  // Match the simulation's floor cutouts precisely. The outside face of a
  // portal stays clear even if the room on the far side is very dark.
  for(const [x0,x1,z0,z1] of [[h.x0,s.x0,h.z0,h.z1],[s.x1,h.x1,h.z0,h.z1],
    [s.x0,s.x1,h.z0,s.z0],[s.x0,s.x1,s.z1,h.z1]]){
    const x=(x0+x1)/2,z=(z0+z1)/2;
    box(x,3.696,z,x1-x0,.192,z1-z0,hotel?0x7c583f:0xded5c1,'plaster');
    plane(x,3.796,z,x1-x0,z1-z0,hotel?0xe5c9a6:ivory,'wood',0,-H);
  }
  plane(h.x,.029,h.z,h.w,h.d,hotel?0xfaf1d9:0xe4ddc9,hotel&&[3,5].includes(h.style)?'pavers':'wood',0,-H);
  box(h.x,7.724,h.z,h.w+.033,.248,h.d+.033,hotel?0xc5a881:0xd4cdc3,'plaster');
  for(const j of [-1,1]){
    for(const y of [3.76,7.649]){
      const c=hotel?walnut:ivory;
      box(h.x+j*h.w/2,y,h.z,.25,.286,h.d+.09,c,'trim');
      box(h.x,y,h.z+j*h.d/2,h.w+.25,.286,.25,c,'trim');
      if(hotel){
        box(h.x+j*(h.w/2+.137),y+.075,h.z,.039,.056,h.d+.293,bronze,'brass');
        box(h.x,y+.075,h.z+j*(h.d/2+.137),h.w+.311,.056,.039,bronze,'brass');
      }
    }
    if(!hotel)for(const v of [-1,1]){
      box(h.x+j*(h.w/2-.073),3.83,h.z+v*(h.d/2-.071),.224,7.6,.223,ivory,'trim');
      cyl(h.x+j*(h.w/2+.081),3.86,h.z+v*(h.d/2-.37),.07,7.58,0x797d76,'trim',8);
    }
  }
  if(hotel){if(!kitAvailable())hvac(k,roof)}
  else if(a.id==='ashfield'){if(!kitAvailable())rafters(k,h,roof);porch(k,h,light);if(!kitAvailable())frontGable(k,h,roof)}
  for(const b of h.pieces){
    if(b.wing!=null||b.kind==='barricade')continue;
    if(b.kind==='furniture'){furnish.furniture(b);continue}
    if(b.kind==='stairwall'){
      const rise=wallHeight(b);
      box(b.x,rise*.5,b.z,b.w,rise,b.d,hotel?0xb69b7c:0xcac1ae,'plaster');
      continue;
    }
    if(b.kind==='stairrail'){
      at(b.x,3.8,b.z,b.w<b.d?H:0,()=>baluster(k,Math.max(b.w,b.d),0,0,0,hotel));
      continue;
    }
    wallTrim(k,h,b,hotel,rnd,light);
  }
  for(const [i,q] of [...h.windows,...h.doors,...h.passages].entries())doorTrim(k,h,q,hotel,light,i);
  stairs(k,h,hotel,light);
  // Light through windows, unlit rooms at intervals, scattered paperwork.
  for(const q of h.windows)light.lamp(q.x-.5*q.dx,5.39,q.z-.5*q.dz,4.82,hotel?0x8eafcd:0xcfe4ff,hotel?.29:.5);
  for(const y of [0,3.8]){
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=h.x+sx*h.w*.246,z=h.z+sz*h.d*.258,cy=y+3.38;
      if(x>s.x0-.6&&x<s.x1+.6&&z>s.z0-.6&&z<s.z1+.6)continue;
      const on=rnd()>(hotel?.226:.54),cold=hotel&&[3,5].includes(h.style);
      const color=cold?0xa4d5eb:0xffc078;
      cyl(x,cy+.151,z,.33,.132,hotel?brass:iron,'trim',12);
      cyl(x,cy+.044,z,.268,.124,on?color:0x907d67,on?'glow':'paint',14,.89);
      if(on){
        light.lamp(x,cy-.311,z,7.22,color,hotel?2.4:1.72);
        plane(x,cy-.094,z,1.31,1.31,0xffb870,'shine',0,H);
      }
    }
    const gap=h.doors.find(q=>q.front)||h.doors[0];
    at(gap.x,y,gap.z,Math.atan2(gap.dx,gap.dz),()=>{
      if(!y){
        k.mark(6,-.81,.044,.189,1.79,2.173,.18,true);
        for(let i=0;i<8;i++)k.mark(5,(i%2?.16:-.16)+.081*i,.049,-.56*i,.22,.344,rnd()*.28-.14,true);
      }else k.mark(6,.37,.028,-1.08,1.81,1.534,.12,true);
    });
    for(let i=0;i<13;i++){
      const x=h.x0+1+rnd()*(h.w-2),z=h.z0+1+rnd()*(h.d-2);
      if(x>s.x0-.33&&x<s.x1+.33&&z>s.z0-.33&&z<s.z1+.33)continue;
      furnish.page(x,y+.049+rnd()*.007,z,rnd()*PI,.24+rnd()*.18,rnd()<.35?0xbdac85:0xe5dac6);
    }
  }
  if(hotel||a.id==='ashfield')occupied(k,h,hotel);
  k.flush(h.name);
}

// Street-facing pediments extend outside the roof's walkable apron. Leave
// the fire ladder unobstructed and give each façade a different profile.
function frontGable(k,h,roof){
  if(h.style===1||h.style===5)return;
  const {box,at,rod,cyl}=k;
  const p=h.doors.find(q=>q.front&&!q.board);
  const x=h.sx>0?h.x0:h.x1;
  const w=h.style===2?7.85:h.style===0?8.95:5.89;
  const y=h.style===0?2.78:h.style===3?1.92:2.36;
  const ends=[h.z0+w*.5+.31,h.z1-w*.5-.31];
  const z=[clamp(p.z,...ends),...ends].find(v=>roof.access.every(q=>Math.abs(q.x-x)>.5||Math.abs(q.z-v)>w*.5+.69));
  if(z===undefined)return;
  at(x,7.685,z,h.sx>0?-H:H,()=>{
    for(let i=0;i<17;i++){
      const scale=1-(i+.5)/17;
      box(0,y*(1-scale),.014,w*scale,y/17+.006,.113,siding[h.style],'clapboard');
    }
    for(const side of [-1,1]){
      const slant=Math.atan2(y,w*.5),v=Math.hypot(w*.5,y);
      box(side*w*.25,y*.5+.061,.037,v+.49,.142,.682,0x5b5a54,'slate',0,0,-side*slant);
      box(side*w*.25,y*.5+.047,.396,v+.513,.197,.092,ivory,'trim',0,0,-side*slant);
      rod([0,.432,.193],[side*w*.218,.489*y,.193],.083,ivory,'trim',1,6,true);
    }
    cyl(0,.482*y,.112,.539,.098,ivory,'trim',22,1,0,H);
    cyl(0,.482*y,.174,.426,.093,black,'paint',22,1,0,H);
    for(let i=-3;i<=3;i++)box(0,.482*y+i*.109,.235,Math.sqrt(.423**2-(i*.109)**2)*2,.067,.078,ivory,'trim',0,.16);
  });
}
