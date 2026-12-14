import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {devices} from 'tide/loadouts.js';
import {contact,halo} from 'tide/yard.js';
import {clear,sameLevel,dist} from 'tide/shared.js';

// Each independently animated part is a single batched, vertex-coloured mesh.
const coal=0x292b29,steel=0x72716a,rubber=0x171d1e,olive=0x635e46,orange=0xb55724,ivory=0xb9bead;
const shell=new T.MeshStandardMaterial({vertexColors:true,metalness:.32,roughness:.64});
// Three short bevel segments catch the low evening sun along the case edges.
function panel(w,h,d){
  const radius=Math.min(.026,.16*Math.min(w,h,d));
  if(radius<.006)return new T.BoxGeometry(w,h,d);
  const g=new T.BoxGeometry(w,h,d,3,3,3);
  const p=g.attributes.position,n=g.attributes.normal;
  const a=new T.Vector3(),b=new T.Vector3(),v=new T.Vector3();
  const max=new T.Vector3(w/2-radius,h/2-radius,d/2-radius),min=max.clone().negate();
  for(let i=0;i<p.count;i++){
    a.fromBufferAttribute(p,i);
    b.copy(a).clamp(min,max);v.subVectors(a,b).normalize();b.addScaledVector(v,radius);
    p.setXYZ(i,b.x,b.y,b.z);n.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
}
shell.onBeforeCompile=program=>{
  program.vertexShader='varying vec3 grainPos;\n'+program.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    grainPos=position;`);
  program.fragmentShader='varying vec3 grainPos;\n'+program.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 grid=grainPos*vec3(82.,174.,91.);
    vec3 grit=fract(floor(grid)*vec3(.1031,.1030,.0973));
    grit+=dot(grit,grit.yzx+33.33);
    float wear=fract((grit.x+grit.y)*grit.z);
    float mark=1.-smoothstep(.002,.013,length(fwidth(grainPos)));
    diffuseColor.rgb*=1.+(wear-.5)*.45*mark;
    diffuseColor.rgb+=vec3(.104,.09,.064)*smoothstep(.988,1.,wear)*mark;
  `).replace('#include <lights_fragment_end>',`
    #include <lights_fragment_end>
    vec3 toEye=normalize(vViewPosition);
    float fill=max(0.,dot(normal,toEye));
    float rim=pow(1.-fill,3.);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.58,.64,.7)*(.28+.66*fill);
    reflectedLight.indirectSpecular+=vec3(.048,.064,.083)*rim;
  `);
};
function batch(fill){
  const pieces=[];
  function add(g,color,x,y,z,ry=0,rx=0,rz=0){
    g.rotateZ(rz).rotateX(rx).rotateY(ry).translate(x,y,z);
    const p=g.attributes.position,c=new T.Color(color),a=new Float32Array(3*p.count);
    for(let i=0;i<p.count;i++){
      const k=.94+.072*Math.sin(i*17.71+y*114);
      a.set([c.r*k,c.g*k,c.b*k],i*3);
    }
    g.setAttribute('color',new T.BufferAttribute(a,3));pieces.push(g)
  }
  fill((c,x,y,z,w,h,d,...r)=>add(panel(w,h,d),c,x,y,z,...r),
    (c,x,y,z,r,h,...a)=>add(new T.CylinderGeometry(r,r,h,12),c,x,y,z,...a));
  return new T.Mesh(mergeGeometries(pieces),shell);
}
// A small, warm starburst. All sentries share the texture and material.
function sentryFlash(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');c.translate(64,64);
  const g=c.createRadialGradient(0,0,0,0,0,64);
  g.addColorStop(0,'#fffbe5');g.addColorStop(.18,'#ffd475');
  g.addColorStop(.47,'#ff7d2680');g.addColorStop(1,'#ff571500');
  c.fillStyle=g;c.globalAlpha=.45;c.fillRect(-64,-64,128,128);
  c.globalCompositeOperation='lighter';c.globalAlpha=.82;
  for(let i=0;i<7;i++){
    c.rotate(2.39);c.save();c.scale(.1+.033*(i%3),.62+.15*(i%4));
    c.fillRect(-64,-64,128,128);c.restore();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({
    map,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
  }));
  sprite.visible=false;return sprite;
}
const models={};
function model(kind){
  if(models[kind])return models[kind];
  let body,base,rotary,flash;
  if(kind==='sentry'){
    base=batch((box,tube)=>{
      tube(coal,0,.59,0,.132,.62);tube(steel,0,.61,0,.138,.09);
      tube(rubber,0,.8,0,.235,.115);tube(olive,0,.865,0,.218,.034);
      for(let i=0;i<3;i++){
        const a=i*Math.PI*2/3,x=Math.sin(a),z=Math.cos(a);
        box(olive,x*.22,.29,z*.22,.108,.58,.094,a,-.59);
        box(steel,x*.24,.204,z*.24,.07,.37,.047,a,-.68);
        box(coal,x*.4,.054,z*.4,.16,.1,.212,a);
        box(orange,x*.4,.11,z*.4,.08,.02,.045,a);
      }
    });
    body=batch((box,tube)=>{
      box(coal,0,.19,0,.53,.35,.61);box(olive,0,.368,.013,.555,.042,.59);
      box(coal,0,.406,-.04,.42,.053,.28);box(rubber,0,.225,.31,.34,.155,.02);
      box(steel,0,.074,.293,.4,.045,.047);
      for(const n of [-1,1]){
        for(let j=0;j<3;j++){
          box(steel,n*.187,.08+j*.089,.319,.012,.048,.018);
          box(rubber,n*.093,.341-j*.02,.308,.09,.011,.017);
        }
        box(olive,n*.292,.19,.048,.087,.31,.47);
        box(orange,n*.303,.23,.157,.089,.094,.18);
        box(coal,n*.316,.196,-.105,.06,.211,.132);
        for(let i=0;i<6;i++)box(steel,n*.301,.085+i*.038,.286,.053,.012,.024);
        box(ivory,n*.339,.23,.124,.02,.094,.032);
        box(olive,n*.214,.216,-.303,.063,.204,.1);
      }
      tube(coal,0,.216,-.333,.2,.105,0,Math.PI/2);
      tube(orange,0,.216,-.379,.186,.041,0,Math.PI/2);
      tube(rubber,0,.216,-.408,.171,.054,0,Math.PI/2);
      for(let i=0;i<4;i++)box(steel,-.105+i*.07,.23,.324,.042,.06,.012);
      tube(rubber,.204,.532,.194,.009,.305);
    });
    rotary=batch((box,tube)=>{
      const axis=Math.PI/2;
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3,x=.103*Math.cos(a),y=.103*Math.sin(a);
        tube(0x484d4e,x,y,-.734,.036,.628,0,axis);
        tube(steel,x,y,-1.018,.042,.076,0,axis);
        tube(0x0e1111,x,y,-1.056,.028,.006,0,axis);
      }
      for(const z of [-.517,-.932]){
        tube(rubber,0,0,z,.157,.08,0,axis);
        tube(steel,0,0,z+.022,.16,.015,0,axis);
      }
      // The off-centre stripe keeps rotation legible even at low frame rates.
      box(orange,0,.156,-.94,.079,.012,.041);
      box(ivory,0,.156,-.525,.079,.012,.041);
    });
    rotary.position.y=.216;
    flash=sentryFlash();flash.position.set(0,.216,-1.135);
  }else if(kind==='rescue'){
    body=batch((box,tube)=>{
      box(coal,0,0,0,.49,.19,.388);box(ivory,0,.101,.01,.425,.055,.34);
      for(let j=0;j<4;j++)for(const sign of [-1,1])
        box(steel,sign*.152,.045-j*.021,0,.069,.009,.397);
      box(orange,0,-.105,.004,.33,.108,.295);box(coal,0,-.18,.005,.31,.054,.255);
      for(const s of [-1,1]){
        for(const n of [-1,1]){
          box(coal,.258*s,.008,.208*n,.07,.061,.415,s*n*.9);
          tube(rubber,.397*s,.055,.322*n,.061,.117);
          tube(steel,.397*s,.123,.322*n,.037,.063);
        }
        box(orange,0,0,.198*s,.168,.14,.02);
        box(ivory,0,0,.211*s,.105,.036,.01);box(ivory,0,0,.211*s,.036,.105,.01);
        box(rubber,.22*s,-.133,0,.027,.166,.07);
        box(steel,.22*s,-.21,0,.041,.034,.351);
      }
    })
  }else{
    body=batch((box)=>{
      box(olive,0,.24,0,.884,.408,.54);box(coal,0,.06,0,.92,.08,.565);
      box(rubber,0,.43,0,.934,.05,.59);box(olive,0,.487,0,.929,.074,.58);
      for(let j=-3;j<=3;j++)box(coal,j*.068,.526,0,.038,.014,.40);
      for(const n of [-1,1]){
        box(coal,.306*n,.28,0,.081,.507,.602);
        box(steel,.306*n,.395,0,.048,.142,.625);
        box(orange,.306*n,.542,0,.09,.022,.165);
        box(steel,0,.377,.279*n,.19,.08,.026);
        for(let i=0;i<5;i++)box(olive,-.20+i*.10,.19,n*.263,.052,.19,.065);
        box(coal,.44*n,.291,0,.084,.105,.306);
      }
    });
  }
  return models[kind]={body,base,rotary,flash};
}
const shadow=contact(1.73);
const disk=new T.Mesh(new T.CircleGeometry(.185,18),new T.MeshBasicMaterial({color:0x1f2424,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.46}));
const lamps={};
function make(kind){
  const group=new T.Group(),prefab=model(kind),body=prefab.body.clone(),drone=kind==='rescue';
  const dark=shadow.clone();dark.position.y=.025;group.add(dark,body);
  if(prefab.base)group.add(prefab.base.clone());
  const color=kind==='sentry'?0xff983c:0x6affce;
  if(!lamps[kind]){
    const lamp=new T.Mesh(new T.BoxGeometry(.113,.024,.02),new T.MeshBasicMaterial({color}));
    const light=halo(color,.4);light.position.z=.018;lamp.add(light);lamps[kind]=lamp
  }
  const lamp=lamps[kind].clone();body.add(lamp);
  const rotary=prefab.rotary?.clone(),flash=prefab.flash?.clone();
  if(rotary)body.add(rotary,flash);
  if(drone){
    lamp.position.set(0,-.115,.15);
    for(const x of [-.397,.397])for(const z of [-.322,.322]){
      const rotor=disk.clone();rotor.rotation.x=-Math.PI/2;rotor.position.set(x,.14,z);body.add(rotor);
    }
  }else if(kind==='sentry')lamp.position.set(0,.123,.33);
  else lamp.position.set(0,.375,.3);
  return {group,body,lamp,rotary,flash,spin:0,burstAge:Infinity}
}
function animateSentry(v,dt,fired){
  v.burstAge=fired?0:v.burstAge+dt;
  const age=v.burstAge,active=age<.29;
  v.spin+=((active?1:0)-v.spin)*(1-Math.exp(-(active?22:5)*dt));
  if(v.spin<.001)v.spin=0;
  v.rotary.rotation.z+=13*v.spin*dt;
  v.flash.visible=age<.074;
  if(v.flash.visible){
    const strength=Math.sqrt(1-age/.074)*(.77+.23*Math.cos(age*76));
    v.flash.scale.setScalar(.76*strength);
  }
}
export function createField(scene,base){
  const live=new Map(),bursts=new Map(),tip=new T.Vector3();
  const marks=[];
  for(let i=0;i<4;i++){
    const a=i*Math.PI*.5;
    marks.push(new T.RingGeometry(.446,.469,10,1,a+.26,1.05));
  }
  const guide=new T.Mesh(mergeGeometries(marks),new T.MeshBasicMaterial({
    color:0x8cfad1,transparent:true,depthWrite:false,opacity:.86,toneMapped:false
  }));
  guide.rotation.x=-Math.PI/2;guide.visible=false;scene.add(guide);
  const update=(t,state,p,label,dt,arena=base)=>{
    const placed=state.supports||[];
    guide.visible=!!p?.placement;
    if(guide.visible){
      const {x,z,floor}=p.placement;
      guide.position.set(x,floor+.052,z);
      guide.rotation.z=t*.55;
    }
    for(const [id,v] of live)if(!placed.some(s=>s.id===id)){
      scene.remove(v.group);live.delete(id)
    }
    let slot=0;
    for(const s of placed){
      if(!live.has(s.id)){
        const v=make(s.kind);scene.add(v.group);live.set(s.id,v);
        v.body.rotation.y=s.yaw;
      }
      const v=live.get(s.id),{body,group,lamp}=v,drone=s.kind==='rescue',turret=s.kind==='sentry';
      if(turret)animateSentry(v,dt,bursts.has(s.id));
      group.visible=(s.floor<0)===(p.floor<-.1);
      if(!group.visible)continue;
      group.position.set(s.x,s.floor+.015,s.z);
      const a=s.yaw-body.rotation.y;
      const turn=v.flash?.visible?55:19;
      body.rotation.y+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-turn*dt));
      if(drone){
        body.position.y=1.73+Math.sin(t*3.8)*.045+s.arrive*s.arrive*(s.floor<0||s.floor<8&&arena.houses.some(h=>s.x>h.x0&&s.x<h.x1&&s.z>h.z0&&s.z<h.z1)?.67:5.45);
        body.rotation.x=Math.sin(4*t)*.043;body.rotation.z=.04*Math.sin(t*2.6);
      }else{
        body.position.y=(turret?.86:0)+s.arrive*s.arrive*4;
      }
      if(turret){
        const shot=bursts.get(s.id);
        if(shot){
          const [x,y,z]=shot.point,dx=s.x-x,dz=s.z-z;
          body.rotation.set(Math.atan2(y-group.position.y-body.position.y-.216,Math.hypot(dx,dz)),
            Math.atan2(dx,dz),0,'YXZ');
          shot.trails.round(v.flash.getWorldPosition(tip),shot.point);
        }else if(v.burstAge>.35)body.rotation.x*=Math.exp(-dt*6);
      }
      lamp.children[0].visible=Math.sin(6*t)>.05;
      const d=dist(s,p);
      if(sameLevel(p,s)&&d>2.7&&d<10&&clear(s,p,0,arena.fixed))
        label('field-'+slot++,s.x,s.floor+(drone?2.32:turret?1.65:.93),s.z,
          s.boost>0?(s.primed?'SENTRY ARMED':'OVERDRIVE · '+Math.ceil(s.boost)+'s'):devices[s.kind].name.toUpperCase()+' · '+Math.ceil(s.life)+'s',
          s.boost>0?'#ffba74':'#acedd5');
    }
    bursts.clear();
  };
  // Assist events can arrive before this frame's new supports have been drawn.
  update.burst=(id,point,trails)=>bursts.set(id,{point,trails});
  return update;
}
