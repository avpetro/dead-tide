import {floorPatch,seed,PI,H,TAU} from 'tide/scenery.js';
import {grove} from 'tide/vegetation.js';
import {sconce} from 'tide/buildings.js';
const garnet=0x682519,black=0x170f0c,wood=0x592b19,bronze=0xbc8746,brass=0xf1c888,
  marble=0xe0c5a3,ivory=0xf2e7cf,amber=0xffb656,green=0x324333;
const two=[1,-1];
export function resort(ctx){
  const {a,k,furnish,light,scene,materials}=ctx;
  const plants=grove(k);
  const {box,cyl,rod,at,plane,shade,sign,ring,bulb}=k;
  const lay=(x0,x1,z0,z1,y,col,m)=>floorPatch(k,a.ramps,x0,x1,z0,z1,y,col,m);
  lay(-53,53,-53,53,.002,0xd5d1c7,'pavers');
  lay(-11.6,11.45,-18.56,22,.009,0xe3e0d9,'marble');
  lay(-2.15,2.15,-18.43,22,.018,ivory,'carpet');
  for(const v of two){
    box(2.14*v,.022,1.82,.181,.012,40.4,black,'trim');
    for(const x of [2.06,2.16])box(x*v,.034,1.82,.032,.012,40.4,brass,'brass');
  }
  box(0,12.2,0,108,.58,108,0x937356,'plaster');
  k.flush('Hotel shell',false);
  frontDesk(ctx);
  k.flush('Reception');
  ballroomCeiling(k,a,light);
  borders(k,a,light);
  k.flush('Grand gallery');
  const spans=a.bridges.map(link=>skybridge(ctx,link));
  for(const b of a.blocks.filter(b=>b.kind==='lobby')){
    if(b.detail==='column'){
      shade(b.x,.039,b.z,2.87,2.87);
      cyl(b.x,.051,b.z,.75,.1,0x554a40,'marble',16);
      cyl(b.x,5.98,b.z,.601,11.93,marble,'marble',16,.845);
      for(const y of [.15,.41,.56,3.7,3.87,7.65,8,11.55])cyl(b.x,y,b.z,.75,.165,bronze,'brass',16);
    }else if(b.detail==='screen'){
      box(b.x,b.h*.5,b.z,b.w,b.h,b.d,0xcdad8b,'wall');
      box(b.x,.591,b.z,b.w+.044,1.179,b.d+.044,0xbb9169,'wainscot');
      for(const y of [.15,1.2,4.688])box(b.x,y,b.z,b.w+.116,.146,b.d+.106,bronze,'brass');
    }else if(b.detail==='palm'){
      plants.palm(b.x,b.z,1.22);
    }else if(b.detail==='fountain'){
      fountain(k,b,light,plants);
    }else if(['trolley','gurney'].includes(b.detail)){
      cart(k,b,furnish);
    }else furnish.furniture(b);
  }
  disorder(ctx);
  k.flush('Hotel passages');
  winterGarden(k,a.hall,plants,light,a.blocks.filter(b=>b.detail==='fernBed'));
  // Warmer ballroom sconces and cooler suite lights distinguish the two
  // sides of the lobby even when the connecting galleries are out of view.
  for(const x of [-9.19,8.98])for(const z of [5,-8,17])light.lamp(x,2.5,z,7.17,x<0?0xffbb75:0xffdbb2,1.61);
  return (t,dt,mode,cam,p,state)=>{
    for(const set of spans)set(state);
  };
}

export function skybridge({scene,k,light},b,runner='carpet'){
  const {box,ring,cyl,sign,at,rod}=k;
  const first=scene.children.length;
  const w=b.w,d=b.d;
  at(b.x,3.8,b.z,0,()=>{
    box(0,-.112,0,w+.223,.224,d,wood,'wainscot');
    box(0,-.238,0,w+.278,.056,d,marble,'marble');
    box(0,.004,0,w*.68,.01,d,ivory,runner);
    for(const side of two){
      const u=side*w/2;
      box(u,-.044,0,.218,.074,d,bronze,'brass');
      box(u,-.192,0,.257,.048,d,brass,'brass');
      box(side*w*.345,.012,0,.036,.014,d,brass,'brass');
      box(u,.088,0,.146,.176,d,wood,'trim');
      box(u,.959,0,.148,.109,d,bronze,'brass');
      box(u,1.044,0,.181,.076,d,wood,'lacquer');
      for(let j=0;j<=12;j++){
        const z=d*(j/12-.5);
        cyl(u,.54,z,j%3?.027:.063,.89,bronze,'brass',7);
        if(j%3===0){
          cyl(u,1.044,z,.105,.178,bronze,'brass',8);
          cyl(u,1.151,z,.082,.044,brass,'brass',8);
        }
        if(j<12){
          const v=z+d/24;
          for(const dir of two)rod([u,.58,v+.17*dir],[u,.21,v],.014,bronze,'brass',1,4);
          ring(u,.685,v,.179,.017,brass,'brass',H,0,0,11);
        }
      }
      for(const sign of two){
        const z=sign*(d/2-.036);
        rod([u,-.79,z],[u,-.18,z-sign*.622],.072,bronze,'brass',1,6);
      }
      const angle=side*H;
      box(u,-.188,0,.284,.433,2.631,wood,'trim');
      sign(b.name.toUpperCase(),u+side*.148,-.188,0,2.521,.367,'#281e16','#dcbd80','serif',angle);
    }
    for(const j of two)cyl(0,-.273,d*.269*j,.23,.055,0xffc985,'glow');
    light.lamp(0,-.72,0,4.6,0xffb45a,1.67);
    light.lamp(0,1.8,0,4.75,0xaed7f4,.67);
  });
  k.flush('Gallery / '+b.name);
  const surface=scene.children.slice(first);
  return state=>{
    const intact=!b.ends.some(i=>state.ruins?.[i]?.down);
    for(const m of surface)m.visible=intact;
  };
}

