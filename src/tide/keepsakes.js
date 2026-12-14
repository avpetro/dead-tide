// Printed details, all on one sheet. The same coordinates, date and times
// turn up in the journal, at the bus stop and on the hotel guest checks.
import * as T from 'three';
import {PI,H,TAU,paper,seed} from 'tide/scenery.js';

const ink='#292828',rust='#802e20',old='#e1d8bb',blue='#273c41',pale=0xe2dac3,wood=0x543522;
const uv=i=>[i%4*.25+.003,.75-(i>>2)*.25+.003,.244,.244];
export function keepsakes(m,hotel){
  const rng=seed(17140818);
  const sheet=paper(1024,1024,c=>{
    function line(points,color,w=1){
      c.strokeStyle=color;c.lineWidth=w;c.beginPath();
      for(let k=0;k<points.length;k+=2)c.lineTo(points[k],points[k+1]);
      c.stroke();
    }
    function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function oval(x,y,a,b,col){
      c.fillStyle=col;c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fill();
    }
    function text(s,x,y,h,col=ink,face='serif',max=220){
      c.font='bold '+h+'px '+face;c.textAlign='center';c.fillStyle=col;c.fillText(s,x,y,max);
    }
    function tile(n,bg,draw){
      c.save();c.translate((n%4)*256,(n>>2)*256);c.beginPath();c.rect(0,0,256,256);c.clip();
      rect(0,0,256,256,bg);draw();
      for(let i=0;i<1320;i++)rect(rng()*256,rng()*256,.44+rng()*3.55,1+rng(),rng()<.3?'#fff6df27':'#240e082e');
      for(let i=0;i<10;i++)oval(256*rng(),256*rng(),8*rng(),24*rng(),'#52392409');
      c.restore();
    }
    tile(0,'#413b31',()=>{
      for(let j=0;j<23;j++){
        const y=j*11.4;
        c.save();
        if(j===13||j===15){c.translate(124,y);c.rotate(j===13?.041:-.04);c.translate(-124,-y)}
        rect(-3,y,261,10,'#bcb4a2');rect(-3,y,261,1.6,'#ffefd5');
        rect(-3,y+6,261,3.5,'#796e58');rect(-3,y+9.5,261,1.2,'#36332c');
        c.restore();
      }
      for(const x of [28,225]){rect(x,0,2,256,'#716450');rect(x+2,0,1.4,256,'#ece2c9')}
    });
    tile(1,'#e5d8c7',()=>{
      for(let x=0;x<256;x++){
        const k=.72+.19*Math.cos(x*.077)+.1*Math.sin(x*.191)+.03*rng();
        rect(x,0,1,256,'rgb('+255*k+','+242*k+','+231*k+')');
      }
      for(let y=-6;y<256;y+=19)for(let x=3;x<256;x+=24){
        const a=x+y%2*9;
        line([a,y-8,a+8,y,a,y+8,a-8,y,a,y-8],'#25170845',.9);
        oval(a,y,3,5,'#fff7df39');
      }
      for(const y of [9,236]){rect(0,y,256,1.8,'#624f3882');rect(0,y+3,256,1.2,'#fff2da88')}
    });
    // Blue ink on a yellow school handout.
    tile(2,'#ecc976',()=>{
      rect(13,14,230,228,blue);rect(16,17,224,222,'#ecc976');
      text('ASHFIELD   /   PUBLIC SCHOOLS',128,38,14,blue,'sans-serif',196);
      rect(27,49,202,4,blue);text('ROUTE  6',128,97,50,blue);
      text('MORNING SERVICE',128,118,15,blue,'sans-serif');
      for(const [i,t] of ['07:55     MAPLE AVE','08:10     JUNIPER','08:18     SCHOOL'].entries()){
        rect(36,131+24*i,184,1.5,blue);
        text(t,128,149+24*i,16,blue,'monospace');
      }
      text('SERVICE SUSPENDED',128,225,20,rust,'sans-serif');
      line([23,200,222,180,38,182,197,200],rust,2.6);
    });
    tile(3,old,()=>{
      rect(0,0,256,61,rust);text('O C T O B E R',128,43,26,'#f9f3df');
      text('S   M   T   W   T   F   S',128,76,11,ink,'monospace');
      for(let j=0;j<31;j++){
        const x=32+((j+1)%7)*32,y=99+Math.floor((j+1)/7)*28;
        text(String(j+1),x,y,17,ink,'serif',25);
        if(j<16)line([x-13,y+1,x+10,y-16,rng()*7+x-9,y-17,x+10,y+3],rust,2.7);
        if(j===16){c.strokeStyle=rust;c.lineWidth=3;c.beginPath();c.ellipse(x,y-5,17,14,.41,0,TAU);c.stroke()}
      }
      text('8:10     •     CLASS PHOTO',128,239,15,rust,'monospace');
    });
    tile(4,'#d4cfbc',()=>{
      // A crayon drawing left next to the stairs.
      oval(212,45,21,19,'#dcac43');
      for(let i=0;i<10;i++){
        const a=i*TAU/10;line([212+21*Math.sin(a),45+21*Math.cos(a),212+34*Math.sin(a),45+34*Math.cos(a)],'#b47929',2);
      }
      for(let i=0;i<7;i++)line([13,219+9*rng(),122,212+8*rng(),249,226+10*rng()],'#69854f',3);
      for(let j=0;j<16;j++)line([45+rng()*8,126+6*j,208-rng()*7,126+6*j],'#d5892661',6.5);
      for(const x of [72,179]){oval(x,206,17,20,ink);oval(x,206,9,11,'#918774')}
      for(let i=0;i<5;i++){rect(52+i*29,136,24,31,blue);if(i!==3)oval(64+i*29,147,5,8,'#c8b293')}
      line([29,176,218,177,224,202,42,201,42,131,200,124,211,199],ink,3.7);
      text('6',118,195,20);text('Our bus',82,82,29,blue,'cursive',126);
    });
    tile(5,'#211910',()=>{
      const colors=['#764332','#392823','#34454e','#5d6647','#624e40','#524444','#8e702e','#50342f','#444340'];
      let x=2;
      while(x<255){
        const w=9+rng()*17,h=142+rng()*110,base=254-h;
        rect(x,base,w,h,colors[Math.floor(rng()*colors.length)]);
        rect(x+1,base,1.7,h,'#fff5df3d');rect(x+w-2,base,2,h,'#110c0b78');
        for(const y of [base+5,base+10,base+62,base+65,235,241])rect(x+2,y,w-5,2,'#ddbf8593');
        for(let i=0;i<5;i++)rect(x+w*.29,base+20+i*6,w*.48,2.5,'#dcc3958f');
        x+=w+1;
      }
    });
    tile(6,ink,()=>{
      oval(128,128,125,125,'#b59c69');oval(128,128,119,119,ink);oval(128,128,115,115,'#d5c8a7');
      for(let j=0;j<60;j++){
        const a=j*TAU/60,x=Math.sin(a),y=-Math.cos(a);
        line([128+x*104,128+y*104,128+x*111,128+y*111],ink,j%5?1.3:3.6);
        if(j%5===0)text(String(j/5||12),128+x*86,135+y*86,25);
      }
      text(hotel?'V E S P E R':'ASHFIELD',128,96,12,rust);
      for(const [t,len,w] of [[hotel?2.28:8.3,55,7],[hotel?3.4:3.6,87,4]]){
        const x=Math.sin(t*TAU/12),y=-Math.cos(t*TAU/12);
        line([128-x*11,128-y*11,128+x*len,128+y*len],ink,w);
      }
      oval(128,128,6,6,rust);
    });
    tile(7,'#4c2522',()=>{
      for(const [v,col] of [[4,old],[6,'#332725'],[9,'#aa8565'],[18,'#332725'],[21,'#b49364'],[23,'#71382e']])rect(v,v,256-2*v,256-2*v,col);
      for(let y=14;y<249;y+=12)for(let x=14;x<249;x+=12){
        const outside=x<24||y<24||x>230||y>230;
        if(!outside&&Math.abs(x-128)+Math.abs(y-128)<74)continue;
        line([x-4,y,x,y-4,x+4,y,x,y+4,x-4,y],outside?'#543630':'#a4835e',2);
      }
      for(let i=0;i<8;i++){
        c.save();c.translate(128,128);c.rotate(PI/4*i);
        line([0,0,-17,32,0,64,17,32,0,0],'#dab07d',3);oval(0,28,7,14,'#403f35');c.restore();
      }
      for(let y=0;y<256;y+=2)rect(0,y,256,1,'#190b0d34');
    });
    tile(8,old,()=>{
      rect(0,0,256,54,'#505f55');text('ISOLATION',128,39,33,old,'sans-serif');
      text('ADMIT     •     OBSERVE',128,78,15,ink,'monospace');
      rect(43,93,170,5,ink);
      for(let i=0;i<4;i++)for(let j=0;j<2;j++){
        const x=38+100*j,y=111+28*i;
        rect(x,y,15,15,ink);rect(x+2,y+2,11,11,old);
        rect(x+19,y+6,47,3,'#493928bb');
        if(j!==1||i!==3)line([x+1,y+2,x+9,y+13,x+22,y-3],rust,3.7);
      }
      text('NO RELEASES',128,238,17,rust,'monospace');
    });
    tile(9,'#202e2b',()=>{
      for(const p of [10,15,23]){c.lineWidth=2;c.strokeStyle='#ae8959';c.strokeRect(p,p,256-2*p,256-2*p)}
      for(let i=0;i<30;i++){
        const a=i*TAU/30;line([128+20*Math.sin(a),90+20*Math.cos(a),128+47*Math.sin(a),90+47*Math.cos(a)],'#b08853',1.9);
      }
      text('V',128,104,40,old);text('THE VESPER',128,170,25,old);
      text('MIDNIGHT BALL',128,194,14,'#bd9566','serif');
      text('•    GOLD BALLROOM    •',128,215,10,old);
    });
    tile(10,'#e1d9c1',()=>{
      text('The Vesper',128,40,32,blue);
      text('NIGHT SERVICE',128,61,15,ink,'monospace');
      for(let i=0;i<7;i++){rect(19,77+i*23,218,1.5,'#524333');rect(20,84+i*23,rng()*40+32,3,'#58483e')}
      text('214',151,120,41,rust,'cursive');
      text('02:17',155,165,22,blue,'monospace');
      text('DO NOT CALL',132,215,22,rust,'sans-serif');
      line([28,226,235,215,112,235],rust,3);
    });
    tile(11,'#473d31',()=>{
      for(let i=0;i<17;i++){
        rect(11,11+i*14,234,6,'#151515');rect(11,17+i*14,234,5,'#867d6d');rect(11,17+i*14,234,1,'#c9bfa3');
      }
      for(const x of [20,229])rect(x,10,4,234,'#453830');
    });
    tile(12,'#afa698',()=>{
      const back=c.createLinearGradient(0,0,0,256);
      back.addColorStop(0,'#766c5a');back.addColorStop(.55,'#e6cfad');back.addColorStop(1,'#76634e');
      rect(0,0,256,256,back);
      oval(171,106,19,19,'#ebd8ac');
      for(let i=0;i<256;i++){
        const h=125+Math.cos(i/18)*20+Math.sin(i/53)*20+rng()*6;
        rect(i,h,1,180-h,'#756858');
        rect(i,152+Math.cos(i/37)*16+rng()*11,1,42,'#4e493e');
      }
      rect(0,176,256,80,'#897861');
      for(let i=0;i<55;i++)rect(256*rng(),176+rng()*79,12+rng()*54,2,'#dac49d55');
      for(const [x,y,h] of [[44,181,122],[12,188,163],[221,201,98],[251,219,143],[203,189,69]]){
        rect(x,y-h,5,h,'#201f1c');
        for(let j=1;j<26;j++){const r=h*j*.009;
          line([x-r*(rng()+.5),y-h+5+j*.032*h,x,y-h+j*.024*h,x+r*(rng()+.5),y-h+4+j*.032*h],'#34322c',6);
        }
      }
      line([0,231,68,228,116,246,180,233,227,201,260,194],'#24201d',40);
    });
    tile(13,'#bcae8d',()=>{
      text('DIAL 0',128,42,24,ink,'monospace');
      text(hotel?'FRONT DESK':'OPERATOR',128,66,17);
      for(let j=0;j<12;j++){
        const x=39+(j%3)*65,y=79+Math.floor(j/3)*42;
        rect(x,y,52,33,'#312925');rect(x+2,y+1,48,27,'#61554b');
        text('123456789*0#'[j],x+25,y+23,22,old);
      }
    });
    tile(14,'#bbab8f',()=>{
      rect(14,12,228,231,'#524732');rect(18,16,220,223,old);
      text('SUPPLIES',128,59,27,ink,'sans-serif');
      rect(65,86,126,4,ink);
      rect(105,112,43,104,rust);rect(74,144,104,42,rust);
    });
    tile(15,old,()=>{
      rect(0,0,256,28,'#665338');text('THE ASHFIELD GAZETTE',128,20,15,old);
      text('SCHOOL CLOSED',128,65,26,ink,'serif',229);
      text('until further notice',128,84,13);
      for(let i=0;i<3;i++)for(let j=0;j<20;j++){
        const x=14+78*i,y=95+j*7;
        rect(x,y,45+rng()*23,2.3,j%5?'#756854':ink);
      }
      rect(84,94,85,68,'#726554');rect(94,126,65,32,'#312d25');
      for(let j=0;j<5;j++)rect(100+11*j,131,6,14,'#bda781');
    });
  });
  const surface=m.plain('keepsakes',.87);
  surface.map=sheet;surface.userData.gain=1.47;
  if(!hotel){
    // Daylight slips through gaps in the closed downstairs blinds. A soft
    // floor decal takes the place of one shadow-casting light per sash.
    const slats=paper(192,192,c=>{
      const g=c.createLinearGradient(0,0,0,192);
      g.addColorStop(0,'#fff3ce00');g.addColorStop(.18,'#ffe2b9');
      g.addColorStop(.81,'#ffedbbbd');g.addColorStop(1,'#ffe7b000');
      c.fillStyle=g;
      for(let i=0;i<19;i++){
        const off=i*2.5;
        for(let j=0;j<3;j++)c.fillRect(9+off+j*45,4+i*10,42,5);
      }
    });
    m.flat('slats',slats,{transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.49});
  }
}
export function keepsake(k,i,x,y,z,w,h,c=0xffffff,angle=0,floor=false){
  k.plane(x,y,z,w,h,c,'keepsakes',0,floor?-H:0,angle,uv(i));
}
function frame(k,i,x,y,w,h,tilt,c=wood){
  k.plane(x+.028,y-.043,.006,w+.106,h+.107,0x110d0d,'contact',0,0,tilt);
  k.box(x,y,.037,w,h,.066,c,'trim',0,0,tilt);
  k.box(x,y,.073,w-.056,h-.056,.016,pale,'trim',0,0,tilt);
  keepsake(k,i,x,y,.084,w-.135,h-.135,0xebe1cb,tilt);
}
// A stopped clock, a switch plate, a telephone and a shallow book cupboard.
// No fitting protrudes farther than the collision radius of the player.
function clock(k,x,y){
  k.cyl(x,y,.071,.344,.128,0x3f312a,'trim',24,1,0,H);
  k.ring(x,y,.145,.302,.028,0xb99658,'brass',0,0,0,24);
  keepsake(k,6,x,y,.143,.524,.524);
}
function panel(k,x,y){
  k.box(x,y,.038,.134,.19,.024,pale,'trim');
  for(const d of [-1,1])k.box(x+.03*d,y,.057,.035,.078,.024,0x665c50,'trim',0,.19);
}
function phone(k,x,y){
  k.box(x,y,.063,.354,.473,.146,0x271e19,'trim');
  k.box(x,y,.136,.341,.446,.065,0x9b866c,'paint');
  keepsake(k,13,x+.048,y,.172,.219,.363);
  k.box(x-.109,y,.205,.074,.351,.069,0x1b1713,'lacquer');
  for(const d of [-1,1])k.cyl(x-.117,y+.174*d,.201,.072,.113,0x201b15,'lacquer',9,.85,0,H);
  let last=[x-.117,y-.213,.194];
  for(let j=1;j<=12;j++){
    const v=j/12,p=[x-.12+.178*v,y-.216-.475*Math.sin(v*PI),.174+.014*Math.sin(v*TAU*4)];
    k.rod(last,p,.014,0x191511,'trim',1,5);last=p;
  }
}
function books(k,x,y,w){
  k.box(x,y,.044,w,1.83,.086,0x1d1916,'trim');
  for(const j of [-1,1])k.box(x+j*(w*.5-.031),y,.126,.063,1.89,.232,wood,'trim');
  for(let j=0;j<=4;j++){
    const v=y-.905+.45*j;
    k.box(x,v,.129,w+.044,.053,.249,wood,'trim');
    if(j<4)for(const d of [-1,1]){
      keepsake(k,5,x+d*(w-.125)*.25,v+.224,.169,(w-.127)*.5,.41,j===1?0xa6abaf:pale);
    }
  }
}
function curtain(k,w,y,h,tone,left,right){
  k.box(0,y+h/2+.017,.145,w+.43,.046,.051,0x463627,'trim');
  for(const j of [-1,1]){
    const width=j<0?left:right;
    const x=j*(w*.5+.105-width*.5);
    const a=j*width*.026;
    keepsake(k,1,x,y,.149,width,h,tone,a);
    k.box(x,y,.109,width*.98,h-.048,.037,0x56443b,'paint',0,0,a);
  }
}

