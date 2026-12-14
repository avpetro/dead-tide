// Traces of the evacuation. Cutouts share one atlas across maps. Thin details
// use the same static building buffers as the streets, without any live lights.
import * as T from 'three';
const half=Math.PI/2;
let atlas;
function marks(){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=1024;
  const c=sheet.getContext('2d');
  let seed=1342;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  function dot(x,y,a,b,color,angle=0){
    c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  const line=(points,w,color)=>{
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
    c.lineWidth=w;c.strokeStyle=color;c.stroke();
  };
  function title(text,y,size,color='#302b23'){
    c.font='bold '+size+'px sans-serif';c.textAlign='center';c.fillStyle=color;
    c.fillText(text,128,y,200);
  }
  for(let i=0;i<16;i++){
    c.save();c.translate(i%4*256,(i>>2)*256);c.beginPath();c.rect(4,4,248,248);c.clip();
    if(i<4){
      rect(14,11,228,235,['#cabc9f','#d5c8a8','#c9b589','#9faeab'][i]);
      const red='#7c281f';
      rect(23,21,210,46,i===2?'#223130':red);
      title(['EVACUATION','MISSING','QUAY 13','PLANT LOCKOUT'][i],56,32,'#f1e8c8');
      if(i===1){
        rect(81,74,94,106,'#857966');
        dot(129,177,44,20,'#3a322a');dot(129,121,28,39,'#403730');
        dot(129,128,23,28,'#c4b092');dot(126,109,24,12,'#393630',-.24);
        for(const x of [120,139])dot(x,128,4,2,'#594838');
        line([[124,143],[133,143]],2,'#675142');
        title('ELIAS    /    LAST SEEN AT FERRY',200,12);
        for(let j=0;j<11;j++)rect(28+j*20,214,1,37,'#655943');
      }else{
        title(['ASSEMBLY   /   ST. BRIGID’S','','VOLUNTARY PASSAGE','DO NOT ENERGIZE'][i],89,14);
        for(let k=0;k<9;k++)rect(25,99+8*k,124+r()*79,3,'#534c3f');
        if(i===2){
          for(let k=0;k<57;k++)rect(35+3.3*k,186,1.17+r()*1.66,39,'#292720');
        }else{
          c.save();c.translate(0,14);c.rotate(-.09);c.strokeStyle=red;c.lineWidth=3;
          c.strokeRect(37,180,180,38);title(i===3?'UNIT 02':'FULL',210,31,red);c.restore();
        }
      }
      rect(89,3,80,24,'#b99f73c8');
    }else if(i===4){
      // A smeared print and slide down the wall.
      const rust='#59211a';
      dot(124,146,52,49,rust);
      for(const [x,y] of [[75,44],[105,24],[135,35],[165,57],[213,105]]){
        line([[x,y],[x-4,y+27],[x*.76+23,139]],14, rust);dot(x,y,7,10,rust);
      }
      for(let j=0;j<95;j++){
        const x=72+r()*103,y=134+r()*42;
        rect(x,y,1+r()*3,r()*93,'#59211a91');
      }
    }else if(i===5){
      c.beginPath();c.ellipse(128,83,58,77,-.16,0,Math.PI*2);c.ellipse(138,204,46,44,-.07,0,Math.PI*2);c.clip();
      for(let j=0;j<22;j++)line([[51,j*12-16],[130,j*12],[214,j*12-19]],8,'#56332a');
      for(const x of [80,122,142,175])rect(x,14,4,226,'#473632');
    }else if(i===6){
      for(let j=0;j<270;j++){
        const x=115+(r()+r()-1)*121,y=127+(r()+r()-1)*106,a=r()**5*29+1;
        dot(x,y,a*.43,a,'#492019bf',.54);
      }
      for(let j=0;j<210;j++)dot(256*r(),256*r(),.8,1.7,'#562a20a0',.54);
    }else if(i===7){
      for(let j=0;j<270;j++){
        const x=r()*255;
        rect(x,4,.8+r()**4*14,23+r()**4*228,r()<.4?'#6335298c':'#2c2a2372');
      }
    }else if(i===8||i===11){
      const marine=i===11;
      for(let x=4;x<252;x++){
        const shade=Math.round(124+47*Math.cos(x*.13)+21*Math.sin(x*.27)+r()*24);
        const cut=175+20*Math.cos(x*.17)+44*Math.sin(x*.064)+r()*34;
        rect(x,4,1,cut,marine?'rgb('+shade*.38+','+shade*.57+','+shade*.71+')':'rgb('+shade*1.28+','+shade*1.09+','+shade*.92+')');
      }
      c.globalCompositeOperation='source-atop';
      rect(0,9,256,2,'#281b17c5');rect(0,51,256,3,'#ebe1c97f');
      for(let k=0;k<13;k++)rect(12+r()*210,r()*255,5,84,'#080a106a');
      if(marine){
        rect(48,65,160,40,'#e5e0c4b1');title('PORT  /  CIVIL AID',93,17);
      }
      c.globalCompositeOperation='destination-out';
      for(let k=0;k<15;k++)dot(16+r()*221,130+r()*100,r()*4,10+r()*80,'#000',.043);
    }else if(i===9){
      for(let j=0;j<18;j++){
        let x=12+r()*232;
        const l=7+r()*20;
        for(let k=0;k<l;k++){
          const x0=x;x+=r()*16-8;
          const y=6+k*9;
          line([[x0,y],[x,y+10]],1.7,'#46361f');
          dot(x+(k%2?4:-4),y,4+r()*6,3+r()*3,['#344127','#45513a','#657344','#7b7846'][Math.floor(r()*4)],k%2?.72:-.72);
        }
      }
    }else if(i===10){
      // Corners left in the frame. The middle remains a clear vault.
      for(let j=0;j<39;j++){
        const x=j*7,h=3+r()**3*(92*Math.abs(x-128)/128+18);
        c.beginPath();c.moveTo(x-9,4);c.lineTo(x+9,4);c.lineTo(x-4,h);c.closePath();
        c.fillStyle='#b7c3bfb9';c.fill();c.lineWidth=1;c.strokeStyle='#d9dfd2';c.stroke();
      }
    }else if(i===12){
      rect(2,5,250,243,'#d69733');
      for(let j=-1;j<8;j++)line([[j*37,252],[j*37+18,3]],14,'#282727');
    }else if(i===13){
      // Salvaged hospital linen, gathered along the top rail.
      for(let x=4;x<252;x++){
        const shade=Math.round(133+21*Math.sin(x*.22)+17*Math.cos(x*.076)+r()*12);
        rect(x,6,1,218+4*Math.cos(x*.15)+7*Math.sin(x*.031), 'rgb('+shade+','+shade*1.11+','+shade*1.04+')');
      }
      for(const y of [21,192])rect(4,y,248,7,'#1132349e');
      for(let x=18;x<239;x+=24)dot(x,12,3,4,'#16221f');
      title('TRIAGE',71,23,'#1c413c');
      for(let j=0;j<26;j++)rect(9+r()*233,161+r()*40,2+r()*9,3+r()*20,'#5d36235a');
    }else if(i===14){
      rect(0,0,256,256,'#1d211d');
      for(let j=-1;j<10;j++)for(let k=0;k<5;k++){
        const x=k*61+6+(j%2)*30,y=j*29;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+26,y+13);c.lineTo(x,y+26);c.lineTo(x-26,y+13);
        c.fillStyle=['#d29145','#d2b269','#863d2f','#416573','#bc7933'][Math.floor(r()*5)];c.fill();
      }
    }else{
      // Windshield with reflected skyline and a fractured passenger side.
      const g=c.createLinearGradient(0,0,50,242);
      for(const [d,col] of [[0,'#1b2425'],[.21,'#667575'],[.38,'#998774'],[.41,'#292e2b'],[1,'#151a1c']])g.addColorStop(d,col);
      c.fillStyle=g;c.fillRect(0,0,256,256);
      for(let j=0;j<18;j++)rect(j*16,66+r()*31,16,36,'#303434b0');
      const x=188,y=116;
      for(let j=0;j<17;j++){
        const a=r()*Math.PI*2,u=Math.cos(a),v=Math.sin(a);
        line([[x,y],[x+u*13,y+v*24],[x+u*27+4,y+v*38],[x+u*74*r(),y+v*129*r()]],1,'#e2ddc694');
      }
    }
    c.globalCompositeOperation='source-atop';
    for(let j=0;j<1200;j++)rect(r()*256,r()*256,.6+r()**5*8,.6+r()*3,r()>.52?'#f0edcf42':'#170e1057');
    if(i!==15&&i!==14){
      c.globalCompositeOperation='destination-out';
      for(let j=0;j<(i>=4&&i<=7?1100:95);j++)rect(r()*256,r()*256,.6+r()*4,.4+r()*5,'#000');
    }
    c.restore();
  }
  const texture=new T.CanvasTexture(sheet);texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return new T.MeshLambertMaterial({map:texture,alphaTest:.44,vertexColors:true,side:T.DoubleSide});
}

