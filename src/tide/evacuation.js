import {keepsake} from 'tide/keepsakes.js';
import * as T from 'three';
import {PI,H,TAU,seed} from 'tide/scenery.js';
const rubber=0x161715,tread=0x222120,chrome=0xb2aea0,black=0x16191a,
  glass=0x2e4149,cream=0xe5dbbb,yellow=0xe59c24,signal=0xa42b19,metal=0x5b615d;
const two=[1,-1];

// A sequence of transverse body sections gives vehicles sloping bonnets,
// tapered glass, shoulders, sills and wheel wells without a model loader.
function shell(sections){
  const p=[],idx=[],uv=[];
  for(const [j,[z,y,w,base,r]] of sections.entries()){
    const outline=[[0,y],[w*.74,y-.027],[w*.91,y-.074],[w,y-r],[w*.98,base+.08],[w*.86,base],[0,base]];
    for(let k=0;k<12;k++){
      const [x,yy]=outline[k>6?12-k:k];
      p.push(x*(k>6?-1:1),yy,z);uv.push(k/6,z);
      if(j){
        const a=(j-1)*12+k,b=(j-1)*12+(k+1)%12;
        idx.push(a,a+12,b,b,a+12,b+12);
      }
    }
  }
  const last=(sections.length-1)*12;
  for(let j=1;j<11;j++)idx.push(0,j,j+1,last,last+j+1,last+j);
  const g=new T.BufferGeometry();
  g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  return g;
}
const body=shell([[-2.46,.87,.911,.33,.157],[-2.36,.97,1.022,.272,.204],
 [-1.57,1.02,1.064,.217,.165],[.811,.982,1.049,.217,.16],[1.98,.871,1.024,.263,.12],[2.389,.827,.974,.318,.152],[2.464,.756,.897,.38,.122]]);
const bodyGlass=shell([[-1.69,.994,.934,.88,.094],[-1.01,1.502,.881,.891,.141],
 [-.693,1.568,.872,.918,.156],[.272,1.546,.861,.904,.156],[1.124,.99,.944,.856,.094]]);
const roof=shell([[-1.03,1.489,.698,1.45,.028],[-.822,1.569,.818,1.493,.061],[.23,1.568,.805,1.502,.058],[.365,1.524,.723,1.492,.031]]);

