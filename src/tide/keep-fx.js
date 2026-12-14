import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pine} from 'tide/razor.js';
import {dronePose} from 'tide/drone-flight.js';
import {dist,clear} from 'tide/shared.js';
import {makeTransport} from 'tide/airlift.js';
import {airliftPose} from 'tide/airlift-path.js';
import {keepSites,keepCatalog} from 'tide/keep-sites.js';

const steel=0x57666a,trim=0xa7b2a6,iron=0x222e32,rubber=0x11181b,teal=0x276467,
  paint=0xcc8338,amber=0xffb763,mint=0x76ffdc,ivory=0xf2e3bd,PI=Math.PI,TAU=2*PI;
const shell=new T.MeshStandardMaterial({vertexColors:true,emissive:0x14202c,metalness:.26,roughness:.68,side:T.DoubleSide});
const lamp=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
const library=new Map();

// Bake shared geometry once. A complete prop uses one mesh for the shell
// and one for the illuminated details, even on a fully upgraded perimeter.
function prop(name,make,material=shell){
  if(!library.has(name)){
    const pieces=[[],[]],group=new T.Group();
    function add(g,c,x=0,y=0,z=0,luminous=false,grain=false){
      // The last texel of the shared pine texture is reserved for hardware.
      if(material.map&&!luminous&&!grain)g.attributes.uv.array.fill(1);
      g.translate(x,y,z);
      const rgb=new T.Color(c),data=new Float32Array(g.attributes.position.count*3);
      for(let j=0;j<data.length;j+=3)rgb.toArray(data,j);
      g.setAttribute('color',new T.BufferAttribute(data,3));
      pieces[+luminous].push(g);
    }
    function box(c,x,y,z,w,h,d,luminous=false,rz=0){
      add(new T.BoxGeometry(w,h,d).rotateZ(rz),c,x,y,z,luminous);
    }
    function disc(c,y,r,h,luminous=false){
      add(new T.CylinderGeometry(r,r,h,32),c,0,y,0,luminous);
    }
    make(add,box,disc);
    pieces.forEach((part,j)=>{
      if(!part.length)return;
      const m=new T.Mesh(mergeGeometries(part),j?lamp:material);
      m.receiveShadow=!j;group.add(m);
    });
    library.set(name,group);
  }
  const copy=library.get(name).clone();
  copy.lights=copy.children.find(mesh=>mesh.material===lamp);
  return copy;
}
function plate(type){
  const roof=type==='roof',drop=type==='drop',r=drop?1.54:roof?1.08:.88;
  return prop('plate-'+type,(add,box,disc)=>{
    const c=drop?ivory:roof?mint:amber;
    if(roof){disc(iron,.025,r,.044);disc(steel,.048,r*.8,.02);disc(rubber,.059,r*.69,.008)}
    function arc(inner,outer,y,start=0,len=TAU){
      add(new T.RingGeometry(inner*r,outer*r,Math.ceil(64*len/TAU),1,start,len)
        .rotateX(-PI/2),c,0,y,0,true);
    }
    for(let i=0;i<4;i++){
      arc(.88,.951,.065,i*PI/2+.09,PI/2-.18);
      arc(.78,1.06,.066,i*PI/2-.036,.072);
    }
    arc(.6,.62,.067);
    if(drop){
      box(c,0,.069,0,.236,.008,1.08,true);
      box(c,0,.069,0,1.08,.008,.236,true);
    }
    if(type==='field')for(let j=-6;j<=6;j++)if(Math.abs(j)>0){
      box(c,j,.054,0,.35,.012,.048,true);
    }
  });
}
function helipad(){
  return prop('helipad',(add,box,disc)=>{
    disc(rubber,.03,2.17,.058);disc(steel,.06,2.11,.046);disc(iron,.082,1.89,.012);
    const ring=(r,w,c,start=0,len=TAU,lit=false)=>
      add(new T.RingGeometry(r,r+w,Math.ceil(len*14),1,start,len).rotateX(-PI/2),c,0,.097,0,lit);
    ring(1.48,.095,ivory);ring(1.65,.022,paint);
    for(let i=0;i<16;i++){
      const a=i*PI/8,x=Math.cos(a),z=-Math.sin(a);
      ring(1.8,.065,i%2?rubber:paint,a+.01,PI/8-.02);
      const fixture=(r,y,c,w,h,d,lit)=>
        add(new T.BoxGeometry(w,h,d).rotateY(a),c,x*r,y,z*r,lit);
      fixture(2,.09,rubber,.17,.055,.25);
      fixture(2,.12,i%4?mint:amber,.083,.035,.19,true);
      if(i%4)continue;
      ring(1.92,.017,mint,a+.102,PI/2-.204,true);
      for(const s of [-1,1]){
        const b=a+s*.19;
        add(new T.BoxGeometry(.18,.012,.065).rotateY(b),ivory,Math.cos(b)*1.69,.106,-Math.sin(b)*1.69);
      }
    }
    // Split stencil, flat on the deck. Cargo pads carry different symbols.
    for(const s of [-1,1])for(const t of [-1,1])
      box(ivory,s*.534,.099,t*.465,.284,.014,.865,true);
    box(ivory,0,.099,0,.79,.014,.274,true);
  });
}
function aircraft(root){
  const body=prop('drone',(add,box,disc)=>{
    const hull=(c,x,y,z,w,h,d)=>add(new T.SphereGeometry(1,12,7).scale(w,h,d),c,x,y,z);
    hull(iron,0,0,-.08,.468,.332,.875);
    hull(teal,0,.135,-.165,.484,.29,.77);
    hull(0x0e2028,0,.106,.402,.399,.25,.47);
    hull(steel,0,.132,.53,.365,.111,.377);
    box(mint,0,.064,.884,.28,.039,.026,true);
    box(paint,0,.401,-.154,.104,.037,.458);
    box(iron,0,.065,-.925,.24,.181,.466);
    box(steel,0,.084,-1.109,.762,.058,.198);
    disc(rubber,-.301,.207,.137);disc(steel,-.382,.176,.062);
    add(new T.TorusGeometry(.155,.012,5,20).rotateX(PI/2),mint,0,-.402,0,true);
    for(const s of [-1,1]){
      // Twin ducted fans. The cowl, ribs, skid and nav lamps share one shell.
      const x=1.088*s,light=s<0?0xff6b50:mint;
      for(const f of [-1,1]){
        add(new T.BoxGeometry(.89,.105,.135).rotateY(s*f*.53),steel,s*.595,.042,f*.31);
        box(steel,.35*s,-.297,f*.333,.065,.467,.07,false,s*.45);
      }
      box(iron,.44*s,-.511,0,.085,.074,.951);
      box(paint,.32*s,.157,-1.092,.055,.24,.2,false,-s*.34);
      for(const [r,w,y,c] of [[.624,.073,.12,steel],[.617,.045,.061,rubber],[.63,.019,.189,paint]])
        add(new T.TorusGeometry(r,w,6,32).rotateX(PI/2),c,x,y,0);
      add(new T.CylinderGeometry(.103,.151,.177,10),iron,x,.176,0);
      for(let i=0;i<3;i++)box(iron,s*.437,.148,-.345+i*.121,.067,.1,.046);
      box(iron,s*1.707,.107,0,.113,.167,.298);
      box(light,s*1.765,.12,0,.085,.068,.18,true);
      for(const f of [-1,1])box(light,x,.112,f*.676,.256,.065,.058,true);
    }
  });
  const fans=[-1,1].map(s=>{
    const rotor=prop('rotor',(add)=>{
      for(let i=0;i<3;i++){
        const a=i*TAU/3;
        for(const [start,len,c] of [[.305,.45,rubber],[.535,.042,ivory]]){
          add(new T.BoxGeometry(len,.023,.105).rotateX(.18).rotateY(a),c,
            start*Math.cos(a),0,-start*Math.sin(a));
        }
      }
    });
    rotor.position.set(1.088*s,.176,0);body.add(rotor);
    return rotor;
  });
  // Only the transponder, skid tips, belly and pulse use the loadout colour.
  // Keep navigation lights unchanged, even for a mixed pair of patrols.
  const accent=prop('drone-accent',(add,box,disc)=>{
    box(0xffffff,0,.075,-1.222,.174,.042,.031,true);
    disc(0xffffff,-.425,.121,.033,true);
    for(const x of [-.44,.44])for(const z of [-.475,.475])
      box(0xffffff,x,-.506,z,.071,.042,.051,true);
  });
  const burst=prop('drone-pulse',add=>{
    add(new T.TorusGeometry(.26,.034,5,16).rotateX(PI/2),0xffffff,0,0,0,true);
  });
  const tint=lamp.clone();
  accent.lights.material=burst.lights.material=tint;
  body.add(accent);
  burst.position.y=-.46;body.add(burst);
  body.visible=false;body.name='Forest patrol';root.add(body);
  return {body,fans,burst,tint,flash:0};
}
function fly(m,d,age,dt,steady,cam){
  const {body,fans,burst}=m;
  body.visible=!!d&&age>=d.launched;
  if(!body.visible){m.flash=0;return}
  const frost=d.frost===true;
  if(m.frost!==frost){
    m.frost=frost;m.tint.color.setHex(frost?0x80dcff:amber);
  }
  const {x,y,z,yaw}=dronePose(d,age),t=age-d.launched;
  // A survivor can be standing on the symbol during takeoff. Avoid a
  // frame inside the fuselage when the drone rises past their eyes.
  if(t<2&&Math.abs(cam.position.y-y)<.7&&Math.abs(cam.position.x-x)<2&&Math.abs(cam.position.z-z)<1.4){
    body.visible=false;return;
  }
  body.position.set(x,y,z);
  const bank=steady?0:Math.min(1,t*.4);
  body.rotation.set(bank*(.069+.028*Math.sin(t*2)),yaw,bank*.14*Math.sin(t*.74),'YXZ');
  fans[0].rotation.y=steady?0:t*19;fans[1].rotation.y=-fans[0].rotation.y;
  burst.visible=m.flash>0&&!steady;
  if(burst.visible)burst.scale.setScalar(2-10*m.flash);
  m.flash=Math.max(0,m.flash-dt);
}