const fabric=[0xb1aaa2,0xb69a78,0xb6a99a,0x916658,0x85a095,0xb9c3bc];
function blinds(k,h,b,length,light,rand){
  const n=Math.floor(length/3.7)||1;
  for(let i=0;i<n;i++){
    const x=(i+.5)*length/n-length*.5;
    const w=Math.min(1.79,length/n-.68);
    const sunny=b.dx>0||b.dz>0;
    k.box(x,1.849,.06,w+.14,1.935,.097,pale,'trim');
    k.box(x,1.86,.113,w,1.769,.012,wood,'paint');
    keepsake(k,0,x,1.861,.127,w-.051,1.702,sunny?0xffeff3:0xb0a297);
    k.box(x,.89,.118,w+.279,.131,.235,pale,'trim');
    k.box(x,2.827,.096,w+.188,.149,.181,0xd3c7ad,'trim');
    if(rand()>.28)k.at(x,0,.024,0,()=>curtain(k,w,1.77,2.36,fabric[h.style],.26+.34*rand(),.35+.54*rand()));
    if(sunny){
      for(const y of [1.253,1.324,2.121,2.4])k.box(x,y,.128,w-.101,.009,.008,0xc3aa86,'glow');
      if(length>3.6){
        k.plane(x, .042,1.484,2.84,2.11,0xffe3b9,'slats',0,-H);
        light.lamp(x,1.35,.606,3.88,0xffe0b6,.8);
      }
    }
  }
}