function frontDesk({k,furnish,light}){
  const {at,box,cyl,bulb,rod,ring,sign,plane,arch,shade}=k;
  const rand=seed(2251);
  // A bowed walnut counter with a rounded stone lip, brass foot rail,
  // pigeonholes, keys, shift records, a bell and an off-hook desk phone.
  at(6.72,0,4.07,0,()=>{
    shade(0,.021,0,8.62,4.6,true);
    box(.15,.58,-.43,6.53,1.156,1.271,wood,'trim');
    for(let i=-4;i<=4;i++){
      const u=i*.741,ang=.108*i,v=.85-u*u*.074;
      at(u,0,v,ang,()=>{
        box(0,.578,-.227,.86,1.121,.742,0x8a4024,'wainscot');
        box(0,.645,.171,.66,.685,.108,0x682919,'trim');
        box(0,.645,.225,.535,.568,.035,0x813720,'trim');
        for(const j of two){
          box(.286*j,.645,.253,.017,.6,.028,bronze,'brass');
          box(0,.645+.297*j,.253,.581,.017,.028,bronze,'brass');
        }
        for(const [y,w,h,d,c,m] of [[.089,.83,.162,.43,black,'trim'],[.224,.85,.058,.41,brass,'brass'],
          [1.032,.87,.164,.438,wood,'lacquer'],[1.118,.88,.042,.49,bronze,'brass'],[1.173,.868,.086,1.685,ivory,'marble']]){
          box(0,y,d>1?-.497:.083,w,h,d,c,m);
        }
        box(.361,.586,.286,.068,.861,.044,0xaa623d,'trim');
      });
    }
    box(2.89,.581,-2.327,1.12,1.15,2.81,0x895638,'wainscot');
    box(2.88,1.157,-2.316,1.289,.157,2.925,ivory,'marble');
    for(const [x,z] of [[-2.49,.054],[2.61,-.15]])furnish.lamp(x,1.223,z,1.265);
    box(-.44,1.263,.587,2.06,.08,.331,0x4c2e1e,'trim');
    box(-.44,1.43,.556,2,.298,.065,bronze,'brass');
    sign('R E C E P T I O N',-.44,1.445,.596,1.946,.275,'#351a0d','#f0c68b','serif',0,true);
    cyl(-1.77,1.251,.5,.146,.06,wood,'trim',16);
    bulb(-1.77,1.279,.5,.124,.114,.124,brass,'brass');
    cyl(-1.77,1.409,.5,.03,.071,brass,'brass');
    cyl(-1.77,1.445,.5,.058,.021,brass,'brass');
    box(1.2,1.301,.176,.469,.122,.327,black,'lacquer',-.226);
    box(1.165,1.422,.176,.406,.139,.275,black,'lacquer',-.226,-.31);
    cyl(1.222,1.468,.204,.121,.056,bronze,'brass',12,1,-.226,-.31);
    for(const i of two)cyl(.87+i*.189,1.341,.577,.097,.204,black,'lacquer',10,1,0,.2);
    box(.87,1.397,.562,.406,.071,.134,black,'lacquer');
    for(let j=0;j<4;j++)furnish.page(.09+rand()*.7,1.23+.008*j,-.179+rand()*.45,rand()*.5,.235);
    for(let j=0;j<4;j++)furnish.page(-1.17+rand()*.39,1.236+.008*j,.01,rand()*.7,.239,0xc7b37a);
  });
  at(6.21,0,-1.15,0,()=>{
    box(0,1.81,0,6.95,3.62,.74,0x351c13,'trim');
    box(0,2.201,.379,6.522,2.261,.103,0x251410,'trim');
    for(let j=0;j<=17;j++){
      const x=(j-8.5)*.356;
      box(x,2.167,.575,.037,2.277,.31,0x9a5935,'trim');
      if(j===17)continue;
      for(let i=0;i<5;i++)if(rand()>.62){
        const y=1.34+i*.424;
        cyl(x+.184,y,.489,.032,.112,brass,'brass',7);
        box(x+.184,y-.089,.525,.087,.126,.031,0xe6c590,'trim',0,0,rand()*.378);
      }
    }
    for(let j=0;j<=5;j++)box(0,1.124+j*.42,.553,6.12,.053,.399,0x855637,'trim');
    for(const u of two){
      box(u*3.23,1.823,.586,.263,3.649,.356,0x814629,'trim');
      for(const y of [.122,1.026,3.357])box(u*3.23,y,.669,.411,.159,.429,bronze,'brass');
    }
    box(0,3.611,.13,7.31,.252,1.214,0x442519,'trim');
    box(0,3.739,.13,7.42,.067,1.247,bronze,'brass');
    box(0,3.429,.76,3.58,.475,.164,0x3b2116,'trim');
    sign('T H E   V E S P E R',0,3.429,.853,3.471,.423,'#301c0f','#f1cf8d','serif',0,true);
    for(const sign of two)sconce(k,light,3.23*sign,2.429,.756,true,.972);
    light.lamp(.33,2.96,1.159,5.41,0xff965b,1.426);
    clock(k,0,4.409,.134,.794);
  });
  furnish.bags(4.061,0,5.933,1.12,.639,.635,0x865239);
  furnish.bags(4.103,.653,5.922,.857,.382,.527,0x45483c);
  shade(4,.034,5.96,2.41,1.955);
}

