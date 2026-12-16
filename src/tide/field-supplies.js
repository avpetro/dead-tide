import * as T from 'three';
import {fieldVehicle} from 'tide/field-fleet.js';
import {caches,distance,places,ground,river,relief} from 'tide/county-land.js';
import {routes} from 'tide/lifeline.js';
import {scanGeometry} from 'tide/field-props.js';
import {fieldMaterial} from 'tide/field-materials.js';

// The medical case, generator, fuel can and tools retain their proportions.
// Feet are aligned to the rendered platform underneath each work surface.
const kinds={aid:'medical_box',tools:'metal_toolbox',field:'ammo_box'};
const rise=b=>b.y+(b.y===0&&b.z>=37&&b.z<=97&&b.x<326?(b.z>73&&b.z<86.5&&b.x>83&&b.x<225?.154:.056):
  b.x>=510&&b.x<590&&b.z>=380&&b.z<500?.07:b.y===0?.076:0);
export function provisions(moving,mode){
  const launch=mode==='county'&&fieldVehicle('boat')?.root;
  if(launch){launch.visible=false;moving.add(launch)}
  const truck=fieldVehicle('rig'),wagons=[];
  if(truck){
    truck.paint.color.setScalar(.69);
    for(const [x,z] of relief){
      const root=truck.root.clone();
      root.position.set(x,ground(x,z)+.04,z);root.rotation.y=Math.PI/2;
      root.visible=false;moving.add(root);wagons.push(root);
    }
  }
  const parts=new Map(),tmp=new T.Object3D(),shadows=[];
  function add(key,b,scale=1,lift=0,dx=0,dz=0,angle=0,active=null){
    const geo=scanGeometry(key),y=rise(b)+lift;
    const a=b.yaw||0,x=b.x+dx*Math.cos(a)+dz*Math.sin(a),z=b.z+dz*Math.cos(a)-dx*Math.sin(a);
    tmp.position.set(x,y,z);tmp.rotation.set(0,a+angle,0);tmp.scale.setScalar(scale);tmp.updateMatrix();
    if(!parts.has(key))parts.set(key,[]);
    const row={x,y,z,m:tmp.matrix.clone(),active};
    parts.get(key).push(row);
    if(!lift){
      const size=geo.boundingBox.getSize(new T.Vector3());
      shadows.push({row,w:size.x*scale*1.9,d:size.z*scale*1.95,angle:-a-angle});
    }
    return geo.boundingBox.max.y*scale;
  }
  for(const [i,c] of caches.entries()){
    const stock=g=>!(g.taken[i]>g.time);
    if(c.station){
      const base=add('old_military_crate',c,1.5);
      add(kinds[c.kit],c,1.27,base,-.17,.015,c.kit==='field'?1.57:.06,stock);
      add('ammo_box',c,1.25,base,.4,0,.06,stock);
      if(c.area==='Airfreight'||c.area==='Ironworks')add('hand_truck',c,1,0,1.07,-.34,-.35);
      else if(c.area==='Ranger camp')add('vintage_suitcase',c,1,0,.88,-.29,-.85);
      else if(c.area==='Ferry stalls')add('industrial_storage_cart',c,.84,0,-1.54,-.82,.07);
      else if(c.area==='Triage')add('vintage_suitcase',c,1,0,-.94,-.42,.74);
      else add('metal_jerrycan_green',c,1.18,0,-.9,0,-.32);
    }else{
      const large=c.kit==='field';
      add(kinds[c.kit],c,large?1.65:1.3,0,0,0,large?1.57:0,stock);
      if(large)add('ammo_box',c,1.31,0,.1,.24,1.35,stock);
    }
  }
  // The same radio equipment marks every claimable shelter.
  for(const p of places){
    const b={...p,y:ground(p.x,p.z)};
    const h=add('metal_tool_chest',b,1.32);
    add('vintage_radio_transceiver',b,1.65,h);
    add('metal_jerrycan_green',b,1.08,0,1.19,0,.27);
  }
  for(const [i,r] of routes.entries()){
    const start=r.pickup,end=r.target;
    const height=add(i===2?'metal_tool_chest':'old_military_crate',start,i===2?1.16:1.42);
    add(start.model,start,1.25,height,0,0,-.12,g=>g.line&&!((g.line.cargo|g.line.done)&1<<i));
    if(end.model==='portable_generator')add(end.model,end,1.48);
    else{
      const h=add('old_military_crate',end,1.55);
      add(end.model,end,1.42,h);
    }
  }
  const groups=[];
  for(const [key,rows] of parts){
    const m=new T.InstancedMesh(scanGeometry(key),fieldMaterial(key),rows.length);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;
    m.name='Supplies / '+key;moving.add(m);groups.push({m,rows});
  }
  return (g,p,contact,visible)=>{
    // Follow the shared hold clock. A late joiner sees the rescue launch
    // in the same place as the crew that called it in.
    if(launch&&(g.line?.held[4]||g.line?.sailed)){
      const approach=Math.min(1,g.line.held[4]/21);
      const departure=Math.max(0,g.time-(g.line.sailed??g.time));
      const z=325+114*(1-approach)**2+Math.min(145,.5*Math.max(0,departure-3)**2);
      launch.position.set(river(z)+.9,.045*Math.sin(2.3*g.time),z);
      launch.rotation.y=.15*Math.cos(.017*(z-320))+Math.PI*Math.min(1,departure/3);
      launch.visible=distance(p,launch.position)<160;
    }else if(launch)launch.visible=false;
    let changed=false;
    for(const root of wagons){
      const {x,y,z}=root.position,d=distance(p,root.position);
      const show=d<92&&(d<12||visible(x,y,z));
      if(root.visible!==show){root.visible=show;changed=true}
      if(show&&d<32)contact(x,y,z,5.15,7.35,Math.PI/2);
    }
    for(const {m,rows} of groups){
      let dirty=false;
      for(const b of rows){
        const d=distance(b,p);
        const show=d<68&&(!b.active||b.active(g))&&(d<14||visible(b.x,b.y,b.z));
        if(b.show!==show){dirty=true;b.show=show}
      }
      if(!dirty)continue;
      m.count=0;
      for(const b of rows)if(b.show)m.setMatrixAt(m.count++,b.m);
      m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;changed=true;
    }
    for(const {row,w,d,angle} of shadows){
      if(row.show&&distance(row,p)<28)contact(row.x,row.y,row.z,w,d,angle);
    }
    return changed;
  };
}