export function wheel(k,x,z,side,truck=false){
  const {cyl,ring,rod}=k,d=truck?.542:.389,w=truck?.361:.247,r=d*.62;
  cyl(x,d,z,d,w,rubber,'paint',18,1,0,0,H);
  const q=x+(w*.5+.006)*side;
  cyl(q,d,z,r,.039,metal,'trim',16,1,0,0,H);
  ring(q+.018*side,d,z,r*.94,.029,chrome,'trim',H,0,0,16);
  cyl(q+.028*side,d,z,r*.37,.06,chrome,'brass',10,1,0,0,H);
  for(let i=0;i<6;i++){
    const a=i*PI/3;
    cyl(q+.027*side,d+Math.cos(a)*r*.666,z+Math.sin(a)*r*.666,r*.149,.034,black,'paint',7,1,0,0,H);
  }
}
export function car(k,b){
  const {at,box,cyl,ring,rod,shade,sign,put,plane,bulb}=k;
  const color=[0x802b22,0xd6d5c9,0x283b44,0x252b2a,0x786756][b.tint];
  const angle=(b.w>b.d?H:0)+(b.tint%2?PI:0)+.049*Math.cos(b.z*12);
  at(b.x,0,b.z,angle,()=>{
    shade(0,.036,0,3.96,6.92,true);
    shade(0,.034,0,3.12,5.46,true);
    put(body,0,0,0,1,1,1,color,'lacquer');
    put(bodyGlass,0,0,0,1,1,1,glass,'lacquer');
    put(roof,0,0,0,1,1,1,color,'lacquer');
    // Front and rear window seals, bonnet seams and pinstripes.
    for(const j of two){
      rod([.835*j,1.001,1.118],[.784*j,.868,2.003],.011,0x281819,'trim',1,4);
      rod([.784*j,.868,2.003],[.726*j,.833,2.387],.011,0x281819,'trim',1,4);
      rod([.92*j,.989,1.14],[.73*j,1.541,.269],.024,rubber,'trim',1,5);
      rod([.881*j,1.003,-1.68],[.795*j,1.528,-.971],.033,rubber,'trim',1,5);
      rod([1.034*j,.799,-1.856],[1.074*j,.801,.98],.013,chrome,'trim',1,5);
      rod([.922*j,.955,-1.5],[.96*j,.967,1.06],.019,black,'trim',1,5);
      for(const [u,z] of [[1.051,-1.073],[1.05,.869]]){
        rod([u*j,.756,z],[u*j,.466,z-.05],.008,rubber,'paint',1,4);
      }
      // Salt-stained lower panels. Thin facets mark chips in the paint.
      const rng=seed(1642+b.tint*341);
      for(let i=0;i<28;i++){
        const z=rng()*1.921-.87,h=.294+rng()*.248;
        box(j*(1.037+h*.021),h,z,.008,.003+rng()*.021,.021+rng()*.124,i%3?0x4b4136:0x796146,'paint',0,rng()*.34-.17);
      }
    }
    rod([-.87,1.008,1.14],[.87,1.008,1.14],.019,black,'trim');
    rod([-.73,1.549,.253],[.73,1.549,.253],.021,rubber,'trim');
    box(0,.837,2.391,1.45,.016,.028,black,'trim');
    // Lean the wipers against the slope of the glass. The car at the
    // intersection has a white star of fractures on the passenger side.
    const windshield=(x,q)=>[x,1.002+q*.564,1.152-q*.845];
    for(const j of two){
      rod(windshield(.375*j-.215,.051),windshield(.375*j+.128,.256),.017,rubber,'paint',1,6);
      rod(windshield(.375*j-.36,.157),windshield(.375*j+.207,.327),.019,rubber,'paint',1,6);
    }
    if(b.tint===0||b.tint===4){
      const rng=seed(242+Math.abs(b.z*28));
      for(let n=0;n<24;n++){
        const a=n*2.39,m=Math.sin(a),v=Math.cos(a);
        let last=windshield(.422,.492),l=0;
        for(let j=0;j<4;j++){
          l+=.021+rng()*.092;
          const pt=windshield(.422+l*v+rng()*.02,.492+m*l+rng()*.037);
          rod(last,pt,j<1?.0058:.0024,0xb5c5cc,'trim',.67,3);last=pt;
        }
      }
    }
    for(const j of two){
      const v=j<0?PI:0;
      k.sign(b.tint===0?'VT  6A4-8N':b.tint===2?'024  C5':'A  38-72',0,.442,2.497*j,.426,.154,'#d0c8ac','#232c23','Cond',v,false);
      for(const s of two){
        box(s*.692,.68,2.382*j,.449,.222,.152,rubber,'trim',s*j*.136);
        // Recessed lamp cluster beneath a ribbed lens.
        box(s*.683,.675,2.466*j,.365,.185,.043,j<0?0x671916:0x7f7b6b,'trim',s*j*.086);
        for(let n=0;n<2;n++){
          const x=s*(.581+n*.162);
          cyl(x,.678,2.496*j,.077,.021,j<0?0x8b201c:chrome,'trim',12,1,0,H);
          ring(x,.678,2.511*j,.065,.011,j<0?signal:black,'brass',0,0,0,12);
          bulb(x,.678,2.506*j,.057,.057,.023,j<0?0xa21e11:0x806d49,'lacquer',0,0,0,8);
        }
        for(let n=0;n<13;n++)box(s*(.522+n*.0265),.676,2.53*j,.004,.141,.008,j<0?0x62251a:0xa19b8d,'trim',s*j*.09);
      }
    }
    for(const side of two){
      for(const v of two){
        const z=v*1.554;
        wheel(k,side*.985,z,side);
        for(let n=0;n<10;n++){
          const line=i=>[side*1.055,.37+.461*Math.sin(i*PI/10),z+.456*Math.cos(i*PI/10)];
          rod(line(n),line(n+1),.035,black,'trim',1,5);
        }
        box(side*1.055,.868,v*.54,.023,.045,.177,chrome,'brass');
        box(side*.679,.684,v*2.433,.341,.166,.104,v<0?signal:cream,'lacquer',v*side*.18);
        box(side*.907,.68,v*2.389,.107,.113,.094,0xe78a2a,'trim');
      }
      rod([.967*side,.956,1.075],[.753*side,1.52,.296],.05,color,'trim');
      rod([.915*side,1.019,-1.591],[.725*side,1.489,-.943],.06,color,'trim');
      rod([.954*side,.916,-.293],[.812*side,1.524,-.338],.053,black,'paint');
      box(1.055*side,1.067,.777,.247,.144,.24,color,'trim',-.173*side);
      box(1.05*side,.465,-.01,.023,.054,2.031,black,'trim');
      box(1.058*side,.717,-.292,.01,.382,.014,black,'paint');
    }
    for(const v of two){
      box(0,.391,v*2.421,1.852,.152,.102,black,'trim');
      box(0,.437,v*2.481,.438,.173,.021,0xcebb8d,'trim');
    }
    box(0,.671,2.47,.86,.179,.042,rubber);
    for(const y of [.604,.645,.689,.732,.764])box(0,y,2.495,.824,.009,.018,y===.604||y===.764?chrome:metal,'trim');
    ring(0,.687,2.512,.046,.011,chrome,'brass',0,0,0,11);
    box(0,.327,2.452,1.263,.061,.034,0x141110,'paint');
    for(const j of two)box(j*.66,.392,2.476,.246,.059,.017,0x5e5541,'lacquer');
    // An overnight bag forgotten on one of the family cars.
    if(b.tint===4){
      for(const s of two)box(.57*s,1.615,-.278,.052,.077,1.044,black,'trim');
      box(.124,1.791,-.294,1.083,.302,.767,0x80503d,'leather',-.04);
      for(const s of two)box(.124+.347*s,1.791,-.294,.066,.323,.83,0x462d24,'trim');
    }
    if(b.tint===2){
      box(0,1.594,-.24,1.31,.062,.335,black,'trim');
      for(const j of two)box(.43*j,1.659,-.24,.48,.096,.28,j<0?0x204884:signal,'lacquer');
    }
  });
}

