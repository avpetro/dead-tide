import * as T from 'three';
import {dist,clear} from 'tide/shared.js';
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
export function makePosts(scene,a){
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
    return {root,light,bell,q};
  });
  const preview=zone(scene),impacts=Array.from({length:5},()=>zone(scene));
  let last=-1,spot=null,previous;
  function draw(t,state,p,view,label,arena,solid=arena.fixed){
    if(arena!==previous){
      for(const m of models)m.present=postPresent(arena,m.q);
      previous=arena;
    }
    for(const {root,q,bell,light,present} of models){
      // Keep the operator's sight clear at steep downward angles. Teammates
      // still see the housing, light and occupied marker.
      root.visible=present&&p.post!==q.index;
      if(!root.visible)continue;
      const ready=state.banks?.[q.index]?.[0]&&!boarded(q,state.wires);
      light.visible=!!ready;
      light.material.opacity=view.steady?.9:.81+.16*Math.sin(t*4.1);
      const range=dist(q,p);
      if(range<14&&range>1.48&&Math.abs(q.floor-p.floor)<.38&&clear(p,q,0,solid)){
        const tag=state.players.some(o=>o.post===q.index)?'IN USE':!ready?'OFFLINE':q.name.toUpperCase();
        label('defense'+q.index,q.x,q.floor+1.49,q.z,tag+'  /  '+Math.ceil(range)+' m',bell?'#ffc26b':'#80fff3');
      }
    }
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
  draw.cue=(e,trails,reduced)=>{
    const end=[e.x,e.y,e.z];
    if(e.type==='postPulse'){
      const m=models[e.post];
      if(!m)return;
      const v=m.root.position;
      trails.trace([v.x,v.y+.99,v.z],e.bell?[v.x,v.y+6,v.z]:end,e.bell?amber:sea,.11,.025);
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