// Share all copies of each tier and wear state. The field still draws
// one solid mesh and one lamp mesh per section, even at tier V.
let fenceMaterial;
function barrier(q,wire,level,wear){
  if(!wire&&!fenceMaterial){
    fenceMaterial=shell.clone();fenceMaterial.map=pine();fenceMaterial.metalness=.14;
  }
  return prop('barrier-'+q.width+wire+level+'-'+wear,(add,box)=>{
    const span=q.width/8,h=wire?.81:1.54;
    function board(color,x,y,width,height,pitch=0){
      const plank=new T.BoxGeometry(width,height,.105),uv=plank.attributes.uv;
      const phase=.16*Math.sin(x*2+y*8);
      for(let i=0;i<uv.count;i++)uv.setXY(i,.08+uv.getX(i)*.79,.197+phase+uv.getY(i)*.61);
      add(plank.rotateZ(pitch),color,x,y,0,false,true);
    }
    const light=[amber,0xffa34d,0xff7129,0xff3b14][wear];
    for(let j=0;j<=8;j++){
      const x=(j-4)*span;
      box(iron,x,h/2,0,.14,h,.16);box(steel,x,.125,0,j===0||j===8?.192:.23,.25,.22);
      box(paint,x,h-.083,0,.16,.165,.18);box(light,x,h-.017,0,.17,.033,.19,true);
      for(let k=0;k<level;k++){
        const y=wire?.3+.098*k:.51+.194*k;
        box(teal,x,y,0,.204,wire?.075:.145,.227);
        box(j%4?trim:mint,x,y,0,.214,wire?.018:.027,.237,j%4===0);
      }
      // Upper tiers have gusseted post bases and a continuous steel cap.
      if(level>=3){
        for(const s of [-1,1]){
          if((!j&&s<0)||(j===8&&s>0))continue;
          box(steel,x+s*.128,.139,0,.069,.313,.127,false,-s*.48);
          box(iron,x+s*.203,.037,0,.193,.074,.24);
        }
      }
      if(j===8)continue;
      if(level>=4){
        box(steel,x+span/2,h-.112,0,span-.162,.104,.137);
        box(trim,x+span/2,h-.057,0,span-.162,.019,.139);
      }
      if(wire)continue;
      for(let i=0;i<4;i++){
        const shade=[0xd8bd9f,0xf0e5cc,0xffeed7,0xe3c8a9][(i+j)%4];
        const hit=wear&&i===(j*3)%4&&((j+1)%3<wear);
        const y=.235+i*.327;
        if(hit){
          // Split a plank at the brace. Keep both ends attached, with
          // a splintered edge and a slight drop towards the break.
          for(const side of [-1,1]){
            const pitch=side*(.045+.047*wear);
            board(shade,x+span*(.5+.239*side),y-.022*wear,span*.424,.269,pitch);
            box(0xba8d62,x+span*(.5+.03*side),y-.048*wear+.061*side,0,.183,.044,.091,false,pitch);
          }
        }else board(shade,x+span/2,y,span-.143,.296);
      }
      box(steel,x+span/2,.71,-.103,span*1.16,.093,.068,false,(j%2?1:-1)*.63);
      for(const y of [.24,1.19])box(iron,x+span/2,y,.09,span,.1,.064);
    }
    if(!wire)return;
    for(const y of [.19,.43,.65])box(trim,0,y,0,q.width,.027,.034);
    // Worn loops flatten between intact posts as the strip wears out.
    const sag=t=>wear*.084*Math.sin(8*PI*t)**2;
    const spiral=new T.Curve();
    spiral.getPoint=t=>{
      const dent=sag(t),a=t*TAU*28;
      return new T.Vector3((t-.5)*q.width,.415-dent+(.32-dent)*Math.cos(a),.32*Math.sin(a));
    };
    add(new T.TubeGeometry(spiral,280,.022,4,false),trim);
    for(let j=-13;j<=13;j++)for(const s of [-1,1])
      box(steel,j*q.width/28,.726-2*sag(j/28+.5),0,.035,.17,.037,false,s*.69);
  },wire?shell:fenceMaterial);
}
// A field set on its transport cases, facing the central aisle. The
// handset sits in a separate cradle to the left of the illuminated panel.
function radio(){
  const rig=prop('supply radio',(add,box)=>{
    const olive=0x53604c,dark=0x343d32,brass=0xc49053;
    const dial=(c,x,y,z,r,d,lit=false)=>add(new T.CylinderGeometry(r,r,d,16).rotateX(PI/2),c,x,y,z,lit);
    const lead=(points,r)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(
      points.map(p=>new T.Vector3(...p))),16,r,6,false),rubber);
    for(const y of [.253,.627]){
      box(olive,0,y,0,1.274,.334,.811);
      box(dark,0,y+.126,0,1.306,.106,.838);
      for(const s of [-1,1]){
        box(iron,.494*s,y,0,.08,.361,.862);
        for(const f of [-1,1]){
          box(trim,.494*s,y+.074,f*.431,.104,.084,.026);
          box(rubber,.494*s,y+.072,f*.448,.067,.034,.011);
          box(iron,0,y-.018,f*.416,.322,.129,.022);
          box(steel,0,y-.018,f*.438,.222,.037,.037);
        }
      }
    }
    box(steel,0,.84,0,1.357,.084,.898);
    box(rubber,0,.879,0,1.303,.029,.839);
    // Cast case, heat sinks, handles, tuning knobs and speaker grille.
    box(olive,.067,1.153,-.046,1.042,.492,.61);
    box(dark,.067,1.152,.266,1.047,.493,.039);
    box(iron,.067,1.152,.292,.994,.433,.016);
    box(blackPanel,.072,1.207,.303,.604,.209,.017);
    box(0x09382d,.072,1.207,.315,.572,.168,.017,true);
    for(let i=0;i<22;i++){
      const x=-.186+i*.0244;
      box(mint,x,1.213,.327,.012,.029+.104*Math.abs(Math.sin(i*2.17)*Math.cos(i*.45)),.008,true);
    }
    for(let i=0;i<11;i++){
      box(rubber,.06,1.409,-.259+.039*i,.689,.025,.017);
      box(rubber,-.325,1.123+.019*i,.312,.135,.01,.022);
      box(rubber,.061,1.032+.027*i,-.358,.61,.015,.027);
    }
    for(const x of [-.414,.54])for(const y of [.973,1.337])dial(trim,x,y,.31,.014,.019);
    for(const x of [.441,-.332]){
      const y=x>0?1.19:1.032,r=x>0?.097:.049;
      dial(brass,x,y,.326,r,.042);
      dial(rubber,x,y,.371,.88*r,.073);
      dial(steel,x,y,.413,.687*r,.016);
      box(ivory,x+.015,y+.43*r,.426,.011,r,.01,false,-.36);
    }
    for(let i=0;i<7;i++){
      const x=-.124+i*.072;
      dial(blackPanel,x,1.039,.32,.031,.036);
      box(i===0?amber:trim,x,1.047,.349,.027,.031,.042,!i);
    }
    for(const s of [-1,1]){
      const x=.067+s*.542;
      for(let i=0;i<9;i++)box(iron,x,1.149,-.265+i*.057,.046,.383,.032);
      lead([[x,1.32,.233],[x,1.31,.387],[x,1.033,.387],[x,1.023,.233]],.021);
    }
    // Spring aerial and its visible pilot lamp.
    for(const [r,y,h,c] of [[.041,1.461,.163,rubber],[.018,1.685,.371,trim],[.009,2.08,.506,iron]])
      add(new T.CylinderGeometry(r*.75,r,h,9),c,.486,y,-.236);
    for(let i=0;i<5;i++)add(new T.CylinderGeometry(.046,.046,.009,10),steel,.486,1.44+i*.023,-.236);
    box(amber,.486,2.343,-.236,.034,.059,.034,true);
    box(mint,-.325,1.223,-.364,.124,.036,.014,true);
    // A chunky push-to-talk hand mic and a slack coiled return cable.
    const x=-.607;
    box(steel,x,1.087,.161,.154,.384,.234);
    box(blackPanel,x,1.188,.334,.147,.304,.143);
    box(blackPanel,x,1.302,.366,.197,.194,.164);
    box(steel,x,1.306,.451,.159,.143,.016);
    for(let j=0;j<6;j++)box(rubber,x,1.254+.021*j,.464,.132-.003*Math.abs(j-3),.012,.016);
    box(paint,x-.085,1.196,.367,.031,.092,.075);
    for(let i=0;i<4;i++)box(steel,x,1.056+.029*i,.409,.107,.009,.009);
    lead([[x,1.044,.334],[x,.967,.356],[x,.951,.489],[x,.932,.53]],.019);
    const coil=new T.Curve();
    coil.getPoint=t=>{
      const a=TAU*16*t;
      return new T.Vector3(x-.018*t+.026*Math.sin(a),.932-.431*t,.505+.026*Math.cos(a));
    };
    add(new T.TubeGeometry(coil,112,.01,5,false),rubber);
    lead([[x-.018,.501,.531],[-.527,.392,.501],[-.364,.459,.512],[-.275,.831,.477],[-.212,.929,.451],[-.212,.997,.356]],.013);
    dial(brass,-.212,.997,.335,.034,.067);
  });
  rig.name='Supply radio';
  return rig;
}
const blackPanel=0x121919;
function cargo(){
  return prop('cargo',(add,box)=>{
    const light=mint;
    box(teal,0,.47,0,1.44,.78,1);
    box(iron,0,.1,0,1.49,.17,1.05);box(steel,0,.857,0,1.51,.225,1.065);
    box(iron,0,.74,0,1.528,.052,1.078);
    for(const s of [-1,1]){
      box(steel,s*.502,.52,0,.115,.94,1.08);
      box(iron,s*.502,.53,0,.086,.956,1.094);
      box(light,0,.85,.54*s,.79,.04,.015,true);
      for(const x of [-.52,.52]){
        box(trim,x,.719,s*.565,.12,.19,.053);
        box(rubber,x,.712,s*.598,.072,.076,.027);
        box(light,x,.722,s*.614,.052,.016,.013,true);
      }
      box(ivory,0,.461,.505*s,.316,.085,.022);
      box(ivory,0,.461,.505*s,.085,.315,.022);
      for(let i=0;i<4;i++)box(iron,s*.726,.318+i*.1,0,.031,.043,.69);
      for(const z of [-.45,.45]){
        box(steel,.698*s,.141,z,.162,.201,.216);
        box(light,.698*s,.159,z,.174,.042,.231,true);
      }
    }
  });
}
function landing(base,q){
  const light=mint,load=cargo(),stock=cargo(),transport=makeTransport(base,prop);
  load.name='Supply crate';
  // A previous shipment can still be waiting when the next one is inbound.
  stock.scale.setScalar(.78);stock.position.set(0,.079,-.898);
  const lamps=prop('landing',(add,box)=>{
    for(let i=0;i<4;i++){
      const a=PI/4+i*PI/2,x=1.19*Math.cos(a),z=1.19*Math.sin(a);
      box(iron,x,.127,z,.18,.225,.18);
      box(light,x,.263,z,.13,.076,.13,true);
      box(trim,x,.311,z,.145,.028,.145);
    }
  });
  const wave=new T.Mesh(new T.RingGeometry(.96,1,48).rotateX(-PI/2),
    new T.MeshBasicMaterial({color:light,transparent:true,depthWrite:false,toneMapped:false}));
  const arrow=prop('marker',(add,box)=>{
    for(const s of [-1,1])box(light,.108*s,.06,0,.287,.061,.05,true,s*.67);
  });
  wave.position.y=.09;base.add(load,stock,lamps,wave,arrow);
  return {q,load,stock,transport,lamps,wave,arrow};
}
function drawDrop(m,keep,age,clock,steady,cam){
  const {q,load,stock,transport,lamps,wave,arrow}=m;
  const ready=keep.drop||keep.deliveries?.some(d=>d.eta===0)||false;
  const flight=keep.flight,arrival=flight?.at;
  // Interpolate transport motion, but don't release the crate ahead of a
  // delayed authoritative frame or delay the pickup once it has arrived.
  const air=age<arrival;
  const at=air?Math.max(arrival-12,Math.min(clock,arrival-.001)):Math.max(age,clock);
  const pose=airliftPose(at,flight);
  load.visible=ready||!!(air&&pose);
  stock.visible=ready&&air;
  transport(pose,load,q,steady);
  lamps.visible=ready||air;
  lamps.lights.visible=ready||steady||Math.sin(clock*8)>-.38;
  const since=age-arrival;
  wave.visible=!steady&&(air||since>=0&&since<.72);
  if(wave.visible){
    const phase=air?(clock%1.15)/1.15:since/.72;
    wave.scale.setScalar((air?.97:.4)+phase*(air?.63:1.72));
    wave.material.opacity=.95*(1-phase);
  }
  arrow.visible=ready;
  if(ready){
    arrow.position.set(0,1.51+(steady?0:.075*Math.sin(clock*3)),stock.visible?stock.position.z:0);
    arrow.rotation.y=Math.atan2(cam.position.x-q.x,cam.position.z-q.z);
  }
}
function sentry(){
  const rig=prop('robot',(add,box,disc)=>{
    disc(iron,.109,.432,.19);disc(teal,.25,.311,.146);disc(steel,.495,.173,.36);
    disc(mint,.322,.298,.022,true);disc(paint,.61,.208,.084);disc(iron,.73,.225,.131);
    for(const s of [-1,1])box(steel,s*.236,.363,0,.08,.52,.195,false,s*.47);
  });
  const head=prop('head',(add,box)=>{
    box(rubber,0,0,0,.744,.416,.584);box(teal,0,.173,0,.808,.21,.62);
    box(steel,0,-.212,0,.693,.102,.566);box(amber,0,.088,-.317,.43,.044,.015,true);
    for(const s of [-1,1]){
      box(steel,.401*s,.015,0,.151,.339,.47);
      for(const z of [-.119,0,.119])box(amber,.48*s,.015,z,.013,.085,.032,true);
      box(paint,.401*s,.15,0,.161,.064,.471);
      box(iron,.404*s,0,.24,.129,.197,.277);
      box(amber,.404*s,0,.389,.07,.143,.024,true);
    }
    box(amber,0,.003,.306,.547,.074,.028,true);
    box(ivory,0,0,.321,.14,.103,.032,true);
  });
  head.position.y=1.08;rig.add(head);rig.head=head;
  return rig;
}

