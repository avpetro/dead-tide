import {floorPatch,seed,H,PI,TAU} from 'tide/scenery.js';
import {verges} from 'tide/vegetation.js';
import {schoolBus,car} from 'tide/evacuation.js';
import {overOpening} from 'tide/terrain.js';
const warm=0xefe5cd,white=0xe3e1d7,dark=0x202322,steel=0x535a57,glass=0x1f3038,oak=0x73533b;
const two=[1,-1];

function roads(k,a){
  const {box,plane,shade}=k;
  const lay=(x0,x1,z0,z1,y,col,m)=>floorPatch(k,a.ramps,x0,x1,z0,z1,y,col,m);
  lay(-75,75,-75,75,-.053,0xbccb88,'turf');
  lay(-5.6,5.6,-65,65,-.004,0xcac6bd,'road');
  for(const z of [-19.79,9.12])lay(-63,63,z-3.23,z+3.23,-.012,0xbab6ab,'road');
  for(const j of two){
    const x=j*6.65;
    box(x,.006,0,1.98,.074,105,0xd1cdbf,'cement');
    for(let i=-25;i<=25;i++)box(x,.046,i*2.11,1.94,.005,.028,0x5a5951,'paint');
    for(const [z0,z1] of [[-52,-23],[-16.55,5.92],[12.33,52]]){
      box(j*5.57,.006,(z1+z0)/2,.238,.195,z1-z0,0xc0bbac,'cement');
    }
  }
  for(let z=-51;z<51;z+=6.9){
    if(Math.abs(z-9.12)<5||Math.abs(z+19.79)<5)continue;
    for(const j of two)box(j*.083,.0002,z,.094,.005,3.26,0xd7b975,'paint');
  }
  for(const h of a.houses){
    for(const q of h.doors.filter(q=>q.front)){
      const x1=q.x+q.dx*.27,x2=5.72*h.sx,r=q.width>3.2?2.14:1.02;
      lay(Math.min(x1,x2),Math.max(x1,x2),q.z-r,q.z+r,.027,0xdcd4c6,'cement');
    }
  }
}

export function suburb({a,k,furnish,light,scene,materials}){
  roads(k,a);
  k.flush('Asphalt',false);
  schoolBus(k,light);
  for(const b of a.blocks)if(b.detail==='car')car(k,b);
  k.flush('Evacuation route');
  verges(k,a);
  utilities(k,a);
  streetlife(k,a);
  playground(k,a);
  beyond(k,a);

}

