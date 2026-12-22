import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {halo} from 'tide/yard.js';
import {entrances} from 'tide/director.js';

// One pair of hinged leaves per grate, in a single draw call across both
// floors. Local +X runs from the hinge to the seam between the leaves.
function grateLeaf(){
  const parts=[];
  function bar(x,y,z,w,h,d,col){
    const g=new T.BoxGeometry(w,h,d).translate(x,y,z);
    const n=g.attributes.position.count,c=new T.Color(col),data=new Float32Array(n*3);
    for(let i=0;i<n;i++)c.toArray(data,i*3);
    g.setAttribute('color',new T.BufferAttribute(data,3));
    parts.push(g);
  }
  for(let i=0;i<6;i++)bar(.05+i*.189,0,0,.10,.062,1.87,i%2?0x53616a:0x414c50);
  for(const z of [-.92,0,.92])bar(.537,-.013,z,1.073,.062,.07,0x5d4d3a);
  bar(1.046,.008,0,.067,.074,1.91,0x8d643a);
  for(const z of [-.68,.68])bar(0,.004,z,.14,.105,.23,0x645748);
  const merged=mergeGeometries(parts);
  for(const p of parts)p.dispose();
  return merged;
}

// Flash the fixtures already mounted on the three different gate models.
const fixtures={
  aquarium:[1.25,3.45,0],mesa:[1.25,3.45,0],abbey:[1.25,3.45,0],
  evergreen:[1.29,3.45,0],eden:[1.23,3.73,0],
  ashfield:[1.26,3.65,0],
  vesper:[1.21,3.49,0],
  town:[.76,2.7,2.38],
  pier:[1.45,4.82,-2.81],
  blackwater:[.96,4.99,0]
};

export function buildEntrances(scene,arena){
  const {ground,below,gates}=entrances(arena);
  const lift=arena.id==='vesper'&&elevatorBank(scene,gates);
  const sites=[...ground,...below];
  const lids=new T.InstancedMesh(grateLeaf(),new T.MeshLambertMaterial({vertexColors:true}),sites.length*2);
  lids.name='Hatch doors';lids.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(lids);
  const hinge=new T.Matrix4(),turn=new T.Matrix4();
  function angle(index,radians){
    const s=sites[index];
    for(let i=0;i<2;i++){
      hinge.makeRotationY(i*Math.PI).multiply(turn.makeRotationZ(radians));
      hinge.setPosition(s.x+(i?1:-1)*1.085,s.floor+.098,s.z);
      lids.setMatrixAt(index*2+i,hinge);
    }
    lids.instanceMatrix.needsUpdate=true;
  }
  sites.forEach((_,i)=>angle(i,0));

  const beacon=halo(0xff4a14,3.6),twin=beacon.clone();
  const spill=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:beacon.material.map,color:0xff621e,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false,toneMapped:false
  }));
  spill.rotation.x=-Math.PI/2;
  scene.add(beacon,twin,spill);
  beacon.visible=twin.visible=spill.visible=false;
  const [depth,h,offset]=fixtures[arena.id];
  const progress=new Float32Array(sites.length);
  // All marked vents have integral or half-integral map coordinates.
  // Recover an already-open lid for late joiners, including on B1.
  const indices=new Map(sites.map((s,i)=>[s.x*256+s.z,i]));
  const rising=new Uint8Array(sites.length);
  let last=0;
  return function update(t,state){
    const dt=Math.min(.12,Math.max(0,t-last));last=t;
    const b=state.breach,gate=b?.kind==='gate';
    if(lift)lift(dt,state);
    const pulse=.5-.5*Math.cos(t*11);
    beacon.visible=!!gate;twin.visible=!!gate&&arena.id==='town';spill.visible=!!b;
    if(b){
      if(gate){
        const dx=Math.abs(b.x)>Math.abs(b.z)?-Math.sign(b.x):0;
        const dz=dx?0:-Math.sign(b.z);
        const x=b.x-dx*depth,z=b.z-dz*depth;
        beacon.position.set(x+offset*dz,h,z-offset*dx);
        twin.position.set(x-offset*dz,h,z+offset*dx);
        beacon.material.opacity=.26+.74*pulse;
      }
      spill.position.set(b.x,b.floor+(gate?.062:.13),b.z);
      spill.scale.setScalar(gate?7.1:3.8);
      spill.material.opacity=.28+pulse*.69;
    }
    rising.fill(0);
    for(const e of state.enemies){
      if(e.floor>=0||e.floor===-4)continue;
      const i=indices.get(e.x*256+e.z),s=sites[i];
      if(s&&s.x===e.x&&s.z===e.z&&e.floor<s.floor&&e.floor>=s.floor-2.11)rising[i]=1;
    }
    for(let i=0;i<sites.length;i++){
      const s=sites[i];
      const warned=b&&s.x===b.x&&s.z===b.z&&s.floor===b.floor&&b.seconds<.78;
      if(!warned&&!rising[i]&&!progress[i])continue;
      // Keep the leaves open until the last rising actor clears the seam.
      const open=warned||rising[i];
      const before=progress[i];
      progress[i]=T.MathUtils.clamp(before+dt*(open?1.98:-1.7),0,1);
      if(progress[i]!==before)angle(i,1.29*T.MathUtils.smoothstep(progress[i],0,1));
    }
  };
}

