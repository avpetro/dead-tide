import * as T from 'three';
import {createActor} from 'tide/actors.js';
import {MAX_HORDE} from 'tide/frames.js';
import {remotePose} from 'tide/remote-motion.js';

// Sample the game's skeletal animations once. The crowd uses the same faces,
// clothes and stride as close actors, with per-instance gait interpolation.
const phases=8;
function bake(kind,seed){
  const actor=createActor(kind,seed);
  actor.setFar(true);
  const skin=actor.root.children[0],source=skin.geometry;
  const geo=new T.BufferGeometry(),point=new T.Vector3();
  geo.setIndex(source.index);
  for(const key of ['color','lamp','surface'])geo.setAttribute(key,source.attributes[key]);
  const positions=[],normals=[];
  function sample(speed,phase){
    // Let the gait settle at this speed, syncing to the supplied phase.
    actor.update(1,phase,speed,0,0,0,0,0,phase);
    actor.root.updateMatrixWorld(true);
    const pose=source.attributes.position.clone();
    for(let i=0;i<pose.count;i++){
      skin.getVertexPosition(i,point);
      pose.setXYZ(i,point.x,point.y,point.z);
    }
    geo.setAttribute('position',pose);
    geo.computeVertexNormals();
    return pose;
  }
  for(const speed of [1.6,4.9])for(let i=0;i<phases;i++){
    positions.push(sample(speed,i/phases));
    normals.push(geo.attributes.normal.clone());
  }
  sample(0,0);
  geo.morphAttributes={position:positions,normal:normals};
  const mesh=new T.InstancedMesh(geo,skin.material,MAX_HORDE);
  mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setMorphAt(0,{morphTargetInfluences:new Float32Array(phases*2)});
  mesh.count=0;
  mesh.userData.scale=skin.scale;
  actor.dispose();
  return mesh;
}

export function createCrowd(shadow){
  const group=new T.Group(),batches={};
  for(const kind of ['walker','runner','sprinter','brute']){
    batches[kind]=[bake(kind,0),bake(kind,1)];
    group.add(...batches[kind]);
  }
  const baseMaterial=group.children[0].material;
  const shades=new T.InstancedMesh(shadow.geometry,shadow.material,MAX_HORDE);
  shades.frustumCulled=false;
  shades.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(shades);
  const scratch=new T.Object3D(),history=new Map();
  const weights=new Float32Array(phases*2),morph={morphTargetInfluences:weights};
  function reset(){
    for(const mesh of group.children){mesh.count=0;mesh.visible=false}
    history.clear();
  }
  reset();
  function select(scene,yard){
    scene.add(group);
    for(const mesh of group.children)if(mesh!==shades){
      mesh.material=baseMaterial;
      yard.dress?.(mesh);
    }
  }
  let frame=0;
  function begin(){
    frame++;
    for(const mesh of group.children)mesh.count=0;
  }
  function add(e,state,dt,arena){
    const mesh=batches[e.kind][e.id%2],index=mesh.count++;
    let a=history.get(e.id);
    if(!a){
      a={root:{position:new T.Vector3(e.x,e.floor,e.z)},yaw:e.yaw};
      history.set(e.id,a);
    }
    a.frame=frame;
    const pos=a.root.position,online=!state.solo&&!state.paused;
    let lead=0;
    if(online){
      lead=Math.max(0,remotePose(a,e,state,dt,arena)-state.age);
    }else{
      a.remote=null;
      const k=1-Math.exp(-24*dt);
      pos.x+=(e.x-pos.x)*k;pos.y+=(e.floor-pos.y)*k;pos.z+=(e.z-pos.z)*k;
    }
    const turn=e.yaw-a.yaw;
    a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-13*dt));
    scratch.position.copy(pos);
    scratch.rotation.set(0,a.yaw,0);
    scratch.scale.copy(mesh.userData.scale);
    scratch.updateMatrix();
    mesh.setMatrixAt(index,scratch.matrix);

    const gait=((e.gait||0)+Math.min(2.73,e.speed/2)*lead)%1*phases;
    const i=Math.floor(gait),j=(i+1)%phases,t=gait-i;
    const fast=T.MathUtils.smoothstep(e.speed,1.5,3.77);
    const moving=Math.min(1,e.speed/.94);
    weights.fill(0);
    weights[i]=(1-t)*moving*(1-fast);weights[j]=t*moving*(1-fast);
    weights[phases+i]=(1-t)*moving*fast;weights[phases+j]=t*moving*fast;
    mesh.setMorphAt(index,morph);
    if(!e.climb){
      scratch.position.y+=.019;
      scratch.rotation.set(-Math.PI/2,0,0);
      scratch.scale.setScalar(e.kind==='brute'?1.32:1);
      scratch.updateMatrix();
      shades.setMatrixAt(shades.count++,scratch.matrix);
    }
    return pos;
  }
  function finish(){
    for(const mesh of group.children){
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.morphTexture)mesh.morphTexture.needsUpdate=true;
    }
    for(const [id,a] of history)if(a.frame!==frame)history.delete(id);
  }
  return {select,begin,add,finish,reset};
}