export function clock(k,x,y,z,r){
  const {at,box,cyl,ring,rod}=k;
  at(x,y,z,0,()=>{
    cyl(0,0,0,r,.35,wood,'trim',36,1,0,H);
    cyl(0,0,.186,r*.88,.076,0xc6ab74,'ink',40,1,0,H);
    ring(0,0,.237,r*.93,r*.073,brass,'brass',0,0,0,36);
    for(let i=0;i<60;i++){
      const a=TAU*i/60;
      box(Math.sin(a)*r*.71,Math.cos(a)*r*.71,.229,r*(i%5?.012:.042),r*(i%5?.061:.191),.016,black,'paint',0,0,-a);
    }
    for(const a of [1.797,1.209]){
      const q=a>1.5?.67:.53;
      rod([0,0,.265],[r*q*Math.sin(a),r*q*Math.cos(a),.267],.029,black,'trim',1,6);
    }
    cyl(0,0,.281,.066,.04,bronze,'brass',12,1,0,H);
  });
}

export function chandelier(k,light,x,y,z,scale=1,lit=true){
  const {at,box,cyl,bulb,rod,ring,plane}=k;
  at(x,y,z,0,()=>{
    const s=scale;
    const stem=11.86-y;
    cyl(0,stem*.5,0,.043*s,stem,bronze,'brass',8);
    for(let j=0;j<6;j++)cyl(0,(j*.235-.65)*s,0,(j%2?.184:.333)*s,.17*s,bronze,'brass',14,j%2?1.24:.53);
    cyl(0,stem,0,.524*s,.193*s,brass,'brass',18,.64);
    bulb(0,-.766*s,0,.21*s,.33*s,.21*s,bronze,'brass');
    for(let band=0;band<2;band++){
      const r=(band?1.01:1.78)*s,v=(band?.59:-.17)*s,total=band?8:14;
      ring(0,v,0,r,.062*s,brass,'brass',0,H,0,32);
      ring(0,v-.16*s,0,r*.987,.018*s,bronze,'brass',0,H,0,32);
      for(let i=0;i<total;i++){
        const angle=i*TAU/total,dx=Math.cos(angle),dz=Math.sin(angle);
        const arc=(rad,t)=>[rad*r*dx,v+t*s,rad*r*dz];
        if(i%2===0){
          rod([0,v-.45*s,0],arc(.71,-.53),.039*s,bronze,'brass');
          rod(arc(.71,-.53),arc(1,0),.047*s,brass,'brass');
          rod(arc(1,.05),[0,2.151*s,0],.015*s,bronze,'brass');
        }
        const c=lit&&i!==3;
        cyl(...arc(1,.104),.131*s,.149*s,bronze,'brass',7,.63);
        cyl(...arc(1,.294),.056*s,.311*s,ivory,'paint',7);
        bulb(...arc(1,.483),.068*s,.13*s,.067*s,c?0xffd080:0x735030,c?'glow':'trim',0,0,0,7);
        rod(arc(1,-.08),arc(1,-.332),.016*s,brass,'trim',1,4);
        bulb(...arc(1,-.427),.046*s,.119*s,.042*s,0xf0c995,'brass',0,0,0,6);
        if(c)for(const v of [0,H])plane(...arc(1,.483),.88*s,.912*s,0xc27025,'mist',v);
      }
    }
    // The same baked light reaches the floor, runner, furniture and actors.
    if(lit)light.lamp(0,-.29*s,0,s*11.4,0xffc483,4.032);
  });
}