export function schoolBus(k,light){
  const {box,rod,plane,sign,cyl,at,shade,bulb}=k;
  const rnd=seed(214);
  at(0,0,-8.3,0,()=>{
    shade(1.08,.019,0,15.51,5.14,true);
    box(.96,.088,0,11.68,.169,2.88,0x40433d,'iron');
    cabin(k,light);
    box(.945,2.96,0,12.03,.233,3.21,0xe8b85a,'trim');
    box(.945,3.098,0,11.877,.126,2.91,0xe1b35c,'trim');
    box(-4.8,1.59,0,.318,2.873,3.14,yellow,'trim');
    box(6.806,1.02,0,.319,1.78,3.14,yellow,'trim');
    box(7.827,1.043,0,1.585,1.12,2.96,yellow,'lacquer');
    box(8.612,.584,0,.274,.268,3.064,black,'trim');
    box(8.623,1.23,0,.104,.813,1.655,black);
    for(let i=0;i<10;i++)box(8.681,1.561-i*.071,0,.05,.018,1.605,metal);
    box(6.883,2.13,0,.132,1.485,3.11,glass,'lacquer',0,0,.04);
    for(const z of [-1.48,0,1.48])box(6.968,2.214,z,.107,1.524,.075,yellow,'trim');
    for(const j of two){
      const z=1.51*j;
      box(.951,2.746,z,11.951,.479,.244,yellow,'trim');
      box(.951,2.524,z,11.951,.051,.265,rubber);
      box(.951,2.922,z,11.951,.064,.279,black);
      box(.951,3.031,z,11.945,.095,.261,cream,'trim');
      for(const [x,w] of [[-3.98,1.38],[1,4.93],[6,1.36]]){
        box(x,.827,z,w,1.23,.264,yellow,'trim');
        for(const y of [.375,.573,1.384])box(x,y,z,w,.071,.324,rubber,'trim');
        box(x,.273,z,w,.127,.251,black);
        const n=Math.max(1,Math.round(w/1.254));
        for(let i=0;i<n;i++){
          const mid=x+(i+.5)*w/n-w*.5;
          box(mid,1.977,z,w/n-.071,1.034,.093,black);
          if(i!==2)box(mid,1.977,z+j*.046,w/n-.121,.941,.024,glass,'lacquer');
          else box(mid,1.933,z,w/n-.127,.776,.112,0x141714,'paint');
          box(mid,2.112,z+j*.071,w/n-.063,.044,.032,metal,'trim');
          for(const v of two)box(mid+v*(w/n*.5-.019),1.99,z,.042,1.139,.18,yellow,'trim');
        }
        for(let i=0;i<Math.ceil(w*2);i++)for(const y of [.746,1.236]){
          box(x-w*.46+w*i/(w*2),y,z+.133*j,.019,.022,.021,0x654422);
        }
        for(let i=0;i<13;i++){
          const xx=x+w*(rnd()-.5);
          box(xx,rnd()*.67+.593,z+.143*j,.029+rnd()*.04,.051+rnd()*.29,.006,0x955824,'iron',0,0,rnd()*.13);
        }
      }
      // There is a full-height exit in each broken bay, with only a low step.
      for(const x of [-2.37,4.397]){
        box(x,2.562,z,1.84,.169,.267,black,'trim');
        for(const v of two)box(x+.872*v,.934,z,.067,1.78,.236,black,'trim');
        box(x,.089,z,1.72,.172,.517,metal,'trim');
        box(x,.172,z+j*.155,1.716,.024,.177,0xefc154,'trim');
      }
      const yaw=j<0?PI:0;
      sign('ASHFIELD  SCHOOL  DISTRICT',1,.996,z+j*.14,4.37,.339,'#d99320','#201e19','Cond',yaw,false,false);
      sign('SCHOOL BUS',1,2.743,z+j*.124,2.451,.341,'#e4a02d','#191811','Cond',yaw,false,false);
      sign('06',6.072,1.041,z+j*.14,.714,.409,'#d99320','#201e19','Anton',yaw,false,false);
      for(const x of [-4.511,-2.83,5.66,6.54]){
        box(x,2.755,z+j*.188,.201,.111,.064,0x86291b,'lacquer');
        if(x===6.54)box(x,2.761,z+j*.224,.121,.065,.01,0xc75613,'glow');
      }
      for(const x of [-4.008,6.104]){
        at(x,0,0,H,()=>wheel(k,-1.505*j,0,-j,true));
      }
      for(const x of [-.87,.288,1.446,2.604]){
        const u=j*1.083;
        box(x,.608,u,.682,.163,.655,0x604732,'leather');
        box(x-.264,.974,u,.155,.794,.678,0x513c2d,'leather',0,0,.098);
        box(x-.271,1.328,u,.176,.103,.643,0x936343,'leather',0,0,.098);
        for(const s of two){
          box(x-.122,.367,u+s*.234,.055,.41,.048,metal,'trim');
          box(x-.104,.189,u+s*.234,.362,.036,.064,black,'trim');
          box(x-.289,1.398,u+s*.124,.043,.127,.043,black,'trim');
        }
        box(x-.289,1.453,u,.043,.045,.288,0x737773,'trim');
        box(x-.345,.951,u,.057,.042,.504,0x221b16,'leather');
      }
      box(-4.994,1.982,j*.797,.07,1.069,1.28,glass,'lacquer');
      cyl(8.668,1.236,j*1.094,.19,.101,cream,'trim',14,1,0,0,H);
      box(6.378,2.217,j*1.919,.22,.485,.215,black,'trim');
      rod([6.26,2.54,j*1.5],[6.33,2.33,j*1.902],.038,metal);
    }
    // Folded stop paddle and an abandoned backpack.
    cyl(5.697,1.58,1.79,.391,.102,cream,'trim',8,1,0,H);
    cyl(5.697,1.58,1.853,.357,.064,signal,'trim',8,1,0,H);
    sign('STOP',5.697,1.583,1.892,.531,.22,'#9b271d','#f8efe4','Cond',0,false,false);
    at(-2.75,.187,1.046,.226,()=>{
      box(0,.288,0,.473,.53,.222,0x7c261e,'leather',0,0,.12);
      bulb(.033,.526,0,.237,.127,.111,0x8c271f,'leather');
      k.ring(.037,.671,0,.096,.026,rubber,'trim');
      box(0,.187,.114,.373,.234,.09,0xad3921,'leather');
      box(0,.307,.154,.367,.024,.03,cream,'trim');
      for(const j of two)k.ring(j*.26,.276,-.145,.133,.026,black,'trim',H,.18);
      sign('FOSTER',0,.201,.167,.243,.095,'#d2c4a7','#211f1e','Cond',0,false);
    });
    k.mark(4,.626,1.036,1.671,.255,.348,.22);
    k.mark(10,1.615,2.234,1.622,.925,.476);
    for(let i=0;i<7;i++){
      const u=-2.472-.247*i;
      k.mark(5,u,.037,2.113+i*.571,.174,.324,-.31+(i%2)*.21,true);
    }
    light.lamp(-2.377,2.4,.82,3.866,0xffd39a,1.04);
  });
}