// The same warning that cues the lift bell opens its two leaves. A late
// join also sees an open lift when someone is still inside the threshold.
function elevatorBank(scene,gates){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;
  const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,256,0);
  for(const [t,col] of [[0,'#3e2d1d'],[.25,'#935f34'],[.55,'#ad8250'],[.8,'#523821'],[1,'#92623e']])g.addColorStop(t,col);
  c.fillStyle=g;c.fillRect(0,0,256,512);
  for(let i=0;i<1140;i++){
    c.fillStyle=i%2?'#fce6ce10':'#00000022';
    c.fillRect(123+126*Math.cos(i*175),256+256*Math.sin(i*71),.35+i%3,3+i%98);
  }
  for(let n=0;n<4;n++){
    const x=5+n*8;
    c.strokeStyle=n%2?'#292218':'#dcba80';c.lineWidth=1.8;
    c.strokeRect(x,x,256-2*x,512-2*x);
  }
  c.translate(128,228);c.scale(1,1.7);c.rotate(Math.PI/4);
  for(let n=0;n<3;n++){
    const x=47+n*6;
    c.strokeStyle=n%2?'#2c2117':'#e5c48a';c.strokeRect(-x,-x,x*2,x*2);
  }
  c.rotate(-Math.PI/4);c.scale(1,1/1.7);
  c.fillStyle='#f4dba4';c.textAlign='center';c.font='bold 62px serif';c.fillText('V',0,20);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshStandardMaterial({map,roughness:.39,metalness:.22,emissiveMap:map,emissive:0xffe6d0,emissiveIntensity:.255});
  const doors=new T.InstancedMesh(new T.BoxGeometry(1.79,3.2,.081),mat,gates.length*2);
  doors.name='Hotel lift doors';doors.frustumCulled=false;scene.add(doors);
  const a=new T.Matrix4(),progress=new Float32Array(gates.length),hold=new Float32Array(gates.length);
  let initialized=false;
  return (dt,state)=>{
    let changed=false;
    for(const [i,g] of gates.entries()){
      const b=state.breach;
      // Preserve the warning for the entire exit animation, even when
      // the director has already chosen a new entrance across the map.
      if(b?.x===g.x&&b.z===g.z&&b.seconds<1.41)hold[i]=2.48;
      if(state.enemies.some(e=>e.floor===0&&Math.abs(e.x-g.x)<2.3&&Math.abs(e.z-g.z)<2.3)){
        hold[i]=1.09;progress[i]=Math.max(.74,progress[i]);
      }
      const old=progress[i];
      hold[i]=Math.max(0,hold[i]-dt);
      const next=T.MathUtils.clamp(old+dt*(hold[i]>0?1.63:-1.04),0,1);
      if(initialized&&old===next&&old!==.74)continue;
      changed=true;progress[i]=next;
      a.makeRotationY(Math.atan2(g.dx,g.dz));
      for(let v=0;v<2;v++){
        const u=(2*v-1)*(.904+1.659*T.MathUtils.smoothstep(next,0,1));
        a.setPosition(g.x-g.dx*1.41+u*g.dz,1.6,g.z-g.dz*1.41-u*g.dx);
        doors.setMatrixAt(2*i+v,a);
      }
    }
    if(changed)doors.instanceMatrix.needsUpdate=true;
    initialized=true;
  };
}