function ballroomCeiling(k,a,light){
  const {box,cyl,ring,plane,rod,at,sign}=k;
  // A coffered roof meets the raised skylights above the long axis.
  for(let u=-5;u<=5;u++){
    const x=9.36*u;
    for(const j of two){
      box(x,11.631,j*28.4,.622,.593,50.92,0x6f4724,'trim');
      box(j*28.41,11.631,x,50.92,.593,.622,0x6f4724,'trim');
      box(x,11.324,j*28.4,.25,.052,50.92,bronze,'brass');
      box(j*28.41,11.324,x,50.92,.052,.25,bronze,'brass');
    }
  }
  for(const x of [-1,1]){
    const u=4.43*x;
    plane(u,11.27,0,3.671,31.14,0xd8f4ff,'skylight',0,H,0,[.131*x,0,1.12,5.67]);
    for(let i=-8;i<=8;i++){
      box(u,11.149,i*1.946,3.738,.212,.079,black,'trim');
      if(i%4===0)light.lamp(u,10.33,i*1.946,7.38,0x83ccfc,1.37);
    }
    for(const j of [-1,0,1])box(u+j*1.85,11.176,0,.134,.204,31.24,bronze,'brass');
  }
  for(const v of [-1,1]){
    // Gilded structural beams join the galleries across the atrium.
    box(v*9.225,8.299,0,.822,.888,36.43,wood,'trim');
    for(const y of [7.875,8.4,8.74])box(v*9.225,y,0,.951,.088,36.43,bronze,'brass');
    for(const z of [-14.22,17.67]){
      box(0,8.32,z,19.4,.69,.821,0x65452f,'trim');
      box(0,7.971,z,19.44,.088,.88,bronze,'brass');
    }
  }
  // Enamel destination boards hang from the crossbeams, above both
  // storeys' sightlines. Each face reads in the direction of travel.
  for(const [z,north,south] of [
    [-14.22,['↑ CLOCK GALLERY','WINTER GARDEN ↗'],['← EAST SUITES','GOLD BALLROOM →']],
    [17.67,['← GOLD BALLROOM','EAST SUITES →'],['← BAGGAGE HALL','PALM LOUNGE →']]
  ]){
    for(const v of two)rod([v*2.4,6.31,z],[v*2.4,7.96,z],.027,bronze,'brass');
    box(0,6,z,5.68,.65,.113,bronze,'brass');
    for(const v of two)at(0,6,z,v===1?0:PI,()=>{
      const labels=v===1?north:south;
      for(const side of two)sign(labels[side===1?1:0],1.407*side,0,.062,2.76,.558,'#142b29','#e6d3a8','serif');
    });
  }
  for(const [x,z,y,s,on] of [[0,-2.977,5.98,1.152,true],[0,17.67,7.36,.901,false],
    [0,33.77,5.87,1.31,true],[-23.53,12.37,5.38,.862,true],[30.461,18.907,6.14,.83,true]]){
    chandelier(k,light,x,y,z,s,on);
  }
  // A transom over the large north gallery. Cast-iron ribs, coloured glass
  // and cool ambient light tell the far side of the lobby from reception.
  for(let j=-6;j<=6;j++){
    const y=8.06+Math.sqrt(1-(j/7)**2)*3.222;
    plane(1.32*j,8.14+(y-8)*.5,-18.57,1.27,y-8,0xccdfef,'rain',0,0,0,[.38*j,0,.38,(y-8)*.19]);
    box(1.32*j-.624,8.14+(y-8)*.5,-18.54,.082,y-8,.091,black,'trim');
  }
  box(0,9.27,-18.482,17.89,.135,.14,black,'trim');
  light.lamp(.16,8.39,-18.38,10.27,0x78b7ec,2.87);
  // Perimeter passages get lower ceilings, closed above each exit.
  for(let i=0;i<4;i++)at(0,0,0,i*H,()=>{
    box(0,5.387,-49.232,103,1,6.312,0xbfa685,'plaster');
    box(0,4.64,-46.22,103,.531,.713,wood,'trim');
    box(0,4.341,-46.11,103,.124,.87,bronze,'brass');
    for(const x of [-39,-14,13,36]){
      box(x,4.726,-48.71,2.287,.136,.57,0x896e4d,'trim');
      box(x,4.635,-48.71,2.118,.06,.441,0xe6c597,'glow');
      light.lamp(x,4.197,-48.71,9.16,0xf7bb7d,3.23);
    }
  });
}

