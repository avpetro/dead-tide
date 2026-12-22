// Architectural additions are built in the same world-space batches as
// their parent. In particular, a window frame cannot outlive its wall.
import {H,PI} from 'tide/scenery.js';

const cream=0xe3dcc3,amber=0xffbe67,brass=0xb98842,iron=0x303b41,dark=0x161f22;
const sides=[-1,1];
// Paint, reveal, wall finish, character of the closed bays. Door and
// window apertures always come from the active district floor plan.
const styles={
  aquarium:[
    [0x418095,0x0f495a,'cement','lab'],[0xd6be9e,0x642e2b,'cement','service'],
    [0x57758a,0x204658,'cement','rescue'],[0x965544,0x255665,'cement','lab']
  ],
  mesa:[
    [0xd7a278,0x2a5366,'cement','radio'],[0xc88853,0x194756,'cement','switches'],
    [0xe3b791,0x944233,'cement','service'],[0xba764e,0x344d64,'cement','lab']
  ],
  abbey:[
    [0x9c998f,0x413344,'cement','chapel'],[0xbdafa0,0x503e3b,'cement','loggia'],
    [0x98999f,0x4a455a,'cement','chapel'],[0xacac9e,0x672f37,'cement','loggia']
  ],
  evergreen:[
    [0x965835,0x45322b,'clapboard','service'],[0xc04933,0x472722,'clapboard','laundry'],
    [0xa77848,0x283f42,'clapboard','tools'],[0x704337,0x67382a,'clapboard','ballroom']
  ],
  eden:[
    [0x94b594,0x235448,'plaster','greenhouse'],[0xe5d4a7,0x345642,'brick','tools'],
    [0x9ecbb7,0x255046,'plaster','greenhouse'],[0x988978,0x325853,'brick','service']
  ],
  ashfield:[
    [0xaebc9e,0x41604e,'clapboard','greenhouse'],
    [0xd2b59b,0x4d3936,'clapboard','music'],
    [0xdec398,0x46626e,'plaster','laundry'],
    [0xc9d8d4,0x465457,'clapboard','parlor'],
    [0xaf7961,0x44382f,'brick','loggia'],
    [0xb2aa96,0x334644,'clapboard','tools']
  ],
  vesper:[
    [0xdcd0af,0x384f45,'plaster','greenhouse'],
    [0xe1c89e,0x443335,'wall','cloak'],
    [0xd2ba9b,0x5a2c26,'wall','service'],
    [0x8eaaa5,0x304445,'rot','boxoffice'],
    [0xbd8c69,0x552322,'wall','ballroom']
  ],
  town:[
    [0xb98267,0x803122,'brick','fire'],
    [0xe3dbc3,0x23645e,'plaster','market'],
    [0xdccb9c,0x5f4c42,'cement','chapel'],
    [0xd1bb94,0x594453,'plaster','loggia']
  ],
  pier:[
    [0xd7c6b4,0x983f29,'iron','rescue'],
    [0x9fbbc1,0x315562,'iron','freezer'],
    [0xaec0bc,0x933c2c,'cement','radio'],
    [0xced2cf,0x1f5060,'cement','ferry']
  ],
  blackwater:[
    [0x99624c,0x4d3832,'brick','flue'],
    [0x817b68,0x614f35,'iron','tools'],
    [0x899496,0x35434a,'iron','switches'],
    [0xbdcfbd,0x316656,'cement','lab']
  ]
};