function utilities(k,a){
  const {box,at,rod,cyl,sign,ring,shade}=k;
  const poles=a.blocks.filter(b=>b.detail==='utility');
  function wire(start,end,sag,r=.023){
    let p=start;
    for(let i=1;i<=11;i++){
      const t=i/11,next=start.map((v,j)=>v+(end[j]-v)*t-(j===1?4*t*(1-t)*sag:0));
      rod(p,next,r,0x1b2121,'cable',1,6);p=next;
    }
  }
  for(const p of poles){
    const j=Math.sign(p.x),x=p.x,z=p.z;
    cyl(x,4.519,z,.153,9.112,0x634731,'wood',11,.72);
    box(x,8.663,z,2.31,.123,.137,oak,'wood');
    box(x,7.366,z,1.25,.113,.11,steel,'trim');
    for(const s of two){
      rod([x,7.96,z],[x+.921*s,8.59,z],.022,steel);
      for(const y of [8.77,8.91,9.045])cyl(x+.98*s,y,z,.074,.131,0x767a6a,'trim',8,1.15);
    }
    const nxt=poles.find(b=>b.x===x&&b.z>z);
    if(nxt){
      for(const [o,y,s] of [[-.984,9.121,.73],[.984,9.121,.92],[-.51,7.43,.61],[.44,7.43,.92]])
        wire([x+o,y,z],[x+o,y,nxt.z],s,y>8?.022:.029);
    }
    if(j>0){
      wire([x,8.65,z],[-x,8.65,z],1.14,.025);
      wire([x,8.51,z+.12],[-x,8.62,z+.12],1.42,.022);
      if(z>0){
        cyl(x+.43,7.12,z,.35,1.096,0x8b938b,'trim',14,1.12);
        for(const y of [6.6,7.52,7.68])cyl(x+.421,y,z,.411,.063,steel,'trim');
      }
    }
    const home=a.houses.find(h=>h.sx===j&&z>h.z0-2&&z<h.z1+3.4);
    if(home)wire([x,7.27,z],[home.sx>0?home.x0:home.x1,6.32,Math.max(home.z0+.19,Math.min(home.z1-.3,z+1.2))],.72);
    for(const y of [2.14,3.49,6.07])cyl(x,y,z,.155,.063,steel,'trim',10);
    if(z===6||z===-16.4){
      rod([x,5.915,z],[x-1.02*j,6.72,z],.059,steel);
      rod([x-1.02*j,6.72,z],[x-3.1*j,6.94,z],.059,steel);
      box(x-3.12*j,6.92,z,1.09,.129,.403,0x51534c,'trim');
      box(x-3.12*j,6.843,z,.93,.081,.335,0xd9cdae,'trim');
    }
    if(j<0&&z===6||j>0&&z===-16.4){
      at(x,0,z,j>0?PI:0,()=>{
        box(0,3.64,.155,2.38,.394,.077,0x305e43,'trim');
        sign('MAPLE AVE',0,3.64,.202,2.354,.38,'#1e432e','#f2eddb','Cond',0,false);
        box(0,4,.02,.09,.33,2.12,0x285039,'trim');
        sign(z===6?'CEDAR ST':'JUNIPER ST',.054,4,.02,2.11,.321,'#244c34','#ffeed7','Cond',H,false);
        cyl(0,2.753,.19,.614,.069,white,'trim',8,1,0,H,.3926);
        cyl(0,2.753,.234,.56,.071,0xab291e,'trim',8,1,0,H,.3926);
        sign('STOP',0,2.756,.273,.834,.344,'#a5271d','#fff4dd','Cond',0,false,false);
      });
    }
    shade(x,.061,z,1.27,1.24);
  }
}