function borders(k,a,light){
  const rnd=seed(70139),{box,plane,cyl,arch,at,sign,shade}=k;
  for(let i=0;i<4;i++)at(0,0,0,i*H,()=>{
    const q=i%2?24:26;
    let start=-52.54;
    for(const gate of [-q,0,q,54.58]){
      const end=gate-2.03,w=end-start,x=(start+end)*.5;
      box(x,6.02,-52.41,w,12,.514,0xc4a485,'wall');
      box(x,.644,-52.092,w,1.257,.164,0x9f6147,'wainscot');
      for(const y of [.163,1.327,4.51])box(x,y,-52.004,w,.124,.241,bronze,'brass');
      const n=Math.max(1,Math.floor(w/5));
      for(let j=0;j<n;j++){
        const u=start+(j+.5)*w/n;
        // Rain-blue windows, black frames and deep pleated curtains.
        box(u,2.63,-52.102,2.749,2.77,.162,black,'trim');
        plane(u,2.62,-51.971,2.5,2.51,0xc4d9eb,'rain',0,0,0,[rnd(),0,.81,.942]);
        for(const v of [-.613,0,.613])box(u+v,2.607,-51.949,.044,2.497,.072,black,'trim');
        for(const v of [-.576,.576])box(u,2.607+v,-51.949,2.56,.057,.073,black,'trim');
        box(u,1.32,-51.938,2.969,.121,.476,marble,'marble');
        cyl(u,4.18,-51.84,.032,3.9,brass,'brass',8,1,0,0,H);
        for(const v of two)for(let m=0;m<5;m++)cyl(u+v*(1.227+m*.126),2.254,-51.862,.132,3.791,m%2?0x55251f:0x742519,'paint',7,.69);
        if(j%2===0)light.lamp(u,2.79,-51.436,7.1,0x8dbbe9,2.143);
      }
      for(let j=0;j<=n;j++){
        const u=start+j*w/n;
        box(u,2.415,-51.903,.254,4.81,.297,wood,'trim');
        if(j>0&&j<n)sconce(k,light,u,2.452,-51.746,j%3===1);
      }
      start=gate+2.03;
    }
    for(const x of [-q,0,q])box(x,7.963,-52.428,4.094,8.446,.718,wood,'trim');
  });
}

function fountain(k,b,light,plants){
  const {at,cyl,ring,rod,box,shade,plane}=k;
  at(b.x,0,b.z,0,()=>{
    shade(0,.044,0,6.23,5.6,true);
    box(0,.29,0,4.82,.521,3.37,marble,'marble');
    for(const j of two){
      box(j*2.28,.703,0,.29,.611,3.36,marble,'marble');
      box(0,.703,1.56*j,4.671,.611,.244,marble,'marble');
      box(0,.99,1.56*j,4.938,.088,.319,bronze,'brass');
      box(j*2.28,.99,0,.371,.088,3.374,bronze,'brass');
    }
    box(0,.82,0,4.311,.063,3.02,0x1c3c3e,'lacquer');
    for(const j of two)plants.palm(j*1.62,0,.846,false,.613);
    cyl(0,1.657,0,.411,1.782,wood,'brass',16,.53);
    for(const [y,r] of [[1.19,1.171],[2.086,.716],[2.756,.367]]){
      cyl(0,y,0,r*.606,.319,bronze,'brass',20,1.62);
      cyl(0,y+.157,0,r,.085,marble,'marble',20);
      ring(0,y+.189,0,r,.054,brass,'brass',0,H);
    }
    light.lamp(0,1.393,.947,5.04,0x77abbd,1.55);
  });
}