// Closed bays have dark backplates. There is no glass covering any of
// the real openings. Iron bands and drain elbows continue around corners.
function facade(k,style,width,y,depth,index){
  const {box,model,ring,rod,at}=k,[,trim,,type]=style;
  const count=Math.max(1,Math.floor(width/1.58)),step=(width-.36)/count;
  function frame(key,w,h,accent){
    box(0,1.31,.03,w,.05+h,.072,0x212e31,'trim');
    box(0,1.31,.073,w*.94,h*.93,.036,0x40585d,'trim');
    model(key,0,1.31-h*.5,.126,h,0,accent,w/h/({frameSash:.822,clerestory:.625,transom:.67,fanLight:.67}[key]),.56);
    box(0,1.3-h*.5,.097,w+.12,.068,.215,accent,'trim');
  }
  for(let i=0;i<count;i++){
    at(step*(i+.5-count*.5),0,depth,0,()=>{
      const w=Math.min(1.51,step-.19);
      if(type==='greenhouse'||type==='music'&&index===1){
        frame('clerestory',w,1.79,cream);
        box(0,1.62,.17,w,.047,.05,trim,'trim');
        if(i%2===0)model('leaves',0,.425,.18,.38,0,cream);
      }else if(type==='market'||type==='parlor'||type==='music'||type==='laundry'){
        frame('frameSash',w,1.23,cream);
        if(type==='market')for(let q=-1;q<=1;q++)box(q*w*.336,2.09,.225,.341*w,.081,.431,q?cream:trim,'trim',0,.21);
      }else if(['chapel','loggia','ballroom','boxoffice','cloak','service'].includes(type)){
        frame(type==='chapel'?'transom':'fanLight',w*.83,1.62,type==='chapel'?cream:0xe9c583);
        if(type==='ballroom'||type==='loggia')model('stoneColumn',step*.5,.045,.005,y-.13,0,cream,.37,.36);
        if(type==='chapel'&&i===0)model('banner',-step*.49,.56,.107,1.545,H,cream,.97,.62);
      }else if(type==='lab'||type==='rescue'){
        box(0,1.39,.035,w,1.14,.071,trim,'trim');
        const r=Math.min(.4,w*.386);
        k.cyl(0,1.43,.079,r,.06,dark,'trim',16,1,0,H);
        ring(0,1.43,.111,r,.043,cream,'trim',0,0,0,16);
        box(0,1.43,.125,r*2,.048,.057,trim,'trim');
      }else if(type==='ferry'||type==='fire'){
        // Covered ticket bays and apparatus doors.
        frame('clerestory',w,.83,cream);
        for(const v of [-1,1])box(w*.215*v,1.31,.169,.029,.79,.039,trim,'trim');
        if(type==='ferry')k.sign('0'+(i+1),0,1.985,.11,.396,.237,'#273b45','#f9dfac','Cond',0,false);
        box(0,.805,.135,w+.085,.08,.277,trim,'trim');
        box(step*.5,1.23,.072,.085,2.34,.091,trim,'trim');
      }else if(type==='flue'){
        for(const j of sides){
          const x=w*j*.21;
          rod([x,.02,.086],[x,y-.056,.086],.103,j===1?iron:brass,'trim',1,7);
          for(const v of [.38,1.86])box(x,v,.094,.27,.078,.22,trim,'trim');
        }
      }else if(type==='switches'||type==='radio'){
        box(0,1.37,.072,w*.87,1.54,.126,trim,'trim');
        model('bracing',0,.715,.147,1.31,H,cream,.53,.57*w);
        for(let n=0;n<3;n++)box((n-1)*.182,1.716,.2,.098,.063,.027,n===0?amber:0x637b67,'trim');
      }else{
        model('windowAC',0,1.34,.126,Math.min(.64,w*.61),0,0xadaca3);
        for(let n=0;n<4;n++)box(0,.56+n*.123,.03,w*.84,.062,.087,trim,'trim');
      }
    });
  }
}

// Fittings sit tight against the walls. Shelves project less than a
// player's radius, leaving the full collision-free path to both exits.
function fittings(k,type,y){
  const {box,model}=k;
  if(type==='cloak'||type==='loggia'||type==='rescue'||type==='fire'){
    for(const j of sides)model('coatHooks',j*.46,1.48,.058,.42,0,cream);
    return;
  }
  if(type==='laundry'){model('cupboard',0,y-.82,.144,.713,PI,cream,1.42,.58);return}
  if(type==='flue'||type==='freezer'||type==='tools'){
    for(const j of sides)model('duct',j*.58,1.386,.075,.42,0,0xc39368,1,.45);
    return;
  }
  box(0,1.042,.102,1.86,.08,.233,0x5e4837,'trim');
  if(type==='greenhouse'||type==='parlor'){
    for(const j of [-1,0,1])model('leaves',j*.598,1.087,.131,j?.43:.68,0,cream,1,.66);
  }else if(type==='ballroom'||type==='service'||type==='market'){
    model('coffee',-.42,1.084,.102,.442,PI,cream,1,.52);
    model('microwave',.346,1.084,.128,.39,PI,cream,1,.52);
  }else{
    const terminal=['switches','radio','lab','ferry','boxoffice'].includes(type);
    if(terminal)model('monitor',.42,1.084,.14,.607,PI);
    else model('files',.31,1.084,.121,.293,.47,cream);
    model('files',-.46,1.084,.143,.273,.037,cream);
  }
}

