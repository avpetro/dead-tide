import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {dist,clear} from 'tide/shared.js';
import {makeKeepFX,cometHalo} from 'tide/keep-fx.js';
import {districtMesh} from 'tide/sculpt.js';
import {posts,postPresent,boarded,postAim} from 'tide/holdouts.js';

const sea=0x71ffef,amber=0xffb35b;
const lens=new T.SphereGeometry(.093,12,8);
const band=new T.RingGeometry(.96,1,64);
const shells=new T.MeshStandardMaterial({vertexColors:true,metalness:.37,roughness:.57});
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
    const iron=0x263133,trim=0x8a938d,steel=0x465357,black=0x121719;
    const gold=0xd09042,hull=0x3f6466,frame=[],drum=[],lights=[];
    function paint(arr,g,color,x,y,z,tilt=0){
      g.rotateZ(tilt).translate(x,y,z);
      const rgb=new T.Color(color),count=g.attributes.position.count,colors=new Float32Array(count*3);
      for(let i=0;i<count;i++)rgb.toArray(colors,i*3);
      g.setAttribute('color',new T.BufferAttribute(colors,3));arr.push(g);
    }
    const wheel=(arr,col,z,r,d,x=0,y=0,n=16)=>
      paint(arr,new T.CylinderGeometry(r,r,d,n).rotateX(Math.PI/2),col,x,y,z);
    const box=(arr,col,x,y,z,w,h,d,r)=>paint(arr,new T.BoxGeometry(w,h,d),col,x,y,z,r);
    wheel(frame,iron,-.068,.271,.626);
    wheel(frame,trim,-.32,.28,.044);
    wheel(frame,black,-.36,.255,.058);
    wheel(frame,hull,-.392,.203,.035);
    wheel(frame,steel,.18,.29,.12);
    wheel(frame,gold,.23,.293,.034);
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
      box(lights,sea,.22*s,.22,-.04,.039,.008,.217);
    }
    box(frame,black,0,.13,-.405,.284,.119,.035);
    for(let i=-3;i<=3;i++)box(lights,i===3?gold:sea,.035*i,.133,-.425,.02,.053,.01);
    for(let j=0;j<7;j++){
      const a=j*Math.PI*2/7,x=.151*Math.cos(a),y=.151*Math.sin(a);
      wheel(drum,j%2?steel:trim,.879,.055,1.29,x,y,10);
      wheel(drum,iron,1.494,.063,.154,x,y,10);
      wheel(drum,black,1.572,.046,.008,x,y,10);
      wheel(drum,sea,1.578,.034,.009,x,y,10);
    }
    for(const z of [.341,.826,1.36]){
      wheel(drum,iron,z,.225,.103);
      wheel(drum,trim,z-.048,.232,.026);
      wheel(drum,gold,z+.035,.229,.021);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        box(drum,i?steel:gold,.224*Math.cos(a),.224*Math.sin(a),z,.033,.048,.071,a);
      }
    }
    parts=[new T.Mesh(mergeGeometries(frame),shells),new T.Mesh(mergeGeometries(drum),shells),
      new T.Mesh(mergeGeometries(lights),new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))];
  }
  const rig=new T.Group();rig.add(...parts.map(m=>m.clone()));
  return rig;
}
function cockpit(){
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.02,6);
  const rim=new T.DirectionalLight(0x82d9ff,3),key=new T.DirectionalLight(0xffe5bb,2.8);
  rim.position.set(-2,1,-2);key.position.set(3,4,2);
  const rig=minigun();rig.rotation.set(-.085,Math.PI+.17,0,'YXZ');
  const spark=new T.Mesh(new T.RingGeometry(.246,.273,24),glow(0x9effff));
  spark.position.z=1.621;rig.add(spark);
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
    const light=new T.Mesh(lens,glow(bell?amber:sea));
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
    return {root,light,bell,q,rig,body,comet,spin:0,phase:0};
  });
  const preview=zone(scene),impacts=Array.from({length:5},()=>zone(scene));
  const cockpitView=cockpit(),projected=new T.Vector3();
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
        m.comet.halo.rotation.y=view.steady?0:t*.54;
      }
      light.material.opacity=view.steady?.9:.81+.16*Math.sin(t*4.1);
      if(rig&&!bell){
        m.spin*=Math.exp(-dt*3.4);m.phase+=dt*m.spin*(view.steady?3:17);
        rig.children[1].rotation.z=m.phase;
        rig.children[2].visible=!!ready;
        rig.rotation.set(occupant?-occupant.pitch:0,occupant?occupant.yaw+Math.PI-root.rotation.y:0,0,'YXZ');
        if(p.post===q.index){
          cabin.rig.visible=true;
          if(cabin.cam.aspect!==cam.aspect){cabin.cam.aspect=cam.aspect;cabin.cam.updateProjectionMatrix()}
          cabin.rig.position.set(.23,-.5,-1.04+(view.steady?0:.046*m.spin));
          cabin.rig.children[1].rotation.z=m.phase;
          cabin.spark.visible=m.spin>.7;
          cabin.spark.scale.setScalar(1+.31*(1-m.spin));
          cabin.spark.material.opacity=view.steady?.4:.87;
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
  draw.cue=(e,trails,reduced)=>{
    if(e.type==='assist'){keep?.fire(e);return}
    const end=[e.x,e.y,e.z];
    if(e.type==='postPulse'){
      const m=models[e.post];
      if(!m)return;
      if(m.rig)m.spin=1;
      const v=m.root.position;
      trails.trace([v.x,v.y+(e.bell?.99:1.3),v.z],e.bell?[v.x,v.y+6,v.z]:end,e.bell?amber:sea,.11,.025);
    }else if(e.type==='storm'){
      trails.trace([e.x,e.y+12,e.z],end,amber,.24,.115);
      if(!reduced)for(let n=0;n<14;n++){
        const a=n*Math.PI/7,r=2.9+1.4*Math.sin(n*31);
        trails.trace(end,[e.x+r*Math.sin(a),e.y+.4+Math.sin(n)**2*1.34,e.z+r*Math.cos(a)],n%3?amber:0xfff2c6,.32,.048);
      }
    }
  };
  return draw;
}