// The near side of the escape route is dimmer than the street. Most of the
// detail is above or beside the aisle, outside player and horde collision.
function cabin(k,light){
  const {box,cyl,rod,ring,at,sign,plane}=k;
  box(.99,2.817,0,11.36,.054,2.762,0xbaaf95,'iron');
  box(.815,.178,0,11.15,.012,1.318,0x352f28,'iron');
  for(let i=-6;i<=6;i++)box(.92,.187,i*.091,11.09,.009,.021,0x26201b,'trim');
  for(let i=-4;i<=6;i++){
    box(i,2.773,0,.061,.046,2.778,0x786b59,'trim');
    if(i%2===0){
      box(i,2.733,0,.204,.076,.714,metal,'trim');
      box(i,2.684,0,.138,.031,.668,i===2||i===-4?0xc0ab87:0x603a1f,i===2||i===-4?'glow':'paint');
    }
  }
  for(const j of two){
    box(.99,2.589,j*1.295,11.378,.37,.181,0x82755e,'iron');
    box(.99,2.412,j*1.286,11.372,.046,.222,chrome,'trim');
    box(.95,.192,j*.674,11.09,.025,.037,0xe0b047,'trim');
    rod([-4.45,2.366,j*.83],[6.36,2.366,j*.83],.023,0xc28a39,'trim');
    for(const u of [-4.32,-2.9,-1.52,.14,1.93,3.65,5.512]){
      rod([u,2.792,j*.865],[u,2.355,j*.83],.023,0xa68956,'trim');
      rod([u,2.32,j*1.241],[u,2.355,j*.83],.024,0xbc9350,'trim');
    }
    for(const x of [-3.98,-.857,.374,1.626,2.86,6.03]){
      box(x,2.115,j*1.426,1.165,.046,.048,0x767471,'trim');
      box(x,1.481,j*1.411,1.181,.057,.081,0x383437,'trim');
      box(x-.465,2.251,j*1.408,.139,.122,.04,0x68231a,'trim');
      if(x<0||x>2)at(x,0,j*1.441,j>0?PI:0,()=>k.mark(x===-.857?4:10,.141,x===-.857?1.881:2.3,0,.84,.478,.18));
    }
    for(const x of [-2.37,4.397])sign('EMERGENCY EXIT',x,2.597,j*1.201,1.306,.172,'#7b241c','#fff3d5','Cond',j>0?PI:0,false,false);
  }
  // Driver bulkhead. The recessed instrument panel faces the seats.
  at(6.631,0,0,-H,()=>{
    box(0,.671,.373,2.758,.996,.779,0x44413b,'iron');
    box(0,1.208,.487,2.78,.333,1.035,0x393935,'leather');
    box(.535,1.418,.649,1.174,.285,.6,0x242622,'trim');
    for(let i=0;i<4;i++){
      const x=.119+.274*i;
      cyl(x,1.421,.967,.119,.042,chrome,'trim',18,1,0,H);
      cyl(x,1.421,.995,.096,.028,black,'trim',18,1,0,H);
      box(x,1.453,1.014,.011,.104,.011,0xd64a18,'trim',0,0,.37-.31*i);
    }
    box(-.616,1.097,1.018,.608,.245,.047,black,'trim');
    box(-.615,1.133,1.048,.356,.079,.025,0x675314,'glow');
    for(const j of two)cyl(-.617+j*.246,1.118,1.063,.047,.047,metal,'trim',9,1,0,H);
    rod([.653,.941,.666],[.653,1.456,1.136],.067,0x302d27,'trim');
    ring(.653,1.476,1.134,.303,.033,black,'leather',0,-.484,0,24);
    for(const a of [0,PI,1.5*PI])rod([.653,1.476,1.134],[.653+.293*Math.cos(a),1.476+.252*Math.sin(a),1.134-.127*Math.sin(a)],.027,black,'trim');
    cyl(.653,1.475,1.144,.105,.13,black,'leather',10,1,0,H-.485);
    box(.59,2.591,.429,.836,.237,.117,black,'trim');
    box(.59,2.591,.492,.739,.171,.013,0x374543,'lacquer');
    box(0,2.211,.049,.076,1.61,.097,metal,'trim');
    box(-.619,2.248,.119,.564,.748,.047,woodTone,'trim',0,0,-.17);
    keepsake(k,2,-.619,2.248,.145,.526,.702,0xecdfc9,-.17);
    box(-.669,2.556,.168,.216,.076,.059,chrome,'trim',0,0,-.17);
    sign('NO STANDING',-.499,.766,.774,.749,.142,'#cbad74','#34271b','Cond',0,false,false);
    k.mark(4,.443,2.024,.03,.395,.458,.14);
  });
  at(-4.632,0,0,H,()=>{
    box(0,1.467,.021,1.419,2.526,.054,0x24312f,'iron');
    box(0,1.467,.054,1.298,2.41,.046,0x827451,'iron');
    box(0,1.866,.085,1.095,.973,.033,black,'trim');
    box(0,1.866,.109,1.026,.891,.024,0x283337,'lacquer');
    sign('EMERGENCY EXIT',0,2.503,.119,1.12,.191,'#812714','#f2e6bc','Cond',0,false,false);
    box(.388,1.126,.158,.315,.062,.096,signal,'trim',0,0,-.22);
    keepsake(k,14,-1.069,1.71,.046,.401,.48);
    for(let i=0;i<3;i++)box(0,.582+i*.12,.128,.907,.042,.056,metal,'trim');
  });
  for(let i=0;i<7;i++)k.mark(5,.262*(i%2?1:-1)+i*.476-1.04,.199+i*.001,(i%2?.157:-.147),.207,.368,-1.43,true);
  keepsake(k,4,.488,.199,.221,.329,.461,palePage,.25,true);
  keepsake(k,15,3.365,.199,-.39,.286,.391,palePage,-.391,true);
  light.lamp(2,2.311,0,4.35,0xffbc77,1.56);
}
const woodTone=0x754d2d,palePage=0xf3dfbc;