function wing(k,light,h,b,style,id){
  const {box,plane,at,rod,model,sign}=k,{x,z,w,d}=b,[paint,trim,surface,type]=style;
  const hotel=id==='vesper',home=id==='ashfield',industrial=id==='pier'||id==='blackwater';
  const top=b.h,ceiling=top-.16;
  plane(x,.036,z,w,d,hotel?0xd4b794:0xb5b3a2,hotel?'pavers':home?'wood':'cement',0,-H);
  // The upper plane is flush with the physical roof all the way to each
  // edge. Under-slung trusses and lamps keep the full headroom clear.
  box(x,top-.08,z,w,.16,d,industrial?0x8a928d:cream,'cement');
  const along=b.dx?H:0,span=b.dx?d:w,len=b.dx?w:d;
  at(x,0,z,along,()=>{
    const n=Math.ceil(len/2.83);
    for(let i=0;i<n;i++){
      const u=len*((i+.5)/n-.5);
      box(0,ceiling-.041,u,span,.082,.126,trim,'trim');
      if(type==='ferry'||industrial)for(const j of sides){
        const a=span*.5-.264;
        rod([j*a,ceiling-.161,u],[j*(a-.59),ceiling-.053,u],.046,trim,'trim',1,4,true);
      }
      if(i%2===0){
        if(hotel||home)model('sconce',0,ceiling-.205,u,.21,0,cream,1.8,1.8);
        box(0,ceiling-(hotel||home?.19:.107),u,hotel||home?.16:1.536,.044,.131,industrial?0xc1f0f2:amber,'glow');
      }
    }
    if(industrial){
      for(const j of sides){
        box(j*(span*.5-.288),top+.004,0,.09,.01,len-.35,0xcaa260,'trim');
        box(0,top+.004,j*(len*.5-.278),span-.63,.01,.09,0xcaa260,'trim');
      }
    }else if(hotel){
      for(const j of sides)box(j*(span*.5-.126),top+.004,0,.078,.008,len,brass,'trim');
    }
  });
  light.lamp(x,ceiling-.31,z,Math.max(w,d)*.73,industrial?0xb7dbdb:0xffc183,hotel?2.89:1.62);
  const solid=b.pieces.filter(p=>p.kind==='wall');
  const longest=solid.reduce((winner,p)=>!winner||p.w+p.d>winner.w+winner.d?p:winner,null);
  for(const p of b.pieces){
    const width=p.dx?p.d:p.w,e=(p.dx?p.w:p.d)*.5;
    at(p.x,0,p.z,Math.atan2(p.dx,p.dz),()=>{
      box(0,p.bottom+p.h*.5,0,width,p.h,e*2,paint,surface);
      box(0,top-.109,e+.035,width,.163,.09,trim,'trim');
      if(p.bottom)return;
      box(0,.131,0,width,.211,2*e+.064,trim,'trim');
      box(0,ceiling-.174,-e-.019,width,.059,.046,hotel?brass:trim,'trim');
      if(width>1.44)facade(k,style,width,ceiling,e,b.wing);
      if(width>1.25){
        box(0,.296,e+.028,width,.063,.053,hotel?brass:trim,'trim');
        if(industrial)box(0,.677,e+.027,width,.095,.044,trim,'trim');
        if(hotel)box(0,ceiling-.079,e+.023,width,.045,.096,brass,'trim');
      }
      if(width>2.13&&p===longest){
        const corner=-width*.5+.128;
        if(home||industrial){
          rod([corner,.233,e+.085],[corner,ceiling,e+.085],.066,iron,'trim',1,6);
          model('gutter',corner,.052,e+.094,.236,0,cream);
        }
      }
      if(p===longest&&width>=2.22)at(0,0,-e,PI,()=>fittings(k,type,ceiling));
    });
  }
  for(const [i,q] of b.doors.entries())at(q.x,0,q.z,Math.atan2(q.dx,q.dz),()=>{
    const height=2.29,over=(top-.16-height)*.5+height;
    for(const j of sides){
      const u=(q.width*.5+.056)*j;
      box(u,height*.5,0,.112,height,.314,trim,'trim');
      box(u,height*.5,.165,.046,height,.021,hotel?brass:cream,'trim');
      if(industrial)for(let n=0;n<4;n++)box(u,.321+n*.243,.189,.12,.108,.032,n%2?amber:dark,'trim',0,0,j*.25);
    }
    box(0,height+.018,.076,q.width+.176,.058,.204,trim,'trim');
    if(!i){
      const width=Math.min(q.width-.11,2.45),label=b.name.toUpperCase();
      if(hotel){
        // A low row of warm bulbs makes the side entrance visible along
        // the unpowered corridors, even before the lights are restored.
        box(0,top-.121,.224,q.width+.44,.125,.392,trim,'trim');
        for(let j=-4;j<=4;j++)box(j*q.width*.119,top-.166,.418,.072,.064,.029,amber,'glow');
        light.lamp(0,2.19,.77,5.7,0xffb46d,3.86);
        light.lamp(.21,2.03,-.91,4.6,0xffc885,1.92);
      }else if(type==='ferry'||type==='fire'){
        box(0,top-.088,.265,q.width+.42,.159,.426,trim,'trim');
        box(0,top-.137,.469,q.width+.33,.037,.041,cream,'trim');
        for(const j of sides)rod([q.width*.49*j,2.241,.151],[q.width*.49*j,top-.15,.435],.039,trim,'trim',1,4,true);
      }
      sign(label,0,over,.197,width,.212,hotel?'#361d1c':'#182e34',hotel?'#ecca82':'#e3e1c6',hotel?'serif':'Cond');
      sign(h.name.toUpperCase(),0,over,-.164,width,.212,'#1e2c2b','#d5d0b7','Cond',PI,false);
    }
  });
}

export function annexArchitecture(k,a,h,light){
  const style=styles[a.id][h.style];
  for(const b of h.wings||[])wing(k,light,h,b,style,a.id);
}
