import * as T from 'three';
import {createActor} from 'tide/actors.js';
import {MAX_HORDE} from 'tide/frames.js';
import {remotePose} from 'tide/remote-motion.js';

// Sample the game's skeletal animations once. The crowd uses the same faces,
// clothes and stride as close actors, with per-instance gait interpolation.
const phases=8;
function bake(kind,seed,swimming=false){
  const actor=createActor(kind,seed);
  actor.setFar(true);
  const skin=actor.root.children[0],source=skin.geometry;
  const geo=new T.BufferGeometry(),point=new T.Vector3();
  geo.setIndex(source.index);
  for(const key of ['color','lamp','surface'])geo.setAttribute(key,source.attributes[key]);
  const positions=[],normals=[];
  function sample(speed,phase){
    // Let the gait settle at this speed, syncing to the supplied phase.
    actor.update(1,phase,speed,0,0,0,0,0,phase,0,swimming?{swim:1}:undefined);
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
  // A fully immersed stroke is driven entirely by gait phase. Keep all
  // sixteen samples for the arm sweep, including when treading water.
  for(let i=0;i<phases*2;i++){
    positions.push(swimming?sample(3,i/(phases*2)):sample(i<phases?1.6:4.9,(i%phases)/phases));
    normals.push(geo.attributes.normal.clone());
  }
  sample(0,0);
  geo.morphAttributes={position:positions,normal:normals};
  const mesh=new T.InstancedMesh(geo,skin.material,MAX_HORDE);
  mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  // Three allocates one floating-point texture row per instance. Grow it
  // with actual demand so small batches don't upload the room capacity.
  mesh.count=32;
  mesh.setMorphAt(0,{morphTargetInfluences:new Float32Array(phases*2)});
  mesh.count=0;
  mesh.userData.scale=skin.scale;
  actor.dispose();
  return mesh;
}

export function createCrowd(shadow,kinds=['walker','runner','sprinter','brute']){
  const group=new T.Group(),batches={};
  for(const kind of kinds){
    batches[kind]=[bake(kind,0),bake(kind,1)];
    group.add(...batches[kind]);
  }
  const swimming={},pending=[];
  for(const [kind,n] of Object.entries({walker:4,runner:3,sprinter:2,brute:2})){
    swimming[kind]=new Array(n);
    for(let i=0;i<n;i++)pending.push([kind,i]);
  }
  const swimmer=e=>e.swim===1&&!e.hurt&&swimming[e.kind]?.[e.id%swimming[e.kind].length];
  const baseMaterial=group.children[0].material;
  let environment;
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
    environment=yard;scene.add(group);
    for(const mesh of group.children)if(mesh!==shades){
      mesh.material=baseMaterial;
      yard.dress?.(mesh);
    }
  }
  let frame=0;
  function begin(keep=false){
    frame++;
    // Warm one skin per frame during Blackpine preparation. Keep using
    // the full rig until a matching instanced skin is ready.
    if(keep&&pending.length){
      const [kind,i]=pending.shift();
      const mesh=swimming[kind][i]=bake(kind,i,true);
      environment?.dress?.(mesh);group.add(mesh);
    }
    for(const mesh of group.children)mesh.count=0;
  }
  function add(e,state,dt,arena){
    const wet=swimmer(e);
    const mesh=wet||batches[e.kind][e.id%2],index=mesh.count++;
    let a=history.get(e.id);
    if(!a){
      a={root:{position:new T.Vector3(e.x,e.floor,e.z),rotation:{y:e.yaw},visible:true},yaw:e.yaw};
      history.set(e.id,a);
    }
    a.frame=frame;
    const pos=a.root.position,online=!state.solo&&!state.paused;
    let lead=0;
    if(online){
      lead=Math.max(0,remotePose(a,e,state,dt,arena)-state.age);
    }else{
      a.remote=null;
      const k=state.sampled?1:1-Math.exp(-24*dt);
      pos.x+=(e.x-pos.x)*k;pos.y+=(e.floor-pos.y)*k;pos.z+=(e.z-pos.z)*k;
    }
    const turn=e.yaw-a.yaw;
    a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-13*dt));
    a.root.rotation.y=a.yaw;
    scratch.position.copy(pos);
    scratch.rotation.set(e.fall?1.55*e.fall*e.fall:0,a.yaw,0,'YXZ');
    scratch.scale.copy(mesh.userData.scale);
    scratch.updateMatrix();
    mesh.setMatrixAt(index,scratch.matrix);

    weights.fill(0);
    if(wet){
      const rate=(.43+.79*T.MathUtils.smoothstep(e.speed,.1,3.9))*(e.kind==='brute'?.83:1);
      const phase=((e.gait||0)+rate*lead)%1*weights.length;
      const i=Math.floor(phase),t=phase-i;
      weights[i]=1-t;weights[(i+1)%weights.length]=t;
    }else{
      const gait=((e.gait||0)+Math.min(2.73,e.speed/2)*lead)%1*phases;
      const i=Math.floor(gait),j=(i+1)%phases,t=gait-i;
      const fast=T.MathUtils.smoothstep(e.speed,1.5,3.77);
      const moving=Math.min(1,e.speed/.94);
      weights[i]=(1-t)*moving*(1-fast);weights[j]=t*moving*(1-fast);
      weights[phases+i]=(1-t)*moving*fast;weights[phases+j]=t*moving*fast;
    }
    if(index>=mesh.morphTexture.image.height){
      const old=mesh.morphTexture;
      mesh.morphTexture=null;
      mesh.count=Math.min(MAX_HORDE,index*2);
      mesh.setMorphAt(index,morph);
      mesh.count=index+1;
      mesh.morphTexture.image.data.set(old.image.data);
      old.dispose();
    }else mesh.setMorphAt(index,morph);
    if(!wet&&!e.climb){
      scratch.position.y+=state.sampled?.119:.019;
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
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.morphTexture)mesh.morphTexture.needsUpdate=true;
    }
    for(const [id,a] of history)if(a.frame!==frame)history.delete(id);
  }
  return {select,begin,add,finish,reset,swimmer,root:id=>history.get(id)?.root};
}