function winterGarden(k,h,plants,light,beds){
  const {at,cyl,box,ring,rod,plane,shade,arch,sign,bulb}=k;
  for(const b of h.pieces){
    box(b.x,.602,b.z,b.w,1.204,b.d,marble,'marble');
    box(b.x,1.233,b.z,b.w+.093,.127,b.d+.093,bronze,'brass');
    const vertical=b.w<b.d;
    at(b.x,0,b.z,vertical?H:0,()=>{
      const n=Math.round(Math.max(b.w,b.d)/1.35),step=Math.max(b.w,b.d)/n;
      for(let i=0;i<=n;i++)cyl((i-n*.5)*step,3.341,0,.083,4.237,green,'trim',7);
      for(const y of [3.632,5.389])box(0,y,0,n*step,.154,.171,green,'trim');
      plane(0,3.341,0,n*step,4.169,0x608891,'glass');
    });
  }
  const r=seed(7891);
  for(const b of beds)at(b.x,0,b.z,0,()=>{
    const j=Math.sign(h.z-b.z);
    shade(.03,.04,.02,b.w+1.38,b.d+1.12,true);
    box(0,.384,0,b.w-.16,.788,b.d-.16,0x729385,'marble');
    box(0,.819,0,b.w,.149,b.d,0x928265,'brass');
    box(0,.903,0,b.w-.16,.037,b.d-.182,0x1d100a,'paint');
    for(const v of two){
      box(0,.228,.61*v,b.w-.24,.038,.05,brass,'brass');
      for(let i=-3;i<=3;i++)box(.371*i,.507,.619*v,.019,.316,.041,bronze,'brass');
    }
    for(let i=0;i<31;i++){
      const x=(r()-.5)*2.391,z=(r()-.5)*.85;
      const size=.46+r()*.73,angle=r()*TAU;
      plane(x,.99+size*.177,z,.437*size,1.09*size,i%4?0x7ad383:0xd9b862,'frond',angle,r()*1.78-.41,r()*.55-.26,
        [[.046,.141,.22,.793],[.264,.15,.218,.855],[.457,0,.225,.69]][i%3]);
    }
    for(let i=0;i<5;i++){
      const x=r()*2.3-1.18,z=r()*.61-.33,y=1.3+r()*.421;
      rod([x+.071,.76,z-.093],[x,y,z],.011,green,'paint',1,4);
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        bulb(x+Math.sin(a)*.052,y+.017,z+Math.cos(a)*.052,.042,.029,.068,
          b.x<h.x?0xe0ae61:0xc06446,'paint',a,-.58,0,5);
      }
      bulb(x,y+.042,z,.052,.05,.046,0xc58d28,'paint',0,0,0,6);
    }
    box(0,.609,.65*j,.84,.269,.049,0x432f26,'trim');
    sign(b.x<h.x?'MARIGOLD':'BEGONIA',0,.611,.679*j,.77,.216,'#242119','#c4ad77','serif',j===1?0:PI,false);
    light.lamp(0,1.611,.42*j,4.38,0x9af8c0,.69);
  });
  at(h.x,0,h.z,0,()=>{
    plane(0,.021,0,h.w,h.d,0xccceab,'marble',0,-H);
    // The glasshouse once hosted dances. Its suspended celestial globe
    // and the medallion are aligned with the four paths across the floor.
    cyl(0,.029,0,2.56,.011,0x365353,'marble',52);
    for(let i=0;i<32;i++)at(0,0,0,i*TAU/32,()=>{
      const major=i%4===0;
      box(0,.043,2.49,.04,.012,major?.414:.187,bronze,'brass');
      if(major){
        box(0,.038,1.41,.072,.013,1.833,0xd5a24f,'brass');
        box(0,.041,1.959,.28,.011,.284,bronze,'brass',.785);
        box(0,.044,1.961,.186,.013,.186,green,'trim',.785);
      }
    });
    for(const a of [0,.462,-.462]){
      ring(0,5.294,0,1.433,.047,brass,'brass',H+a,a*.9,0,48);
      ring(0,5.294,0,1.347,.018,bronze,'brass',a,H+a*.52,0,48);
    }
    rod([0,8.044,0],[0,3.722,0],.046,bronze,'brass');
    for(const y of [3.81,5.29,6.741])bulb(0,y,0,.157,.24,.157,brass,'brass');
    bulb(0,5.292,0,.624,.624,.624,0xffbd72,'glow',0,0,0,24);
    for(let i=0;i<18;i++){
      const a=i*TAU/18;
      rod([0,5.874,0],[1.32*Math.cos(a),5.294,1.32*Math.sin(a)],.016,bronze,'brass',1,5);
      if(i%3===0)bulb(1.35*Math.cos(a),5.294,1.35*Math.sin(a),.105,.105,.105,bronze,'trim');
    }
    for(const a of [0,H])plane(0,5.295,0,4.82,4.82,0xd58c41,'mist',a);
    light.lamp(0,4.916,0,9.515,0xffbb76,4.12);
    for(let i=0;i<67;i++){
      const a=r()*TAU,d=2.98+r()*4.09,x=Math.sin(a)*d,z=Math.cos(a)*d;
      const size=.15+r()*.169;
      plane(x,.062+.01*r(),z,.43*size,size,i%3?0xab8f53:0x776937,'frond',r()*PI,-H,0,[.046,.141,.22,.793]);
    }
    for(let i=0;i<13;i++)k.mark(5,(i%2?.103:-.103)+Math.sin(i*.43)*.273,.066,-9.511+i*.578,.224,.353,r()*.29-.154,true,0x925438);
    for(const j of two){
      box(0,6.811,j*h.d*.49,h.w,.08,.124,bronze,'brass');
      for(let i=-2;i<=2;i++){
        const v=i*4.64;
        rod([7.887*j,5.363,v],[0,7.966,v],.081,green,'trim',1,6);
        rod([7.887*j,5.363,v],[0,5.363,v],.057,green,'trim',1,5);
        for(let l=1;l<=6;l++){
          if(i===0&&l>4)continue;
          rod([(8-l)*j,5.38,v],[(7-l)*j,5.461+l*.348,v],.033,bronze,'brass',1,5);
        }
      }
      plane(j*h.w*.25,6.795,0,h.w*.526,h.d,0xb2c8ce,'skylight',j*H,H+.312,j*H,[0,0,2.17,4.21]);
      for(let i=-6;i<=6;i++)box(j*h.w*.25,6.738,i*h.d/12,h.w*.525,.124,.112,green,'trim',0,0,-.312*j);
      for(const v of two){
        plants.palm(j*6.82,v*7.91,1.36);
        for(let i=0;i<20;i++){
          const x=j*(4.56+r()*3.81),z=v*9.671,span=r()*1.78+.72;
          const end=[x+.211*r(),5.433-span,z+r()*.36];
          rod([x,5.421,z],end,.016,0x395434,'paint',.55,4);
          for(let l=0;l<3;l++)plane(x,5.16-span*(l/3),z+.16,.497,.956,0x8cb769,'frond',j*r()*PI,.33,PI+.97*r(),[.264,.15,.218,.855]);
        }
        plants.palm(j*5.23,v*9.18,.89);
        light.lamp(j*6.54,2.27,v*7.18,9.042,0x75b4bf,3.05);
      }
    }
    for(const r of [2.31,2.65,2.74,4.17])ring(0,.037,0,r,.027,bronze,'brass',0,H,0,44);
    light.lamp(0,5.3,0,10.97,0x9bcdf0,3.11);
  });
  for(const q of h.doors)at(q.x,0,q.z,Math.atan2(q.dx,q.dz),()=>{
    arch(0,2.271,0,q.width*.5,.114,green,'trim',0,PI,18);
    box(0,4.491,.248,4.37,.53,.184,green,'trim');
    sign('WINTER GARDEN',0,4.504,.361,4.37,.501,'#173127','#d4ad69','serif');
  });
}