export const serviceWall=(h,b,hotel)=>hotel&&h.style===2&&b.bottom&&b.dx===1&&b.z>13&&b.x>29;
// Called inside wallTrim. Local +Z always points into the room.
export function dressWall(k,h,b,len,edge,side,hotel,light){
  const outer=b.kind==='wall';
  if(len<.79||outer&&side===1||b.kind!=='partition'&&!outer)return;
  const rnd=seed((h.index*11+side*3+b.x*157.1+b.z*3.91+b.bottom*71.08)*3151|0);
  const style=h.style;
  // Project fixtures onto this face only. A phone cord or a shallow bookcase
  // still sticks through a headboard if it shares the same strip of wall.
  const nx=b.dx*side,nz=b.dz*side;
  const clear=(u,half)=>!h.pieces.some(p=>{
    if(!p.fitted||p.bottom!==b.bottom)return false;
    const x=p.x-b.x,z=p.z-b.z;
    const forward=x*nx+z*nz-edge,depth=(nx?p.w:p.d)/2;
    return forward>0&&forward<depth+.35&&Math.abs(x*nz-z*nx-u)<half+(nx?p.d:p.w)/2;
  });
  k.at(0,0,side*(edge+.017),side<0?PI:0,()=>{
    if(!hotel&&!b.bottom&&outer&&len>2.37){
      blinds(k,h,b,len,light,rnd);return;
    }
    // Two locations have their own story walls, directly opposite the final find.
    const f=style===1&&!hotel&&b.bottom&&Math.abs(b.x-24.05)<.05&&side>0&&len>4;
    const v=serviceWall(h,b,hotel)&&side<0;
    if(!hotel&&rnd()>.51&&clear(len*.5-.39,.12))panel(k,len*.5-.39,1.34);
    if(len<1.63||hotel&&side<0&&len>3.84&&!v)return;
    const u=(rnd()-.5)*Math.min(1.7,len-1.57);
    const n=rnd();
    if(f||v){
      k.box(0,1.947,.055,1.37,1.291,.092,wood,'trim');
      k.box(0,1.947,.113,1.288,1.187,.04,0x72452f,'wood');
      for(const [i,j] of (hotel?[10,9,10,10]:[3,4,2,15]).entries()){
        const x=i%2?.25:-.27,y=i>1?1.736:2.225;
        keepsake(k,j,x,y,.14+i*.005,.416,.5,0xe9dcbe,.22*(rnd()-.5));
        k.box(x-.03,y+.215,.173,.039,.042,.028,0x9d1515,'trim');
      }
      if(len>3.32&&clear(-1.2,.3))phone(k,-1.2,1.61);
    }else if(n<.15){
      clock(k,u,2.36);
    }else if(n<.25||style===3&&hotel&&n<.5){
      frame(k,hotel?(style===3?8:9):(style===2?2:3),u,1.897,.743,.936,.074*(rnd()-.5),hotel?0xac864d:wood);
    }else if(n<.41&&len>2.79&&!outer){
      if(clear(u,.85))books(k,u,1.197,Math.min(1.57,len-.71));
    }else if(n<.48){
      const spot=[u,-len/2+.55,len/2-.55].find(x=>clear(x,.32));
      if(spot!==undefined)phone(k,spot,1.5);
    }else if(n<.69&&!hotel){
      frame(k,12,u,2.083,1.064,.908,(rnd()-.5)*.28);
      if(len>3.68){
        frame(k,style===1?4:12,u-.896,1.836,.476,.571,-.182);
        frame(k,12,u-.896,2.443,.552,.513,.146);
      }
    }else if(n<.83&&len>1.79){
      k.box(u,2.877,.046,.983,.576,.098,0x644e40,'trim');
      keepsake(k,11,u,2.877,.102,.928,.52,0xc2bdb2);
      k.mark(7,u,2.223,.011,1.21,1.01,.03,false,0x86775c);
    }
    // Scuffed shoe marks, water damage and dirty hand prints stop at door edges.
    if(len>2.31&&rnd()>.6)k.mark(7,0,2.847,.014,Math.min(1.98,len-.2),1.38,rnd()*.13,false,0x927750);
    if(len>1.9&&rnd()<.31)k.mark(4,-.3*len,1.28,.024,.312,.394,rnd()*.79-.43,false,0x968470);
  });
}
export function dressWindow(k,h,q,hotel,n){
  if(q.rail||n%(hotel?3:4)===2)return;
  const w=q.width;
  k.at(0,0,-.205,PI,()=>{
    const tint=hotel?(h.style===3?0x80968b:0x743328):fabric[h.style];
    const l=.195+.055*((n+1)%3),r=.218+.048*((n+3)%4);
    curtain(k,w,1.898,2.561,tint,l,r);
  });
}
export function occupied(k,h,hotel){
  const rnd=seed(821+h.style*431);
  for(const b of h.pieces)if(b.kind==='furniture'){
    const bed=b.detail==='bed',table=b.detail==='dinner'||b.detail==='table',seat=b.detail==='sofa';
    if(!bed&&!table&&!seat)continue;
    const y=b.bottom||0;
    const across=bed?b.w>b.d:b.d>b.w;
    const angle=(across?H:0)+b.dir*H;
    if(bed&&hotel&&h.style===2){
      k.at(b.x,y,b.z,angle,()=>keepsake(k,10,.095,.803,.887,.253,.384,0xffefd3,-.163,true));
    }
    // Fitted rugs extend out from the wall. Stop the pile short of other
    // rooms, stair openings and the ends of the building.
    const shift=b.fitted?.64:0;
    const x=b.x+Math.sin(angle)*shift,z=b.z+Math.cos(angle)*shift;
    const w=b.w+(b.fitted?(across?1.22:.15):1.234);
    const d=b.d+(b.fitted?(across?.15:1.22):1.358);
    const intersects=s=>x+w/2>s.x0&&x-w/2<s.x1&&z+d/2>s.z0&&z-d/2<s.z1;
    if(intersects(h.stair)||h.pieces.some(p=>p.kind==='partition'&&p.bottom===y&&intersects(p)))continue;
    if(x-w/2<h.x0||x+w/2>h.x1||z-d/2<h.z0||z+d/2>h.z1)continue;
    if(!hotel||h.style!==3)keepsake(k,7,x,y+.038+rnd()*.002,z,w,d,
      hotel?0xebd4ad:h.style%2===0?0x91b6c3:0xc6b690,b.fitted?0:(rnd()-.5)*.115,true);
  }
  if(!hotel&&h.style===1){
    const x=h.x0+1.82,z=h.z1-4.54;
    for(let j=0;j<7;j++)keepsake(k,[2,4,15][j%3],x+.85*rnd(),.05+.0021*j,z+3*rnd()-1.53,.343,.468,0xddc8a3,rnd()*PI,true);
  }
}