export function wearAtlas(){return (atlas??=marks()).clone()}
export function buildAftermath(arena,mats,{place,box,beam,patch,curved,ring,oval,emit,matrix,scale,plane,cube}){
  mats.trace=wearAtlas();
  let seed=371;const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const black=0x202729,steel=0x5d696a,ochre=0xba7c25,paper=0xddd1af,rust=0x913d2c;
  const turn=new T.Matrix4();
  function mark(i,x,y,z,w,h,a=0,flat=false,tint=0xffffff){
    matrix.makeRotationX(flat?-half:0).multiply(turn.makeRotationZ(a)).scale(scale.set(w,h,1)).setPosition(x,y,z);
    emit(plane,tint,'trace',i);
  }
  function cable(points,radius,color){
    // Tubes follow the bends of the braid rather than clipping at joints.
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const tube=new T.TubeGeometry(path,points.length*3,radius,6);
    matrix.identity();emit(tube,color);tube.dispose();
  }
  function flyers(x,y,z,n,offset=0){
    for(let j=0;j<n;j++)mark((j+offset)%3,x+.36*(j-(n-1)/2),y+r()*.24,z+j*.004,.36+r()*.18,.54+r()*.18,r()*.4-.2);
  }
  function footsteps(x,z,a,n){
    place(x,z,a);
    mark(6,0,.023,0,1.09,1.8,.33,true);
    for(let i=0;i<n;i++)mark(5,i%2?.113:-.113,.026,-i*.58,.24,.35,.29*r()-.15,true);
  }
  function loosePapers(x,z,n,tile){
    place(x,z);
    for(let j=0;j<n;j++)mark(tile,(r()+r()-1)*2.1,.031+.0006*j,(r()+r()-1)*1.35,.26,.36,r()*Math.PI,true);
  }
  function suitcase(x,z,a,color){
    place(x,z,a);
    patch(0,.021,0,1.68,1.13,black,'shade');
    box(0,.133,0,.744,.239,.463,color);
    for(const u of [-.224,.224]){
      box(u,.138,0,.044,.261,.481,black);
      box(u,.186,.248,.06,.057,.024,ochre);
    }
    for(const u of [-.081,.081])box(u,.117,.269,.025,.026,.087,steel);
    box(0,.117,.313,.184,.033,.04,black);
    mark(2,.057,.257,.039,.139,.179,.22,true);
  }
  function lifering(x,y,z){
    curved(ring,x,y,z,.405,.405,.412,0xc8441f);
    for(const k of [-1,1]){
      box(x+k*.405,y,z,.166,.135,.145,paper);box(x,y+k*.405,z,.135,.166,.145,paper);
    }
    cable([[x-.39,y,z],[x-.36,y-.42,z],[x,y-.46,z],[x+.39,y-.4,z],[x+.41,y,z]],.016,paper);
  }
  const town=arena.id==='town',pier=arena.id==='pier';
  // Openings come directly from the map. Broken transoms, stains and the
  // remains of blinds are confined to the edges so jumps stay readable.
  for(const h of arena.houses)if(h.windows){
    const pick=h.style??h.skin;
    for(const [j,g] of h.windows.entries()){
      const k=(j+pick)%4;
      if(k===3)continue;
      place(g.x,g.z,Math.atan2(g.dx,g.dz));
      mark(10,0,6.7,.081,g.width,.72);
      if(k===1)mark(town?8:7,g.width*.448,5.88,.29,town?.57:.77,2.48);
      if(k===0)mark(town?9:7,-.4,4.34,.241,2.13,.6);
    }
    for(const g of h.doors){
      if(!((g.dx&&g.dx===-Math.sign(g.x))||(g.dz&&g.dz===-Math.sign(g.z))))continue;
      place(g.x,g.z,Math.atan2(g.dx,g.dz));
      const shift=g.width*.5+.51;
      if(pier&&g.dz)lifering(shift,1.69,.315);
      else if(Math.abs(g.x)>5&&Math.abs(g.z)>3){
        mark(town?1:pier?2:3,shift,1.78,.23,.59,.87,r()*.13-.06);
        if(r()>.59)mark(4,shift,.89,.226,.287,.51,-.26);
      }
    }
  }
  if(town){
    place(0,-25.85);
    flyers(3.91,1.33,.046,6);
    loosePapers(.5,-22.19,8,0);
    for(const k of [-1,1]){
      place(k*6,-18.7,-k*half);
      beam([-1.46,2.74,.166],[1.46,2.74,.166],.039,steel);
      for(const u of [-1.42,1.42])beam([u,2.74,0],[u,2.74,.166],.046,steel);
      mark(k===-1?13:8,0,1.497,.161,2.56,2.56);
      mark(4,-.71,1.214,.179,.279,.445,-.25);
    }
    // A last shelter at the chapel. Soot, stained glass, taped notices, and
    // flowers and memorial candles lining the stonework beside the door.
    place(0,-16.55);
    for(const k of [-1,1]){
      const x=3.96*k;
      for(let j=-1;j<=1;j++)mark(14,x+j*.48,3.3,.281,.35,3.38);
      mark(7,x,5.196,.112,1.72,.98);
      mark(9,k*5.96,5.52,.531,1.49,2.28);
      mark(9,k*5.47,5.89,.548,1.35,1.13);
      flyers(x,.78,.014,k<0?4:2,k<0?0:1);
      patch(x,.019,.36,3.52,1.51,black,'shade');
      for(let j=0;j<16;j++){
        const u=x+r()*2.36-1.18,v=.09+r()*.36,y=.09+r()*.19;
        beam([u,.01,v],[u,y,v],.044,j%3?paper:rust);
        if(j%3!==0)box(u,y+.035,v,.021,.06,.024,0xffbe57,'lamp');
      }
      for(let j=0;j<11;j++){
        const u=x+.74*k+r()*.59-.31,v=.16+r()*.09,y=.25+r()*.29;
        beam([x+.83*k,.027,.296],[u,y,v],.011,0x45502f,cube);
        curved(oval,u,y,v,.05,.051,.049,j%2?0x95342c:paper);
      }
    }
    for(const k of [-1,1]){
      const z=k===1?-1.5:1.5;
      place(-7.8*k,z,half*k);
      for(const [j,dx] of [-5.75,.15,5.8].entries()){
        mark(10,dx,6.7,.034,j===0?4.5:4,.76);
        if(j!==1){
          mark(8,dx-.39*(j===0?4.5:4)*k,5.94,-.088,.74,2.25);
          mark(7,dx,4.46,.251,3.26,.34);
        }
      }
      mark(9,8.77,6.38,.365,1.53,3.29);mark(9,-8.26,7.31,.376,2.36,1.57);
      mark(7,2.97,2.42,.041,1,1.76);
      flyers(-2.14,1.17,.043,3,k===1?0:1);
      mark(4,1.87,1.57,.063,.36,.47,.2);
      mark(4,2.18,1.35,.061,.31,.57,-.23);
    }
    // Reflections and broken glass on the abandoned vans.
    for(const b of arena.blocks)if(!b.outer&&b.kind==='van'){
      place(b.x,b.z,b.skin?half:0);
      mark(15,0,1.575,1.716,1.899,.696);
      mark(7,-.16,.596,2.442,1.86,.45);
      patch(0,.019,0,4.31,8.45,black,'shade');
    }
    suitcase(3.04,6.24,-.57,0x623a31);suitcase(-4.97,-2.13,.35,0x61554d);
    loosePapers(-4.08,5,9,0);loosePapers(3.58,7.41,7,1);
    footsteps(2.31,-2.51,.39,9);
    place(4.28,7.143);mark(0,-.124,.646,0,.41,.58,.06);
    mark(12,.06,.76,.007,1.52,.074,.32);mark(12,-.06,.604,.012,1.51,.073,-.21);
  }else if(pier){
    // Overflow shelter improvised from the side of a freight stack. The
    // tarps stop at the top rail and leave each yellow grip accessible.
    for(const [x,z,yaw] of [[-6.15,5,half],[5.75,.5,-half],[-15,19.36,0],[10,19.64,Math.PI],[6,-6.645,0]]){
      place(x,z,yaw);
      mark(11,.4,1.884,.033,2.89,1.59,.019);
      cable([[-1.17,2.61,-.038],[-.77,2.51,.074],[1.04,2.56,.073],[1.95,2.62,-.038]],.024,0xb5a789);
      mark(7,-2.52,1.71,.052,1.27,1.63);
      mark(2,2.53,1.38,.037,.55,.73,.072);
    }
    place(-6.15,5,half);lifering(-2.33,1.48,.16);
    flyers(.47,.69,.041,3,0);
    place(2.867,9,-half);mark(12,0,.521,.036,2.51,.083,.188);
    mark(2,-.44,.874,.036,.36,.47,.076);
    mark(4,.68,1.91,.041,.273,.429,-.43);
    // Mooring line, discarded luggage and boarding lists along the wet quay.
    place(-5.66,4.85);
    cable([[0,.088,-1.46],[.42,.07,-1.53],[.94,.066,-.91],[.53,.06,-.31],[.074,.083,-.83],[.39,.1,-1.29],[.71,.071,-.96],[.66,.064,.17],[.31,.064,1.81],[.54,.068,2.11]],.047,0x99775a);
    suitcase(-4.36,3.81,.29,0x925833);suitcase(2.47,8.01,-.54,0x644139);
    suitcase(3.32,7.21,.11,0x96846d);
    loosePapers(-3.73,3.44,7,2);loosePapers(1.72,6.53,12,2);
    footsteps(-2.35,4.51,-.22,9);
  }else{
    // A turbine repair was interrupted. The dead cable and the portable work
    // light still hang from the maintenance crane above the central aisle.
    place();
    cable([[-5.51,10.27,-12.22],[-5.14,8.13,-12.18],[-3.98,5.86,-12.26],[-3.26,4.16,-12.2],[-3.3,3.51,-12.23]],.048,black);
    cable([[-5.48,10.27,-12.41],[-4.68,7.05,-12.66],[-2.25,5.94,-12.4],[-1.29,6.77,-12.58],[-.76,10.28,-12.4]],.045,black);
    beam([-3.3,3.46,-12.23],[-3.3,3.68,-12.23],.128,ochre);
    box(-3.3,3.37,-12.23,.157,.23,.154,0xffce71,'lamp');
    patch(-3.3,3.37,-12.08,1.48,1.38,0xffc77a,'glow',true);
    // Lockout tags and bundled hoses on individual machine bases.
    for(const [x,z] of [[8.7,0],[-8.7,-17],[8.7,17]]){
      place(x,z);
      const u=-Math.sign(x);
      mark(12,u*2.48,1.86,3.386,1.87,.097,.304*u);
      mark(12,u*2.48,1.832,3.397,1.88,.094,-.28*u);
      if(u===-1)mark(3,u*2.61,1.75,3.593,.474,.67,.109);
      mark(7,u*1.36,.525,3.668,1.27,.68);
      for(let i=0;i<2;i++){
        const a=i*.125;
        cable([[2.07*u,2.14,3.27],[u*(2.09+a),1.46,3.65],[u*(2.53+a),.126,4.2],[u*(3.47+a),.075,4.79],[u*3.75,.074,4.39+a],[u*(3.99+a),.072,3.42],[u*(3.971+a),.069,1.8],[u*3.61,.24,.77+a]],.059,i?black:0x8b5629);
      }
    }
    place(8.7,0);mark(4,-1.273,.488,3.684,.344,.497,-.43);
    footsteps(4.12,5.58,1.13,9);loosePapers(-3.7,4.74,8,3);
    place(-5.19,2.56);
    // A fallen safety helmet.
    patch(.47,.019,.86,1.05,.88,black,'shade');
    curved(oval,.47,.078,.86,.153,.124,.187,ochre);
    curved(oval,.47,.033,.907,.168,.024,.238,ochre);
    box(.47,.198,.858,.041,.022,.181,ochre);
  }
}
