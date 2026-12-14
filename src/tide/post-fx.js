import * as T from 'three';
import {projectFlash} from 'tide/finish-fx.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {dist,clear} from 'tide/shared.js';
import {makeKeepFX,cometHalo,postSurface,postPanel} from 'tide/keep-fx.js';
import {districtMesh} from 'tide/sculpt.js';
import {posts,postPresent,boarded,postAim} from 'tide/holdouts.js';

const lamp=0xff9852,amber=0xffb35b;
const lens=new T.SphereGeometry(.034,10,6);
const band=new T.RingGeometry(.96,1,64);
// Keep the baked highlights in the original Blender stands while toning
// their turquoise glass and brass to match the painted equipment above.
const shells=new T.MeshStandardMaterial({vertexColors:true,metalness:.29,roughness:.66});
shells.onBeforeCompile=program=>{
  postSurface.onBeforeCompile(program);
  program.fragmentShader=program.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float shade=dot(diffuseColor.rgb,vec3(.25,.55,.2));
    diffuseColor.rgb=mix(vec3(shade)*vec3(.88,.86,.71),diffuseColor.rgb,.11)*.75;
  `);
};
function glow(color){
  return new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide,transparent:true,depthWrite:false});
}
function zone(scene){
  const ring=new T.Mesh(band,glow(amber));
  ring.visible=false;ring.rotation.x=-Math.PI/2;
  scene.add(ring);return ring;
}
// Both views share the rotary sculpture. Separate the spinning cage and
// luminous accents so the whole assembly takes only three draw calls.
let parts;
function minigun(){
  if(!parts){
    const iron=0x2b2c29,trim=0x929288,steel=0x45494a,black=0x101312;
    const gold=0x966239,hull=0x676746,frame=[],drum=[],lights=[];
    function paint(arr,g,color,x,y,z,tilt=0){
      g.rotateZ(tilt).translate(x,y,z);
      const rgb=new T.Color(color),count=g.attributes.position.count,colors=new Float32Array(count*3);
      for(let i=0;i<count;i++)rgb.toArray(colors,i*3);
      g.setAttribute('color',new T.BufferAttribute(colors,3));arr.push(g);
    }
    const wheel=(arr,col,z,r,d,x=0,y=0,n=16)=>
      paint(arr,new T.CylinderGeometry(r,r,d,n).rotateX(Math.PI/2),col,x,y,z);
    const box=(arr,col,x,y,z,w,h,d,r)=>paint(arr,postPanel(w,h,d),col,x,y,z,r);
    wheel(frame,iron,-.068,.271,.626);
    wheel(frame,trim,-.32,.28,.044);
    wheel(frame,black,-.36,.255,.058);
    wheel(frame,hull,-.392,.203,.035);
    wheel(frame,steel,.18,.29,.12);
    wheel(frame,iron,.23,.293,.034);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,x=Math.cos(a),y=Math.sin(a);
      box(frame,i%3?steel:hull,.265*x,.265*y,-.085,.039,.1,.4,a);
      wheel(frame,trim,-.397,.015,.021,.232*x,.232*y,6);
    }
    for(const s of [-1,1]){
      box(frame,iron,.336*s,-.059,-.12,.185,.33,.5);
      box(frame,hull,.344*s,.114,-.12,.19,.044,.466);
      box(frame,gold,.344*s,.141,-.225,.195,.016,.075);
      box(frame,trim,.337*s,-.06,-.366,.172,.322,.039);
      box(frame,iron,.337*s,-.061,-.39,.145,.282,.019);
      for(let j=0;j<5;j++)box(frame,black,.337*s,.042-j*.04,-.404,.102,.018,.02);
      box(frame,steel,.245*s,-.258,-.01,.09,.45,.134,-.36*s);
      box(frame,iron,.22*s,.162,-.032,.095,.11,.317);
      // Raised scuffed covers and vent fins stay visible in the overlay.
      box(frame,hull,.22*s,.223,-.04,.108,.019,.35);
      for(let j=0;j<8;j++)box(frame,black,.22*s,.235,-.155+j*.032,.072,.008,.017);
      for(const z of [-.195,.104]){
        paint(frame,new T.CylinderGeometry(.013,.014,.01,6),trim,.22*s,.236,z);
      }
      for(const z of [-.303,.064]){
        box(frame,iron,.344*s,.143,z,.183,.02,.04);
        paint(frame,new T.CylinderGeometry(.017,.018,.01,6),trim,.37*s,.157,z);
      }
      box(frame,hull,.43*s,-.055,-.12,.034,.314,.453);
      for(let j=0;j<4;j++)box(frame,steel,.45*s,-.064,-.25+j*.09,.014,.236,.025);
    }
    // Small analog service gauge, inset warning lens and worn top panel.
    wheel(frame,black,-.414,.081,.035,-.058,.09);
    wheel(frame,trim,-.434,.072,.009,-.058,.09);
    wheel(frame,0xc4b99b,-.44,.06,.007,-.058,.09);
    for(let i=-3;i<=3;i++){
      const a=i*.64;
      box(frame,i===-3?0x803214:iron,-.058+.046*Math.sin(a),.09+.046*Math.cos(a),-.446,.005,.012,.005,-a);
    }
    box(frame,black,-.046,.105,-.451,.007,.066,.006,-.66);
    wheel(frame,iron,-.413,.041,.028,.093,.103);
    wheel(lights,0xffb65c,-.43,.023,.012,.093,.103);
    box(frame,hull,0,.271,-.074,.242,.056,.479);
    box(frame,iron,0,.301,-.079,.193,.012,.384);
    for(let i=0;i<9;i++)box(frame,steel,0,.311,-.235+i*.039,.174,.012,.017);
    for(const side of [-1,1])box(frame,trim,side*.112,.302,-.078,.008,.009,.45);
    box(frame,hull,0,.251,-.302,.233,.073,.061);
    for(const x of [-.081,.081])wheel(frame,trim,-.336,.012,.013,x,.251,6);
    for(let j=0;j<7;j++){
      const a=j*Math.PI*2/7,x=.151*Math.cos(a),y=.151*Math.sin(a);
      wheel(drum,j%2?steel:iron,.879,.055,1.29,x,y,10);
      wheel(drum,iron,1.494,.063,.154,x,y,10);
      wheel(drum,steel,1.572,.057,.008,x,y,10);
      wheel(drum,black,1.578,.042,.009,x,y,10);
    }
    for(const z of [.341,.826,1.36]){
      wheel(drum,iron,z,.225,.103);
      wheel(drum,trim,z-.048,.232,.026);
      wheel(drum,steel,z+.035,.229,.021);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        box(drum,i?steel:gold,.224*Math.cos(a),.224*Math.sin(a),z,.033,.048,.071,a);
      }
    }
    parts=[new T.Mesh(mergeGeometries(frame),postSurface),new T.Mesh(mergeGeometries(drum),postSurface),
      new T.Mesh(mergeGeometries(lights),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))];
  }
  const rig=new T.Group();rig.add(...parts.map(m=>m.clone()));
  return rig;
}
// One warm, soft-edged flash texture shared by the overlay and world instances.
let flashMap;
function postFlash(rig){
  if(!flashMap){
    const data=new Uint8Array(64*64*4);
    for(let i=0;i<64*64;i++){
      const x=(i%64-31.5)/32,y=((i>>6)-31.5)/32;
      const r=Math.hypot(x,y),a=Math.atan2(y,x);
      const ray=Math.max(0,Math.cos(7*a+.41*Math.sin(3*a)))**8;
      const light=Math.max(0,1-r)**3*(.34+ray*1.4)+Math.max(0,1-r*3.6);
      data.set([255,158+Math.min(94,129*light),50+Math.min(161,145*light),Math.min(255,light*260)],i*4);
    }
    flashMap=new T.DataTexture(data,64,64);
    flashMap.colorSpace=T.SRGBColorSpace;
    flashMap.magFilter=flashMap.minFilter=T.LinearFilter;
    flashMap.needsUpdate=true;
  }
  const spark=new T.Sprite(new T.SpriteMaterial({map:flashMap,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  spark.name='Post flash';
  spark.visible=false;spark.position.z=1.62;rig.add(spark);
  return spark;
}
function cockpit(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.02,6);
  const rim=new T.DirectionalLight(0x82d9ff,3),key=new T.DirectionalLight(0xffe5bb,2.8);
  rim.position.set(-2,1,-2);key.position.set(3,4,2);
  const rig=minigun();rig.rotation.set(-.118,Math.PI,0,'YXZ');
  const spark=postFlash(rig);
  // In the overlay the near housing hides the axis. Use its exposed upper
  // edge so the first visible highlight meets the flash, even on wide screens.
  spark.position.y=.169;
  spark.material.depthTest=false;
  scene.add(rig,rim,key,new T.HemisphereLight(0xd6ecff,0xffcc94,1.54));
  return {rig,spark,scene,cam};
}
export function makePosts(scene,a){
  const keep=a.id==='fortress'?makeKeepFX(scene):null;
  const designs=posts(a.id),models=designs.map(q=>{
    const bell=q.kind==='bell',root=new T.Group();
    root.position.set(q.x+.4*q.dx,q.floor,q.z+.4*q.dz);
    root.rotation.y=Math.atan2(q.dx,q.dz);
    const body=new T.Mesh(districtMesh(bell?'post-storm':'post-arc'),shells);
    body.receiveShadow=true;
    const light=new T.Mesh(lens,glow(bell?amber:lamp));
    light.position.y=bell?.684:.925;
    if(bell)light.scale.set(.9,.55,.9);
    root.add(body,light);scene.add(root);
    const rig=bell?null:minigun();
    if(rig){
      rig.position.y=1.265;root.add(rig);
      light.position.set(0,.86,-.152);
    }
    const comet=keep?new T.Group():null;
    if(comet){
      comet.halo=cometHalo();
      comet.add(new T.Mesh(districtMesh('post-storm'),shells),comet.halo);
      root.add(comet);
    }
    return {root,light,bell,q,rig,body,comet,spin:0,phase:0,spark:rig&&postFlash(rig)};
  });
  const preview=zone(scene),impacts=Array.from({length:5},()=>zone(scene));
  const cockpitView=cockpit(),projected=new T.Vector3(),tip=new T.Vector3();
  let last=-1,spot=null,previous,clock=0;
  function draw(t,state,p,view,label,arena,solid=arena.fixed,cam){
    if(arena!==previous){
      for(const m of models)m.present=postPresent(arena,m.q);
      previous=arena;
    }
    keep?.(t,state,p,view,label,solid,cam);
    const dt=Math.min(.08,t-clock);clock=t;
    const cabin=cockpitView;
    cabin.rig.visible=false;
    let closest,nearest=38;
    for(const m of models){
      const shot=m.pending;
      m.pending=null;
      if(keep){
        const kind=state.keep?.units[m.q.index]?.kind;
        m.bell=m.comet.visible=kind==='comet';
        m.body.visible=m.rig.visible=kind==='minigun';
        if(!m.bell&&!m.rig.visible){m.root.visible=false;continue}
      }
      const {root,q,bell,light,present,rig}=m;
      root.visible=present&&p.post!==q.index;
      if(!present)continue;
      const ready=state.banks?.[q.index]?.[0]&&!boarded(q,state.wires);
      const occupant=state.players.find(o=>o.post===q.index);
      light.visible=!!ready&&(!keep||!bell);
      if(m.comet&&bell){
        m.comet.halo.lights.visible=!!ready;
      }
      light.material.opacity=view.steady?.9:.81+.16*Math.sin(t*4.1);
      if(rig&&!bell){
        m.spin=shot?1:m.spin*Math.exp(-dt*3.4);m.phase+=dt*m.spin*(view.steady?3:17);
        rig.children[1].rotation.z=m.phase;
        rig.children[2].visible=!!ready;
        rig.rotation.set(-(occupant?.pitch||0),occupant?(occupant.yaw||0)+Math.PI-root.rotation.y:0,0,'YXZ');
        m.spark.visible=false;
        if(p.post===q.index){
          cabin.rig.visible=true;
          if(cabin.cam.aspect!==cam.aspect){cabin.cam.aspect=cam.aspect;cabin.cam.updateProjectionMatrix()}
          cabin.rig.position.set(0,-.558,-1.04+(view.steady?0:.024*m.spin));
          cabin.rig.children[1].rotation.z=m.phase;
          cabin.spark.visible=false;
        }
        if(shot&&!shot.reduced){
          const local=p.post===q.index;
          const spark=local?cabin.spark:m.spark;
          spark.visible=true;
          spark.scale.setScalar((local?.49:.79)*(.89+.11*Math.cos(m.phase*16)));
          spark.material.rotation=m.phase*3.13;
          spark.material.opacity=local?.68:1;
          if(local)projectFlash(tip,spark,cabin.cam,cam,1.26);
          else spark.getWorldPosition(tip);
          shot.trails.round(tip,shot.end,local);
        }
      }
      if(keep||!root.visible||p.post!=null||p.held||p.floor<0)continue;
      const range=dist(q,p);
      if(range>1.46&&range<15&&Math.abs(q.floor-p.floor)<.38&&clear(p,q,0,solid)){
        const tag=occupant?'IN USE':!ready?'OFFLINE':q.name.toUpperCase();
        label('defense'+q.index,q.x,q.floor+1.92,q.z,tag+'  /  '+Math.ceil(range)+' m',bell?'#ffc26b':'#80fff3');
      }else if(ready&&!occupant&&q.key&&p.floor<3&&range<nearest){
        // Choose the closest opening in view, skipping ones behind the camera.
        projected.set(q.x,q.floor+1.85,q.z).project(cam);
        if(projected.z<1&&Math.abs(projected.x)<.85&&Math.abs(projected.y)<.85){
          nearest=range;closest=q;
        }
      }
    }
    if(closest)label('upper-post',closest.x,closest.floor+1.85,closest.z,
      '↑  MINIGUN   /   2F   •   '+Math.ceil(nearest)+' m','#80fff3');
    preview.visible=false;
    if(p.post!=null&&models[p.post]?.bell&&p.hp){
      if(last<0||t-last>.042){
        last=t;spot=postAim(p,view,state.enemies,solid,arena,true);
      }
      if(spot){
        preview.position.set(spot.x,spot.y+.084,spot.z);
        preview.scale.setScalar(4.4);preview.material.opacity=.8;preview.visible=true;
      }
    }else last=-1;
    for(let n=0;n<impacts.length;n++){
      const ring=impacts[n],q=state.storms?.[n];
      ring.visible=!!q;
      if(!q)continue;
      const remaining=Math.max(0,q.at-state.age)/.76;
      ring.position.set(q.x,q.y+.108,q.z);
      ring.scale.setScalar(view.steady?4.25:1.1+3.3*remaining);
      ring.material.opacity=.92;
    }
  }
  draw.overlay=renderer=>{
    if(!cockpitView.rig.visible)return;
    renderer.clearDepth();renderer.render(cockpitView.scene,cockpitView.cam);
  };
  draw.reset=()=>{
    for(const m of models){m.pending=null;m.spin=0}
    last=-1;spot=null;clock=0;
  };
  draw.cue=(e,trails,reduced)=>{
    if(e.type==='assist'){
      const anchor=keep?.fire(e);
      if(!e.point||!trails||reduced)return;
      if(anchor)trails.round(anchor,e.point);
      else if(e.drone!=null)trails.round(tip.set(e.x,e.floor+1.08,e.z),e.point);
      return;
    }
    const end=[e.x,e.y,e.z];
    if(e.type==='postPulse'){
      const m=models[e.post];
      if(!m)return;
      // Wait for the matching camera pose. Bursty co-op packets can deliver
      // several confirmations before a frame, so only present the latest one.
      if(!e.bell)m.pending={trails,end,reduced};
      else if(!reduced){
        const v=m.root.position;
        trails.round(tip.set(v.x,v.y+1.21,v.z),[v.x,v.y+6,v.z]);
      }
    }else if(e.type==='storm'&&!reduced){
      for(let n=0;n<14;n++){
        const a=n*Math.PI/7,r=.56+.085*(n%5);
        trails.trace(end,[e.x+r*Math.sin(a),e.y+.1+Math.sin(n)**2*.71,e.z+r*Math.cos(a)],n%3?amber:0xfff2c6,.21,.023);
      }
    }
  };
  return draw;
}