function cart(k,b,furnish){
  const {at,box,rod,arch,ring,cyl,mark,shade,bulb}=k,medical=b.detail==='gurney',steel=0x96a19e;
  at(b.x,0,b.z,b.w>b.d?0:H,()=>{
    shade(0,.049,0,3.11,1.705,true);
    const rail=medical?steel:brass;
    for(const x of [-.86,.86])for(const z of [-.389,.389]){
      ring(x,.121,z,.103,.04,black,'trim',.23,0,0,9);
      cyl(x,.23,z,.036,.22,rail,'trim',7);
    }
    box(0,.353,0,2.28,.103,.971,rail,'trim');
    if(medical){
      for(const v of two){
        for(const s of two)rod([.82*v,.387,.361*s],[-.82*v,.869,.361*s],.034,steel,'trim');
        cyl(0,1.049,.466*v,.023,1.7,steel,'trim',8,1,0,0,H);
      }
      box(0,.891,0,2.21,.103,1.029,steel,'trim');
      box(0,1.02,0,2.18,.19,1.004,0xacb4a2,'plaster');
      bulb(-.758,1.197,0,.301,.129,.39,0xe1dfd0,'plaster');
      mark(6,.164,1.123,0,.98,.678,.1,true);
      mark(6,-.11,.049,.75,1.33,1.53,.1,true);
      rod([.919,.439,-.409],[.919,2.1,-.409],.021,steel);
      rod([.934,2.1,-.409],[.642,2.1,-.409],.016,steel);
      box(.691,1.857,-.409,.159,.379,.079,0xa8aa94,'trim');
    }else{
      box(0,.416,0,2.14,.06,.95,0x7c201b,'paint');
      for(const v of two){
        for(const j of two)cyl(j*.899,1.077,.363*v,.043,1.322,bronze,'brass');
        arch(0,1.723,.363*v,.9,.041,bronze,'brass',0,PI,12);
      }
      rod([0,2.632,-.502],[0,2.632,.502],.049,brass);
      bulb(0,2.688,0,.123,.131,.123,brass,'brass');
      furnish.bags(-.5,.467,0,.72,.699,.643,0x5a4a36);
      furnish.bags(.42,.467,-.04,.856,.466,.627,0x433422);
      furnish.bags(.288,.986,0,.792,.536,.576,0x822d1a);
    }
  });
}

