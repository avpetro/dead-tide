import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {dist,clear} from 'tide/shared.js';
import {keepSites,keepCatalog} from 'tide/keep-sites.js';

const steel=0x57666a,trim=0xa7b2a6,iron=0x222e32,rubber=0x11181b,teal=0x276467,
  paint=0xcc8338,amber=0xffb763,mint=0x76ffdc,ivory=0xf2e3bd,PI=Math.PI,TAU=2*PI;
const shell=new T.MeshStandardMaterial({vertexColors:true,metalness:.26,roughness:.68,side:T.DoubleSide});
const lamp=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
const library=new Map();

// Bake shared geometry once. A complete prop uses one mesh for the shell
// and one for the illuminated details, even on a fully upgraded perimeter.
function prop(name,make){
  if(!library.has(name)){
    const pieces=[[],[]],group=new T.Group();
    function add(g,c,x=0,y=0,z=0,luminous=false){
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
      const m=new T.Mesh(mergeGeometries(part),j?lamp:shell);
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
      for(const s of [-1,1])box(c,s*.36,.069,0,.14,.008,1.1,true);
      box(c,0,.069,0,.67,.008,.14,true);
    }
    if(type==='field')for(let j=-6;j<=6;j++)if(Math.abs(j)>0){
      box(c,j,.054,0,.35,.012,.048,true);
    }
  });
}
function barrier(q,wire){
  return prop('barrier-'+q.width+wire,(add,box)=>{
    const span=q.width/8,h=wire?.81:1.54;
    for(let j=0;j<=8;j++){
      const x=(j-4)*span;
      box(iron,x,h/2,0,.14,h,.16);box(steel,x,.125,0,.23,.25,.22);
      box(paint,x,h-.076,0,.16,.165,.18);box(amber,x,h-.012,0,.17,.033,.19,true);
      if(wire||j===8)continue;
      for(let i=0;i<4;i++){
        const shade=[0x624c39,0x816247,0x876c52,0x745740][(i+j)%4];
        box(shade,x+span/2,.235+i*.327,0,span-.143,.296,.105);
      }
      box(steel,x+span/2,.71,-.103,span*1.16,.093,.068,false,(j%2?1:-1)*.63);
      for(const y of [.24,1.19])box(iron,x+span/2,y,.09,span,.1,.064);
    }
    if(!wire)return;
    for(const y of [.19,.43,.65])box(trim,0,y,0,q.width,.027,.034);
    const spiral=new T.Curve();
    spiral.getPoint=t=>new T.Vector3((t-.5)*q.width,.415+.32*Math.cos(t*TAU*28),.32*Math.sin(t*TAU*28));
    add(new T.TubeGeometry(spiral,280,.022,4,false),trim);
    for(let j=-13;j<=13;j++)for(const s of [-1,1])box(steel,j*q.width/28,.74,0,.035,.17,.037,false,s*.69);
  });
}
function radio(){
  return prop('radio',(add,box)=>{
    box(iron,0,.433,0,1.31,.86,.77);
    box(teal,0,.725,0,1.32,.245,.785);
    box(steel,0,.862,0,1.37,.06,.82);
    for(const s of [-1,1]){
      box(paint,s*.53,.45,0,.082,.83,.79);
      box(iron,s*.45,1.15,0,.064,.52,.585);
      box(trim,s*.49,1.72,0,.02,.85,.021);
      box(amber,s*.49,2.14,0,.048,.075,.048,true);
    }
    box(steel,0,1.14,0,1.02,.5,.525);box(rubber,0,1.13,.268,.86,.425,.026);
    box(0x09433a,-.13,1.13,.287,.48,.34,.014,true);
    for(let i=0;i<18;i++)box(mint,-.34+i*.025,1.107,.297,.014,.045+.14*Math.sin(i*7.9)**4,.008,true);
    for(let j=0;j<3;j++){
      for(let i=0;i<3;i++)box(i===2&&j===0?mint:trim,.18+i*.071,1.21-j*.089,.3,.048,.055,.034,true);
      box(rubber,0,1+j*.082,-.265,.68,.043,.023);
    }
    box(amber,0,1.26,-.27,.69,.033,.02,true);
  });
}
function cargo(){
  return prop('cargo',(add,box)=>{
    box(teal,0,.47,0,1.44,.78,1);
    box(iron,0,.1,0,1.49,.17,1.05);box(paint,0,.857,0,1.51,.225,1.065);
    for(const s of [-1,1]){
      box(steel,s*.502,.52,0,.115,.94,1.08);
      box(iron,s*.502,.53,0,.086,.956,1.094);
      box(mint,0,.85,.54*s,.79,.04,.015,true);
      box(ivory,0,.461,.505*s,.316,.085,.022);
      box(ivory,0,.461,.505*s,.085,.315,.022);
      for(let i=0;i<4;i++)box(iron,s*.726,.318+i*.1,0,.031,.043,.69);
    }
  });
}
function canopy(){
  return prop('canopy',(add)=>{
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      add(new T.SphereGeometry(2.35,5,7,a,TAU/12,0,1.48).scale(1,.63,1),i%3?paint:ivory,0,4.25,0);
      const x=-Math.cos(a),z=Math.sin(a);
      const line=new T.LineCurve3(new T.Vector3(.5*Math.sign(x),.955,.5*Math.sign(z)),new T.Vector3(2.33*x,4.4,2.33*z));
      add(new T.TubeGeometry(line,1,.013,3,false),trim);
    }
  });
}
function sentry(){
  const rig=prop('robot',(add,box,disc)=>{
    disc(iron,.109,.432,.19);disc(teal,.25,.311,.146);disc(steel,.495,.173,.36);
    disc(paint,.61,.208,.084);disc(iron,.73,.225,.131);
    for(const s of [-1,1])box(steel,s*.236,.363,0,.08,.52,.195,false,s*.47);
  });
  const head=prop('head',(add,box)=>{
    box(rubber,0,0,0,.744,.416,.584);box(teal,0,.173,0,.808,.21,.62);
    box(steel,0,-.212,0,.693,.102,.566);box(amber,0,.088,-.317,.43,.044,.015,true);
    for(const s of [-1,1]){
      box(steel,.401*s,.015,0,.151,.339,.47);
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
  const desk=radio(),load=cargo(),chute=canopy();
  load.add(chute);
  const stations=pads.map(q=>{
    const base=new T.Group(),radio=q.type==='radio',drop=q.type==='drop';
    base.position.set(q.x,q.floor,q.z);base.rotation.y=Math.atan2(q.dx,q.dz);
    root.add(base);
    if(radio){base.add(desk);return {q}}
    base.add(plate(q.type));
    if(drop){base.add(load);return {q}}
    const cross=plus.clone(),danger=warning.clone();
    cross.position.y=.078;danger.position.y=.079;
    base.add(cross,danger);
    return {base,q,cross,danger,kind:null,flash:0};
  });
  scene.add(root);
  let last=0,eta=0;
  function draw(t,state,p,view,label,solid,cam){
    const k=state.keep;
    root.visible=!!k;
    if(!k)return;
    const dt=Math.min(.1,t-last);last=t;
    const show=p.hp>0&&p.post==null&&!p.held&&!p.vault;
    let chosen=null,score=Infinity;
    for(const m of stations){
      const {base,q,cross,danger}=m,u=k.units[q.index],kind=u?.kind||null;
      const d=dist(q,p),near=show&&Math.abs(p.floor-q.floor)<.4&&d>2.35;
      if(q.type==='radio'){
        desk.lights.visible=!k.ordered&&!k.drop&&!k.eta;
        continue;
      }
      if(q.type==='drop'){
        load.visible=!!(k.eta>0||k.drop);
        if(!load.visible)continue;
        chute.visible=k.eta>0;
        eta=Math.abs(eta-k.eta)>.2||!k.eta?k.eta:Math.max(0,eta-dt+(k.eta-eta)*.24);
        const sway=view.steady?0:Math.min(1,eta)*Math.sin(eta*1.4);
        load.position.set(sway*.73,eta*2.5+.025,0);
        load.rotation.z=sway*.05;
        continue;
      }
      if(m.kind!==kind){
        if(m.model)base.remove(m.model);
        m.kind=kind;m.model=null;m.flash=0;
        if(kind==='sentry')m.model=sentry();
        if(kind==='fence'||kind==='wire')m.model=barrier(q,kind==='wire');
        if(m.model)base.add(m.model);
        cross.visible=!kind;
      }
      const low=u&&u.hp<=.45*u.max;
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
      if(!near||d>23)continue;
      const y=q.floor+(kind?2.08:.82);
      point.set(q.x,y,q.z).project(cam);
      if(point.z<0||point.z>1||Math.abs(point.x)>.82||Math.abs(point.y)>.85)continue;
      const cost=d+Math.abs(point.x)*9-(low?4:0);
      if(cost>=score||!clear(p,q,0,solid))continue;
      const word=u?keepCatalog[kind].name.toUpperCase()+'  ·  '+Math.ceil(100*u.hp/u.max)+'%':
        q.type==='roof'?'BUILD PAD':'FIELD SITE';
      chosen=[q.x,y,q.z,word+'  /  '+Math.ceil(d)+' m',low?'#ff936b':q.type==='roof'?'#88ffdc':'#ffce8d'];
      score=cost;
    }
    if(chosen)label('keep-pad',...chosen);
  }
  draw.fire=e=>{
    const m=stations[e.post];
    if(!m?.model?.head||!e.point)return;
    const [x,y,z]=e.point,dx=x-m.q.x,dz=z-m.q.z;
    m.model.head.rotation.set(-Math.atan2(y-m.q.floor-1.08,Math.hypot(dx,dz)),
      Math.atan2(dx,dz)-m.base.rotation.y,0,'YXZ');
    m.flash=.44;
  };
  return draw;
}