function streetlife(k,a){
  const {box,cyl,at,rod,plane,bulb,shade,sign,ring}=k;
  const rnd=seed(142);
  for(const h of a.houses){
    const j=h.sx,z=h.doors.find(q=>q.front&&!q.board).z;
    at(j*7.79,0,z+(h.style%2===0?2.72:-2.4),-j*H,()=>{
      shade(0,.056,0,1.31,1.28);
      box(0,.596,0,.12,1.233,.123,oak,'wood');
      box(0,1.052,.142,.139,.112,.671,oak,'wood');
      box(0,1.24,.11,.383,.28,.673,0x414841,'trim');
      cyl(0,1.357,.11,.19,.673,0x454c47,'trim',14,1,0,H);
      box(.212,1.47,.21,.025,.307,.027,0xbc3c22,'trim');
      box(.213,1.587,.22,.027,.105,.22,0xc02c1e,'trim');
      sign(String(142+h.index*7),0,1.259,.449,.263,.148,'#f0e8d4','#141414','Cond',0,false,false);
    });
    at(j*7.96,0,z+(h.style%2===0?-2.07:2.482),-j*H,()=>{
      for(let i=0;i<1+h.index%2;i++){
        const x=i*.72;
        box(x,.524,0,.569,.908,.612,i?0x2b4147:0x314236,'trim');
        box(x,.995,-.005,.626,.091,.668,0x293023,'trim',0,i?.08:-.03);
        for(const s of two)cyl(x+s*.249,.114,-.2,.127,.081,dark,'paint',10,1,0,0,H);
        sign('ASHFIELD',x,.789,.309,.42,.127,'#dad8c4','#213228','Cond',0,false,false);
      }
    });
  }
  for(const [x,z] of [[-6.261,-2.44],[6.23,13.59],[6.47,-27.5],[-6.52,38.12]]){
    cyl(x,.418,z,.171,.78,0x9b2f19,'trim');
    cyl(x,.536,z,.112,.616,0x94311a,'trim',12,1,0,0,H);
    bulb(x,.874,z,.219,.199,.219,0x81311c,'trim');
    for(const y of [.085,.74,.842])cyl(x,y,z,.237,.067,0xb9471e,'trim',12);
    for(const s of two)cyl(x+s*.31,.536,z,.153,.111,0x682818,'trim',9,1,0,0,H);
    shade(x,.047,z,1.29,1.33);
  }
  // Back garden stockade fences, with broken tips and visible rails.
  for(const b of a.blocks){
    if(b.detail==='fence'){
      const w=Math.max(b.w,b.d);
      at(b.x,0,b.z,b.w>b.d?0:H,()=>{
        for(const y of [.42,1.43])box(0,y,-.067,w,.119,.143,oak,'wood');
        const n=Math.ceil(w/.195);
        for(let j=0;j<n;j++){
          const h=1.84+rnd()*.129-(rnd()<.028?.32:0);
          box((j+.5)*w/n-w*.5,h/2,0,w/n-.014,h,.105,rnd()>.46?0xc0a687:0xb4977a,'clapboard',0,0,rnd()*.027-.014);
        }
        for(let x=-w/2;x<=w/2+.01;x+=w/4)box(x,.984,-.077,.153,1.97,.18,oak,'wood');
        shade(0,.015,0,w+1.2,1.41,true);
      });
    }
    if(b.detail==='pallet'){
      const {x,z,w,d,h}=b;
      for(let i=0;i<8;i++){
        const v=i*.214;
        for(const j of [-1,0,1])box(x+j*w*.39,v+.058,z,.193,.131,d,oak,'wood');
        for(let t=0;t<6;t++)box(x,v+.166,z+d*(t/6-.418),w,.09,d*.156,0xc4a579,'wood');
      }
      for(const j of two)box(x+w*.31*j,h*.494,z,.078,h,d+.052,0x404f58,'trim');
    }
  }
  // Trash bags, notices caught at the curb, broken twigs and glass.
  for(let i=0;i<54;i++){
    const side=i%2?-1:1,x=(4.65+rnd()*.684)*side,z=rnd()*96-48;
    if(Math.abs(z+8)<3.21)continue;
    shade(x,.012,z,1.62,1.41);
    if(i%3===0){
      for(let j=0;j<2;j++){
        const q=z+j*.53;
        bulb(x,.266,q,.321,.35,.387,0x20282a,'trim',rnd()*.53,.15,rnd()*.27,8);
        cyl(x-.064,.571,q,.041,.189,0x272d29,'paint',6,2.36,0,.23,.43);
      }
    }
    for(let n=0;n<14;n++){
      const dx=x+(rnd()-.68)*2.14,dz=z+rnd()*3.62-1.81;
      const col=[0xbec4b3,0x8b8671,0x7d5434,0xcbc090,0x676a66][n%5];
      box(dx,.011+rnd()*.027,dz,.072+rnd()*.241,.013+rnd()*.032,.092+rnd()*.23,col,n%2?'paint':'cement',rnd()*PI,rnd()*.19);
    }
  }
  for(let i=0;i<184;i++){
    const x=10*(rnd()-.5),z=90*(rnd()-.5),s=rnd()*.18+.047;
    plane(x,.016+rnd()*.003,z,s,s*.68,0xa36d37,'ivy',rnd()*PI,-H,0,[.027,.663,.164,.292]);
  }
  for(let n=0;n<18;n++){
    const x=(rnd()-.5)*9,z=6.3-13.5*rnd(),u=.4+rnd()*1.2;
    box(x,.017,z,u,.004,.025,0x303132,'paint',rnd()*PI);
  }
}


