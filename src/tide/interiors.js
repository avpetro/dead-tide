// Furniture is anchored to simulation footprints. Detail pieces intentionally
// stay within the furniture silhouette so the player can skirt its corners.
import {H,PI,TAU,seed} from 'tide/scenery.js';
const old=0x39261c,wood=0x775038,honey=0xb27c4b,brass=0xd4a565,
  pale=0xe6dfc9,ivory=0xf6eed5,cloth=0x8d9283,ink=0x1a1e1e;
export function interior(k,light,hotel){
  const {at,box,cyl,bulb,plane,rod,ring,shade,sign}=k;
  const rnd=seed(hotel?8471:8327);
  function lamp(x,y,z,scale=1,on=true){
    const u=scale;
    cyl(x,y+.04*u,z,.185*u,.074*u,brass,'brass',16,.82);
    cyl(x,y+.126*u,z,.106*u,.106*u,brass,'brass',12,.41);
    cyl(x,y+.34*u,z,.035*u,.45*u,brass,'brass');
    bulb(x,y+.265*u,z,.085*u,.159*u,.085*u,wood,'lacquer');
    cyl(x,y+.611*u,z,.278*u,.295*u,on?0xffdfa2:0xffefcc,on?'glow':'paint',16,.62);
    for(const j of [-1,1])cyl(x,y+(.61+.15*j)*u,z,(j>0?.177:.279)*u,.02*u,brass,'brass',16);
    if(on){
      plane(x,y+.61*u,z+.12*u,2.15*u,1.73*u,0xd58638,'mist');
      light.lamp(x,y+.62*u,z,5.78*u,0xffac58,3.04);
      plane(x,y+.006,z,2.18*u,2.14*u,0xffa85d,'shine',0,-H);
    }
  }
  function casework(x,y,z,w,d,h=1.14,paint=wood){
    box(x,y+h*.49,z,w,h*.94,d,paint,'paint');
    for(const j of [-1,1])box(x,y+h*(j>0?.97:.064),z,w+.04,h*.068,d+.05,old,'trim');
    const n=Math.max(1,Math.round(w/.88));
    for(let i=0;i<n;i++){
      const u=x+w*((i+.5)/n-.5);
      box(u,y+h*.48,z+d*.5,w/n-.04,h*.76,.045,paint===wood?honey:paint,'trim');
      box(u,y+h*.48,z+d*.5+.025,w/n-.146,h*.631,.023,paint,'paint');
      box(u,y+h*.74,z+d*.5+.075,.16,.032,.036,brass,'brass');
    }
  }
  function bags(x,y,z,w,h,d,c){
    box(x,y+h*.5,z,w,h,d,c,'leather');
    for(const j of [-1,1]){
      box(x+j*w*.31,y+h*.5,z,.041,h+.01,d+.017,old,'trim');
      box(x+j*w*.31,y+h*.52,z+d*.51,.074,.056,.025,brass,'brass');
      box(x+j*w*.14,y+h+.032,z,.033,.078,.037,old,'trim');
    }
    box(x,y+h+.07,z,w*.31,.033,.044,wood,'trim');
    box(x,y+.5*h,z+d*.503,w,.014,.017,honey,'trim');
    box(x+.076,y+.62*h,z+d*.513,.123,.075,.012,ivory,'paint',0,0,.3);
  }
  function page(x,y,z,angle=0,size=.28,c=ivory){
    box(x,y,z,size,.007,size*1.33,c,'paint',angle);
    for(let j=0;j<4;j++){
      const d=(j-1.86)*size*.16;
      box(x+d*Math.sin(angle),y+.004,z+d*Math.cos(angle),size*(j?.68:.4),.005,size*.05,cloth,'paint',angle);
    }
  }
  function chair(x,z,a,c){
    at(x,0,z,a,()=>{
      box(0,.468,0,.51,.133,.47,c,'leather');
      box(0,.809,-.223,.49,.63,.076,c,'leather',0,-.09);
      for(const dx of [-.21,.21]){
        rod([dx,.026,.18],[dx,.46,.185],.023,old);
        rod([dx,.026,-.19],[dx,1.14,-.265],.026,wood);
      }
      box(0,1.123,-.25,.49,.055,.052,honey,'trim');
    });
  }
  function piano(w,d){
    box(0,.79,-.13*d,w,1.28,d*.65,0x221b19,'lacquer');
    box(0,1.445,-.13*d,w+.072,.068,d*.69,0x271e1c,'lacquer');
    box(0,.735,.21*d,w,.185,.42*d,old,'lacquer');
    box(0,.965,.187*d,w-.22,.156,.07,0x171313,'lacquer');
    box(0,1.118,.203*d,w*.92,.02,.01,brass,'brass');
    for(const j of [-1,1]){
      box(j*(w*.5-.095),.5,.26*d,.134,.95,.175,old,'lacquer');
      cyl(j*.166,.076,.28*d,.05,.29,brass,'brass',8,1,0,H);
    }
    box(0,.84,d*.34,w*.855,.056,d*.27,ivory,'paint');
    for(let i=0;i<42;i++){
      const x=(i/42-.5)*w*.855;
      box(x,.86,d*.34,.006,.019,d*.27,old,'paint');
      if(![0,3].includes(i%7))box(x,.887,.29*d,.034,.047,d*.163,ink,'lacquer');
    }
    for(const i of [-1,1])box(i*.17,1.1,d*.245,.343,.4,.014,pale,'paint',0,-.179,i*.021);
    lamp(-w*.32,1.48,0,.88,true);
  }
  function furniture(b){
    const {x,z,w,d,bottom:y=0,detail,dir=0}=b;
    const long=Math.max(w,d),short=Math.min(w,d);
    const vertical=detail==='bed'||detail==='cot'?w>d:d>w;
    const angle=(vertical?H:0)+dir*H;
    shade(x,y+.045,z,w*1.56+.41,d*1.54+.38,true);
    at(x,y,z,angle,()=>{
      switch(detail){
      case 'sofa':{
        const color=hotel?0x964a36:0x526662;
        box(0,.316,0,long,.43,short*.93,old,'leather');
        box(0,.71,-short*.38,long,.786,.25,color,'leather',0,-.12);
        const n=Math.round(long/1.04);
        for(let j=0;j<n;j++){
          const u=((j+.5)/n-.5)*(long-.41);
          box(u,.538,.062,(long-.41)/n-.023,.232,short*.72,color,'leather');
          box(u,.877,-short*.257,(long-.41)/n-.021,.524,.22,color,'leather',0,-.16);
          bulb(u,.897,-.166,.027,.027,.022,old,'paint',0,0,0,6);
        }
        for(const j of [-1,1]){
          box(j*(long*.5-.106),.604,0,.222,.544,short,wood,'trim');
          box(j*(long*.5-.106),.899,.022,.262,.083,short+.02,honey,'trim');
        }
        box(-long*.262,.787,.056,.532,.535,.171,0xbb9e6e,'paint',.054,-.41,.32);
        break;
      }
      case 'bed':case 'cot':{
        // Reserve one side of the existing bed footprint for a nightstand.
        // Rotating the room rotates the light and the blanket with the bed.
        const sick=detail==='cot',side=b.house%2?-1:1;
        const base=sick?.63:.52,width=sick?short:short-.68;
        const blanket=sick?0x768577:hotel?0x815049:[0x53616a,0x656b4c,0x78624f][b.house%3];
        const center=(short-width)*.5*side;
        at(center,0,0,0,()=>{
          const head=-long*.5;
          box(0,.317,0,width,.41,long-.115,old,sick?'trim':'wood');
          box(0,base,0,width+.012,.288,long-.096,ivory,'plaster');
          box(0,.703,head+.057,width+.059,1.21,.106,sick?cloth:wood,'trim');
          box(0,.969,head+.132,width-.088,.565,.059,sick?0xb7beb6:0x946347,'leather');
          if(!sick){
            box(0,1.306,head+.061,width+.071,.049,.125,old,'trim');
            for(let i=-2;i<=2;i++)bulb(.241*i,1.087,head+.163,.022,.022,.011,brass,'brass',0,0,0,6);
          }
          box(0,base+.173,long*.132,width+.071,.112,long*.673,blanket,'plaster');
          box(0,base+.232,-long*.168,width+.053,.058,.235,pale,'paint',-.022);
          // Unmade quilt, double hem and a folded wool throw.
          for(let i=-2;i<=2;i++){
            const u=width*i*.175;
            bulb(u,base+.212,.189,.029,.026,.541,blanket,'plaster',i*.028,0,0,6);
          }
          box(0,base+.251,long*.343,width+.062,.044,.416,cloth,'plaster',.011);
          for(const j of [-1,1]){
            box(0,base+.276,long*.343+j*.168,width+.056,.008,.024,ivory,'paint',.011);
            bulb(j*width*.229,base+.229,-long*.313,width*.216,.123,.307,pale,'plaster',j*.069,0,.042,10);
            box(j*(width*.5+.018),base*.847,long*.134,.03,base*.99,long*.635,blanket,'plaster',0,.032);
          }
          if(sick){
            for(const u of [-1,1])for(const v of [-1,1]){
              cyl(width*.46*u,.718,long*.477*v,.032,.953,cloth,'trim');
              ring(width*.46*u,.1,long*.423*v,.082,.03,ink,'paint',H);
            }
            bulb(.16,base+.159,-long*.274,.287,.024,.35,0x4d1914,'paint');
          }
        });
        if(!sick){
          const left=-side*(short*.5-.316),back=-long*.5+.381;
          casework(left,0,back,.535,.562,.62);
          lamp(left,.627,back-.02,.731,hotel||b.house%3!==2);
          for(let j=0;j<2;j++)box(left,.641+.036*j,back+.197,.173,.03,.113,j?cloth:old,'trim',j*.19);
        }
        break;
      }
      case 'wardrobe':case 'kitchen':{
        const tall=detail==='wardrobe',h=tall?2.36:1;
        casework(0,0,0,long,short,h,tall?wood:0xbfb49d);
        if(!tall){
          box(0,1.018,0,long+.05,.07,short+.044,0xece6d8,'marble');
          box(-long*.17,1.065,0,.7,.026,.5,ink,'trim');box(-long*.17,1.082,0,.58,.022,.36,0x899189,'trim');
          k.arch(-long*.18,1.22,-.242,.173,.023,0xb6b9b6);
          cyl(-long*.18+.174,1.156,-.242,.03,.171,0xb6b9b6,'trim');
          for(let j=0;j<3;j++)cyl(long*.23+j*.027,1.066+j*.034,0,.15,.032,pale,'trim');
        }
        break;
      }
      case 'table':case 'desk':{
        // Put the seat inside the footprint, pulled up under the desktop.
        const study=b.fitted,depth=study?short-.33:short,center=study?-.165:0;
        box(0,.919,center,long,.103,depth,wood,'wood');
        for(const u of [-1,1])for(const v of [-1,1])
          cyl((long*.5-.118)*u,.444,center+(depth*.5-.103)*v,.057,.9,old,'trim');
        if(study)chair(-.062,short*.5-.29,PI,hotel?0x803936:0x42625e);
        if(detail==='desk'){
          casework(long*.32,0,center,long*.26,depth*.88,.874);
          lamp(-long*.32,.976,center,.92,rnd()>.25);
          for(let j=0;j<5;j++){
            const x=.574+j*.09,target=1.13+.022*Math.sin(j*3.75);
            box(x,target,center-.26,.081,2*(target-.97),.201,[0x674a37,0x4a5c57,0x573427][j%3],'leather');
            box(x,1.042,center-.158,.078,.011,.008,brass,'brass');
          }
        }else cyl(-long*.3,1.118,center,.119,.28,0x92988e,'trim');
        for(let j=0;j<4;j++)page((rnd()-.51)*long*.34,.983+j*.009,center+rnd()*.24-.12,rnd()*.46);
        break;
      }
      case 'piano':piano(long,short);break;
      case 'cases':case 'luggage':{
        const n=Math.max(1,Math.floor(long/1.15));
        for(let i=0;i<n;i++){
          const x=long*((i+.5)/n-.5);
          const levels=2+(i+1)%2;
          for(let j=0;j<levels;j++)bags(x,j*b.h/levels,0,long/n-.13,b.h/levels-.082,Math.min(short*.81,.96),
            [0x776347,0x693d32,0x343231,0x4b5952,0x7c4a2f][(i+j)%5]);
        }
        break;
      }
      case 'bar':{
        casework(0,0,0,long,short,1.13);
        box(0,1.16,0,long+.141,.088,short+.121,ivory,'marble');
        for(let i=0;i<9;i++){
          const x=(rnd()-.51)*long*.86,z=(rnd()-.51)*short*.76;
          cyl(x,1.353,z,.064,.289,0x284833,'lacquer',9,.85);
          cyl(x,1.545,z,.032,.12,0x253429,'lacquer',8,.83);
          cyl(x,1.327,z,.064,.115,0xc1ad86,'paint',8);
        }
        lamp(long*.34,1.214,0,1.22);
        break;
      }
      case 'rack':case 'hose':{
        for(const j of [-1,1])box(j*(long*.5-.07),.9,0,.11,1.8,short,old,'trim');
        for(const y of [.14,.94,1.76])box(0,y,0,long,.105,short,wood,'wood');
        if(detail==='hose'){
          for(let i=0;i<4;i++)for(let j=0;j<3;j++)ring(-1.17+.78*i,.52,j*.13,.28,.067,0x436641,'trim');
          for(let i=0;i<7;i++)cyl(-1.31+i*.431,1.21,.14,.131,.42,0xa34429,'plaster',9,1.37);
        }else for(let i=0;i<6;i++){
          const x=(i-2.5)*.443;
          for(const y of [.44,1.24]){
            box(x,y,0,.39,.49,.78,old,'leather');
            box(x,y,.389,.24,.07,.015,i%2?honey:ivory,'paint');
          }
        }
        break;
      }
      case 'dinner':{
        cyl(0,.49,0,.34,.89,old,'trim',12,.41);
        cyl(0,.93,0,.756,.11,wood,'trim',24);
        cyl(0,.825,0,.767,.34,0xeee0cb,'plaster',24,.944);
        for(let j=0;j<3;j++){
          const a=j*TAU/3,dx=Math.sin(a),dz=Math.cos(a);
          cyl(dx*.48,1.011,dz*.48,.169,.026,pale,'trim',12);
          if(j!==2)chair(dx*.939,dz*.939,PI+a,0x834134);
        }
        cyl(0,1.19,0,.038,.374,brass,'brass');
        bulb(0,1.423,0,.042,.097,.042,0xffad3e,'glow');
        break;
      }
      }
    });
  }
  return {lamp,furniture,bags,page,casework,chair};
}