function disorder({k,light,furnish,a}){
  const {box,at,plane,shade,mark,sign,cyl,bulb}=k;
  const r=seed(5805);
  // From the front desk across the carpet to the lifts. Secondary streaks
  // lead to the ward rather than repeating the same scatter in every room.
  for(const [x,z,angle,n] of [[4.41,6.7,1.892,14],[-2.91,6.51,.554,11],
    [-5.77,-9.18,1.36,16],[-16.7,-21.39,.42,11],[8,19.84,-1.52,16],
    [16.4,-15.9,.1,8],[2.1,-3,-.235,12],[-42,10.7,1.63,8]]){
    at(x,0,z,angle,()=>{
      for(let i=0;i<n;i++){
        mark(5,(i%2?.113:-.113)+.032*i,.047,-i*.534,.259,.429,r()*.235-.12,true,0xc2795e);
        if(r()>.62)mark(6,r()-.5,.051,-i*.534,.261+r()*.469,.391+r()*.45,r(),true);
      }
      mark(6,0,.051,.14,1.652,1.356,r()*.51,true);
      shade(.18,.043,0,1.846,1.482);
    });
  }
  for(const [x,z,count] of [[3.21,6.48,34],[-3.768,4.46,23],[6.32,-3.42,10],[-5.31,-12.14,18],
    [1.1,-16.9,16],[-17.8,9.33,16],[2.81,18.45,14],[-44.46,5.66,14],[-15.82,-26,17],[17.9,17.54,12]]){
    for(let j=0;j<count;j++){
      const u=x+(r()+r()-1)*3.78,v=z+(r()+r()-1)*3.29;
      if(a.ramps.some(t=>u>t.x0-.34&&u<t.x1+.34&&v>t.z0-.34&&v<t.z1+.34))continue;
      if(r()>.45)furnish.page(u,.046+r()*.021,v,r()*PI,.198+r()*.151,0xd7c8a2);
      else mark(0,u,.053+r()*.018,v,.285,.369,r()*PI,true,0xd5bf9e);
    }
    for(let j=0;j<22;j++){
      const u=x+(r()+r()-1)*2.29,v=z+(r()+r()-1)*2.8;
      box(u,.059,v,r()*.149+.03,.048,r()*.083+.02,r()>.58?0x756246:0xe1d6bd,'cement',r()*PI);
    }
  }
  for(const x of [-1,1]){
    mark(4,6.72+2.72*x,1.228,4.382,.22,.33,-x*.3,true);
  }
  // Emergency handwriting left on the rear of the key cabinet.
  at(6.21,0,-1.544,PI,()=>{
    for(const j of [-1,1])box(2.741*j,1.92,0,.136,3.444,.067,bronze,'brass');
    box(0,2.158,0,4.834,.901,.074,0x402a22,'trim');
    sign('DO NOT CALL 214',0,2.153,.041,4.686,.793,'#43241b','#cb8663','Cond',0,false,false);
    mark(4,1.66,1.304,.11,.327,.521,.17);
    mark(7,-.56,1.156,.05,3.31,1.226,.02);
  });
  // An overturned chair beside the dispatch desk and a trail of luggage.
  at(-5.615,.008,6.34,-.886,()=>{
    box(0,.369,.17,.741,.746,.131,wood,'trim',0,.074);
    box(0,.112,-.395,.72,.112,1.129,0x7c3b28,'leather');
    for(const v of two)for(const j of two)box(v*.32,.372+j*.274,.476,.061,.06,.641,bronze,'trim',0,.054*j);
    shade(0,.046,0,1.76,2.31);
  });
  for(const [x,z] of [[-6.667,4.439],[4.733,-2.226]]){
    at(x,0,z,r()*.5,()=>{
      furnish.bags(0,.019,0,1.176,.518,.718,0x664834);
      shade(0,.045,0,2.43,1.92);
    });
  }
  // Decorative wainscot returns and soffits frame the smaller side loops.
  for(const [x,z,w,d] of [[-22.7,12.93,20.3,10.97],[35,-2.62,7.8,32.1],[-39.26,.7,13.86,32.2],
    [-14.21,-27.58,6.83,19.5],[1.952,35.3,23.4,20.9]]){
    // Suspended coffers hang high enough to leave balcony sightlines
    // open. Their pendant lamps hang lower on threaded brass rods.
    box(x,10.826,z,w,.472,d,0xb69f87,'plaster');
    for(const i of two)for(const j of two)cyl(x+i*w*.422,11.35,z+j*d*.421,.063,1.14,bronze,'brass',8);
    for(const v of two){
      box(x+v*w*.5,10.585,z,.27,.263,d,wood,'trim');
      box(x,10.585,z+v*d*.5,w,.263,.27,wood,'trim');
    }
    for(let j=-1;j<=1;j++){
      const u=x+(w>d?j*w*.355:0),v=z+(w>d?0:j*d*.364);
      cyl(u,8.285,v,.043,4.22,bronze,'brass',8);
      cyl(u,6.247,v,.436,.266,bronze,'brass',12);
      cyl(u,6.094,v,.361,.084,j===0?0x7a6d55:amber,j===0?'trim':'glow',12);
      if(j!==0)light.lamp(u,5.889,v,10.824,0xffab55,3.493);
    }
  }
}