function playground(k,a){
  const {at,box,cyl,rod,plane,shade,ring,sign}=k;
  for(const b of a.blocks.filter(b=>b.kind==='garden')){
    const {x,z,w,d,detail}=b;
    if(['tree','utility','fence'].includes(detail))continue;
    shade(x,.011,z,w+1.64,d+1.76,true);
    at(x,0,z,w>d?0:H,()=>{
      const len=Math.max(w,d);
      if(detail==='picnic'){
        for(const j of [-1,0,1])box(0,.94,j*.33,len*.8,.093,.306,0xad8e60,'wood');
        for(const j of two){
          box(0,.53,.794*j,len*.877,.098,.323,oak,'wood');
          box(j*len*.25,.441,0,.159,.136,1.81,oak,'wood');
          for(const v of two)rod([j*len*.25,.02,.817*v],[j*len*.25,.91,.179*v],.151,oak,'wood',1,5,true);
        }
      }else if(detail==='swings'){
        for(const j of two)for(const v of two)rod([j*len*.472,.02,.79*v],[j*len*.451,2.442,0],.073,0x5f7974,'trim');
        cyl(0,2.43,0,.079,len,0x834638,'trim',10,1,0,0,H);
        for(const j of [-1,0,1]){
          const x=j*len*.286;
          for(const v of two){
            if(!j&&v===1)continue;
            rod([x+v*.322,2.43,0],[x+v*.297,.645,j*.041],.019,steel);
          }
          box(j?x:x-.172,j?.596:.318,j*.041,.66,.057,.34,0x312f2c,'paint',0,.065*j,j?0:-1.128);
        }
      }else if(detail==='sandpit'){
        box(0,.28,0,len,.57,1.86,oak,'wood');
        box(0,.574,0,len-.26,.04,1.62,0xd4af7f,'cement');
        cyl(.46,.723,0,.15,.297,0xb34921,'paint',12,1.22);
        k.bulb(-.67,.793,.44,.208,.208,.208,0xb27141,'trim');
      }
    });
  }
  const hall=a.hall;
  at(hall.x,0,hall.z,0,()=>{
    box(0,.034,0,hall.w,.07,hall.d,0xd8b691,'wood');
    for(const b of hall.pieces){
      const x=b.x-hall.x,z=b.z-hall.z;
      box(x,.537,z,b.w,1.074,b.d,0xcab791,'clapboard');
      box(x,1.109,z,b.w+.08,.105,b.d+.08,oak,'trim');
      for(const s of two){
        const u=x+s*(b.w-.28)*.5,v=z+s*(b.d-.28)*.5;
        box(u,2.534,v,.24,3.232,.24,oak,'wood');
      }
      box(x,4.113,z,b.w,.284,b.d,oak,'wood');
    }
    for(const s of two){
      box(s*3.55,5.34,0,7.74,.264,14.86,0x525d59,'slate',0,0,-s*.346);
      for(const v of two){
        rod([s*7.23,4.039,v*7.25],[0,6.741,v*7.25],.156,white,'trim',1,5,true);
        rod([s*5.68,4.24,v*6.97],[0,4.24,v*6.97],.254,oak,'wood',1,5,true);
      }
      sign('ORCHARD SHELTER',0,3.928,s*7.269,4.5,.654,'#304a3c','#eee1c8','Cond',s<0?PI:0,false);
    }
    for(let i=0;i<7;i++)box(0,4.163,6-i*2,12.95,.21,.142,oak,'wood');
  });
}
function beyond(k,a){
  const {at,box,cyl,rod,shade}=k;
  const rnd=seed(1491);
  for(let i=0;i<4;i++)at(0,0,0,i*H,()=>{
    const q=i%2?24:26;
    let start=-52.25;
    for(const gate of [-q,0,q,54.89]){
      const end=gate-2.65,w=end-start,x=(start+end)*.5;
      box(x,1.029,-52.386,w,2.078,.22,0xa18a72,'clapboard');
      box(x,2.056,-52.386,w,.148,.311,0x584430,'trim');
      for(let u=start;u<end;u+=2.7)box(u,1.077,-52.25,.156,2.178,.173,oak,'wood');
      shade(x,.004,-52.36,w,1.73,true);
      start=gate+2.65;
    }
    for(let n=0;n<6;n++){
      const x=-53+n*20.5,z=-65-rnd()*4;
      const width=13+rnd()*6,h=4.67+rnd()*4.5;
      box(x,h*.5,z,width,h,10,rnd()>.5?0xd0cfbd:0x9b9a94,'clapboard');
      for(const j of two){
        box(x+j*width*.25,h+1.28,z,width*.56,.22,11.14,0x545355,'slate',0,0,-j*.37);
        box(x+width*.31*j,h+.463,z,1.32,3.82,1.51,0x855c46,'brick');
      }
      for(let l=0;l<4;l++){
        const u=x-width*.36+l*width*.24;
        box(u,h-1.64,z+5.083,1.65,2,.14,white,'trim');
        box(u,h-1.64,z+5.17,1.41,1.75,.12,0x2c3940,'trim');
        box(u,h-1.64,z+5.25,.065,1.75,.05,white,'trim');
      }
    }
  });
}

