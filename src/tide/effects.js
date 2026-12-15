import * as T from 'three';
import {halo} from 'tide/yard.js';

// Fixed upper bounds on simultaneous particle draws even for a full squad.
export function buildEffects(scene){
  const objects=[],bursts=[],pivot=new T.Object3D();
  const embers=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffae4b,toneMapped:false}),144);
  const grit=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({color:0x756456,roughness:.95}),144);
  for(const pool of [embers,grit]){pool.frustumCulled=pool.visible=false;scene.add(pool)}
  const stone=new T.DodecahedronGeometry(.101),metal=new T.MeshStandardMaterial({color:0x3f463c,metalness:.52,roughness:.51});
  const ring=new T.RingGeometry(.974,1,40);
  const puck=new T.CylinderGeometry(.12,.13,.15,14);
  const strobe=new T.CylinderGeometry(.087,.087,.054,14);
  const lens=new T.MeshBasicMaterial({color:0xffb72f,toneMapped:false});
  function ball(){
    const shell=new T.Mesh(stone,metal),light=halo(0xff9832,1);
    const ripple=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xffbc49,transparent:true,depthWrite:false,side:T.DoubleSide}));
    ripple.rotation.x=-Math.PI/2;
    const lamp=new T.Mesh(strobe,lens);
    lamp.position.y=.09;shell.add(lamp);
    const obj={shell,light,ripple,lamp};
    scene.add(shell,light,ripple);objects.push(obj);return obj;
  }
  function explode(e){
    let b=bursts.find(q=>q.age>=1.34);
    if(!b&&bursts.length<6){
      b={flash:halo(0xff9435,8),specks:Array.from({length:24},()=>({}))};
      scene.add(b.flash);bursts.push(b)
    }
    b??=bursts.reduce((x,y)=>x.age>y.age?x:y);
    b.age=0;b.x=e.x;b.y=e.floor+.135;b.z=e.z;
    b.flash.position.set(b.x,b.y,b.z);b.flash.visible=true;
    for(const q of b.specks){
      const angle=Math.random()*6.283,speed=1+Math.random()*5.5;
      Object.assign(q,{x:Math.cos(angle)*speed,z:Math.sin(angle)*speed,y:1.7+Math.random()*6,r:.025+Math.random()*.09});
    }
  }
  function update(t,s,dt,label){
    // The HUD caches labels by key. Bound the cache by simultaneous lures,
    // even as the server assigns new IDs throughout an endless match.
    let index=0,beacons=0;
    function show(p,beacon){
      const {shell,light,ripple,lamp}=objects[index++]||ball();
      const y=beacon?p.floor+.08:p.y;
      shell.visible=light.visible=true;ripple.visible=beacon;
      shell.geometry=beacon?puck:stone;lamp.visible=beacon;
      shell.position.set(p.x,y,p.z);
      if(beacon)shell.rotation.set(0,0,0);else shell.rotation.set(t*9,0,t*7);
      light.position.set(p.x,y+(beacon?.14:.05),p.z);
      const pulse=(t*1.95)%1;
      light.scale.setScalar(beacon?1.75-pulse:p.kind==='rocket'?1.6:.69);
      light.material.color.setHex(p.kind==='lure'||beacon?0xffb932:0xff6221);
      if(beacon){
        ripple.position.set(p.x,p.floor+.048,p.z);ripple.scale.setScalar(.08+pulse*1.32);
        ripple.material.opacity=.85*(1-pulse);
        label('beacon'+beacons++,p.x,y+.62,p.z,'LURE  '+Math.ceil(p.life)+'s','#ffbb6b')
      }
    }
    for(const p of s.flying||[])show(p,false);
    for(const p of s.lures||[])show(p,true);
    for(;index<objects.length;index++){
      const {shell,light,ripple}=objects[index];shell.visible=light.visible=ripple.visible=false;
    }
    grit.count=embers.count=0;
    for(const b of bursts){
      if(b.age>=1.34)continue;
      const a=b.age+=dt;
      b.flash.visible=a<.49;b.flash.material.opacity=Math.max(0,1-a/.49)**2*3;
      b.flash.scale.setScalar(6+9*a);
      for(const q of b.specks){
        const height=b.y+q.y*a-7.7*a*a;
        if(height<(b.y<0?-4:0)||a>1.28)continue;
        pivot.position.set(b.x+q.x*a,height,b.z+q.z*a);pivot.rotation.set(q.x*4*a,q.y*2*a,q.z*a);
        pivot.scale.setScalar(q.r*(1-a/1.34));pivot.updateMatrix();grit.setMatrixAt(grit.count++,pivot.matrix);
        if(a<.53){
          pivot.position.set(b.x+q.x*a*1.75,b.y+q.y*a*1.31-8*a*a,b.z+q.z*a*1.75);
          pivot.lookAt(pivot.position.x+q.x,pivot.position.y+q.y-16*a,pivot.position.z+q.z);
          pivot.scale.set(.018,.018,.23*(1-a/.53));pivot.updateMatrix();embers.setMatrixAt(embers.count++,pivot.matrix);
        }
      }
    }
    for(const pool of [embers,grit])if(pool.visible=pool.count>0)pool.instanceMatrix.needsUpdate=true;
  }
  function reset(){for(const b of bursts){b.age=2;b.flash.visible=false}update(0,{},0)}
  return {explode,update,reset};
}