// A glowing orbital dial distinguishes the Comet from a standard rooftop post.
export function cometHalo(){
  return prop('orbit',(add,box,disc)=>{
    disc(rubber,.713,.29,.118);disc(amber,.782,.266,.036,true);
    for(const tilt of [-.65,.65])add(new T.TorusGeometry(.343,.015,5,30).rotateX(tilt),amber,0,1.107,0,true);
    add(new T.SphereGeometry(.147,9,6),ivory,0,1.103,0,true);
  });
}
const plus=prop('plus',(add,box)=>{
  box(mint,0,0,0,.661,.01,.14,true);
  box(mint,0,0,0,.14,.01,.66,true);
});
const warning=new T.Mesh(new T.RingGeometry(.96,1.016,40).rotateX(-PI/2),
  new T.MeshBasicMaterial({color:0xff692f,side:T.DoubleSide,toneMapped:false}));
export function makeKeepFX(scene){
  const pads=keepSites(),point=new T.Vector3(),root=new T.Group();
  const desk=radio();
  const stations=pads.map(q=>{
    const base=new T.Group(),radio=q.type==='radio',drop=q.type==='drop';
    base.position.set(q.x,q.floor,q.z);base.rotation.y=Math.atan2(q.dx,q.dz);
    root.add(base);
    if(radio){base.add(desk);return {q}}
    if(q.type==='helipad'){
      base.add(helipad());
      return {q,flights:[aircraft(root),aircraft(root)]};
    }
    base.add(plate(q.type));
    if(drop)return landing(base,q);
    const cross=plus.clone(),danger=warning.clone();
    cross.position.y=.078;danger.position.y=.079;
    base.add(cross,danger);
    return {base,q,cross,danger,kind:null,flash:0};
  });
  scene.add(root);
  let last=0,clock=0;
  function draw(t,state,p,view,label,solid,cam){
    const k=state.keep;
    root.visible=!!k;
    if(!k)return;
    const dt=Math.min(.1,t-last);last=t;
    // Smooth staggered room snapshots. Never extrapolate through a pause.
    const age=state.age||0;
    clock=state.paused||Math.abs(age-clock)>.3?age:Math.min(age+.06,clock+dt+(age-clock)*.2);
    const show=p.hp>0&&p.post==null&&!p.held&&!p.vault;
    let chosen=null,score=Infinity;
    for(const m of stations){
      const {base,q,cross,danger}=m,u=k.units[q.index],kind=u?.kind||null;
      const d=dist(q,p),near=show&&Math.abs(p.floor-q.floor)<.4&&d>2.35;
      if(q.type==='radio')continue;
      if(m.load){
        drawDrop(m,k,age,clock,view.steady,cam);
        continue;
      }
      if(m.flights){
        m.flights.forEach((flight,i)=>fly(flight,k.drones?.[i],clock,dt,view.steady,cam));
        continue;
      }
      const level=u?.level||0;
      const wear=q.type==='field'&&u?(u.hp<=.2*u.max?3:u.hp<=.45*u.max?2:u.hp<=.75*u.max?1:0):0;
      if(m.kind!==kind||m.level!==level||m.wear!==wear){
        if(m.bands)base.remove(m.bands);
        m.bands=null;m.level=level;m.wear=wear;
        if(q.type==='roof'&&level){
          m.bands=prop('tier-'+level,(add)=>{
            for(let j=0;j<level;j++){
              const r=.713+j*.079;
              add(new T.RingGeometry(r,r+.039,48).rotateX(-PI/2),amber,0,.074,0,true);
            }
          });
          base.add(m.bands);
        }
        if(m.model)base.remove(m.model);
        m.kind=kind;m.model=null;m.flash=0;
        if(kind==='sentry')m.model=sentry();
        if(kind==='fence'||kind==='wire')m.model=barrier(q,kind==='wire',level,wear);
        if(m.model)base.add(m.model);
        cross.visible=!kind;
      }
      const low=u&&(u.attacked||u.hp<=.45*u.max);
      danger.visible=!!low;
      if(low)danger.scale.setScalar(view.steady?1:1+.03*Math.sin(t*6));
      if(kind==='sentry'){
        m.flash=Math.max(0,m.flash-dt);
        const head=m.model.head,on=!!state.banks?.[q.index]?.[0];
        head.lights.visible=on||m.flash>0;
        if(!m.flash){
          head.rotation.y=on&&!view.steady?Math.sin(t*1.3+q.index)*.84:0;
          head.rotation.x=on?.26:.58;
        }
      }
      if(!near||!low||d>(u.attacked?16:7))continue;
      const y=q.floor+2.08;
      point.set(q.x,y,q.z).project(cam);
      if(point.z<0||point.z>1||Math.abs(point.x)>.82||Math.abs(point.y)>.85)continue;
      const cost=d+Math.abs(point.x)*9-(u?.attacked?24:low?4:0);
      if(cost>=score||!clear(p,q,0,solid))continue;
      const word=u.attacked?'UNDER ATTACK':keepCatalog[kind].name.toUpperCase();
      chosen=[q.x,y,q.z,word+'  ·  '+Math.ceil(100*u.hp/u.max)+'%','#ff936b'];
      score=cost;
    }
    if(chosen)label('keep-pad',...chosen);
  }
  draw.fire=e=>{
    const m=stations[e.post];
    const flight=m?.flights?.[e.drone];
    if(flight){flight.flash=.14;return}
    if(!m?.model?.head||!e.point)return;
    const [x,y,z]=e.point,dx=x-m.q.x,dz=z-m.q.z;
    m.model.head.rotation.set(-Math.atan2(y-m.q.floor-1.08,Math.hypot(dx,dz)),
      Math.atan2(dx,dz)-m.base.rotation.y,0,'YXZ');
    m.flash=.44;
  };
  return draw;
}
